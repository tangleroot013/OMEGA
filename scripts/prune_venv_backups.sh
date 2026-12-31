#!/usr/bin/env bash
set -euo pipefail

KEEP="${1:-2}"
mapfile -t baks < <(ls -1dt .venv.bak.* 2>/dev/null || true)
total="${#baks[@]}"

if [ "$total" -le "$KEEP" ]; then
  echo "Found ${total} .venv backup(s); keeping all (keep=${KEEP})."
  exit 0
fi

for d in "${baks[@]:$KEEP}"; do
  rm -rf -- "$d"
  echo "Removed old venv backup: $d"
done
echo "Kept newest ${KEEP} .venv backup(s)."
