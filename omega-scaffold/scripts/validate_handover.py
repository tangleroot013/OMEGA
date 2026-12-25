#!/usr/bin/env python3
from __future__ import annotations

import argparse
import fnmatch
import json
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator

EXCLUDED_DIRS = {".git", ".github", ".venv", "venv", "node_modules", "__pycache__", ".pytest_cache"}


def is_excluded(path: Path, root: Path) -> bool:
    rel_parts = path.relative_to(root).parts
    return any(part in EXCLUDED_DIRS for part in rel_parts)


def discover_targets(target_path: str, all_repos: bool, root: Path) -> list[Path]:
    has_wildcard = any(ch in target_path for ch in ("*", "?", "["))
    if all_repos or has_wildcard:
        pattern = target_path.lstrip("./")
        found: list[Path] = []
        for candidate in sorted(root.rglob("*")):
            if not candidate.is_file() or is_excluded(candidate, root):
                continue
            rel_posix = candidate.relative_to(root).as_posix()
            if (
                fnmatch.fnmatchcase(rel_posix, pattern)
                or (pattern.startswith("**/") and fnmatch.fnmatchcase(rel_posix, pattern[3:]))
                or ("/" not in pattern and fnmatch.fnmatchcase(candidate.name, pattern))
            ):
                found.append(candidate)
        return found

    resolved = (root / target_path).resolve()
    if resolved.is_dir():
        return [
            p
            for p in sorted(resolved.rglob("handover.json"))
            if p.is_file() and not is_excluded(p, root)
        ]
    return [resolved]


def collect_warnings(data: dict[str, Any], label: str) -> list[str]:
    warnings: list[str] = []
    if not data.get("rollout_plan") and not data.get("runbook_url"):
        warnings.append(f"{label}: neither 'rollout_plan' nor 'runbook_url' is set.")
    signoffs = data.get("signoffs", {})
    if isinstance(signoffs, dict) and not signoffs.get("maintenance_lead_approved", False):
        warnings.append(f"{label}: 'signoffs.maintenance_lead_approved' is false or unset.")
    return warnings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate handover.json files against JSON Schema."
    )
    parser.add_argument("--path", required=True)
    parser.add_argument("--schema", required=True)
    parser.add_argument("--all-repos", action="store_true")
    parser.add_argument("--fail-on-warnings", action="store_true")
    parser.add_argument("--workspace", default=".")
    args = parser.parse_args(argv)

    root = Path(args.workspace).resolve()
    schema_path = Path(args.schema).resolve()
    if not schema_path.exists():
        print(f"::error::Schema not found: {schema_path}", file=sys.stderr)
        return 2

    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)

    targets = discover_targets(args.path, args.all_repos, root)
    if not targets:
        print(f"::error::No handover targets matched '{args.path}'.", file=sys.stderr)
        return 1

    errors: list[str] = []
    warnings: list[str] = []
    for target in targets:
        label = target.relative_to(root).as_posix() if target.is_relative_to(root) else str(target)
        if not target.exists():
            errors.append(f"{label}: file not found.")
            continue
        try:
            payload = json.loads(target.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{label}: invalid JSON at line {exc.lineno}, col {exc.colno}: {exc.msg}")
            continue

        for err in sorted(validator.iter_errors(payload), key=lambda e: list(e.path)):
            pointer = ".".join(str(p) for p in err.path) or "<root>"
            errors.append(f"{label} [{pointer}]: {err.message}")

        if isinstance(payload, dict):
            warnings.extend(collect_warnings(payload, label))

    for w in warnings:
        print(f"::warning::{w}")
    for e in errors:
        print(f"::error::{e}")

    if errors or (warnings and args.fail_on_warnings):
        return 1
    print(f"Validation succeeded with {len(errors)} error(s) and {len(warnings)} warning(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
