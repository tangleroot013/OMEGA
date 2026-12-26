#!/usr/bin/env bash
set -euo pipefail

SEARCH_ROOTS=("$HOME/repos-forked" "$HOME/omega")

mapfile -d '' -t GIT_DIRS < <(
  find "${SEARCH_ROOTS[@]}" -maxdepth 4 -name ".git" -type d -print0 2>/dev/null | sort -z
)

for git_dir in "${GIT_DIRS[@]}"; do
  repo="$(dirname "$git_dir")"
  name="$(basename "$repo")"
  origin_url="$(git -C "$repo" remote get-url origin 2>/dev/null || true)"
  upstream_url="$(git -C "$repo" remote get-url upstream 2>/dev/null || true)"

  if [[ "$name" != *bilbywilby* && "$origin_url" != *bilbywilby* && "$upstream_url" != *bilbywilby* ]]; then
    continue
  fi

  echo "=========================================="
  echo "Syncing: $repo"
  echo "=========================================="

  branch="$(git -C "$repo" rev-parse --abbrev-ref HEAD)"
  if [[ "$branch" == "HEAD" ]]; then
    echo "Skipping detached HEAD in $repo"
    continue
  fi

  git -C "$repo" fetch --all --prune

  # Prefer pulling from upstream if configured and has the branch; otherwise origin
  if git -C "$repo" rev-parse --verify --quiet "upstream/$branch" >/dev/null; then
    source_remote="upstream"
  elif git -C "$repo" rev-parse --verify --quiet "origin/$branch" >/dev/null; then
    source_remote="origin"
  else
    echo "No upstream/origin branch '$branch' found; fetched only."
    continue
  fi

  echo "Pulling (--rebase --autostash) from $source_remote/$branch..."
  if ! git -C "$repo" pull --rebase --autostash "$source_remote" "$branch"; then
    echo "CONFLICT in $repo — resolve manually or run: git -C \"$repo\" rebase --abort"
    continue
  fi

  echo "Pushing '$branch' to origin..."
  git -C "$repo" push -u origin "$branch"
  echo "DONE: $repo ($branch)"
done
