import asyncio
import json
from dataclasses import dataclass
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from telemetry.worker import BatchConsumerWorker


@dataclass
class FakeKafkaRecord:
    topic: str
    partition: int
    offset: int
    key: str | None
    value: bytes | None


class FakeTopicPartition:
    def __init__(self, topic: str, partition: int) -> None:
        self.topic = topic
        self.partition = partition

    def __hash__(self) -> int:
        return hash((self.topic, self.partition))

    def __eq__(self, other: object) -> bool:
        return isinstance(other, FakeTopicPartition) and (self.topic, self.partition) == (
            other.topic,
            other.partition,
        )


class InMemoryIdempotentPostgresSink:
    def __init__(self) -> None:
        self.rows: dict[tuple[str, float], dict[str, Any]] = {}
        self.write_calls = 0
        self.failures_remaining = 0

    async def start(self) -> None:
        return None

    async def write_batch(self, records: list[dict[str, Any]]) -> None:
        self.write_calls += 1
        if self.failures_remaining > 0:
            self.failures_remaining -= 1
            raise RuntimeError("Transient sink error")
        for rec in records:
            key = (str(rec["sensor_id"]), float(rec["timestamp"]))
            self.rows[key] = dict(rec)

    async def stop(self) -> None:
        return None


def _make_worker(
    sink: Any,
    batches: list[dict[FakeTopicPartition, list[FakeKafkaRecord]]],
    stop_event: asyncio.Event,
    max_retries: int = 3,
):
    worker = BatchConsumerWorker(
        bootstrap_servers="localhost:9092",
        source_topic="sensor-telemetry",
        dlq_topic="sensor-telemetry-dlq",
        group_id="test-workers",
        sink=sink,
        stop_event=stop_event,
        poll_timeout_ms=10,
        max_retries=max_retries,
        base_backoff=0.01,
    )
    consumer = MagicMock()
    consumer.commit = AsyncMock()
    consumer.highwater = MagicMock(return_value=10)
    it = iter(batches)

    async def _getmany(*_a: Any, **_kw: Any):
        try:
            return next(it)
        except StopIteration:
            stop_event.set()
            return {}

    consumer.getmany = AsyncMock(side_effect=_getmany)
    dlq = MagicMock()
    dlq.send_and_wait = AsyncMock()
    worker._consumer = consumer
    worker._dlq_producer = dlq
    worker._running = True
    return worker, consumer, dlq


@pytest.mark.asyncio
async def test_idempotent_batch_writes() -> None:
    sink = InMemoryIdempotentPostgresSink()
    stop_event = asyncio.Event()
    tp = FakeTopicPartition("sensor-telemetry", 0)
    b1 = {
        tp: [
            FakeKafkaRecord(
                "sensor-telemetry",
                0,
                0,
                "s1",
                json.dumps({"sensor_id": "s1", "timestamp": 1.0, "value": 10.0}).encode(),
            )
        ]
    }
    b2 = {
        tp: [
            FakeKafkaRecord(
                "sensor-telemetry",
                0,
                1,
                "s1",
                json.dumps({"sensor_id": "s1", "timestamp": 1.0, "value": 12.5}).encode(),
            )
        ]
    }
    worker, consumer, dlq = _make_worker(sink, [b1, b2], stop_event)
    await worker.run()
    assert len(sink.rows) == 1
    assert sink.rows[("s1", 1.0)]["value"] == 12.5
    assert dlq.send_and_wait.await_count == 0
    assert consumer.commit.await_count == 2


@pytest.mark.asyncio
async def test_transient_sink_retries() -> None:
    sink = InMemoryIdempotentPostgresSink()
    sink.failures_remaining = 2
    stop_event = asyncio.Event()
    tp = FakeTopicPartition("sensor-telemetry", 0)
    b1 = {
        tp: [
            FakeKafkaRecord(
                "sensor-telemetry",
                0,
                5,
                "s2",
                json.dumps({"sensor_id": "s2", "timestamp": 2.0, "value": 9.0}).encode(),
            )
        ]
    }
    worker, consumer, dlq = _make_worker(sink, [b1], stop_event, max_retries=3)
    with patch("telemetry.worker.RETRY_ATTEMPTS") as m_retry:
        m_retry.labels.return_value = MagicMock()
        await worker.run()
    assert sink.write_calls == 3
    assert ("s2", 2.0) in sink.rows
    assert dlq.send_and_wait.await_count == 0
    consumer.commit.assert_awaited_once_with({tp: 6})


@pytest.mark.asyncio
async def test_dlq_routing() -> None:
    sink = InMemoryIdempotentPostgresSink()
    sink.failures_remaining = 5
    stop_event = asyncio.Event()
    tp = FakeTopicPartition("sensor-telemetry", 0)
    b1 = {
        tp: [
            FakeKafkaRecord("sensor-telemetry", 0, 0, "bad", b"{broken"),
            FakeKafkaRecord(
                "sensor-telemetry", 0, 1, "missing", json.dumps({"sensor_id": "s3"}).encode()
            ),
            FakeKafkaRecord(
                "sensor-telemetry",
                0,
                2,
                "s4",
                json.dumps({"sensor_id": "s4", "timestamp": 3.0, "value": 5.0}).encode(),
            ),
        ]
    }
    worker, consumer, dlq = _make_worker(sink, [b1], stop_event, max_retries=1)
    with patch("telemetry.worker.DLQ_VOLUME") as m_dlq:
        m_dlq.labels.return_value = MagicMock()
        await worker.run()
    assert dlq.send_and_wait.await_count == 3
    consumer.commit.assert_awaited_once_with({tp: 3})
