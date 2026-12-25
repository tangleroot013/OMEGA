from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

SCRIPT_PATH = (
    Path(__file__).resolve().parents[1] / "omega-scaffold" / "scripts" / "validate_handover.py"
)


def _load_validate_handover_main():
    spec = importlib.util.spec_from_file_location("validate_handover", SCRIPT_PATH)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.main


def test_missing_schema_returns_nonzero(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    main = _load_validate_handover_main()
    payload_file = tmp_path / "handover.json"
    payload_file.write_text('{"status": "ok"}', encoding="utf-8")
    missing_schema = tmp_path / "does_not_exist.schema.json"

    rc = main([str(payload_file), "--schema", str(missing_schema)])
    captured = capsys.readouterr()

    assert rc == 1
    assert "schema missing" in captured.out
    assert "--schema" in captured.out


def test_invalid_json_payload_returns_nonzero(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    main = _load_validate_handover_main()
    schema_file = tmp_path / "handover.schema.json"
    schema_file.write_text(
        json.dumps({"type": "object", "required": ["status"]}),
        encoding="utf-8",
    )
    bad_payload = tmp_path / "bad.json"
    bad_payload.write_text("{not valid json", encoding="utf-8")

    rc = main([str(bad_payload), "--schema", str(schema_file)])
    captured = capsys.readouterr()

    assert rc == 1
    assert "invalid JSON" in captured.out


def test_valid_payload_returns_zero(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    main = _load_validate_handover_main()
    schema_file = tmp_path / "handover.schema.json"
    schema_file.write_text(
        json.dumps(
            {
                "type": "object",
                "required": ["status", "owner"],
                "properties": {
                    "status": {"type": "string"},
                    "owner": {"type": "string"},
                },
            }
        ),
        encoding="utf-8",
    )
    valid_payload = tmp_path / "valid.json"
    valid_payload.write_text(
        json.dumps({"status": "ready", "owner": "omega"}),
        encoding="utf-8",
    )

    rc = main([str(valid_payload), "--schema", str(schema_file)])
    captured = capsys.readouterr()

    assert rc == 0
    assert captured.out.strip() == ""


def test_missing_required_keys_returns_nonzero(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    main = _load_validate_handover_main()
    schema_file = tmp_path / "handover.schema.json"
    schema_file.write_text(
        json.dumps(
            {
                "type": "object",
                "required": ["status", "owner"],
                "properties": {
                    "status": {"type": "string"},
                    "owner": {"type": "string"},
                },
            }
        ),
        encoding="utf-8",
    )
    incomplete_payload = tmp_path / "incomplete.json"
    incomplete_payload.write_text(
        json.dumps({"status": "in_progress"}),
        encoding="utf-8",
    )

    rc = main([str(incomplete_payload), "--schema", str(schema_file)])
    captured = capsys.readouterr()

    assert rc == 1
    assert "owner" in captured.out


def test_non_object_json_root_returns_nonzero(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    main = _load_validate_handover_main()
    schema_file = tmp_path / "handover.schema.json"
    schema_file.write_text(
        json.dumps({"type": "object", "required": ["status"]}),
        encoding="utf-8",
    )
    list_payload = tmp_path / "list_root.json"
    list_payload.write_text(json.dumps(["status", "ok"]), encoding="utf-8")

    rc = main([str(list_payload), "--schema", str(schema_file)])
    captured = capsys.readouterr()

    assert rc == 1
    assert captured.out.strip() != ""


def test_non_object_schema_root_returns_nonzero(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    main = _load_validate_handover_main()
    schema_file = tmp_path / "list_schema.json"
    schema_file.write_text("[1, 2, 3]", encoding="utf-8")
    payload_file = tmp_path / "payload.json"
    payload_file.write_text('{"status": "ok"}', encoding="utf-8")

    rc = main([str(payload_file), "--schema", str(schema_file)])
    captured = capsys.readouterr()

    assert rc == 1
    assert "schema root must be a JSON object" in captured.out
