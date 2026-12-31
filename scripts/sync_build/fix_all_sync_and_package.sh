#!/usr/bin/env bash
set -uo pipefail

OMEGA_DIR="${OMEGA_DIR:-/home/tangleroot013/omega}"
SEARCH_ROOTS=("$HOME/repos-forked" "$OMEGA_DIR")
ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
LOG_DIR="${LOG_DIR:-/tmp/omega-final-run}"
APK_OUT_DIR="${APK_OUT_DIR:-/tmp/omega-packaged-apks}"
COMMIT_MSG="${COMMIT_MSG:-fix: restore full calc_audit/validate_packet scripts, patch tests and builds}"

mkdir -p "$LOG_DIR" "$APK_OUT_DIR"

if [[ -f "$OMEGA_DIR/.venv/bin/activate" ]]; then
  # shellcheck disable=SC1091
  source "$OMEGA_DIR/.venv/bin/activate"
fi

echo "=== [1/5] Patching Keystone_Health scripts, test imports, and Gradle/KAPT configs ==="
python3 - <<'PY'
import pathlib
import shutil

kh_root = pathlib.Path("/home/tangleroot013/repos-forked/Keystone_Health")

# 1. Copy full calc_audit.py and validate_packet.py from Keystone_Health_November_2026 into scripts/
src_nov = kh_root / "Keystone_Health_November_2026"
dst_scripts = kh_root / "scripts"
dst_scripts.mkdir(parents=True, exist_ok=True)

for mod_name in ("calc_audit.py", "validate_packet.py"):
    candidate = src_nov / mod_name
    if candidate.exists():
        shutil.copy2(candidate, dst_scripts / mod_name)
        print(f"Copied {candidate} -> {dst_scripts / mod_name}")

# Also provide sources/scripts/calc_audit.py if referenced there
alt_scripts = kh_root / "Pennsylvania_Health_Insurance_2026/sources/scripts"
if (src_nov / "calc_audit.py").exists():
    alt_scripts.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src_nov / "calc_audit.py", alt_scripts / "calc_audit.py")

# 2. Ensure Path is imported in test_dispatch_work_orders.py
dispatch_test = kh_root / "Keystone_Health_downloadable_files/tests/test_dispatch_work_orders.py"
if dispatch_test.exists():
    txt = dispatch_test.read_text(encoding="utf-8")
    if "Path" in txt and "from pathlib import Path" not in txt:
        dispatch_test.write_text("from pathlib import Path\n\n" + txt, encoding="utf-8")
        print(f"Ensured Path import in {dispatch_test}")

# 3. Ensure animated-umbrella/tests/test_anomaly_premium_integration.py has Decimal imports & clean docstring
umbrella_test = pathlib.Path("/home/tangleroot013/repos-forked/animated-umbrella/tests/test_anomaly_premium_integration.py")
if umbrella_test.exists():
    txt = umbrella_test.read_text(encoding="utf-8")
    if "from decimal import" not in txt:
        txt = "from decimal import Decimal, ROUND_HALF_UP\n" + txt
    lines = txt.splitlines(keepends=True)
    for i, line in enumerate(lines):
        if "Computes effective premium using a deterministic frozen Decimal pipeline." in line:
            lines[i] = "    Computes effective premium using a deterministic frozen Decimal pipeline.\n"
    umbrella_test.write_text("".join(lines), encoding="utf-8")
    print(f"Patched {umbrella_test}")

# 4. Ensure Room schemas directory and clean kapt config in mini-apps projects
for proj in [
    pathlib.Path("/home/tangleroot013/omega/omega-mini-apps"),
    pathlib.Path("/home/tangleroot013/repos-forked/bilbywilby-mini-apps"),
]:
    app_gradle = proj / "app/build.gradle.kts"
    (proj / "app/schemas").mkdir(parents=True, exist_ok=True)
    if app_gradle.exists():
        gtxt = app_gradle.read_text(encoding="utf-8")
        if 'arg("room.incremental", "true")' in gtxt:
            gtxt = gtxt.replace('arg("room.incremental", "true")', 'arg("room.incremental", "false")')
            app_gradle.write_text(gtxt, encoding="utf-8")
            print(f"Updated room.incremental=false in {app_gradle}")
PY

# Clear stale __pycache__ before pytest collection
find "${SEARCH_ROOTS[@]}" -name "__pycache__" -type d -prune -exec rm -rf {} + 2>/dev/null || true

