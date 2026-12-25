#!/usr/bin/env bash
set -euo pipefail
umask 077

usage() {
  cat <<'USAGE'
Usage:
  git_preclean_restore.sh --snap-dir <path> --target <dir> [--overwrite] [--clone-bundle <dest>] [--apply-patches]

Options:
  --snap-dir <path>       Backup directory created by git_preclean_guard.sh (contains SHA256SUMS)
  --target <dir>          Destination directory for untracked snapshot extraction
  --overwrite             Overwrite existing files in --target (default: skip existing files)
  --clone-bundle <dest>   Optionally clone the snapshot .bundle into <dest> after verification
  --apply-patches         Optionally apply unstaged.patch and staged.patch into --target (requires git repo)
  -h, --help              Show this help
USAGE
}

SNAP_DIR=""
TARGET_DIR=""
OVERWRITE=0
CLONE_DEST=""
APPLY_PATCHES=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --snap-dir)
      SNAP_DIR="${2:?--snap-dir requires a path}"
      shift 2
      ;;
    --target)
      TARGET_DIR="${2:?--target requires a path}"
      shift 2
      ;;
    --overwrite)
      OVERWRITE=1
      shift
      ;;
    --clone-bundle)
      CLONE_DEST="${2:?--clone-bundle requires a path}"
      shift 2
      ;;
    --apply-patches)
      APPLY_PATCHES=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ -z "$SNAP_DIR" || -z "$TARGET_DIR" ]]; then
  usage >&2
  exit 2
fi

SNAP_DIR="$(cd "$SNAP_DIR" && pwd -P)"
SHA_FILE="${SNAP_DIR}/SHA256SUMS"
TAR_FILE="${SNAP_DIR}/untracked_and_worktree.tar"

if [[ ! -f "$SHA_FILE" ]]; then
  echo "ERROR: Missing SHA256SUMS in $SNAP_DIR" >&2
  exit 1
fi
if [[ ! -f "$TAR_FILE" ]]; then
  echo "ERROR: Missing untracked_and_worktree.tar in $SNAP_DIR" >&2
  exit 1
fi

# 1. Verify backup integrity before any extraction
(
  cd "$SNAP_DIR"
  sha256sum -c SHA256SUMS --status || sha256sum -c SHA256SUMS
)

# 2. Verify git bundle if present
BUNDLE_FILE="$(find "$SNAP_DIR" -maxdepth 1 -type f -name '*.bundle' | head -n 1 || true)"
if [[ -n "$BUNDLE_FILE" ]]; then
  git bundle verify "$BUNDLE_FILE" >/dev/null
fi

if [[ -f "${SNAP_DIR}/snapshot.meta" ]]; then
  echo "--- snapshot.meta ---"
  cat "${SNAP_DIR}/snapshot.meta"
  echo "---------------------"
fi

# 3. Extract untracked archive into an isolated staging directory first
STAGE_EXTRACT="${TMPDIR:-/data/data/com.termux/files/usr/tmp}/restore_stage_$$"
rm -rf "$STAGE_EXTRACT"
mkdir -p "$STAGE_EXTRACT"
chmod 700 "$STAGE_EXTRACT"
trap 'rm -rf "$STAGE_EXTRACT"' EXIT

tar -xf "$TAR_FILE" -C "$STAGE_EXTRACT"

mkdir -p "$TARGET_DIR"
chmod 700 "$TARGET_DIR"
TARGET_DIR="$(cd "$TARGET_DIR" && pwd -P)"

COPIED=0
SKIPPED=0

while IFS= read -r -d '' entry; do
  rel="${entry#./}"
  [[ -z "$rel" ]] && continue
  src="${STAGE_EXTRACT}/${rel}"
  dst="${TARGET_DIR}/${rel}"

  if [[ -L "$src" ]]; then
    echo "SKIP_SYMLINK: $rel" >&2
    SKIPPED=$((SKIPPED + 1))
    continue
  fi

  if [[ -d "$src" ]]; then
    mkdir -p "$dst"
    chmod 700 "$dst"
    continue
  fi

  if [[ -e "$dst" && "$OVERWRITE" -eq 0 ]]; then
    echo "SKIP_EXISTS: $rel"
    SKIPPED=$((SKIPPED + 1))
    continue
  fi

  mkdir -p "$(dirname "$dst")"
  chmod 700 "$(dirname "$dst")"
  install -m 0600 "$src" "$dst"
  COPIED=$((COPIED + 1))
done < <(find "$STAGE_EXTRACT" -mindepth 1 -print0 | LC_ALL=C sort -z)

echo "Restored untracked files to $TARGET_DIR (copied=$COPIED, skipped=$SKIPPED)"

# 4. Optional bundle clone
if [[ -n "$CLONE_DEST" ]]; then
  if [[ -z "$BUNDLE_FILE" ]]; then
    echo "ERROR: No .bundle file found in $SNAP_DIR" >&2
    exit 1
  fi
  git clone "$BUNDLE_FILE" "$CLONE_DEST"
  echo "Cloned bundle to $CLONE_DEST"
fi

# 5. Optional tracked diff/patch recovery
if [[ "$APPLY_PATCHES" -eq 1 ]]; then
  if ! git -C "$TARGET_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "ERROR: --apply-patches requires --target to be a git repository: $TARGET_DIR" >&2
    exit 1
  fi
  for patch_name in staged.patch unstaged.patch; do
    patch_path="${SNAP_DIR}/${patch_name}"
    if [[ -s "$patch_path" ]]; then
      git -C "$TARGET_DIR" apply --check "$patch_path"
      git -C "$TARGET_DIR" apply "$patch_path"
      echo "Applied $patch_name to $TARGET_DIR"
    fi
  done
fi
