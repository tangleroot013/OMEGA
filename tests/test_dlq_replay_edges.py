from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from telemetry.dlq_replay import (
    _build_export_record,
    _matches_reason,
    extract_replay_payload,
    parse_dlq_envelope,
)


def test_parse_dlq_envelope_handles_bytes_dict_and_invalid() -> None:
    raw = json.dumps({"source_topic": "sensor-telemetry", "error": "validation"}).encode("utf-8")
    parsed = parse_dlq_envelope(raw)
    assert parsed is not None
    assert parsed["source_topic"] == "sensor-telemetry"
    assert parse_dlq_envelope("{bad json") is None
    assert parse_dlq_envelope(None) is None


def test_extract_replay_payload_and_reason_filter() -> None:
    env = {
        "source_topic": "sensor-telemetry",
        "error": "Sink write failed after retries: timeout",
        "raw_payload": json.dumps({"sensor_id": "s-42", "timestamp": 10.0, "value": 3.5}),
    }
    key, payload = extract_replay_payload(env)
    assert key == "s-42"
    assert isinstance(payload, dict) and payload["value"] == 3.5
    assert _matches_reason(env, "timeout") is True
    assert _matches_reason(env, "validation") is False
    rec = _build_export_record(SimpleNamespace(offset=7), env)
    assert rec["dlq_offset"] == 7
    assert rec["replay_key"] == "s-42"


def test_parse_dlq_envelope_rejects_non_dict_json() -> None:
    assert parse_dlq_envelope("[1, 2, 3]") is None
    assert parse_dlq_envelope({"already": "dict"}) == {"already": "dict"}


def test_matches_reason_and_export_fallback_fields() -> None:
    env = {"error": "Sink write failed: connection reset"}
    assert _matches_reason(env, None) is True
    assert _matches_reason(env, "connection reset") is True
    assert _matches_reason(env, "schema mismatch") is False


def test_parse_dlq_envelope_none_and_invalid_json() -> None:
    assert parse_dlq_envelope(None) is None
    assert parse_dlq_envelope("{not valid json") is None


def test_extract_replay_payload_keys_and_fallback() -> None:
    key, payload = extract_replay_payload({"payload": {"device_id": "dev-42", "temp": 21.5}})
    assert key == "dev-42"
    assert payload == {"device_id": "dev-42", "temp": 21.5}

    raw_key, raw_val = extract_replay_payload({"raw_payload": "plain-string-payload"})
    assert raw_key is None
    assert raw_val == "plain-string-payload"


@pytest.mark.asyncio
async def test_process_single_message_dry_run_and_filter() -> None:
    import json
    from types import SimpleNamespace

    from telemetry.dlq_replay import ReplayStats, _process_single_message

    stats = ReplayStats()
    msg_ok = SimpleNamespace(
        offset=1,
        value=json.dumps({"error": "timeout", "payload": {"id": "s1"}}).encode("utf-8"),
    )
    msg_skip = SimpleNamespace(
        offset=2,
        value=json.dumps({"error": "schema_err", "payload": {"id": "s2"}}).encode("utf-8"),
    )

    await _process_single_message(
        msg_ok,
        target_topic="out",
        reason_filter="timeout",
        dry_run=True,
        export_fh=None,
        producer=None,
        stats=stats,
    )
    await _process_single_message(
        msg_skip,
        target_topic="out",
        reason_filter="timeout",
        dry_run=True,
        export_fh=None,
        producer=None,
        stats=stats,
    )

    assert stats.inspected == 2
    assert stats.matched == 1
    assert stats.replayed == 1
    assert stats.skipped == 1


def test_build_export_record_includes_offset_and_error() -> None:
    from types import SimpleNamespace

    from telemetry.dlq_replay import _build_export_record

    msg = SimpleNamespace(offset=42)
    record = _build_export_record(msg, {"error": "bad payload", "payload": {"id": 9}})
    assert isinstance(record, dict)
    assert record["dlq_offset"] == 42
    assert record["error"] == "bad payload"
