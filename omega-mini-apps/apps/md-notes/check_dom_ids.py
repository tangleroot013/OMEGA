#!/usr/bin/env python3
"""Fail loudly if app.js queries a DOM id that index.html does not define."""

import argparse
import re
import sys
from pathlib import Path

# ids present in index.html that app.js intentionally never queries.
KNOWN_STRUCTURAL = {
    "listContent": "padding anchor at the end of the list so the FAB never covers the last row",
    "searchField": "wrapping <label> for the search input; the input itself is queried",
}

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument(
    "--report-unused",
    action="store_true",
    help="also list ids defined in index.html that app.js never queries",
)
args = parser.parse_args()

root = Path(__file__).resolve().parent
html = (root / "index.html").read_text(encoding="utf-8")
js = (root / "app.js").read_text(encoding="utf-8")

defined = set(re.findall(r'id="([^"]+)"', html))
queried = set(re.findall(r"\$\('([^']+)'\)", js)) | set(
    re.findall(r"getElementById\('([^']+)'\)", js)
)

missing = sorted(queried - defined)
if missing:
    print(
        "FAIL: app.js queries ids missing from index.html: " + ", ".join(missing),
        file=sys.stderr,
    )
    sys.exit(1)

print(f"OK: {len(queried)} id(s) queried, all defined in index.html")

if args.report_unused:
    unused = sorted(defined - queried)
    acknowledged = sorted(set(unused) & set(KNOWN_STRUCTURAL))
    unexpected = sorted(set(unused) - set(KNOWN_STRUCTURAL))
    stale = sorted(set(KNOWN_STRUCTURAL) - set(unused))

    print(f"unused ids ({len(unused)}): " + (", ".join(unused) if unused else "none"))
    for item in acknowledged:
        print(f"  acknowledged: {item} -- {KNOWN_STRUCTURAL[item]}")
    for item in stale:
        print(
            f"  warning: allowlisted id is no longer unused ({item}); remove it from KNOWN_STRUCTURAL"
        )
    if unexpected:
        print("FAIL: unexpected unused ids: " + ", ".join(unexpected), file=sys.stderr)
        sys.exit(1)
