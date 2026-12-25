from __future__ import annotations

import hashlib
import hmac
import json
import pathlib
import stat
import sys
import tempfile
import unittest
from unittest import mock

REPO_ROOT = pathlib.Path(__file__).resolve().parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

import patient_packet_wizard as ppw  # noqa: E402


class TestPatientPacketWizard(unittest.TestCase):
    """Zero-dependency unittest suite for patient_packet_wizard.py.

    Uses tempfile.TemporaryDirectory() for filesystem isolation.
    All tests use strict POSIX atomic writes (mkstemp + fsync + os.replace).
    """

    def setUp(self) -> None:
        self.key_active = b"k-active-32-bytes-fixture-000000"
        self.key_old = b"k-old-32-bytes-fixture-000000000"
        self.keyring = ppw.KeyRing(
            active_key_id="k-2026",
            keys={"k-2026-01": self.key_old, "k-2026": self.key_active, "k-2026-02": b"0" * 32},
        )

    def test_missing_document_pending_actions_and_completeness_score(self) -> None:
        """Test that missing documents generate pending actions and low completeness score."""
        state = ppw.WizardState(
            packet_id="PKT-GAPS-01",
            eob_attached=False,
            itemized_bill_attached=False,
            sbc_or_eoc_attached=False,
            allowed_amount_cents=None,
            denial_code="CO-50",
        )
        actions = ppw.determine_pending_actions(state)
        self.assertEqual(len(actions), 5)
        self.assertTrue(any("EOB" in a for a in actions))
        self.assertTrue(any("itemized bill" in a for a in actions))
        self.assertTrue(any("SBC" in a or "EOC" in a for a in actions))
        self.assertTrue(any("allowed amount" in a for a in actions))
        self.assertTrue(any("CO-50" in a for a in actions))

        packet = ppw.export_patient_packet(state)
        self.assertEqual(packet.pending_actions, actions)
        self.assertTrue(any("0/100" in note for note in packet.feedback))
        self.assertTrue(any("missing-document gaps" in step for step in packet.next_steps))

    def test_pending_actions_cleared_when_artifacts_present(self) -> None:
        """Test that pending actions clear when all artifacts are attached."""
        state = ppw.WizardState(
            packet_id="PKT-READY-01",
            eob_attached=True,
            itemized_bill_attached=True,
            sbc_or_eoc_attached=True,
            allowed_amount_cents=95000,
            billed_amount_cents=120000,
            demographics_present=True,
            denial_code="CO-50",
            metadata={"appeal_deadline": "2027-06-30"},
        )
        actions = ppw.determine_pending_actions(state)
        self.assertEqual(actions, [])

        packet = ppw.export_patient_packet(state)
        self.assertTrue(any("100/100" in note for note in packet.feedback))
        self.assertTrue(any("$250.00" in note for note in packet.feedback))

    def test_hmac_tokenization_deterministic_and_key_scoped(self) -> None:
        """Test that HMAC tokens are deterministic and key-scoped."""
        state = ppw.WizardState(packet_id="PKT-HMAC-01")
        raw = {"mrn": "TEST-MRN-1234", "policy_id": "POL-9999"}

        pkt_a = ppw.export_patient_packet(state, raw_identifiers=raw, keyring=self.keyring)
        pkt_b = ppw.export_patient_packet(state, raw_identifiers=raw, keyring=self.keyring)
        self.assertEqual(pkt_a.tokenized_identifiers, pkt_b.tokenized_identifiers)
        self.assertEqual(pkt_a.key_id, "k-2026")

        # Verify the token format includes key_id and first 16 hex chars of digest
        token_mrn = pkt_a.tokenized_identifiers["mrn"]
        self.assertTrue(token_mrn.startswith("tok_k-2026_"))
        # Token should not contain the raw value
        self.assertNotIn("TEST-MRN-1234", json.dumps(pkt_a.tokenized_identifiers))

        # Different keyring produces different tokens
        other_ring = ppw.KeyRing(active_key_id="k-2026-01", keys={"k-2026-01": self.key_old})
        pkt_other = ppw.export_patient_packet(state, raw_identifiers=raw, keyring=other_ring)
        self.assertNotEqual(
            pkt_a.tokenized_identifiers["mrn"], pkt_other.tokenized_identifiers["mrn"]
        )

        # Fallback masking when keyring is omitted
        pkt_masked = ppw.export_patient_packet(
            state, raw_identifiers={"mrn": "TEST-MRN-1234"}, keyring=None
        )
        self.assertEqual(pkt_masked.tokenized_identifiers["mrn"], "***1234")
        self.assertEqual(pkt_masked.profile_summary["mrn_display"], "***1234")

    def test_atomic_write_creates_file_and_cleans_temp_on_failure(self) -> None:
        """Test that _atomic_write_bytes creates target and cleans up temp files on failure."""
        with tempfile.TemporaryDirectory() as td:
            target = pathlib.Path(td) / "nested" / "payload.json"
            ppw._atomic_write_bytes(target, b'{"ok":true}\n')
            self.assertTrue(target.exists())
            self.assertEqual(target.read_bytes(), b'{"ok":true}\n')

            # Verify no .tmp leftovers
            leftovers = [p for p in target.parent.iterdir() if p.name.startswith(".pkt_")]
            self.assertEqual(leftovers, [])

            # Verify file permissions (0600)
            mode = stat.S_IMODE(target.stat().st_mode)
            self.assertEqual(mode & 0o077, 0)

            # Force a failure mid-write and verify no .tmp artifacts remain
            with mock.patch("os.replace", side_effect=OSError("simulated replace failure")):
                with self.assertRaises(OSError):
                    ppw._atomic_write_bytes(target, b'{"ok":false}\n')

            # Original content should be intact (atomic write either completes or leaves original)
            self.assertEqual(target.read_bytes(), b'{"ok":true}\n')
            # No .tmp artifacts should remain after failed write
            temps = [p for p in target.parent.iterdir() if p.name.startswith(".pkt_")]
            self.assertEqual(temps, [])

    def test_export_bundle_and_sha256_sidecar_verification(self) -> None:
        """Test that export_packet_bundle creates JSON + Markdown + SHA-256 sidecar, and sidecar verifies."""
        state = ppw.WizardState(
            packet_id="PKT-BUNDLE-01",
            state_code="PA",
            rating_area="RA8",
            plan_type="PPO",
            surprise_bill_flag=True,
        )
        packet = ppw.export_patient_packet(
            state,
            raw_identifiers={"mrn": "MRN-5566"},
            keyring=self.keyring,
        )

        with tempfile.TemporaryDirectory() as td:
            out_dir = pathlib.Path(td) / "out"
            paths = ppw.export_packet_bundle(packet, out_dir)

            json_path = pathlib.Path(paths["json"])
            md_path = pathlib.Path(paths["markdown"])
            sha_path = pathlib.Path(paths["sha256"])

            self.assertTrue(json_path.is_file(), f"JSON not created at {json_path}")
            self.assertTrue(md_path.is_file(), f"Markdown not created at {md_path}")
            self.assertTrue(sha_path.is_file(), f"SHA sidecar not created at {sha_path}")

            # Parse and verify sha256 sidecar entries against actual file bytes
            entries: dict[str, str] = {}
            for line in sha_path.read_text(encoding="utf-8").splitlines():
                parts = line.split("  ", maxsplit=1)
                if len(parts) == 2:
                    digest, name = parts
                    entries[name] = digest

            self.assertEqual(set(entries.keys()), {json_path.name, md_path.name})
            for name, expected_hex in entries.items():
                actual_file = pathlib.Path(td) / name
                if not actual_file.exists():
                    actual_file = out_dir / name
                actual_hex = hashlib.sha256(actual_file.read_bytes()).hexdigest()
                self.assertTrue(
                    hmac.compare_digest(actual_hex, expected_hex),
                    f"SHA-256 mismatch for {name}: expected {expected_hex}, got {actual_hex}",
                )

            # Tamper with markdown and confirm sidecar verification catches it
            original_md = md_path.read_bytes()
            md_path.write_bytes(original_md + b"\nTAMPERED\n")
            tampered_hex = hashlib.sha256(md_path.read_bytes()).hexdigest()
            self.assertFalse(
                hmac.compare_digest(tampered_hex, entries[md_path.name]),
                "Tampered markdown should fail SHA-256 verification",
            )

            # Restore original for cleanup
            md_path.write_bytes(original_md)

            # Confirm JSON structure carries expected sections and PA resource
            loaded = json.loads(json_path.read_text(encoding="utf-8"))
            self.assertEqual(loaded["packet_id"], "PKT-BUNDLE-01")
            self.assertIn("tokenized_identifiers", loaded)
            self.assertTrue(any("Pennsylvania" in r["title"] for r in loaded["resources"]))

    def test_feedback_and_completeness_score(self) -> None:
        """Test feedback notes and completeness score calculation."""
        state = ppw.WizardState(
            packet_id="PKT-FEEDBAC-01",
            eob_attached=False,
            itemized_bill_attached=False,
            demographics_present=False,
        )
        packet = ppw.export_patient_packet(state)
        self.assertTrue(any("completeness" in note.lower() for note in packet.feedback))
        self.assertTrue(any("Demographic" in note for note in packet.feedback))
        self.assertTrue(any("100" in note or "0/100" in note for note in packet.feedback))

    def test_render_markdown_and_atomic_write(self) -> None:
        """Test Markdown rendering and atomic write of markdown content."""
        state = ppw.WizardState(packet_id="PKT-MD-01")
        packet = ppw.export_patient_packet(state)
        md = ppw.render_packet_markdown(packet)
        self.assertTrue(md.startswith("# Patient Audit Packet"))
        self.assertIn("Pending Actions", md)
        self.assertIn("Next Steps", md)
        self.assertIn("Relevant Resources", md)

        # Atomic write test
        with tempfile.TemporaryDirectory() as td:
            target = pathlib.Path(td) / "test.md"
            ppw._atomic_write_bytes(target, b"test markdown content\n")
            self.assertTrue(target.exists())
            self.assertEqual(target.read_bytes(), b"test markdown content\n")

    def test_wizardstate_creation_and_defaults(self) -> None:
        """Test WizardState creation with default values."""
        state = ppw.WizardState(packet_id="PKT-DEFAULT-01")
        self.assertEqual(state.packet_id, "PKT-DEFAULT-01")
        self.assertEqual(state.state_code, "PA")
        self.assertFalse(state.demographics_present)

    def test_resource_links_and_categories(self) -> None:
        """Test that resource links include Federal and State categories for PA."""
        state = ppw.WizardState(packet_id="PKT-RES-01", state_code="PA")
        resources = ppw.get_relevant_resources(state)
        self.assertTrue(any(r.category == "Federal" for r in resources))
        self.assertTrue(any(r.category == "State" for r in resources))
        self.assertTrue(any("Pennsylvania" in r.title for r in resources))

    def test_determine_pending_actions_with_denial_deadline(self) -> None:
        """Test that pending actions include appeal deadline warning when missing."""
        state = ppw.WizardState(
            packet_id="PKT-DENIAL-01",
            denial_code="OP-50",
            metadata={},
        )
        actions = ppw.determine_pending_actions(state)
        self.assertTrue(any("appeal filing deadline" in a for a in actions))

    def test_generate_next_steps_with_surprise_flag(self) -> None:
        """Test next steps include No Surprises Act and PA-specific steps."""
        state = ppw.WizardState(
            packet_id="PKT-SURPRISE-01",
            surprise_bill_flag=True,
            state_code="PA",
        )
        steps = ppw.generate_next_steps(state, [])
        self.assertTrue(any("No Surprises Act" in s for s in steps))
        self.assertTrue(any("PA" in s for s in steps))

    def test_atomic_write_permission_bits(self) -> None:
        """Test that atomic written files have 0600 permissions (no unexpected bits)."""
        with tempfile.TemporaryDirectory() as td:
            target = pathlib.Path(td) / "nested" / "payload.json"
            ppw._atomic_write_bytes(target, b'{"ok":true}\n')
            mode = pathlib.Path(target).stat().st_mode
            self.assertEqual((mode & 0o077), 0)  # no unexpected permission bits


if __name__ == "__main__":
    unittest.main()
