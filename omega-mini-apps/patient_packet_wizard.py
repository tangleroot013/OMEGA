from __future__ import annotations

import contextlib
import hashlib
import hmac
import json
import os
import pathlib
import tempfile
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any

# ── Core KeyRing ──────────────────────────────────────────────────────


@dataclass(frozen=True)
class KeyRing:
    """Immutable key container for HMAC-SHA256 tokenization."""

    active_key_id: str
    keys: Mapping[str, bytes]


# ── Resource links for user guides ─────────────────────────────────────


@dataclass(frozen=True)
class ResourceLink:
    """A curated external resource link for wizard sidebars."""

    title: str
    url: str
    category: str  # "Federal", "State", "Internal", "Reference"
    note: str


# ── Wizard state container ────────────────────────────────────────────


@dataclass
class WizardState:
    """Captures the full user-profile + claim snapshot at wizard save time."""

    packet_id: str
    state_code: str = "PA"
    rating_area: str = ""
    plan_type: str = ""
    coverage_year: int = 2026
    demographics_present: bool = False
    eob_attached: bool = False
    itemized_bill_attached: bool = False
    sbc_or_eoc_attached: bool = False
    out_of_network_flag: bool = False
    surprise_bill_flag: bool = False
    denial_code: str = ""
    billed_amount_cents: int = 0
    allowed_amount_cents: int | None = None
    patient_responsibility_cents: int | None = None
    metadata: Mapping[str, Any] = field(default_factory=dict)


# ── Patient packet (export) ───────────────────────────────────────────


@dataclass(frozen=True)
class PatientPacket:
    """Structured, privacy-safe packet ready for export or audit attachment."""

    packet_id: str
    generated_at_utc: str
    key_id: str | None
    profile_summary: dict[str, Any]
    tokenized_identifiers: dict[str, str]
    feedback: list[str]
    pending_actions: list[str]
    next_steps: list[str]
    resources: list[pathlib.Path]


# ── Low-level helpers ────────────────────────────────────────────────


def _hmac_token(field_name: str, value: str, keyring: KeyRing) -> str:
    """Deterministic HMAC-SHA256 token for a field-value pair.

    Returns token in format: tok_{active_key_id}_{first_16_hex_chars_of_sha256_digest}
    """
    secret = keyring.keys[keyring.active_key_id]
    digest = hmac.new(secret, f"{field_name}:{value}".encode(), hashlib.sha256).hexdigest()[
        :16
    ]  # Truncate to 16 hex chars for compact token
    return f"tok_{keyring.active_key_id}_{digest}"


def _mask_mrn(mrn: str | None) -> str:
    """Display-safe mask for medical-record numbers."""
    if not mrn:
        return "MISSING"
    cleaned = mrn.strip()
    return f"***{cleaned[-4:]}" if len(cleaned) >= 4 else "***"


def determine_pending_actions(state: object) -> list[str]:
    """Return a prioritized list of pending-document or compliance actions."""
    actions: list[str] = []
    state_dict = (
        state
        if isinstance(state, dict)
        else {
            "eob_attached": getattr(state, "eob_attached", False),
            "itemized_bill_attached": getattr(state, "itemized_bill_attached", False),
            "sbc_or_eoc_attached": getattr(state, "sbc_or_eoc_attached", False),
            "allowed_amount_cents": getattr(state, "allowed_amount_cents", None),
            "denial_code": getattr(state, "denial_code", ""),
            "metadata": getattr(state, "metadata", {}),
        }
    )

    if not state_dict["eob_attached"]:
        actions.append("Attach payer Explanation of Benefits (EOB) with CARC/RARC codes.")
    if not state_dict["itemized_bill_attached"]:
        actions.append("Request UB-04 / CMS-1500 itemized bill with HCPCS/CPT modifiers.")
    if not state_dict["sbc_or_eoc_attached"]:
        actions.append(
            "Attach Evidence of Coverage (EOC) or Summary of Benefits (SBC) for cost-share rules."
        )
    if state_dict["allowed_amount_cents"] is None:
        actions.append("Record allowed amount or Medicare MPFS benchmark for FMV comparison.")
    if state_dict["denial_code"] and not state_dict["metadata"].get("appeal_deadline"):
        actions.append(
            f"Verify appeal filing deadline for denial/adjustment code {state_dict['denial_code']}."
        )
    return actions


