#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="${1:-omega-scaffold}"

mkdir -p \
  "${TARGET_DIR}/.devcontainer" \
  "${TARGET_DIR}/.github/workflows" \
  "${TARGET_DIR}/scripts" \
  "${TARGET_DIR}/schemas" \
  "${TARGET_DIR}/src/telemetry" \
  "${TARGET_DIR}/tests"

touch \
  "${TARGET_DIR}/README.md" \
  "${TARGET_DIR}/.gitignore" \
  "${TARGET_DIR}/requirements.txt" \
  "${TARGET_DIR}/Makefile" \
  "${TARGET_DIR}/action.yml" \
  "${TARGET_DIR}/.devcontainer/Dockerfile" \
  "${TARGET_DIR}/.devcontainer/devcontainer.json" \
  "${TARGET_DIR}/.devcontainer/postCreate.sh" \
  "${TARGET_DIR}/.github/workflows/ci.yml" \
  "${TARGET_DIR}/scripts/validate_handover.py" \
  "${TARGET_DIR}/schemas/handover-schema.json" \
  "${TARGET_DIR}/src/telemetry/__init__.py" \
  "${TARGET_DIR}/tests/test_smoke.py"

cat <<'EOF' > "${TARGET_DIR}/.gitignore"
.venv/
__pycache__/
*.py[cod]
.pytest_cache/
.env
*.pem
*.key
rclone.conf
