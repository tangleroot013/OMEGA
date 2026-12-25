#!/usr/bin/env python3
"""Inspect pa-rating-dashboard/index.html and bind window.applyLiveRatingSeed(indexed)."""

from __future__ import annotations

import contextlib
import os
import re
import stat
import sys
import tempfile
from pathlib import Path

BIND_START = "// --- PA_LIVE_SEED_RENDERER_BINDING_START ---"
BIND_END = "// --- PA_LIVE_SEED_RENDERER_BINDING_END ---"

BINDING_CODE = f"""{BIND_START}
(function () {{
  "use strict";

  function parseNum(val) {{
    if (val === null || val === undefined || val === "") return null;
    const cleaned = String(val).replace(/[$,%\\s]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }}

  function scopeRecords(indexed, ratingAreaId, countyFips) {{
    if (!indexed || typeof indexed !== "object") return [];
    const byFips = indexed.byFips || Object.create(null);
    const allRecords = Array.isArray(indexed.county_hios_records)
      ? indexed.county_hios_records
      : Object.values(byFips).flat().filter(Boolean);
    if (countyFips) {{
      return Array.isArray(byFips[String(countyFips)]) ? byFips[String(countyFips)] : [];
    }}
    const out = [];
    for (const rec of allRecords) {{
      if (!rec) continue;
      if (!ratingAreaId || ratingAreaId === "ALL" || rec.rating_area_id === ratingAreaId) {{
        out.push(rec);
      }}
    }}
    return out;
  }}

  function renderKpis(indexed, ratingAreaId, countyFips) {{
    const scoped = scopeRecords(indexed, ratingAreaId, countyFips);
    const issuers = new Set(
      scoped.map((r) => String(r.hios_issuer_id || "").toUpperCase()).filter(Boolean)
    );
    const silverVals = scoped.map((r) => parseNum(r.silver_benchmark)).filter((v) => v !== null);
    const deltaVals = scoped.map((r) => parseNum(r.rate_change_pct)).filter((v) => v !== null);
    const totalEnrollment = scoped
      .map((r) => parseNum(r.enrollment))
      .filter((v) => v !== null)
      .reduce((acc, v) => acc + v, 0);

    const avgSilver = silverVals.length
      ? (silverVals.reduce((a, b) => a + b, 0) / silverVals.length).toFixed(2)
      : null;
    const avgDelta = deltaVals.length
      ? (deltaVals.reduce((a, b) => a + b, 0) / deltaVals.length).toFixed(2)
      : null;

    document.querySelectorAll("[data-kpi], .kpi-card, .kpi-tile").forEach((card) => {{
      const kind = String(card.getAttribute("data-kpi") || card.textContent || "").toLowerCase();
      const target = card.querySelector("[data-kpi-value], .kpi-value, .metric-value, .stat-big, strong") || card;
      const badge = card.querySelector("[data-source-badge], .data-badge, .source-tag");
      if (badge) badge.textContent = "LIVE";

      if (kind.includes("carrier") || kind.includes("issuer")) {{
        target.textContent = String(issuers.size);
      }} else if (kind.includes("silver") || kind.includes("benchmark")) {{
        if (avgSilver !== null) target.textContent = "$" + avgSilver;
      }} else if (kind.includes("delta") || kind.includes("rate")) {{
        if (avgDelta !== null) target.textContent = (Number(avgDelta) > 0 ? "+" : "") + avgDelta + "%";
      }} else if (kind.includes("enroll")) {{
        target.textContent = totalEnrollment.toLocaleString();
      }}
    }});
  }}

  function renderCarrierMatrix(indexed, ratingAreaId, countyFips) {{
    const scoped = scopeRecords(indexed, ratingAreaId, countyFips);
    if (!scoped.length) return;
    const byHios = Object.create(null);
    for (const rec of scoped) {{
      const hios = String(rec.hios_issuer_id || "").toUpperCase();
      if (hios) byHios[hios] = rec;
    }}

    document.querySelectorAll("tr[data-hios], tr").forEach((row) => {{
      // Preserve documented PY2027 rate-filing rows and requested->approved deltas intact
      if (row.getAttribute("data-documented") === "true" || row.classList.contains("documented-row")) {{
        return;
      }}
      const hios = String(row.getAttribute("data-hios") || "").toUpperCase();
      const rec = hios ? byHios[hios] : null;
      if (!rec) return;

      const benchCell = row.querySelector("[data-col='benchmark'], td.col-benchmark");
      const silverNum = parseNum(rec.silver_benchmark);
      if (benchCell && silverNum !== null) {{
        benchCell.textContent = "$" + silverNum.toFixed(2);
      }}

      const enrCell = row.querySelector("[data-col='enrollment'], td.col-enrollment");
      const enrNum = parseNum(rec.enrollment);
      if (enrCell && enrNum !== null) {{
        enrCell.textContent = enrNum.toLocaleString();
      }}
    }});
  }}

  function renderEnrollmentBars(indexed, ratingAreaId) {{
    const byFips = indexed.byFips || Object.create(null);
    const bars = document.querySelectorAll("[data-county-fips], .enrollment-bar[data-fips]");
    if (!bars.length) return;

    const entries = [];
    bars.forEach((el) => {{
      const fips = String(el.getAttribute("data-county-fips") || el.getAttribute("data-fips") || "");
      const recs = Array.isArray(byFips[fips]) ? byFips[fips] : [];
      if (!recs.length) return;
      if (ratingAreaId && ratingAreaId !== "ALL" && recs[0].rating_area_id !== ratingAreaId) return;
      const sum = recs
        .map((r) => parseNum(r.enrollment))
        .filter((v) => v !== null)
        .reduce((a, b) => a + b, 0);
      entries.push({{ el, sum }});
    }});

    const peak = entries.reduce((acc, item) => Math.max(acc, item.sum), 0);
    entries.forEach(({{ el, sum }}) => {{
      const widthPct = peak > 0 ? Math.max(2, Math.round((sum / peak) * 100)) : 0;
      const fill = el.querySelector("[data-bar-fill], .bar-fill, .progress-fill");
      if (fill) fill.style.width = widthPct + "%";
      const label = el.querySelector("[data-bar-value], .bar-value, .enrollment-count");
      if (label) label.textContent = sum.toLocaleString();
    }});
  }}

  function currentScope() {{
    const areaCtrl = document.querySelector("[data-active-area], #areaSel, #ratingAreaSelect, select[name='rating_area']");
    const fipsCtrl = document.querySelector("[data-active-fips], #countySel, #countySelect, select[name='county_fips']");
    const ratingAreaId = areaCtrl
      ? String(areaCtrl.value || areaCtrl.getAttribute("data-active-area") || "ALL")
      : "ALL";
    const countyFips = fipsCtrl
      ? String(fipsCtrl.value || fipsCtrl.getAttribute("data-active-fips") || "")
      : "";
    return {{ ratingAreaId, countyFips }};
  }}

  window.applyLiveRatingSeed = function applyLiveRatingSeed(indexed) {{
    if (!indexed || typeof indexed !== "object") return;
    const {{ ratingAreaId, countyFips }} = currentScope();
    renderKpis(indexed, ratingAreaId, countyFips);
    renderCarrierMatrix(indexed, ratingAreaId, countyFips);
    renderEnrollmentBars(indexed, ratingAreaId);
  }};

  window.addEventListener("pa-live-seed-loaded", function (ev) {{
    if (ev && ev.detail) {{
      window.applyLiveRatingSeed(ev.detail);
    }}
  }});
}})();
{BIND_END}"""


