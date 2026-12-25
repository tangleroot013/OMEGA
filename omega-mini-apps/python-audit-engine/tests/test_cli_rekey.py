from __future__ import annotations

import hashlib
import json
import os
import pathlib
import sys
import tempfile
import unittest

SRC_DIR = pathlib.Path(__file__).resolve().parents[1] / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

import cli  # noqa: E402
from schema import KeyRing, tokenize_pii  # noqa: E402


class TestCliRekey(unittest.TestCase):
    def _write_fixture_files(
        self, root: pathlib.Path
    ) -> tuple[pathlib.Path, pathlib.Path, pathlib.Path]:
        keyring_data = {
            "active_key_id": "k-2026-q1",
            "keys": {
                "k-2026-q1": "key-v1-0123456789abcdef",
                "k-2026-q2": "key-v2-fedcba9876543210",
            },
        }
        ring = KeyRing(
            active_key_id="k-2026-q1",
            keys={
                "k-2026-q1": b"key-v1-0123456789abcdef",
                "k-2026-q2": b"key-v2-fedcba9876543210",
            },
        )
        tok = tokenize_pii("payer.member_id", " pa-998877 ", ring)

        keyring_path = root / "keyring.json"
        input_path = root / "tokens_in.jsonl"
        prov_path = root / "manifests" / "provenance.jsonl"
        prov_path.parent.mkdir(parents=True, exist_ok=True)

        keyring_path.write_text(json.dumps(keyring_data), encoding="utf-8")
        record = {
            "field": "payer.member_id",
            "raw_value": " pa-998877 ",
            "token_record": tok,
        }
        input_path.write_text(json.dumps(record) + "\n", encoding="utf-8")
        return keyring_path, input_path, prov_path

    def test_rekey_byte_identical_and_provenance_append_format(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            keyring_path, input_path, prov_path = self._write_fixture_files(root)

            # Seed a prior JSONL line without a trailing newline to test boundary repair.
            seed_line = '{"event":"seed","seq":0}'
            prov_path.write_text(seed_line, encoding="utf-8")

            out_1 = root / "out_1.jsonl"
            out_2 = root / "out_2.jsonl"
            ts = "2026-12-25T13:18:00Z"

            ev_1 = cli.run_rekey(
                keyring_path=keyring_path,
                input_path=input_path,
                target_key_id="k-2026-q2",
                provenance_path=prov_path,
                timestamp=ts,
                output_path=out_1,
            )
            ev_2 = cli.run_rekey(
                keyring_path=keyring_path,
                input_path=input_path,
                target_key_id="k-2026-q2",
                provenance_path=prov_path,
                timestamp=ts,
                output_path=out_2,
            )

            bytes_1 = out_1.read_bytes()
            bytes_2 = out_2.read_bytes()
            self.assertEqual(bytes_1, bytes_2)
            self.assertEqual(ev_1, ev_2)
            self.assertEqual(ev_1["output_sha256"], hashlib.sha256(bytes_1).hexdigest())

            prov_raw = prov_path.read_text(encoding="utf-8")
            self.assertTrue(prov_raw.endswith("\n"))
            lines = prov_raw.splitlines()
            self.assertEqual(len(lines), 3)
            self.assertEqual(lines[0], seed_line)

            parsed_1 = json.loads(lines[1])
            parsed_2 = json.loads(lines[2])
            self.assertEqual(parsed_1, ev_1)
            self.assertEqual(parsed_2, ev_2)
            self.assertEqual(parsed_1["event"], "hmac_key_rotation")
            self.assertEqual(parsed_1["source_key_id"], "k-2026-q1")
            self.assertEqual(parsed_1["target_key_id"], "k-2026-q2")
            self.assertEqual(parsed_1["record_count"], 1)
            self.assertTrue(parsed_1["deterministic"])

            # Verify compact canonical single-line JSON formatting.
            self.assertEqual(
                lines[1],
                json.dumps(parsed_1, sort_keys=True, separators=(",", ":")),
            )

    def test_rejects_symlink_targets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            keyring_path, input_path, prov_path = self._write_fixture_files(root)
            real_target = root / "real_target.jsonl"
            real_target.write_text("", encoding="utf-8")

            sym_out = root / "out_link.jsonl"
            sym_in = root / "in_link.jsonl"
            sym_prov = root / "prov_link.jsonl"
            os.symlink(real_target, sym_out)
            os.symlink(input_path, sym_in)
            os.symlink(real_target, sym_prov)

            with self.assertRaises(ValueError):
                cli.run_rekey(
                    keyring_path=keyring_path,
                    input_path=input_path,
                    target_key_id="k-2026-q2",
                    provenance_path=prov_path,
                    timestamp="2026-12-25T13:18:00Z",
                    output_path=sym_out,
                )

            with self.assertRaises(ValueError):
                cli.run_rekey(
                    keyring_path=keyring_path,
                    input_path=sym_in,
                    target_key_id="k-2026-q2",
                    provenance_path=prov_path,
                    timestamp="2026-12-25T13:18:00Z",
                    output_path=root / "safe_out.jsonl",
                )

            with self.assertRaises(ValueError):
                cli.run_rekey(
                    keyring_path=keyring_path,
                    input_path=input_path,
                    target_key_id="k-2026-q2",
                    provenance_path=sym_prov,
                    timestamp="2026-12-25T13:18:00Z",
                    output_path=root / "safe_out_2.jsonl",
                )


if __name__ == "__main__":
    unittest.main()
