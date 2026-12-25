from __future__ import annotations

import pytest

from telemetry.cli_hints import format_error_with_hint, print_banner, report_and_exit
from telemetry.interactive_prompt import confirm_action, prompt_with_hint


def test_format_error_and_report_exit(capsys: pytest.CaptureFixture[str]) -> None:
    msg = format_error_with_hint(
        "Kafka broker unreachable", "Check bootstrap server or run with --dry-run"
    )
    assert "Kafka broker unreachable" in msg
    assert "Next step: Check bootstrap server or run with --dry-run." in msg

    rc = report_and_exit("Missing schema", "Pass --schema path/to/schema.json", code=2)
    captured = capsys.readouterr()
    assert rc == 2
    assert "Missing schema" in captured.err
    assert "Next step:" in captured.err

    print_banner("OMEGA DLQ Replay", ["Use --dry-run first to inspect matching records"])
    out = capsys.readouterr().out
    assert "OMEGA DLQ Replay" in out
    assert "Use --dry-run first" in out


def test_prompt_and_confirm_helpers() -> None:
    ans = prompt_with_hint(
        "Target topic",
        hint="e.g. sensor-telemetry",
        default="sensor-telemetry",
        input_fn=lambda _: "",
    )
    assert ans == "sensor-telemetry"
    assert confirm_action("DLQ replay", input_fn=lambda _: "yes") is True
    assert confirm_action("DLQ replay", input_fn=lambda _: "") is False
