from __future__ import annotations

from telemetry.dlq_replay import ReplayStats


def test_replay_stats_defaults_and_to_dict() -> None:
    stats = ReplayStats(inspected=5, matched=4, exported=2, replayed=3, skipped=1, failed=1)
    data = stats.to_dict()
    assert data == {
        "inspected": 5,
        "matched": 4,
        "exported": 2,
        "replayed": 3,
        "skipped": 1,
        "failed": 1,
    }
