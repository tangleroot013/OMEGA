"""Validate /artifact review decisions before committing."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def audit_manifest(manifest_path: Path) -> list[str]:
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    artifacts = data.get("artifacts", [])
    issues: list[str] = []
    for item in artifacts:
        name = item.get("path", "")
        status = item.get("status", "pending")
        unresolved = int(item.get("unresolved_comments", 0))
        if status != "approved":
            issues.append(f"{name}: status is '{status}' (expected 'approved')")
        if unresolved > 0:
            issues.append(f"{name}: {unresolved} unresolved comment(s) remaining")
    return issues


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate /artifact review decisions before committing."
    )
    parser.add_argument("manifest", type=Path, help="Path to JSON review state manifest")
    args = parser.parse_args(argv)
    if not args.manifest.is_file():
        print(f"Manifest not found: {args.manifest}", file=sys.stderr)
        return 2
    issues = audit_manifest(args.manifest)
    if issues:
        for issue in issues:
            print(f"BLOCKED: {issue}", file=sys.stderr)
        return 1
    print("APPROVED: All artifacts reviewed with zero unresolved comments.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
