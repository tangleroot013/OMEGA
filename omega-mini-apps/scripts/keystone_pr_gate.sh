#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'
umask 077

export LC_ALL=C
export LANG=C
export PYTHONDONTWRITEBYTECODE=1

REPO_ROOT="${1:-${PWD}}"
cd "${REPO_ROOT}"

SCRATCH_DIR="$(mktemp -d "${TMPDIR:-/tmp}/keystone_gate.XXXXXX")"
chmod 0700 "${SCRATCH_DIR}"
cleanup() {
  local rc=$?
  rm -rf "${SCRATCH_DIR}"
  exit "${rc}"
}
trap cleanup EXIT HUP INT TERM

echo "[1/6] Repo sanity"
test -d .git

echo "[2/6] Real-world mirror + manifest check"
python3 scripts/sync_real_world_manifest.py --repo-root "${REPO_ROOT}" --check

echo "[3/6] Strict REAL_WORLD.sha256 verification (both mirrors)"
( cd data-pond/real-world && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 )
( cd app/src/main/assets/real_world && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256 )

echo "[4/6] Strict MANIFEST.sha256 verification"
LC_ALL=C sha256sum -c --strict MANIFEST.sha256

echo "[5/6] Python tests (bridge + appeal deadlines + real-world)"
python3 -m unittest tests/test_pa_appeal_deadlines.py -v
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q tests/test_bridge_golden.py tests/test_real_world_data.py tests/test_pa_health_snapshots.py

echo "[6/6] Full gate"
bash run_termux_gate.sh "${REPO_ROOT}"

echo "GATE PASSED"
