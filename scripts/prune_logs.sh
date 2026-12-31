#!/usr/bin/env bash
set -euo pipefail

KEEP="${1:-20}"
LOG_DIR=".logs"

[ -d "$LOG_DIR" ] || { echo "No .logs directory found; nothing to prune."; exit 0; }

mapfile -t logs < <(ls -1t "${LOG_DIR}"/*.log 2>/dev/null || true)
total="${#logs[@]}"

if [ "$total" -le "$KEEP" ]; then
  echo "Found ${total} log(s); keeping all (keep=${KEEP})."
  exit 0
fi

for f in "${logs[@]:$KEEP}"; do
  rm -f -- "$f"
  echo "Removed old log: $f"
done
echo "Kept newest ${KEEP} log(s) in ${LOG_DIR}."