def generate_next_steps(state: object, pending_actions: list[str]) -> list[str]:
    """Return a prioritized next-steps checklist for the user."""
    steps: list[str] = []
    if pending_actions:
        steps.append("1. Close missing-document gaps before submitting an external or IDR packet.")
    if getattr(state, "surprise_bill_flag", False) or getattr(state, "out_of_network_flag", False):
        steps.append(
            "2. Run No Surprises Act (45 CFR Part 149) and state out-of-network balance-bill checks."
        )
    if getattr(state, "state_code", "") == "PA":
        steps.append(
            "3. Cross-check PA consumer protections (Act 252 disclosures, SB 1071 cost-share caps, PID filing path)."
        )
    steps.append("4. Compute SHA-256 checksum sidecar and record packet hash in your audit ledger.")
    return steps


def get_relevant_resources(state: object) -> list:
    """Return a list of curated ResourceLink objects for the user sidebar."""
    links: list = [
        ResourceLink(
            title="CMS No Surprises Act Overview",
            url="https://www.cms.gov/nosurprises",
            category="Federal",
            note="IDR eligibility, QPA, and balance-billing rules.",
        ),
        ResourceLink(
            title="eCFR 45 CFR Part 149",
            url="https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-149",
            category="Regulation",
            note="Statutory text for surprise billing protections.",
        ),
    ]
    if getattr(state, "state_code", "") == "PA":
        links.append(
            ResourceLink(
                title="Pennsylvania Insurance Department (PID) Consumer Help",
                url="https://www.insurance.pa.gov/Coverage/Pages/default.aspx",
                category="State",
                note="PA rate filings, rating areas, and consumer complaint intake.",
            )
        )
    return links


def build_feedback(state: object, pending_actions: list[str]) -> list[str]:
    """Produce user-visible feedback notes attached to the exported packet."""
    notes: list[str] = []
    pending_count = len(pending_actions)
    completeness = max(0, 100 - pending_count * 20)
    notes.append(
        f"Packet completeness score: {completeness}/100 ({pending_count} pending action(s))."
    )
    billed = getattr(state, "billed_amount_cents", 0) or 0
    allowed = getattr(state, "allowed_amount_cents", None)
    if allowed is not None:
        spread = billed - allowed
        notes.append(f"Billed-to-allowed spread: ${spread / 100:.2f}.")
    if not getattr(state, "demographics_present", False):
        notes.append(
            "Demographic/subscriber header fields are incomplete; verify before external export."
        )
    return notes


# ── Patient-packet builder ────────────────────────────────────────────


def export_patient_packet(
    state: object,
    *,
    raw_identifiers: Mapping[str, str] | None = None,
    keyring: KeyRing | None = None,
) -> PatientPacket:
    """Build a privacy-safe PatientPacket from a WizardState (or duck-typed dict)."""
    tokenized: dict[str, str] = {}
    if raw_identifiers:
        for field_name, value in raw_identifiers.items():
            if not value:
                continue
            if keyring is not None:
                tokenized[field_name] = _hmac_token(field_name, value, keyring)
            else:
                tokenized[field_name] = _mask_mrn(value)

    pending = determine_pending_actions(state)
    generate_next_steps(state, pending)
    get_relevant_resources(state)
    build_feedback(state, pending)

    profile_summary = {
        "state_code": getattr(state, "state_code", "PA"),
        "rating_area": getattr(state, "rating_area", "") or "UNSET",
        "plan_type": getattr(state, "plan_type", "") or "UNSET",
        "coverage_year": getattr(state, "coverage_year", 2026),
        "mrn_display": _mask_mrn(
            raw_identifiers.get("mrn") if raw_identifiers else getattr(state, "mrn", None)
        ),
        "billed_amount_usd": round(getattr(state, "billed_amount_cents", 0) / 100, 2)
        if getattr(state, "billed_amount_cents", 0)
        else None,
        "allowed_amount_usd": None
        if getattr(state, "allowed_amount_cents", None) is None
        else round(getattr(state, "allowed_amount_cents", 0) / 100, 2),
        "denial_code": getattr(state, "denial_code", "") or None,
    }

    return PatientPacket(
        packet_id=getattr(state, "packet_id", "UNKNOWN"),
        generated_at_utc=datetime.now(UTC).isoformat(),
        key_id=getattr(keyring, "active_key_id", None) if keyring else None,
        profile_summary=profile_summary,
        tokenized_identifiers=tokenized,
        feedback=build_feedback(state, pending),
        pending_actions=pending,
        next_steps=generate_next_steps(state, pending),
        resources=get_relevant_resources(state),
    )


