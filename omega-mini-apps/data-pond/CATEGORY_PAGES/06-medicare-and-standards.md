# Medicare, Cryptographic & Linux Forensics Standards

Primary Source Data Pond · 12 sources · Verified 2026-12-25

| ID | Source (APA 7th) | Plain-English Use |
|---|---|---|
| PS-045 | Centers for Medicare & Medicaid Services (2026). Joining a health or drug plan. Medicare.gov. https://medicare.gov/joining-a-health-or-drug-plan. | Initial Enrollment Period (IEP), General Enrollment Period (GEP), and the October 15–December 7 Open Enrollment Period. Use as the primary source for Medicare enrollment-window statements. |
| PS-046 | National Institute of Standards and Technology (2015). FIPS Publication 180-4: Secure Hash Standard (SHS). NIST. https://csrc.nist.gov/files/pubs/fips/180-4/final/docs/fips180-4.pdf. | Exact SHA-256 algorithm specification used for manifest digests and forensic file hashing. Cite as the cryptographic basis for MANIFEST.sha256, FIXTURES.sha256, and exhibit digests. |
| PS-047 | Internet Engineering Task Force (1997). RFC 2104: HMAC: Keyed-Hashing for Message Authentication. IETF. https://datatracker.ietf.org/doc/html/rfc2104.txt. | How HMAC combines a cryptographic hash with a secret key to produce deterministic, key-scoped pseudonyms. Cite as the basis for HMAC-based PII tokenization and key rotation in the audit engine. |
| PS-048 | Linux man-pages project (2026). ss(8): another utility to investigate sockets. man7.org. https://man7.org/linux/man-pages/man8/ss.8.html. | Flags -t, -u, -l, -n, -p, -e and the meaning of uid:, ino:, and sk: context fields. Use as the authoritative command reference for the Linux listening-socket forensics runbook. |
| PS-049 | Linux man-pages project (2026). sock_diag(7): socket monitoring interface. man7.org. https://man7.org/linux/man-pages/man7/sock_diag.7.html. | Why ss can read kernel socket state directly without parsing /proc text files. Cite when explaining Netlink-based inventory versus /proc-based fallback. |
| PS-050 | The Linux Kernel Organization (2026). The proc/net/tcp and proc/net/tcp6 variables. kernel.org. https://docs.kernel.org/networking/proc_net_tcp.html. | What columns /proc/net/tcp and /proc/net/tcp6 expose, including local/remote address:port and socket inode. Use as the fallback reference when Netlink or process permissions hide PIDs. |
| PS-051 | Linux man-pages project (2026). ipv6(7): Linux IPv6 protocol implementation. man7.org. https://man7.org/linux/man-pages/man7/ipv6.7.html. | How a dual-stack [::]:PORT listener can also accept IPv4-mapped traffic unless IPV6_V6ONLY is set. Cite when assessing whether an IPv4-only port scan misses real exposure. |
| PS-052 | freedesktop.org (2026). systemd.socket(5): socket unit configuration. freedesktop.org. https://www.freedesktop.org/software/systemd/man/latest/systemd.socket.html. | BindIPv6Only=, BindToDevice=, and how systemd can hold a listening file descriptor before a service starts. Pair ss checks with socket unit inspection during Linux persistence reviews. |
| PS-053 | The Linux Kernel Organization (2026). Virtual Routing and Forwarding (VRF). kernel.org. https://docs.kernel.org/networking/vrf.html. | How VRFs create separate routing tables and can be nested within network namespaces. Use to prevent misreading a VRF-scoped or namespaced listener as globally exposed or unused. |
| PS-054 | Pennsylvania Department of Human Services (2026). COMPASS: Apply for and manage human services benefits online. Commonwealth of Pennsylvania. https://www.compass.dhs.pa.gov/home/#/. | Where consumers apply for, renew, and update contact information for Medicaid and CHIP. Link from consumer guidance to the official portal and use it to explain where contact data must be kept current. |
| PS-060 | Centers for Medicare & Medicaid Services (2026). Federal District Court Review (Medicare amount in controversy). CMS. https://cms.gov/medicare/appeals-and-grievances/mmcag/fed. | $1,960 for calendar year 2026 and $2,000 for calendar year 2027 for Level 5 federal district court review. Use to enforce the 2027 AIC cutover in Medicare appeal validation rules. |
| PS-061 | Centers for Medicare & Medicaid Services (2026). Third Level of Appeal: Decision by OMHA Administrative Law Judge. CMS. https://cms.gov/Medicare/Appeals-and-Grievances/OrgMedFFSAppeals/OMHA-ALJ-Hearing. | $200 amount in controversy for 2026 and 2027 for Medicare Level 3 ALJ hearings. Use to verify Level 3 ALJ AIC thresholds in 2027 rule engines. |

