#!/usr/bin/env python3
"""Idempotently wire ./data/live_rating_seed.json loading into pa-rating-dashboard/index.html."""

from __future__ import annotations

import contextlib
import os
import re
import stat
import sys
import tempfile
from pathlib import Path

MARKER_START = "<!-- PA_LIVE_SEED_LOADER_START -->"
MARKER_END = "<!-- PA_LIVE_SEED_LOADER_END -->"

LOADER_BLOCK = f"""{MARKER_START}
<script>
(function () {{
  "use strict";
  const LIVE_SEED_URL = "./data/live_rating_seed.json";

  function isValidLivePayload(payload) {{
    return Boolean(
      payload &&
      typeof payload === "object" &&
      payload.data_mode === "LIVE_INGESTED" &&
      Array.isArray(payload.county_hios_records) &&
      payload.county_hios_records.length > 0 &&
      payload.by_rating_area &&
      typeof payload.by_rating_area === "object"
    );
  }}

  function indexLiveRecords(payload) {{
    const byCountyHios = Object.create(null);
    const byFips = Object.create(null);
    for (const rec of payload.county_hios_records) {{
      if (!rec || !rec.county_fips || !rec.hios_issuer_id) continue;
      const fips = String(rec.county_fips);
      const hios = String(rec.hios_issuer_id).toUpperCase();
      byCountyHios[fips + ":" + hios] = rec;
      if (!byFips[fips]) byFips[fips] = [];
      byFips[fips].push(rec);
    }}
    return {{
      mode: "LIVE_INGESTED",
      generatedAtUtc: payload.generated_at_utc || null,
      byCountyHios,
      byFips,
      byRatingArea: payload.by_rating_area
    }};
  }}

  async function hydrateLiveRatingSeed() {{
    try {{
      const res = await fetch(LIVE_SEED_URL, {{ cache: "no-store" }});
      if (!res.ok) return null;
      const payload = await res.json();
      if (!isValidLivePayload(payload)) return null;

      const indexed = indexLiveRecords(payload);
      window.__PA_LIVE_RATING_SEED__ = indexed;

      // Overlay live benchmarks/enrollment without altering documented PY2027
      // rate-filing deltas or non-destructive ZIP/unmapped lookup routing.
      if (typeof window.applyLiveRatingSeed === "function") {{
        window.applyLiveRatingSeed(indexed);
      }}

      document.documentElement.dataset.paDataMode = "LIVE_INGESTED";
      window.dispatchEvent(
        new CustomEvent("pa-live-seed-loaded", {{ detail: indexed }})
      );
      return indexed;
    }} catch (_err) {{
      document.documentElement.dataset.paDataMode =
        document.documentElement.dataset.paDataMode || "SAMPLE";
      return null;
    }}
  }}

  if (document.readyState === "loading") {{
    document.addEventListener("DOMContentLoaded", hydrateLiveRatingSeed, {{ once: true }});
  }} else {{
    hydrateLiveRatingSeed();
  }}
}})();
</script>
{MARKER_END}"""


def atomic_write_text(target: Path, content: str) -> None:
    if target.is_symlink():
        raise ValueError(f"Refusing symlink target: {target}")
    parent = target.parent
    fd, tmp_name = tempfile.mkstemp(prefix=".index_", suffix=".tmp", dir=str(parent))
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


def patch_html(html_path: Path) -> bool:
    if not html_path.is_file():
        return False
    original = html_path.read_text(encoding="utf-8")

    cleaned = re.sub(
        rf"\n?{re.escape(MARKER_START)}.*?{re.escape(MARKER_END)}\n?",
        "\n",
        original,
        flags=re.DOTALL,
    )

    if "</body>" not in cleaned:
        raise ValueError(f"Missing </body> tag in {html_path}")

    updated = cleaned.replace("</body>", f"\n{LOADER_BLOCK}\n</body>", 1)
    if updated != original:
        atomic_write_text(html_path, updated)
    return True


def main() -> int:
    candidates = [
        Path.home() / "mini-apps" / "pa-rating-dashboard" / "index.html",
        Path("apps/pa-rating-dashboard/index.html"),
    ]
    patched_any = False
    for path in candidates:
        if patch_html(path):
            print(f"Wired live_rating_seed.json loader into {path}")
            patched_any = True

    if not patched_any:
        print("Error: Could not locate pa-rating-dashboard/index.html.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
