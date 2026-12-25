// EZ Bundle Vault — inventory + guided restore companion for the
// ez_mini_app_v2 git bundle (measured facts embedded: 1,689 files, 8 commits,
// heads main/HEAD at 7d35a73, root = MD Notes mini app v1.1.0, plus blazify/
// with 52 Active_Projects entries). Searchable project index, file-type
// breakdown, commit history, and a copyable-command restore checklist.
// Offline; the bundle itself is never modified.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const BUNDLE = {
  fileName: 'ez_mini_app_v2-20261214T171453Z.bundle',
  path: '~/backups/ez_mini_app_v2/ez_mini_app_v2-20261214T171453Z.bundle',
  sizeBytes: 28337237,
  head: '7d35a733b3fa954cee55d7b5e97af475035ee4fe',
  refs: ['refs/heads/main', 'HEAD'],
  files: 1689,
  blazifyFiles: 1682,
  rootFiles: 7,
};
export const COMMITS = [
  { h: '7d35a73', d: '2026-12-14', s: 'Merge blazify project collection (history preserved, media excluded)' },
  { h: '5fc3f76', d: '2026-12-14', s: 'Import blazify working files (media excluded)' },
  { h: '3f69b24', d: '2026-12-14', s: 'MD Notes v1.1.0: hardened AntiGem mini app' },
  { h: '981e601', d: '2026-12-13', s: 'ci: pin actions to commit SHAs' },
  { h: 'c9b7e9c', d: '2026-12-10', s: 'Update issue templates' },
  { h: '93d101e', d: '2026-12-10', s: 'Create SECURITY.md for security policy' },
  { h: 'f4c9f49', d: '2026-12-10', s: 'Add CodeQL analysis workflow configuration' },
  { h: '4c9d8d5', d: '2026-12-10', s: 'Initial commit' },
];
export const EXT_STATS = [
  ['.wasm', 578], ['.gz', 408], ['.dll', 199], ['.json', 77], ['.docx', 64], ['.py', 63],
  ['.md', 56], ['(none)', 41], ['.cache', 21], ['.cs', 20], ['.txt', 14], ['.html', 13],
];
// [name, files, py, cs, docs, bin] per blazify/Active_Projects entry (measured).
export const PROJECTS_RAW = [
  ['.cspell', 2, 0, 0, 1, 0], ['.editorconfig', 1, 0, 0, 0, 0], ['Active_Projects.code-workspace', 1, 0, 0, 0, 0],
  ['AppManager', 2, 2, 0, 0, 0], ['Automate_Data_Backup', 1, 0, 0, 1, 0], ['Batch Image Resizing', 1, 0, 0, 1, 0],
  ['ContactBookApp', 18, 2, 4, 0, 3], ['Create .exe', 2, 2, 0, 0, 0], ['Create_File_Directoryies', 21, 2, 4, 1, 4],
  ['Creating from Snippets', 1, 0, 0, 1, 0], ['Crossword_Creator', 2, 2, 0, 0, 0], ['Debugging prompt for gpt', 2, 0, 0, 2, 0],
  ['External_Drive_Reformatter', 12, 4, 0, 0, 0], ['EZ_Pic', 25, 5, 0, 3, 0], ['EzFileApp', 29, 1, 4, 1, 13],
  ['EzPicApp', 33, 5, 4, 0, 4], ['EzTube', 4, 0, 0, 4, 0], ['File_Organizer', 1289, 3, 4, 5, 1190],
  ['File_Organizer.py.docx', 1, 0, 0, 1, 0], ['MemeGenerator', 1, 1, 0, 0, 0], ['Mog', 9, 2, 0, 1, 0],
  ['Movie_Chat_Bot', 1, 1, 0, 0, 0], ['Music Player', 1, 1, 0, 0, 0], ['My_Library', 10, 2, 0, 1, 0],
  ['MyResume', 17, 0, 0, 1, 0], ['NewsHeadlines', 8, 4, 0, 3, 0], ['OSRS_Flipping', 9, 0, 0, 9, 0],
  ['OSRS_GE_Tracker', 14, 1, 0, 0, 0], ['Oven_Temp', 1, 0, 0, 1, 0], ['PhoneBook', 2, 1, 0, 0, 0],
  ['Plant_Helth', 1, 0, 0, 1, 0], ['Prompts', 47, 0, 0, 47, 0], ['PW_Manager', 5, 4, 0, 1, 0],
  ['Python.zip', 1, 0, 0, 0, 0], ['Python_Auto', 11, 4, 0, 6, 0], ['Removable USB', 3, 0, 0, 3, 0],
  ['Resume_Website_Builder', 13, 3, 0, 2, 0], ['Settings', 3, 0, 0, 3, 0], ['Shrinkflation', 6, 0, 0, 1, 0],
  ['Smart_Energy', 1, 0, 0, 1, 0], ['Sorting and Renaming Python Scripts.txt', 1, 0, 0, 1, 0],
  ['StarGazin', 4, 1, 0, 0, 0], ['Suitcase packaging', 2, 0, 0, 2, 0], ['System_Health_Check', 1, 0, 0, 1, 0],
  ['Table of contents', 11, 0, 0, 11, 0], ['Temperature_Checker', 5, 2, 0, 1, 0], ['Templates', 2, 2, 0, 0, 0],
  ['TOC', 24, 2, 0, 12, 0], ['ToDoList', 1, 1, 0, 0, 0], ['Weather', 1, 1, 0, 0, 0],
  ['Website_Scraper', 1, 1, 0, 0, 0], ['YouTubeDownloading', 1, 1, 0, 0, 0],
];
export const PROJECTS = PROJECTS_RAW.map(([name, files, py, cs, docs, bin]) => ({ name, files, py, cs, docs, bin }));

