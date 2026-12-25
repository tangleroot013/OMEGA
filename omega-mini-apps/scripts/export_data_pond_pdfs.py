#!/usr/bin/env python3
"""Export the Keystone Health Primary Source Data Pond to print-ready PDFs.

Zero external dependencies (Python standard library only). Produces Letter-size,
page-numbered PDFs with clickable source URLs in data-pond/pdf/:
  - INDEX.pdf
  - APA_Reference_List.pdf
  - LAYMANS_GUIDE.pdf
  - Primary_Source_Data_Pond_Complete.pdf
  - Category_<category>.pdf (one per category)
"""

from __future__ import annotations

import json
import re
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POND = ROOT / "data-pond"
PDF_DIR = POND / "pdf"

PAGE_W, PAGE_H = 612.0, 792.0  # US Letter
MARGIN_L, MARGIN_R = 54.0, 54.0
MARGIN_T, MARGIN_B = 60.0, 54.0
CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R


def pdf_escape(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
        .encode("latin-1", errors="replace")
        .decode("latin-1")
    )


class PDFDoc:
    """Minimal deterministic PDF 1.4 writer with flowed text and clickable URI links."""

    def __init__(self, title: str, footer_label: str) -> None:
        self.title = title
        self.footer_label = footer_label
        self.pages: list[list[str]] = []
        self.annotations: list[list[str]] = []
        self.y = PAGE_H - MARGIN_T
        self._new_page()

    def _new_page(self) -> None:
        self.pages.append([])
        self.annotations.append([])
        self.y = PAGE_H - MARGIN_T
        self._header()

    def _header(self) -> None:
        self._raw_text(MARGIN_L, PAGE_H - 40, self.title, "F2", 9, (0.35, 0.35, 0.35))
        self._line(PAGE_H - 48)

    def _page_no(self) -> int:
        return len(self.pages)

    def _line(self, y: float) -> None:
        self.pages[-1].append(
            f"0.7 0.7 0.7 RG 0.6 w {MARGIN_L} {y:.2f} m {PAGE_W - MARGIN_R} {y:.2f} l S"
        )

    def _raw_text(
        self,
        x: float,
        y: float,
        text: str,
        font: str = "F1",
        size: float = 10,
        color: tuple[float, float, float] = (0.0, 0.0, 0.0),
        uri: str | None = None,
    ) -> float:
        clean = pdf_escape(text)
        width = min(len(text) * size * 0.52, CONTENT_W)
        self.pages[-1].append(
            f"BT /{font} {size:.1f} Tf {color[0]:.2f} {color[1]:.2f} {color[2]:.2f} rg "
            f"1 0 0 1 {x:.2f} {y:.2f} Tm ({clean}) Tj ET"
        )
        if uri:
            rect = f"{x:.2f} {y - 2:.2f} {x + width:.2f} {y + size + 2:.2f}"
            link_uri = pdf_escape(uri)
            self.annotations[-1].append(
                f"<< /Type /Annot /Subtype /Link /Rect [{rect}] /Border [0 0 0] "
                f"/A << /S /URI /URI ({link_uri}) >> >>"
            )
        return width

    def _ensure(self, needed: float) -> None:
        if self.y - needed < MARGIN_B:
            self._new_page()

    def add_title(self, text: str) -> None:
        for line in textwrap.wrap(text, width=68) or [""]:
            self._ensure(34)
            self._raw_text(MARGIN_L, self.y, line, "F2", 20, (0.08, 0.20, 0.35))
            self.y -= 26
        self._line(self.y)
        self.y -= 16

    def add_heading(self, text: str, level: int = 1) -> None:
        size = 14 if level == 1 else 11
        color = (0.08, 0.20, 0.35) if level == 1 else (0.15, 0.32, 0.48)
        self._ensure(size + 18)
        self.y -= 8
        width = int(CONTENT_W / (size * 0.5))
        for line in textwrap.wrap(text, width=max(width, 30)) or [""]:
            self._ensure(size + 10)
            self._raw_text(MARGIN_L, self.y, line, "F2", size, color)
            self.y -= size + 5
        if level == 1:
            self._line(self.y + 2)
            self.y -= 8

    def add_paragraph(self, text: str, size: float = 9.5, indent: float = 0.0) -> None:
        width = max(int((CONTENT_W - indent) / (size * 0.5)), 30)
        for line in textwrap.wrap(
            text, width=width, break_long_words=True, break_on_hyphens=False
        ) or [""]:
            self._ensure(size + 6)
            self._raw_text(MARGIN_L + indent, self.y, line, "F1", size)
            self.y -= size + 4

    def add_labeled(self, label: str, value: str) -> None:
        prefix = f"{label}: "
        width = max(int(CONTENT_W / (9.0 * 0.5)), 30)
        lines = textwrap.wrap(
            prefix + value, width=width, break_long_words=True, break_on_hyphens=False
        ) or [""]
        for i, line in enumerate(lines):
            self._ensure(15)
            url_match = re.search(r"https?://\S+", line)
            uri = url_match.group(0).rstrip(".") if url_match else None
            if i == 0 and line.startswith(prefix):
                self._raw_text(MARGIN_L, self.y, prefix, "F2", 9, (0.10, 0.25, 0.40))
                self._raw_text(
                    MARGIN_L + len(prefix) * 9 * 0.5, self.y, line[len(prefix) :], "F1", 9, uri=uri
                )
            else:
                self._raw_text(MARGIN_L, self.y, line, "F1", 9, uri=uri)
            self.y -= 13

    def add_source(self, entry: dict, show_laymans: bool = True) -> None:
        self._ensure(60)
        self._raw_text(
            MARGIN_L, self.y, f"[{entry['id']}]  {entry['title']}", "F2", 10.5, (0.08, 0.20, 0.35)
        )
        self.y -= 15
        self.add_labeled("APA 7th", entry["apa_7th"])
        self.add_paragraph("", size=4)
        if show_laymans:
            laymans = entry["laymans_terms"]
            self.add_labeled("In plain English, what it is", laymans["what_it_is"])
            self.add_labeled("What it can tell you", laymans["what_it_can_tell_you"])
            self.add_labeled("What you can do with it", laymans["what_you_can_do_with_it"])
            self.add_labeled("Best for", laymans["best_for"])
        self._ensure(16)
        self._raw_text(MARGIN_L, self.y, "URL: ", "F2", 8.5, (0.10, 0.25, 0.40))
        url_x = MARGIN_L + 28
        self._raw_text(url_x, self.y, entry["url"], "F1", 8.5, (0.05, 0.35, 0.70), uri=entry["url"])
        self.y -= 20

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        objects: list[bytes] = []

        def add_obj(body: bytes) -> int:
            objects.append(body)
            return len(objects)

        # 1: Catalog, 2: Pages root, 3: F1 Helvetica, 4: F2 Helvetica-Bold
        add_obj(b"<< /Type /Catalog /Pages 2 0 R >>")
        pages_obj_idx = add_obj(b"")
        add_obj(
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
        )
        add_obj(
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
        )

        page_ids: list[int] = []
        for idx, (ops, annots) in enumerate(zip(self.pages, self.annotations), start=1):
            footer = f"{self.footer_label}  |  Page {idx} of {len(self.pages)}"
            ops.append(
                f"0.7 0.7 0.7 RG 0.6 w {MARGIN_L} {MARGIN_B - 12:.2f} m "
                f"{PAGE_W - MARGIN_R} {MARGIN_B - 12:.2f} l S"
            )
            ops.append(
                f"BT /F1 8 Tf 0.35 0.35 0.35 rg 1 0 0 1 {MARGIN_L} {MARGIN_B - 26:.2f} "
                f"Tm ({pdf_escape(footer)}) Tj ET"
            )
            stream = ("\n".join(ops) + "\n").encode("latin-1")
            content_id = add_obj(
                f"<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"endstream"
            )
            annots_ref = ""
            if annots:
                annot_ids = [add_obj(a.encode("latin-1")) for a in annots]
                annots_ref = f" /Annots [{' '.join(f'{i} 0 R' for i in annot_ids)}]"
            page_id = add_obj(
                (
                    f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_W:.0f} {PAGE_H:.0f}] "
                    f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> "
                    f"/Contents {content_id} 0 R{annots_ref} >>"
                ).encode("ascii")
            )
            page_ids.append(page_id)

        objects[pages_obj_idx - 1] = (
            f"<< /Type /Pages /Kids [{' '.join(f'{i} 0 R' for i in page_ids)}] /Count {len(page_ids)} >>"
        ).encode("ascii")

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets: list[int] = [0]
        for num, body in enumerate(objects, start=1):
            offsets.append(len(out))
            out += f"{num} 0 obj\n".encode("ascii") + body + b"\nendobj\n"
        xref_pos = len(out)
        out += f"xref\n0 {len(objects) + 1}\n".encode("ascii")
        out += b"0000000000 65535 f \n"
        for off in offsets[1:]:
            out += f"{off:010d} 00000 n \n".encode("ascii")
        out += (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
        path.write_bytes(bytes(out))
        path.chmod(0o600)


def build_all() -> list[Path]:
    catalog = json.loads((POND / "primary_sources.json").read_text(encoding="utf-8"))
    sources = catalog["sources"]
    categories = catalog["category_descriptions"]
    outputs: list[Path] = []

    # 1. INDEX.pdf
    doc = PDFDoc("Keystone Health Primary Source Data Pond - Index", "Data Pond v1.0")
    doc.add_title("Keystone Health Primary Source Data Pond")
    doc.add_paragraph(
        f"{len(sources)} approved primary sources | APA 7th edition | Verified {catalog['verified_on']}. "
        "All URLs are clickable in this PDF."
    )
    doc.add_heading("Printable Exports", 1)
    for name, desc in [
        ("APA_Reference_List.pdf", "Alphabetized APA 7th-edition reference list"),
        ("LAYMANS_GUIDE.pdf", "Plain-language explanation of what each source can tell or do"),
        (
            "Primary_Source_Data_Pond_Complete.pdf",
            "All sources: APA citations, plain-language use, and URLs",
        ),
    ]:
        doc.add_labeled(name, desc)
    doc.add_heading("Categories", 1)
    for cat, title in categories.items():
        group = [s for s in sources if s["category"] == cat]
        doc.add_labeled(f"Category_{cat}.pdf", f"{title} ({len(group)} sources)")
    doc.add_heading("Quick Lookup by Source ID", 1)
    for s in sources:
        doc.add_labeled(s["id"], s["title"])
    doc.add_heading("Clickable Source URL Directory", 1)
    for s in sources:
        doc.add_labeled(s["id"], s["url"])
    p = PDF_DIR / "INDEX.pdf"
    doc.save(p)
    outputs.append(p)

    # 2. APA_Reference_List.pdf
    doc = PDFDoc("Primary Source Data Pond - APA 7th-Edition Reference List", "APA References")
    doc.add_title("APA 7th-Edition Reference List")
    doc.add_paragraph(
        f"{len(sources)} approved primary sources, alphabetized by authoring body. Verified {catalog['verified_on']}."
    )
    for s in sorted(
        sources, key=lambda x: (x["author"].casefold(), x["year"], x["title"].casefold())
    ):
        doc.add_labeled(s["id"], s["apa_7th"])
    p = PDF_DIR / "APA_Reference_List.pdf"
    doc.save(p)
    outputs.append(p)

    # 3. LAYMANS_GUIDE.pdf
    doc = PDFDoc("Primary Source Data Pond - Layman's Guide", "Layman's Guide")
    doc.add_title("Layman's Guide: What Each Source Can Tell or Do")
    doc.add_paragraph(
        "Plain-English explanations of all approved primary sources with APA 7th citations."
    )
    for cat, title in categories.items():
        doc.add_heading(title, 1)
        for s in [x for x in sources if x["category"] == cat]:
            doc.add_heading(f"{s['id']} - {s['title']}", 2)
            laymans = s["laymans_terms"]
            doc.add_labeled("In plain English, what it is", laymans["what_it_is"])
            doc.add_labeled("What it can tell you", laymans["what_it_can_tell_you"])
            doc.add_labeled("What you can do with it", laymans["what_you_can_do_with_it"])
            doc.add_labeled("Best for", laymans["best_for"])
            doc.add_labeled("APA 7th", s["apa_7th"])
    p = PDF_DIR / "LAYMANS_GUIDE.pdf"
    doc.save(p)
    outputs.append(p)

    # 4. Complete PDF
    doc = PDFDoc("Keystone Health Primary Source Data Pond - Complete", "Complete Data Pond")
    doc.add_title("Complete Primary Source Data Pond")
    doc.add_paragraph(
        f"All {len(sources)} approved primary sources with APA 7th-edition citations, "
        f"plain-language guidance, and clickable URLs. Verified {catalog['verified_on']}."
    )
    for cat, title in categories.items():
        doc.add_heading(title, 1)
        for s in [x for x in sources if x["category"] == cat]:
            doc.add_source(s, show_laymans=True)
    p = PDF_DIR / "Primary_Source_Data_Pond_Complete.pdf"
    doc.save(p)
    outputs.append(p)

    # 5. Per-category PDFs
    for cat, title in categories.items():
        group = [s for s in sources if s["category"] == cat]
        doc = PDFDoc(f"Data Pond - {title}", cat)
        doc.add_title(title)
        doc.add_paragraph(
            f"{len(group)} approved primary sources | APA 7th edition | Verified {catalog['verified_on']}"
        )
        for s in group:
            doc.add_source(s, show_laymans=True)
        p = PDF_DIR / f"Category_{cat}.pdf"
        doc.save(p)
        outputs.append(p)

    return outputs


def main() -> None:
    outputs = build_all()
    for p in outputs:
        data = p.read_bytes()
        assert data.startswith(b"%PDF-1.4") and b"%%EOF" in data
        print(f"OK  {p.name:55s} {len(data):>8d} bytes")
    print(f"\nExported {len(outputs)} print-ready PDFs to {PDF_DIR}")


if __name__ == "__main__":
    main()