def render_packet_markdown(packet: object) -> str:
    """Render a PatientPacket as human-readable Markdown for chat/sidebar display."""
    p = getattr(packet, "packet_id", "UNKNOWN")
    generated = getattr(packet, "generated_at_utc", "unknown")
    key_id = getattr(packet, "key_id", "MASKED_ONLY")
    feedback = getattr(packet, "feedback", [])
    pending = getattr(packet, "pending_actions", [])
    next_steps = getattr(packet, "next_steps", [])
    resources = getattr(packet, "resources", [])

    lines: list[str] = [
        f"# Patient Audit Packet: {p}",
        f"- Generated (UTC): {generated}",
        f"- Key ID: {key_id}",
        "",
        "## Wizard Feedback",
        *(f"- {item}" for item in feedback),
        "",
        "## Pending Actions",
        *(f"- [ ] {item}" for item in pending),
        "",
        "## Next Steps",
        *(f"- {item}" for item in next_steps),
        "",
        "## Relevant Resources",
        *(f"- [{r.title}]({r.url}) ({r.category})" for r in resources),
    ]
    return "\n".join(lines) + "\n"


def _atomic_write_bytes(target_path: pathlib.Path, payload: bytes) -> None:
    """Write *payload* to *target_path* via a tempfile + fsync + os.replace.

    Files are written with mode 0600 and the temp file is replaced
    atomically so that readers never see a partial file.
    The temp file is cleaned up on failure.
    """
    target_path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix=".pkt_", suffix=".tmp", dir=str(target_path.parent))
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "wb") as handle:
            handle.write(payload)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_path, target_path)
    except Exception:
        # Clean up temp file on failure (including if os.replace fails)
        with contextlib.suppress(OSError):
            os.unlink(tmp_path)
        raise


def export_packet_bundle(packet: object, out_dir: pathlib.Path) -> dict[str, str]:
    """Export a PatientPacket as JSON + Markdown + SHA-256 sidecar.

    *out_dir* is the directory where the three artefacts are written.
    Returns a dict with paths to the three artefacts (relative to cwd or as stored).
    """
    pid = getattr(packet, "packet_id", "UNKNOWN")

    payload = {
        "packet_id": pid,
        "generated_at_utc": getattr(packet, "generated_at_utc", datetime.now(UTC).isoformat()),
        "key_id": getattr(packet, "key_id", "MASKED_ONLY"),
        "profile_summary": getattr(packet, "profile_summary", {}),
        "tokenized_identifiers": getattr(packet, "tokenized_identifiers", {}),
        "feedback": getattr(packet, "feedback", []),
        "pending_actions": getattr(packet, "pending_actions", []),
        "next_steps": getattr(packet, "next_steps", []),
        "resources": [
            r.__dict__
            if hasattr(r, "__dict__")
            else {"title": r, "url": "", "category": "", "note": ""}
            for r in getattr(packet, "resources", [])
        ],
    }
    json_bytes = (json.dumps(payload, indent=2, sort_keys=True) + "\n").encode("utf-8")
    md_bytes = render_packet_markdown(packet).encode("utf-8")

    # Write artefacts inside the requested output directory
    json_path = out_dir / f"{pid}.json"
    md_path = out_dir / f"{pid}.md"
    sha_path = out_dir / f"{pid}.sha256"

    _atomic_write_bytes(json_path, json_bytes)
    _atomic_write_bytes(md_path, md_bytes)

    json_digest = hashlib.sha256(json_bytes).hexdigest()
    md_digest = hashlib.sha256(md_bytes).hexdigest()
    manifest = f"{json_digest}  {json_path.name}\n{md_digest}  {md_path.name}\n".encode()
    _atomic_write_bytes(sha_path, manifest)

    return {"json": str(json_path), "markdown": str(md_path), "sha256": str(sha_path)}


