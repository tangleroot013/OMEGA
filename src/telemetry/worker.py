"""Batch Kafka consumer worker for telemetry ingestion, enrichment, retry, and DLQ routing."""

from __future__ import annotations

import asyncio
import inspect
import json
import logging
import time
from typing import Any

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer, TopicPartition

from telemetry.observability import BATCH_SIZE, CONSUMER_LAG, DLQ_VOLUME, RETRY_ATTEMPTS
from telemetry.sinks import TelemetrySink

logger = logging.getLogger("telemetry.worker")

REQUIRED_TELEMETRY_FIELDS = ("sensor_id", "timestamp", "value")


def enrich_record(record_value: dict[str, Any]) -> dict[str, Any]:
    """Validate and enrich a decoded telemetry record dictionary."""
    if not isinstance(record_value, dict):
        raise ValueError("Telemetry payload must be a JSON object")
    missing = [field for field in REQUIRED_TELEMETRY_FIELDS if field not in record_value]
    if missing:
        raise ValueError(f"Missing required fields: {', '.join(missing)}")
    now = time.time()
    enriched = dict(record_value)
    enriched.setdefault("enriched", True)
    enriched.setdefault("processed_at", now)
    enriched.setdefault("enriched_at", now)
    return enriched


def _label_kwargs(metric: object, ctx: dict[str, Any]) -> dict[str, Any]:
    labelnames = getattr(metric, "_labelnames", None) or ()
    return {name: ctx.get(name, "unknown") for name in labelnames}


def _observe_metric(metric: object, value: float, **ctx: object) -> None:
    labelnames = getattr(metric, "_labelnames", None) or ()
    target = metric.labels(**_label_kwargs(metric, ctx)) if labelnames else metric
    observe_fn = getattr(target, "observe", None)
    if callable(observe_fn):
        observe_fn(value)


def _inc_metric(metric: object, **ctx: object) -> None:
    labelnames = getattr(metric, "_labelnames", None) or ()
    target = metric.labels(**_label_kwargs(metric, ctx)) if labelnames else metric
    inc_fn = getattr(target, "inc", None)
    if callable(inc_fn):
        inc_fn()


def _set_gauge(metric: object, value: float, **ctx: object) -> None:
    labelnames = getattr(metric, "_labelnames", None) or ()
    target = metric.labels(**_label_kwargs(metric, ctx)) if labelnames else metric
    set_fn = getattr(target, "set", None)
    if callable(set_fn):
        set_fn(value)


async def _maybe_await_stop(client: object) -> None:
    if client is not None and hasattr(client, "stop"):
        res = client.stop()
        if hasattr(res, "__await__"):
            await res


async def _resolve_offset(consumer: Any, method_name: str, tp: Any) -> int | None:
    fn = getattr(consumer, method_name, None)
    if not callable(fn):
        return None
    val = fn(tp)
    if hasattr(val, "__await__"):
        val = await val
    return int(val) if val is not None else None


async def _invoke_maybe_async(fn: object, *args: object, **kwargs: object) -> object:
    if not callable(fn):
        return None
    sig = inspect.signature(fn)
    params = list(sig.parameters.values())
    accepts_var_kw = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params)
    if accepts_var_kw:
        res = fn(*args, **kwargs)
    else:
        filtered_kwargs = {k: v for k, v in kwargs.items() if k in sig.parameters}
        positional_slots = [
            p
            for p in params
            if p.name != "self"
            and p.kind
            in (
                inspect.Parameter.POSITIONAL_ONLY,
                inspect.Parameter.POSITIONAL_OR_KEYWORD,
            )
        ]
        res = fn(*args[: len(positional_slots)], **filtered_kwargs)
    if hasattr(res, "__await__"):
        return await res
    return res


async def _update_worker_lag(consumer: Any, records_by_tp: dict[Any, list[Any]]) -> None:
    for tp in records_by_tp:
        highwater = await _resolve_offset(consumer, "highwater", tp)
        position = await _resolve_offset(consumer, "position", tp)
        if highwater is not None and position is not None:
            _set_gauge(
                CONSUMER_LAG,
                max(0, highwater - position),
                topic=getattr(tp, "topic", "unknown"),
                partition=getattr(tp, "partition", 0),
                group_id="unknown",
            )


