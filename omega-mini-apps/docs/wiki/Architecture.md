# Architecture

## Repository layout (GitHub)

```
app/                         Android/Compose/Chaquopy app module
  src/main/java/             Kotlin/Java UI + repository (AuditScreen/ViewModel, RealWorldDataCatalog)
  src/main/kotlin/           Claim-audit DTOs / Chaquopy bridge models
  src/main/python/           Stdlib-only Python audit engine + Chaquopy bridge
  src/main/assets/real_world/ Real-world JSON datasets bundled into the app
  src/test/                  JVM tests / golden fixtures
data-pond/                   Primary-source catalog (APA), layman guides, PDFs
  real-world/                Real-world source datasets + REAL_WORLD.sha256
  pdf/                       Print-ready PDF exports
  category_pages/            Plain-language category guides
schemas/                     JSON Schemas (Draft 2020-12)
scripts/                     Validators, builders, deadline calculator, exporters
tests/                       Pytest/unittest coverage
snapshots/                   Canonical 2027 PA health snapshots
raw-claims/                  Real PID filing audit records (JSONL)
data-curated-ledger/         Curated real-world ledger records (JSONL)
public-pond/                 Aggregates derived from real filings
manifests/provenance.jsonl   Compact JSONL provenance (sorted keys)
docs/wiki/                   In-repo wiki pages
```

## App data flow

1. **Android UI** (`AuditScreen`, `AuditViewModel`) requests an audit/support envelope.
2. **Repository** (`PaAuditBridgeRepository`) invokes Python through Chaquopy (`ChaquopyBridgeInvoker`).
3. **Python bridge** (`app/src/main/python/pa_audit/bridge.py`) loads the stdlib engine (`pa_audit/engine.py`) by file path (no non-stdlib imports).
4. **Engine** computes deterministic SOL/status and real-world 2027 flags from bundled parameters (`app/src/main/assets/real_world/pa_2027_program_parameters.json`, verified 2026-12-25; embedded fallback included).
5. **RealWorldDataCatalog.kt** can load/verify bundled real-world datasets on-device (SHA-256 manifest check).

## Key modules

| Module | Purpose |
|---|---|
| `scripts/pa_appeal_deadlines.py` | Deadline calculator/validator (5-day presumed receipt, AIC thresholds, routing guards) |
| `scripts/validate_pa_health_snapshots.py` | Snapshot semantic/schema validation |
| `scripts/build_real_world_data.py` | Builds real-world datasets + folds into app assets |
| `scripts/build_real_world_claim_records.py` | Builds real PID-filing audit/ledger/provenance/public-pond records |
| `scripts/export_data_pond_pdfs.py` | Stdlib PDF export for data pond |
| `run_termux_gate.sh` | AST purity, secret scan, tests, manifest generation/verification |

## Android build files

- Root: `build.gradle.kts`, `settings.gradle.kts`, `gradle.properties`, `gradle/wrapper/gradle-wrapper.properties`
- App: `app/build.gradle.kts`, `app/src/main/AndroidManifest.xml`, `app/proguard-rules.pro`
- Entry point: `com.keystone.health.MainActivity` / `KeystoneApp` (starts Chaquopy Python).
