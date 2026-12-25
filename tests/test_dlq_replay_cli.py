from __future__ import annotations

import json

import pytest

from telemetry import dlq_replay
from telemetry.dlq_replay import ReplayStats


def test_main_dry_run_prints_banner_and_stats(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    async def _fake_replay(*args: object, **kwargs: object) -> ReplayStats:
        assert kwargs.get("dry_run") is True
        return ReplayStats(inspected=2, matched=2, replayed=2)

    monkeypatch.setattr(dlq_replay, "replay_dlq_messages", _fake_replay)

    rc = dlq_replay.main(
        [
            "--bootstrap-servers",
            "localhost:9092",
            "--dlq-topic",
            "sensor-telemetry-dlq",
            "--target-topic",
            "sensor-telemetry",
            "--dry-run",
        ]
    )
    captured = capsys.readouterr()

    assert rc == 0
    assert "OMEGA DLQ Replay (Dry Run)" in captured.out
    stats, _ = json.JSONDecoder().raw_decode(captured.out[captured.out.index("{") :])
    assert stats["replayed"] == 2


def test_main_cancellation_skips_replay(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    called = False

    async def _fake_replay(*args: object, **kwargs: object) -> ReplayStats:
        nonlocal called
        called = True
        return ReplayStats()

    monkeypatch.setattr(dlq_replay, "confirm_action", lambda *a, **kw: False)
    monkeypatch.setattr(dlq_replay, "replay_dlq_messages", _fake_replay)

    rc = dlq_replay.main(
        [
            "--dlq-topic",
            "sensor-telemetry-dlq",
            "--target-topic",
            "sensor-telemetry",
        ]
    )
    captured = capsys.readouterr()

    assert rc == 0
    assert called is False
    assert "Replay cancelled." in captured.out
    assert "--dry-run" in captured.out


def test_main_error_writes_hint_to_stderr(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    async def _failing_replay(*args: object, **kwargs: object) -> ReplayStats:
        raise RuntimeError("Failed to connect to Kafka at localhost:9092")

    monkeypatch.setattr(dlq_replay, "replay_dlq_messages", _failing_replay)

    rc = dlq_replay.main(
        [
            "--dlq-topic",
            "sensor-telemetry-dlq",
            "--target-topic",
            "sensor-telemetry",
            "--yes",
        ]
    )
    captured = capsys.readouterr()

    assert rc == 1
    assert "DLQ replay failed:" in captured.err
    assert "Next step:" in captured.err
