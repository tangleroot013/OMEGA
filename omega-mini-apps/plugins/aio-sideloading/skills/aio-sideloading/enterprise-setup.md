# Enterprise cert setup — NexStore (recommended) and Feather/Ksign

Detail file for skill `aio-sideloading`. Read before walking a user through enterprise sideloading.
Full structured steps also come from `sideload_get_method {method:"enterprise"}`.

## NexStore + Dynamic DNS

1. Download **Dynamic DNS** specifically (NexRevokeDNS will not work here). Install from
   Settings → General → VPN and Device Management.
2. Back → VPN and Device Management: confirm DNS is the installed DNS. **Never change the DNS.**
3. Install **NexStore** (top entry; revoked cert is fine).
4. Trust the enterprise cert in VPN and Device Management (may require restart on newer iOS).
5. If NexStore shows "Unable to Verify App" or crashes: normal. Delete the app, reinstall with the
   next cert, repeat until one works. Always delete before reinstalling.
6. Open NexStore, enter the code from Dynamic DNS as instructed.
7. "No cert found" on first IPA: NexStore Settings → Certificates → import the same cert used to
   install NexStore.
8. Add Alan's Gigantic Repo as a source to install IPAs in-app.

## Feather / Ksign alternative

1. Download **NexRevokeDNS** from NexSideloading (Dynamic DNS will not work here); install the profile;
   confirm DNS is set to "use before installing".
2. Install Feather/Ksign from NexSideloading. khoidvn may be used only as a Ksign backup — never his DNS
   (outdated). Avoid eSign (telemetry, closed source).
3. Trust the developer app; retry with the next cert if it will not open.
4. Feather only: Settings → Installation → "Semi local" server type; enable PPQ protection and
   auto-install after signing. Ksign works out of the box.
5. Install cycle for every new app:
   **Airplane mode → "before install" DNS → airplane mode off, install/import IPA → Sign →
   Airplane mode → "use after install" DNS → airplane mode off.**
   Staying on the wrong DNS risks a blacklist.

## Reminders

- VPNs override this DNS by default → blacklist risk. No alternative DNS profiles, no JIT.
- Blacklisted below iOS 27 → Omega; iOS 27+ → wait for a new leaked cert / reset / switch method
  (see `blacklist-and-refresh.md`).
