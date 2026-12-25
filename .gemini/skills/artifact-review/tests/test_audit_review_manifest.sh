#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AUDITOR="$SCRIPT_DIR/../scripts/audit_review_manifest.py"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

cat <<'JSON' > "$tmp_dir/approved.json"
{
  "artifacts": [
    {"path": "docs/plans/alpha-centauri-telemetry-v2.md", "status": "approved", "unresolved_comments": 0}
  ]
}
JSON
python3 "$AUDITOR" "$tmp_dir/approved.json" >/dev/null

cat <<'JSON' > "$tmp_dir/blocked.json"
{
  "artifacts": [
    {"path": "src/telemetry/worker.py", "status": "approved", "unresolved_comments": 1}
  ]
}
JSON
if python3 "$AUDITOR" "$tmp_dir/blocked.json" >/dev/null 2>&1; then
  echo "Expected non-zero exit when unresolved comments remain" >&2
  exit 1
fi

echo "PASS: audit_review_manifest.py tests succeeded."
