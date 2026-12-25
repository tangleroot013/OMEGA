from __future__ import annotations

from pathlib import Path

from telemetry.script_converter import export_converted_records, summarize_script_batch


def test_summarize_script_batch_and_custom_field(tmp_path: Path) -> None:
    rows = [
        {"payload_msg": "Hello world"},
        {"payload_msg": "Привет"},
        {"payload_msg": ""},
    ]
    summary = summarize_script_batch(rows, text_field="payload_msg")
    assert summary["latin"] == 1
    assert summary["cyrillic"] == 1
    assert summary["empty"] == 1

    out = tmp_path / "custom_field.jsonl"
    exported = export_converted_records(
        rows, out, target="ascii", fmt="jsonl", text_field="payload_msg"
    )
    assert exported.records_converted == 3
    assert out.is_file()


def test_export_jsonl_writes_valid_lines(tmp_path: Path) -> None:
    import json

    out = tmp_path / "lines.jsonl"
    summary = export_converted_records(
        [{"text": "Café"}, {"text": "Naïve"}],
        out,
        target="ascii",
        fmt="jsonl",
    )
    assert summary.output_format == "jsonl"
    lines = [
        json.loads(line) for line in out.read_text(encoding="utf-8").splitlines() if line.strip()
    ]
    assert len(lines) == 2
    assert lines[1]["converted_text"] == "Naive"


def test_export_csv_and_markdown_table_output(tmp_path: Path) -> None:
    csv_out = tmp_path / "rows.csv"
    md_out = tmp_path / "rows.md"
    rows = [{"text": "Café | Bar"}]

    export_converted_records(rows, csv_out, target="ascii", fmt="csv")
    export_converted_records(rows, md_out, target="ascii", fmt="md")

    assert r"Cafe \| Bar" in md_out.read_text(encoding="utf-8")
    assert "Cafe | Bar" in csv_out.read_text(encoding="utf-8")
