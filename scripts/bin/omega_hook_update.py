#!/usr/bin/env python3
"""
omega_hook_update.py - Deploys multi-layer anti-leak and hygiene pre-commit hooks.
"""

import os
from pathlib import Path

HOOKS_DIR = Path.home() / ".git-templates" / "hooks"


def main():
    HOOKS_DIR.mkdir(parents=True, exist_ok=True)
    hook_path = HOOKS_DIR / "pre-commit"

    advanced_hook = """#!/usr/bin/env bash
set -euo pipefail

echo "🛡️ [Omega Pre-Commit] Running security & hygiene checks..."

# 1. Zero-Trust Credential Leak Check
if git diff --cached --name-only | grep -E '(\\.env|\\.pem|\\.key|id_rsa|credentials\\.json)$'; then
  echo "❌ ABORT: Attempting to commit blocked credential, key, or sensitive file."
  exit 1
fi

# 2. Python Syntax & Compilation Check for Staged Files
STAGED_PY_FILES=$(git diff --cached --name-only --diff-filter=ACM | grep '\\.py$' || true)
if [ -n "$STAGED_PY_FILES" ]; then
  for file in $STAGED_PY_FILES; do
    if [ -f "$file" ]; then
      python3 -m py_compile "$file" || {
        echo "❌ ABORT: Python syntax compilation failed for $file."
        exit 1
      }
    fi
  done
fi

echo "✔ [Omega Pre-Commit] All security and syntax checks passed."
"""

    hook_path.write_text(advanced_hook)
    os.chmod(hook_path, 0o755)
    print(f"✔ Successfully updated global pre-commit hook at {hook_path}")


if __name__ == "__main__":
    main()
