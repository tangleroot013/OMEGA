import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POND = ROOT / "data-pond" / "real-world"
ASSETS = ROOT / "app" / "src" / "main" / "assets" / "real_world"
FILES = [
    "README.md",
    "pa_2027_program_parameters.json",
    "pa_py2027_rate_filings.json",
    "pa_rating_areas_counties_hios.json",
    "resources_index.json",
]


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _load(name: str) -> dict:
    return json.loads((POND / name).read_text(encoding="utf-8"))


def test_real_world_manifest_is_sorted_and_matches_both_dirs() -> None:
    for d in (POND, ASSETS):
        manifest = (d / "REAL_WORLD.sha256").read_text(encoding="utf-8")
        lines = [line for line in manifest.splitlines() if line.strip()]
        assert lines == sorted(lines), f"REAL_WORLD.sha256 not LC_ALL=C whole-line sorted in {d}"
        names = [line.split("  ", 1)[1] for line in lines]
        assert sorted(names) == sorted(FILES)
        for line in lines:
            digest, name = line.split("  ", 1)
            assert re.fullmatch(r"[0-9a-f]{64}", digest)
            assert _sha256(d / name) == digest


def test_real_world_directories_are_byte_identical_mirrors() -> None:
    pond_names = sorted(p.name for p in POND.iterdir() if p.is_file())
    asset_names = sorted(p.name for p in ASSETS.iterdir() if p.is_file())
    assert pond_names == asset_names == sorted(FILES + ["REAL_WORLD.sha256"])
    for name in pond_names:
        assert (POND / name).read_bytes() == (ASSETS / name).read_bytes(), name


def test_program_parameters_have_provenance_and_verified_dates() -> None:
    data = _load("pa_2027_program_parameters.json")
    assert data["data_kind"] == "REAL_WORLD_PRIMARY_AUTHORITY_PARAMETERS"
    assert data["verified_date"]
    params = data["parameters"]
    assert len(params) == 24
    for key, param in params.items():
        src = param.get("source")
        assert isinstance(src, dict), key
        assert src.get("url", "").startswith("https://"), key
        assert src.get("verified_date"), key
        assert src.get("data_pond_source_id", "").startswith("PS-"), key
        assert src.get("publisher"), key
        # must carry a real value
        assert any(
            k in param for k in ("value", "valuesByHouseholdSize", "values_by_household_size")
        ), key


def test_py2027_rate_filings_are_real_and_sourced() -> None:
    data = _load("pa_py2027_rate_filings.json")
    assert data["record_count"] == 31
    assert len(data["filings"]) == 31
    prov = data["provenance"]
    assert prov["url"].startswith("https://")
    assert prov["verified_date"]
    assert prov["data_pond_source_id"].startswith("PS-")
    seen = set()
    for row in data["filings"]:
        t = row["tracking_no"]
        assert t not in seen
        seen.add(t)
        assert row["company"]
        assert row["market"] in {"Individual", "Small Group"}
        # values may be numeric strings in source CSV-derived JSON
        req = row["requested_pct"]
        appr = row["approved_pct"]
        assert isinstance(req, (int, float, str)) and str(req).strip() != ""
        float(str(req).replace("%", ""))
        assert appr is None or (isinstance(appr, (int, float, str)) and str(appr).strip() != "")
        if appr is not None:
            float(str(appr).replace("%", ""))


