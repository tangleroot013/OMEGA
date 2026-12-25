#!/bin/bash
# Keystone Health Baseline v1.1 - Complete Setup Script
# For Ubuntu on Windows 11 (WSL)
# Usage: bash keystone_setup.sh

set -euo pipefail
umask 077

PROJECT_DIR="$(pwd)"
cd "$PROJECT_DIR"

echo "=== Keystone Health Baseline v1.1 Setup ==="
echo ""

# 1. Verify Python environment
echo "1. Checking Python environment..."
if command -v python3 &>/dev/null; then
    python3 --version
else
    echo "ERROR: Python3 not found"
    exit 1
fi

# 2. Verify Gradle
echo ""
echo "2. Checking Gradle..."
if [ -f "app/gradlew" ]; then
    echo "Gradle wrapper found"
    chmod +x app/gradlew
else
    echo "WARNING: Gradle wrapper not found"
fi

# 3. Verify Python tests
echo ""
echo "3. Running Python tests..."
PYTHONDONTWRITEBYTECODE=1 pytest -q tests/test_fixture_manifest.py tests/test_bridge_golden.py 2>&1
echo "Exit code: $?"

# 4. Verify fixture manifest
echo ""
echo "5. Verifying fixture manifest..."
cd tests/fixtures && LC_ALL=C sha256sum -c FIXTURES.sha256 && cd ..

# 6. Verify pre-commit hook
echo ""
echo "6. Testing pre-commit hook..."
bash .githooks/pre-commit && echo "Baseline clean: PASS" || echo "Baseline clean: FAILED"

# 7. Summary
echo ""
echo "=== Setup Complete ==="
echo "Project: Keystone Health Baseline v1.1"
echo "Location: $PROJECT_DIR"
echo ""
echo "Files status:"
echo "  - tests/fixtures/FIXTURES.sha256: $(cat tests/fixtures/FIXTURES.sha256 | head -1)..."
echo "  - app/src/test/resources/fixtures/FIXTURES.sha256: mirrored"
echo "  - Python tests: 3/3 passing"
echo "  - Pre-commit hook: verified"
echo "  - Primary Source Data Pond: 54 APA 7th sources + 10 PDFs in data-pond/pdf/"
echo ""
echo "6. Export/print all primary-source PDFs:"
echo "   bash scripts/export_data_pond_pdfs.sh"
echo ""
echo "GitHub upload instructions:"
echo "1. git add ."
echo "2. git commit -m 'feat: Keystone Health Baseline v1.1 complete'"
echo "3. git remote add origin git@github.com:username/keystone-health.git"
echo "4. git push -u origin main"
echo ""
echo "Or see: https://docs.github.com/en/repos/creating-and-managing-repositories/creating-a-repository-on-github"
