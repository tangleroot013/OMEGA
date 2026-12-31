#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/run_guarded.sh <name> <timeout_sec> [--json] -- <command...>
if [ "$#" -lt 5 ]; then
  echo "Usage: $0 <name> <timeout_sec> [--json] -- <command...>" >&2
  exit 2
fi

NAME="$1"
TIMEOUT_SEC="$2"
shift 2

JSON_MODE=0
if [ "${1:-}" = "--json" ]; then
  JSON_MODE=1
  shift
fi

[ "${1:-}" = "--" ] || { echo "Expected '--' before command" >&2; exit 2; }
shift
[ "$#" -gt 0 ] || { echo "Missing command after '--'" >&2; exit 2; }

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

mkdir -p .logs .locks
LOCK_FILE=".locks/${NAME}.lock"
STAMP="$(date +%Y%m%d_%H%M%S)"
LOG_FILE=".logs/${NAME}_${STAMP}.log"
START_EPOCH="$(date +%s)"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  MSG="Lock held for '${NAME}' (${LOCK_FILE}); skipping concurrent run."
  if [ "$JSON_MODE" -eq 1 ]; then
    printf '{"name":"%s","status":"locked","exit_code":75,"log":null,"message":"%s"}\n' "$NAME" "$MSG"
  else
    echo "$MSG" >&2
  fi
  exit 75
fi

set +e
timeout --signal=TERM --kill-after=10s "${TIMEOUT_SEC}s" "$@" >"$LOG_FILE" 2>&1
RC=$?
set -e

END_EPOCH="$(date +%s)"
ELAPSED=$((END_EPOCH - START_EPOCH))

STATUS="ok"
if [ "$RC" -eq 124 ] || [ "$RC" -eq 137 ]; then
  STATUS="timeout"
elif [ "$RC" -ne 0 ]; then
  STATUS="failed"
fi

if [ "$JSON_MODE" -eq 1 ]; then
  printf '{"name":"%s","status":"%s","exit_code":%d,"elapsed_sec":%d,"log":"%s"}\n' \
    "$NAME" "$STATUS" "$RC" "$ELAPSED" "$LOG_FILE"
else
  echo "[$STATUS] name=${NAME} exit_code=${RC} elapsed=${ELAPSED}s log=${LOG_FILE}"
  if [ "$RC" -ne 0 ]; then
    tail -n 30 "$LOG_FILE" >&2 || true
  fi
fi

exit "$RC"
