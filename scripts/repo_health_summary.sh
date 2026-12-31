#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

echo "== Scripts in ./scripts =="
ls -1 scripts/*.sh 2>/dev/null || echo "(none)"

echo "== Makefile Targets =="
awk -F: '
  /^\.PHONY:/ { next }
  /^[a-zA-Z0-9_.-]+[[:space:]]*:/ {
    gsub(/^[[:space:]]+|[[:space:]]+$/, "", $1)
    print "  " $1
  }
' Makefile

echo "== Backups & Runtime Dirs =="
ls -1d .venv.bak.* "$HOME/.config"/starship.toml.bak.* Makefile.bak.* 2>/dev/null || echo "(no backups found)"
for d in .locks .logs; do
  if [ -d "$d" ]; then
    count="$(find "$d" -maxdepth 1 -type f 2>/dev/null | wc -l)"
    printf '  %s: %s file(s)\n' "$d" "$count"
  else
    printf '  %s: <absent>\n' "$d"
  fi
done
