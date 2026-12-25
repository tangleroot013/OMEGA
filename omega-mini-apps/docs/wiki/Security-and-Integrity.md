# Security and Integrity

## Integrity manifests

- `MANIFEST.sha256` — repo-wide SHA-256 manifest (LC_ALL=C sorted). Generated/verified by `run_termux_gate.sh`.
- `tests/fixtures/FIXTURES.sha256` — golden fixture manifest.
- `data-pond/real-world/REAL_WORLD.sha256` — real-world dataset manifest (also copied into app assets).
- `PKT-BUNDLE-01.sha256` — bundle manifest.

Verify:

```sh
LC_ALL=C sha256sum -c --strict MANIFEST.sha256
cd data-pond/real-world && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256
```

## Gate

`run_termux_gate.sh` enforces:
- umask 077
- symlink refusal for workspace scan targets
- Python AST stdlib-only import purity (for scanned `.py` files)
- high-signal secret-pattern scan
- python unit/pytest tests
- permission normalization (dirs 0700, files 0600, *.sh 0700)
- manifest regeneration and strict verification

## Git hooks

Hooks live in `.githooks/` (`pre-commit`, `pre-push`). The pre-push hook blocks direct pushes to protected `main/master/production` unless explicitly allowed.

## Data handling

- No secrets committed (gate scans for private keys/tokens).
- Real-world public datasets include source URLs/IDs and verification dates.
- Provenance is recorded as compact sorted-key JSONL (`manifests/provenance.jsonl`).
- The Android bridge uses a JSON string-in/string-out boundary; PII scrubbing must precede any logging (see bridge/engine).
