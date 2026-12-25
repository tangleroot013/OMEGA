import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RW = ROOT / "data-pond/real-world"


def test_resources_index_matches_real_world_datasets():
    idx = json.loads((RW / "resources_index.json").read_text(encoding="utf-8"))
    assert idx["data_kind"] == "REAL_WORLD_RESOURCE_INDEX"
    assert idx["verified_date"]

    by_file = {d["file"]: d for d in idx["datasets"]}
    assert set(by_file) == {
        "pa_2027_program_parameters.json",
        "pa_py2027_rate_filings.json",
        "pa_rating_areas_counties_hios.json",
    }

    params = json.loads((RW / "pa_2027_program_parameters.json").read_text(encoding="utf-8"))
    filings = json.loads((RW / "pa_py2027_rate_filings.json").read_text(encoding="utf-8"))
    rating = json.loads((RW / "pa_rating_areas_counties_hios.json").read_text(encoding="utf-8"))

    p = by_file["pa_2027_program_parameters.json"]
    assert p["dataset_id"] == params["dataset_id"]
    assert p["record_count"] == len(params["parameters"])

    f = by_file["pa_py2027_rate_filings.json"]
    assert f["dataset_id"] == filings["dataset_id"]
    assert f["record_count"] == int(filings["record_count"]) == len(filings["filings"])

    r = by_file["pa_rating_areas_counties_hios.json"]
    assert r["dataset_id"] == rating["dataset_id"]
    assert r["record_count"] == int(rating["record_count"]) == len(rating["county_hios_records"])
    assert r["county_count"] == int(rating["county_count"]) == 67
    assert r["rating_area_count"] == int(rating["rating_area_count"]) == 9

    # parameter source refs must point to known primary source IDs/https URLs
    ps = json.loads((ROOT / "data-pond/primary_sources.json").read_text(encoding="utf-8"))
    known_ids = {s["id"] for s in ps["sources"]}
    seen = set()
    for src in idx["parameter_sources"]:
        key = (src.get("data_pond_source_id"), src.get("url"))
        assert key not in seen
        seen.add(key)
        assert src["url"].startswith("https://")
        if src.get("data_pond_source_id"):
            assert src["data_pond_source_id"] in known_ids
        assert src["parameter"] in params["parameters"]

    # mirror parity
    asset = ROOT / "app/src/main/assets/real_world/resources_index.json"
    assert asset.exists()
    assert asset.read_bytes() == (RW / "resources_index.json").read_bytes()
