#!/usr/bin/env python3
"""Build real-world claim/ledger/provenance/public-pond records from PID PY2027 filings.

Source (real, public): PA Insurance Department ACA Health Rate Filings (PY2027 Individual Market).
No synthetic demo rows. Deterministic, stdlib-only.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILINGS = ROOT / "data-pond/real-world/pa_py2027_rate_filings.json"

SOURCE = {
    "source_name": "PA Insurance Department ACA Health Rate Filings (PY2027 Individual Market)",
    "source_url": "https://www.pa.gov/agencies/insurance/companies/insurance-filing/health-rate-filings/aca-health-rate-filings/2027-aca-health-rate-filings",
    "source_id": "PS-033",
    "verified_date": "2026-12-25",
}


def hid(prefix: str, text: str) -> str:
    return f"{prefix}:{hashlib.sha256(text.encode()).hexdigest()[:24]}"


def as_float(value: object) -> float | None:
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        s = value.strip().replace("%", "")
        if s in {"", "NA", "N/A", "Withdrawn", "Disapproved"}:
            return None
        try:
            return float(s)
        except ValueError:
            return None
    return None


def write_jsonl(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as fh:
        for row in rows:
            fh.write(json.dumps(row, sort_keys=True, separators=(",", ":")) + "\n")


def write_json(path: Path, obj: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    filings = json.loads(FILINGS.read_text(encoding="utf-8"))["filings"]
    raw: list[dict] = []
    ledger: list[dict] = []
    prov: list[dict] = []
    quarantine: list[dict] = []
    variance_values: list[float] = []
    by_market: dict[str, list[float]] = {}

    for f in filings:
        requested = as_float(f.get("requested_pct"))
        approved = as_float(f.get("approved_pct"))
        market = f["market"]
        rec_id = f["tracking_no"]
        is_approved = requested is not None and approved is not None
        delta = round(approved - requested, 2) if is_approved else None
        variance_pct = (
            round(abs(approved - requested) / max(abs(requested), 0.01) * 100, 2)
            if is_approved
            else None
        )
        if is_approved:
            tier = (
                "pass"
                if abs(delta) <= 5
                else ("potential_audit" if abs(delta) <= 15 else "critical_overcharge")
            )
            status = "approved"
        else:
            tier = "quarantined"
            status = "withdrawn_or_not_approved"

        raw.append(
            {
                "approved_rate_change_pct": approved,
                "delta_pp": delta,
                "filing_tracking_no": rec_id,
                "insurer": f["company"],
                "market": market,
                "market_share_2026_pct": as_float(f.get("market_share_2026_pct")),
                "on_exchange_pennie": f.get("on_pennie"),
                "record_type": "rate_filing_audit",
                "requested_rate_change_pct": requested,
                "source": SOURCE,
                "status": status,
            }
        )

        if is_approved:
            ledger_rec = {
                "approved_rate_change_pct": approved,
                "delta_pp": f"{delta:.2f}",
                "filing_tracking_no": rec_id,
                "insurer": f["company"],
                "legal_adjudication_status": "pid_rate_decision_final_published",
                "market": market,
                "notes": f"Real PID PY2027 filing; requested {requested}% approved {approved}% (delta {delta:+.2f} pp).",
                "record_hash_id": hid("sha256", rec_id),
                "requested_rate_change_pct": requested,
                "source_id": "PS-033",
                "statute_domain": "PA_RATE_REVIEW",
                "statute_ref": "40 P.S. § 3801.501; 45 CFR Part 154",
                "subject_pseudonym": hid("sha256", f["company"] + "|" + market),
                "variance_pct": f"{variance_pct:.2f}",
                "variance_tier": tier,
            }
            ledger.append(ledger_rec)
            prov.append(
                {
                    "hash_sha256": hashlib.sha256(
                        json.dumps(ledger_rec, sort_keys=True, separators=(",", ":")).encode()
                    ).hexdigest(),
                    "notes": f"Real PID PY2027 filing {rec_id} ({f['company']}, {market}) curated from PA Insurance Dept published rate filing table.",
                    "operation": "curate",
                    "record_id": f"curated_ledger:{len(ledger) - 1}",
                    "source": f"data-pond/real-world/pa_py2027_rate_filings.json#tracking_no={rec_id}",
                    "timestamp_utc": "2026-12-25T00:00:00+00:00",
                    "variance_tier": tier,
                }
            )
            variance_values.append(variance_pct)
            by_market.setdefault(market, []).append(variance_pct)
        else:
            q = {
                "filing_tracking_no": rec_id,
                "insurer": f["company"],
                "market": market,
                "notes": "Real PID PY2027 filing withdrawn/disapproved or missing numeric approved rate; excluded from variance aggregates pending final published rate decision.",
                "quarantine_reason": "NO_FINAL_APPROVED_RATE",
                "record_hash_id": hid("sha256", rec_id),
                "requested_rate_change_pct": requested,
                "source_id": "PS-033",
                "statute_domain": "PA_RATE_REVIEW",
                "statute_ref": "40 P.S. § 3801.501; 45 CFR Part 154",
                "status": status,
                "subject_pseudonym": hid("sha256", f["company"] + "|" + market),
                "variance_tier": "quarantined",
            }
            quarantine.append(q)
            prov.append(
                {
                    "hash_sha256": hashlib.sha256(
                        json.dumps(q, sort_keys=True, separators=(",", ":")).encode()
                    ).hexdigest(),
                    "notes": f"Real PID PY2027 filing {rec_id} ({f['company']}, {market}) quarantined: no final approved numeric rate.",
                    "operation": "quarantine",
                    "record_id": f"quarantine:{len(quarantine) - 1}",
                    "source": f"data-pond/real-world/pa_py2027_rate_filings.json#tracking_no={rec_id}",
                    "timestamp_utc": "2026-12-25T00:00:00+00:00",
                    "variance_tier": "quarantined",
                }
            )

    variance_values_sorted = sorted(variance_values)
    n = len(variance_values_sorted)
    avg = round(sum(variance_values_sorted) / n, 2) if n else 0.0
    median = (
        round(
            (
                variance_values_sorted[n // 2]
                if n % 2 == 1
                else (variance_values_sorted[n // 2 - 1] + variance_values_sorted[n // 2]) / 2
            ),
            2,
        )
        if n
        else 0.0
    )
    tiers = {"pass": 0, "potential_audit": 0, "critical_overcharge": 0}
    for rec in ledger:
        tiers[rec["variance_tier"]] += 1

    statutory_counts = {
        "PA_RATE_REVIEW_40_PS_3801_501": len(ledger),
        "approved_filings": len(ledger),
        "by_market": {m: len([r for r in ledger if r["market"] == m]) for m in sorted(by_market)},
        "quarantined_filings": len(quarantine),
        "source": SOURCE,
        "total_filings": len(filings),
    }
    variance_summary = {
        "average_variance_pct": f"{avg:.2f}",
        "by_market": {
            m: {"avg_abs_delta_from_request_pct": f"{(sum(v) / len(v)):.2f}", "count": len(v)}
            for m, v in sorted(by_market.items())
        },
        "max_variance_pct": f"{max(variance_values_sorted):.2f}" if n else "0.00",
        "median_variance_pct": f"{median:.2f}",
        "min_variance_pct": f"{min(variance_values_sorted):.2f}" if n else "0.00",
        "source": SOURCE,
        "variance_tiers": tiers,
    }

    write_jsonl(ROOT / "raw-claims/claims.jsonl", raw)
    write_jsonl(ROOT / "data-curated-ledger/ledger.jsonl", ledger)
    write_jsonl(ROOT / "data-curated-ledger/_quarantine/claims.jsonl", quarantine)
    write_jsonl(ROOT / "manifests/provenance.jsonl", prov)
    write_json(ROOT / "public-pond/statutory_counts.json", statutory_counts)
    write_json(ROOT / "public-pond/variance_summary.json", variance_summary)

    print(
        f"raw={len(raw)} ledger={len(ledger)} quarantine={len(quarantine)} provenance={len(prov)}"
    )
    print(f"tiers={tiers} avg={avg} median={median}")


if __name__ == "__main__":
    main()
