from __future__ import annotations

import json
import os
import tempfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from dark_pattern_guard import DarkPatternLedger

PUBLIC_AUDIT_BANNER_HEADLINE = (
    "PUBLIC AUDIT ALERT: DATA POISONING, DARK PATTERNS & REDOS DETECTION ACTIVE"
)

PUBLIC_AUDIT_BANNER_BODY = (
    "THIS PUBLIC AUDIT INTERFACE MONITORS BILLING AND CLAIMS DATA FOR STATISTICAL "
    "BASELINE POISONING, RATIONALE MASKING, REPLAY INGESTION, PATH TRAVERSAL, "
    "REGEX BACKTRACKING (REDOS), AND TEMPORAL VERSION MISMATCHES. EVERY DETECTED "
    "PATTERN OR NON-ANOMALY TRAP IS LOGGED LOUDLY AND RECORDED IN "
    "DARK_PATTERN_PREVALENCE BY INSURER, DATE, MEDICAL CODE, AND REDOS/CARC COUNTS."
)


def _cell_key(insurer_name: str, service_date: str, medical_code: str) -> str:
    return f"{insurer_name}|{str(service_date)[:7]}|{medical_code}"


def apply_public_suppression(
    items: list[dict[str, Any]], eligible_counts: dict[str, int] | None
) -> tuple[list[dict[str, Any]], int]:
    """Filter rows for public release: suppress n<11 cells + complementary cells.

    Complementary suppression: within an (insurer, month) group, if exactly
    one cell is suppressed and at least two are visible, also suppress the
    smallest visible cell so the hidden value cannot be recovered by
    subtraction from a published group total.
    Returns (visible_items_with_rates, suppressed_cell_count).
    """
    eligible = eligible_counts or {}

    def n_for(item: dict[str, Any]) -> int:
        return int(
            eligible.get(
                _cell_key(item["insurer_name"], item["service_date"], item["medical_code"]), 0
            )
            or 0
        )

    suppressed_keys: set[str] = {
        _cell_key(i["insurer_name"], i["service_date"], i["medical_code"])
        for i in items
        if n_for(i) < 11
    }
    # Complementary pass per (insurer, month) group.
    groups: dict[str, list[dict[str, Any]]] = {}
    for item in items:
        gk = f"{item['insurer_name']}|{str(item['service_date'])[:7]}"
        groups.setdefault(gk, []).append(item)
    for group_items in groups.values():
        group_suppressed_cells = {
            _cell_key(i["insurer_name"], i["service_date"], i["medical_code"])
            for i in group_items
            if _cell_key(i["insurer_name"], i["service_date"], i["medical_code"]) in suppressed_keys
        }
        group_visible = [
            i
            for i in group_items
            if _cell_key(i["insurer_name"], i["service_date"], i["medical_code"])
            not in suppressed_keys
        ]
        group_visible_cells = {
            _cell_key(i["insurer_name"], i["service_date"], i["medical_code"])
            for i in group_visible
        }
        if len(group_suppressed_cells) == 1 and len(group_visible_cells) >= 2:
            smallest = min(group_visible, key=n_for)
            suppressed_keys.add(
                _cell_key(
                    smallest["insurer_name"], smallest["service_date"], smallest["medical_code"]
                )
            )

    visible: list[dict[str, Any]] = []
    for item in items:
        key = _cell_key(item["insurer_name"], item["service_date"], item["medical_code"])
        if key in suppressed_keys:
            continue
        n = n_for(item)
        visible.append(
            {
                **item,
                "eligible_claims": n,
                "prevalence_rate": round(item["hit_count"] / n, 4) if n >= 11 else None,
            }
        )
    suppressed_cells = len(
        {_cell_key(i["insurer_name"], i["service_date"], i["medical_code"]) for i in items}
        & suppressed_keys
    )
    return visible, suppressed_cells


def build_prevalence_ui_payload(
    ledger: DarkPatternLedger, eligible_counts: dict[str, int] | None = None
) -> dict[str, Any]:
    rows = ledger.conn.execute(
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
            first_seen_utc,
            last_seen_utc,
            last_detail
        FROM dark_pattern_prevalence
        ORDER BY
            redos_hit_count DESC,
            carc_hit_count DESC,
            hit_count DESC,
            insurer_name ASC,
            service_date DESC,
            medical_code ASC
        """
    ).fetchall()

    all_items = [dict(r) for r in rows]
    items, suppressed_cells = apply_public_suppression(all_items, eligible_counts)
    # Public totals are recomputed from visible rows only, so suppressed
    # cells cannot be recovered by subtracting a published grand total.
    totals = {
        "total_hits": sum(i["hit_count"] for i in items),
        "total_redos_hits": sum(i["redos_hit_count"] for i in items),
        "total_carc_hits": sum(i["carc_hit_count"] for i in items),
    }
    distinct_insurers = sorted({item["insurer_name"] for item in items if item.get("insurer_name")})
    distinct_codes = sorted({item["medical_code"] for item in items if item.get("medical_code")})
    distinct_categories = sorted(
        {item["trap_category"] for item in items if item.get("trap_category")}
    )

    return {
        "generated_at_utc": datetime.now(UTC).isoformat(),
        "banner": {
            "headline": PUBLIC_AUDIT_BANNER_HEADLINE,
            "body": PUBLIC_AUDIT_BANNER_BODY,
            "active": True,
        },
        "summary": {
            "total_hits": totals["total_hits"],
            "total_redos_hits": totals["total_redos_hits"],
            "total_carc_hits": totals["total_carc_hits"],
            "distinct_insurers_count": len(distinct_insurers),
            "distinct_medical_codes_count": len(distinct_codes),
            "distinct_rows_count": len(items),
            "suppressed_cells": suppressed_cells,
        },
        "filters": {
            "insurers": distinct_insurers,
            "medical_codes": distinct_codes,
            "trap_categories": distinct_categories,
        },
        "rows": items,
    }


def write_prevalence_ui_json(
    ledger: DarkPatternLedger,
    out_path: str | Path,
    eligible_counts: dict[str, int] | None = None,
) -> Path:
    target = Path(out_path)
    target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    payload = build_prevalence_ui_payload(ledger, eligible_counts=eligible_counts)
    fd, tmp_name = tempfile.mkstemp(
        prefix=".prevalence_ui_", suffix=".json", dir=str(target.parent)
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, indent=2, sort_keys=True)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(tmp_name, 0o600)
        os.replace(tmp_name, target)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise
    return target
