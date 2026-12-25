#!/usr/bin/env bash
set -euo pipefail

OMEGA_DIR="${OMEGA_DIR:-$HOME/omega}"
SKILL_DIR="$OMEGA_DIR/.gemini/skills/artifact-review"
test -f "$SKILL_DIR/references/reviewing-artifacts.md"
test -x "$OMEGA_DIR/bin/omega-review-session"
test -x "$OMEGA_DIR/bin/omega-fold-all"
bash "$SKILL_DIR/tests/test_verify_artifact_bundle.sh"
bash "$SKILL_DIR/tests/test_audit_review_manifest.sh"
echo "PASS: OMEGA artifact review session checks passed."
