# Linux Listening Socket Forensics Runbook

As of December 25, 2026 (compiled for the bilbywilby daily GitHub briefing)

Read-only triage of listening TCP/UDP sockets, bound addresses, and owning processes using
`ss` (iproute2, Netlink `SOCK_DIAG`) [1][2], cross-referenced with `/proc/net/*` and
`/proc/<PID>/fd` socket inodes when Netlink or permissions hide PIDs [3][4], and checked
against network namespace, VRF, and interface-binding boundaries [5][6][7].

**Environment note (verified 2026-12-25 on the current Android/AntiGem container):**
`/system/bin/ss -tulnpe` fails with `Cannot open netlink socket: Permission denied`, `sudo`
reports `No superuser binary detected`, and `/proc/net/{tcp,tcp6,udp,udp6}` return
`Permission denied`. The commands below therefore target a standard Linux host with root or
sufficient capabilities (`CAP_NET_ADMIN` for Netlink diag, `CAP_SYS_PTRACE` for process
attribution); no live listener inventory is claimed from the restricted container.

All technical assertions carry inline numbered citations `[n]` resolving to primary
documentation in **Sources** below.

## 1. Primary Socket & Process Inventory (`ss`)

`ss` queries the kernel directly over Netlink (`NETLINK_SOCK_DIAG` / `sock_diag`), avoiding
`/proc` text-parsing lag and the per-PID fd scans used by legacy `netstat` [1][2].

```sh
sudo ss -tulnpe
```

| Flag | Effect | Basis |
|---|---|---|
| `-t` / `-u` | TCP and UDP sockets | [1] |
| `-l` | Listening sockets (and unbound UDP sockets able to receive datagrams) | [1] |
| `-n` | Numeric addresses and ports (no DNS/service-name stalls) | [1] |
| `-p` | Owning process (`users:(("name",pid=...,fd=...))`) | [1] |
| `-e` | Extra socket context: `uid:<uid> ino:<inode> sk:<cookie>` | [1] |

## 2. Step-by-Step Forensic Triage & Discrepancy Checks

### 2.1 Deterministic Listener Snapshot With Exposure and Ownership

```sh
sudo ss -H -tulnpe | LC_ALL=C sort -k5,5 -k1,1 > /tmp/listeners.snap
```

`LC_ALL=C` sort keeps byte-ordered diffs stable across runs [1]. Verification: command exits 0
and lists bound tuples. Flag any `0.0.0.0:*`, `[::]:*`, or unexpected `uid:` listeners outside
the known-good baseline; compare with `diff -u /tmp/listeners.baseline /tmp/listeners.snap`.

### 2.2 Kernel Socket Tables and Inode-to-PID Mapping

When `users:` is blank (restricted `CAP_SYS_PTRACE`, or a non-init namespace), resolve the
socket inode from `ss -tulne` (`ino:<inode>`) against `/proc/[0-9]*/fd` symlinks
`socket:[<ino>]` [1][3][4]:

```sh
awk 'NR>1 {print $2, $3, $10}' /proc/net/tcp /proc/net/tcp6 /proc/net/udp /proc/net/udp6 2>/dev/null | head -n 40
sudo find /proc/[0-9]*/fd -lname 'socket:\[*' -printf '%p %l\n' 2>/dev/null | head -n 40
```

`/proc/net/tcp`, `/proc/net/tcp6`, `/proc/net/udp`, and `/proc/net/udp6` expose kernel socket
tables with local/remote hex address:port pairs and inode numbers [3][4]. Verification: a
matching `socket:[<ino>]` symlink ties an unattributed listener to its owning PID, executable
(`/proc/<PID>/exe`), and network namespace (`/proc/<PID>/ns/net`) [4].

### 2.3 Namespace, VRF, and Interface-Binding Context

A listener may be scoped to a VRF, a network namespace, or a `SO_BINDTODEVICE` interface
rather than the global routing table [5][6][7]:

```sh
ip vrf show 2>/dev/null || true
ls -la /proc/[0-9]*/ns/net 2>/dev/null | awk '{print $9, $11}' | sort -u -k2 | head -n 30
```

