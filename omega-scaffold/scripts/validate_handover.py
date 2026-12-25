"""Validate handover JSON artifacts against the handover JSON Schema."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Validate handover.json files against JSON Schema."
    )
    parser.add_argument(
        "paths",
        nargs="+",
        type=Path,
        help="Paths to handover JSON files to validate.",
    )
    parser.add_argument(
        "--schema",
        type=Path,
        required=True,
        help="Path to the handover JSON Schema file.",
    )
    return parser.parse_args(argv)


def _load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _validate_required_keys(payload: Any, schema: dict[str, Any]) -> list[str]:
    if not isinstance(payload, dict):
        return ["top-level payload must be a JSON object"]
    required = schema.get("required", [])
    if not isinstance(required, list):
        return []
    return [f"missing required key '{key}'" for key in required if key not in payload]


def _check_schema(payload: Any, schema: dict[str, Any]) -> list[str]:
    try:
        import jsonschema  # type: ignore[import-not-found]
    except ImportError:
        return _validate_required_keys(payload, schema)

    validator = jsonschema.Draft202012Validator(schema)
    return [err.message for err in validator.iter_errors(payload)]


def _validate_file(file_path: Path, schema: dict[str, Any]) -> list[str]:
    if not file_path.is_file():
        return [
            f"{file_path}: file not found -> Next: check the handover JSON file path and try again"
        ]
    try:
        payload = _load_json(file_path)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        return [f"{file_path}: invalid JSON ({exc})"]
    errors = _check_schema(payload, schema)
    return [f"{file_path}: {err}" for err in errors]


def _load_schema_safe(schema_path: Path) -> tuple[dict[str, Any] | None, str | None]:
    if not schema_path.is_file():
        return (
            None,
            f"{schema_path}: schema missing -> Next: pass --schema <path/to/schema.json>",
        )
    try:
        loaded = _load_json(schema_path)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        return None, f"{schema_path}: invalid schema JSON ({exc})"
    if not isinstance(loaded, dict):
        return None, f"{schema_path}: schema root must be a JSON object"
    return loaded, None


def main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv)
    schema, schema_err = _load_schema_safe(args.schema)
    if schema_err is not None or schema is None:
        print(schema_err or f"{args.schema}: failed to load schema")
        return 1

    all_errors: list[str] = []
    for target in args.paths:
        all_errors.extend(_validate_file(target, schema))

    for message in all_errors:
        print(message)

    return 1 if all_errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
