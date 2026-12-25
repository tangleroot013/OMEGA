"""Command-line audit runner for the Keystone forensic audit engine.

Usage:
    PYTHONPATH=src python3 -m cli --fixture fixtures/expired_contract.json \
        --as-of 2026-12-14 --format md

Exit codes:
    0  audit completed with no HIGH findings
    1  audit completed with at least one HIGH finding
    2  usage, input or schema error
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import json
import os
import pathlib
import secrets
import sys
import tempfile
from datetime import date
from pathlib import Path
from typing import Any

from audit_engine import AuditConfig, AuditEngine, Severity
from schema import ClaimRecord, KeyRing, PiiKeyError, PiiSanitizer, SchemaError


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="keystone-audit",
        description="Run the PA medical-debt audit engine against one JSON fixture.",
    )
    parser.add_argument(
        "--fixture",
        type=Path,
        default=None,
        help="Path to a JSON claim record (raw PII is sanitized on load).",
    )
    parser.add_argument(
        "--as-of",
        type=str,
        default=None,
        help="Evaluation date in YYYY-MM-DD form (never the wall clock).",
    )
    parser.add_argument(
        "--format",
        choices=("md", "json"),
        default="md",
        help="Report format (default: md).",
    )
    return parser


def _sanitizer() -> PiiSanitizer:
    try:
        return PiiSanitizer.from_env()
    except PiiKeyError:
        print(
            "note: KEYSTONE_AUDIT_HMAC_KEY not set; using an ephemeral key "
            "(tokens will not join across runs).",
            file=sys.stderr,
        )
        return PiiSanitizer(secrets.token_bytes(32))


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)

    try:
        as_of = date.fromisoformat(args.as_of)
    except ValueError:
        print(f"error: --as-of must be YYYY-MM-DD, got {args.as_of!r}", file=sys.stderr)
        return 2

    try:
        payload = json.loads(args.fixture.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"error: cannot read fixture {args.fixture}: {exc}", file=sys.stderr)
        return 2

    try:
        record = ClaimRecord.from_dict(payload, _sanitizer())
    except SchemaError as exc:
        print(f"error: invalid fixture: {exc}", file=sys.stderr)
        return 2

    report = AuditEngine(AuditConfig(as_of=as_of)).audit(record)
    if args.format == "json":
        print(json.dumps(report.to_dict(), indent=2, sort_keys=True))
    else:
        print(report.to_markdown(), end="")

    has_high = any(finding.severity is Severity.HIGH for finding in report.findings)
    return 1 if has_high else 0


def run_rekey(
    *,
    keyring_path: pathlib.Path,
    input_path: pathlib.Path,
    target_key_id: str | None,
    provenance_path: pathlib.Path,
    timestamp: str,
    output_path: pathlib.Path | None = None,
) -> dict[str, Any]:
    from schema import rekey_pii_token  # local import to avoid circularity

    keyring, keyring_sha256 = _load_keyring(keyring_path)
    records = _load_records(input_path)
    dest_kid = keyring.active_key_id if target_key_id is None else target_key_id

    out_lines: list[str] = []
    for rec in records:
        field = str(rec["field"])
        raw_value = rec["raw_value"]
        token_record = rec["token_record"]
        rotated = rekey_pii_token(
            field,
            raw_value,
            token_record,
            keyring,
            target_key_id=dest_kid,
        )
        out_obj = {
            "field": field,
            "previous_key_id": token_record["key_id"],
            "token_record": rotated,
        }
        out_lines.append(json.dumps(out_obj, sort_keys=True, separators=(",", ":")))

    rendered = ("\n".join(out_lines) + ("\n" if out_lines else "")).encode("utf-8")
    output_sha256 = hashlib.sha256(rendered).hexdigest()

    if output_path is not None:
        _atomic_write_bytes(output_path, rendered, mode=0o600)
    else:
        sys.stdout.buffer.write(rendered)

    event = {
        "event": "hmac_key_rotation",
        "timestamp": timestamp,
        "source_key_id": keyring.active_key_id,
        "target_key_id": dest_kid,
        "record_count": len(records),
        "input_sha256": hashlib.sha256(input_path.read_bytes()).hexdigest(),
        "output_sha256": output_sha256,
        "keyring_sha256": keyring_sha256,
        "deterministic": True,
    }
    _atomic_append_jsonl(provenance_path, event)
    return event


def _load_records(input_path: pathlib.Path) -> list[dict[str, Any]]:
    _reject_symlink(input_path)
    records: list[dict[str, Any]] = []
    for line in input_path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        parsed = json.loads(stripped)
        if not isinstance(parsed, dict):
            raise ValueError(f"Expected JSON object line in {input_path}")
        records.append(parsed)
    return records


def _reject_symlink(path: pathlib.Path) -> None:
    if path.is_symlink():
        raise ValueError(f"Refusing symlink path: {path}")


def _atomic_write_bytes(target: pathlib.Path, data: bytes, mode: int = 0o600) -> None:
    _reject_symlink(target)
    parent = target.parent
    parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".tmp_cli_", dir=str(parent))
    tmp_path = pathlib.Path(tmp_name)
    try:
        os.fchmod(fd, mode)
        view = memoryview(data)
        written = 0
        while written < len(view):
            written += os.write(fd, view[written:])
        os.fsync(fd)
    except Exception:
        with contextlib.suppress(OSError):
            os.close(fd)
        tmp_path.unlink(missing_ok=True)
        raise
    os.close(fd)
    os.replace(tmp_path, target)


def _atomic_append_jsonl(target: pathlib.Path, record: dict[str, Any]) -> None:
    _reject_symlink(target)
    existing = b""
    if target.exists():
        existing = target.read_bytes()
        if existing and not existing.endswith(b"\n"):
            existing += b"\n"
    line = (json.dumps(record, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")
    _atomic_write_bytes(target, existing + line, mode=0o600)


def _load_keyring(keyring_path: pathlib.Path) -> tuple:
    _reject_symlink(keyring_path)
    raw_bytes = keyring_path.read_bytes()
    digest = hashlib.sha256(raw_bytes).hexdigest()
    payload = json.loads(raw_bytes.decode("utf-8"))
    active_key_id = str(payload["active_key_id"])
    raw_keys = payload["keys"]
    decoded_keys: dict[str, bytes] = {}
    for kid, val in sorted(raw_keys.items()):
        if isinstance(val, str) and val.startswith("hex:"):
            decoded_keys[str(kid)] = bytes.fromhex(val[4:])
        elif isinstance(val, str):
            decoded_keys[str(kid)] = val.encode("utf-8")
        else:
            raise ValueError(f"Unsupported key encoding for key_id {kid!r}")
    return KeyRing(active_key_id=active_key_id, keys=decoded_keys), digest


if __name__ == "__main__":
    raise SystemExit(main())
