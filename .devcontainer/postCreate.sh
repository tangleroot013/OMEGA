#!/usr/bin/env bash
set -euo pipefail

python3 -m pip install --upgrade pip setuptools wheel

if [ -f "pyproject.toml" ]; then
  python3 -m pip install -e ".[dev]" || python3 -m pip install -e .
elif [ -f "requirements-dev.txt" ]; then
  python3 -m pip install -r requirements-dev.txt
elif [ -f "requirements.txt" ]; then
  python3 -m pip install -r requirements.txt
fi

if [ -d "$HOME/.gnupg" ]; then
  chmod 700 "$HOME/.gnupg"
  if ! grep -qx "allow-preset-passphrase" "$HOME/.gnupg/gpg-agent.conf" 2>/dev/null; then
    printf '%s\n' "allow-preset-passphrase" >> "$HOME/.gnupg/gpg-agent.conf"
  fi
fi

if [ -f "$HOME/.config/rclone/rclone.conf" ]; then
  chmod 600 "$HOME/.config/rclone/rclone.conf"
fi

echo "[OK] OMEGA postCreate setup complete."
