---
name: handover-json-validator
description: Configure, integrate, and troubleshoot the Handover JSON Validator GitHub Action and schema rules.
---

# Handover JSON Validator Skill

## Core Rules
- Author multi-line shell scripts and files using single-quoted heredocs (`cat <<'EOF'`).
- Place `actions/checkout@v4` before `uses: tangleroot013/handover-validator@v1` in downstream workflows.
- Set `fail-on-warnings: "true"` when enforcing signoff and mitigation gates.
- Use wildcard patterns like `**/handover.json` to trigger `--all-repos` multi-path discovery.
