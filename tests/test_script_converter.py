from __future__ import annotations

import json
from pathlib import Path

import pytest

from telemetry.script_converter import (
    convert_text,
    detect_script_family,
    export_converted_records,
    main,
)


def test_detect_script_and_convert_text() -> None:
    assert detect_script_family("Привет мир") == "cyrillic"
    assert detect_script_family("مرحبا بالعالم") == "arabic"
    assert detect_script_family("日本語テスト") == "cjk"
    assert detect_script_family("Hello world") == "latin"
    assert convert_text("Café naïve", target="ascii") == "Cafe naive"
    assert convert_text("hello", target="upper") == "HELLO"

    with pytest.raises(ValueError, match="Next step:"):
        convert_text("abc", target="unknown_mode")


def test_export_formats_and_cli_error(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    records = [{"text": "Café"}, {"text": "Résumé"}]
    for fmt, suffix in (("jsonl", ".jsonl"), ("json", ".json"), ("csv", ".csv"), ("md", ".md")):
        out_file = tmp_path / f"out{suffix}"
        summary = export_converted_records(records, out_file, target="ascii", fmt=fmt)
        assert out_file.is_file()
        assert summary.records_converted == 2

    json_out = tmp_path / "out.json"
    loaded = json.loads(json_out.read_text(encoding="utf-8"))
    assert loaded[0]["converted_text"] == "Cafe"

    rc = main(
        ["--input", str(tmp_path / "does_not_exist.jsonl"), "--output", str(tmp_path / "x.jsonl")]
    )
    captured = capsys.readouterr()
    assert rc == 1
    assert "Next step:" in captured.out


def test_cli_plain_text_input_and_export(tmp_path: Path) -> None:
    src_file = tmp_path / "notes.txt"
    out_file = tmp_path / "notes_out.json"
    src_file.write_text("Über cool\n\nSecond line\n", encoding="utf-8")

    rc = main(
        [
            "--input",
            str(src_file),
            "--output",
            str(out_file),
            "--target",
            "ascii",
            "--format",
            "json",
        ]
    )
    assert rc == 0
    rows = json.loads(out_file.read_text(encoding="utf-8"))
    assert len(rows) == 2
    assert rows[0]["converted_text"] == "Uber cool"
