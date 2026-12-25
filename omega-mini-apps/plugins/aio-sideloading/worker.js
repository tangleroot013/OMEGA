// AiO Sideloading Guides & Resources — AntiGem plugin worker.
// Knowledge-only MCP tools: encodes the user's AiO guide (Pub: 30 Nov 2026,
// Edit: 15 Dec 2026, @th3g3ntl3mxn on Discord) as structured data.
// No browser automation, no host permissions, no network calls.

const METHODS = {
  enterprise: {
    name: 'Enterprise certificate method (NexStore recommended; Feather/Ksign alternative)',
    summary: 'Most convenient method: no weekly refresh, no PC needed for setup, apps live until the certificate expires. Slight blacklist risk; no JIT.',
    supported: 'All iOS versions (primary row for iOS 27+ and for all other versions not covered by TrollStore).',
    pros: [
      'No need to refresh apps.',
      'Apps stay alive as long as the certificate validity (usually a decent amount of time).',
      'Notifications work (not on all certs).',
      'PC not needed for setup.',
    ],
    cons: [
      'Slight chance of getting blacklisted (see sideload_troubleshoot "blacklisted").',
      'Using a VPN by default will override the DNS used, which could result in a blacklist.',
      'Cannot use alternative DNS profiles.',
      'JIT will not work (many emulators/game ports require it).',
      'No extra memory entitlement (e.g. GetMoreRam will not work).',
    ],
    warnings: [
      'Never change the DNS away from the installed profile on NexStore; never switch to Automatic or another DNS.',
      'Omega can remove a blacklist only below iOS 27; on iOS 27+ you must wait for a new leaked cert, reset the device, or switch method.',
      'If the app will not open ("Unable to Verify App") or crashes, that is expected: delete it and retry with the next cert until one works; delete before reinstalling.',
    ],
    usage_nexstore: [
      'Download Dynamic DNS (Dynamic DNS specifically — NexRevokeDNS will not work here) and install it from Settings → General → VPN and Device Management.',
      'Press back, return to VPN and Device Management, and confirm DNS is now the installed DNS. Never change it.',
      'Install NexStore (choose the one at the top; it does not matter that the cert is revoked).',
      'After it appears on the home screen, go to Settings → General → VPN and Device Management and trust the installed enterprise cert (may ask to restart on newer iOS).',
      'If NexStore does not open or crashes, delete it and try the next cert until one works.',
      'Open NexStore and enter the code from Dynamic DNS as instructed in the app.',
      'If installing your first IPA says no cert found: NexStore Settings → Certificates → import the same cert used to install NexStore.',
      'Add a source such as Alan\'s Gigantic Repo to install IPAs directly in-app.',
    ],
    usage_feather_ksign: [
      'Get NexRevokeDNS from NexSideloading (Dynamic DNS will not work here) and install the profile; confirm DNS is "use before installing".',
      'Install Feather or Ksign from NexSideloading (khoidvn is only a Ksign backup; never use his DNS — outdated. Avoid eSign: telemetry, closed source).',
      'Trust the developer app in Settings → General → VPN and Device Management (may ask to reboot); retry with the next cert if it does not open.',
      'Feather only: Settings → Installation → server type "Semi local" (not fully local); turn on PPQ protection and automatically install apps after signing.',
      'To install apps on Feather/Ksign: on the "during install" DNS → import IPA → Sign. Afterwards switch back to "use after install" DNS or risk a blacklist.',
      'Full cycle: Airplane mode → "before install" DNS → airplane mode off, install → Airplane mode → "use after install" DNS → airplane mode off.',
    ],
    comparison: { weekly_refresh: 'No', computer_needed: 'No', app_limit: 'Unlimited', notifications: 'Yes (not on all certs)', jit: 'No', vpn_dns: 'Not by default', validity: 'Until cert expiry', main_risk: 'Blacklist', best_for: 'Users who can accept the small risk for the rewards it has' },
  },
  sideinstaller: {
    name: 'SideInstaller → SideStore (iOS 27+)',
    summary: 'Install SideStore without a PC. Reliable if refreshed weekly; JIT works; push notifications do not.',
    supported: 'iOS 27+ (method to install SideStore without a PC).',
    pros: [
      'PC not required for setup.',
      'Reliable if refreshed weekly.',
      'LiveContainer has tweak injection.',
      'JIT works.',
      'Can use VPNs and custom DNS without issues.',
    ],
    cons: [
      'Your Apple account may get softbanned from sideloading with SideStore — use a burner account if possible.',
      'Apps must be refreshed once every week over Wi-Fi (cellular data will not work).',
      'Apple allows 3 apps (including SideStore) and max 10 App IDs on a free account; unlimited apps are possible via LiveContainer inside SideStore.',
      'Local notifications work, push notifications do not.',
      'Apps in LiveContainer feel less like traditional apps from the home screen.',
    ],
    warnings: ['Refresh LiveContainer through SideStore once a week or use a refresh shortcut.'],
    usage: [
      'Follow the SideInstaller/SideStore official guide.',
      'If SideStore has login issues, check the SideStore Discord support thread pinned messages first.',
      'Refresh weekly over Wi-Fi (or with a refresh shortcut).',
    ],
    comparison: { weekly_refresh: 'Yes', computer_needed: 'No (for initial setup)', app_limit: '3 apps/10 App IDs per week, but Unlimited with LiveContainer', notifications: 'No push notif.', jit: 'Yes', vpn_dns: 'Yes', validity: '7 days, resets on each refresh', main_risk: 'Account softban (very rare, not a big deal)', best_for: 'Reliability and not needing to have a PC for setup' },
  },
  sidestore_pc: {
    name: 'SideStore + LiveContainer (PC)',
    summary: 'SideStore installed with a PC, with LiveContainer for unlimited in-container apps. Reliable if refreshed weekly; JIT works.',
    supported: 'All other iOS versions (PC route); also the fallback for iOS 27+ if SideInstaller cannot be used.',
    pros: [
      'Very reliable if refreshed weekly.',
      'Can install unlimited apps inside LiveContainer.',
      'JIT works.',
      'Apps installed through LiveContainer feel a bit less like traditional apps (cosmetic tradeoff).',
    ],
    cons: [
      'Apps must be refreshed once every week over Wi-Fi (cellular data will not work).',
      'PC is required for setup/refreshing in this route.',
      'Apple account may get softbanned — use a burner account if possible.',
      'Local notifications work, push notifications do not.',
      'Free account limit: 3 apps / 10 App IDs (LiveContainer bypasses the app count, not the refresh).',
    ],
    warnings: ['You can use lara (iOS 17.0–18.7.1 and 26.0–26.0.1, excluding 18.7.2+ and 26.1+; no M5/A19 (Pro) devices regardless of version) to bypass the 3-app limit — it does not bypass the 7-day refresh and the 10-App-ID maximum still applies.'],
    usage: [
      'LocalDevVPN was removed from the App Store and SideStore has not updated its guide yet, so use WireGuard for refreshing: install WireGuard, download loopback.conf, tap + → Create from file or archive, pick it from Downloads, turn Loopback on.',
      'Then follow the SideStore installation guide and use the SS+LC nightly build in iLoader.',
      'If SideStore has login issues, check the Discord support thread pinned messages first.',
      'Refresh LiveContainer through SideStore weekly or with a refresh shortcut.',
    ],
    comparison: { weekly_refresh: 'Yes', computer_needed: 'Yes, for installation and refreshing', app_limit: '3 apps/10 App IDs per week, but Unlimited with LiveContainer', notifications: 'No push notif.', jit: 'Yes', vpn_dns: 'Yes', validity: '7 days, resets on each refresh', main_risk: 'Account softban (very rare) and needs a computer each week; no on-device refreshing', best_for: 'Reliability, and for users who have a computer and do not care about on-device refreshing' },
  },
  trollstore: {
    name: 'TrollStore',
    summary: 'Considered the holy grail of iOS sideloading for supported versions: unlimited apps forever, reliable, no refresh, notifications and JIT work.',
    supported: 'iOS 14–17, excluding 14.0b1, 16.7 final, and 17.0.1+. Only older iOS versions, so many current apps may not run.',
    pros: [
      'Unlimited apps and apps stay alive forever.',
      'Reliable. No need to refresh apps.',
      'Notifications work.',
      'JIT works.',
    ],
    cons: [
      'PC required for setup (not for all supported iOS versions).',
      'Only works on older iOS versions; a lot of apps will not work because they require a higher iOS version.',
    ],
    warnings: ['If you want a chance at TrollStore in the future, always stay on the lowest iOS version possible.'],
    usage: [
      'Follow the TrollStore installation guide; the method varies by iOS version.',
      'Resources named in the guide: TrollApps (app store for TrollStore), TrollDecrypt (IPA decryptor), Web Apps.',
    ],
    comparison: { weekly_refresh: 'No', computer_needed: 'Depends on iOS ver.', app_limit: 'Unlimited', notifications: 'Yes', jit: 'Yes', vpn_dns: 'Yes', validity: 'Permanent', main_risk: 'None', best_for: 'Compatible devices' },
  },
  sideloadly: {
    name: 'Sideloadly',
    summary: 'PC-based drag-and-drop sideloader; nothing else is installed on the device. Automatic refresh when the PC is on the same network or the device is plugged in (Sideloadly must be running).',
    supported: 'Broad range — works on iOS 7 and 8 unlike Impactor; installs 3 apps plus an additional App ID compared to SideStore.',
    pros: [
      'Can actually install 3 apps and gain an additional App ID compared to SideStore.',
      'Has an automatic refresh feature (same network, or device plugged into the PC).',
      'Works on very old iOS (7 and 8).',
    ],
    cons: [
      'Closed-source freeware. No Linux support.',
      'Needs a PC for installing new apps and for refreshing; Sideloadly should be running in the background.',
      'Apple account may get softbanned — use a burner account if possible.',
    ],
    warnings: ['Turn on automatic app refreshing in Sideloadly settings if you want that.'],
    usage: [
      'Download Sideloadly from their website.',
      'Enter your Apple ID (burner account if possible).',
      'Drag and drop an IPA and install.',
      'Enable automatic refreshing in Sideloadly settings if wanted.',
    ],
    comparison: { weekly_refresh: 'Yes (has auto refresh with caveats)', computer_needed: 'Yes, for installation and refreshing', app_limit: '3 apps/10 App IDs per week, but Unlimited with LiveContainer', notifications: 'No push notif.', jit: 'No (only works on certain JIT-specific PPQ certs)', vpn_dns: 'Yes', validity: '7 days, resets on each refresh', main_risk: 'Account softban — use a burner account', best_for: 'Reliability with a PC each week for refreshing; also very old iOS' },
  },
  paid_cert: {
    name: 'Paid certificates (PPQless preferred over PPQ)',
    summary: 'Paid certs are similar to enterprise certs but usually more reliable, at least for PPQless certs. Same no-refresh convenience; costs money.',
    supported: 'All versions for the enterprise-style convenience; PPQ certs are subject to Apple banwaves.',
    pros: [
      'PPQless certs are more reliable than free certs; they do not usually get revoked (though they can).',
      'Same pros as the enterprise cert method.',
      'No custom DNS needed.',
      'More entitlements (PPQless), though this rarely matters for an average user.',
      'PPQless certs can be cheap during offers (guide observed ~$2, normally ~$7–15).',
    ],
    cons: [
      'PPQ certs are not reliable: Apple banwaves revoke them (e.g. Krava Sign). Not worth it, per the guide.',
      'You may have to deal with provider staff/support policies.',
      'Some providers force their own closed-source signers and refuse replacement/support with other signers (Feather/Ksign etc.).',
      'You are paying for something that can be free; enterprise certs with proper DNS are rarely blacklisted.',
    ],
    warnings: ['Consider a paid PPQless cert if you have been revoked/blacklisted and are on iOS 27+ and do not want to wait for a newly leaked cert (Omega does not work on 27+).'],
    usage: [
      'Choose a PPQless cert; avoid PPQ certs.',
      'Confirm the provider allows your preferred signer before paying.',
      'Install/sign apps as with the enterprise method, without the custom DNS profile.',
    ],
    comparison: { weekly_refresh: 'No', computer_needed: 'No', app_limit: 'Unlimited', notifications: 'Yes', jit: 'No (only certain JIT-specific PPQ certs)', vpn_dns: 'Yes', validity: 'Usually 1 year', main_risk: 'Costs money; PPQ banwaves', best_for: 'People who want reliable Wi-Fi sideloading with enterprise-style rewards (see FAQ)' },
  },
};

