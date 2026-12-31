#!/usr/bin/env bash
set -uo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

WARN_LOG="$(mktemp)"
trap 'rm -f "$WARN_LOG"' EXIT

OVERALL_RC=0

run_step() {
  local label="$1"
  shift
  echo "== [STEP] ${label} =="

  local step_out
  step_out="$(mktemp)"

  "$@" > >(tee "$step_out") 2> >(tee -a "$step_out" >&2)
  local rc=$?

  grep -E '(^|[[:space:]])(WARNING:|WARN:|Pytest[A-Za-z]*Warning|[A-Za-z]*Warning:)([[:space:]:]|$)' "$step_out" \
    | sed "s/^/[${label}] /" >> "$WARN_LOG" || true

  rm -f "$step_out"

  if [ "$rc" -ne 0 ]; then
    echo "[FAIL] ${label} exited with code ${rc}" >&2
    OVERALL_RC="$rc"
  else
    echo "[PASS] ${label}"
  fi
}

if [ -x "./omega_scaffold.sh" ]; then
  run_step "omega_scaffold" ./omega_scaffold.sh
fi
if [ -x "./scripts/check_scripts.sh" ]; then
  run_step "check_scripts" ./scripts/check_scripts.sh
fi
if [ -x "./scripts/repo_health_summary.sh" ]; then
  run_step "repo_health_summary" ./scripts/repo_health_summary.sh
fi

if [ -x "./.venv/bin/ruff" ]; then
  run_step "ruff_check" ./.venv/bin/ruff check .
elif command -v ruff >/dev/null 2>&1; then
  run_step "ruff_check" ruff check .
fi

if [ -x "./.venv/bin/pytest" ]; then
  run_step "pytest_strict_warnings" ./.venv/bin/pytest -W error
elif command -v pytest >/dev/null 2>&1; then
  run_step "pytest_strict_warnings" pytest -W error
fi

WARN_COUNT="$(wc -l < "$WARN_LOG" | tr -d '[:space:]')"
echo ""
echo "=========================================="
echo "COMPILED WARNINGS SUMMARY (count=${WARN_COUNT})"
echo "=========================================="
if [ "$WARN_COUNT" -gt 0 ]; then
  cat "$WARN_LOG"
  if [ "$OVERALL_RC" -eq 0 ]; then
    OVERALL_RC=1
  fi
else
  echo "(none captured)"
fi

echo "=========================================="
echo "FINAL EXIT CODE: ${OVERALL_RC}"
exit "$OVERALL_RC"
