# Build and Test

## Python / gate (Termux/Linux)

Run the full gate (AST stdlib purity, secret scan, tests, permission normalization, MANIFEST regeneration/verification):

```sh
bash run_termux_gate.sh "$PWD"
```

Targeted tests:

```sh
python3 -m unittest test_pa_appeal_deadlines.py -v
PYTHONDONTWRITEBYTECODE=1 pytest -q tests/test_bridge_golden.py tests/test_data_pond.py tests/test_pa_health_snapshots.py
python3 scripts/validate_pa_health_snapshots.py
python3 scripts/pa_appeal_deadlines.py --self-test
```

## Regenerate real-world data

```sh
python3 scripts/build_real_world_data.py
python3 scripts/build_real_world_claim_records.py
python3 scripts/check_provenance_jsonl.py --path manifests/provenance.jsonl
```

## Android app (Gradle)

The app module is `:app` (Android/Compose + Chaquopy). A local Android SDK + JDK 17+ is required.

```sh
# from repo root (requires Android SDK / Gradle)
gradle :app:assembleDebug
gradle :app:testDebugUnitTest
```

Notes:
- Chaquopy is configured for Python 3.11 with no third-party pip packages (stdlib-only bridge).
- Real-world datasets are bundled at `app/src/main/assets/real_world/` and verified by `REAL_WORLD.sha256`.
- `app/build.gradle.kts` includes manifest verification tasks for golden fixtures and real-world assets.

## PDF/data pond export

```sh
python3 scripts/export_data_pond_pdfs.py
```