const VERSION_MATRIX = [
  { ios: 'iOS 27+', order: ['SideInstaller', 'Enterprise cert method', 'SideStore (PC)', 'Sideloadly'] },
  { ios: 'iOS 14–17 (excluding 14.0b1, 16.7 final, 17.0.1+)', order: ['TrollStore', 'Enterprise cert method', 'SideStore (PC)', 'Sideloadly'] },
  { ios: 'All other iOS versions', order: ['Enterprise cert method', 'SideStore (PC)', 'Sideloadly'] },
];

const FAQ = {
  blacklist_meaning: {
    answer: 'It means Apple caught you sideloading with enterprise certs it blocked, so those revoked certs no longer work for you (signed certs still can). With proper DNS use it is uncommon, but DNS leaks can happen (rare; e.g. reboots or Wi-Fi/cellular switches). If blacklisted below iOS 27, Omega can remove it; on iOS 27+ wait for a new leaked signed cert (usually 1–2 per month), reset the device, or switch method.',
  },
  enterprise_how_dns_works: {
    answer: 'Apple gives enterprise certs to companies for building/testing apps; leaked certs work on all devices (even blacklisted ones) but Apple blocks them within days. The DNS profile prevents Apple\'s server-side revocation/blacklist checks, which is why those certs keep working with the DNS. Which cert works varies by device — try them until one works.',
  },
  revoked_certs_work: {
    answer: 'Yes, with the proper DNS revoked certs can work, but not all certs work on every device: delete the app and try the next cert until one works.',
  },
  paid_certs: {
    answer: 'Paid certs are like enterprise certs but usually more reliable (PPQless). Pros: rarely revoked, same enterprise conveniences, no custom DNS, more entitlements, sometimes ~$2 on offer (normally ~$7–15). Cons: PPQ certs face Apple banwaves (e.g. Krava Sign) and are not recommended; some providers force closed-source signers and refuse support/replacement otherwise; it duplicates what free enterprise certs do when DNS is used correctly. Consider PPQless paid certs after revoke/blacklist on iOS 27+ when Omega is unavailable.',
  },
  refreshing: {
    answer: 'With a free Apple account Apple signs apps with a 7-day certificate; "refreshing" resets validity to 7 days. Refresh in SideStore via the WireGuard loopback setup, or use a refresh shortcut. Without refreshing apps become unavailable after 7 days and setup must be repeated — but apps are not gone after reinstalling SideStore.',
  },
  jit: {
    answer: 'JIT lets an app write and run new code while open; Apple blocks it for security. Emulators and some game ports need it for speed. Sideloaded apps can get JIT via apps like Stikdebug. JIT does not work on enterprise certs.',
  },
  local_vs_push_notifications: {
    answer: 'Local notifications are created by the app on-device, work offline, and need no server. Push notifications are sent from a server, so a new message can alert you when the app is closed. SideStore/LiveContainer and SideInstaller give local notifications only, no push.',
  },
  tweak_injection: {
    answer: 'Tweak injection adds a tweak to an app to modify it (e.g. EeveeSpotify). Tweaks usually come pre-injected in tweaked IPAs. LiveContainer supports tweak injection inside SideStore.',
  },
  jailbreak: {
    answer: 'The guide points to ios.cfw.guide for jailbreak information. This plugin does not provide jailbreak instructions itself.',
  },
  ipa_sources_safety: {
    answer: 'IPAs are not automatically safe even though iOS apps run sandboxed; they can be malicious. Stick to sources listed in fmhy (the guide\'s pointer) and named repos such as Alan\'s Gigantic Repo. Other starting points named in the guide: TrollApps/TrollDecrypt for TrollStore.',
  },
  lara_and_app_limits: {
    answer: 'Free Apple accounts: 3 sideloaded apps (including SideStore) and max 10 App IDs per week. LiveContainer inside SideStore bypasses the 3-app limit (unlimited in-container apps). lara bypasses the 3-app limit on iOS 17.0–18.7.1 and 26.0–26.0.1 (excluding 18.7.2+ and 26.1+; no M5/A19 (Pro) devices on any version) but not the 7-day refresh or the 10-App-ID maximum.',
  },
};

