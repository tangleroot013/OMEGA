#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'
umask 077

export LC_ALL=C
export LANG=C
export PYTHONDONTWRITEBYTECODE=1

REPO_ROOT="${1:-${PWD}}"
cd "${REPO_ROOT}"

export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$HOME/.gradle}"

test -d .git
test -x ./gradlew
test -d "${GRADLE_USER_HOME}"

if [ -f "data-pond/real-world/REAL_WORLD.sha256" ]; then
  ( cd "data-pond/real-world" && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 )
fi
if [ -f "app/src/main/assets/real_world/REAL_WORLD.sha256" ]; then
  ( cd "app/src/main/assets/real_world" && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 )
fi
if [ -f "MANIFEST.sha256" ]; then
  LC_ALL=C sha256sum -c --strict MANIFEST.sha256
fi

./gradlew --offline --no-daemon test
