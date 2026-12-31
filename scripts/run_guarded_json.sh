#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/run_guarded_json.sh <name> <timeout_sec> -- <command...>
if [ "$#" -lt 4 ]; then
  echo "Usage: $0 <name> <timeout_sec> -- <command...>" >&2
  exit 2
fi

NAME="$1"
TIMEOUT_SEC="$2"
shift 2

[ "${1:-}" = "--" ] || { echo "Expected '--' before command" >&2; exit 2; }
shift
[ "$#" -gt 0 ] || { echo "Missing command after '--'" >&2; exit 2; }

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

GUARDED="./scripts/run_guarded.sh"
[ -x "$GUARDED" ] || { echo "Missing executable: $GUARDED" >&2; exit 1; }

PY="./.venv/bin/python"
[ -x "$PY" ] || PY="$(command -v python3)"
[ -n "$PY" ] || { echo "No python interpreter found to parse JSON" >&2; exit 1; }

set +e
JSON_LINE="$("$GUARDED" "$NAME" "$TIMEOUT_SEC" --json -- "$@")"
RC=$?
set -e

printf 'Raw JSON : %s\n' "$JSON_LINE"

PARSED="$("$PY" - "$JSON_LINE" <<'PY'
import json, sys

data = json.loads(sys.argv[1].strip())
status = data.get("status") or ""
exit_code = data.get("exit_code", 1)
log_path = data.get("log") or ""
print(f"{status}\t{exit_code}\t{log_path}")
PY
)"

IFS=$'\t' read -r STATUS EXIT_CODE LOG_PATH <<< "$PARSED"

printf 'status   : %s\n' "$STATUS"
printf 'exit_code: %s\n' "$EXIT_CODE"
printf 'log      : %s\n' "$LOG_PATH"

if [ "$EXIT_CODE" != "0" ]; then
  echo "--- Log Tail (non-zero exit_code=${EXIT_CODE}) ---" >&2
  if [ -n "$LOG_PATH" ] && [ -f "$LOG_PATH" ]; then
    tail -n 30 "$LOG_PATH" >&2
  else
    echo "(no log file available)" >&2
  fi
fi

exit "$RC"