const TROUBLESHOOT = {
  blacklisted: {
    causes: ['DNS not used properly: changed to Automatic/another DNS', 'Outdated or bad DNS profile', 'Rare DNS leak (reboot, Wi-Fi/cellular switch)'],
    fix: [
      'iOS 27+: wait for a new signed cert to leak (usually 1–2 per month), reinstall with the same DNS; or reset the device / switch to an alternative method.',
      'Below iOS 27: use Omega to remove the blacklist and keep your apps; set the DNS properly this time.',
    ],
  },
  unable_to_verify_or_crash: {
    causes: ['That cert does not work on this device (expected in the enterprise method)'],
    fix: ['Delete the app completely, then reinstall with the next cert. Repeat until one works; always delete before reinstalling.'],
  },
  no_cert_found_in_nexstore: {
    causes: ['NexStore was installed with a cert it has not imported'],
    fix: ['NexStore Settings → Certificates → import the same cert used for installing NexStore, then install the IPA again.'],
  },
  feather_ksign_dns_cycle: {
    causes: ['Installing while on the "use after install" DNS, or staying on "before install" DNS after installing'],
    fix: [
      'Airplane mode → switch to "before install" DNS → airplane mode off → install app → Airplane mode → switch to "use after install" DNS → airplane mode off.',
      'Leaving the wrong DNS active after install risks a blacklist.',
    ],
  },
  sidestore_login_issues: {
    causes: ['SideStore has had recurring login issues (noted in the guide)'],
    fix: ['Check the SideStore Discord support thread pinned messages first; only ask for support if your error is not listed there (unlikely).'],
  },
  wireguard_refresh: {
    causes: ['LocalDevVPN was removed from the App Store and SideStore\'s guide is not updated yet'],
    fix: [
      'Install WireGuard; download loopback.conf.',
      'In WireGuard tap + → Create from file or archive → pick loopback.conf from Downloads → turn Loopback on.',
      'Then refresh in SideStore (refreshing needs Wi-Fi, not cellular).',
    ],
  },
  apps_expired_after_7_days: {
    causes: ['Free-account 7-day certificate expired without refreshing'],
    fix: [
      'Refresh in SideStore (WireGuard loopback setup or a refresh shortcut) over Wi-Fi.',
      'Refreshing resets validity to 7 days. Apps are not gone after reinstalling SideStore; setup may need repeating.',
      'Alternatively switch to a no-refresh method (Enterprise/TrollStore/paid cert) if weekly refreshing is not acceptable.',
    ],
  },
};

