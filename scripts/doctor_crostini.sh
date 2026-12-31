#!/usr/bin/env bash
set -euo pipefail

echo "== Shell & Prompt =="
echo "SHELL=${SHELL:-unknown}"
echo "VIRTUAL_ENV=${VIRTUAL_ENV:-<unset>}"
starship --version | head -n 1

echo "== Broken Symlinks in .venv/bin =="
find .venv/bin -xtype l -ls 2>/dev/null || true

echo "== Python Startup Latency =="
time .venv/bin/python -c "import sys; print(sys.executable, sys.version.split()[0])"

echo "== Disk Usage (Top 8 in Repo) =="
du -sh ./* 2>/dev/null | sort -h | tail -n 8
