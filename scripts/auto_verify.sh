#!/usr/bin/env bash
set -euo pipefail

JSON_FLAG=""
if [ "${1:-}" = "--json" ]; then
  JSON_FLAG="--json"
fi

./scripts/run_guarded.sh "check_scripts" 30 $JSON_FLAG -- ./scripts/check_scripts.sh
./scripts/run_guarded.sh "quick_check" 300 $JSON_FLAG -- ./scripts/quick_check.sh
./scripts/prune_logs.sh 20 >/dev/null
