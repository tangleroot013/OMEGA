"""Lightweight interactive prompts with inline guidance and safe non-TTY fallbacks."""

from __future__ import annotations

from collections.abc import Callable


def prompt_with_hint(
    question: str,
    *,
    hint: str,
    default: str | None = None,
    input_fn: Callable[[str], str] = input,
) -> str:
    """Prompt the user with an inline hint and return input or default when empty."""
    default_label = f" [{default}]" if default is not None else ""
    full_prompt = f"{question}{default_label}\n  Hint ({hint}): "
    try:
        raw = input_fn(full_prompt).strip()
    except (EOFError, KeyboardInterrupt):
        return default if default is not None else ""
    if not raw and default is not None:
        return default
    return raw


def confirm_action(
    action_description: str,
    *,
    hint: str = "Type 'y' or 'yes' to continue, or press Enter to cancel safely",
    default_yes: bool = False,
    input_fn: Callable[[str], str] = input,
) -> bool:
    """Ask for explicit confirmation before running a write or replay action."""
    suffix = " [Y/n]" if default_yes else " [y/N]"
    full_prompt = f"Confirm {action_description}{suffix}\n  Hint ({hint}): "
    try:
        reply = input_fn(full_prompt).strip().lower()
    except (EOFError, KeyboardInterrupt):
        return False
    if not reply:
        return default_yes
    return reply in {"y", "yes"}
