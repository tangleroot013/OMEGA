#!/usr/bin/env bash
set -uo pipefail

OMEGA_DIR="${OMEGA_DIR:-/home/tangleroot013/omega}"
SEARCH_ROOTS=("$HOME/repos-forked" "$OMEGA_DIR")
ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
LOG_DIR="${LOG_DIR:-/tmp/omega-resilience-runs}"
SUMMARY_FILE="$LOG_DIR/summary.txt"

mkdir -p "$LOG_DIR"
: > "$SUMMARY_FILE"

if [[ -f "$OMEGA_DIR/.venv/bin/activate" ]]; then
  # shellcheck disable=SC1091
  source "$OMEGA_DIR/.venv/bin/activate"
fi

record_status() {
  local scope="$1"
  local status="$2"
  local detail="$3"
  printf "[%-4s] %-65s %s\n" "$status" "$scope" "$detail" | tee -a "$SUMMARY_FILE"
}

mapfile -d '' -t GIT_DIRS < <(
  find "${SEARCH_ROOTS[@]}" -maxdepth 4 -name ".git" -type d -print0 2>/dev/null | sort -z
)

TARGET_REPOS=()
for git_dir in "${GIT_DIRS[@]}"; do
  repo="$(dirname "$git_dir")"
  name="$(basename "$repo")"
  origin_url="$(git -C "$repo" remote get-url origin 2>/dev/null || true)"
  upstream_url="$(git -C "$repo" remote get-url upstream 2>/dev/null || true)"
  if [[ "$name" == *bilbywilby* || "$origin_url" == *bilbywilby* || "$upstream_url" == *bilbywilby* ]]; then
    TARGET_REPOS+=("$repo")
  fi
done

echo "=== [1/4] Format & Lint ==="
for repo in "${TARGET_REPOS[@]}"; do
  slug="$(echo "$repo" | tr '/ ' '__')"
  lint_log="$LOG_DIR/${slug}.lint.log"
  if command -v ruff >/dev/null 2>&1; then
    {
      echo "--- ruff format --check ---"
      ruff format --check "$repo"
      echo "--- ruff check ---"
      ruff check "$repo"
    } >"$lint_log" 2>&1
    if [[ $? -eq 0 ]]; then
      record_status "lint:$repo" "PASS" "$lint_log"
    else
      record_status "lint:$repo" "WARN" "$lint_log"
    fi
  else
    record_status "lint:$repo" "SKIP" "ruff not found"
  fi
done

echo "=== [2/4] Python / Repo Tests ==="
for repo in "${TARGET_REPOS[@]}"; do
  slug="$(echo "$repo" | tr '/ ' '__')"
  test_log="$LOG_DIR/${slug}.test.log"
  if find "$repo" -maxdepth 4 \( -name "test_*.py" -o -name "*_test.py" \) -print -quit 2>/dev/null | grep -q .; then
    (cd "$repo" && pytest -q) >"$test_log" 2>&1
    if [[ $? -eq 0 ]]; then
      record_status "test:$repo" "PASS" "$test_log"
    else
      record_status "test:$repo" "FAIL" "$test_log"
    fi
  else
    record_status "test:$repo" "SKIP" "no Python test files found"
  fi
done

echo "=== [3/4] Gradle Builds (Non-blocking) ==="
mapfile -d '' -t GRADLE_WRAPPERS < <(
  find "${SEARCH_ROOTS[@]}" -maxdepth 4 -name "gradlew" -print0 2>/dev/null | sort -z
)

for gradlew_path in "${GRADLE_WRAPPERS[@]}"; do
  proj_dir="$(dirname "$gradlew_path")"
  slug="$(echo "$proj_dir" | tr '/ ' '__')"
  gradle_log="$LOG_DIR/${slug}.gradle.log"

  printf "sdk.dir=%s\n" "$ANDROID_HOME" > "$proj_dir/local.properties"
  chmod +x "$gradlew_path"

  if grep -qE 'com\.android\.(application|library)' "$proj_dir"/build.gradle* "$proj_dir"/*/build.gradle* 2>/dev/null; then
    (cd "$proj_dir" && ANDROID_HOME="$ANDROID_HOME" ./gradlew assembleDebug --no-daemon --console=plain) >"$gradle_log" 2>&1
  else
    (cd "$proj_dir" && ANDROID_HOME="$ANDROID_HOME" ./gradlew build --no-daemon --console=plain) >"$gradle_log" 2>&1
  fi

  if [[ $? -eq 0 ]]; then
    record_status "gradle:$proj_dir" "PASS" "$gradle_log"
  else
    record_status "gradle:$proj_dir" "FAIL" "$gradle_log"
  fi
done

echo "=== [4/4] Omega Checks ==="
if [[ -x "$OMEGA_DIR/check_env.sh" ]]; then
  env_log="$LOG_DIR/omega_check_env.log"
  (cd "$OMEGA_DIR" && ./check_env.sh) >"$env_log" 2>&1
  if [[ $? -eq 0 ]]; then
    record_status "omega:check_env.sh" "PASS" "$env_log"
  else
    record_status "omega:check_env.sh" "WARN" "$env_log"
  fi
fi

echo "=== Summary ==="
cat "$SUMMARY_FILE"