def _decode_record_value(msg: Any) -> dict[str, Any]:
    raw = getattr(msg, "value", msg)
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, (bytes, bytearray)):
        text = raw.decode("utf-8")
    elif isinstance(raw, str):
        text = raw
    else:
        raise ValueError("Unsupported message payload type")
    parsed = json.loads(text)
    if not isinstance(parsed, dict):
        raise ValueError("Decoded payload must be a JSON object")
    return parsed


async def _commit_batch_offsets(consumer: Any, records_by_tp: dict[Any, list[Any]]) -> None:
    if consumer is None or not hasattr(consumer, "commit"):
        return
    offsets_to_commit: dict[Any, int] = {}
    for tp, msgs in records_by_tp.items():
        if not msgs:
            continue
        max_offset = max(
            int(getattr(m, "offset", -1)) for m in msgs if getattr(m, "offset", None) is not None
        )
        if max_offset >= 0:
            next_offset = max_offset + 1
            prev = offsets_to_commit.get(tp)
            offsets_to_commit[tp] = next_offset if prev is None else max(prev, next_offset)
    if not offsets_to_commit:
        return
    res = consumer.commit(offsets_to_commit)
    if hasattr(res, "__await__"):
        await res


class BatchConsumerWorker:
    """Consumes Kafka batches, enriches records, retries sink writes, and routes DLQ failures."""

    def __init__(
        self,
        bootstrap_servers: str = "localhost:9092",
        topics: list[str] | tuple[str, ...] | None = None,
        group_id: str = "telemetry-workers",
        sink: TelemetrySink | Any = None,
        *,
        source_topic: str | None = None,
        dlq_topic: str = "sensor-telemetry-dlq",
        dlq_producer: Any | None = None,
        poll_timeout_ms: int = 100,
        max_retries: int = 3,
        retry_backoff_s: float | None = None,
        base_backoff: float = 0.01,
        stop_event: asyncio.Event | None = None,
    ) -> None:
        resolved_topics: list[str]
        if topics is not None:
            resolved_topics = list(topics)
        elif source_topic is not None:
            resolved_topics = [source_topic]
        else:
            resolved_topics = ["sensor-telemetry"]

        self.bootstrap_servers = bootstrap_servers
        self.topics = resolved_topics
        self.source_topic = source_topic or (
            resolved_topics[0] if resolved_topics else "sensor-telemetry"
        )
        self.group_id = group_id
        self.sink = sink
        self._sink = sink
        self.dlq_topic = dlq_topic
        self._dlq_producer = dlq_producer
        self.poll_timeout_ms = poll_timeout_ms
        self.max_retries = max_retries
        backoff_val = retry_backoff_s if retry_backoff_s is not None else base_backoff
        self.retry_backoff_s = backoff_val
        self.base_backoff = backoff_val
        self._stop_event = stop_event if stop_event is not None else asyncio.Event()
        self._consumer: Any | None = None
        self._producer: Any | None = dlq_producer
        self._running = False

    async def start(self) -> None:
        """Initialize and start Kafka consumer and DLQ producer clients."""
        if self._consumer is None:
            self._consumer = AIOKafkaConsumer(
                *self.topics,
                bootstrap_servers=self.bootstrap_servers,
                group_id=self.group_id,
                enable_auto_commit=False,
            )
        if self._dlq_producer is None:
            self._dlq_producer = AIOKafkaProducer(bootstrap_servers=self.bootstrap_servers)
            self._producer = self._dlq_producer
        await _invoke_maybe_async(getattr(self._consumer, "start", None))
        await _invoke_maybe_async(getattr(self._dlq_producer, "start", None))
        self._running = True

    async def _send_to_dlq(self, msg: Any, reason: str, error_category: str = "dlq") -> None:
        topic = getattr(msg, "topic", "unknown")
        partition = getattr(msg, "partition", 0)
        offset = getattr(msg, "offset", None)
        raw_val = getattr(msg, "value", b"")
        if isinstance(raw_val, (bytes, bytearray)):
            raw_payload = raw_val.decode("utf-8", errors="replace")
        else:
            raw_payload = str(raw_val)

        envelope = json.dumps(
            {
                "source_topic": topic,
                "partition": partition,
                "offset": offset,
                "error": reason,
                "error_category": error_category,
                "raw_payload": raw_payload,
            }
        ).encode("utf-8")

        producer = self._dlq_producer or self._producer
        if producer is not None:
            send_fn = getattr(producer, "send_and_wait", None) or getattr(producer, "send", None)
            if callable(send_fn):
                res = send_fn(self.dlq_topic, envelope)
                if hasattr(res, "__await__"):
                    await res

        _inc_metric(
            DLQ_VOLUME,
            topic=topic,
            reason=reason,
            error_category=error_category,
        )

    async def _write_sink_with_retry(self, record: dict[str, Any], msg: Any | None = None) -> None:
        sink = self.sink if self.sink is not None else self._sink
        topic = getattr(msg, "topic", "unknown")
        attempts = max(1, self.max_retries)
        last_exc: Exception | None = None

        write_batch_fn = getattr(sink, "write_batch", None)
        write_fn = getattr(sink, "write", None)

        for attempt in range(attempts):
            try:
                if callable(write_batch_fn):
                    await _invoke_maybe_async(write_batch_fn, [record])
                elif callable(write_fn):
                    await _invoke_maybe_async(write_fn, record)
                else:
                    raise RuntimeError("Sink implements neither write_batch nor write")
                return
            except Exception as exc:  # noqa: BLE001
                last_exc = exc
                _inc_metric(
                    RETRY_ATTEMPTS,
                    reason=str(exc) or "sink_write_failed",
                    topic=topic,
                )
                if attempt + 1 < attempts and self.retry_backoff_s > 0:
                    await asyncio.sleep(self.retry_backoff_s)

        assert last_exc is not None
        raise last_exc

    def _update_lag_metrics(self, offsets_to_commit: dict[TopicPartition, int]) -> None:
        for tp, next_offset in offsets_to_commit.items():
            _set_gauge(
                CONSUMER_LAG,
                max(0, next_offset),
                group_id=self.group_id,
                topic=getattr(tp, "topic", "unknown"),
                partition=str(getattr(tp, "partition", 0)),
            )

    async def _handle_record(self, msg: Any) -> None:
        try:
            decoded = _decode_record_value(msg)
            enriched = enrich_record(decoded)
        except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
            await self._send_to_dlq(msg, reason=str(exc), error_category="validation")
            return

        try:
            await self._write_sink_with_retry(enriched, msg=msg)
        except Exception as exc:  # noqa: BLE001
            await self._send_to_dlq(
                msg,
                reason=f"Sink write failed after retries: {exc}",
                error_category="sink_retry_exhausted",
            )

    async def _drain_batch(self, records_by_tp: dict[Any, list[Any]]) -> None:
        batch = [msg for msgs in records_by_tp.values() for msg in msgs]
        if not batch:
            return
        first_tp = next(iter(records_by_tp), None)
        topic_label = getattr(first_tp, "topic", "unknown")
        partition_label = getattr(first_tp, "partition", 0)
        _observe_metric(BATCH_SIZE, len(batch), topic=topic_label, partition=partition_label)
        for msg in batch:
            await self._handle_record(msg)
        await _update_worker_lag(self._consumer, records_by_tp)
        await _commit_batch_offsets(self._consumer, records_by_tp)

    async def run(self) -> None:
        """Poll records until stopped or consumer stream ends, then clean up clients."""
        assert self._consumer is not None
        self._running = True
        try:
            while self._running and not self._stop_event.is_set():
                try:
                    records_by_tp = await self._consumer.getmany()
                    if records_by_tp:
                        await self._drain_batch(records_by_tp)
                except (StopIteration, StopAsyncIteration, RuntimeError):
                    break
                except (OSError, ValueError, TypeError) as exc:
                    _inc_metric(
                        RETRY_ATTEMPTS,
                        reason=str(exc) or "worker_loop",
                        topic="unknown",
                    )
                    if self._stop_event.is_set():
                        break
        finally:
            await self.stop()

    async def stop(self) -> None:
        """Stop the run loop and close consumer and producer clients safely."""
        self._running = False
        self._stop_event.set()
        await _maybe_await_stop(self._consumer)
        await _maybe_await_stop(getattr(self, "_dlq_producer", None))
        if getattr(self, "_producer", None) is not getattr(self, "_dlq_producer", None):
            await _maybe_await_stop(getattr(self, "_producer", None))
