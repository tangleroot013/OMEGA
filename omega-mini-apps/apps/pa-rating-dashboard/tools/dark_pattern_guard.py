from __future__ import annotations

import hashlib
import json
import math
import re
import sqlite3
import sys
import time
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

VAGUE_RATIONALE_TOKENS = frozenset(
    {
        "",
        "OTHER",
        "OTHERS",
        "N/A",
        "NA",
        "NONE",
        "MISC",
        "MISCELLANEOUS",
        "UNKNOWN",
        "TBD",
        "SEE NOTES",
        "GENERAL",
    }
)

# Pre-compiled anchored/non-backtracking token patterns (no nested quantifiers or lookbehinds)
_SAFE_CODE_RE = re.compile(r"^[A-Z0-9._-]{1,24}$")
_CARC_TOKEN_RE = re.compile(
    r"\b(?:CARC[-:\s]*)?([0-9]{1,4}|OA|PI|PR|CO)[-_]?([0-9]{1,4})?\b", re.IGNORECASE
)


@dataclass(frozen=True)
class ClaimRecord:
    claim_id: str
    insurer_name: str
    service_date: str
    medical_code: str
    billed_amount: Decimal
    allowed_amount: Decimal
    paid_amount: Decimal
    denial_reason: str = ""
    carc_code: str = ""
    raw_narrative: str = ""
    rule_effective_date: str = "2026-01-01"
    rule_expiration_date: str = "2026-12-31"
    rules_version: str = "PY2027-v1"


@dataclass
class LoudTrapHit:
    trap_category: str
    signal_code: str
    insurer_name: str
    service_date: str
    medical_code: str
    carc_code: str
    redos_flag: bool
    message: str
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_loud_banner(self) -> str:
        prefix = "REDOS/CARC" if (self.redos_flag or self.carc_code) else self.trap_category
        return (
            f"[LOUD_TRAP_ALERT][{prefix}][{self.signal_code}] "
            f"insurer={self.insurer_name!r} date={self.service_date} "
            f"code={self.medical_code} carc={self.carc_code or 'NONE'} :: {self.message}"
        )


def _utc_now_iso() -> str:
    return datetime.now(UTC).isoformat()


