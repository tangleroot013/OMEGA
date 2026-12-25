// Keystone Transcripts — metadata index for the four Keystone Health
// conversation exports in Download/AntiGem/Exports. Sizes, line counts and
// heading counts were measured from the files; only titles/facts/outlines
// are embedded — transcript bodies stay in the user's files. Offline.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const DOCS = [
  {
    id: 'setup',
    fileName: 'Keystone_Health_audit_engine_setup_20261214_084805.md',
    path: '/storage/emulated/0/Download/AntiGem/Exports/Keystone_Health_audit_engine_setup_20261214_084805.md',
    title: 'Keystone Health audit engine setup',
    exported: '2026-12-14 08:48:05',
    conversationId: 'ses_d8ddb8229ffegaNrL6rPaODFDT',
    sizeBytes: 1098937,
    lines: 23773,
    headings: 114,
    blurb: 'Repo tour and first forensic runs: CLM-SOL-0001 summary, NSA/501(r) deadline fixtures, audit-report CLI, F-Droid metadata branch.',
    outline: [
      '# Keystone Health — repository purpose, scope, structure',
      '## Forensic Audit Summary — Claim CLM-SOL-0001',
      '# expired deadline 2026-12-25, nsa 2027-01-10, 501r 2027-04-10 (fixtures)',
      '## Audit and validation',
      '## Human-readable audit reports',
      '## Audit Report CLI (src/audit_report_cli.py)',
      '## F-Droid metadata (feat/fdroid-metadata)',
    ],
  },
  {
    id: 'automate',
    fileName: 'Automate_Medical_Debt_Audit_Process_20261215_121421.md',
    path: '/storage/emulated/0/Download/AntiGem/Exports/Automate_Medical_Debt_Audit_Process_20261215_121421.md',
    title: 'Automate Medical Debt Audit Process',
    exported: '2026-12-15 12:14:21',
    conversationId: '3c56ec6c-0661-4745-aec3-97d82f7905cd',
    sizeBytes: 1062434,
    lines: 20033,
    headings: 44,
    blurb: 'PA-FDCPA-001 regulatory framework, decimal financial summary, Duck-server 503 fixes with a Duck-Check script, and ReDoS lint tests.',
    outline: [
      '# Medical Debt Audit and Regulatory Framework Configuration',
      '# Forensic Audit Summary: PA-FDCPA-001',
      '## Decimal Financial Summary (USD)',
      '## Statutory & Billing Findings (5)',
      '## Why the 503 Happens / Immediate Fix-It Steps',
      '## Aligning With Your Duck-Server Architecture',
      '## Quick \u201cDuck-Check\u201d Script to Validate the Whole Stack',
      '# tests/test_redos_static.py + test_redos_nfa.py (nightly deep-scan)',
      '## feat/forensic-audit-engine branches',
    ],
  },
  {
    id: 'engine',
    fileName: 'Keystone_medical_debt_audit_engine_20261215_042349.md',
    path: '/storage/emulated/0/Download/AntiGem/Exports/Keystone_medical_debt_audit_engine_20261215_042349.md',
    title: 'Keystone medical debt audit engine',
    exported: '2026-12-15 04:23:49',
    conversationId: 'ses_d8a324bc8ffeo4SeRpzEiJ6u6N',
    sizeBytes: 5526703,
    lines: 114481,
    headings: 1080,
    blurb: 'The long haul: MANIFEST.sha256 guard hardening — stale entries, tampered/drifted files, unmerged index stages, spaced filenames, repeated guard assertions.',
    outline: [
      '# Keystone medical debt audit engine (114k lines)',
      '# Seed scratch repo: stale MANIFEST entry for stale.txt',
      '# Tamper + stage drifted.txt (tree/index != commit blob)',
      '# Run guard, assert non-zero via stale_paths',
      '# Spaced filenames seed + baseline commit',
      '# Inject unmerged index entries (stages 1, 2, 3)',
      '# Verify clean restoration without stale warnings',
      '# Assertions: working tree + manifest still pass',
    ],
  },
  {
    id: 'fdroid',
    fileName: 'Keystone_Health_F-Droid_Beta_20261215_193858.md',
    path: '/storage/emulated/0/Download/AntiGem/Exports/Keystone_Health_F-Droid_Beta_20261215_193858.md',
    title: 'Keystone Health F-Droid Beta',
    exported: '2026-12-15 19:38:58',
    conversationId: 'bb6e03f2-9d4b-4691-a3d4-b5b5832cee36',
    sizeBytes: 94030,
    lines: 1268,
    headings: 22,
    blurb: 'Compact beta session: persona/company rules, copy-paste prompt template, run_monthly_audit.sh workflow, audit directory structure, quality checklist, real-world finding example.',
    outline: [
      '# You are Ben — soul, company rules, teams, tools',
      '## 📋 PROMPT TEMPLATE (Copy This Entire Block)',
      '## 📊 EXECUTION WORKFLOW',
      '# run_monthly_audit.sh — collect snapshots, compute hashes',
      '## Execute LLM audit',
      '## 📁 DIRECTORY STRUCTURE FOR AUDITS',
      '## ✅ QUALITY CHECKLIST BEFORE SUBMITTING AUDIT',
      '## 🔍 EXAMPLE: REAL-WORLD AUDIT FINDING',
    ],
  },
];

