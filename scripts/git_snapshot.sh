#!/usr/bin/env bash
set -euo pipefail

git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "Not a git repo" >&2; exit 1; }

echo "Branch : $(git branch --show-current)"
echo "Head   : $(git rev-parse --short HEAD)"
echo "Status :"
git status --short
