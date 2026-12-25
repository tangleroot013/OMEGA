from __future__ import annotations

from pathlib import Path

from telemetry.script_converter import detect_script_family, export_converted_records


def test_detect_script_empty_and_nested_export(tmp_path: Path) -> None:
    assert detect_script_family("") == "empty"
    assert detect_script_family("   \n\t  ") == "empty"

    nested_out = tmp_path / "nested" / "dir" / "converted.jsonl"
    summary = export_converted_records(
        [{"text": "Hello"}],
        nested_out,
        target="ascii",
        fmt="jsonl",
    )
    assert summary.records_converted == 1
    assert nested_out.is_file()


def test_convert_text_normalization_modes() -> None:
    from telemetry.script_converter import convert_text

    assert convert_text("ABC", target="lower") == "abc"
    assert convert_text("e\u0301", target="nfc") == "\u00e9"
    assert convert_text("\uff21\uff22", target="nfkc") == "AB"
