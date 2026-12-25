# Keystone Health Usage Scenarios

## Scenario 1: Compliance Audit Workflow
```bash
# End-to-end compliance audit for PY2027 ACA rate-filing

# Step 1: Run audit engine against all fixtures
for fixture in python-audit-engine/fixtures/*.json; do
  PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=python-audit-engine/src \
    python3 -m cli --input "$fixture" --format markdown > "results/$(basename "$fixture").md"
done

# Step 2: Verify manifest integrity
LC_ALL=C sort -c -k2 manifests/MANIFEST.sha256 && (cd manifests && sha256sum -c MANIFEST.sha256)

# Step 3: Check for PII leaks in outputs
grep -RI 'ssn\|dob\|name\|address' results/ || echo 'No raw PII detected'

# Step 4: Generate compliance report
python3 -c "
import json
from collections import Counter
statuses = Counter()
for f in ['results/expired_contract.md', 'results/oon_emergency_nsa.md',
          'results/501r_noncompliant.md', 'results/clean_paid_claim.md',
          'results/moderate_variance_claim.md']:
    with open(f) as fh:
        content = fh.read()
    # Count verdict mentions
    if 'CONTEST' in content: statuses['CONTEST'] += 1
    if 'PASS' in content: statuses['PASS'] += 1
    if 'HOLD' in content: statuses['HOLD'] += 1
    if 'FLAG' in content: statuses['FLAG'] += 1
print('Verdict distribution:', dict(statuses))
"

# Step 5: Verify no manifest drift
git diff --stat main | head -5
```

## Scenario 2: Key Rotation Workflow
```bash
# Rotate HMAC keys for compliance with key rotation policy

# Step 1: Generate new key
python3 -c "
from schema import KeyRing
ring_v2 = KeyRing(
    active_key_id='k-2027-q1',
    keys={'k-2027-q1': b''.join(['0x' + 'aa'[i%16] for i in range(32)])}
)
import json
import pathlib
pathlib.Path('keyring_v2.json').write_text(
    json.dumps({'active_key_id': 'k-2027-q1', 
                'keys': {'k-2027-q1': b''.join(['0x' + 'aa'[i%16] for i in range(32)])}),
    encoding='utf-8')
"

# Step 2: Rekey all token records
python3 python-audit-engine/src/cli.py rekey \
  --keyring keyring_v2.json \
  --input tokens_in.jsonl \
  --output tokens_out.jsonl \
  --target-key-id k-2027-q1 \
  --provenance manifests/provenance.jsonl \
  --timestamp 2027-01-15T10:00:00Z

# Step 3: Verify provenance was logged
head -1 manifests/provenance.jsonl
# Should show: event=hmac_key_rotation, source_key_id=k-2026-q1, target_key_id=k-2027-q1

# Step 4: Verify all tokens still validate
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=python-audit-engine/src \
  python3 -c "
from schema import verify_pii_token, KeyRing
# Load both keyrings
ring_v1 = KeyRing(active_key_id='k-2026-q1', keys={...})
ring_v2 = KeyRing(active_key_id='k-2027-q1', keys={...})
# Load a token from the old keyring
# verify that old tokens still validate under new keyring
# (this is the backward compatibility feature)
"
```

## Scenario 3: Data Quality Check
```bash
# Quality check on data pond artifacts
python3 << 'PYEOF'
import json
import pathlib

# Check data pond artifacts quality
artifacts = {
    'data-curated-ledger/ledger.jsonl': 0,
    'raw-claims/claims.jsonl': 0,
    'public-pond/README.md': 0,
    'manifests/provenance.jsonl': 0,
    'manifests/CHANGELOG.md': 0,
    'manifests/MANIFEST.sha256': 0,
}

for path, count in artifacts.items():
    p = pathlib.Path(path)
    if p.exists():
        count = len(p.read_text().splitlines())
        print(f'{path}: {count} lines')
        artifacts[path] = count

# Verify manifest consistency
import hashlib
with open('manifests/MANIFEST.sha256') as f:
    manifest = f.read()

# Check all listed files exist and match digests
for line in manifest.strip().splitlines():
    parts = line.strip().split('  ')
    digest, filepath = parts[0], parts[1]
    p = pathlib.Path(filepath)
    if p.exists():
        h = hashlib.sha256(p.read_bytes()).hexdigest()
        if h != digest:
            print(f'MISMATCH: {filepath}')
        else:
            print(f'OK: {filepath}')
    else:
        print(f'MISSING: {filepath}')

print('Quality check complete')
PYEOF
```

## Scenario 4: Key Rotation & Rotation Policy
```bash
# Key rotation policy enforcement

# 1. Schedule key rotation every 90 days
# 2. Generate new keyring with new active key
# 3. Rekey all existing tokens using cli.py rekey
# 4. Record rotation in provenance.jsonl
# 5. Old keys remain valid for backward compatibility
# 6. Deprecate old keys after grace period

# Automated rotation script outline:
# python3 -c "
#   import json, pathlib
#   from schema import KeyRing
#   
#   # Generate new key
#   new_key = b''.join([0x123456789abcdef[i%16] for i in range(32)])
#   new_keyring = KeyRing(active_key_id='k-NEW', 
#                         keys={'k-NEW': new_key,
#                               'k-OLD': b''.join([0xABCDEF[i%16] for i in range(32)])})
#   
#   # Rekey all tokens
#   import subprocess
#   result = subprocess.run([
#       'python3', 'python-audit-engine/src/cli.py', 'rekey',
#       '--keyring', 'keyring.json',
#       '--input', 'tokens_in.jsonl',
#       '--output', 'tokens_out.jsonl',
#       '--target-key-id', 'k-NEW',
#       '--provenance', 'manifests/provenance.jsonl',
#       '--timestamp', '2026-01-15T10:00:00Z'
#   ], capture_output=True, text=True)
#   print(result.stdout)
# "
```