function text(value) {
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] };
}
function fail(error, extra = {}) {
  return { isError: true, content: [{ type: 'text', text: JSON.stringify({ success: false, error, ...extra }, null, 2) }] };
}
function enumArg(value, allowed, label) {
  if (typeof value !== 'string' || !allowed.includes(value)) return fail(`Invalid or missing ${label}: ${JSON.stringify(value)}. Expected one of: ${allowed.join(', ')}.`, { valid_values: allowed });
  return null;
}
function parseVersion(raw) {
  if (typeof raw !== 'string' || !/^\d+(\.\d+){0,2}(b\d+)?$/.test(raw.trim())) return null;
  const s = raw.trim();
  const beta = /b(\d+)$/.exec(s);
  const nums = s.replace(/b\d+$/, '').split('.').map(Number);
  while (nums.length < 3) nums.push(0);
  return { raw: s, major: nums[0], minor: nums[1], patch: nums[2], beta: beta ? Number(beta[1]) : null };
}
function trollstoreCheck(v) {
  if (v.major === 14 && v.minor === 0 && v.beta === 1) return { eligible: false, reason: '14.0b1 is explicitly excluded' };
  if (v.major < 14 || v.major > 17) return { eligible: false, reason: `iOS ${v.raw} is outside 14–17` };
  if (v.major === 16 && v.minor === 7) return { eligible: false, reason: '16.7 final is explicitly excluded' };
  if (v.major === 17 && (v.minor > 0 || v.patch >= 1)) return { eligible: false, reason: '17.0.1+ is explicitly excluded' };
  return { eligible: true, reason: `iOS ${v.raw} is within 14–17 without hitting an exclusion` };
}
function laraCheck(v) {
  const ge = (a, b) => a[0] !== b[0] ? a[0] > b[0] : (a[1] !== b[1] ? a[1] > b[1] : a[2] >= b[2]);
  const le = (a, b) => a[0] !== b[0] ? a[0] < b[0] : (a[1] !== b[1] ? a[1] < b[1] : a[2] <= b[2]);
  const t = [v.major, v.minor, v.patch];
  const inA = ge(t, [17, 0, 0]) && le(t, [18, 7, 1]);
  const inB = ge(t, [26, 0, 0]) && le(t, [26, 0, 1]);
  return inA || inB;
}

