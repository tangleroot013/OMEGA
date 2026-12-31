#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

PY="${ROOT}/.venv/bin/python"
RUFF="${ROOT}/.venv/bin/ruff"
PYTEST="${ROOT}/.venv/bin/pytest"

[ -x "$PY" ] || { echo "Missing .venv/bin/python" >&2; exit 1; }

if [ -x "$RUFF" ]; then
  echo "[1/2] Running ruff check..."
  "$RUFF" check .
else
  echo "[1/2] Skipping ruff (not installed in .venv)"
fi

if [ -x "$PYTEST" ]; then
  echo "[2/2] Running pytest..."
  "$PYTEST" -q
else
  echo "[2/2] Skipping pytest (not installed in .venv)"
fi
