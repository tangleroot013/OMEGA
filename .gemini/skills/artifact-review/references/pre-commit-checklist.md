# Pre-Commit Artifact Review Checklist

- [ ] Audited proposed plans, code diffs, and files in `/artifact` (`p` preview or `Enter` detail viewer).
- [ ] Resolved all `💬` inline comments and verified no `✗ rejected` or unreviewed items remain.
- [ ] Confirmed no secrets, credentials, keys, or `.env*` files are staged or present in the bundle.
- [ ] Checked Mermaid diagrams (`m`) and confirmed referenced local media files exist and are non-empty.
- [ ] Ran `scripts/verify_artifact_bundle.sh <dir>` and `tests/test_verify_artifact_bundle.sh` with exit status `0`.
