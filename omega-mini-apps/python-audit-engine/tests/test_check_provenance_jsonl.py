from __future__ import annotations

import json
import os
import pathlib
import sys
import tempfile
import unittest

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parents[2] / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import check_provenance_jsonl  # noqa: E402


class TestCheckProvenanceJsonl(unittest.TestCase):
    def test_valid_compact_sorted_jsonl_and_empty_states(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            missing = root / "missing.jsonl"
            self.assertEqual(check_provenance_jsonl.validate_provenance_file(missing), [])

            empty = root / "empty.jsonl"
            empty.write_bytes(b"")
            self.assertEqual(check_provenance_jsonl.validate_provenance_file(empty), [])

            valid = root / "provenance.jsonl"
            row_a = {"event": "seed", "seq": 0}
            row_b = {"deterministic": True, "event": "hmac_key_rotation", "record_count": 1}
            lines = [
                json.dumps(row_a, sort_keys=True, separators=(",", ":")),
                json.dumps(row_b, sort_keys=True, separators=(",", ":")),
            ]
            valid.write_text("\n".join(lines) + "\n", encoding="utf-8")
            self.assertEqual(check_provenance_jsonl.validate_provenance_file(valid), [])

    def test_rejects_pretty_printed_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            target = pathlib.Path(tmp) / "pretty.jsonl"
            target.write_text('{"event": "seed", "seq": 0}\n', encoding="utf-8")
            errors = check_provenance_jsonl.validate_provenance_file(target)
            self.assertTrue(any("non-compact or unsorted JSONL line" in e for e in errors))

    def test_rejects_unsorted_keys(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            target = pathlib.Path(tmp) / "unsorted.jsonl"
            target.write_text('{"seq":0,"event":"seed"}\n', encoding="utf-8")
            errors = check_provenance_jsonl.validate_provenance_file(target)
            self.assertTrue(any("non-compact or unsorted JSONL line" in e for e in errors))

    def test_rejects_missing_trailing_newline(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            target = pathlib.Path(tmp) / "no_newline.jsonl"
            target.write_bytes(b'{"event":"seed","seq":0}')
            errors = check_provenance_jsonl.validate_provenance_file(target)
            self.assertTrue(any("missing trailing newline" in e for e in errors))

    def test_rejects_symlink_target(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            real = root / "real.jsonl"
            real.write_text('{"event":"seed","seq":0}\n', encoding="utf-8")
            link = root / "link.jsonl"
            os.symlink(real, link)
            errors = check_provenance_jsonl.validate_provenance_file(link)
            self.assertTrue(any("refusing symlink target" in e for e in errors))

    def test_blank_line_policy(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            target = pathlib.Path(tmp) / "blank.jsonl"
            target.write_text(
                '{"event":"seed","seq":0}\n\n{"event":"next","seq":1}\n', encoding="utf-8"
            )
            strict_errors = check_provenance_jsonl.validate_provenance_file(target)
            self.assertTrue(any("blank line not allowed" in e for e in strict_errors))
            relaxed_errors = check_provenance_jsonl.validate_provenance_file(
                target, allow_blank_lines=True
            )
            self.assertEqual(relaxed_errors, [])


if __name__ == "__main__":
    unittest.main()
