#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

SYS_PY="$(command -v python3)"
[ -n "$SYS_PY" ] || { echo "python3 not found in PATH" >&2; exit 1; }

STAMP="$(date +%Y%m%d_%H%M%S)"
if [ -d ".venv" ]; then
  mv ".venv" ".venv.bak.${STAMP}"
  echo "Moved existing .venv to .venv.bak.${STAMP}"
fi

"$SYS_PY" -m venv .venv
.venv/bin/python -m pip install --upgrade pip
if [ -f "pyproject.toml" ]; then
  .venv/bin/pip install -e ".[dev]" 2>/dev/null || .venv/bin/pip install -e .
fi

echo "Recreated .venv with $(.venv/bin/python --version)"
echo "Remove backup when verified: rm -rf ${ROOT}/.venv.bak.${STAMP}"
