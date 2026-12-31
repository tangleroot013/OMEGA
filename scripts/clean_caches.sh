#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

find . -path './.venv*' -prune -o \
  \( -type d -name '__pycache__' -o -type d -name '.pytest_cache' -o -type d -name '.ruff_cache' -o -type d -name '*.egg-info' \) \
  -print -exec rm -rf {} +

echo "Cleaned Python/lint/test caches outside .venv."