## Individual Source Notes

### PS-045 — Joining a health or drug plan

- **What it is:** Official Medicare.gov explanation of enrollment periods for Medicare health and drug plans.
- **What it can tell you:** Initial Enrollment Period (IEP), General Enrollment Period (GEP), and the October 15–December 7 Open Enrollment Period.
- **What you can do with it:** Use as the primary source for Medicare enrollment-window statements.
- **Best for:** Beneficiaries, navigators, auditors
- **APA 7th:** Centers for Medicare & Medicaid Services (2026). Joining a health or drug plan. Medicare.gov. https://medicare.gov/joining-a-health-or-drug-plan.

### PS-046 — FIPS Publication 180-4: Secure Hash Standard (SHS)

- **What it is:** The federal standard defining SHA-2 family cryptographic hash functions including SHA-256.
- **What it can tell you:** Exact SHA-256 algorithm specification used for manifest digests and forensic file hashing.
- **What you can do with it:** Cite as the cryptographic basis for MANIFEST.sha256, FIXTURES.sha256, and exhibit digests.
- **Best for:** Security engineers, auditors, developers
- **APA 7th:** National Institute of Standards and Technology (2015). FIPS Publication 180-4: Secure Hash Standard (SHS). NIST. https://csrc.nist.gov/files/pubs/fips/180-4/final/docs/fips180-4.pdf.

### PS-047 — RFC 2104: HMAC: Keyed-Hashing for Message Authentication

- **What it is:** The internet standard defining keyed-hash message authentication codes.
- **What it can tell you:** How HMAC combines a cryptographic hash with a secret key to produce deterministic, key-scoped pseudonyms.
- **What you can do with it:** Cite as the basis for HMAC-based PII tokenization and key rotation in the audit engine.
- **Best for:** Security engineers, privacy reviewers
- **APA 7th:** Internet Engineering Task Force (1997). RFC 2104: HMAC: Keyed-Hashing for Message Authentication. IETF. https://datatracker.ietf.org/doc/html/rfc2104.txt.

### PS-048 — ss(8): another utility to investigate sockets

- **What it is:** Manual page for the iproute2 ss command used to inspect listening sockets.
- **What it can tell you:** Flags -t, -u, -l, -n, -p, -e and the meaning of uid:, ino:, and sk: context fields.
- **What you can do with it:** Use as the authoritative command reference for the Linux listening-socket forensics runbook.
- **Best for:** System administrators, security responders
- **APA 7th:** Linux man-pages project (2026). ss(8): another utility to investigate sockets. man7.org. https://man7.org/linux/man-pages/man8/ss.8.html.

### PS-049 — sock_diag(7): socket monitoring interface

- **What it is:** Manual page describing the kernel Netlink sock_diag subsystem.
- **What it can tell you:** Why ss can read kernel socket state directly without parsing /proc text files.
- **What you can do with it:** Cite when explaining Netlink-based inventory versus /proc-based fallback.
- **Best for:** System administrators, kernel engineers
- **APA 7th:** Linux man-pages project (2026). sock_diag(7): socket monitoring interface. man7.org. https://man7.org/linux/man-pages/man7/sock_diag.7.html.

### PS-050 — The proc/net/tcp and proc/net/tcp6 variables

