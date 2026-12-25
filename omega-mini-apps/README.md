# bilbywilby — Mini Apps & Plugins (folded monorepo)

All AntiGem mini apps and custom plugins built for **bilbywilby**, folded into one repository on one branch.
Every app/plugin is self-contained (plain HTML/CSS/JS, no build step) and runs in the AntiGem app
as-is from its folder. Original source APKs and the apps that inspired these are **not** included —
only the mini-app/plugin implementations written for this repo.

## Architecture

```
bilbywilby-mini-apps/
├── apps/                  # AntiGem mini apps (37) — folder per app, each runs standalone
│   ├── adb-captain-deck/     # Wireless ADB/Shizuku command builder, macros, packages, log
│   ├── anyapk-picker/         # GitHub-release APK picker (api.github.com)
│   ├── app-registry/          # Manual app registry + MD/CSV/HTML/JSON export
│   ├── appflowy/              # Local pages/tasks workspace
│   ├── apk-explorer/          # APK info inspector, permission flags, manifest editor, fingerprint checker
│   ├── autojs-script-box/     # JS script library/editor/runner vs AntiGem APIs
│   ├── battery-watch/         # Battery sampling, sessions, rates, chart
│   ├── block-drop/            # Playable falling-block game (canvas/touch/keyboard)
│   ├── connectbot-host-vault/ # SSH host metadata vault (no secrets, by design)
│   ├── docs-desk/             # Local-first documents (no account/network), templates, markdown preview
│   ├── find-my-ip/            # Public IPv4/IPv6 (ipify) + offline IP tools + history
│   ├── ez-bundle-vault/       # ez_mini_app_v2 bundle inventory + guided restore checklist
│   ├── ghostex-companion/     # Simulated Ghostex agent companion: sessions/chat, approvals, QR payloads, release guide
│   ├── keystone-packet-builder/ # Dispute packets compatible with PacketViewerActivity
│   ├── pa-rating-dashboard/   # PA ACA RA1-RA9 x 67 counties dashboard (FIPS-keyed, dark-pattern audit)
│   ├── utility-trio-deck/     # Android Monitor sim + Fire TV remote sim + AiO sideloading recommender
│   ├── orbot-companion/       # Orbot/Tor companion: simulated bootstrap, bridge parser, torrc builder, routing
│   ├── power-user-deck/       # ObtainX 230-app index + MCP-reset runbook + InviZible guide
│   ├── rethink-companion/     # Rethink DNS/Firewall/VPN simulator: per-app rules, resolver+blocklists, split tunnels
│   ├── ironfox-companion/     # IronFox browser companion: privacy checklist/score, extensions, launch board
│   ├── keystone-transcripts/    # Transcript metadata index for the 4 Keystone export .md files (outlines only)
│   ├── keystone-health/       # PA plans by rating area/county + offline forensic claim intake
│   ├── keystone-health-beta/    # Offline forensic audit: HMAC pseudonyms, SOL/FDCPA/NSA/501(r)/MPFS, templates, hash chain
│   ├── md-notes/              # Markdown notes, search, tags, preview, backup/share
│   ├── mister-download-manager/ # MDM dashboard + install guide + queue planner
│   ├── adminforge-deck/       # Live adminForge status + news + service catalog (network: 2 hosts)
│   ├── mobile-policy-deck/    # PinningPolicy builder + Haven launcher backup inspector
│   ├── nicotind-deck/         # Simulated NicotinD media acquisition: catalog search, transfers, library, playlists
│   ├── octogit/               # Offline GitHub workspace + optional live mode/token
│   ├── rclone-deck/           # Rclone command builder: subcommands, remote paths, connection strings, history
│   └── rustanything-dashboard/  # Rust Anything migration dashboard + checklist
├── plugins/               # Custom AntiGem plugins (MCP tools + skills) (3)
│   ├── aio-sideloading/       # AiO iOS sideloading guide as structured tools
│   ├── keystone-audit-guard/  # Audit dark-pattern safeguards as tools
│   └── mcp-reset-reconnect/   # Fixes stale X-Device-Id 401s on personal MCPs
├── scripts/
│   ├── catalog.py             # Regenerate catalog.json (ids, permissions, sha256 per file)
│   └── validate-repos.py      # Manifest/icon/JS-syntax/CDN/catalog checks (CI + local)
├── .github/workflows/validate.yml
├── catalog.json             # Generated inventory (run scripts/catalog.py to refresh)
└── LICENSE                  # MIT (see file) — original inspirations keep their own licenses
```

Design rules shared by every package:

- **Offline-first.** No CDNs, web fonts, or build steps; libraries are bundled or absent.
- **Least permission.** Most apps declare no permissions at all. The only network grants are
  `api.github.com` (AnyAPK Picker, OctoGit live mode) and the three ipify hosts (Find My IP).
  Plugins declare only what they use (`storage`, `antigemFiles`).
