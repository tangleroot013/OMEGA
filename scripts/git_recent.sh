#!/usr/bin/env bash
set -euo pipefail

COUNT="${1:-10}"
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "Not a git repo" >&2; exit 1; }

echo "Branch: $(git branch --show-current) | Head: $(git rev-parse --short HEAD)"
git log -n "$COUNT" --oneline --decorate