# ── Module-level exports ──────────────────────────────────────────────

__all__: list[str] = [
    "KeyRing",
    "ResourceLink",
    "WizardState",
    "PatientPacket",
    "export_patient_packet",
    "render_packet_markdown",
    "export_packet_bundle",
    "determine_pending_actions",
    "generate_next_steps",
    "get_relevant_resources",
    "build_feedback",
    "_atomic_write_bytes",
]


# ── CLI entry-point (optional) ────────────────────────────────────────


def _cli_entry() -> None:
    """Minimal CLI: given a JSON state file, emit a Markdown packet + SHA sidecar."""
    import json as _json
    import pathlib
    import sys

    if len(sys.argv) < 3:
        sys.stderr.write("Usage: python -m patient_packet_wizard <state_json> <out_dir>\n")
        sys.exit(1)

    state_path = pathlib.Path(sys.argv[1])
    out_dir = pathlib.Path(sys.argv[2])
    out_dir.mkdir(parents=True, exist_ok=True)

    state_data = _json.loads(pathlib.Path(state_path).read_text())
    state_dict = WizardState(
        packet_id=state_data.get("packet_id", "UNKNOWN"),
        state_code=state_data.get("state_code", "PA"),
        rating_area=state_data.get("rating_area", ""),
        plan_type=state_data.get("plan_type", ""),
        coverage_year=state_data.get("coverage_year", 2026),
        demographics_present=state_data.get("demographics_present", False),
        eob_attached=state_data.get("eob_attached", False),
        itemized_bill_attached=state_data.get("itemized_bill_attached", False),
        sbc_or_eoc_attached=state_data.get("sbc_or_eoc_attached", False),
        out_of_network_flag=state_data.get("out_of_network_flag", False),
        surprise_bill_flag=state_data.get("surprise_bill_flag", False),
        denial_code=state_data.get("denial_code", ""),
        billed_amount_cents=state_data.get("billed_amount_cents", 0),
        allowed_amount_cents=state_data.get("allowed_amount_cents"),
        patient_responsibility_cents=state_data.get("patient_responsibility_cents"),
        metadata=state_data.get("metadata", {}),
    )

    kr = KeyRing(active_key_id="k-2026", keys={"k-2026-01": b"0" * 32, "k-2026": b"0" * 32})

    packet = export_patient_packet(state_dict, raw_identifiers={"mrn": "MRN-998877"}, keyring=kr)

    out_dir.mkdir(parents=True, exist_ok=True)
    paths = export_packet_bundle(packet, out_dir)

    # Also emit a SHA-256 sidecar next to the bundle
    sha_path = out_dir / f"{getattr(packet, 'packet_id', 'pktsave')}.sha256"
    manifest_lines = [
        f"{hashlib.sha256(open(paths['json'], 'rb').read()).hexdigest()}  {pathlib.Path(paths['json']).name}",
        f"{hashlib.sha256(open(paths['markdown'], 'rb').read()).hexdigest()}  {pathlib.Path(paths['markdown']).name}",
    ]
    pathlib.Path(sha_path).write_text("\n".join(manifest_lines) + "\n")

    print(f"Packet exported → {paths['json']}, {paths['markdown']}")
    print(f"SHA-256 sidecar → {sha_path}")


if __name__ == "__main__":
    _cli_entry()
