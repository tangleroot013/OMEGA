import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_primary_sources_have_required_real_world_fields() -> None:
    data = json.loads((ROOT / "data-pond/primary_sources.json").read_text(encoding="utf-8"))
    sources = data["sources"]
    assert int(data["source_count"]) == len(sources)
    assert len(sources) >= 50

    seen_ids = set()
    seen_urls = set()
    for s in sources:
        sid = s["id"]
        assert sid.startswith("PS-")
        assert sid not in seen_ids
        seen_ids.add(sid)

        for k in (
            "category",
            "approved_primary_source",
            "author",
            "year",
            "title",
            "site",
            "url",
            "apa_7th",
            "laymans_terms",
            "tags",
            "verified_on",
        ):
            assert k in s, sid
            assert s[k] not in (None, "", []), (sid, k)

        assert s["url"].startswith("https://"), sid
        assert s["approved_primary_source"] is True, sid
        assert isinstance(s["tags"], list) and s["tags"]
        assert isinstance(s["apa_7th"], str) and "http" in s["apa_7th"]
        # allow same URL to be rare but track; do not require uniqueness globally
        seen_urls.add(s["url"])

    # cross-check real-world parameter source IDs exist in primary source catalog
    params = json.loads(
        (ROOT / "data-pond/real-world/pa_2027_program_parameters.json").read_text(encoding="utf-8")
    )
    for key, p in params["parameters"].items():
        src = p.get("source")
        if not src:
            continue
        ps = src.get("data_pond_source_id")
        if ps:
            assert ps in seen_ids, (key, ps)
        url = src.get("url")
        if url:
            assert str(url).startswith("https://"), (key, url)
