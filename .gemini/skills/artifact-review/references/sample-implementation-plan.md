# Sample Implementation Plan: Telemetry Ingestion Scaling

## Architecture

```mermaid
flowchart LR
    P["Producers (Sensors / Apps)"] --> IG["Ingestion Gateway"]
    IG --> MQ["Distributed Message Queue"]
    MQ --> WP["Worker Pool"]
    WP --> ST["Analytical Store"]
    MQ --> DLQ["Dead-Letter Queue"]
    CS["Config Service"] -.-> IG
    CS -.-> WPRollout StepsValidate payloads and idempotency keys at the ingestion gateway.Buffer bursts in partitioned topics with dead-letter routing for malformed events.Batch-write enriched records idempotently and commit offsets after durable writes.EOFcat <<'EOF' > "$SKILL_DIR/scripts/verify_artifact_bundle.sh"#!/usr/bin/env bashset -euo pipefailTARGET_DIR="${1:-.}"[[ -d "$TARGET_DIR" ]] || { echo "Directory not found: $TARGET_DIR" >&2; exit 1; }status=0echo "Auditing artifacts under: $TARGET_DIR"while IFS= read -r -d '' file; dobase="$(basename "$file")"if [[ "$base" =~ ^(\.env.*\vert{}\.git-credentials\vert{}\.npmrc)$ || "$base" =~ \.(key\vert{}pem\vert{}cer\vert{}jks\vert{}enc)$ ]]; thenecho "FAIL: Sensitive artifact file detected: $file" >&2status=1fiif [[ "$file" == *.md ]]; thenif ! python3 - "$file" <<'PYEOF'import reimport sysfrom pathlib import Pathpath = Path(sys.argv[1])text = path.read_text(encoding="utf-8")lines = text.splitlines()in_mermaid = Falsefor idx, line in enumerate(lines, 1):stripped = line.strip()if stripped.startswith("mermaid"): if in_mermaid: print(f"FAIL: Nested mermaid fence at {path}:{idx}", file=sys.stderr) sys.exit(1) in_mermaid = True elif in_mermaid and stripped == "":in_mermaid = Falseif in_mermaid:print(f"FAIL: Unclosed mermaid fence in {path}", file=sys.stderr)sys.exit(1)for match in re.finditer(r"!$$[^$$]]$([^)]+)$", text):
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
done < <(find "$TARGET_DIR" -maxdepth 4 -not -path '/.*' -type f -print0 | sort -z)exit "$status"EOFchmod +x "$SKILL_DIR/scripts/verify_artifact_bundle.sh"cat <<'EOF' > "$SKILL_DIR/tests/test_verify_artifact_bundle.sh"#!/usr/bin/env bashset -euo pipefailSCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"VERIFY_SCRIPT="$SCRIPT_DIR/../scripts/verify_artifact_bundle.sh"SAMPLE_PLAN="$SCRIPT_DIR/../references/sample-implementation-plan.md"tmp_dir="$(mktemp -d)"trap 'rm -rf "$tmp_dir"' EXITmkdir -p "$tmp_dir/valid"cp "$SAMPLE_PLAN" "$tmp_dir/valid/plan.md""$VERIFY_SCRIPT" "$tmp_dir/valid" >/dev/nullmkdir -p "$tmp_dir/bad_mermaid"cat <<'MD' > "$tmp_dir/bad_mermaid/broken.md"Mermaidflowchart LR
    A --> B
MD
if "$VERIFY_SCRIPT" "$tmp_dir/bad_mermaid" >/dev/null 2>&1; then
  echo "Expected failure for unclosed mermaid fence" >&2
  exit 1
fi

mkdir -p "$tmp_dir/bad_secret"
printf 'SECRET=1\n' > "$tmp_dir/bad_secret/.env.local"
if "$VERIFY_SCRIPT" "$tmp_dir/bad_secret" >/dev/null 2>&1; then
  echo "Expected failure for sensitive .env.local file" >&2
  exit 1
fi

echo "PASS: verify_artifact_bundle.sh checks passed."
