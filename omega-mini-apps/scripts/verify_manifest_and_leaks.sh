#!/usr/bin/env bash
set -euo pipefail
umask 077

MODE="${1:-check}" # check | write | pre-commit
ROOT_DIR="${REPO_ROOT:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"
MANIFEST_PATH="${MANIFEST_PATH:-$ROOT_DIR/MANIFEST.sha256}"

# If ROOT_DIR is not a git work tree, switch to find-based file collection
IS_GIT_WORK_TREE=false
if git -C "$ROOT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  IS_GIT_WORK_TREE=true
fi

# Normalize ROOT_DIR - ensure it's absolute, no trailing slash
ROOT_DIR="$(cd "$ROOT_DIR" 2>/dev/null && pwd || echo "$ROOT_DIR")"

collect_files() {
  if [ "$IS_GIT_WORK_TREE" = true ]; then
    git -C "$ROOT_DIR" ls-files -z -- ':!MANIFEST.sha256' \
      | LC_ALL=C sort -z
  else
    find "$ROOT_DIR" -maxdepth 4 \( -type f -o -type l \) \( ! -name 'MANIFEST.sha256' ! -name '.MANIFEST*' \) -print0 \
      | LC_ALL=C sort -z
  fi
}

# Convert absolute paths from collect_files to relative paths under ROOT_DIR
make_relative() {
  local f="$1"
  # If f is already relative (doesn't start with /), return as-is
  if [[ "$f" != /* ]]; then
    echo "$f"
    return
  fi
  # Otherwise, strip ROOT_DIR prefix to make it relative
  echo "${f#"$ROOT_DIR"/}"
}

write_manifest() {
  # Ensure ROOT_DIR exists and is accessible
  mkdir -p "$ROOT_DIR"

  local tmp_file
  tmp_file="$(mktemp "$ROOT_DIR/.MANIFEST.sha256.XXXXXX")" || {
    echo "ERROR: failed to create temp manifest file in $ROOT_DIR" >&2
    exit 1
  }
  trap 'rm -f "$tmp_file"' EXIT

  : > "$tmp_file"
  while IFS= read -r -d '' rel; do
    rel="$(make_relative "$rel")"
    [ -L "$ROOT_DIR/$rel" ] && { echo "ERROR: symlink refused: $rel" >&2; exit 2; }
    digest="$(sha256sum "$ROOT_DIR/$rel" | awk '{print $1}')"
    printf '%s  %s\n' "$digest" "$rel" >> "$tmp_file"
  done < <(collect_files)

  LC_ALL=C sort -k2,2 -o "$tmp_file" "$tmp_file"
  chmod 0600 "$tmp_file"
  if [ -L "$MANIFEST_PATH" ]; then
    echo "ERROR: symlinked manifest refused: $MANIFEST_PATH" >&2
    exit 2
  fi
  mv -f "$tmp_file" "$MANIFEST_PATH"
  trap - EXIT
}

assert_no_symlink_ancestors() {
  local target="$1"
  local current
  # Walk from target's parent up to root, checking each component
  current="$(dirname "$target")"
  while [ -n "$current" ] && [ "$current" != "." ] && [ "$current" != "/" ]; do
    if [ -L "$current" ]; then
      echo "ERROR: symlinked parent directory refused: $current" >&2
      exit 2
    fi
    current="$(dirname "$current")"
  done
  # Also check the final component's parent
  while [ "$current" != "/" ]; do
    if [ -L "$current" ]; then
      echo "ERROR: symlinked parent directory refused: $current" >&2
      exit 2
    fi
    if [ -e "$current" ]; then
      break
    fi
    current="$(dirname "$current")"
  done
}

check_manifest_order_and_hashes() {
  [ -f "$MANIFEST_PATH" ] || { echo "ERROR: missing $MANIFEST_PATH" >&2; exit 1; }

  local sorted_check
  sorted_check="$(LC_ALL=C sort -k2,2 "$MANIFEST_PATH")"
  if [ "$sorted_check" != "$(cat "$MANIFEST_PATH")" ]; then
    echo "ERROR: MANIFEST.sha256 is not LC_ALL=C byte-sorted by path." >&2
    exit 1
  fi

  while IFS= read -r line; do
    [ -z "$line" ] && continue
    expected_hash="${line%%  *}"
    rel_path="${line#*  }"
    target="$ROOT_DIR/$rel_path"
    assert_no_symlink_ancestors "$target"
    [ -f "$target" ] || { echo "ERROR: missing tracked file: $rel_path" >&2; exit 1; }
    [ -L "$target" ] && { echo "ERROR: symlink refused: $rel_path" >&2; exit 2; }
    actual_hash="$(sha256sum "$target" | awk '{print $1}')"
    if [ "$expected_hash" != "$actual_hash" ]; then
      echo "ERROR: checksum mismatch for $rel_path" >&2
      exit 1
    fi
  done < "$MANIFEST_PATH"
}

scan_for_raw_identifiers() {
  local pattern='(MRN-[A-Za-z0-9_-]{3,}|SSN-[0-9]{3}-[0-9]{2}-[0-9]{4}|POLICY-[A-Za-z0-9_-]{3,}|MEMBER_ID=[A-Za-z0-9_-]{4,})'
  local hits=0

  if [ "$MODE" = "pre-commit" ] && git -C "$ROOT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    while IFS= read -r -d '' rel; do
      case "$rel" in
        test_*.py|*_test.py) continue ;;
      esac
      if git -C "$ROOT_DIR" show ":$rel" 2>/dev/null | grep -nE "$pattern" >/dev/null 2>&1; then
        echo "LEAK: staged raw identifier in $rel" >&2
        hits=1
      fi
    done < <(git -C "$ROOT_DIR" diff --cached --name-only --diff-filter=ACMR -z)
  else
    while IFS= read -r -d '' rel; do
      # Convert absolute path to relative under ROOT_DIR
      rel="$(make_relative "$rel")"
      case "$rel" in
        test_*.py|*_test.py|MANIFEST.sha256) continue ;;
      esac
      if grep -nE "$pattern" "$ROOT_DIR/$rel" >/dev/null 2>&1; then
        echo "LEAK: raw identifier in $rel" >&2
        hits=1
      fi
    done < <(collect_files)
  fi

  [ "$hits" -eq 0 ] || exit 3
}

case "$MODE" in
  write)
    scan_for_raw_identifiers
    write_manifest
    ;;
  check)
    scan_for_raw_identifiers
    check_manifest_order_and_hashes
    ;;
  pre-commit)
    scan_for_raw_identifiers
    check_manifest_order_and_hashes
    ;;
  *)
    echo "Usage: $0 {check|write|pre-commit}" >&2
    exit 2
    ;;
esac