def test_rating_areas_counties_have_valid_fips_and_no_unpopulated_sentinel() -> None:
    data = _load("pa_rating_areas_counties_hios.json")
    assert data["rating_area_count"] == 9
    assert data["county_count"] == 67
    assert data["record_count"] == 656
    prov = data["provenance"]
    assert prov["url"].startswith("https://")
    assert prov["verified_date"]
    records = data["county_hios_records"]
    assert len(records) == 656
    counties = set()
    for r in records:
        fips = r["county_fips"]
        assert re.fullmatch(r"42\d{3}", fips), fips
        counties.add(fips)
        assert r["county_name"]
        assert re.fullmatch(r"RA[1-9]", r["rating_area_id"])
        assert str(r["hios_issuer_id"]).isdigit()
        # no UNPOPULATED sentinel leaked
        for k, v in r.items():
            assert v != "UNPOPULATED", (k, v)
            assert not (isinstance(v, str) and "UNPOPULATED" in v), (k, v)
        assert r["data_mode"] != "UNPOPULATED"
    assert len(counties) == 67


import importlib.util
import shutil
import sys
import tempfile


def _load_module_from_path(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_engine_loads_real_world_parameters_from_repo_layout() -> None:
    engine_path = ROOT / "app/src/main/python/pa_audit/engine.py"
    mod = _load_module_from_path("keystone_engine_repo", engine_path)
    params = mod.load_real_world_parameters()
    assert len(params) == 24
    assert params["medicaid_work_engagement_hours_per_month"] == 80
    assert params["medicare_federal_court_amount_in_controversy_usd_2027"] == 2000


def test_engine_falls_back_deterministically_when_assets_absent() -> None:
    engine_src = ROOT / "app/src/main/python/pa_audit/engine.py"
    with tempfile.TemporaryDirectory() as td:
        # mimic package layout: <tmp>/app/src/main/python/pa_audit/engine.py (no assets)
        pkg = Path(td) / "app/src/main/python/pa_audit"
        pkg.mkdir(parents=True)
        shutil.copy2(engine_src, pkg / "engine.py")
        before = list(sys.path)
        mod = _load_module_from_path("keystone_engine_isolated", pkg / "engine.py")
        after = list(sys.path)
        assert after == before, "load_real_world_parameters must not mutate sys.path"
        params = mod.load_real_world_parameters()
        # deterministic embedded fallback
        assert params["medicaid_work_engagement_hours_per_month"] == 80
        assert params["medicaid_hold_harmless_end"] == "2027-06-30"
        assert params["medicare_alj_amount_in_controversy_usd_2027"] == 200
        assert params["medicare_federal_court_amount_in_controversy_usd_2027"] == 2000
        assert "medicaid_work_engagement_hours_per_month" in params


def test_bridge_golden_immutability_real_world_flags_additive() -> None:
    bridge_path = ROOT / "app/src/main/python/pa_audit/bridge.py"
    bridge = _load_module_from_path("keystone_bridge_repo", bridge_path)
    golden = json.loads((ROOT / "tests/fixtures/audit_bundle_ok.v1.json").read_text())
    req = json.dumps(
        {"schema_version": 1, "claim_id": "CLM-2026-0001", "service_date": "2025-03-10"}
    )
    out = json.loads(bridge.run_audit_json(req))
    # golden contract unchanged
    assert out["schema_version"] == golden["schema_version"] == 1
    assert out["claim_id"] == golden["claim_id"]
    assert out["status"] == "ok"
    assert out["error"] is None
    assert out["sol"]["statute"] == golden["sol"]["statute"] == "42 Pa.C.S. § 5525(a)"
    assert out["sol"]["deadline_date"] == golden["sol"]["deadline_date"] == "2029-03-10"
    assert isinstance(out["sol"]["days_remaining"], int)
    assert isinstance(out["findings"], list)
    # additive real-world flags
    assert out["real_world_flags"]["verified_date"] == "2026-12-25"
    assert out["real_world_flags"]["work_engagement"]["hours_per_month"] == 80

    # schema mismatch error envelope unchanged
    err_out = json.loads(
        bridge.run_audit_json(json.dumps({"schema_version": 999, "claim_id": "CLM-2026-0001"}))
    )
    assert err_out["status"] == "error"
    assert err_out["sol"] is None
    assert err_out["findings"] == []
    assert err_out["error"]["code"] == "SCHEMA_MISMATCH"