def canonical_record_hash(rec: ClaimRecord) -> str:
    payload = "|".join(
        [
            rec.claim_id.strip(),
            rec.insurer_name.strip().upper(),
            rec.service_date.strip(),
            rec.medical_code.strip().upper(),
            f"{rec.billed_amount:.2f}",
            f"{rec.allowed_amount:.2f}",
            f"{rec.paid_amount:.2f}",
            rec.carc_code.strip().upper(),
            rec.rules_version.strip(),
        ]
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def safe_linear_scan(
    text: str,
    needle_tokens: Iterable[str],
    max_scan_ms: float = 15.0,
    max_input_chars: int = 16384,
) -> tuple[bool, list[str], bool]:
    """
    Linear-time O(n * k) substring/token check with wall-clock and length budgets.
    Returns (timed_or_oversized, matched_tokens, redos_triggered).
    """
    start = time.perf_counter()
    if len(text) > max_input_chars:
        return True, [], True

    upper_text = text.upper()
    matched: list[str] = []
    for raw_tok in needle_tokens:
        tok = raw_tok.strip().upper()
        if not tok:
            continue
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        if elapsed_ms > max_scan_ms:
            return True, matched, True
        if tok in upper_text:
            matched.append(tok)

    elapsed_ms = (time.perf_counter() - start) * 1000.0
    if elapsed_ms > max_scan_ms:
        return True, matched, True
    return False, matched, False


def is_canonical_script_path(candidate: Path, protected_script: Path) -> bool:
    """Compare resolved canonical paths so nested decoy files never bypass checks."""
    return candidate.resolve() == protected_script.resolve()


def mad_and_iqr_consensus(values: list[Decimal], target: Decimal) -> tuple[bool, dict[str, str]]:
    """
    Requires >= 2 of 3 robust methods (MAD z-score > 3.5, Tukey IQR fence, P95 ratio > 2.5x)
    to flag an outlier so synthetic flooding alone cannot mask or manufacture anomalies.
    """
    if len(values) < 4:
        return False, {"reason": "insufficient_sample"}

    sorted_vals = sorted(values)
    n = len(sorted_vals)
    mid = n // 2
    median = (
        sorted_vals[mid] if n % 2 == 1 else (sorted_vals[mid - 1] + sorted_vals[mid]) / Decimal(2)
    )

    abs_devs = sorted(abs(v - median) for v in sorted_vals)
    mad = abs_devs[mid] if n % 2 == 1 else (abs_devs[mid - 1] + abs_devs[mid]) / Decimal(2)

    q1 = sorted_vals[n // 4]
    q3 = sorted_vals[(3 * n) // 4]
    iqr = q3 - q1
    upper_fence = q3 + (Decimal("1.5") * iqr)

    p95_idx = min(n - 1, int(math.ceil(0.95 * n)) - 1)
    p95 = sorted_vals[p95_idx]

    # Degenerate spread: >half the cell shares one value -> MAD collapses to 0.
    # Never skip silently: substitute scaled MeanAD (1.2533 x MeanAD) and flag it.
    mad_degenerate = mad == Decimal("0")
    scaled_mean_ad = Decimal("0")
    effective_mad = mad
    if mad_degenerate:
        mean_ad = sum(abs(v - median) for v in sorted_vals) / Decimal(n)
        scaled_mean_ad = mean_ad * Decimal("1.2533")
        effective_mad = scaled_mean_ad

    votes = 0
    if effective_mad > Decimal("0"):
        # Consistency constant ~1.4826 for normal distributions
        modified_z = (Decimal("0.6745") * (target - median)) / effective_mad
        if abs(modified_z) > Decimal("3.5"):
            votes += 1
    if upper_fence > Decimal("0") and target > upper_fence:
        votes += 1
    if p95 > Decimal("0") and target > (p95 * Decimal("2.5")):
        votes += 1

    return votes >= 2, {
        "votes": str(votes),
        "median": f"{median:.2f}",
        "mad": f"{mad:.2f}",
        "mad_degenerate": "true" if mad_degenerate else "false",
        "scaled_mad": f"{scaled_mean_ad:.2f}",
        "iqr_upper": f"{upper_fence:.2f}",
        "p95": f"{p95:.2f}",
    }


class DarkPatternLedger:
    def __init__(
        self,
        db_path: str | Path = ":memory:",
        alert_sink: Callable[[str], None] | None = None,
    ) -> None:
        self.conn = sqlite3.connect(str(db_path))
        self.conn.row_factory = sqlite3.Row
        self.alert_sink = alert_sink or (lambda msg: print(msg, file=sys.stderr))
        self._seen_hashes: set[str] = set()
        self._init_schema()

    def _init_schema(self) -> None:
        self.conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS dark_pattern_events (
                event_id          TEXT PRIMARY KEY,
                detected_at_utc   TEXT NOT NULL,
                trap_category     TEXT NOT NULL,
                signal_code       TEXT NOT NULL,
                insurer_name      TEXT NOT NULL,
                service_date      TEXT NOT NULL,
                medical_code      TEXT NOT NULL,
                carc_code         TEXT NOT NULL DEFAULT '',
                redos_flag        INTEGER NOT NULL DEFAULT 0,
                severity          TEXT NOT NULL DEFAULT 'HIGH',
                detail_json       TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS dark_pattern_prevalence (
                trap_category     TEXT NOT NULL,
                signal_code       TEXT NOT NULL,
                insurer_name      TEXT NOT NULL,
                service_date      TEXT NOT NULL,
                medical_code      TEXT NOT NULL,
                carc_code         TEXT NOT NULL DEFAULT '',
                hit_count         INTEGER NOT NULL DEFAULT 1,
                redos_hit_count   INTEGER NOT NULL DEFAULT 0,
                carc_hit_count    INTEGER NOT NULL DEFAULT 0,
                first_seen_utc    TEXT NOT NULL,
                last_seen_utc     TEXT NOT NULL,
                last_detail       TEXT NOT NULL,
                PRIMARY KEY (trap_category, signal_code, insurer_name, service_date, medical_code, carc_code)
            );
            """
        )
        self.conn.commit()

    def record_loud_hit(self, hit: LoudTrapHit) -> LoudTrapHit:
        now = _utc_now_iso()
        digest = canonical_record_hash(
            ClaimRecord(
                claim_id=now,
                insurer_name=hit.insurer_name,
                service_date=hit.service_date,
                medical_code=hit.medical_code,
                billed_amount=Decimal("0.00"),
                allowed_amount=Decimal("0.00"),
                paid_amount=Decimal("0.00"),
                carc_code=hit.carc_code,
                raw_narrative=hit.message,
            )
        )[:16]
        event_id = f"{hit.signal_code}-{digest}-{time.monotonic_ns()}"
        redos_inc = 1 if hit.redos_flag else 0
        carc_inc = 1 if hit.carc_code.strip() else 0
        detail_payload = json.dumps(
            {"message": hit.message, "metadata": hit.metadata}, sort_keys=True
        )

        with self.conn:
            self.conn.execute(
                """
                INSERT INTO dark_pattern_events (
                    event_id, detected_at_utc, trap_category, signal_code,
                    insurer_name, service_date, medical_code, carc_code,
                    redos_flag, severity, detail_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'HIGH', ?)
                """,
                (
                    event_id,
                    now,
                    hit.trap_category,
                    hit.signal_code,
                    hit.insurer_name.strip(),
                    hit.service_date.strip(),
                    hit.medical_code.strip().upper(),
                    hit.carc_code.strip().upper(),
                    redos_inc,
                    detail_payload,
                ),
            )
            self.conn.execute(
                """
                INSERT INTO dark_pattern_prevalence (
                    trap_category, signal_code, insurer_name, service_date,
                    medical_code, carc_code, hit_count, redos_hit_count,
                    carc_hit_count, first_seen_utc, last_seen_utc, last_detail
                ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
                ON CONFLICT(trap_category, signal_code, insurer_name, service_date, medical_code, carc_code)
                DO UPDATE SET
                    hit_count = dark_pattern_prevalence.hit_count + 1,
                    redos_hit_count = dark_pattern_prevalence.redos_hit_count + excluded.redos_hit_count,
                    carc_hit_count = dark_pattern_prevalence.carc_hit_count + excluded.carc_hit_count,
                    last_seen_utc = excluded.last_seen_utc,
                    last_detail = excluded.last_detail
                """,
                (
                    hit.trap_category,
                    hit.signal_code,
                    hit.insurer_name.strip(),
                    hit.service_date.strip(),
                    hit.medical_code.strip().upper(),
                    hit.carc_code.strip().upper(),
                    redos_inc,
                    carc_inc,
                    now,
                    now,
                    hit.message,
                ),
            )

        self.alert_sink(hit.to_loud_banner())
        return hit

    def audit_claim(
        self,
        rec: ClaimRecord,
        peer_billed_amounts: list[Decimal] | None = None,
        risk_tokens: Iterable[str] = ("EXPIRED", "NON_COVERED", "WAIVED", "CARC-50", "CARC-96"),
    ) -> list[LoudTrapHit]:
        hits: list[LoudTrapHit] = []
        carc = rec.carc_code.strip().upper()

        # 1. Replay / duplicate ingestion check
        rec_hash = canonical_record_hash(rec)
        if rec_hash in self._seen_hashes:
            hits.append(
                self.record_loud_hit(
                    LoudTrapHit(
                        trap_category="REPLAY_DUP",
                        signal_code="REPLAY_DUPLICATE_PAYLOAD",
                        insurer_name=rec.insurer_name,
                        service_date=rec.service_date,
                        medical_code=rec.medical_code,
                        carc_code=carc,
                        redos_flag=False,
                        message=f"Duplicate record hash {rec_hash[:12]} re-submitted",
                        metadata={"claim_id": rec.claim_id, "hash": rec_hash},
                    )
                )
            )
        else:
            self._seen_hashes.add(rec_hash)

        # 2. Financial ordering integrity: paid <= allowed <= billed and non-negative
        if (
            rec.paid_amount < Decimal("0")
            or rec.allowed_amount < Decimal("0")
            or rec.billed_amount < Decimal("0")
        ):
            hits.append(
                self.record_loud_hit(
                    LoudTrapHit(
                        trap_category="OUTLIER_FLOOD",
                        signal_code="NEGATIVE_MONETARY_FIELD",
                        insurer_name=rec.insurer_name,
                        service_date=rec.service_date,
                        medical_code=rec.medical_code,
                        carc_code=carc,
                        redos_flag=False,
                        message=(
                            f"Negative amount detected: billed={rec.billed_amount}, "
                            f"allowed={rec.allowed_amount}, paid={rec.paid_amount}"
                        ),
                    )
                )
            )
        elif not (rec.paid_amount <= rec.allowed_amount <= rec.billed_amount):
            hits.append(
                self.record_loud_hit(
                    LoudTrapHit(
                        trap_category="OUTLIER_FLOOD",
                        signal_code="MONETARY_ORDER_VIOLATION",
                        insurer_name=rec.insurer_name,
                        service_date=rec.service_date,
                        medical_code=rec.medical_code,
                        carc_code=carc,
                        redos_flag=False,
                        message=(
                            f"Order violation paid({rec.paid_amount}) <= allowed({rec.allowed_amount}) "
                            f"<= billed({rec.billed_amount}) failed"
                        ),
                    )
                )
            )

        # 3. Rationale masking & zero-payment limbo
        norm_reason = rec.denial_reason.strip().upper()
        vague_reason = len(norm_reason) <= 5 or norm_reason in VAGUE_RATIONALE_TOKENS
        if (
            rec.allowed_amount > Decimal("0")
            and rec.paid_amount == Decimal("0")
            and (not carc or vague_reason)
        ):
            hits.append(
                self.record_loud_hit(
                    LoudTrapHit(
                        trap_category="ZERO_PAYMENT",
                        signal_code="PA_ZERO_PAYMENT_UNCLASSIFIED",
                        insurer_name=rec.insurer_name,
                        service_date=rec.service_date,
                        medical_code=rec.medical_code,
                        carc_code=carc,
                        redos_flag=False,
                        message=(
                            "Allowed amount > 0 with paid == 0 and missing formal CARC denial code"
                            if not carc
                            else "Allowed amount > 0 with paid == 0 behind a vague/short rationale despite a CARC code (masking)"
                        ),
                    )
                )
            )

        if (carc or norm_reason) and vague_reason:
            hits.append(
                self.record_loud_hit(
                    LoudTrapHit(
                        trap_category="CARC_MASKING",
                        signal_code="VAGUE_DENIAL_RATIONALE",
                        insurer_name=rec.insurer_name,
                        service_date=rec.service_date,
                        medical_code=rec.medical_code,
                        carc_code=carc or "UNSPECIFIED",
                        redos_flag=False,
                        message=f"Denial rationale too short or vague: {rec.denial_reason!r}",
                    )
                )
            )

        # 4. Linear ReDoS guard on narrative text
        timed_out, matched, redos_triggered = safe_linear_scan(rec.raw_narrative, risk_tokens)
        if (redos_triggered or timed_out or carc) and (redos_triggered or timed_out):
            hits.append(
                self.record_loud_hit(
                    LoudTrapHit(
                        trap_category="REDOS",
                        signal_code="REDOS_BACKTRACK_GUARD",
                        insurer_name=rec.insurer_name,
                        service_date=rec.service_date,
                        medical_code=rec.medical_code,
                        carc_code=carc,
                        redos_flag=True,
                        message=(
                            f"Narrative guard triggered on claim {rec.claim_id} "
                            f"(len={len(rec.raw_narrative)}, matched={matched})"
                        ),
                    )
                )
            )

        # 5. Temporal rule alignment
        try:
            svc_d = date.fromisoformat(rec.service_date)
            eff_d = date.fromisoformat(rec.rule_effective_date)
            exp_d = date.fromisoformat(rec.rule_expiration_date)
            if not (eff_d <= svc_d <= exp_d):
                hits.append(
                    self.record_loud_hit(
                        LoudTrapHit(
                            trap_category="TEMPORAL_MISMATCH",
                            signal_code="RULE_WINDOW_MISMATCH",
                            insurer_name=rec.insurer_name,
                            service_date=rec.service_date,
                            medical_code=rec.medical_code,
                            carc_code=carc,
                            redos_flag=False,
                            message=(
                                f"Service date {rec.service_date} outside rule window "
                                f"[{rec.rule_effective_date}, {rec.rule_expiration_date}] ({rec.rules_version})"
                            ),
                        )
                    )
                )
        except ValueError:
            hits.append(
                self.record_loud_hit(
                    LoudTrapHit(
                        trap_category="TEMPORAL_MISMATCH",
                        signal_code="INVALID_SERVICE_DATE",
                        insurer_name=rec.insurer_name,
                        service_date=rec.service_date,
                        medical_code=rec.medical_code,
                        carc_code=carc,
                        redos_flag=False,
                        message=f"Unparseable ISO date: {rec.service_date!r}",
                    )
                )
            )

        # 6. Multi-method consensus for extreme outlier flooding
        if peer_billed_amounts:
            if len(peer_billed_amounts) < 4:
                hits.append(
                    self.record_loud_hit(
                        LoudTrapHit(
                            trap_category="OUTLIER_FLOOD",
                            signal_code="INSUFFICIENT_BASELINE",
                            insurer_name=rec.insurer_name,
                            service_date=rec.service_date,
                            medical_code=rec.medical_code,
                            carc_code=carc,
                            redos_flag=False,
                            message=(
                                f"Peer baseline too small to score (n={len(peer_billed_amounts)} < 4); "
                                "cell not scored rather than silently skipped"
                            ),
                            metadata={"peer_count": str(len(peer_billed_amounts))},
                        )
                    )
                )
            is_outlier, stats = mad_and_iqr_consensus(peer_billed_amounts, rec.billed_amount)
            if stats.get("mad_degenerate") == "true":
                hits.append(
                    self.record_loud_hit(
                        LoudTrapHit(
                            trap_category="OUTLIER_FLOOD",
                            signal_code="MAD_DEGENERATE",
                            insurer_name=rec.insurer_name,
                            service_date=rec.service_date,
                            medical_code=rec.medical_code,
                            carc_code=carc,
                            redos_flag=False,
                            message=(
                                "MAD collapsed to 0 (over half the cell shares one value); "
                                f"scaled MeanAD substitute={stats.get('scaled_mad')} applied"
                            ),
                            metadata=stats,
                        )
                    )
                )
            if is_outlier:
                hits.append(
                    self.record_loud_hit(
                        LoudTrapHit(
                            trap_category="OUTLIER_FLOOD",
                            signal_code="CONSENSUS_OUTLIER_FLAG",
                            insurer_name=rec.insurer_name,
                            service_date=rec.service_date,
                            medical_code=rec.medical_code,
                            carc_code=carc,
                            redos_flag=False,
                            message=f"Multi-method consensus flagged billed={rec.billed_amount}",
                            metadata=stats,
                        )
                    )
                )

        return hits

    def prevalence_summary(self) -> list[dict[str, Any]]:
        rows = self.conn.execute(
            """
            SELECT
                trap_category,
                signal_code,
                insurer_name,
                service_date,
                medical_code,
                carc_code,
                hit_count,
                redos_hit_count,
                carc_hit_count,
                last_detail
            FROM dark_pattern_prevalence
            ORDER BY hit_count DESC, insurer_name ASC, service_date ASC, medical_code ASC
            """
        ).fetchall()
        return [dict(r) for r in rows]

    def total_redos_and_carc_prevalence(self) -> dict[str, int]:
        row = self.conn.execute(
            """
            SELECT
                COALESCE(SUM(hit_count), 0) AS total_hits,
                COALESCE(SUM(redos_hit_count), 0) AS total_redos_hits,
                COALESCE(SUM(carc_hit_count), 0) AS total_carc_hits
            FROM dark_pattern_prevalence
            """
        ).fetchone()
        return {
            "total_hits": int(row["total_hits"]),
            "total_redos_hits": int(row["total_redos_hits"]),
            "total_carc_hits": int(row["total_carc_hits"]),
        }
