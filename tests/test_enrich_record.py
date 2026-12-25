from __future__ import annotations

import pytest

from telemetry.worker import enrich_record


def test_enrich_record_adds_metadata_and_rejects_missing_fields() -> None:
    enriched = enrich_record({"sensor_id": "s-1", "timestamp": 12.0, "value": 4.2})
    assert enriched["sensor_id"] == "s-1"
    assert enriched["enriched"] is True
    assert "processed_at" in enriched

    with pytest.raises(ValueError, match="Missing required fields"):
        enrich_record({"sensor_id": "s-1"})


def test_enrich_record_preserves_extra_fields() -> None:
    rec = enrich_record({"sensor_id": "s-9", "timestamp": 100.0, "value": 7.5, "unit": "C"})
    assert rec["unit"] == "C"
    assert rec["enriched"] is True
