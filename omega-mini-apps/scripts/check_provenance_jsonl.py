from __future__ import annotations

import argparse
import json
import pathlib
import sys


def validate_provenance_file(path: pathlib.Path, *, allow_blank_lines: bool = False) -> list[str]:
    if path.is_symlink():
        return [f"{path}: refusing symlink target"]
    if not path.exists():
        return []

    raw = path.read_bytes()
    if not raw:
        return []
    if not raw.endswith(b"\n"):
        return [f"{path}: missing trailing newline"]

    text = raw.decode("utf-8")
    # Split preserving trailing empty element after final newline.
    lines = text.split("\n")[:-1]

    errors: list[str] = []
    for idx, line in enumerate(lines, start=1):
        if line == "":
            if not allow_blank_lines:
                errors.append(f"{path}:{idx}: blank line not allowed in provenance JSONL")
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as exc:
            errors.append(f"{path}:{idx}: invalid JSON ({exc.msg})")
            continue
        if not isinstance(obj, dict):
            errors.append(f"{path}:{idx}: expected JSON object, got {type(obj).__name__}")
            continue
        canonical = json.dumps(obj, sort_keys=True, separators=(",", ":"))
        if line != canonical:
            errors.append(f"{path}:{idx}: non-compact or unsorted JSONL line")

    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate compact JSONL in manifests/provenance.jsonl"
    )
    parser.add_argument(
        "--path",
        type=pathlib.Path,
        default=pathlib.Path("manifests/provenance.jsonl"),
    )
    parser.add_argument("--allow-blank-lines", action="store_true")
    args = parser.parse_args(argv)

    errors = validate_provenance_file(args.path, allow_blank_lines=args.allow_blank_lines)
    if errors:
        for err in errors:
            print(err, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
