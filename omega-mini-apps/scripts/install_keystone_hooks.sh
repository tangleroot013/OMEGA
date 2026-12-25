#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'
umask 077
export LC_ALL=C
export LANG=C

MODE="install"
REPO_ROOT=""
for arg in "$@"; do
  case "$arg" in
    --dry-run) MODE="dry-run"; continue ;;
    --verify) MODE="verify"; continue ;;
    --help|-h) echo "Usage: $0 [--dry-run|--verify] [REPO_ROOT]"; exit 0 ;;
    *) REPO_ROOT="$arg" ;;
  esac
done
REPO_ROOT="${REPO_ROOT:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"

cd "$REPO_ROOT"
test -d .git

HOOKS_DIR="$REPO_ROOT/.githooks"
if [ -L "$HOOKS_DIR" ]; then
  echo "install_keystone_hooks: refusing symlink directory at $HOOKS_DIR" >&2
  exit 1
fi

backup_hooks() {
  local backup_dir
  backup_dir="${TMPDIR:-/tmp}/keystone-hooks-bak.$(date +%Y%m%d-%H%M%S).$$"
  mkdir -p -m 0700 "$backup_dir"
  for hook in pre-commit pre-push; do
    if [ -e "$HOOKS_DIR/$hook" ] && [ ! -L "$HOOKS_DIR/$hook" ]; then
      cp -p "$HOOKS_DIR/$hook" "$backup_dir/$hook"
      chmod 0600 "$backup_dir/$hook"
    fi
  done
  printf 'Backed up hooks to %s\n' "$backup_dir"
}

verify_hooks() {
  local ok=0
  test -f "$HOOKS_DIR/pre-commit" -a ! -L "$HOOKS_DIR/pre-commit" -a -x "$HOOKS_DIR/pre-commit" || { echo "MISSING/BAD: pre-commit" >&2; ok=1; }
  test -f "$HOOKS_DIR/pre-push" -a ! -L "$HOOKS_DIR/pre-push" -a -x "$HOOKS_DIR/pre-push" || { echo "MISSING/BAD: pre-push" >&2; ok=1; }
  local cfg
  cfg="$(git config --local --get core.hooksPath || true)"
  [ "$cfg" = ".githooks" ] || { echo "MISSING/BAD: core.hooksPath=$cfg" >&2; ok=1; }
  grep -q "sync_real_world_manifest.py" "$HOOKS_DIR/pre-push" || { echo "MISSING/BAD: pre-push missing real-world check" >&2; ok=1; }
  grep -q "REAL_WORLD.sha256" "$HOOKS_DIR/pre-push" || { echo "MISSING/BAD: pre-push missing REAL_WORLD.sha256 check" >&2; ok=1; }
  if [ "$ok" -ne 0 ]; then
    echo "HOOK VERIFY FAILED" >&2
    exit 1
  fi
  echo "HOOK VERIFY OK (core.hooksPath=.githooks, hooks executable, real-world checks present)"
}

if [ "$MODE" = "verify" ]; then
  verify_hooks
  exit 0
fi

if [ "$MODE" = "dry-run" ]; then
  echo "DRY RUN: would install hooks into $HOOKS_DIR (core.hooksPath=.githooks)"
  echo "DRY RUN: would back up existing hooks to ${TMPDIR:-/tmp}/keystone-hooks-bak.<timestamp>.$$"
  echo "DRY RUN: would write pre-commit and pre-push with 0700 permissions"
  exit 0
fi

mkdir -p "$HOOKS_DIR"
chmod 0700 "$HOOKS_DIR"
backup_hooks

cat > "$HOOKS_DIR/pre-push" << 'HOOK'
#!/usr/bin/env bash
set -euo pipefail
umask 077
export LC_ALL=C
export LANG=C
export PYTHONDONTWRITEBYTECODE=1

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

# 1) Real-world mirror parity + manifest (read-only check)
python3 "$REPO_ROOT/scripts/sync_real_world_manifest.py" --repo-root "$REPO_ROOT" --check

# 2) Strict checksum verification
( cd "$REPO_ROOT/data-pond/real-world" && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 )
( cd "$REPO_ROOT/app/src/main/assets/real_world" && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 )
if [ -f "$REPO_ROOT/MANIFEST.sha256" ]; then
  LC_ALL=C sha256sum -c --strict "$REPO_ROOT/MANIFEST.sha256"
fi

# 3) Full repo gate (AST purity, secret scan, tests, manifest regen/verify)
bash "$REPO_ROOT/run_termux_gate.sh" "$REPO_ROOT"
HOOK

cat > "$HOOKS_DIR/pre-commit" << 'HOOK'
#!/usr/bin/env bash
set -euo pipefail
umask 077
export LC_ALL=C
export LANG=C
export PYTHONDONTWRITEBYTECODE=1

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

# Real-world mirror parity check when staged
STAGED_PATHS="$(git diff --cached --name-only --diff-filter=ACMRD || true)"
staged_real_world="$(printf '%s\n' "$STAGED_PATHS" | grep -E '^data-pond/real-world/|^app/src/main/assets/real_world/' || true)"
if [ -n "$staged_real_world" ]; then
    python3 "$REPO_ROOT/scripts/sync_real_world_manifest.py" --repo-root "$REPO_ROOT" --check
    (cd "$REPO_ROOT/data-pond/real-world" && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 >/dev/null)
    (cd "$REPO_ROOT/app/src/main/assets/real_world" && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 >/dev/null)
fi
HOOK

chmod 0700 "$HOOKS_DIR/pre-push" "$HOOKS_DIR/pre-commit"
git config core.hooksPath .githooks

echo "Installed hooks under $HOOKS_DIR; core.hooksPath=$(git config --local --get core.hooksPath)"
