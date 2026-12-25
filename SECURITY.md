# Security Policy

## Supported Versions

Security fixes and hardening updates are maintained on the active `main` branch for the **OMEGA** monorepo and **ez_finisher**.

| Branch / Component | Supported | Notes |
| :--- | :--- | :--- |
| `main` | Yes | Actively maintained with CI checks (`ruff` and `pytest`) and safety gates |
| Older branches / tags | No | Update to `main` before reporting issues |

## Security & Review Boundaries

`ez_finisher` and OMEGA separate autonomous agent proposals from local filesystem changes:

* **Explicit Review Gates**: Proposed files, diffs, plans, and media assets are reviewed (`pending`, `approved`, `rejected`) before applying edits to disk.
* **Comment-Hold Protection**: Files with unresolved line comments (`💬`) are held back from application unless `--allow-commented` is explicitly set.
* **Safe Workspace Application**: Target paths are validated for workspace containment before writing files.
* **Keybinding & Session Checks**: Keybinding configurations can be verified with `--check-keybindings`, and session snapshots are stored locally under the workspace.

## Reporting a Vulnerability

Please do not report security vulnerabilities in public issues or pull requests.

1. Report privately through GitHub Security Advisories for `tangleroot013/omega-monorepo` or directly to the repository maintainers.
2. Include the affected file or script path, steps or a test case to reproduce the issue, and the potential security impact.
3. Maintainers will review the report, coordinate a fix and tests, and share guidance on disclosure.

## Safe Usage

* Review changes and test with `--dry-run` before running `--apply` on a repository.
* Keep secrets, tokens, and credentials out of TOML configs, session snapshots, and tracked files.
* Run `make ci-ez-finisher` and `--check-keybindings` after making changes.
