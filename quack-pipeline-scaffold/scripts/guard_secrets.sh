#!/usr/bin/env bash
set -euo pipefail

# Reject common secret patterns in staged diff before committing
STAGED_DIFF="$(git diff --cached --unified=0)"
if [[ -z "${STAGED_DIFF}" ]]; then
  exit 0
fi

if printf '%s\n' "${STAGED_DIFF}" | grep -E '^\+[^+]' | grep -qE '(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,})'; then
  echo "🦆 QUACK BLOCK! Potential live secret detected in staged changes." >&2
  exit 1
fi
