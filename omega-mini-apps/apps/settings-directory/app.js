// Settings Directory — searchable catalog of Android Settings screens with
// copyable `am start` commands. Companion to Automatic Advanced Settings
// Expander (an Xposed module), which this WebView app cannot replicate:
// no hooking Settings, no root — commands run from adb/terminal shells.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const CATEGORIES = ['Network', 'Display & sound', 'Battery', 'Apps', 'Accessibility', 'Security & privacy', 'Accounts', 'System', 'Developer', 'Danger zone'];

// id: stable slug; action: intent action (or null); component: explicit activity (or null)
export const ENTRIES = [
  { id: 'wifi', name: 'Wi-Fi', category: 'Network', action: 'android.settings.WIFI_SETTINGS', desc: 'Wi-Fi networks, preferences and installed networks.', keywords: 'wireless wlan internet ssid' },
  { id: 'wireless', name: 'Airplane mode & wireless', category: 'Network', action: 'android.settings.WIRELESS_SETTINGS', desc: 'Airplane mode and the main wireless radios overview.', keywords: 'airplane flight radios mobile data' },
  { id: 'bluetooth', name: 'Bluetooth', category: 'Network', action: 'android.settings.BLUETOOTH_SETTINGS', desc: 'Paired devices and Bluetooth preferences.', keywords: 'bt pairing headset' },
  { id: 'nfc', name: 'NFC', category: 'Network', action: 'android.settings.NFC_SETTINGS', desc: 'NFC toggle and tap-to-pay preferences (where hardware supports it).', keywords: 'near field contactless payment' },
  { id: 'cast', name: 'Cast', category: 'Network', action: 'android.settings.CAST_SETTINGS', desc: 'Cast devices and media output targets.', keywords: 'mirror chromecast screencast' },
  { id: 'apn', name: 'Mobile network / APN', category: 'Network', action: 'android.settings.APN_SETTINGS', desc: 'Access point names for mobile data.', keywords: 'apn carrier data sim' },
  { id: 'roaming', name: 'Data roaming', category: 'Network', action: 'android.settings.DATA_ROAMING_SETTINGS', desc: 'Roaming data usage warning and toggle.', keywords: 'roaming abroad travel' },
  { id: 'vpn', name: 'VPN', category: 'Network', action: 'android.settings.VPN_SETTINGS', desc: 'VPN profiles and always-on VPN.', keywords: 'virtual private network tunnel' },
  { id: 'display', name: 'Display', category: 'Display & sound', action: 'android.settings.DISPLAY_SETTINGS', desc: 'Brightness, timeout, dark theme, refresh rate and display size.', keywords: 'brightness screen dark theme refresh' },
  { id: 'sound', name: 'Sound', category: 'Display & sound', action: 'android.settings.SOUND_SETTINGS', desc: 'Volumes, ringtones, alarm sounds and sound effects.', keywords: 'audio volume ringtone haptics' },
  { id: 'daydream', name: 'Screen saver (Daydream)', category: 'Display & sound', action: 'android.settings.DREAM_SETTINGS', desc: 'Docked/charging screen saver settings.', keywords: 'daydream screensaver dock clock' },
  { id: 'battery-usage', name: 'Battery usage', category: 'Battery', action: 'android.settings.POWER_USAGE_SUMMARY', desc: 'Per-app and per-feature battery consumption breakdown.', keywords: 'power drain consumption apps' },
  { id: 'battery-saver', name: 'Battery saver', category: 'Battery', action: 'android.settings.BATTERY_SAVER_SETTINGS', desc: 'Battery saver schedules and restrictions.', keywords: 'power saving eco' },
  { id: 'battery-opt', name: 'Battery optimization', category: 'Battery', action: 'android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS', desc: 'Apps exempted from battery optimization (allowlisting).', keywords: 'doze exempt background unrestricted' },
  { id: 'apps', name: 'Apps settings', category: 'Apps', action: 'android.settings.APPLICATION_SETTINGS', desc: 'App management home (apps, notifications, permissions shortcuts).', keywords: 'applications manage installed' },
  { id: 'manage-apps', name: 'Manage all apps', category: 'Apps', action: 'android.settings.MANAGE_APPLICATIONS_SETTINGS', desc: 'Full installed-apps list with per-app controls.', keywords: 'uninstall app info storage permissions' },
  { id: 'app-notifs', name: 'App notifications (per app)', category: 'Apps', action: 'android.settings.APP_NOTIFICATION_SETTINGS', desc: 'Notification channels for one app — needs a package extra (android.provider.extra.APP_PACKAGE); plain am start may open a picker or nothing on some ROMs.', keywords: 'notify channels alerts per-app' },
  { id: 'accessibility', name: 'Accessibility', category: 'Accessibility', action: 'android.settings.ACCESSIBILITY_SETTINGS', desc: 'TalkBack, magnification, interaction and installed accessibility services.', keywords: 'a11y screen reader switch access' },
  { id: 'captions', name: 'Captions', category: 'Accessibility', action: 'android.settings.CAPTIONING_SETTINGS', desc: 'Live caption and subtitle preferences.', keywords: 'subtitles live caption hearing' },
  { id: 'tts', name: 'Text-to-speech output', category: 'Accessibility', action: 'android.settings.TTS_SETTINGS', desc: 'Speech engine, rate and pitch.', keywords: 'tts voice read aloud speech' },
  { id: 'voice-input', name: 'Voice input', category: 'Accessibility', action: 'android.settings.VOICE_INPUT_SETTINGS', desc: 'Speech-to-text engine preferences.', keywords: 'voice typing speech recognizer' },
  { id: 'input-method', name: 'Keyboard & input method', category: 'Accessibility', action: 'android.settings.INPUT_METHOD_SETTINGS', desc: 'Keyboards, languages and input method settings.', keywords: 'keyboard gboard typing ime' },
  { id: 'security', name: 'Security', category: 'Security & privacy', action: 'android.settings.SECURITY_SETTINGS', desc: 'Screen lock, biometrics, device trust and security status.', keywords: 'lock fingerprint face pin pattern' },
  { id: 'privacy', name: 'Privacy', category: 'Security & privacy', action: 'android.settings.PRIVACY_SETTINGS', desc: 'Privacy dashboard, permissions and data controls hub.', keywords: 'permissions dashboard ads personalization' },
  { id: 'location', name: 'Location', category: 'Security & privacy', action: 'android.settings.LOCATION_SOURCE_SETTINGS', desc: 'Location services, accuracy and per-app location access.', keywords: 'gps location services accuracy' },
  { id: 'sync', name: 'Account sync', category: 'Accounts', action: 'android.settings.SYNC_SETTINGS', desc: 'Auto-sync and per-account sync toggles.', keywords: 'accounts backed up sync contacts calendar' },
  { id: 'date-time', name: 'Date & time', category: 'System', action: 'android.settings.DATE_SETTINGS', desc: 'Automatic time/zone, date and time formats.', keywords: 'clock timezone manual time' },
  { id: 'language', name: 'Languages & region', category: 'System', action: 'android.settings.LOCALE_SETTINGS', desc: 'System languages and regional formats (per-app languages entry point).', keywords: 'locale language region per-app' },
  { id: 'user-dictionary', name: 'Personal dictionary', category: 'System', action: 'android.settings.USER_DICTIONARY_SETTINGS', desc: 'Words learned by your keyboard.', keywords: 'dictionary words learned typing' },
  { id: 'print', name: 'Printing', category: 'System', action: 'android.settings.PRINT_SETTINGS', desc: 'Print services and jobs.', keywords: 'print printer spooler' },
  { id: 'storage', name: 'Storage', category: 'System', action: 'android.settings.INTERNAL_STORAGE_SETTINGS', desc: 'Internal storage usage by category.', keywords: 'space internal memory files' },
  { id: 'memory-card', name: 'Memory card / SD card', category: 'System', action: 'android.settings.MEMORY_CARD_SETTINGS', desc: 'External storage (SD card) settings where present.', keywords: 'sdcard external microsd' },
  { id: 'settings-search', name: 'Settings search', category: 'System', action: 'android.settings.SEARCH_SETTINGS', desc: 'The Settings app search screen.', keywords: 'find search query' },
  { id: 'settings-home', name: 'Settings home', category: 'System', action: 'android.settings.SETTINGS', desc: 'Top-level Settings list.', keywords: 'main home all settings' },
  { id: 'developer-options', name: 'Developer options', category: 'Developer', action: null, component: 'com.android.settings/com.android.settings.DevelopmentSettingsActivity', desc: 'USB debugging, OEM-unlock and layout bounds. Must be enabled first (About phone → tap Build number 7 times). Path varies by ROM/Android version.', keywords: 'usb debugging dev options adb bootloader' },
  { id: 'factory-reset', name: 'Factory reset', category: 'Danger zone', action: 'android.intent.action.FACTORY_RESET', desc: 'Erase all data (factory reset) confirm screen. Destructive — use only deliberately.', keywords: 'erase wipe factory reset delete all data danger' },
];

