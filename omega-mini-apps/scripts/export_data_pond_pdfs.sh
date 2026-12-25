#!/usr/bin/env bash
# One-shot export of the Keystone Health Primary Source Data Pond to print-ready PDFs.
# Zero external dependencies. Run from any directory.
set -euo pipefail
umask 077

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$REPO_ROOT"

echo "=== Keystone Health Primary Source Data Pond -> PDF ==="
python3 scripts/build_data_pond.py
python3 scripts/export_data_pond_pdfs.py
echo ""
echo "PDFs ready to print in: ${REPO_ROOT}/data-pond/pdf"
echo "  - Primary_Source_Data_Pond_Complete.pdf (all sources, APA + layman's terms)"
echo "  - APA_Reference_List.pdf"
echo "  - LAYMANS_GUIDE.pdf"
echo "  - INDEX.pdf"
echo "  - Category_*.pdf (6 printable category sheets)"
