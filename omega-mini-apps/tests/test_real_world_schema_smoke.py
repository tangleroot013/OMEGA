import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data-pond" / "real-world"
ASSETS = ROOT / "app/src/main/assets/real_world"


def _load(name: str):
    return json.loads((SRC / name).read_text(encoding="utf-8"))


def test_real_world_json_schema_smoke_and_mirror() -> None:
    params = _load("pa_2027_program_parameters.json")
    filings = _load("pa_py2027_rate_filings.json")
    rating = _load("pa_rating_areas_counties_hios.json")

    # Program parameters (real-world, keyed map)
    assert params["data_kind"] == "REAL_WORLD_PRIMARY_AUTHORITY_PARAMETERS"
    pmap = params["parameters"]
    assert isinstance(pmap, dict) and len(pmap) >= 20
    for key, p in pmap.items():
        assert isinstance(key, str) and key
        assert isinstance(p, dict)
        assert "source" in p or "values_by_household_size" in p or "value" in p
        if "source" in p:
            src = p["source"]
            assert str(src.get("url", "")).startswith("https://")
            assert src.get("publisher")
            assert src.get("verified_date")

    # Rate filings (real-world PID PY2027)
    assert filings["data_kind"] == "REAL_WORLD_OFFICIAL_FILINGS"
    assert int(filings["record_count"]) == len(filings["filings"])
    assert len(filings["filings"]) >= 30
    seen = set()
    for r in filings["filings"]:
        for k in ("tracking_no", "company", "market", "requested_pct"):
            assert k in r
        assert r["market"] in {"Individual", "Small Group"}
        # requested/approved may be numeric strings in source; must be parseable when present
        for pct_key in ("requested_pct", "approved_pct", "delta_pp"):
            v = r.get(pct_key)
            if v is not None:
                float(v)
        key = (r["tracking_no"], r["company"], r["market"])
        assert key not in seen
        seen.add(key)

    # Rating areas / county-HIOS index (real-world)
    assert rating["data_kind"] == "REAL_WORLD_OFFICIAL_INDEX"
    assert int(rating["county_count"]) == 67
    assert len(rating["county_hios_records"]) == int(rating["record_count"])
    counties = {r["county_name"] for r in rating["county_hios_records"]}
    assert len(counties) == 67
    for r in rating["county_hios_records"]:
        assert (
            len(str(r["county_fips"])) == 5
            or len(str(r["county_fips"])) == 3
            or str(r["county_fips"]).isdigit()
        )
        rid = r.get("rating_area_id") or r.get("rating_area")
        assert rid in {f"PA-{i}" for i in range(1, 10)} or rid in {f"RA{i}" for i in range(1, 10)}
        assert r.get("hios_issuer_id")

    # mirror parity (real-world resilience: assets must match source)
    for name in (
        "pa_2027_program_parameters.json",
        "pa_py2027_rate_filings.json",
        "pa_rating_areas_counties_hios.json",
        "README.md",
        "REAL_WORLD.sha256",
    ):
        assert (SRC / name).read_bytes() == (ASSETS / name).read_bytes(), name
