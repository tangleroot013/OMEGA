#!/usr/bin/env python3
"""gpg_sentry - Pre-flight GPG TTY, secret key, and agent health check."""

import os
import subprocess
import sys


def check_gpg_health() -> bool:
    if not os.environ.get("GPG_TTY"):
        print("[ERR] GPG_TTY is not set. Run: export GPG_TTY=$(tty)")
        return False

    keys = subprocess.run(
        ["gpg", "--list-secret-keys", "--keyid-format", "LONG"],
        capture_output=True,
        text=True,
        check=False,
    )
    if keys.returncode != 0 or not keys.stdout.strip():
        print("[ERR] No secret GPG keys found in ~/.gnupg.")
        return False

    agent = subprocess.run(
        ["gpg-connect-agent", "/bye"],
        capture_output=True,
        text=True,
        check=False,
    )
    if agent.returncode != 0:
        print("[ERR] gpg-agent is not responding.")
        return False

    print("[OK] GPG environment healthy (GPG_TTY, secret key, and agent verified).")
    return True


def main() -> None:
    if not check_gpg_health():
        sys.exit(1)


if __name__ == "__main__":
    main()
