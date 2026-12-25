from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POND = ROOT / "data-pond"
CATALOG = POND / "primary_sources.json"
PDF_DIR = POND / "pdf"


def test_data_pond_catalog_integrity() -> None:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    sources = catalog["sources"]
    assert catalog["citation_format"] == "APA 7th edition"
    assert len(sources) >= 50
    ids = [s["id"] for s in sources]
    urls = [s["url"] for s in sources]
    assert len(ids) == len(set(ids))
    assert len(urls) == len(set(urls))
    for s in sources:
        assert s["approved_primary_source"] is True
        assert re.fullmatch(r"PS-\d{3}", s["id"])
        assert s["url"].startswith("https://")
        assert s["url"] in s["apa_7th"]
        assert s["apa_7th"].startswith(s["author"] + " (")
        assert set(s["laymans_terms"]) == {
            "what_it_is",
            "what_it_can_tell_you",
            "what_you_can_do_with_it",
            "best_for",
        }
        assert all(s["laymans_terms"].values())


def test_pdf_exports_exist_and_are_valid() -> None:
    expected = [
        "INDEX.pdf",
        "APA_Reference_List.pdf",
        "LAYMANS_GUIDE.pdf",
        "Primary_Source_Data_Pond_Complete.pdf",
    ]
    expected += sorted(
        f"Category_{cat}.pdf"
        for cat in json.loads(CATALOG.read_text(encoding="utf-8"))["category_descriptions"]
    )
    for name in expected:
        path = PDF_DIR / name
        assert path.is_file(), f"Missing PDF export: {name}"
        raw = path.read_bytes()
        assert raw.startswith(b"%PDF-1.4")
        assert b"%%EOF" in raw
        m = re.search(rb"startxref\n(\d+)\n%%EOF", raw)
        assert m is not None
        xref = int(m.group(1))
        assert raw[xref : xref + 4] == b"xref"
        assert b"/S /URI" in raw, f"PDF missing clickable source links: {name}"
