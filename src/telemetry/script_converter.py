"""Automatic multi-script converter and exporter for OMEGA."""

from __future__ import annotations

import argparse
import csv
import json
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Any

SUPPORTED_FORMATS = ("jsonl", "json", "csv", "md")
SUPPORTED_TARGETS = ("ascii", "nfc", "nfkc", "upper", "lower")


@dataclass
class ExportSummary:
    """Summary of script conversion and file export."""

    records_converted: int
    target_script: str
    output_path: str
    output_format: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "records_converted": self.records_converted,
            "target_script": self.target_script,
            "output_path": self.output_path,
            "output_format": self.output_format,
        }


def detect_script_family(text: str) -> str:
    """Classify dominant Unicode script family present in text."""
    counts: dict[str, int] = {}
    for ch in text:
        if ch.isspace() or unicodedata.category(ch).startswith("P"):
            continue
        name = unicodedata.name(ch, "")
        if "CYRILLIC" in name:
            family = "cyrillic"
        elif "ARABIC" in name:
            family = "arabic"
        elif "CJK" in name or "HIRAGANA" in name or "KATAKANA" in name:
            family = "cjk"
        elif "GREEK" in name:
            family = "greek"
        elif "LATIN" in name or ch.isascii():
            family = "latin"
        else:
            family = "other"
        counts[family] = counts.get(family, 0) + 1
    if not text or not counts:
        return "empty"
    return max(counts.items(), key=lambda item: item[1])[0]


def convert_text(text: str, target: str = "ascii") -> str:
    """Convert text to a normalized form or ASCII transliteration."""
    mode = target.strip().lower()
    if mode == "nfc":
        return unicodedata.normalize("NFC", text)
    if mode == "nfkc":
        return unicodedata.normalize("NFKC", text)
    if mode == "upper":
        return unicodedata.normalize("NFC", text).upper()
    if mode == "lower":
        return unicodedata.normalize("NFC", text).lower()
    if mode == "ascii":
        normalized = unicodedata.normalize("NFKD", text)
        return normalized.encode("ascii", errors="ignore").decode("ascii")
    raise ValueError(
        f"Unsupported conversion target '{target}'. Next step: choose one of {SUPPORTED_TARGETS}."
    )


def export_converted_records(
    items: list[dict[str, Any]],
    output_path: str | Path,
    *,
    target: str = "ascii",
    fmt: str = "jsonl",
    text_field: str = "text",
) -> ExportSummary:
    """Convert text fields across items and export to jsonl, json, csv, or md."""
    out_fmt = fmt.strip().lower()
    if out_fmt not in SUPPORTED_FORMATS:
        raise ValueError(
            f"Unsupported export format '{fmt}'. Next step: use one of {SUPPORTED_FORMATS}."
        )

    out_file = Path(output_path)
    out_file.parent.mkdir(parents=True, exist_ok=True)

    converted_rows: list[dict[str, Any]] = []
    for idx, item in enumerate(items):
        raw_text = str(item.get(text_field, ""))
        converted_rows.append(
            {
                "index": idx,
                "source_script": detect_script_family(raw_text),
                "target_script": target,
                "source_text": raw_text,
                "converted_text": convert_text(raw_text, target=target),
            }
        )

    if out_fmt == "jsonl":
        with out_file.open("w", encoding="utf-8") as fh:
            for row in converted_rows:
                fh.write(json.dumps(row, ensure_ascii=False) + "\n")
    elif out_fmt == "json":
        out_file.write_text(
            json.dumps(converted_rows, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    elif out_fmt == "csv":
        fieldnames = ["index", "source_script", "target_script", "source_text", "converted_text"]
        with out_file.open("w", encoding="utf-8", newline="") as fh:
            writer = csv.DictWriter(fh, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(converted_rows)
    elif out_fmt == "md":
        lines = [
            "| Index | Source Script | Target | Source Text | Converted Text |",
            "| --- | --- | --- | --- | --- |",
        ]
        for row in converted_rows:
            src_escaped = str(row["source_text"]).replace("|", "\\|")
            dst_escaped = str(row["converted_text"]).replace("|", "\\|")
            lines.append(
                f"| {row['index']} | {row['source_script']} | {row['target_script']} "
                f"| {src_escaped} | {dst_escaped} |"
            )
        out_file.write_text("\n".join(lines) + "\n", encoding="utf-8")

    return ExportSummary(
        records_converted=len(converted_rows),
        target_script=target,
        output_path=str(out_file),
        output_format=out_fmt,
    )


def _load_input_records(input_path: Path) -> list[dict[str, Any]]:
    if not input_path.is_file():
        raise FileNotFoundError(
            f"Input file not found: {input_path}. "
            "Next step: pass a valid JSONL, JSON, or plain-text file path."
        )
    raw = input_path.read_text(encoding="utf-8").strip()
    if not raw:
        return []
    if input_path.suffix.lower() == ".json":
        data = json.loads(raw)
        if isinstance(data, list):
            return [item if isinstance(item, dict) else {"text": str(item)} for item in data]
        if isinstance(data, dict):
            return [data]
    records: list[dict[str, Any]] = []
    for line in raw.splitlines():
        cleaned = line.strip()
        if not cleaned:
            continue
        try:
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict):
                records.append(parsed)
            else:
                records.append({"text": str(parsed)})
        except ValueError:
            records.append({"text": cleaned})
    return records


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Automatically detect and convert multi-script text and export results."
    )
    parser.add_argument("--input", required=True, help="Path to input .jsonl, .json, or text file")
    parser.add_argument("--output", required=True, help="Path to output file")
    parser.add_argument(
        "--target",
        default="ascii",
        choices=SUPPORTED_TARGETS,
        help="Conversion mode (default: ascii)",
    )
    parser.add_argument(
        "--format",
        default="jsonl",
        choices=SUPPORTED_FORMATS,
        help="Export format (default: jsonl)",
    )
    parser.add_argument("--text-field", default="text", help="Record text key (default: text)")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = _build_parser().parse_args(argv)
    try:
        items = _load_input_records(Path(args.input))
        summary = export_converted_records(
            items,
            args.output,
            target=args.target,
            fmt=args.format,
            text_field=args.text_field,
        )
    except (OSError, ValueError) as exc:
        print(f"Error: {exc}")
        return 1
    print(json.dumps(summary.to_dict(), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())


def summarize_script_batch(
    items: list[dict[str, Any]],
    *,
    text_field: str = "text",
) -> dict[str, int]:
    """Count detected Unicode script families across a batch of records."""
    counts: dict[str, int] = {}
    for item in items:
        family = detect_script_family(str(item.get(text_field, "")))
        counts[family] = counts.get(family, 0) + 1
    return counts
