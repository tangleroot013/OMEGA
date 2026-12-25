# Keystone Health Quickstart Guide

## Getting Started (Air-Gapped, Zero-Dependency)

### Prerequisites
- Python 3.10+ (3.12+ recommended)
- No external network required (air-gapped)
- JVM 8+ for Kotlin features (optional)

### 1. Install & Setup
```bash
# Clone the monorepo
git clone https://github.com/keystone/health bilbywilby-mini-apps
cd bilbywilby-mini-apps

# Set up Python environment
export PYTHONDONTWRITEBYTECODE=1
export LC_ALL=C

# Set up Python path
export PYTHONPATH=python-audit-engine/src

# Verify installation
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=python-audit-engine/src python3 -m pytest -q python-audit-engine/tests/
# Expected: 101 passed, 4 subtests passed
```

### 2. Run a Basic Audit
```bash
# Run CLI against a fixture
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=python-audit-engine/src \
  python3 -m cli --input python-audit-engine/fixtures/expired_contract.json \
    --format markdown > my_audit.md

# View the markdown output
cat my_audit.md
```

### 3. Run Full Test Suite
```bash
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=python-audit-engine/src \
  python3 -m pytest -q python-audit-engine/tests/
# Expected: 101 passed, 4 subtests passed
```

### 4. Rekey HMAC Tokens
```bash
# Generate a new keyring
python3 -c "
from schema import KeyRing
ring = KeyRing(
    active_key_id='k-2026-q1',
    keys={'k-2026-q1': b''.join(['0x' + 'ab'[i%16] for i in range(32)]),
          'k-2026-q2': b''.join(['0x' + 'cd'[i%16] for i in range(32)])}
"
"

# Rekey a token record
python3 -c "
from schema import tokenize_pii, rekey_pii_token, verify_pii_token
from pathlib import Path

ring_v1 = KeyRing(active_key_id='k-2026-q1', keys={...})
tok = tokenize_pii('payer.member_id', 'M-123', ring_v1)
new_tok = rekey_pii_token('payer.member_id', 'M-123', tok, ring_v2, target_key_id='k-2026-q2')
# Verify under new keyring
ring_v2 = KeyRing(active_key_id='k-2026-q2', keys={...})
print(verify_pii_token('payer.member_id', 'M-123', new_tok, ring_v2))  # True
"
```

### 5. Data Pond Integrity
```bash
# Verify manifest integrity
LC_ALL=C sort -c -k2 manifests/MANIFEST.sha256 && echo 'Sort: OK'
(cd manifests && sha256sum -c MANIFEST.sha256)  # All 8/8 should pass
```

### 7. Git Hooks (Auto-Installed)
```bash
# Hooks are auto-installed via: git config core.hooksPath .githooks
# They block:
#   - Symlinks in git index
#   - Build artifacts (__pycache__, .pytest_cache, venvs, build/dist)
#   - Secret markers (AKIA..., ghp_, Bearer ..., private keys)
#   - catalog.json deduplication & staged apps/keystone-* parity
#   - Manifest integrity (LC_ALL=C sort + sha256sum -c)
#   - Force-push/deletion protection on refs/heads/main
```

### 8. Need Help?
- Issue tracker: https://github.com/keystone/health/issues
- Documentation: https://github.com/keystone/health/wiki
- Contact: maintainers@keystone.health
