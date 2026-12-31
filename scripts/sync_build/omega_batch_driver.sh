#!/usr/bin/env bash
set -euo pipefail

OMEGA_ROOT="${OMEGA_ROOT:-${HOME}/omega}"
APPLY_MODE=0
TARGETS=()

usage() {
  cat <<'USAGE'
Usage: ./omega_batch_driver.sh [--apply] <repo_or_dir> [<repo_or_dir>...]

  --apply   Apply baseline files directly to each target directory.
            Default is dry-run staging under /tmp/omega_stage/<name> with diff output.

Examples:
  ./omega_batch_driver.sh ~/my-agent-project ~/my-new-agent
  ./omega_batch_driver.sh --apply ~/my-agent-project
USAGE
}

for arg in "$@"; do
  case "$arg" in
    --apply)
      APPLY_MODE=1
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      TARGETS+=("$arg")
      ;;
  esac
done

if [ "${#TARGETS[@]}" -eq 0 ]; then
  usage >&2
  exit 2
fi

write_baseline_to() {
  local dest="$1"
  mkdir -p \
    "${dest}/src" \
    "${dest}/tests" \
    "${dest}/docs" \
    "${dest}/.devcontainer"

  cat <<'EOS' > "${dest}/.gitignore"
.venv/
venv/
__pycache__/
*.py[cod]
.pytest_cache/
.ruff_cache/
*.egg-info/
.env
*.pem
*.key
rclone.conf
artifacts/
EOS

  cat <<'EOS' > "${dest}/pyproject.toml"
[build-system]
requires = ["setuptools>=68.0"]
build-backend = "setuptools.build_meta"

[project]
name = "omega-project"
version = "0.1.0"
description = "OMEGA-standardized Python workspace"
readme = "README.md"
requires-python = ">=3.11"
dependencies = []

[project.optional-dependencies]
dev = [
  "pytest>=8.0",
  "ruff>=0.4",
]

[tool.pytest.ini_options]
minversion = "8.0"
pythonpath = ["src", "."]
testpaths = ["tests"]
addopts = "-q"

[tool.ruff]
target-version = "py311"
line-length = 100
exclude = [".git", ".venv", "__pycache__", "build", "dist"]
EOS

  cat <<'EOS' > "${dest}/tests/test_smoke.py"
"""Baseline smoke test for OMEGA-standardized repositories."""


def test_smoke() -> None:
    assert True
EOS

  cat <<'EOS' > "${dest}/README.md"
# OMEGA Project Baseline

Initialized with a reproducible Python layout, `pytest` configuration, and `.devcontainer` setup.
EOS

  cat <<'EOS' > "${dest}/.devcontainer/Dockerfile"
FROM mcr.microsoft.com/devcontainers/python:3.11

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    gnupg \
    rclone \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /workspaces/app
EOS

  cat <<'EOS' > "${dest}/.devcontainer/devcontainer.json"
{
  "name": "OMEGA Dev Container",
  "build": {
    "dockerfile": "Dockerfile",
    "context": ".."
  },
  "customizations": {
    "vscode": {
      "extensions": [
        "ms-python.python",
        "ms-python.vscode-pylance",
        "charliermarsh.ruff",
        "tamasfe.even-better-toml"
      ],
      "settings": {
        "python.defaultInterpreterPath": "/usr/local/bin/python",
        "python.testing.pytestEnabled": true,
        "python.testing.pytestArgs": [
          "tests"
        ],
        "editor.formatOnSave": true
      }
    }
  },
  "mounts": [
    "source=${localEnv:HOME}/.gnupg,target=/home/vscode/.gnupg,type=bind",
    "source=${localEnv:HOME}/.config/rclone,target=/home/vscode/.config/rclone,type=bind"
  ],
  "postCreateCommand": "bash .devcontainer/postCreate.sh",
  "remoteUser": "vscode"
}
EOS

  cat <<'EOS' > "${dest}/.devcontainer/postCreate.sh"
#!/usr/bin/env bash
set -euo pipefail

python3 -m pip install --upgrade pip setuptools wheel

if [ -f "pyproject.toml" ]; then
  python3 -m pip install -e ".[dev]" || python3 -m pip install -e .
elif [ -f "requirements-dev.txt" ]; then
  python3 -m pip install -r requirements-dev.txt
elif [ -f "requirements.txt" ]; then
  python3 -m pip install -r requirements.txt
fi

if [ -d "${HOME}/.gnupg" ]; then
  chmod 700 "${HOME}/.gnupg"
  if ! grep -qx "allow-preset-passphrase" "${HOME}/.gnupg/gpg-agent.conf" 2>/dev/null; then
    printf '%s\n' "allow-preset-passphrase" >> "${HOME}/.gnupg/gpg-agent.conf"
  fi
fi

if [ -f "${HOME}/.config/rclone/rclone.conf" ]; then
  chmod 600 "${HOME}/.config/rclone/rclone.conf"
fi

echo "[OK] OMEGA devcontainer environment ready."
EOS
  chmod +x "${dest}/.devcontainer/postCreate.sh"
  bash -n "${dest}/.devcontainer/postCreate.sh"
}

mkdir -p "${OMEGA_ROOT}/scripts"

for raw_target in "${TARGETS[@]}"; do
  if [ ! -e "${raw_target}" ]; then
    echo "[!] Skipping missing target: ${raw_target}" >&2
    continue
  fi

  abs_target="$(cd "${raw_target}" && pwd)"
  base_name="$(basename "${abs_target}")"

  if [ "${APPLY_MODE}" -eq 1 ]; then
    echo "[*] Applying OMEGA baseline to ${abs_target}..."
    write_baseline_to "${abs_target}"
    (cd "${abs_target}" && python3 -m pytest -q)
  else
    stage_dir="/tmp/omega_stage/${base_name}"
    rm -rf "${stage_dir}"
    mkdir -p "${stage_dir}"
    echo "[*] Staging OMEGA baseline for ${abs_target} at ${stage_dir}..."
    write_baseline_to "${stage_dir}"
    echo "--- Diff preview (staged OMEGA baseline vs live target) ---"
    diff -rq -x '.git' -x '.venv' -x '__pycache__' -x '.pytest_cache' "${stage_dir}" "${abs_target}" || true
  fi
done
