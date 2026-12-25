"""User-friendly CLI/CLUI formatting and actionable error hints for OMEGA telemetry tools."""

from __future__ import annotations

import sys
from collections.abc import Iterable


def format_error_with_hint(message: str, next_step: str) -> str:
    """Return a clear error message paired with an inline next-step hint."""
    clean_msg = message.strip().rstrip(".")
    clean_hint = next_step.strip().rstrip(".")
    return f"Error: {clean_msg}.\n  Next step: {clean_hint}."


def print_banner(title: str, tips: Iterable[str] = ()) -> None:
    """Print a concise, scannable CLI/CLUI banner with optional quick tips."""
    print(f"=== {title} ===")
    for tip in tips:
        print(f"  * Hint: {tip}")


def report_and_exit(message: str, next_step: str, code: int = 1) -> int:
    """Write a formatted error and hint to stderr and return a non-zero exit code."""
    print(format_error_with_hint(message, next_step), file=sys.stderr)
    return code