function recommend(args = {}) {
  const { ios_version, needs_jit, needs_push_notifications, has_pc, can_refresh_weekly, accepts_blacklist_risk } = args;
  for (const [k, v] of Object.entries({ needs_jit, needs_push_notifications, has_pc, can_refresh_weekly, accepts_blacklist_risk })) {
    if (v !== undefined && typeof v !== 'boolean') return fail(`${k} must be a boolean when provided.`);
  }
  let version = null;
  if (ios_version !== undefined) {
    version = parseVersion(ios_version);
    if (!version) return fail(`Invalid ios_version: ${JSON.stringify(ios_version)}. Use e.g. "17.0", "26.0.1", "18.7.2", "14.0b1".`, { example: '17.0' });
  }
  const troll = version ? trollstoreCheck(version) : null;
  const is27plus = version ? version.major >= 27 : false;
  const picks = [], excluded = [];
  const push = (id, why) => picks.push({ method: id, name: METHODS[id].name, why });
  const exclude = (id, why) => excluded.push({ method: id, why });

  if (version && troll.eligible && needs_jit !== false) push('trollstore', `Best fit: ${troll.reason}; permanent, unlimited, JIT and push notifications work (${METHODS.trollstore.comparison.main_risk} main risk). Caveat: old iOS may not run current apps.`);
  if (version && !troll.eligible) exclude('trollstore', troll.reason);

  if (needs_jit === true) {
    exclude('enterprise', 'JIT does not work on enterprise certs');
    exclude('paid_cert', 'JIT only on certain JIT-specific PPQ certs, which the guide advises against');
  }
  if (needs_push_notifications === true) {
    exclude('sideinstaller', 'Local notifications only, no push');
    exclude('sidestore_pc', 'Local notifications only, no push');
    if (!troll?.eligible) exclude('sideloadly', 'No push notifications');
  }
  if (has_pc === false) {
    exclude('sidestore_pc', 'Needs a PC');
    exclude('sideloadly', 'Needs a PC for installing and refreshing');
  }
  if (can_refresh_weekly === false) {
    exclude('sideinstaller', 'Needs a weekly (Wi-Fi) refresh');
    exclude('sidestore_pc', 'Needs a weekly (Wi-Fi) refresh');
    exclude('sideloadly', 'Needs weekly refreshing (auto-refresh still needs the PC app running)');
  }
  if (accepts_blacklist_risk === false) exclude('enterprise', 'Enterprise method carries a slight blacklist risk');

  const alreadyExcluded = id => excluded.some(e => e.method === id);
  const alreadyPicked = id => picks.some(p => p.method === id);

  if (version && is27plus && !alreadyExcluded('sideinstaller') && !alreadyPicked('sideinstaller')) {
    push('sideinstaller', 'iOS 27+ route to SideStore without a PC; JIT works; refresh weekly over Wi-Fi. (Omega does not work on iOS 27+.)');
  }
  if (needs_jit !== true && accepts_blacklist_risk !== false && !alreadyExcluded('enterprise') && !alreadyPicked('enterprise')) {
    if (version && troll?.eligible) push('enterprise', 'No-refresh alternative if TrollStore setup (PC) is not possible on this version; accept the slight blacklist risk and no JIT.');
    else push('enterprise', 'No weekly refresh, no PC for setup, notifications work (not on all certs). Accept the slight blacklist risk; no JIT; stick to the DNS profile.');
  }
  if (can_refresh_weekly !== false && has_pc !== false && !alreadyExcluded('sidestore_pc') && !alreadyPicked('sidestore_pc')) {
    push('sidestore_pc', 'Most reliable refreshing route with a PC; JIT works; LiveContainer gives unlimited in-container apps. Use a burner Apple ID (possible softban).' + (version && laraCheck(version) ? ' lara can bypass the 3-app limit on this version (not the 7-day refresh or 10-App-ID cap).' : ''));
  }
  if (has_pc === true && can_refresh_weekly !== false && !alreadyExcluded('sideloadly') && !alreadyPicked('sideloadly')) {
    push('sideloadly', 'PC drag-and-drop alternative with auto-refresh while Sideloadly runs on the same network/plugged in; also the route for very old iOS (7/8). Closed-source, no Linux.');
  }
  if (needs_jit !== true && !alreadyExcluded('paid_cert') && !alreadyPicked('paid_cert')) {
    push('paid_cert', 'Enterprise-style convenience without custom DNS; usually ~1-year validity. Costs money; prefer PPQless, avoid PPQ (banwaves).');
  }

  const questions = [];
  if (!version) questions.push('What is the exact iOS version (e.g. 17.0, 26.0.1)? TrollStore eligibility and the iOS 27+ rules depend on it.');
  if (needs_jit === undefined) questions.push('Do you need JIT (emulators/game ports)? Enterprise certs cannot provide it.');
  if (needs_push_notifications === undefined) questions.push('Do you need push notifications? SideStore/LiveContainer only gives local notifications.');
  if (has_pc === undefined) questions.push('Do you have a PC available for setup/refreshing?');
  if (can_refresh_weekly === undefined) questions.push('Can you refresh over Wi-Fi every week? Free-account certs last 7 days.');
  if (accepts_blacklist_risk === undefined) questions.push('Is the slight enterprise-cert blacklist risk acceptable? (Proper DNS use keeps it rare.)');

  return text({
    success: true,
    input: args,
    version_analysis: version ? { parsed: version, trollstore: troll, is_ios_27_plus: is27plus, lara_bypasses_3_app_limit: laraCheck(version) } : null,
    version_matrix: VERSION_MATRIX,
    recommendations: picks,
    excluded: excluded,
    questions_to_ask_if_missing: questions,
    note: 'Recommendations encode the AiO guide matrix. Always warn about burner Apple IDs for SideStore/Sideloadly, weekly Wi-Fi refreshing, and IPA safety. Do not invent download URLs; point to the guide\'s linked official pages.',
  });
}

