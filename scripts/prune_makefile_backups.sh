#!/usr/bin/env bash
set -euo pipefail

KEEP="${1:-3}"
mapfile -t baks < <(ls -1t Makefile.bak.* 2>/dev/null || true)
total="${#baks[@]}"

if [ "$total" -le "$KEEP" ]; then
  echo "Found ${total} Makefile backup(s); keeping all (keep=${KEEP})."
  exit 0
fi

for f in "${baks[@]:$KEEP}"; do
  rm -f -- "$f"
  echo "Removed old Makefile backup: $f"
done
echo "Kept newest ${KEEP} Makefile backup(s)."
