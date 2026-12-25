from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, MagicMock

import pytest

from telemetry.worker import BatchConsumerWorker


@pytest.mark.asyncio
async def test_worker_empty_batch_and_stop_cleanup() -> None:
    stop_event = asyncio.Event()
    sink = MagicMock()
    worker = BatchConsumerWorker(
        bootstrap_servers="localhost:9092",
        topics=["sensor-telemetry"],
        group_id="lifecycle-group",
        sink=sink,
        stop_event=stop_event,
    )
    consumer = MagicMock()

    async def _poll_once() -> dict[object, list[object]]:
        stop_event.set()
        return {}

    consumer.getmany = AsyncMock(side_effect=_poll_once)
    consumer.stop = AsyncMock()
    dlq = MagicMock()
    dlq.stop = AsyncMock()

    worker._consumer = consumer
    worker._dlq_producer = dlq
    worker._producer = dlq

    await worker.run()

    consumer.stop.assert_awaited_once()
    dlq.stop.assert_awaited_once()
