#!/usr/bin/env python3
"""Inspect pa-rating-dashboard/index.html and bind live-seed renderers (atomic, idempotent)."""

import contextlib
import os
import re
import stat
import sys
import tempfile
from pathlib import Path

candidates = [
    Path.home() / "mini-apps" / "pa-rating-dashboard" / "index.html",
    Path("apps/pa-rating-dashboard/index.html"),
]
targets = [p for p in candidates if p.is_file()]
if not targets:
    print("Error: pa-rating-dashboard/index.html not found in expected paths.", file=sys.stderr)
    raise SystemExit(1)

BIND_START = "// --- PA_LIVE_SEED_RENDERER_BINDING_START ---"
BIND_END = "// --- PA_LIVE_SEED_RENDERER_BINDING_END ---"

BINDING_CODE = f"""{BIND_START}
(function () {{
  "use strict";

  function parseDecimal(val) {{
    if (val === null || val === undefined || val === "") return null;
    const n = Number(String(val).replace(/[$,%]/g, "").trim());
    return Number.isFinite(n) ? n : null;
  }}

  function resolveScopedRecords(indexed, ratingAreaId, countyFips) {{
    if (!indexed || !Array.isArray(indexed.county_hios_records)) return [];
    const byFips = indexed.byFips || Object.create(null);
    if (countyFips) {{
      return Array.isArray(byFips[String(countyFips)]) ? byFips[String(countyFips)] : [];
    }}
    const out = [];
    for (const rec of indexed.county_hios_records) {{
      if (!rec) continue;
      if (!ratingAreaId || ratingAreaId === "ALL" || rec.rating_area_id === ratingAreaId) {{
        out.push(rec);
      }}
    }}
    return out;
  }}

  function updateKpiTiles(indexed, ratingAreaId, countyFips) {{
    const scoped = resolveScopedRecords(indexed, ratingAreaId, countyFips);
    const activeIssuers = new Set(scoped.map((r) => String(r.hios_issuer_id || "").toUpperCase()).filter(Boolean));
    const silvers = scoped.map((r) => parseDecimal(r.silver_benchmark)).filter((v) => v !== null);
    const changes = scoped.map((r) => parseDecimal(r.rate_change_pct)).filter((v) => v !== null);
    const enrollments = scoped
      .map((r) => parseDecimal(r.enrollment))
      .filter((v) => v !== null)
      .reduce((acc, v) => acc + v, 0);

    const avgSilver = silvers.length
      ? (silvers.reduce((a, b) => a + b, 0) / silvers.length).toFixed(2)
      : null;
    const avgDelta = changes.length
      ? (changes.reduce((a, b) => a + b, 0) / changes.length).toFixed(2)
      : null;

    const kpiNodes = document.querySelectorAll("[data-kpi], .kpi-card, .kpi-tile");
    kpiNodes.forEach((node) => {{
      const kind = String(node.getAttribute("data-kpi") || node.textContent || "").toLowerCase();
      const valEl = node.querySelector("[data-kpi-value], .kpi-value, .metric-value, strong") || node;
      const badgeEl = node.querySelector("[data-source-badge], .data-badge, .source-tag");
      if (badgeEl) badgeEl.textContent = "LIVE";

      if (kind.includes("carrier") || kind.includes("issuer")) {{
        valEl.textContent = String(activeIssuers.size);
      }} else if (kind.includes("silver") || kind.includes("benchmark")) {{
        if (avgSilver !== null) valEl.textContent = "$" + avgSilver;
      }} else if (kind.includes("delta") || kind.includes("rate")) {{
        if (avgDelta !== null) valEl.textContent = (Number(avgDelta) > 0 ? "+" : "") + avgDelta + "%";
      }} else if (kind.includes("enroll")) {{
        valEl.textContent = enrollments.toLocaleString();
      }}
    }});
  }}

  function updateCarrierMatrix(indexed, ratingAreaId, countyFips) {{
    const scoped = resolveScopedRecords(indexed, ratingAreaId, countyFips);
    if (!scoped.length) return;
    const byHios = Object.create(null);
    for (const rec of scoped) {{
      const hios = String(rec.hios_issuer_id || "").toUpperCase();
      if (!hios) continue;
      byHios[hios] = rec;
    }}

    // Update sample benchmark/enrollment cells without overwriting documented PY2027 requested->approved deltas
    const rows = document.querySelectorAll("table tr[data-hios], tbody tr");
    rows.forEach((row) => {{
      if (row.getAttribute("data-documented") === "true" || row.classList.contains("documented-row")) {{
        return;
      }}
      const hiosAttr = String(row.getAttribute("data-hios") || "").toUpperCase();
      const matched = hiosAttr ? byHios[hiosAttr] : null;
      if (!matched) return;

      const benchCell = row.querySelector("[data-col='benchmark'], td.col-benchmark");
      if (benchCell && matched.silver_benchmark !== null && matched.silver_benchmark !== undefined) {{
        const num = parseDecimal(matched.silver_benchmark);
        if (num !== null) benchCell.textContent = "$" + num.toFixed(2);
      }}

      const enrCell = row.querySelector("[data-col='enrollment'], td.col-enrollment");
      if (enrCell && matched.enrollment !== null && matched.enrollment !== undefined) {{
        const num = parseDecimal(matched.enrollment);
        if (num !== null) enrCell.textContent = num.toLocaleString();
      }}
    }});
  }}

  function updateEnrollmentBars(indexed, ratingAreaId) {{
    const byFips = indexed.byFips || Object.create(null);
    const barItems = document.querySelectorAll("[data-county-fips], .enrollment-bar[data-fips]");
    if (!barItems.length) return;

    const totals = [];
    barItems.forEach((el) => {{
      const fips = String(el.getAttribute("data-county-fips") || el.getAttribute("data-fips") || "");
      const recs = Array.isArray(byFips[fips]) ? byFips[fips] : [];
      if (!recs.length) return;
      if (ratingAreaId && ratingAreaId !== "ALL" && recs[0].rating_area_id !== ratingAreaId) return;
      const sum = recs
        .map((r) => parseDecimal(r.enrollment))
        .filter((v) => v !== null)
        .reduce((a, b) => a + b, 0);
      totals.push({{ el, sum }});
    }});

    const maxVal = totals.reduce((m, item) => Math.max(m, item.sum), 0);
    totals.forEach(({{ el, sum }}) => {{
      const pct = maxVal > 0 ? Math.max(2, Math.round((sum / maxVal) * 100)) : 0;
      const fill = el.querySelector("[data-bar-fill], .bar-fill, .progress-fill");
      if (fill) fill.style.width = pct + "%";
      const label = el.querySelector("[data-bar-value], .bar-value, .enrollment-count");
      if (label) label.textContent = sum.toLocaleString();
    }});
  }}

  function readActiveScope() {{
    const areaEl = document.querySelector("[data-active-area], #ratingAreaSelect, select[name='rating_area']");
    const fipsEl = document.querySelector("[data-active-fips], #countySelect, select[name='county_fips']");
    const ratingAreaId = areaEl ? String(areaEl.value || areaEl.getAttribute("data-active-area") || "ALL") : "ALL";
    const countyFips = fipsEl ? String(fipsEl.value || fipsEl.getAttribute("data-active-fips") || "") : "";
    return {{ ratingAreaId, countyFips }};
  }}

  window.applyLiveRatingSeed = function applyLiveRatingSeed(indexed) {{
    if (!indexed || typeof indexed !== "object") return;
    const {{ ratingAreaId, countyFips }} = readActiveScope();
    updateKpiTiles(indexed, ratingAreaId, countyFips);
    updateCarrierMatrix(indexed, ratingAreaId, countyFips);
    updateEnrollmentBars(indexed, ratingAreaId);
  }};

  window.addEventListener("pa-live-seed-loaded", function (ev) {{
    if (ev && ev.detail) {{
      window.applyLiveRatingSeed(ev.detail);
    }}
  }});
}})();
{BIND_END}"""

