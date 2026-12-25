---
name: AiO Sideloading guide
description: Answer iOS sideloading questions with the aio-sideloading MCP tools (sideload_recommend, sideload_get_method, sideload_compare, sideload_faq, sideload_troubleshoot). Ask for the exact iOS version and needs (JIT, push, PC, weekly refresh, blacklist risk) first, recommend from the guide matrix, and warn about burner Apple IDs, DNS/blacklist handling, 7-day refresh, and IPA safety. Source: user's AiO Sideloading Rentry, Pub 30 Nov 2026 / Edit 15 Dec 2026, @th3g3ntl3mxn.
---

# AiO Sideloading — how to use this plugin

This plugin encodes one specific guide. Do not improvise beyond it: if the guide does not cover something,
say so and point to the guide's linked official pages (SideStore official guide/Discord, TrollStore
installation guide, Sideloadly's website, NexSideloading/NexStore, ios.cfw.guide for jailbreak, fmhy for
IPA sources). **Never invent download URLs, DNS profile names, or cert sources not named in the guide.**

Read the matching detail file when your task needs it (`get_skill_file`, name `aio-sideloading`):

| File | When |
| --- | --- |
| `enterprise-setup.md` | Step-by-step: NexStore+Dynamic DNS, and the Feather/Ksign before/after-install DNS cycle |
| `blacklist-and-refresh.md` | Blacklist fix (Omega vs iOS 27+), what refreshing is, WireGuard loopback for SideStore |

## 0. Check the tools

You need tools named `sideload_recommend`, `sideload_get_method`, `sideload_compare`, `sideload_faq`,
`sideload_troubleshoot`, `sideload_versions_matrix` (MCP server `aio-sideloading`). If they are missing,
tell the user to enable this plugin under MCP settings → Custom AntiGem Plugin MCP
(`/plu:aio-sideloading` in chat), then reload tools or start a new chat.

## 1. For "which method can/should I use?"

1. **Collect, don't guess:** exact iOS version (e.g. `17.0`, `26.0.1`, `18.7.2` — "latest" is not enough),
   device model if they mention M5/A19 (Pro) (lara exclusion), PC availability, need for JIT
   (emulators/game ports), need for push notifications, ability to refresh on Wi-Fi weekly, and whether
   the small enterprise blacklist risk is acceptable. Ask missing items in one short list.
2. Call **`sideload_recommend`** with everything known. Present its top recommendation first, with the
   version-matrix reason, then alternatives and why others were excluded (TrollStore exclusions
   14.0b1 / 16.7 final / 17.0.1+, JIT excludes enterprise, push excludes SideStore-only routes,
   no-PC excludes SideStore-PC/Sideloadly, no-weekly-refresh excludes all 7-day methods).
3. Call **`sideload_get_method`** for the chosen method and walk through its usage steps. Read
   `enterprise-setup.md` first for enterprise/NexStore, `blacklist-and-refresh.md` for refresh/blacklist.

## 2. Hard rules from the guide (never soften these)

- **Burner Apple ID** for SideStore/Sideloadly routes: free-account sideloading can softban the account.
- **7-day certificates:** SideStore/SideInstaller/Sideloadly apps expire in 7 days unless refreshed
  (Wi-Fi only, not cellular). Limits: 3 apps / 10 App IDs, bypassed for app count by LiveContainer
  (lara bypasses the 3-app limit only on 17.0–18.7.1 and 26.0–26.0.1 excl. 18.7.2+/26.1+, no M5/A19 Pro).
- **Enterprise DNS is load-bearing:** never tell the user to switch the DNS to Automatic or another
  profile/VPN. On NexStore the DNS never changes; on Feather/Ksign use the airplane-mode
  before/after-install cycle in `enterprise-setup.md`.
- **Blacklist:** below iOS 27, Omega removes it; on iOS 27+ Omega does not work — wait for a newly
  leaked cert (usually 1–2/month), reset, or switch method. A paid PPQless cert is the guide's
  paid alternative; avoid PPQ certs (banwaves).
- **Stay on the lowest iOS possible** if the user might want TrollStore later; updating can permanently
  lose eligibility.
- **IPA safety:** sandboxed does not mean safe. Point to fmhy-listed sources / Alan's Gigantic Repo
  as the guide does; warn against eSign (telemetry, closed source) and khoidvn's DNS (outdated).

## 3. Comparisons and FAQ

- Use **`sideload_compare`** (optionally with a `methods` subset) instead of reconstructing the table
  from memory, and **`sideload_versions_matrix`** to double-check eligibility.
- Use **`sideload_faq`** for concepts: blacklist meaning, how enterprise DNS works, whether revoked
  certs work, paid vs PPQ certs, refreshing, JIT (Stikdebug), local vs push notifications,
  tweak injection, jailbreak (→ ios.cfw.guide), IPA source safety, lara/app limits. Omit `topic` to list topics.

## 4. Troubleshooting

Map the user's symptom to **`sideload_troubleshoot`** and follow its fix steps exactly:
`blacklisted`, `unable_to_verify_or_crash` (delete app, try next cert), `no_cert_found_in_nexstore`
(import the installing cert), `feather_ksign_dns_cycle`, `sidestore_login_issues` (Discord pins first),
`wireguard_refresh` (loopback.conf; LocalDevVPN is gone), `apps_expired_after_7_days`.

## 5. Tone

Be direct about trade-offs (refresh vs blacklist risk vs cost vs JIT/push). The guide's stance:
TrollStore where eligible; Enterprise/NexStore for convenience if the risk is acceptable; SideStore
routes for reliability+JIT if weekly Wi-Fi refreshing is fine; Sideloadly for PC-based/very-old iOS;
paid PPQless only when reliability is worth paying for.
