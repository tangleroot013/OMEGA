#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="${1:-.}"
[[ -d "$TARGET_DIR" ]] || { echo "Directory not found: $TARGET_DIR" >&2; exit 1; }

status=0
echo "Auditing artifacts under: $TARGET_DIR"

while IFS= read -r -d '' file; do
  base="$(basename "$file")"
  if [[ "$base" =~ ^(\.env.*|\.git-credentials|\.npmrc)$ || "$base" =~ \.(key|pem|cer|jks|enc)$ ]]; then
    echo "FAIL: Sensitive artifact file detected: $file" >&2
    status=1
  fi
  if [[ "$file" == *.md ]]; then
    if ! python3 - "$file" <<'PYEOF'
import re
import sys
from pathlib import Path

path = Path(sys.argv[1])
text = path.read_text(encoding="utf-8")
lines = text.splitlines()
in_mermaid = False
for idx, line in enumerate(lines, 1):
    stripped = line.strip()
    if stripped.startswith("```mermaid"):
        if in_mermaid:
            print(f"FAIL: Nested mermaid fence at {path}:{idx}", file=sys.stderr)
            sys.exit(1)
        in_mermaid = True
    elif in_mermaid and stripped == "```":
        in_mermaid = False
if in_mermaid:
    print(f"FAIL: Unclosed mermaid fence in {path}", file=sys.stderr)
    sys.exit(1)

for match in re.finditer(r"!\[[^\]]*\]\(([^)]+)\)", text):
    target = match.group(1).strip()
    if target.startswith(("http://", "https://", "data:")):
        continue
    media_path = (path.parent / target).resolve()
    if not media_path.is_file() or media_path.stat().st_size == 0:
        print(f"FAIL: Missing or empty media asset '{target}' referenced in {path}", file=sys.stderr)
        sys.exit(1)
PYEOF
    then
      status=1
    fi
  fi
done < <(find "$TARGET_DIR" -maxdepth 4 -not -path '*/.*' -type f -print0 | sort -z)

exit "$status"
