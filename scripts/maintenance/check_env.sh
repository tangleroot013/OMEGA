#!/usr/bin/env bash
set -euo pipefail

strict=0
run_ruff=0
run_pytest=0

usage() {
  cat <<'USAGE'
Usage: ./check_env.sh [--strict] [--ruff] [--pytest] [--all]

Options:
  --strict   Treat warnings as failures (non-zero exit code).
  --ruff     Run 'ruff check .' after environment checks.
  --pytest   Run 'python3 -m pytest -q' after environment checks.
  --all      Enable --strict, --ruff, and --pytest.
  -h, --help Show this help message.
USAGE
}

for arg in "$@"; do
  case "$arg" in
    --strict)
      strict=1
      ;;
    --ruff)
      run_ruff=1
      ;;
    --pytest)
      run_pytest=1
      ;;
    --all)
      strict=1
      run_ruff=1
      run_pytest=1
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf '[FAIL] Unknown argument: %s\n' "$arg" >&2
      usage >&2
      exit 2
      ;;
  esac
done

failures=0
warnings=0

pass() {
  printf '[OK]   %s\n' "$1"
}

warn() {
  printf '[WARN] %s\n' "$1"
  warnings=$((warnings + 1))
}

fail() {
  printf '[FAIL] %s\n' "$1"
  failures=$((failures + 1))
}

echo "============================================================"
echo "Environment & Workspace Diagnostic (check_env.sh)"
echo "============================================================"

echo ""
echo "=== 1. Python Environment ==="
if command -v python3 >/dev/null 2>&1; then
  py_bin="$(command -v python3)"
  py_ver="$(python3 -c 'import sys; print(".".join(map(str, sys.version_info[:3])))')"
  printf 'Executable : %s\n' "$py_bin"
  printf 'Version    : %s\n' "$py_ver"
  if python3 -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)'; then
    pass "Python version is >= 3.11."
  else
    warn "Python version is below 3.11 ($py_ver)."
  fi
else
  fail "python3 not found on PATH."
fi

echo ""
echo "=== 2. Test & Lint Tools (pytest, ruff) ==="
if python3 -m pytest --version >/dev/null 2>&1; then
  pytest_ver="$(python3 -m pytest --version 2>&1 | head -n 1)"
  pass "pytest available ($pytest_ver)."
else
  fail "pytest is not installed or not importable in the active Python environment."
fi

ruff_cmd=""
if command -v ruff >/dev/null 2>&1; then
  ruff_cmd="ruff"
elif python3 -m ruff --version >/dev/null 2>&1; then
  ruff_cmd="python3 -m ruff"
fi

if [[ -n "$ruff_cmd" ]]; then
  ruff_ver="$($ruff_cmd --version 2>&1)"
  pass "ruff available ($ruff_ver)."
else
  warn "ruff not found on PATH (install dev dependencies or ruff to lint)."
fi

echo ""
echo "=== 3. SSH Agent & Loaded Keys ==="
if [[ -z "${SSH_AUTH_SOCK:-}" ]]; then
  warn "SSH_AUTH_SOCK is not set; ssh-agent may not be running in this shell."
else
  set +e
  ssh_out="$(ssh-add -l 2>&1)"
  ssh_rc=$?
  set -e
  if [[ $ssh_rc -eq 0 ]]; then
    key_count="$(printf '%s\n' "$ssh_out" | wc -l | tr -d ' ')"
    pass "SSH agent active with ${key_count} loaded identity/identities:"
    printf '%s\n' "$ssh_out" | sed 's/^/       /'
  elif [[ $ssh_rc -eq 1 ]]; then
    warn "SSH agent is active, but no identities are loaded (run: ssh-add ~/.ssh/id_ed25519)."
  else
    warn "Could not query ssh-agent: $ssh_out"
  fi
fi

echo ""
echo "=== 4. Git Repository Status ==="
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  repo_root="$(git rev-parse --show-toplevel)"
  branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'detached')"
  remote_url="$(git remote get-url origin 2>/dev/null || echo 'none')"
  printf 'Repo Root  : %s\n' "$repo_root"
  printf 'Branch     : %s\n' "$branch"
  printf 'Origin     : %s\n' "$remote_url"

  dirty_lines="$(git status --porcelain)"
  if [[ -z "$dirty_lines" ]]; then
    pass "Working tree is clean."
  else
    warn "Uncommitted or untracked changes present:"
    git status -sb | sed 's/^/       /'
  fi
else
  warn "Current directory is not inside a Git work tree."
fi

if [[ $run_ruff -eq 1 ]]; then
  echo ""
  echo "=== 5. Ruff Lint Check ==="
  if [[ -n "$ruff_cmd" ]]; then
    if $ruff_cmd check .; then
      pass "ruff check . passed."
    else
      fail "ruff check . reported issues."
    fi
  else
    fail "Cannot run ruff check because ruff is not installed."
  fi
fi

if [[ $run_pytest -eq 1 ]]; then
  echo ""
  echo "=== 6. Pytest Suite ==="
  if python3 -m pytest -q; then
    pass "pytest suite passed."
  else
    fail "pytest suite failed."
  fi
fi

echo ""
echo "============================================================"
printf 'Summary: failures=%d, warnings=%d, strict=%d\n' "$failures" "$warnings" "$strict"

if [[ $failures -gt 0 ]]; then
  exit 1
fi
if [[ $strict -eq 1 && $warnings -gt 0 ]]; then
  echo "[FAIL] Strict mode active: failing due to warnings."
  exit 1
fi
exit 0
