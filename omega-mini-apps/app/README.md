# Keystone Health Android App (`:app`)

Android/Compose + Chaquopy (Python) module.

## What it includes
- `src/main/java/com/keystone/health/` — `MainActivity`, `KeystoneApp` (starts Chaquopy), audit UI/repository.
- `src/main/kotlin/com/keystone/health/claimaudit/` — typed audit DTOs and Chaquopy bridge.
- `src/main/python/pa_audit/` — stdlib-only audit engine/bridge (loads real-world 2027 parameters).
- `src/main/assets/real_world/` — bundled real-world datasets + `REAL_WORLD.sha256` manifest.

## Build (requires Android SDK + JDK 17)
```sh
./gradlew :app:assembleDebug
./gradlew :app:testDebugUnitTest
```

See `../docs/wiki/Build-and-Test.md` and `../docs/wiki/Architecture.md`.