export function kindOf(p) {
  if (p.py > 0 && p.cs > 0) return 'Mixed';
  if (p.py > 0) return 'Python';
  if (p.cs > 0) return 'C#';
  if (p.docs > 0) return 'Docs';
  return 'Other';
}
export function isBinHeavy(p) {
  return p.bin > 0 && p.files > 0 && p.bin >= p.files * 0.5;
}
export function searchProjects(projects, query, kind, hideBinHeavy) {
  const q = String(query ?? '').trim().toLowerCase();
  return (projects || []).filter(p => {
    if (kind && kindOf(p) !== kind) return false;
    if (hideBinHeavy && isBinHeavy(p)) return false;
    if (!q) return true;
    return p.name.toLowerCase().includes(q);
  });
}
export function formatBytes(n) {
  const bytes = Math.max(0, Math.trunc(Number(n) || 0));
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
export function extBarPct(count, max) {
  const m = Math.max(1, Math.trunc(Number(max) || 0));
  return Math.round((Math.max(0, Math.trunc(Number(count) || 0)) / m) * 100);
}
export function shellQuote(arg) {
  const s = String(arg ?? '');
  if (s === '') return "''";
  if (/^[A-Za-z0-9_\-./:=,@%+~]+$/.test(s)) return s;
  return "'" + s.replace(/'/g, "'\\''") + "'";
}
export function buildRestoreSteps(bundlePath) {
  const q = shellQuote(String(bundlePath || '').trim() || BUNDLE.path);
  const dest = '~/Desktop/ez_mini_app_v2-restored';
  return [
    { id: 'checksum', title: 'Verify checksums first (if a MANIFEST shipped)', cmd: 'sha256sum -c MANIFEST.sha256', note: 'Run in the folder holding the bundle + MANIFEST.sha256. Every file must say OK; FAILED means stop and re-download. Skip only if no manifest shipped.' },
    { id: 'heads', title: 'List the bundle heads', cmd: `git bundle list-heads ${q}`, note: 'Expect refs/heads/main and HEAD, both at 7d35a73…' },
    { id: 'clone', title: 'Clone into a fresh folder', cmd: `git clone ${q} ${dest}`, note: 'A bundle clones like a remote — no network needed.' },
    { id: 'log', title: 'Confirm the history arrived', cmd: `git -C ${dest} log --oneline -8`, note: 'Expect 8 commits, tip: Merge blazify project collection.' },
    { id: 'count', title: 'Count the files', cmd: `git -C ${dest} ls-files | wc -l`, note: 'Expect 1689 (1682 under blazify/ + 7 root files).' },
    { id: 'verify', title: 'Verify bundle integrity inside the repo', cmd: `git -C ${dest} bundle verify ${q}`, note: 'bundle verify needs a repository context — run it from the restored clone.' },
    { id: 'mdnotes', title: 'Install the root MD Notes app', cmd: `mkdir -p ~/mini-apps/md-notes && cp ${dest}/manifest.json ${dest}/index.html ${dest}/app.js ${dest}/style.css ~/mini-apps/md-notes/`, note: 'Copy the root mini-app files only (not blazify/), then open Mini Apps → MD Notes.' },
  ];
}
export function restoreProgress(steps, checks) {
  const total = (steps || []).length;
  const done = (steps || []).filter(s => checks && checks[s.id]).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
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
    toast('Copy failed — long-press the command to select it manually');
  }
}
function badge(text, cls) {
  const b = document.createElement('span');
  b.className = 'ag-badge ' + (cls || 'ag-badge-neutral');
  b.textContent = text;
  return b;
}

function init() {
  let checks = storage.get('ezRestoreChecks', {}) || {};
  let currentTab = 'overview';

  function renderOverview() {
    el('statFiles').textContent = BUNDLE.files;
    el('statCommits').textContent = COMMITS.length;
    el('statProjects').textContent = PROJECTS.length;
    el('statSize').textContent = formatBytes(BUNDLE.sizeBytes);
    el('bundleFacts').textContent =
      `file = ${BUNDLE.fileName}\npath = ${BUNDLE.path}\nsize = ${formatBytes(BUNDLE.sizeBytes)} (${BUNDLE.sizeBytes} bytes)\n` +
      `refs = ${BUNDLE.refs.join(', ')} @ ${BUNDLE.head}\n` +
      `files = ${BUNDLE.files} (blazify/ ${BUNDLE.blazifyFiles} + root ${BUNDLE.rootFiles})\n` +
      `tip = ${COMMITS[0].h} ${COMMITS[0].s}`;
    const maxExt = Math.max(...EXT_STATS.map(e => e[1]));
    const ew = el('extList');
    ew.innerHTML = '';
    for (const [ext, count] of EXT_STATS) {
      const row = document.createElement('div'); row.className = 'ext-row';
      const lab = document.createElement('span'); lab.className = 'ext-label';
      lab.style.minWidth = '64px'; lab.textContent = ext;
      const wrap = document.createElement('span'); wrap.className = 'bar-wrap';
      const bar = document.createElement('div'); bar.className = 'ext-bar';
      bar.style.width = Math.max(2, extBarPct(count, maxExt)) + '%';
      wrap.appendChild(bar);
      const n = document.createElement('span'); n.className = 'ext-label'; n.textContent = String(count);
      row.append(lab, wrap, n);
      ew.appendChild(row);
    }
    const cw = el('commitList');
    cw.innerHTML = '';
    for (const c of COMMITS) {
      const row = document.createElement('div'); row.className = 'commit-row';
      const h = document.createElement('span'); h.className = 'hash'; h.textContent = c.h;
      const txt = document.createElement('span'); txt.className = 'txt';
      txt.append(document.createTextNode(c.s));
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = c.d;
      txt.appendChild(sub);
      row.append(h, txt);
      cw.appendChild(row);
    }
  }

  function renderProjects() {
    const found = searchProjects(PROJECTS, el('projSearch').value, el('projKind').value, el('hideBinHeavy').checked);
    const wrap = el('projList');
    wrap.innerHTML = '';
    el('projStats').textContent = `${found.length} of ${PROJECTS.length} entries shown · sorted by name`;
    for (const p of found) {
      const row = document.createElement('div'); row.className = 'proj-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = p.name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${p.files} files` + (p.py ? ` · ${p.py} py` : '') + (p.cs ? ` · ${p.cs} cs` : '') + (p.docs ? ` · ${p.docs} docs` : '') + (p.bin ? ` · ${p.bin} bin` : '');
      txt.append(strong, sub);
      row.append(txt, badge(kindOf(p), kindOf(p) === 'Python' ? 'ag-badge-primary' : 'ag-badge-neutral'));
      if (isBinHeavy(p)) row.appendChild(badge('⚠ artifacts', 'ag-badge'));
      row.addEventListener('click', () => {
        el('projDetailCard').hidden = false;
        el('projDetail').textContent =
          `project = blazify/Active_Projects/${p.name}\nkind = ${kindOf(p)}\nfiles = ${p.files}` +
          `\npython = ${p.py}\ncsharp = ${p.cs}\ndocs (md/docx/txt) = ${p.docs}\nbinaries (wasm/dll/exe/gz/cache) = ${p.bin}` +
          (isBinHeavy(p) ? `\n\n⚠ Mostly build artifacts — the real source here is ${p.files - p.bin} file(s). Good .gitignore candidate (see Guide).` : '');
        el('projDetailCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        AG?.device?.haptic?.('selection');
      });
      wrap.appendChild(row);
    }
    el('projEmpty').hidden = found.length > 0;
  }

  function renderSteps() {
    const steps = buildRestoreSteps(el('bundlePath').value);
    const prog = restoreProgress(steps, checks);
    el('restoreStat').textContent = `${prog.done}/${prog.total}`;
    el('restoreBar').style.width = prog.pct + '%';
    const wrap = el('stepList');
    wrap.innerHTML = '';
    steps.forEach((s, i) => {
      const row = document.createElement('div'); row.className = 'step-row';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.checked = !!checks[s.id];
      box.setAttribute('aria-label', s.title);
      box.addEventListener('change', () => {
        checks[s.id] = box.checked;
        storage.set('ezRestoreChecks', checks);
        renderSteps();
        if (box.checked) AG?.device?.haptic?.('success');
      });
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = `${i + 1}. ${s.title}`;
      const cmd = document.createElement('span'); cmd.className = 'cmd'; cmd.textContent = s.cmd;
      const note = document.createElement('span'); note.className = 'note'; note.textContent = s.note;
      txt.append(strong, cmd, note);
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy';
      copy.addEventListener('click', () => copyText(s.cmd, 'Command copied'));
      row.append(box, txt, copy);
      wrap.appendChild(row);
    });
    el('restoreMsg').textContent = prog.done === prog.total && prog.total > 0
      ? '🎉 Restore checklist complete — bundle verified, cloned and counted.'
      : '';
  }

  el('projSearch').addEventListener('input', renderProjects);
  el('projKind').addEventListener('change', renderProjects);
  el('hideBinHeavy').addEventListener('change', renderProjects);
  el('bundlePath').addEventListener('input', renderSteps);
  el('resetStepsBtn').addEventListener('click', async () => {
    const okReset = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Reset the restore checklist?', message: 'All ticks will be cleared.', ok: 'Reset', destructive: true })
      : confirm('Reset the restore checklist?');
    if (!okReset) return;
    checks = {};
    storage.set('ezRestoreChecks', checks);
    renderSteps();
    toast('Checklist reset');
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
      if (currentTab !== 'overview') { showTab('overview'); return true; }
      return false;
    });
  }

  globalThis.__ezBundleVault = {
    kindOf, isBinHeavy, searchProjects, formatBytes, extBarPct, shellQuote, buildRestoreSteps, restoreProgress,
    PROJECTS, COMMITS, EXT_STATS, BUNDLE,
    state: () => ({ projects: PROJECTS.length, stepsDone: restoreProgress(buildRestoreSteps(el('bundlePath').value), checks).done }),
    storedChecks: () => checks,
  };

  el('bundlePath').value = BUNDLE.path;
  renderOverview();
  renderProjects();
  renderSteps();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
