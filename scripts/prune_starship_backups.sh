#!/usr/bin/env bash
set -euo pipefail

KEEP="${1:-3}"
DIR="${HOME}/.config"

mapfile -t baks < <(ls -1t "${DIR}"/starship.toml.bak.* 2>/dev/null || true)
total="${#baks[@]}"

if [ "$total" -le "$KEEP" ]; then
  echo "Found ${total} backup(s); keeping all (keep=${KEEP})."
  exit 0
fi

for f in "${baks[@]:$KEEP}"; do
  rm -f -- "$f"
  echo "Removed old backup: $f"
done
echo "Kept newest ${KEEP} backup(s) in ${DIR}."
