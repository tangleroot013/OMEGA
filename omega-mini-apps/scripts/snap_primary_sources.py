#!/usr/bin/env python3
"""Snap every primary source as JSON + Markdown + individual PDF export.

Stdlib-only. Outputs:
  data-pond/snaps/<ID>.json
  data-pond/snaps/<ID>.md
  data-pond/pdf/sources/<ID>.pdf
  data-pond/snaps/INDEX.json
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POND = ROOT / "data-pond"
SNAPS = POND / "snaps"
PDF_SOURCES = POND / "pdf" / "sources"


def load_exporter():
    spec = importlib.util.spec_from_file_location(
        "export_data_pond_pdfs", ROOT / "scripts" / "export_data_pond_pdfs.py"
    )
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def main() -> None:
    exp = load_exporter()
    data = json.loads((POND / "primary_sources.json").read_text(encoding="utf-8"))
    sources = data["sources"] if isinstance(data, dict) and "sources" in data else data
    SNAPS.mkdir(parents=True, exist_ok=True)
    PDF_SOURCES.mkdir(parents=True, exist_ok=True)

    index = []
    for s in sources:
        sid = s["id"]
        apa = s.get("apa_7th") or s.get("apa") or ""
        layman = s.get("laymans_terms") or {}
        if isinstance(layman, str):
            layman = {"summary": layman}
        layman_lines = []
        for k, v in layman.items():
            label = k.replace("_", " ").strip().capitalize()
            layman_lines.append(f"- **{label}:** {v}")
        " ".join(str(v) for v in layman.values()) if layman else ""

        snap = {
            "snap_type": "primary_source_json",
            "snap_verified_date": "2026-12-25",
            "id": sid,
            "category": s.get("category"),
            "title": s.get("title"),
            "author": s.get("author"),
            "year": s.get("year"),
            "site": s.get("site"),
            "url": s.get("url"),
            "apa_7th": apa,
            "laymans_terms": layman,
            "source_record": s,
        }
        (SNAPS / f"{sid}.json").write_text(
            json.dumps(snap, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )

        md = [
            f"# {sid} — Primary Source Snap",
            "",
            f"- **Title:** {s.get('title', '')}",
            f"- **Author/Publisher:** {s.get('author', '')}",
            f"- **Year/Date:** {s.get('year', '')}",
            f"- **Category:** {s.get('category', '')}",
            f"- **Site:** {s.get('site', '')}",
            f"- **URL:** {s.get('url', '')}",
            "- **Snap verified:** 2026-12-25",
            "",
            "## APA 7th Reference",
            "",
            apa,
            "",
            "## Plain-language summary",
            "",
            *layman_lines,
            "",
            "## Why this source is in Keystone Health",
            "",
            "This is a primary source captured in the Keystone Health data pond so the project can cite original authority "
            "(statute, regulation, agency filing, or official program guidance) when explaining PA health coverage, rates, appeals, and program rules.",
            "",
        ]
        (SNAPS / f"{sid}.md").write_text("\n".join(md), encoding="utf-8")

        doc = exp.PDFDoc(
            title=f"Keystone Health — {sid} Primary Source Snap",
            footer_label=f"{sid} | APA 7th | Primary Source Snap",
        )
        doc.add_title(f"{sid}: {s.get('title', '')}")
        doc.add_paragraph(
            "Keystone Health Primary Source Snap. Print-ready evidence record for a single primary source.",
            size=9.5,
        )
        doc.add_heading("Source Metadata", 1)
        for label, val in [
            ("Author/Publisher", s.get("author", "")),
            ("Year/Date", s.get("year", "")),
            ("Category", s.get("category", "")),
            ("Site", s.get("site", "")),
            ("Snap verified", "2026-12-25"),
        ]:
            doc.add_paragraph(f"{label}: {val}", size=9.5)
        url = s.get("url", "")
        doc.add_paragraph(f"URL: {url}", size=9.0)
        doc.add_heading("APA 7th Reference", 1)
        doc.add_paragraph(apa, size=9.5)
        doc.add_heading("Plain-language summary", 1)
        for k, v in layman.items():
            label = k.replace("_", " ").strip().capitalize()
            doc.add_paragraph(f"{label}: {v}", size=9.5)
        doc.add_heading("Why this source is in Keystone Health", 1)
        doc.add_paragraph(
            "This primary source was captured in the Keystone Health data pond so the project can cite original authority "
            "(statute, regulation, agency filing, or official program guidance) when explaining PA health coverage, rates, appeals, and program rules.",
            size=9.5,
        )
        doc.save(PDF_SOURCES / f"{sid}.pdf")

        index.append(
            {
                "id": sid,
                "title": s.get("title"),
                "url": url,
                "apa_7th": apa,
                "pdf": f"data-pond/pdf/sources/{sid}.pdf",
                "snap": f"data-pond/snaps/{sid}.json",
            }
        )

    (SNAPS / "INDEX.json").write_text(
        json.dumps({"count": len(index), "sources": index}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"snapped {len(index)} primary sources (json+md+pdf)")


if __name__ == "__main__":
    main()
