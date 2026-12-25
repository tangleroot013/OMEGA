---
name: release-audit
description: Audits repository changes, tests, and config before shipping or merging in ~/omega.
---

# Release Audit Skill

1. Verify `git status --short` and ensure no `.env`, `rclone.conf`, or private keys are staged.
2. Run unit tests (`pytest`) and check `pyproject.toml` paths.
3. Confirm sandbox/permission changes are intentional.
