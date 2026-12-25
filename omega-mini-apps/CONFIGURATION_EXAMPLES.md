# Keystone Health Configuration Examples

## 1. Keyring Configuration
```json
{
  "active_key_id": "k-2026-q1",
  "keys": {
    "k-2026-q1": "5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f55f",
    "k-2026-q2": "5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f55f"
  }
}
```

## 2. CLI Arguments Quick Reference
```bash
# Basic audit run
python3 -m cli --input FIXTURE.json --format {md,json} --as-of YYYY-MM-DD

# Rekey HMAC tokens
python3 python-audit-engine/src/cli.py rekey \
  --keyring /path/to/keyring.json \
  --input /path/to/tokens_in.jsonl \
  --output /path/to/tokens_out.jsonl \
  --target-key-id k-2026-q2 \
  --provenance manifests/provenance.jsonl \
  --timestamp 2026-12-25T13:18:00Z

# Validate provenance JSONL
PYTHONDONTWRITEBYTECODE=1 python3 scripts/check_provenance_jsonl.py --path manifests/provenance.jsonl
```

## 3. Environment Configuration
```bash
# Export required env vars
export PYTHONDONTWRITEBYTECODE=1
export LC_ALL=C
export KEYSTONE_AUDIT_HMAC_KEY=5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f5f55f

# Or load from file
python3 -c "from schema import load_key_from_file; key = load_key_from_file('/path/to/keyfile')"
```

## 3. Data Pond Configuration
```bash
# Verify all artifact digests
(cd manifests && sha256sum -c MANIFEST.sha256)

# Check manifest sort order
LC_ALL=C sort -c -k2 manifests/MANIFEST.sha256

# Add new artifact to manifest
# 1. Add file to zone directory
# 2. Rebuild manifest: python3 rebuild_manifest.py
# 3. Verify: sha256sum -c MANIFEST.sha256
```

## 4. Git Hooks Configuration
```bash
# Auto-install hooks
git config core.hooksPath .githooks

# Verify hooks are active
git hooks

# Expected output:
# pre-commit
# pre-push
```

## 4. Integration Examples
### Python Integration
```python
from schema import KeyRing, tokenize_pii, verify_pii_token

# Initialize keyring
ring = KeyRing(
    active_key_id="k-2026-q1",
    keys={"k-2026-q1": b"".join(["0x" + "ab"[i % 16] for i in range(32)])},
)

# Tokenize a value
token = tokenize_pii("patient.ssn", "123-45-6789", ring)
print(f"Token: {token['token'][:16]}...")  # First 16 chars

# Verify the token
verified = verify_pii_token("patient.ssn", "123-45-6789", tok, ring)
print(f"Verified: {verified}")  # True

# Rekey to new key
ring_v2 = KeyRing(active_key_id="k-2026-q2", keys={...})
new_tok = rekey_pii_token("patient.ssn", "123-45-6789", tok, ring_v2, target_key_id="k-2026-q2")
print(f"New token key_id: {new_tok['key_id']}")  # k-2026-q2
```

### Python Integration (with from_env)
```python
from schema import PiiSanitizer, load_key_from_env

# Load key from environment
sanitizer = PiiSanitizer.from_env()
# Or from file
sanitizer = PiiSanitizer.from_key_file("/path/to/keyfile")
```
