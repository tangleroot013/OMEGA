import json
from dataclasses import dataclass
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from telemetry.dlq_replay import (
    extract_replay_payload,
    main,
    parse_dlq_envelope,
    replay_dlq_messages,
)


@dataclass
class FakeMsg:
    offset: int
    value: bytes | None


def test_parse_and_extract_replay_payload() -> None:
    raw = json.dumps(
        {
            "source_topic": "sensor-telemetry",
            "error": "Sink write failed after retries",
            "raw_payload": json.dumps(
                {"sensor_id": "node-7", "timestamp": 1700000000.0, "value": 24.5}
            ),
        }
    ).encode("utf-8")
    env = parse_dlq_envelope(raw)
    assert env is not None
    key, payload = extract_replay_payload(env)
    assert key == "node-7"
    assert payload == {"sensor_id": "node-7", "timestamp": 1700000000.0, "value": 24.5}


@pytest.mark.asyncio
async def test_replay_exports_matched_envelopes_to_jsonl(tmp_path: Path) -> None:
    matched_env = json.dumps(
        {
            "source_topic": "sensor-telemetry",
            "error": "Sink write failed after retries",
            "raw_payload": json.dumps({"sensor_id": "s-1", "timestamp": 10.0, "value": 21.0}),
        }
    ).encode("utf-8")
    unmatched_env = json.dumps(
        {
            "source_topic": "sensor-telemetry",
            "error": "Validation error: missing field",
            "raw_payload": json.dumps({"sensor_id": "s-2"}),
        }
    ).encode("utf-8")
    batches = iter([{"tp": [FakeMsg(3, matched_env), FakeMsg(4, unmatched_env)]}, {}])

    consumer = MagicMock()
    consumer.start = AsyncMock()
    consumer.stop = AsyncMock()
    consumer.getmany = AsyncMock(side_effect=lambda **_kw: next(batches))

    out_file = tmp_path / "dlq_export.jsonl"
    with patch("telemetry.dlq_replay.AIOKafkaConsumer", return_value=consumer):
        stats = await replay_dlq_messages(
            bootstrap_servers="localhost:9092",
            dlq_topic="sensor-telemetry-dlq",
            target_topic="sensor-telemetry",
            group_id="test-group",
            reason_filter="Sink write failed",
            dry_run=True,
            export_jsonl=out_file,
        )

    assert stats.inspected == 2
    assert stats.matched == 1
    assert stats.exported == 1
    assert stats.replayed == 1
    lines = out_file.read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 1
    exported = json.loads(lines[0])
    assert exported["dlq_offset"] == 3
    assert exported["replay_key"] == "s-1"
    assert exported["parsed_payload"]["value"] == 21.0


def test_cli_main_passes_export_jsonl(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    out_file = tmp_path / "out.jsonl"
    with patch("telemetry.dlq_replay.replay_dlq_messages", new=AsyncMock()) as m_replay:
        rc = main(
            [
                "--dlq-topic",
                "dlq",
                "--target-topic",
                "out",
                "--yes",
                "--export-jsonl",
                str(out_file),
            ]
        )
    assert rc == 0
    assert m_replay.await_args.kwargs["export_jsonl"] == str(out_file)
    captured = capsys.readouterr()
    assert json.loads(captured.out)["exported"] == 0
