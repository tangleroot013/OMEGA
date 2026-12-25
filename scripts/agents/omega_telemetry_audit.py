#!/usr/bin/env python3
"""Scan project files for unexpected telemetry or tracking terms."""

import argparse
import pathlib
import sys

SUSPICIOUS_TERMS = [
    "telemetry",
    "tracking",
    "analytics",
    "google-analytics",
    "mixpanel",
    "segment",
    "sentry",
    "newrelic",
    "amplitude",
]

ALLOWED_EXTENSIONS = {".txt", ".json", ".yaml", ".yml", ".toml", ".py", ".sh", ".md"}
SKIP_DIRS = {".git", ".venv", "venv", "__pycache__", ".pytest_cache", ".ruff_cache", "node_modules"}


def scan_directory(root: pathlib.Path) -> list[str]:
    findings: list[str] = []
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.suffix.lower() not in ALLOWED_EXTENSIONS:
            continue
        try:
            content = path.read_text(encoding="utf-8", errors="ignore").lower()
        except OSError:
            continue
        for term in SUSPICIOUS_TERMS:
            if term in content:
                rel = path.relative_to(root)
                findings.append(f"Reference to telemetry term '{term}' found in {rel}")
    return findings


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit repository for telemetry terms.")
    parser.add_argument("--root", default=".", help="Target directory to audit")
    args = parser.parse_args()

    root = pathlib.Path(args.root).resolve()
    findings = scan_directory(root)
    if not findings:
        print("[OK] Audit complete: No telemetry or external tracking endpoints detected.")
        return 0

    for item in findings:
        print(f"[INFO] {item}")
    print(f"\n[INFO] Audit complete: Found {len(findings)} reference(s) for review.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
