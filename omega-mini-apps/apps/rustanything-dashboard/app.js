// Rust Anything — offline migration dashboard.
// Data below is a snapshot of the README at github.com/erkamyaman/rust-anything
// (fetched 15 Dec 2026). No network, no permissions: only AntiGem.storage.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const CHECKLIST = [
  {
    group: '1 · Record the original first',
    items: [
      'Record with integration tests, golden files or sanitized examples of real requests (record --from-tests where supported)',
      'Include failures and observable side effects you care about',
    ],
  },
  {
    group: '2 · Move one slice at a time',
    items: [
      'Pick a module and its endpoints that you can roll back independently',
      'Keep both versions running; use shadow where supported so the original still answers',
    ],
  },
  {
    group: '3 · Make the interface explicit',
    items: [
      'Use language bindings, a C ABI, or a shared request/response schema',
      'Use contract to verify the original recording and replay the same cases through the Rust bindings',
    ],
  },
  {
    group: '4 · Automate repeatable edits',
    items: [
      'For recurring changes, review a deterministic script once, test it on fixtures, and replay its output in CI',
      'Project rules guide agents; tests enforce the behavior',
    ],
  },
  {
    group: '5 · Choose when to use AI',
    items: [
      'Let a generator handle bindings',
      'Ask an agent to draft unfamiliar code or suggest edge cases when that helps',
      'You can write the port and run every check without a model',
    ],
  },
  {
    group: '6 · Review before rollout',
    items: [
      'Have a person review generated code, diffs and proposed exceptions',
      'For a service, test the rollback (the kill switch) before anything moves traffic',
    ],
  },
  {
    group: '7 · Set a retirement date',
    items: [
      'Name the owner and agree on the evidence needed to delete the old path',
    ],
  },
];

export const COMMANDS = [
  ['Install', 'cargo install rust-anything', 'Install with Cargo, one command at a time in a project you trust.'],
  ['Check tools', 'rust-anything doctor', 'Checks your tools; missing agent setup alone does not block analyze.'],
  ['Analyze', 'rust-anything analyze .', 'Orders port candidates by runtime dependency and flags risks — no model, no code changes.'],
  ['Connect agent', 'rust-anything setup', 'Connects your coding agent to the workflow.'],
  ['Profile + porting task', 'rust-anything go -- node bench.mjs', 'Profiles a workload (example: node bench.mjs) and prepares a porting task.'],
  ['Record', 'rust-anything record', 'Records how the original behaves. Variants: --from-tests, --sandbox (no network, read-only, CPU limit).'],
  ['Bridge', 'rust-anything bridge', 'Creates the Rust crate and its bindings for one unit.'],
  ['Build', 'rust-anything build', 'Builds the Rust port.'],
  ['Diff', 'rust-anything diff', 'Replays the recording against the port and shows where they differ.'],
  ['Gate', 'rust-anything gate', 'Behavior, build-quality and test checks; where supported also tries new held-out inputs.'],
  ['Bench', 'rust-anything bench', 'Measures the cost of crossing the language boundary.'],
  ['Next step', 'rust-anything next rust/check-rs', 'Suggests the next step for a unit (example target: rust/check-rs).'],
  ['Confidence', 'rust-anything confidence rust/check-rs', 'Shows current evidence for a unit and where input gaps remain.'],
  ['Contract', 'rust-anything contract', 'Checks one boundary in two jobs: original recording vs built Rust bindings.'],
  ['Shadow', 'rust-anything shadow', 'Compares calls while the original still answers.'],
  ['Fuzz', 'rust-anything fuzz --keep', 'Finds cases nobody wrote; --keep retains new inputs.'],
  ['App capture', 'rust-anything app capture --upstream 127.0.0.1:3000 --listen 8080 --out trace-01', 'Captures local HTTP traffic in front of the original server.'],
  ['App inspect', 'rust-anything app inspect trace-01 --status 404', 'Inspects a captured trace offline, filtered by status.'],
  ['App record', 'rust-anything app record', 'Captures a CLI/server’s real interactions (add --sandbox for a locked-down run).'],
  ['App replay', 'rust-anything app replay', 'Tracks matches and fallbacks as you migrate each route.'],
  ['App lift', 'rust-anything app lift', 'Produces a standalone Rust app once replay passes with zero fallbacks and every unit passes its gate.'],
  ['Obligations', 'rust-anything obligations . --check', 'Finds gaps in whole-app obligations and reviews proposed waivers.'],
].map(([name, cmd, desc]) => ({ name, cmd, desc }));

