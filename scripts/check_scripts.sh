#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

SCRIPTS_DIR="./scripts"
if [ ! -d "$SCRIPTS_DIR" ]; then
  echo "No scripts directory found at $SCRIPTS_DIR" >&2
  exit 1
fi

COUNT=0
FAILURES=0

while IFS= read -r -d '' script_path; do
  COUNT=$((COUNT + 1))
  if ! bash -n "$script_path"; then
    echo "Syntax check failed: $script_path" >&2
    FAILURES=$((FAILURES + 1))
  fi
done < <(find "$SCRIPTS_DIR" -type f -name '*.sh' -print0 | sort -z)

if [ "$COUNT" -eq 0 ]; then
  echo "No .sh scripts found under $SCRIPTS_DIR."
  exit 0
fi

if [ "$FAILURES" -gt 0 ]; then
  echo "Syntax check failed for ${FAILURES} of ${COUNT} script(s) under scripts/." >&2
  exit 1
fi

echo "Syntax-checked ${COUNT} script(s) in scripts/ (recursive)."
