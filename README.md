# OMEGA Workspace Baseline

Initialized with standard `src/` + `tests/` layout, `pyproject.toml`, and `.devcontainer` configuration.

## Working State

- **Branch & Baseline:** `main` at commit `e09a1df` (`origin/main` synced), passing `make guarded-health` and `make scaffold-strict` (`ruff check .` and `pytest -W error` with `asyncio_default_fixture_loop_scope = "function"`).
- **Script Organization:** Maintenance and sync/build scripts live under `scripts/maintenance/` and `scripts/sync_build/`, verified recursively via `scripts/check_scripts.sh`.
- **External Workspace:** `bilbywilby_github_repos/` holds 30 synced repositories on active default branches (`main`, `master`, `standalone`) with clean working trees.