export function buildAmCommand(entry) {
  if (!entry) return '';
  if (entry.component) return 'am start -n ' + entry.component;
  return 'am start -a ' + entry.action;
}
export function entryMatches(entry, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return true;
  const hay = (entry.name + ' ' + (entry.action || '') + ' ' + (entry.component || '') + ' ' + entry.category + ' ' + entry.desc + ' ' + (entry.keywords || '')).toLowerCase();
  return hay.includes(needle);
}
export function filterEntries(entries, opts) {
  const o = opts || {};
  return (entries || []).filter(function (e) {
    if (o.category && o.category !== 'all' && e.category !== o.category) return false;
    if (o.favOnly && !(o.favs && o.favs[e.id])) return false;
    return entryMatches(e, o.q || '');
  });
}
export function sortEntries(entries) {
  return (entries || []).slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
}
export function categoriesPresent(entries) {
  const seen = [];
  for (const e of entries || []) if (!seen.includes(e.category)) seen.push(e.category);
  return seen;
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what) {
  try {
    if (AG && AG.device && AG.device.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('no clipboard');
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('success');
    toast(what || 'Copied');
  } catch (e) { toast('Copy failed — long-press the command to copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function init() {
  let favs = storage.get('settingsdir.favs', {}) || {};
  let activeCat = 'all';
  let currentTab = 'directory';

  function saveFavs() { storage.set('settingsdir.favs', favs); }
  function filtered() {
    return sortEntries(filterEntries(ENTRIES, { q: el('searchInput').value, category: activeCat, favOnly: el('favOnly').checked, favs }));
  }

  function entryCard(e) {
    const card = elem('div', 'ag-card ag-card-outlined entry-card');
    const head = elem('div', 'entry-head');
    const title = elem('span', 'entry-title', e.name);
    const fav = elem('button', 'ag-btn ag-btn-tonal fav-btn' + (favs[e.id] ? ' is-fav' : ''), favs[e.id] ? '★' : '☆');
    fav.type = 'button';
    fav.setAttribute('aria-label', (favs[e.id] ? 'Unfavorite ' : 'Favorite ') + e.name);
    fav.addEventListener('click', function () {
      if (favs[e.id]) delete favs[e.id]; else favs[e.id] = true;
      saveFavs();
      if (AG && AG.device && AG.device.haptic) AG.device.haptic('light');
      renderDirectory(); renderFavorites();
    });
    head.append(title, fav);
    const action = elem('div', 'entry-action ag-selectable', e.action || e.component || '');
    const meta = elem('div', 'entry-meta');
    meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', e.category));
    if (e.category === 'Danger zone') meta.appendChild(elem('span', 'ag-badge danger-badge', '⚠ destructive destination'));
    if (!e.action) meta.appendChild(elem('span', 'ag-badge ag-badge-warning', 'component (ROM-dependent)'));
    const desc = elem('p', 'ag-body-s entry-desc', e.desc);
    const cmd = elem('div', 'entry-cmd ag-selectable', buildAmCommand(e));
    const actions = elem('div', 'entry-actions');
    const copyCmd = elem('button', 'ag-btn', 'Copy command');
    copyCmd.type = 'button';
    copyCmd.addEventListener('click', function () { copyText(buildAmCommand(e), 'am command copied'); });
    const copyAction = elem('button', 'ag-btn ag-btn-tonal', e.action ? 'Copy action' : 'Copy component');
    copyAction.type = 'button';
    copyAction.addEventListener('click', function () { copyText(e.action || e.component, 'Copied'); });
    actions.append(copyCmd, copyAction);
    card.append(head, action, meta, desc, cmd, actions);
    return card;
  }

  function renderDirectory() {
    const visible = filtered();
    const wrap = el('entryList');
    wrap.innerHTML = '';
    el('entryEmpty').hidden = visible.length > 0;
    for (const e of visible) wrap.appendChild(entryCard(e));
    el('dirStats').textContent = visible.length + ' of ' + ENTRIES.length + ' settings' + (Object.keys(favs).length ? ' · ' + Object.keys(favs).length + ' favorites' : '');
  }
  function renderFavorites() {
    const wrap = el('favList');
    wrap.innerHTML = '';
    const list = sortEntries(ENTRIES.filter(function (e) { return favs[e.id]; }));
    el('favEmpty').hidden = list.length > 0;
    el('favStats').textContent = list.length ? list.length + ' favorite' + (list.length === 1 ? '' : 's') : '';
    for (const e of list) wrap.appendChild(entryCard(e));
  }
  function renderCats() {
    const wrap = el('catChips');
    wrap.innerHTML = '';
    const cats = ['all', ...categoriesPresent(ENTRIES)];
    for (const c of cats) {
      const b = elem('button', 'ag-chip' + (c === activeCat ? ' is-selected' : ''), c === 'all' ? 'All' : c);
      b.type = 'button';
      b.dataset.cat = c;
      b.setAttribute('aria-pressed', String(c === activeCat));
      b.addEventListener('click', function () { activeCat = c; renderCats(); renderDirectory(); });
      wrap.appendChild(b);
    }
  }
  el('searchInput').addEventListener('input', renderDirectory);
  el('favOnly').addEventListener('change', renderDirectory);

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (tab === 'favorites') renderFavorites();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      if (currentTab !== 'directory') { showTab('directory'); return true; }
      return false;
    });
  }

  globalThis.__settingsdir = {
    state: function () { return { entries: ENTRIES.length, favs: Object.keys(favs), activeCat }; },
    buildAmCommand,
  };

  renderCats();
  renderDirectory();
  renderFavorites();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
