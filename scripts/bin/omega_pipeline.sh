#!/usr/bin/env bash
set -euo pipefail

OMEGA_ROOT="${OMEGA_ROOT:-$HOME/omega}"
REPO_NAME="${REPO_NAME:-omega}"
VISIBILITY="${VISIBILITY:---private}"
COMMIT_MSG="${1:-chore(omega): assemble unified pipeline and 2nd-level gates}"

mkdir -p "$OMEGA_ROOT/.devcontainer" "$OMEGA_ROOT/.github/workflows" "$OMEGA_ROOT/scripts/bin" "$OMEGA_ROOT/tests"
cd "$OMEGA_ROOT"

cat <<'EOS' > .gitignore
__pycache__/
*.py[cod]
*$py.class
.venv/
venv/
.pytest_cache/
.ruff_cache/
.mypy_cache/
build/
dist/
*.egg-info/
.env
.env.*
*.key
*.pem
rclone.conf
.DS_Store
EOS

cat <<'EOS' > .devcontainer/Dockerfile
FROM mcr.microsoft.com/devcontainers/python:3.11

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    bat \
    ca-certificates \
    curl \
    git \
    gnupg \
    perl \
    rclone \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /workspaces/omega
EOS

cat <<'EOS' > .devcontainer/devcontainer.json
{
  "name": "OMEGA Unified Pipeline",
  "build": {
    "dockerfile": "Dockerfile",
    "context": ".."
  },
  "postCreateCommand": "bash .devcontainer/postCreate.sh",
  "customizations": {
    "vscode": {
      "extensions": [
        "ms-python.python",
        "ms-python.vscode-pylance",
        "charliermarsh.ruff"
      ],
      "settings": {
        "python.defaultInterpreterPath": "/usr/local/bin/python",
        "files.trimTrailingWhitespace": true,
        "files.insertFinalNewline": true
      }
    }
  }
}
EOS

cat <<'EOS' > .devcontainer/postCreate.sh
#!/usr/bin/env bash
set -euo pipefail

mkdir -p "$HOME/.gnupg"
chmod 700 "$HOME/.gnupg"

if [[ -f "$HOME/.config/rclone/rclone.conf" ]]; then
  chmod 600 "$HOME/.config/rclone/rclone.conf"
fi

if [[ -f "requirements.txt" ]]; then
  python3 -m pip install --upgrade pip
  python3 -m pip install -r requirements.txt
elif [[ -f "pyproject.toml" ]]; then
  python3 -m pip install --upgrade pip
  python3 -m pip install -e ".[dev]" || python3 -m pip install -e .
fi

if command -v pre-commit >/dev/null 2>&1 && [[ -f ".pre-commit-config.yaml" ]]; then
  pre-commit install || true
fi
EOS
chmod +x .devcontainer/postCreate.sh

cat <<'EOP' > scripts/bin/normalize_headers.pl
#!/usr/bin/env perl
use strict;
use warnings;

# Ensures every script passed as an argument starts with a clean newline-terminated header
# and strips trailing carriage returns from Termux/editor pastes.
for my $file (@ARGV) {
    open my $in, '<:raw', $file or die "Cannot open $file: $!\n";
    local $/;
    my $data = <$in>;
    close $in;
    $data =~ s/\r\n/\n/g;
    $data =~ s/\r/\n/g;
    open my $out, '>:raw', $file or die "Cannot write $file: $!\n";
    print {$out} $data;
    close $out;
}
EOP
chmod +x scripts/bin/normalize_headers.pl

find scripts tests -type f \( -name "*.sh" -o -name "*.py" -o -name "*.pl" \) -exec perl scripts/bin/normalize_headers.pl {} +

if command -v bat >/dev/null 2>&1; then
  bat --style=numbers,changes --paging=never .devcontainer/devcontainer.json .devcontainer/postCreate.sh
fi

if [[ ! -d .git ]]; then
  git init -b main
fi

git add -A

if git diff --cached --quiet; then
  echo "[i] No staged changes to commit."
else
  git commit -m "$COMMIT_MSG"
fi

echo "[*] Ready in $OMEGA_ROOT on branch $(git rev-parse --abbrev-ref HEAD)."
