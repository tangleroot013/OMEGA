// IronFox Companion — companion deck for the IronFox browser
// (org.ironfoxoss.ironfox: Firefox Fenix UI on GeckoView; measured from the
// APK: libxul/NSS engine libs, WebExtensionController, Tracking Protection
// settings + suspected-fingerprinters list, 5 bundled extensions under
// assets/extensions/, 13 per-region search-suggestion domains).
// A WebView cannot be a Gecko browser, so this deck is the companion:
// launch board (system-browser handoff), privacy checklist with live score,
// bundled-extension catalog + personal shortlist. Offline, no permissions.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const QUICK_LINKS = [
  { name: 'DuckDuckGo', url: 'https://duckduckgo.com', desc: 'Private search default-friendly.' },
  { name: 'Startpage', url: 'https://www.startpage.com', desc: 'Anonymous Google results.' },
  { name: 'Wikipedia', url: 'https://www.wikipedia.org', desc: 'The free encyclopedia.' },
  { name: 'MDN Web Docs', url: 'https://developer.mozilla.org', desc: 'Firefox/Gecko developer docs.' },
  { name: 'adminForge status', url: 'https://status.adminforge.de', desc: 'Companion server status (pair with its Deck).' },
  { name: 'EFF', url: 'https://www.eff.org', desc: 'Electronic Frontier Foundation — privacy guides.' },
  { name: 'Cover Your Tracks', url: 'https://coveryourtracks.eff.org', desc: 'EFF fingerprinting test — check what sites see.' },
  { name: 'Firefox Add-ons', url: 'https://addons.mozilla.org/firefox/', desc: 'Extension gallery the browser installs from.' },
];
export const REGIONS = ['br', 'ca', 'de', 'fr', 'gb', 'global', 'hk', 'id', 'pl', 'ru', 'sg', 'tw', 'us'];
export const BUNDLED_EXTENSIONS = [
  { id: 'browser-icons', name: 'Browser Icons', desc: 'Bundled icon set shipped in assets/extensions/browser-icons.' },
  { id: 'cursor', name: 'Cursor', desc: 'Custom cursor extension (content + settings pages bundled).' },
  { id: 'fxawebchannel', name: 'FxA WebChannel', desc: 'Firefox Accounts web-channel bridge for sync sign-in.' },
  { id: 'readerview', name: 'Reader View', desc: 'Readability-based reader mode (JSDOMParser bundled).' },
  { id: 'webcompat', name: 'Web Compatibility', desc: 'WebCompat reporting for broken sites.' },
];
export const PRIVACY_ITEMS = [
  { id: 'etp-strict', label: 'Enhanced Tracking Protection: Strict', desc: 'Settings → Privacy — blocks trackers, cookies and fingerprinters beyond Standard.', points: 25, defaultOn: true },
  { id: 'fingerprint-block', label: 'Block suspected fingerprinters', desc: 'IronFox ships a suspected-fingerprinters list; keep its blocking enabled.', points: 20, defaultOn: true },
  { id: 'third-party-cookies', label: 'Block third-party cookies', desc: 'Privacy → Cookies: reject cross-site tracking cookies.', points: 15, defaultOn: true },
  { id: 'telemetry-off', label: 'Telemetry / data sharing off', desc: 'IronFox strips upstream telemetry — verify the data toggles stay off.', points: 15, defaultOn: true },
  { id: 'https-only', label: 'HTTPS-Only mode on', desc: 'Upgrade insecure navigations automatically.', points: 10, defaultOn: true },
  { id: 'resist-fingerprinting', label: 'Resist Fingerprinting (RFP)', desc: 'about:config privacy.resistFingerprinting — strongest anti-tracking, may break some sites.', points: 10, defaultOn: false },
  { id: 'clear-on-exit', label: 'Clear browsing data on exit', desc: 'Optional scorched-earth: wipe history/cookies when the browser closes.', points: 5, defaultOn: false },
];
export function defaultPrivacyState() {
  const s = {};
  for (const it of PRIVACY_ITEMS) s[it.id] = !!it.defaultOn;
  return s;
}
export function scorePrivacy(state) {
  const max = PRIVACY_ITEMS.reduce((sum, it) => sum + it.points, 0);
  const score = PRIVACY_ITEMS.reduce((sum, it) => sum + (state && state[it.id] ? it.points : 0), 0);
  const pct = max ? Math.round((score / max) * 100) : 0;
  return { score, max, pct, grade: gradeFor(pct) };
}
export function gradeFor(pct) {
  const p = Math.trunc(Number(pct) || 0);
  if (p >= 90) return 'Hardened';
  if (p >= 70) return 'Strong';
  if (p >= 45) return 'Balanced';
  return 'Exposed-ish';
}
export function validateShortlistEntry(name, url) {
  const issues = [];
  if (!String(name || '').trim()) issues.push('Give the extension a name.');
  const u = String(url || '').trim();
  if (u && !/^https?:\/\//i.test(u)) issues.push('URL must start with http:// or https:// (or leave it blank).');
  return issues;
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what = 'Copied') {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('copy unavailable');
    AG?.device?.haptic?.('success');
    toast(what);
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — long-press the text to select it manually');
  }
}
async function openExternal(url) {
  try {
    if (AG?.device && typeof AG.device.openUrl === 'function') { await AG.device.openUrl(url); toast('Opening…'); return; }
    if (AG?.device && typeof AG.device.open === 'function') { await AG.device.open(url); toast('Opening…'); return; }
  } catch (e) { /* fall through to clipboard */ }
  await copyText(url, 'Link copied — paste in your browser');
}
function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }

