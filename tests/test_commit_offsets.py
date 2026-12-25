from __future__ import annotations

from dataclasses import dataclass
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from telemetry.worker import _commit_batch_offsets


@dataclass(frozen=True)
class FakeTopicPartition:
    topic: str
    partition: int


@pytest.mark.asyncio
async def test_commit_batch_offsets_commits_max_plus_one() -> None:
    tp = FakeTopicPartition(topic="sensor-telemetry", partition=0)
    msgs = [
        SimpleNamespace(offset=10),
        SimpleNamespace(offset=14),
        SimpleNamespace(offset=12),
    ]
    consumer = SimpleNamespace(commit=AsyncMock())

    await _commit_batch_offsets(consumer, {tp: msgs})

    consumer.commit.assert_awaited_once_with({tp: 15})