Verification: distinct network namespaces or VRFs are accounted for before concluding a port
is unused or globally exposed; network namespaces isolate network devices, protocol stacks,
routing tables, and `/proc/net` [5][6]. `ip -netns <NETNS>` and `ip vrf exec <VRF>` allow
per-namespace/per-VRF inspection [6][8].

## 3. Common Edge Cases & Pitfalls

| Edge case | Why it matters | Source |
|---|---|---|
| Dual-stack `IPV6_V6ONLY=0` | A single `[::]:PORT` socket can accept IPv4-mapped traffic (`::ffff:127.0.0.1`), so IPv4-only scans miss exposure; `BindIPv6Only=` controls this for systemd-activated sockets | [9][10] |
| UDP `UNCONN` semantics | Connectionless UDP sockets appear in `UNCONN` rather than `LISTEN`; `-ul` surfaces them | [1][11] |
| `SO_BINDTODEVICE` | Interface-bound sockets can be reachable only via that interface; `BindToDevice=` sets it in systemd units | [7][10] |
| Socket-activated units | systemd may hold the listening fd until first connection; pair `ss` with `systemctl list-sockets --no-pager` and `systemd.socket(5)` during persistence reviews | [1][10][12] |
| VRF / netns scoping | Different VRFs and namespaces can bind the same port independently | [5][6][8] |

## 4. Baseline Diff & Containment Hygiene

1. Capture a golden snapshot (`/tmp/listeners.baseline`) on a known-good, post-patch host.
2. Diff byte-sorted snapshots with `diff -u` rather than relying on memory [1].
3. Preserve forensic copies (`ss -tulnpe`, matching `/proc/<PID>/fd` links, `systemctl status`)
   before disabling or quarantining an unexpected listener.
4. Re-run `ss -H -tulnpe` and `systemctl list-sockets --no-pager` after reload to confirm no
   lingering listener remains.

## 5. Sources (verified 2026-12-25)

| # | Title | Publisher | URL |
|---|---|---|---|
| [1] | `ss(8)` — Linux manual page (iproute2: `-t`, `-u`, `-l`, `-n`, `-p`, `-e`, `uid:`/`ino:`/`sk:`) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man8/ss.8.html |
| [2] | `sock_diag(7)` — Linux manual page (`NETLINK_SOCK_DIAG` kernel socket inspection) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man7/sock_diag.7.html |
| [3] | `proc_net_tcp` — `/proc/net/tcp` and `/proc/net/tcp6` kernel documentation | kernel.org | https://docs.kernel.org/networking/proc_net_tcp.html |
| [4] | `proc_pid_net(5)` — Linux manual page (`/proc/[pid]/net`, `socket:[inode]` fd links) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man5/proc_pid_net.5.html |
| [5] | `network_namespaces(7)` — Linux manual page (isolated devices, stacks, routing, firewall, `/proc/net`) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man7/network_namespaces.7.html |
| [6] | `ip(8)` — Linux manual page (`ip -netns`) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man8/ip.8.html |
| [7] | `socket(7)` — Linux manual page (`SO_BINDTODEVICE`) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man7/socket.7.html |
| [8] | `ip-vrf(8)` — Linux manual page (`ip vrf show`, `ip vrf exec`) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man8/ip-vrf.8.html |
| [9] | `ipv6(7)` — Linux manual page (`IPV6_V6ONLY`) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man7/ipv6.7.html |
| [10] | `systemd.socket(5)` — freedesktop.org (`BindIPv6Only=`, `BindToDevice=`, socket activation) | freedesktop.org | https://www.freedesktop.org/software/systemd/man/latest/systemd.socket.html |
| [11] | `udp(7)` — Linux manual page (connectionless UDP datagram service) | man7.org / Linux man-pages | https://man7.org/linux/man-pages/man7/udp.7.html |
| [12] | `systemctl(1)` — freedesktop.org (`list-sockets`) | freedesktop.org | https://www.freedesktop.org/software/systemd/man/latest/systemctl.html |

## 6. Repository Layout

```
bilbywilby/bilbywilby-mini-apps/
├── briefings/pa-health-public/
│   ├── 2026-12-25.md
│   └── latest.md
├── briefings/linux-socket-forensics/
│   ├── 2026-12-25.md
│   └── latest.md
└── MANIFEST.sha256
```