export const LANGUAGES = [
  ['TypeScript / JavaScript', 'Verified', 'ESLint, Prettier, json-server, Fuse.js, vercel/ms, Maskito'],
  ['Python', 'Verified', "CPython's colorsys — 2,400 / 2,400 cases"],
  ['Go', 'Verified', "Go's path — 2,642 / 2,642 cases"],
  ['Ruby', 'Verified', 'shellwords from Ruby 3.3 — 1,617 / 1,617 cases'],
  ['Java', 'Verified', 'JDK 21 behind a facade — 4,492 / 4,492 cases'],
  ['C', 'Verified', 'ffmpeg libavutil (remaining calls had undefined C behavior; the driver skipped them)'],
  ['C#', 'Verified', 'Google.Protobuf — 2,941 / 2,941 cases'],
  ['PHP', 'Verified', 'PEAR XML_Util — 1,838 / 1,838 cases'],
  ['Kotlin', 'Tested', 'Repository fixtures; Android on one TV: 279 of 291 cases matched, 12 not investigated'],
  ['PowerShell', 'Tested', "This repository's fixtures"],
  ['Swift', 'Tested', "This repository's fixtures"],
].map(([name, status, checkedOn]) => ({ name, status, checkedOn }));

export function flattenChecklist() {
  const flat = [];
  CHECKLIST.forEach((g, gi) => g.items.forEach((text, ii) => flat.push({ id: `${gi}-${ii}`, group: g.group, text })));
  return flat;
}

export function progressOf(state = {}) {
  const flat = flattenChecklist();
  const done = flat.filter(i => state[i.id]).length;
  return { total: flat.length, done, pct: flat.length ? Math.round((done / flat.length) * 100) : 0 };
}

export function filterCommands(query = '') {
  const q = String(query).trim().toLowerCase();
  if (!q) return COMMANDS;
  return COMMANDS.filter(c => `${c.name} ${c.cmd} ${c.desc}`.toLowerCase().includes(q));
}

export function buildSummary(project = {}, state = {}) {
  const { done, total, pct } = progressOf(state);
  const lines = [
    `# Rust Anything migration${project.name ? ` — ${project.name}` : ''}`,
    '',
    `- First unit / module: ${project.module || '(not set)'}`,
    `- Progress: ${done}/${total} checklist items (${pct}%)`,
    '',
  ];
  for (const g of CHECKLIST) {
    lines.push(`## ${g.group}`);
    g.items.forEach((text, ii) => lines.push(`- [${state[`${CHECKLIST.indexOf(g)}-${ii}`] ? 'x' : ' '}] ${text}`));
    lines.push('');
  }
  if (project.notes) lines.push('## Notes', '', project.notes, '');
  lines.push('Generated by the Rust Anything dashboard (offline snapshot of erkamyaman/rust-anything).');
  return lines.join('\n');
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) {
  if (AG?.ui?.toast) AG.ui.toast(msg);
  else console.log('toast:', msg);
}
async function copyText(text) {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('clipboard unavailable');
    AG?.device?.haptic?.('success');
    toast('Copied');
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — select the text to copy it manually');
  }
}