echo "=== [2/5] Running Ruff format/check & Pytest ==="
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

for repo in "${TARGET_REPOS[@]}"; do
  slug="$(echo "$repo" | tr '/ ' '__')"
  if command -v ruff >/dev/null 2>&1; then
    ruff format "$repo" >"$LOG_DIR/${slug}.format.log" 2>&1 || true
    ruff check --fix "$repo" >"$LOG_DIR/${slug}.lint.log" 2>&1 || true
  fi
  if find "$repo" -maxdepth 4 \( -name "test_*.py" -o -name "*_test.py" \) -print -quit 2>/dev/null | grep -q .; then
    if (cd "$repo" && pytest -q) >"$LOG_DIR/${slug}.pytest.log" 2>&1; then
      echo "[PASS] pytest: $repo"
    else
      echo "[FAIL] pytest: $repo (see $LOG_DIR/${slug}.pytest.log)"
      tail -n 15 "$LOG_DIR/${slug}.pytest.log" || true
    fi
  fi
done

echo "=== [3/5] Running Gradle builds ==="
mapfile -d '' -t GRADLE_WRAPPERS < <(
  find "${SEARCH_ROOTS[@]}" -maxdepth 4 -name "gradlew" -print0 2>/dev/null | sort -z
)

for gradlew_path in "${GRADLE_WRAPPERS[@]}"; do
  proj_dir="$(dirname "$gradlew_path")"
  slug="$(echo "$proj_dir" | tr '/ ' '__')"
  glog="$LOG_DIR/${slug}.gradle.log"

  printf "sdk.dir=%s\n" "$ANDROID_HOME" > "$proj_dir/local.properties"
  chmod +x "$gradlew_path"

  if grep -qE 'com\.android\.(application|library)' "$proj_dir"/build.gradle* "$proj_dir"/*/build.gradle* 2>/dev/null; then
    if (cd "$proj_dir" && ANDROID_HOME="$ANDROID_HOME" ./gradlew assembleDebug --no-daemon --console=plain) >"$glog" 2>&1; then
      echo "[PASS] gradle: $proj_dir"
    else
      echo "[FAIL] gradle: $proj_dir (see $glog)"
      grep -n -C 8 "Could not load module <Error module>\|kaptGenerateStubsDebugKotlin FAILED\|e: " "$glog" | head -n 30 || true
    fi
  fi
done

echo "=== [4/5] Packaging all built APKs into $APK_OUT_DIR ==="
rm -rf "$APK_OUT_DIR"/*
while IFS= read -r -d '' apk_path; do
  # Derive unique prefix from path components before /build/outputs/apk/
  rel_prefix="$(echo "$apk_path" | sed -E 's#^.*/(repos-forked|omega)/##; s#/build/outputs/apk/.*##' | tr '/ ' '__')"
  apk_file="$(basename "$apk_path")"
  out_name="${rel_prefix}__${apk_file}"
  cp -f "$apk_path" "$APK_OUT_DIR/$out_name"
  echo "Packaged APK: $APK_OUT_DIR/$out_name"
done < <(find "${SEARCH_ROOTS[@]}" -path "*/build/outputs/apk/*" -name "*.apk" -print0 2>/dev/null | sort -z)

ls -lh "$APK_OUT_DIR" || true

echo "=== [5/5] Git pull (--rebase --autostash), commit & push ==="
if command -v gh >/dev/null 2>&1; then
  gh auth status >/dev/null 2>&1 || true
fi

for repo in "${TARGET_REPOS[@]}"; do
  branch="$(git -C "$repo" rev-parse --abbrev-ref HEAD)"
  [[ "$branch" == "HEAD" ]] && continue

  git -C "$repo" add -A
  if ! git -C "$repo" diff --cached --quiet; then
    git -C "$repo" commit -m "$COMMIT_MSG" >/dev/null 2>&1 || true
  fi

  if git -C "$repo" rev-parse --verify --quiet "upstream/$branch" >/dev/null; then
    git -C "$repo" pull --rebase --autostash upstream "$branch" >/dev/null 2>&1 || true
  elif git -C "$repo" rev-parse --verify --quiet "origin/$branch" >/dev/null; then
    git -C "$repo" pull --rebase --autostash origin "$branch" >/dev/null 2>&1 || true
  fi

  (cd "$repo" && git push -u origin "$branch") >/dev/null 2>&1 || true
  echo "[PUSH] $repo ($branch -> origin)"
done
