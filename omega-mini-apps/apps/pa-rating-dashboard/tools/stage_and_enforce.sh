#!/usr/bin/env bash
set -euo pipefail
umask 077

TARGET_DIR="${1:-.}"
OUT_REPORT="${2:-}"
TMP_BASE="${TMPDIR:-/tmp}"
mkdir -p -m 0700 "$TMP_BASE"

python3 - << 'PYEOF' "$TARGET_DIR" "$OUT_REPORT"
import json
import os
import sys
import tempfile
from pathlib import Path

from audit_prevalence_runner import _assert_ledger_healthy, finalize_active_enforcer, get_active_enforcer

target = Path(sys.argv[1]).resolve()
out_report = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 and sys.argv[2] else None

enforcer = get_active_enforcer()
report = None
try:
    if not target.exists():
        raise FileNotFoundError(f"Target path does not exist: {target}")
    # Health-check BEFORE finalize: finalize closes (and for temp DBs deletes)
    # the ledger, so asserting afterwards would always fail on the temp path.
    report = enforcer.render_prevalence_report()
    _assert_ledger_healthy(enforcer.db_path, report)
    if out_report is not None:
        out_report.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        fd, tmp_path = tempfile.mkstemp(prefix=".prevalence_", suffix=".json", dir=str(out_report.parent))
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                json.dump(report, handle, indent=2, sort_keys=True)
                handle.write("\n")
                handle.flush()
                os.fsync(handle.fileno())
            os.chmod(tmp_path, 0o600)
            os.replace(tmp_path, out_report)
        except Exception:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
            raise
finally:
    finalize_node = finalize_active_enforcer()
    if report is None:
        report = finalize_node
PYEOF