function init() {
  let checkState = storage.get('checklist', {}) || {};
  let project = storage.get('project', {}) || {};
  let currentTab = 'dashboard';

  // Project fields
  const nameIn = el('projectName'), modIn = el('projectModule'), notesIn = el('projectNotes');
  nameIn.value = project.name || '';
  modIn.value = project.module || '';
  notesIn.value = project.notes || '';
  const saveProject = () => {
    project = { name: nameIn.value.trim(), module: modIn.value.trim(), notes: notesIn.value.trim() };
    storage.set('project', project);
  };
  [nameIn, modIn, notesIn].forEach(i => i.addEventListener('input', saveProject));

  // Checklist rendering
  const wrap = el('checklistContainer');
  function renderChecklist() {
    wrap.innerHTML = '';
    CHECKLIST.forEach((g, gi) => {
      const card = document.createElement('div');
      card.className = 'ag-card ag-card-outlined check-group';
      const doneN = g.items.filter((_, ii) => checkState[`${gi}-${ii}`]).length;
      const head = document.createElement('div');
      head.className = 'ag-row';
      head.innerHTML = `<span class="ag-card-title">${g.group}</span><span class="ag-badge ag-badge-neutral group-count">${doneN}/${g.items.length}</span>`;
      card.appendChild(head);
      g.items.forEach((text, ii) => {
        const id = `${gi}-${ii}`;
        const label = document.createElement('label');
        label.className = 'check-item' + (checkState[id] ? ' is-done' : '');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.className = 'ag-checkbox';
        box.checked = !!checkState[id];
        box.dataset.checkId = id;
        const span = document.createElement('span');
        span.className = 'check-text ag-body-s';
        span.textContent = text;
        box.addEventListener('change', () => {
          if (box.checked) checkState[id] = true; else delete checkState[id];
          storage.set('checklist', checkState);
          AG?.device?.haptic?.('light');
          renderChecklist();
          renderProgress();
        });
        label.append(box, span);
        card.appendChild(label);
      });
      wrap.appendChild(card);
    });
  }
  function renderProgress() {
    const { done, total, pct } = progressOf(checkState);
    el('progressText').textContent = `${done} of ${total} done`;
    el('progressPct').textContent = `${pct}%`;
    el('progressFill').style.setProperty('--value', `${pct}%`);
    el('progressBar').setAttribute('aria-valuenow', String(pct));
  }
  renderChecklist();
  renderProgress();

  // Summary actions
  el('copySummaryBtn').addEventListener('click', () => copyText(buildSummary(project, checkState)));
  el('shareSummaryBtn').addEventListener('click', async () => {
    const text = buildSummary(project, checkState);
    if (AG?.device?.share) await AG.device.share({ title: 'Rust Anything migration summary', text });
    else copyText(text);
  });
  el('resetBtn').addEventListener('click', async () => {
    const ok = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Reset checklist?', message: 'All ticks and project fields are cleared.', ok: 'Reset', destructive: true })
      : confirm('Reset checklist?');
    if (!ok) return;
    checkState = {};
    project = { name: '', module: '', notes: '' };
    nameIn.value = modIn.value = notesIn.value = '';
    storage.set('checklist', checkState);
    storage.set('project', project);
    renderChecklist();
    renderProgress();
    toast('Checklist reset');
  });

  // Commands
  const cmdList = el('cmdList');
  function renderCommands() {
    const q = el('cmdSearch').value;
    const rows = filterCommands(q);
    cmdList.innerHTML = '';
    for (const c of rows) {
      const card = document.createElement('div');
      card.className = 'ag-card ag-card-outlined cmd-card';
      const head = document.createElement('div');
      head.className = 'cmd-head';
      const code = document.createElement('code');
      code.className = 'ag-mono';
      code.textContent = c.cmd;
      const btn = document.createElement('button');
      btn.className = 'ag-btn ag-btn-tonal ag-btn-sm';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', `Copy: ${c.cmd}`);
      btn.addEventListener('click', () => copyText(c.cmd));
      head.append(code, btn);
      const title = document.createElement('div');
      title.className = 'ag-caption ag-muted';
      title.textContent = c.name;
      const desc = document.createElement('p');
      desc.className = 'ag-body-s';
      desc.textContent = c.desc;
      card.append(title, head, desc);
      cmdList.appendChild(card);
    }
    el('cmdEmpty').hidden = rows.length > 0;
  }
  el('cmdSearch').addEventListener('input', renderCommands);
  renderCommands();

  // Languages
  const langList = el('langList');
  for (const l of LANGUAGES) {
    const card = document.createElement('div');
    card.className = 'ag-card ag-card-outlined lang-card';
    const head = document.createElement('div');
    head.className = 'lang-head';
    const t = document.createElement('span');
    t.className = 'ag-title';
    t.textContent = l.name;
    const badge = document.createElement('span');
    badge.className = 'ag-badge ' + (l.status === 'Verified' ? 'ag-badge-success' : 'ag-badge-warning');
    badge.textContent = l.status;
    head.append(t, badge);
    const sub = document.createElement('p');
    sub.className = 'ag-caption ag-muted';
    sub.textContent = l.checkedOn;
    card.append(head, sub);
    langList.appendChild(card);
  }

  // Install copy buttons (static HTML)
  document.querySelectorAll('.copy-cmd').forEach(b =>
    b.addEventListener('click', () => copyText(b.dataset.copy || '')));

  // Tabs
  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(p => { p.hidden = p.id !== `tab-${tab}`; });
    document.querySelectorAll('.ag-navbar-item').forEach(b => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    el('tab-checklist').hidden = tab !== 'checklist';
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(b =>
    b.addEventListener('click', () => { showTab(b.dataset.tab); AG?.device?.haptic?.('selection'); }));

  if (AG?.onBack) {
    AG.onBack(() => {
      if (currentTab !== 'dashboard') { showTab('dashboard'); return true; }
      return false;
    });
  }
  if (AG?.on) AG.on('resume', () => { /* storage is synchronous; nothing to refresh */ });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
