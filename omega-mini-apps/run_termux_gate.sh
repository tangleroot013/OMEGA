#!/usr/bin/env bash
set -euo pipefail
umask 077

WORK_DIR="${1:-.}"
TMP_ROOT="${TMPDIR:-$PREFIX/tmp}"
mkdir -p -m 0700 "$TMP_ROOT"

cd "$WORK_DIR"
REPO_ROOT="$(pwd -P)"

atomic_write_bytes() {
  local target_path="$1"
  local content_file="$2"
  local parent_dir
  parent_dir="$(dirname "$target_path")"
  mkdir -p -m 0700 "$parent_dir"

  if [ -L "$target_path" ]; then
    echo "ERROR: Refusing symlink target: $target_path" >&2
    exit 1
  fi

  local tmp_file
  tmp_file="$(mktemp "${parent_dir}/.gate_tmp.XXXXXX")"
  chmod 0600 "$tmp_file"
  cat "$content_file" > "$tmp_file"
  sync "$tmp_file" 2>/dev/null || true
  mv -f "$tmp_file" "$target_path"
  chmod 0600 "$target_path"
}

enforce_permissions_and_reject_symlinks() {
  while IFS= read -r -d '' entry; do
    if [ -L "$entry" ]; then
      echo "ERROR: Symlink detected in workspace: $entry" >&2
      exit 1
    fi
    if [ -d "$entry" ]; then
      chmod 0700 "$entry"
    elif [ -f "$entry" ]; then
      case "$entry" in
        *.sh) chmod 0700 "$entry" ;;
        *)    chmod 0600 "$entry" ;;
      esac
    fi
  done < <(find "$REPO_ROOT" \
    \( -name ".git" -o -name "__pycache__" -o -name ".pytest_cache" -o -name "node_modules" \) -prune \
    -o -print0)
}

