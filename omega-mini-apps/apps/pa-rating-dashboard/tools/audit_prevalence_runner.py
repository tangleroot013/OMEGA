from __future__ import annotations

import json
import os
import sqlite3
import sys
import tempfile
import unittest
from collections.abc import Iterable
from decimal import Decimal
from pathlib import Path
from typing import Any

from dark_pattern_guard import ClaimRecord, DarkPatternLedger, LoudTrapHit


class AuditPipelineEnforcer:
    """Binds loud dark-pattern and ReDoS/CARC prevalence logging to audit and test runs."""

    def __init__(self, db_path: str | Path | None = None) -> None:
        if db_path is None:
            tmp_dir = Path(os.environ.get("TMPDIR", "/tmp"))
            tmp_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
            fd, raw_path = tempfile.mkstemp(
                prefix="audit_prevalence_", suffix=".sqlite3", dir=str(tmp_dir)
            )
            os.close(fd)
            os.chmod(raw_path, 0o600)
            self.db_path = Path(raw_path)
            self._owns_temp_db = True
        else:
            self.db_path = Path(db_path)
            self.db_path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            self._owns_temp_db = False

        self.captured_alerts: list[str] = []
        self.ledger = DarkPatternLedger(
            db_path=self.db_path,
            alert_sink=self._emit_loud_alert,
        )

    def _emit_loud_alert(self, banner: str) -> None:
        self.captured_alerts.append(banner)
        print(banner, file=sys.stderr, flush=True)

    def enforce_claim_batch(
        self,
        records: Iterable[ClaimRecord],
        peer_billed_amounts: list[Decimal] | None = None,
    ) -> list[LoudTrapHit]:
        all_hits: list[LoudTrapHit] = []
        for rec in records:
            all_hits.extend(self.ledger.audit_claim(rec, peer_billed_amounts=peer_billed_amounts))
        return all_hits

    def render_prevalence_report(self) -> dict[str, Any]:
        totals = self.ledger.total_redos_and_carc_prevalence()
        rows = self.ledger.prevalence_summary()
        report = {
            "db_path": str(self.db_path),
            "alert_count": len(self.captured_alerts),
            "totals": totals,
            "by_insurer_date_code": rows,
        }
        print(
            "\n[LOUD_PREVALENCE_SUMMARY] "
            + json.dumps(
                {
                    "alert_count": report["alert_count"],
                    "total_hits": totals["total_hits"],
                    "total_redos_hits": totals["total_redos_hits"],
                    "total_carc_hits": totals["total_carc_hits"],
                    "distinct_buckets": len(rows),
                },
                sort_keys=True,
            ),
            file=sys.stderr,
            flush=True,
        )
        for row in rows:
            print(
                f"  -> insurer={row['insurer_name']!r} date={row['service_date']} "
                f"code={row['medical_code']} carc={row['carc_code'] or 'NONE'} "
                f"cat={row['trap_category']} hits={row['hit_count']} "
                f"redos={row['redos_hit_count']} carc_hits={row['carc_hit_count']}",
                file=sys.stderr,
                flush=True,
            )
        return report

    def close(self) -> None:
        try:
            self.ledger.conn.close()
        finally:
            if self._owns_temp_db and self.db_path.exists():
                self.db_path.unlink(missing_ok=True)


_ACTIVE_ENFORCER: AuditPipelineEnforcer | None = None


def get_active_enforcer(db_path: str | Path | None = None) -> AuditPipelineEnforcer:
    global _ACTIVE_ENFORCER
    if _ACTIVE_ENFORCER is None:
        _ACTIVE_ENFORCER = AuditPipelineEnforcer(db_path=db_path)
    return _ACTIVE_ENFORCER


def finalize_active_enforcer() -> dict[str, Any] | None:
    global _ACTIVE_ENFORCER
    if _ACTIVE_ENFORCER is None:
        return None
    try:
        return _ACTIVE_ENFORCER.render_prevalence_report()
    finally:
        _ACTIVE_ENFORCER.close()
        _ACTIVE_ENFORCER = None


def run_unittest_suite(
    start_dir: str | Path = ".",
    pattern: str = "test*.py",
    db_path: str | Path | None = None,
) -> int:
    enforcer = get_active_enforcer(db_path=db_path)
    try:
        loader = unittest.TestLoader()
        suite = loader.discover(start_dir=str(start_dir), pattern=pattern)
        runner = unittest.TextTestRunner(verbosity=2)
        result = runner.run(suite)
        report = enforcer.render_prevalence_report()
        _assert_ledger_healthy(enforcer.db_path, report)
        return 0 if result.wasSuccessful() else 1
    finally:
        finalize_active_enforcer()


def _assert_ledger_healthy(db_path: Path, report: dict[str, Any]) -> None:
    if not db_path.exists():
        raise RuntimeError(f"Prevalence SQLite ledger missing at {db_path}")
    conn = sqlite3.connect(str(db_path))
    try:
        tables = {
            r[0]
            for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        required = {"dark_pattern_events", "dark_pattern_prevalence"}
        missing = required - tables
        if missing:
            raise RuntimeError(f"Missing required prevalence tables: {sorted(missing)}")
    finally:
        conn.close()
    if report["alert_count"] != report["totals"]["total_hits"]:
        raise RuntimeError(
            f"Alert/prevalence mismatch: alerts={report['alert_count']} vs total_hits={report['totals']['total_hits']}"
        )


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")
    db_arg = Path(sys.argv[2]) if len(sys.argv) > 2 else None
    sys.exit(run_unittest_suite(start_dir=target, db_path=db_arg))
