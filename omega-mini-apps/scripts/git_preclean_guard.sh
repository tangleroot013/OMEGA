#!/usr/bin/env bash
set -euo pipefail
umask 077

usage() {
  cat <<'USAGE'
Usage:
  git_preclean_guard.sh [--repo <path>] [--backup-root <dir>] [--max-untracked-mb <N>] [--] <subcommand> [args...]

Examples:
  git_preclean_guard.sh --repo "$HOME/Keystone_Health" -- switch -c feature/next
  git_preclean_guard.sh --repo "$HOME/Keystone_Health" -- clean -fd
USAGE
}

REPO_DIR="$PWD"
BACKUP_ROOT="${HOME}/.local/state/git-preclean-backups"
MAX_UNTRACKED_MB=256

while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo)
      REPO_DIR="${2:?--repo requires a path}"
      shift 2
      ;;
    --backup-root)
      BACKUP_ROOT="${2:?--backup-root requires a path}"
      shift 2
      ;;
    --max-untracked-mb)
      MAX_UNTRACKED_MB="${2:?--max-untracked-mb requires a number}"
      shift 2
      ;;
    --)
      shift
      break
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      break
      ;;
  esac
done

if [[ $# -eq 0 ]]; then
  usage >&2
  exit 2
fi

REPO_ROOT="$(git -C "$REPO_DIR" rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
  echo "ERROR: Not a git repository: $REPO_DIR" >&2
  exit 1
fi
REPO_ROOT="$(cd "$REPO_ROOT" && pwd -P)"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
REPO_NAME="$(basename "$REPO_ROOT")"
SNAP_DIR="${BACKUP_ROOT}/${REPO_NAME}/${STAMP}_$$"
mkdir -p "$SNAP_DIR"
chmod 700 "$SNAP_DIR"

BUNDLE_PATH="${SNAP_DIR}/${REPO_NAME}.bundle"
TAR_PATH="${SNAP_DIR}/untracked_and_worktree.tar"
META_PATH="${SNAP_DIR}/snapshot.meta"
SHA_PATH="${SNAP_DIR}/SHA256SUMS"

# 1. Timestamped git bundle across all refs (plus HEAD)
git -C "$REPO_ROOT" bundle create "$BUNDLE_PATH" --all
git -C "$REPO_ROOT" bundle verify "$BUNDLE_PATH" >/dev/null
chmod 600 "$BUNDLE_PATH"

# 2. Snapshot untracked/ignored files and current uncommitted diff
UNTRACKED_LIST="${SNAP_DIR}/untracked.list"
git -C "$REPO_ROOT" ls-files --others --exclude-standard -z > "$UNTRACKED_LIST"

UNTRACKED_BYTES=0
if [[ -s "$UNTRACKED_LIST" ]]; then
  while IFS= read -r -d '' rel; do
    p="${REPO_ROOT}/${rel}"
    if [[ -f "$p" && ! -L "$p" ]]; then
      sz="$(wc -c < "$p")"
      UNTRACKED_BYTES=$((UNTRACKED_BYTES + sz))
    fi
  done < "$UNTRACKED_LIST"
fi

MAX_BYTES=$((MAX_UNTRACKED_MB * 1024 * 1024))
if (( UNTRACKED_BYTES > MAX_BYTES )); then
  echo "ERROR: Untracked payload (${UNTRACKED_BYTES} bytes) exceeds --max-untracked-mb ${MAX_UNTRACKED_MB}." >&2
  echo "Snapshot kept at: $SNAP_DIR" >&2
  exit 1
fi

tar -C "$REPO_ROOT" --null -T "$UNTRACKED_LIST" -cf "$TAR_PATH" 2>/dev/null || tar -cf "$TAR_PATH" -T /dev/null
chmod 600 "$TAR_PATH"

git -C "$REPO_ROOT" status --porcelain=v1 -z > "${SNAP_DIR}/status.porcelain.z"
git -C "$REPO_ROOT" diff --binary > "${SNAP_DIR}/unstaged.patch"
git -C "$REPO_ROOT" diff --cached --binary > "${SNAP_DIR}/staged.patch"
chmod 600 "${SNAP_DIR}/status.porcelain.z" "${SNAP_DIR}/unstaged.patch" "${SNAP_DIR}/staged.patch"

{
  printf 'timestamp_utc=%s\n' "$STAMP"
  printf 'repo_root=%s\n' "$REPO_ROOT"
  printf 'head=%s\n' "$(git -C "$REPO_ROOT" rev-parse HEAD)"
  printf 'branch=%s\n' "$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD)"
  printf 'untracked_bytes=%s\n' "$UNTRACKED_BYTES"
  printf 'command=git %s\n' "$*"
} > "$META_PATH"
chmod 600 "$META_PATH"

(
  cd "$SNAP_DIR"
  sha256sum "$(basename "$BUNDLE_PATH")" "$(basename "$TAR_PATH")" snapshot.meta unstaged.patch staged.patch > "$SHA_PATH"
)
chmod 600 "$SHA_PATH"

echo "Backup verified at: $SNAP_DIR"

# 3. Execute guarded git operation
git -C "$REPO_ROOT" "$@"