run_ast_stdlib_purity_and_secret_scans() {
  python3 - << 'PYEOF' "$REPO_ROOT"
from __future__ import annotations

import ast
import re
import sys
from pathlib import Path

repo_root = Path(sys.argv[1]).resolve()
stdlib_names = set(getattr(sys, "stdlib_module_names", ()))
local_modules = {p.stem for p in repo_root.rglob("*.py")}

skip_dirs = {".git", "__pycache__", ".pytest_cache", "node_modules"}

py_files: list[Path] = []
scan_files: list[Path] = []

for path in sorted(repo_root.rglob("*")):
    if any(part in skip_dirs for part in path.parts):
        continue
    if path.is_symlink():
        print(f"ERROR: Symlink encountered during audit: {path}", file=sys.stderr)
        sys.exit(1)
    if not path.is_file():
        continue
    if path.name == "MANIFEST.sha256" or path.name.startswith(".gate_tmp.") or path.name.startswith(".manifest_raw."):
        continue
    if path.suffix == ".py":
        py_files.append(path)
    if path.suffix in {".py", ".js", ".mjs", ".css", ".sh", ".json", ".md", ".txt", ".yml", ".yaml", ".toml"}:
        scan_files.append(path)

# 1. Python AST standard-library import purity check
purity_violations: list[str] = []
for py_file in py_files:
    rel = py_file.relative_to(repo_root)
    source = py_file.read_text(encoding="utf-8")
    tree = ast.parse(source, filename=str(rel))
    for node in ast.walk(tree):
        imported_roots: list[str] = []
        if isinstance(node, ast.Import):
            for alias in node.names:
                imported_roots.append(alias.name.split(".")[0])
        elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
            imported_roots.append(node.module.split(".")[0])

        for root_mod in imported_roots:
            if root_mod in stdlib_names or root_mod in local_modules or root_mod == "__future__":
                continue
            purity_violations.append(
                f"{rel}:{getattr(node, 'lineno', '?')} -> non-stdlib import '{root_mod}'"
            )

if purity_violations:
    print("ERROR: Python AST stdlib import purity check failed:", file=sys.stderr)
    for item in purity_violations:
        print(f"  - {item}", file=sys.stderr)
    sys.exit(1)

# 2. Secret-pattern scan (high-signal tokens/keys/private headers)
secret_patterns: list[tuple[str, re.Pattern[str]]] = [
    ("PRIVATE_KEY_BLOCK", re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----")),
    ("GITHUB_TOKEN", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b")),
    ("AWS_ACCESS_KEY", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("SLACK_TOKEN", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b")),
    ("BEARER_LITERAL", re.compile(r"(?i)\bauthorization\s*[:=]\s*['\"]?bearer\s+[A-Za-z0-9._-]{16,}")),
    ("HARDCODED_SECRET_ASSIGNMENT", re.compile(r"(?i)\b(?:api_key|secret_key|private_key|password|passwd|access_token)\s*[:=]\s*['\"][^'\"\s]{12,}['\"]")),
]

secret_hits: list[str] = []
for target in scan_files:
    rel = target.relative_to(repo_root)
    text = target.read_text(encoding="utf-8", errors="replace")
    for line_no, line in enumerate(text.splitlines(), start=1):
        for label, pat in secret_patterns:
            if pat.search(line):
                secret_hits.append(f"{rel}:{line_no} [{label}]")

if secret_hits:
    print("ERROR: Secret-pattern scan detected potential credentials:", file=sys.stderr)
    for hit in secret_hits:
        print(f"  - {hit}", file=sys.stderr)
    sys.exit(1)

print(
    f"PASS: AST stdlib purity verified across {len(py_files)} Python files; "
    f"secret scan clean across {len(scan_files)} files."
)
PYEOF
}

generate_manifest() {
  local manifest_path="$REPO_ROOT/MANIFEST.sha256"
  local raw_list
  raw_list="$(mktemp "${TMP_ROOT}/.manifest_raw.XXXXXX")"
  chmod 0600 "$raw_list"

  (
    cd "$REPO_ROOT"
    find . -type f \
      ! -path "./.git/*" \
      ! -path "*/__pycache__/*" \
      ! -path "*/.pytest_cache/*" \
      ! -path "./node_modules/*" \
      ! -name "MANIFEST.sha256" \
      ! -name ".gate_tmp.*" \
      ! -name ".manifest_raw.*" \
      -print0 | LC_ALL=C sort -z | while IFS= read -r -d '' rel_file; do
        clean_rel="${rel_file#./}"
        sha256sum -- "$clean_rel"
      done
  ) > "$raw_list"

  atomic_write_bytes "$manifest_path" "$raw_list"
  rm -f "$raw_list"
}

verify_manifest() {
  local manifest_path="$REPO_ROOT/MANIFEST.sha256"
  if [ ! -f "$manifest_path" ] || [ -L "$manifest_path" ]; then
    echo "ERROR: Missing or invalid MANIFEST.sha256 at $manifest_path" >&2
    exit 1
  fi
  chmod 0600 "$manifest_path"
  (
    cd "$REPO_ROOT"
    LC_ALL=C sha256sum -c --strict "$manifest_path"
  )
}

enforce_permissions_and_reject_symlinks
run_ast_stdlib_purity_and_secret_scans

# 1. Run Python tests (unittest discovery; also run pytest if available)
# NOTE: tools/ holds sibling-import test modules; put it on PYTHONPATH so
# repo-root discovery can resolve dark_pattern_guard etc. (no-op if absent).
TOOLS_DIR="$REPO_ROOT/apps/pa-rating-dashboard/tools"
if [ -d "$TOOLS_DIR" ]; then
  export PYTHONPATH="$TOOLS_DIR${PYTHONPATH:+:$PYTHONPATH}"
fi
if [ -f "$REPO_ROOT/dark_pattern_guard.py" ]; then
  export PYTHONPATH="$REPO_ROOT${PYTHONPATH:+:$PYTHONPATH}"
fi
if ls "$REPO_ROOT"/test_*.py >/dev/null 2>&1; then
  python3 -m unittest discover -s "$REPO_ROOT" -p "test*.py" -v
fi
if [ -d "$TOOLS_DIR" ]; then
  # Monorepo layout: the suite lives in apps/pa-rating-dashboard/tools and
  # root discovery finds 0 tests there without packages — run it explicitly.
  python3 -m unittest discover -s "$TOOLS_DIR" -p "test*.py" -v
fi
if command -v pytest >/dev/null 2>&1; then
  pytest -q "$REPO_ROOT"
fi

# 2. Run DOM verification harness for dark_pattern_prevalence_view.js
if [ -f "$REPO_ROOT/verify_dark_pattern_ui.mjs" ]; then
  if ! command -v node >/dev/null 2>&1; then
    echo "ERROR: node is required to run verify_dark_pattern_ui.mjs" >&2
    exit 1
  fi
  node "$REPO_ROOT/verify_dark_pattern_ui.mjs"
fi
if [ -f "$TOOLS_DIR/verify_dark_pattern_ui.mjs" ]; then
  node "$TOOLS_DIR/verify_dark_pattern_ui.mjs"
fi

# 3. Clean transient caches, enforce permissions, and generate/verify MANIFEST.sha256
find "$REPO_ROOT" -type d -name __pycache__ -prune -exec rm -rf {} + 2>/dev/null || true
find "$REPO_ROOT" -type d -name .pytest_cache -prune -exec rm -rf {} + 2>/dev/null || true
enforce_permissions_and_reject_symlinks
generate_manifest
verify_manifest
if [ -f "$REPO_ROOT/run_termux_gate.sh" ]; then
  chmod 0700 "$REPO_ROOT/run_termux_gate.sh"
fi
echo "PASS: Termux gate completed with AST purity, secret scan, umask 077, 0600 permissions, tests, and MANIFEST.sha256 verified."