async function execute(tool, args = {}) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return fail('arguments must be an object');
  switch (tool) {
    case 'sideload_recommend': return recommend(args);
    case 'sideload_get_method': {
      const bad = enumArg(args.method, Object.keys(METHODS), 'method');
      if (bad) return bad;
      return text({ success: true, ...{ id: args.method }, ...METHODS[args.method] });
    }
    case 'sideload_compare': {
      let ids = Object.keys(METHODS);
      if (args.methods !== undefined) {
        if (!Array.isArray(args.methods) || args.methods.length === 0 || args.methods.some(m => !METHODS[m])) return fail(`methods must be a non-empty array subset of: ${Object.keys(METHODS).join(', ')}.`);
        ids = [...new Set(args.methods)];
      }
      const rows = ids.map(id => ({ method: id, name: METHODS[id].name, ...METHODS[id].comparison }));
      return text({ success: true, columns: ['weekly_refresh', 'computer_needed', 'app_limit', 'notifications', 'jit', 'vpn_dns', 'validity', 'main_risk', 'best_for'], rows, matrix_by_ios_version: VERSION_MATRIX });
    }
    case 'sideload_faq': {
      if (args.topic === undefined) return text({ success: true, topics: Object.keys(FAQ), hint: 'Call again with one topic for its answer.' });
      const bad = enumArg(args.topic, Object.keys(FAQ), 'topic');
      if (bad) return bad;
      return text({ success: true, topic: args.topic, answer: FAQ[args.topic].answer });
    }
    case 'sideload_troubleshoot': {
      const bad = enumArg(args.issue, Object.keys(TROUBLESHOOT), 'issue');
      if (bad) return bad;
      return text({ success: true, issue: args.issue, ...TROUBLESHOOT[args.issue] });
    }
    case 'sideload_versions_matrix': return text({ success: true, matrix: VERSION_MATRIX, methods: Object.fromEntries(Object.entries(METHODS).map(([k, v]) => [k, { name: v.name, supported: v.supported }])) });
    default: return fail(`Unknown tool: ${tool}`, { valid_tools: ['sideload_recommend', 'sideload_get_method', 'sideload_compare', 'sideload_faq', 'sideload_troubleshoot', 'sideload_versions_matrix'] });
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'mcp_tool_call') return;
  execute(message.tool, message.args || {}).then(sendResponse, error => sendResponse(fail(String(error?.message || error))));
  return true;
});
