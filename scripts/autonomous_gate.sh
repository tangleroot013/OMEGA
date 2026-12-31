#!/usr/bin/env bash
set -euo pipefail

ALLOW_DIRTY=0
if [ "${1:-}" = "--allow-dirty" ]; then
  ALLOW_DIRTY=1
fi

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

PY="${ROOT}/.venv/bin/python"
RUFF="${ROOT}/.venv/bin/ruff"
PYTEST="${ROOT}/.venv/bin/pytest"

[ -x "$PY" ] || { echo "FAIL: Missing executable ${PY}" >&2; exit 1; }

echo "[1/3] Git status check..."
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "FAIL: Not inside a git work tree" >&2; exit 1; }
DIRTY_OUT="$(git status --porcelain)"
if [ -n "$DIRTY_OUT" ]; then
  echo "Working tree has changes:"
  echo "$DIRTY_OUT"
  if [ "$ALLOW_DIRTY" -ne 1 ]; then
    echo "FAIL: Uncommitted changes present (pass --allow-dirty to override)." >&2
    exit 1
  fi
  echo "WARN: Proceeding with dirty working tree (--allow-dirty)."
else
  echo "Working tree is clean."
fi

echo "[2/3] Ruff lint check..."
if [ -x "$RUFF" ]; then
  "$RUFF" check .
else
  echo "FAIL: Missing ${RUFF}" >&2
  exit 1
fi

echo "[3/3] Pytest suite..."
if [ -x "$PYTEST" ]; then
  "$PYTEST" -q
else
  echo "FAIL: Missing ${PYTEST}" >&2
  exit 1
fi

echo "PASS: All autonomous gate checks succeeded."
