# Primary Source Snaps

Per-source evidence snaps for every entry in `../primary_sources.json`.

- `INDEX.json` — machine index of all snapped sources
- `PS-###.json` — structured snap (APA 7th, URL, layman summary, full source record)
- `PS-###.md` — human-readable snap
- `../pdf/sources/PS-###.pdf` — print-ready per-source PDF

Regenerate:

```sh
python3 scripts/snap_primary_sources.py
```
