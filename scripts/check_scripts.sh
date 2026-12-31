#!/usr/bin/env bash
set -euo pipefail

[ -d "scripts" ] || { echo "No scripts/ directory found." >&2; exit 1; }

shopt -s nullglob
files=(scripts/*.sh)
if [ "${#files[@]}" -eq 0 ]; then
  echo "No .sh files found in scripts/."
  exit 0
fi

for f in "${files[@]}"; do
  bash -n "$f"
  if [ ! -x "$f" ]; then
    echo "WARN (not executable): $f"
  fi
done
echo "Syntax-checked ${#files[@]} script(s) in scripts/."