function init() {
  let privState = storage.get('ifxPrivacy', null) || defaultPrivacyState();
  let shortlist = storage.get('ifxShortlist', []) || [];
  let currentTab = 'launch';

  function renderLinks() {
    const wrap = el('linkList');
    wrap.innerHTML = '';
    for (const l of QUICK_LINKS) {
      const row = document.createElement('div'); row.className = 'link-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = l.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = l.desc + ' · ' + l.url;
      txt.append(strong, sub);
      const actions = document.createElement('span'); actions.className = 'lib-actions';
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'ag-btn ag-btn-tonal'; open.textContent = 'Open';
      open.addEventListener('click', () => { openExternal(l.url); });
      actions.appendChild(open);
      row.append(txt, actions);
      wrap.appendChild(row);
    }
  }
  function renderRegions() {
    const wrap = el('regionRow');
    wrap.innerHTML = '';
    for (const r of REGIONS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ag-btn ag-btn-tonal'; b.textContent = r;
      b.addEventListener('click', () => {
        el('regionNote').textContent = `Region "${r}": in IronFox this selects that region's search-suggestion domain (Settings → Search). Bundled regions: ${REGIONS.join(' · ')}`;
        AG?.device?.haptic?.('selection');
      });
      wrap.appendChild(b);
    }
  }

  function renderPrivacy() {
    const wrap = el('privList');
    wrap.innerHTML = '';
    for (const it of PRIVACY_ITEMS) {
      const row = document.createElement('label'); row.className = 'priv-row';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.checked = !!privState[it.id];
      box.addEventListener('change', () => {
        privState[it.id] = box.checked;
        storage.set('ifxPrivacy', privState);
        renderPrivacyScore();
        AG?.device?.haptic?.('selection');
      });
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = it.label;
      const desc = document.createElement('span'); desc.className = 'desc'; desc.textContent = it.desc;
      txt.append(strong, desc);
      const pts = document.createElement('span'); pts.className = 'pts'; pts.textContent = '+' + it.points;
      row.append(box, txt, pts);
      wrap.appendChild(row);
    }
    renderPrivacyScore();
  }
  function renderPrivacyScore() {
    const s = scorePrivacy(privState);
    el('privScore').textContent = `${s.score}/${s.max} (${s.pct}%)`;
    el('privGrade').textContent = s.grade;
    el('privBar').style.width = s.pct + '%';
  }
  el('privResetBtn').addEventListener('click', () => {
    privState = defaultPrivacyState();
    storage.set('ifxPrivacy', privState);
    renderPrivacy();
    el('privMsg').textContent = 'IronFox-ish defaults restored (Strict ETP on, RFP + clear-on-exit off).';
    toast('Defaults restored');
  });

  function renderExtensions() {
    const wrap = el('extList');
    wrap.innerHTML = '';
    for (const x of BUNDLED_EXTENSIONS) {
      const row = document.createElement('div'); row.className = 'ext-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = x.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = x.desc;
      txt.append(strong, sub);
      row.append(txt, badgeBundled());
      wrap.appendChild(row);
    }
    function badgeBundled() {
      const b = document.createElement('span'); b.className = 'ag-badge ag-badge-primary'; b.textContent = 'BUNDLED'; return b;
    }
  }
  function renderShortlist() {
    const wrap = el('extMineList');
    wrap.innerHTML = '';
    for (const x of shortlist) {
      const row = document.createElement('div'); row.className = 'mine-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = x.name;
      if (x.url) {
        const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = x.url;
        txt.append(strong, sub);
      } else txt.appendChild(strong);
      const actions = document.createElement('span'); actions.className = 'lib-actions';
      if (x.url) {
        const open = document.createElement('button');
        open.type = 'button'; open.className = 'ag-btn ag-btn-tonal'; open.textContent = 'Open';
        open.addEventListener('click', () => { openExternal(x.url); });
        actions.appendChild(open);
      }
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove from shortlist');
      del.addEventListener('click', () => {
        shortlist = shortlist.filter(y => y.id !== x.id);
        storage.set('ifxShortlist', shortlist);
        renderShortlist();
      });
      actions.appendChild(del);
      row.append(txt, actions);
      wrap.appendChild(row);
    }
    el('extMineEmpty').hidden = shortlist.length > 0;
  }
  el('extAddBtn').addEventListener('click', () => {
    const msg = el('extMsg');
    const name = el('extName').value.trim();
    const url = el('extUrl').value.trim();
    const issues = validateShortlistEntry(name, url);
    if (issues.length) { msg.textContent = issues.join(' '); msg.classList.remove('ok'); return; }
    if (shortlist.some(x => x.name.toLowerCase() === name.toLowerCase())) { msg.textContent = '"' + name + '" is already shortlisted.'; msg.classList.remove('ok'); return; }
    shortlist.unshift({ id: uid('ext'), name, url });
    storage.set('ifxShortlist', shortlist);
    el('extName').value = ''; el('extUrl').value = '';
    msg.textContent = 'Shortlisted: ' + name;
    msg.classList.add('ok');
    renderShortlist();
    AG?.device?.haptic?.('success');
  });

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(pn => { pn.hidden = pn.id !== `tab-${tab}`; });
    document.querySelectorAll('.ag-navbar-item').forEach(b => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(b =>
    b.addEventListener('click', () => { showTab(b.dataset.tab); AG?.device?.haptic?.('selection'); }));
  if (AG?.onBack) {
    AG.onBack(() => {
      if (currentTab !== 'launch') { showTab('launch'); return true; }
      return false;
    });
  }

  globalThis.__ironFoxCompanion = {
    PRIVACY_ITEMS, QUICK_LINKS, REGIONS, BUNDLED_EXTENSIONS,
    defaultPrivacyState, scorePrivacy, gradeFor, validateShortlistEntry,
    state: () => ({ score: scorePrivacy(privState), shortlist: shortlist.length }),
    storedPrivacy: () => privState,
    storedShortlist: () => shortlist,
  };

  renderLinks();
  renderRegions();
  renderPrivacy();
  renderExtensions();
  renderShortlist();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
