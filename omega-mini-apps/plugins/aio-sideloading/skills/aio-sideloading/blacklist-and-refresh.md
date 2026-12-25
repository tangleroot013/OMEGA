# Blacklist fix and 7-day refreshing

Detail file for skill `aio-sideloading`. Structured answers also come from
`sideload_troubleshoot` (`blacklisted`, `apps_expired_after_7_days`, `wireguard_refresh`)
and `sideload_faq` (`blacklist_meaning`, `refreshing`).

## "I've been blacklisted"

Apps signed with a revoked enterprise cert suddenly stop working before cert expiry. Usual causes:
DNS not used properly (switched to Automatic/another DNS), outdated/bad DNS, or a rare DNS leak
(reboot, Wi-Fi/cellular switch).

- **iOS 27+:** Omega does not work. Wait for a new signed cert to leak (usually 1–2 per month),
  reinstall with the same DNS; or reset the device, or switch to an alternative method.
- **Below iOS 27:** use **Omega** to remove the blacklist and keep the apps. Set the DNS properly
  this time.

## Refreshing (SideStore / SideInstaller / Sideloadly)

Free Apple accounts sign apps for **7 days**. Refreshing resets validity to 7 days; without it apps
become unavailable after 7 days (they are not gone — reinstalling SideStore keeps them, setup may repeat).

- Refresh over **Wi-Fi only** (cellular will not work), or use a refresh shortcut for LiveContainer.
- SideStore refresh now needs WireGuard loopback (LocalDevVPN was removed from the App Store):
  install WireGuard → download `loopback.conf` → + → Create from file or archive → pick it from
  Downloads → turn Loopback on → refresh in SideStore. For the PC route use SS+LC nightly in iLoader.
- Sideloadly auto-refresh: enable it in settings; Sideloadly must be running, device on the same
  network or plugged into the PC.
- SideStore login trouble: check the Discord support thread's pinned messages before asking for support.

## Limits that refreshing does not remove

3 apps (incl. SideStore) / 10 App IDs per week on a free account. LiveContainer (unlimited in-container
apps) and lara (17.0–18.7.1, 26.0–26.0.1 excl. 18.7.2+/26.1+, no M5/A19 Pro) bypass the app count only —
never the 7-day refresh or the 10-App-ID cap.