export function formatBytes(n) {
  const bytes = Math.max(0, Math.trunc(Number(n) || 0));
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
export function totalStats(docs) {
  const list = docs || [];
  const bytes = list.reduce((s, d) => s + (d.sizeBytes || 0), 0);
  const lines = list.reduce((s, d) => s + (d.lines || 0), 0);
  const dates = list.map(d => String(d.exported || '')).filter(Boolean).sort();
  return {
    count: list.length,
    bytes,
    lines,
    span: dates.length ? `${dates[0].slice(0, 10)} → ${dates[dates.length - 1].slice(0, 10)}` : '—',
  };
}
export function searchDocs(docs, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return [...(docs || [])];
  return (docs || []).filter(d => ((d.title || '') + ' ' + (d.blurb || '') + ' ' + (d.outline || []).join(' ') + ' ' + (d.fileName || '')).toLowerCase().includes(q));
}
export function sortDocs(docs, mode) {
  const arr = [...(docs || [])];
  if (mode === 'dateDesc') arr.sort((a, b) => String(b.exported).localeCompare(String(a.exported)));
  else if (mode === 'sizeDesc') arr.sort((a, b) => b.sizeBytes - a.sizeBytes);
  else if (mode === 'title') arr.sort((a, b) => String(a.title).localeCompare(String(b.title)));
  else arr.sort((a, b) => String(a.exported).localeCompare(String(b.exported)));
  return arr;
}
export function docById(id) { return DOCS.find(d => d.id === id) || null; }
export function outlineText(doc) {
  return (doc?.outline || []).join('\n');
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
    toast('Copy failed — long-press the detail text to select it manually');
  }
}
function badge(text) {
  const b = document.createElement('span');
  b.className = 'ag-badge ag-badge-neutral';
  b.textContent = text;
  return b;
}

function init() {
  let selectedId = DOCS[0] ? DOCS[0].id : null;
  let currentTab = 'library';

  function renderStats() {
    const s = totalStats(DOCS);
    el('statDocs').textContent = s.count;
    el('statBytes').textContent = formatBytes(s.bytes);
    el('statLines').textContent = s.lines.toLocaleString();
    el('statSpan').textContent = s.span;
  }

  function renderList() {
    const found = sortDocs(searchDocs(DOCS, el('searchInput').value), el('sortSel').value);
    const wrap = el('docList');
    wrap.innerHTML = '';
    for (const d of found) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined doc-card';
      const title = document.createElement('div'); title.className = 'doc-title';
      title.textContent = (selectedId === d.id ? '● ' : '') + d.title;
      const meta = document.createElement('div'); meta.className = 'doc-meta';
      for (const m of [String(d.exported).slice(0, 16).replace('T', ' '), formatBytes(d.sizeBytes), `${d.lines.toLocaleString()} lines`, `${d.headings} headings`]) meta.appendChild(badge(m));
      const blurb = document.createElement('div'); blurb.className = 'doc-blurb'; blurb.textContent = d.blurb;
      card.append(title, meta, blurb);
      card.addEventListener('click', () => { selectDoc(d.id); });
      wrap.appendChild(card);
    }
    el('docEmpty').hidden = found.length > 0;
  }

  function selectDoc(id) {
    selectedId = id;
    const d = docById(id);
    if (!d) return;
    el('detailCard').hidden = false;
    el('detailOut').textContent =
      `title = ${d.title}\nfile = ${d.fileName}\npath = ${d.path}\n` +
      `exported = ${d.exported}\nconversation = ${d.conversationId}\n` +
      `size = ${formatBytes(d.sizeBytes)} (${d.sizeBytes} bytes)\nlines = ${d.lines.toLocaleString()}\nheadings (H1/H2 lines) = ${d.headings}\n\n` +
      `About:\n${d.blurb}\n\nOutline highlights:\n${outlineText(d)}`;
    el('detailMsg').textContent = '';
    renderList();
    el('detailCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    AG?.device?.haptic?.('selection');
  }

  el('copyPathBtn').addEventListener('click', () => {
    const d = docById(selectedId);
    if (d) copyText(d.path, 'File path copied');
  });
  el('copyOutlineBtn').addEventListener('click', () => {
    const d = docById(selectedId);
    if (d) copyText(outlineText(d), 'Outline copied');
  });
  el('searchInput').addEventListener('input', renderList);
  el('sortSel').addEventListener('change', renderList);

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
      if (currentTab !== 'library') { showTab('library'); return true; }
      return false;
    });
  }

  globalThis.__keystoneTranscripts = {
    DOCS, formatBytes, totalStats, searchDocs, sortDocs, docById, outlineText,
    state: () => ({ docs: DOCS.length, selectedId, totalBytes: totalStats(DOCS).bytes }),
  };

  renderStats();
  renderList();
  if (selectedId) selectDoc(selectedId);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
