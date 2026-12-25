#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'
umask 077

export LC_ALL=C
export LANG=C

GRADLE_HOME="${GRADLE_USER_HOME:-$HOME/.gradle}"
CACHES_DIR="${GRADLE_HOME}/caches"
MODULES_DIR="${CACHES_DIR}/modules-2/files-2.1"

test -d "${GRADLE_HOME}"
test -d "${MODULES_DIR}"

python3 - << 'PY' "${MODULES_DIR}"
import pathlib
import sys

modules_root = pathlib.Path(sys.argv[1])
required_artifacts = [
    ("com.android.tools.build", "gradle", "8.7.3"),
    ("org.jetbrains.kotlin", "kotlin-gradle-plugin", "1.9.23"),
    ("org.jetbrains.kotlin", "kotlin-serialization", "1.9.23"),
    ("org.jetbrains.kotlinx", "kotlinx-serialization-json-jvm", "1.6.3"),
    ("org.jetbrains.kotlinx", "kotlinx-coroutines-android", "1.8.1"),
    ("androidx.compose.material3", "material3-android", None),
    ("com.chaquo.python", "gradle", "16.1.0"),
]
missing = []
for group, artifact, version in required_artifacts:
    base = modules_root / group / artifact
    if not base.is_dir():
        missing.append(f"{group}:{artifact}:{version or '*'}")
        continue
    ver_dirs = sorted(p for p in base.iterdir() if p.is_dir())
    if version:
        ver_dirs = [p for p in ver_dirs if p.name == version]
    jars = []
    for vdir in ver_dirs:
        jars.extend(vdir.rglob("*.jar"))
        jars.extend(vdir.rglob("*.aar"))
    if not jars:
        missing.append(f"{group}:{artifact}:{version or '*'}")
    else:
        versions_hit = sorted({p.relative_to(base).parts[0] for p in jars})
        print("OK  ", f"{group}:{artifact} -> {','.join(versions_hit)} ({len(jars)} artifacts)")
if missing:
    print("\nMISSING / UNSEEDED ARTIFACTS:")
    for item in missing:
        print("MISS", item)
    sys.exit(1)
print(f"\nCache check passed ({len(required_artifacts)} artifact groups verified).")
PY