- **Local state only.** Settings/history/drafts live in AntiGem.storage on the device.
- **No secrets in plugins/apps by design** (e.g. SSH Host Vault rejects password/key material;
  OctoGit's optional token is generated/scoped by the user and never leaves the phone except to api.github.com).

## Catalog

| Package | ID | Version | Permissions | MCP tools |
|---|---|---|---|---|
| apps/adb-captain-deck | com.adb.captaindeck | 1.0.0 | — | — |
| apps/anyapk-picker | com.anyapk.picker | 1.0.0 | network: api.github.com | — |
| apps/app-registry | com.appregistry.miniapp | 1.0.0 | — | — |
| apps/appflowy | com.appflowy.workspace | 1.0.0 | — | — |
| apps/apk-explorer | com.apkexplorer.miniapp | 1.0.0 | — | — |
| apps/autojs-script-box | com.autojs.scriptbox | 1.0.0 | — | — |
| apps/battery-watch | com.batterywatch.miniapp | 1.0.0 | — | — |
| apps/block-drop | com.blockdrop.miniapp | 1.0.0 | — | — |
| apps/connectbot-host-vault | com.connectbot.hostvault | 1.0.0 | — | — |
| apps/docs-desk | com.docsdesk.miniapp | 1.0.0 | — | — |
| apps/find-my-ip | com.findmyip.workspace | 1.0.0 | network: ipify hosts | — |
| apps/ghostex-companion | com.ghostex.companion | 1.0.0 | — | — |
| apps/keystone-packet-builder | com.keystone.packetbuilder | 1.0.0 | — | — |
| apps/keystone-health | com.keystonehealth.dashboard | 1.0.0 | — | — |
| apps/keystone-health-beta | com.keystone.healthbeta | 2.0.0 | — | — |
| apps/ironfox-companion | com.ironfox.companion | 1.0.0 | — | — |
| apps/orbot-companion | com.orbot.companion | 1.0.0 | — | — |
| apps/power-user-deck | com.powerdeck.app | 1.0.0 | — | — |
| apps/rethink-companion | com.rethink.companion | 1.0.0 | — | — |
| apps/pa-rating-dashboard | com.pa.ratingdashboard | 1.0.0 | — | — |
| apps/utility-trio-deck | com.utilitytrio.deck | 1.0.0 | — | — |
| apps/keystone-transcripts | com.keystone.transcripts | 1.0.0 | — | — |
| apps/md-notes | com.example.mdnotes | 1.1.0 | — | — |
| apps/mister-download-manager | com.misterdownloadmanager.dashboard | 1.0.0 | — | — |
| apps/adminforge-deck | com.adminforge.deck | 1.0.0 | network: adminForge hosts | — |
| apps/mobile-policy-deck | com.mobilepolicy.deck | 1.0.0 | — | — |
| apps/nicotind-deck | com.nicotind.deck | 1.0.0 | — | — |
| apps/octogit | com.octogit.workspace | 1.0.0 | network: api.github.com | — |
| apps/ez-bundle-vault | com.ezbundle.vault | 1.0.0 | — | — |
| apps/rclone-deck | com.rclone.deck | 1.0.0 | — | — |
| apps/rustanything-dashboard | com.rustanything.dashboard | 1.0.0 | — | — |
| plugins/aio-sideloading | aio-sideloading | 1.0.0 | — | 6 |
| plugins/keystone-audit-guard | keystone-audit-guard | 1.0.1 | storage | 5 |
| plugins/mcp-reset-reconnect | mcp-reset-reconnect | 1.0.0 | antigemFiles | 4 |

`catalog.json` is the machine-readable version of this table (with per-file SHA-256).

## Run / develop

There is no build step. Copy any `apps/<name>/` folder into `~/mini-apps/` on a phone running
AntiGem (developer mode on), then open it from Mini Apps. Plugins install via
Settings → Custom AntiGem Plugins → Install ZIP (zip the folder contents), then add their MCP
server under MCP settings → Custom AntiGem Plugin MCP.

Validate everything (also runs in CI):

```sh
python3 scripts/validate-repos.py   # manifests, icons, JS syntax, no-CDN refs, catalog freshness
python3 scripts/catalog.py          # regenerate catalog.json after adding/changing packages
```

Release signing for mini apps (`.agapp`) is done on-device in AntiGem with the developer key
(Mini App Developer MCP `miniapp_sign`); signed packages are deliberately not committed here.

## Push to GitHub (bilbywilby)

```sh
git remote add origin https://github.com/bilbywilby/bilbywilby-mini-apps.git
git push -u origin mini-apps   # this fold-in lives on the `mini-apps` branch
```

(Adjust the repo name to whatever you create under the bilbywilby account; `main` holds the same commit.)
