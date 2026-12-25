import asyncio
import json
import logging
import time
from typing import Any

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer, TopicPartition

from telemetry.observability import BATCH_SIZE, CONSUMER_LAG, DLQ_VOLUME, RETRY_ATTEMPTS
from telemetry.sinks import TelemetrySink

logger = logging.getLogger("telemetry.worker")


def enrich_record(record_value: dict[str, Any]) -> dict[str, Any]:
    if "sensor_id" not in record_value or "value" not in record_value:
        raise ValueError("Missing required telemetry fields: sensor_id or value")
    return {
        "sensor_id": record_value["sensor_id"],
        "timestamp": float(record_value.get("timestamp", time.time())),
        "value": float(record_value["value"]),
        "enriched": True,
        "processed_at": time.time(),
    }


async def _update_worker_lag(consumer: Any, records_by_tp: dict[Any, list[Any]]) -> None:
    for tp in records_by_tp:
        highwater = await consumer.highwater(tp)
        position = await consumer.position(tp)
        if highwater is not None and position is not None:
            CONSUMER_LAG.labels(topic=tp.topic, partition=tp.partition).set(
                max(0, highwater - position)
            )


class BatchConsumerWorker:
    def __init__(
        self,
        bootstrap_servers: str,
        source_topic: str,
        dlq_topic: str,
        group_id: str,
        sink: TelemetrySink,
        stop_event: asyncio.Event | None = None,
        batch_size: int = 50,
        poll_timeout_ms: int = 250,
        max_retries: int = 3,
        base_backoff: float = 0.2,
    ) -> None:
        self.bootstrap_servers = bootstrap_servers
        self.source_topic = source_topic
        self.dlq_topic = dlq_topic
        self.group_id = group_id
        self.sink = sink
        self._stop_event = stop_event or asyncio.Event()
        self.batch_size = batch_size
        self.poll_timeout_ms = poll_timeout_ms
        self.max_retries = max_retries
        self.base_backoff = base_backoff
        self._consumer: AIOKafkaConsumer | None = None
        self._dlq_producer: AIOKafkaProducer | None = None
        self._running = False

    async def start(self) -> None:
        await self.sink.start()
        self._consumer = AIOKafkaConsumer(
            self.source_topic,
            bootstrap_servers=self.bootstrap_servers,
            group_id=self.group_id,
            enable_auto_commit=False,
            auto_offset_reset="earliest",
            key_deserializer=lambda k: k.decode("utf-8") if k else None,
        )
        self._dlq_producer = AIOKafkaProducer(
            bootstrap_servers=self.bootstrap_servers,
            key_serializer=lambda k: k.encode("utf-8") if k else None,
            value_serializer=lambda v: json.dumps(v).encode("utf-8"),
            acks="all",
        )
        await self._consumer.start()
        await self._dlq_producer.start()
        self._running = True

    async def _send_to_dlq(self, msg: Any, reason: str, error_category: str) -> None:
        assert self._dlq_producer is not None
        raw_value: bytes | None = msg.value
        envelope = {
            "source_topic": self.source_topic,
            "partition": msg.partition,
            "offset": msg.offset,
            "error": reason,
            "failed_at": time.time(),
            "raw_payload": raw_value.decode("utf-8", errors="replace") if raw_value else None,
        }
        await self._dlq_producer.send_and_wait(self.dlq_topic, value=envelope, key=msg.key)
        DLQ_VOLUME.labels(
            source_topic=self.source_topic, dlq_topic=self.dlq_topic, reason=error_category
        ).inc()

    async def _write_sink_with_retry(
        self, enriched_records: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        if not enriched_records:
            return []
        for attempt in range(self.max_retries + 1):
            try:
                await self.sink.write_batch(enriched_records)
                return []
            except (OSError, TimeoutError, RuntimeError, ValueError) as exc:
                logger.warning("write_batch failed on attempt %d: %s", attempt + 1, exc)
                if attempt == self.max_retries:
                    return enriched_records
                RETRY_ATTEMPTS.labels(
                    component="worker", topic=self.source_topic, reason="sink_write_error"
                ).inc()
                await asyncio.sleep(self.base_backoff * (2**attempt))
        return enriched_records

    def _update_lag_metrics(self, offsets_to_commit: dict[TopicPartition, int]) -> None:
        assert self._consumer is not None
        for tp, next_offset in offsets_to_commit.items():
            highwater = self._consumer.highwater(tp)
            if highwater is not None:
                CONSUMER_LAG.labels(
                    group_id=self.group_id, topic=tp.topic, partition=str(tp.partition)
                ).set(max(0, highwater - next_offset))

    async def _drain_batch(self, records_by_tp: dict[Any, list[Any]]) -> None:
        batch = [msg for msgs in records_by_tp.values() for msg in msgs]
        if not batch:
            return
        BATCH_SIZE.observe(len(batch))
        if hasattr(self, "_handle_batch"):
            await self._handle_batch(batch)
        elif hasattr(self, "_process_batch"):
            await self._process_batch(batch)
        await _update_worker_lag(self._consumer, records_by_tp)

    async def run(self) -> None:
        assert self._consumer is not None
        while self._running and not self._stop_event.is_set():
            try:
                records_by_tp = await self._consumer.getmany()
                if records_by_tp:
                    await self._drain_batch(records_by_tp)
            except (OSError, ValueError, RuntimeError):
                RETRY_ATTEMPTS.inc()
                if not self._running:
                    break
        await self.stop()

    async def stop(self) -> None:
        self._running = False
        self._stop_event.set()
        if self._consumer:
            await self._consumer.stop()
        if self._dlq_producer:
            await self._dlq_producer.stop()
        await self.sink.stop()
