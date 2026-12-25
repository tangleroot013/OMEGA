#!/usr/bin/env python3
"""Minimal, testable wrapper for automating common adb tasks."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path


class AdbAutomationError(RuntimeError):
    """Raised when adb is missing, a command fails, or target selection is ambiguous."""


@dataclass(frozen=True)
class DeviceInfo:
    serial: str
    state: str
    model: str | None = None


def parse_devices(raw_output: str) -> list[DeviceInfo]:
    devices: list[DeviceInfo] = []
    for line in raw_output.splitlines():
        cleaned = line.strip()
        if (
            not cleaned
            or cleaned.startswith("List of devices attached")
            or cleaned.startswith("* daemon")
        ):
            continue
        parts = cleaned.split()
        serial = parts[0]
        state = parts[1] if len(parts) > 1 else "unknown"
        model = next((p.split(":", 1)[1] for p in parts[2:] if p.startswith("model:")), None)
        devices.append(DeviceInfo(serial=serial, state=state, model=model))
    return devices


class AdbAutomator:
    def __init__(
        self,
        serial: str | None = None,
        adb_bin: str | None = None,
        timeout: float = 30.0,
    ) -> None:
        self.serial = serial
        self.adb_bin = adb_bin or shutil.which("adb") or "adb"
        self.timeout = timeout

    def _cmd(self, args: Sequence[str], serial: str | None = None) -> list[str]:
        target = serial if serial is not None else self.serial
        base = [self.adb_bin]
        if target:
            base.extend(["-s", target])
        return base + list(args)

    def run(
        self,
        args: Sequence[str],
        *,
        serial: str | None = None,
        timeout: float | None = None,
        check: bool = True,
    ) -> subprocess.CompletedProcess[str]:
        cmd = self._cmd(args, serial=serial)
        effective_timeout = self.timeout if timeout is None else timeout
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=effective_timeout,
                check=False,
            )
        except FileNotFoundError as exc:
            raise AdbAutomationError(f"adb binary not found: {self.adb_bin}") from exc
        except subprocess.TimeoutExpired as exc:
            raise AdbAutomationError(
                f"adb timed out after {effective_timeout}s: {' '.join(cmd)}"
            ) from exc

        if check and proc.returncode != 0:
            detail = (proc.stderr or proc.stdout).strip() or f"exit code {proc.returncode}"
            raise AdbAutomationError(f"adb command failed: {detail}")
        return proc

    def list_devices(self) -> list[DeviceInfo]:
        proc = self.run(["devices", "-l"], serial="")
        return parse_devices(proc.stdout)

    def resolve_target(self, serial: str | None = None) -> DeviceInfo:
        devices = self.list_devices()
        online = [d for d in devices if d.state == "device"]
        requested = serial or self.serial

        if requested:
            for dev in online:
                if dev.serial == requested:
                    return dev
            raise AdbAutomationError(f"Device '{requested}' is not online.")

        if not online:
            raise AdbAutomationError("No online ('device') ADB targets found.")
        if len(online) > 1:
            names = ", ".join(d.serial for d in online)
            raise AdbAutomationError(f"Multiple online devices ({names}); pass --serial.")
        return online[0]

    def is_boot_completed(self, serial: str | None = None) -> bool:
        target = self.resolve_target(serial=serial)
        proc = self.run(["shell", "getprop", "sys.boot_completed"], serial=target.serial)
        return proc.stdout.strip() == "1"

    def shell(
        self, shell_args: Sequence[str], serial: str | None = None, check: bool = True
    ) -> str:
        target = self.resolve_target(serial=serial)
        proc = self.run(["shell", *shell_args], serial=target.serial, check=check)
        return proc.stdout

    def collect_diagnostics(
        self, out_dir: Path, serial: str | None = None, log_lines: int = 300
    ) -> dict[str, str]:
        target = self.resolve_target(serial=serial)
        out_dir.mkdir(parents=True, exist_ok=True)

        props_path = out_dir / "props.txt"
        props_path.write_text(
            "\n".join(
                [
                    f"serial={target.serial}",
                    f"model={target.model or 'unknown'}",
                    f"boot_completed={self.is_boot_completed(serial=target.serial)}",
                ]
            )
            + "\n",
            encoding="utf-8",
        )

        logcat_path = out_dir / "logcat.txt"
        logcat_path.write_text(
            self.shell(
                ["logcat", "-d", "-v", "threadtime", "-t", str(log_lines)],
                serial=target.serial,
                check=False,
            ),
            encoding="utf-8",
        )

        return {
            "serial": target.serial,
            "props_file": str(props_path),
            "logcat_file": str(logcat_path),
        }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Automate common adb checks and log collection.")
    parser.add_argument("--serial", default=None, help="Target device serial")
    parser.add_argument("--adb-bin", default=None, help="Path to adb binary")
    sub = parser.add_subparsers(dest="subcommand", required=True)

    sub.add_parser("devices", help="Print connected devices as JSON")
    sub.add_parser("boot-check", help="Exit 0 if sys.boot_completed == 1")

    diag_p = sub.add_parser("diag", help="Collect device summary and bounded logcat")
    diag_p.add_argument(
        "--out", type=Path, default=Path("artifacts/adb-diag"), help="Output directory"
    )
    diag_p.add_argument("--lines", type=int, default=300, help="Number of logcat lines")

    args = parser.parse_args(argv)
    automator = AdbAutomator(serial=args.serial, adb_bin=args.adb_bin)

    try:
        if args.subcommand == "devices":
            print(json.dumps([d.__dict__ for d in automator.list_devices()], indent=2))
            return 0
        if args.subcommand == "boot-check":
            ready = automator.is_boot_completed()
            print(json.dumps({"serial": args.serial, "boot_completed": ready}, indent=2))
            return 0 if ready else 1
        if args.subcommand == "diag":
            summary = automator.collect_diagnostics(args.out, log_lines=args.lines)
            print(json.dumps(summary, indent=2))
            return 0
    except AdbAutomationError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