for target in targets:
    if target.is_symlink():
        raise ValueError(f"Refusing symlink target: {target}")

    raw = target.read_text(encoding="utf-8")
    kpi_hits = len(re.findall(r"data-kpi|kpi-card|kpi-tile", raw))
    matrix_hits = len(re.findall(r"data-hios|documented-row|col-benchmark|col-enrollment", raw))
    bar_hits = len(re.findall(r"data-county-fips|enrollment-bar|bar-fill", raw))
    lookup_guard = "lookup" in raw.lower() or "ambiguous" in raw.lower() or "42" in raw

    cleaned = re.sub(
        rf"\n?{re.escape(BIND_START)}.*?{re.escape(BIND_END)}\n?",
        "\n",
        raw,
        flags=re.DOTALL,
    )

    if "</script>" not in cleaned:
        raise ValueError(f"Expected <script> block in {target}")

    # Insert binding right before the last </script> so it shares scope cleanly
    idx = cleaned.rfind("</script>")
    updated = cleaned[:idx] + f"\n{BINDING_CODE}\n" + cleaned[idx:]

    fd, tmp_name = tempfile.mkstemp(prefix=".dash_", suffix=".tmp", dir=str(target.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(updated)
            fh.flush()
            os.fsync(fh.fileno())
        os.chmod(tmp_name, stat.S_IRUSR | stat.S_IWUSR)
        os.replace(tmp_name, target)
    except Exception:
        with contextlib.suppress(OSError):
            os.unlink(tmp_name)
        raise

    print(
        f"Bound renderer hooks in {target} "
        f"(kpi_refs={kpi_hits}, matrix_refs={matrix_hits}, bar_refs={bar_hits}, lookup_present={lookup_guard})"
    )
