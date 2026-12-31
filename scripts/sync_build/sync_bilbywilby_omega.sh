#!/usr/bin/env bash
set -euo pipefail

OMEGA_DIR="${OMEGA_DIR:-$HOME/omega}"
SEARCH_ROOTS=("$HOME/repos-forked" "$OMEGA_DIR")
ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
LOG_DIR="${LOG_DIR:-/tmp/omega-bilbywilby-runs}"
mkdir -p "$LOG_DIR"

if [[ -f "$OMEGA_DIR/.venv/bin/activate" ]]; then
  # shellcheck disable=SC1091
  source "$OMEGA_DIR/.venv/bin/activate"
fi

echo "=== [1/3] Syncing & pulling bilbywilby repositories ==="
mapfile -d '' -t BILBY_REPOS < <(
  find "${SEARCH_ROOTS[@]}" -maxdepth 4 -name ".git" -type d -print0 2>/dev/null | sort -z
)

TARGET_REPOS=()
for git_dir in "${BILBY_REPOS[@]}"; do
  repo_dir="$(dirname "$git_dir")"
  repo_name="$(basename "$repo_dir")"
  remote_url="$(git -C "$repo_dir" remote get-url origin 2>/dev/null || true)"
  if [[ "$repo_name" == *bilbywilby* || "$remote_url" == *bilbywilby* ]]; then
    TARGET_REPOS+=("$repo_dir")
  fi
done

if [[ ${#TARGET_REPOS[@]} -eq 0 ]]; then
  echo "No local repos matching 'bilbywilby' found under: ${SEARCH_ROOTS[*]}"
else
  for repo in "${TARGET_REPOS[@]}"; do
    echo "------------------------------------------"
    echo "Repo: $repo"
    git -C "$repo" fetch --all --prune
    current_branch="$(git -C "$repo" rev-parse --abbrev-ref HEAD)"
    if [[ "$current_branch" != "HEAD" ]] && git -C "$repo" rev-parse --verify --quiet "origin/$current_branch" >/dev/null; then
      if git -C "$repo" diff --quiet && git -C "$repo" diff --cached --quiet; then
        git -C "$repo" pull --ff-only origin "$current_branch"
      else
        echo "Skipping pull on '$repo' ($current_branch): uncommitted changes present."
      fi
    else
      echo "Detached HEAD or no upstream tracking branch for '$current_branch'; fetched only."
    fi
  done
fi

echo "=== [2/3] Formatting & linting ==="
if command -v ruff >/dev/null 2>&1; then
  for repo in "${TARGET_REPOS[@]}"; do
    echo "Linting & formatting: $repo"
    ruff format "$repo" || true
    ruff check --fix "$repo" || true
  done
elif [[ -x "$OMEGA_DIR/omega_batch_driver.sh" ]]; then
  echo "Ruff not found in PATH; running omega_batch_driver.sh"
  (cd "$OMEGA_DIR" && ./omega_batch_driver.sh)
else
  echo "No ruff or omega_batch_driver.sh found; skipping lint/format step."
fi

echo "=== [3/3] Building Gradle projects ==="
mapfile -d '' -t GRADLE_WRAPPERS < <(
  find "${SEARCH_ROOTS[@]}" -maxdepth 4 -name "gradlew" -print0 2>/dev/null | sort -z
)

for gradlew_path in "${GRADLE_WRAPPERS[@]}"; do
  proj_dir="$(dirname "$gradlew_path")"
  slug="$(echo "$proj_dir" | tr '/ ' '__')"
  log_file="$LOG_DIR/${slug}.log"
  printf "sdk.dir=%s\n" "$ANDROID_HOME" > "$proj_dir/local.properties"
  chmod +x "$gradlew_path"

  if grep -qE 'com\.android\.(application|library)' "$proj_dir"/build.gradle* "$proj_dir"/*/build.gradle* 2>/dev/null; then
    echo "Building Android project: $proj_dir -> $log_file"
    if (cd "$proj_dir" && ANDROID_HOME="$ANDROID_HOME" ./gradlew assembleDebug --no-daemon --console=plain) >"$log_file" 2>&1; then
      echo "PASS: $proj_dir"
    else
      echo "FAIL: $proj_dir (see $log_file)"
    fi
  else
    echo "Building Gradle project: $proj_dir -> $log_file"
    if (cd "$proj_dir" && ANDROID_HOME="$ANDROID_HOME" ./gradlew build --no-daemon --console=plain) >"$log_file" 2>&1; then
      echo "PASS: $proj_dir"
    else
      echo "FAIL: $proj_dir (see $log_file)"
    fi
  fi
done
