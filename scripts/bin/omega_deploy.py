#!/usr/bin/env python3
"""omega_deploy.py - Omega Environment Provisioner."""

import subprocess
import sys
from pathlib import Path


def log(msg: str, level: str = "INFO") -> None:
    stream = sys.stderr if level == "ERROR" else sys.stdout
    print(f"[{level}] {msg}", file=stream)


def run_cmd(args: list[str], cwd: Path | None = None) -> int:
    try:
        res = subprocess.run(
            args,
            cwd=str(cwd) if cwd else None,
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError as exc:
        log(f"Failed to execute {' '.join(args)}: {exc}", "ERROR")
        return 1

    if res.returncode != 0:
        detail = res.stderr.strip() or f"exit code {res.returncode}"
        log(f"Command failed ({' '.join(args)}): {detail}", "ERROR")
    return res.returncode


def ensure_executable(script_path: Path) -> None:
    if not script_path.exists():
        log(f"Target script not found: {script_path}", "WARN")
        return
    try:
        current_mode = script_path.stat().st_mode
        script_path.chmod(current_mode | 0o755)
        log(f"Marked {script_path} executable.", "OK")
    except OSError as exc:
        log(f"Could not chmod {script_path}: {exc}", "ERROR")


def configure_git_defaults() -> None:
    log("Configuring global Git template directory...")
    template_dir = Path.home() / ".git-templates"
    try:
        template_dir.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        log(f"Could not create {template_dir}: {exc}", "ERROR")
        return

    run_cmd(["git", "config", "--global", "init.templateDir", str(template_dir)])
    log("Configured global Git template directory.", "OK")


def deploy_bin_scripts() -> None:
    bin_dir = Path.home() / "bin"
    try:
        bin_dir.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        log(f"Could not create {bin_dir}: {exc}", "ERROR")
        return

    scripts = ["start.py", "mkproj", "sync_ignores"]
    for name in scripts:
        target = bin_dir / name
        ensure_executable(target)


def main() -> None:
    log("Deploying Omega environment toolkit...", "INFO")
    configure_git_defaults()
    deploy_bin_scripts()
    log("Omega environment provisioner completed.", "OK")


if __name__ == "__main__":
    main()