def atomic_write(target: Path, content: str) -> None:
    if target.is_symlink():
        raise ValueError(f"Refusing symlink target: {target}")
    fd, tmp_name = tempfile.mkstemp(prefix=".dash_bind_", suffix=".tmp", dir=str(target.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(content)
            fh.flush()
            os.fsync(fh.fileno())
        os.chmod(tmp_name, stat.S_IRUSR | stat.S_IWUSR)
        os.replace(tmp_name, target)
    except Exception:
        with contextlib.suppress(OSError):
            os.unlink(tmp_name)
        raise


def main() -> int:
    candidates = [
        Path.home() / "mini-apps" / "pa-rating-dashboard" / "index.html",
        Path("apps/pa-rating-dashboard/index.html"),
    ]
    targets = [p for p in candidates if p.is_file()]
    if not targets:
        print("Error: pa-rating-dashboard/index.html not found.", file=sys.stderr)
        return 1

    for target in targets:
        raw = target.read_text(encoding="utf-8")
        kpi_count = len(re.findall(r"data-kpi|kpi-card|kpi-tile", raw))
        matrix_count = len(
            re.findall(r"data-hios|documented-row|col-benchmark|col-enrollment", raw)
        )
        bar_count = len(re.findall(r"data-county-fips|enrollment-bar|bar-fill", raw))

        cleaned = re.sub(
            rf"\n?{re.escape(BIND_START)}.*?{re.escape(BIND_END)}\n?",
            "\n",
            raw,
            flags=re.DOTALL,
        )
        if "</script>" not in cleaned:
            print(f"Error: missing </script> in {target}", file=sys.stderr)
            return 1

        idx = cleaned.rfind("</script>")
        updated = cleaned[:idx] + f"\n{BINDING_CODE}\n" + cleaned[idx:]
        atomic_write(target, updated)
        print(
            f"Updated {target} (kpi_matches={kpi_count}, "
            f"matrix_matches={matrix_count}, bar_matches={bar_count})"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