- **What it is:** Kernel documentation for the /proc/net TCP socket tables.
- **What it can tell you:** What columns /proc/net/tcp and /proc/net/tcp6 expose, including local/remote address:port and socket inode.
- **What you can do with it:** Use as the fallback reference when Netlink or process permissions hide PIDs.
- **Best for:** System administrators, forensic responders
- **APA 7th:** The Linux Kernel Organization (2026). The proc/net/tcp and proc/net/tcp6 variables. kernel.org. https://docs.kernel.org/networking/proc_net_tcp.html.

### PS-051 — ipv6(7): Linux IPv6 protocol implementation

- **What it is:** Manual page for Linux IPv6 sockets and the IPV6_V6ONLY option.
- **What it can tell you:** How a dual-stack [::]:PORT listener can also accept IPv4-mapped traffic unless IPV6_V6ONLY is set.
- **What you can do with it:** Cite when assessing whether an IPv4-only port scan misses real exposure.
- **Best for:** Security responders, network engineers
- **APA 7th:** Linux man-pages project (2026). ipv6(7): Linux IPv6 protocol implementation. man7.org. https://man7.org/linux/man-pages/man7/ipv6.7.html.

### PS-052 — systemd.socket(5): socket unit configuration

- **What it is:** Official manual for systemd socket-activated units.
- **What it can tell you:** BindIPv6Only=, BindToDevice=, and how systemd can hold a listening file descriptor before a service starts.
- **What you can do with it:** Pair ss checks with socket unit inspection during Linux persistence reviews.
- **Best for:** System administrators, security responders
- **APA 7th:** freedesktop.org (2026). systemd.socket(5): socket unit configuration. freedesktop.org. https://www.freedesktop.org/software/systemd/man/latest/systemd.socket.html.

### PS-053 — Virtual Routing and Forwarding (VRF)

- **What it is:** Kernel documentation explaining VRF devices and their relationship to network namespaces.
- **What it can tell you:** How VRFs create separate routing tables and can be nested within network namespaces.
- **What you can do with it:** Use to prevent misreading a VRF-scoped or namespaced listener as globally exposed or unused.
- **Best for:** Network engineers, security responders
- **APA 7th:** The Linux Kernel Organization (2026). Virtual Routing and Forwarding (VRF). kernel.org. https://docs.kernel.org/networking/vrf.html.

### PS-054 — COMPASS: Apply for and manage human services benefits online

- **What it is:** Pennsylvania's official benefits application and case-management portal.
- **What it can tell you:** Where consumers apply for, renew, and update contact information for Medicaid and CHIP.
- **What you can do with it:** Link from consumer guidance to the official portal and use it to explain where contact data must be kept current.
- **Best for:** Consumers, caseworkers, navigators
- **APA 7th:** Pennsylvania Department of Human Services (2026). COMPASS: Apply for and manage human services benefits online. Commonwealth of Pennsylvania. https://www.compass.dhs.pa.gov/home/#/.

### PS-060 — Federal District Court Review (Medicare amount in controversy)

- **What it is:** Official CMS page stating the annual Medicare judicial-review amount-in-controversy threshold.
- **What it can tell you:** $1,960 for calendar year 2026 and $2,000 for calendar year 2027 for Level 5 federal district court review.
- **What you can do with it:** Use to enforce the 2027 AIC cutover in Medicare appeal validation rules.
- **Best for:** Legal reviewers, appeals staff, auditors
- **APA 7th:** Centers for Medicare & Medicaid Services (2026). Federal District Court Review (Medicare amount in controversy). CMS. https://cms.gov/medicare/appeals-and-grievances/mmcag/fed.

### PS-061 — Third Level of Appeal: Decision by OMHA Administrative Law Judge

- **What it is:** Official CMS page stating the ALJ-level amount-in-controversy threshold.
- **What it can tell you:** $200 amount in controversy for 2026 and 2027 for Medicare Level 3 ALJ hearings.
- **What you can do with it:** Use to verify Level 3 ALJ AIC thresholds in 2027 rule engines.
- **Best for:** Legal reviewers, appeals staff, auditors
- **APA 7th:** Centers for Medicare & Medicaid Services (2026). Third Level of Appeal: Decision by OMHA Administrative Law Judge. CMS. https://cms.gov/Medicare/Appeals-and-Grievances/OrgMedFFSAppeals/OMHA-ALJ-Hearing.

