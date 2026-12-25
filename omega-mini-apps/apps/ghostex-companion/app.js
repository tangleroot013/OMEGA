// Ghostex Companion — local simulation inspired by the Ghostex mobile app
// (Expo/React Native companion for a desktop coding agent: live sessions,
// approvals, spaces, ZXing QR pairing). Everything here is fictional and
// simulated on-device: canned agent replies, local-only approval decisions,
// a payload classifier for pasted/simulated scans, plus the plain-language
// release-verification guide. No network, camera or shell access. Offline.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const SESSION_SEED = [
  { id: 's1', title: 'Keystone Health audit fix', project: 'Keystone_Health', agent: 'Claude Code (simulated)', model: 'opus-sim', effort: 'high', status: 'running', branch: 'fix/sol-math', updated_at: '2026-12-16T09:12:00.000Z' },
  { id: 's2', title: 'Mini-apps factory sweep', project: 'bilbywilby-mini-apps', agent: 'Ghostex Agent (simulated)', model: 'sonnet-sim', effort: 'medium', status: 'waiting', branch: 'mini-apps', updated_at: '2026-12-16T08:47:00.000Z' },
  { id: 's3', title: 'Docs release bundle check', project: 'Keystone_Health', agent: 'Claude Code (simulated)', model: 'haiku-sim', effort: 'low', status: 'idle', branch: 'release/docs', updated_at: '2026-12-15T22:03:00.000Z' },
];
export const MESSAGE_SEED = {
  s1: [
    { role: 'user', text: 'Fix the SOL leap-year clamp and run the tests.', ts: '2026-12-16T09:05:00.000Z' },
    { role: 'agent', text: 'Simulated: clamp patched (Feb 29 -> Feb 28 in non-leap years). Ask me for tests or a commit in this demo.', ts: '2026-12-16T09:12:00.000Z' },
  ],
  s2: [],
  s3: [],
};
export const APPROVAL_SEED = [
  { id: 'a1', sessionId: 's2', title: 'Run the full test suite', command: 'npm test -- --watch=false', status: 'pending', ts: '2026-12-16T08:47:00.000Z' },
  { id: 'a2', sessionId: 's1', title: 'Commit the SOL fix', command: 'git commit -m "fix: clamp SOL leap anniversary"', status: 'pending', ts: '2026-12-16T09:10:00.000Z' },
];
export const SIMULATED_PAYLOADS = [
  'ghostex://pair?host=desk.local&code=482913&space=Keystone',
  'WIFI:S:HomeNet;T:WPA;P:correct-horse;;',
  'https://example.com/ghostex/release-notes',
  '{"app":"ghostex-demo","version":"13.3.0","build":2147483647}',
  'Plain text payload from a fictional barcode label.',
];

// ------------------------------------------------------------ payload classifier
export function classifyPayload(text) {
  const t = String(text ?? '').trim();
  if (!t) return { kind: 'empty', text: t };
  if (/^ghostex:\/\//i.test(t)) {
    const fields = {};
    try {
      const u = new URL(t);
      for (const [k, v] of u.searchParams.entries()) fields[k] = v;
      return { kind: 'ghostex-pair', text: t, host: fields.host || '', code: fields.code || '', fields };
    } catch (e) {
      return { kind: 'ghostex-pair', text: t, fields };
    }
  }
  if (/^WIFI:/i.test(t)) {
    const fields = {};
    for (const m of t.matchAll(/([STP]):([^;]*);/gi)) fields[m[1].toUpperCase()] = m[2];
    return { kind: 'wifi', text: t, ssid: fields.S || '', security: fields.T || '', hasPassword: !!fields.P };
  }
  if (/^https?:\/\//i.test(t)) {
    let host = '';
    try { host = new URL(t).hostname; } catch (e) { /* keep empty */ }
    return { kind: 'url', text: t, host };
  }
  if (t.startsWith('{') && t.endsWith('}')) {
    try {
      const obj = JSON.parse(t);
      return { kind: 'json', text: t, keys: Object.keys(obj) };
    } catch (e) {
      return { kind: 'text', text: t };
    }
  }
  return { kind: 'text', text: t };
}
export function payloadSummary(p) {
  if (!p || p.kind === 'empty') return 'empty payload';
  if (p.kind === 'ghostex-pair') return `Ghostex pairing link\nhost: ${p.host || '(none)'}\ncode: ${p.code || '(none)'}` + (Object.keys(p.fields || {}).length ? `\nfields: ${JSON.stringify(p.fields)}` : '');
  if (p.kind === 'wifi') return `Wi-Fi join\nssid: ${p.ssid || '(none)'}\nsecurity: ${p.security || '(open)'}\npassword present: ${p.hasPassword ? 'yes (hidden)' : 'no'}`;
  if (p.kind === 'url') return `URL\nhost: ${p.host || '(unparsed)'}\n${p.text}`;
  if (p.kind === 'json') return `JSON object\nkeys: ${(p.keys || []).join(', ') || '(none)'}`;
  return `Plain text\n${p.text}`;
}

// ---------------------------------------------------------------- canned agent
function fakeHash(text) {
  let h = 0;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0') + 'sim';
}
export function cannedReply(text, session) {
  const t = String(text ?? '').trim();
  const low = t.toLowerCase();
  const s = session || {};
  if (low.includes('status')) {
    return `Simulated status: "${s.title || 'session'}" is ${s.status || 'unknown'} — agent ${s.agent || '?'}, model ${s.model || '?'}, branch ${s.branch || '?'}. No real computer is connected in this demo.`;
  }
  if (low.includes('test')) return 'Simulated test run: 42 passed, 0 failed (demo output — nothing actually ran on any computer).';
  if (low.includes('commit')) return `Simulated commit ${fakeHash(t + (s.project || ''))} on ${s.project || 'this project'} (demo only — nothing was committed anywhere).`;
  if (/^(hi|hello|hey)\b/.test(low)) return `Hello! This is the simulated agent for "${s.title || 'your session'}". Ask me about status, tests, or a commit.`;
  if (low.includes('?')) return 'Simulated answer: in this demo I can report status, fake a test run, or fake a commit hash. Try one of those.';
  return `Simulated reply received: "${t.slice(0, 80)}${t.length > 80 ? '…' : ''}" — this demo agent can't run real tasks. Try asking for status, tests, or a commit.`;
}
export function applyDecision(approvals, id, decision, ts) {
  return (approvals || []).map(a => (a.id === id ? { ...a, status: decision, decided_at: ts } : a));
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
function clone(x) { return JSON.parse(JSON.stringify(x)); }

function init() {
  let sessions = storage.get('gxSessions', null);
  let messages = storage.get('gxMessages', null);
  let approvals = storage.get('gxApprovals', null);
  if (!Array.isArray(sessions)) {
    sessions = clone(SESSION_SEED);
    messages = clone(MESSAGE_SEED);
    approvals = clone(APPROVAL_SEED);
    storage.set('gxSessions', sessions);
    storage.set('gxMessages', messages);
    storage.set('gxApprovals', approvals);
  }
  if (!messages || typeof messages !== 'object') messages = {};
  if (!Array.isArray(approvals)) approvals = [];
  let scans = storage.get('gxScans', []) || [];
  let selectedId = sessions.length ? sessions[0].id : null;
  let currentTab = 'sessions';

  function persistAll() {
    storage.set('gxSessions', sessions);
    storage.set('gxMessages', messages);
    storage.set('gxApprovals', approvals);
    storage.set('gxScans', scans);
  }
  function sessionById(id) { return sessions.find(s => s.id === id) || null; }
  function lastSnippet(id) {
    const list = messages[id] || [];
    return list.length ? list[list.length - 1].text : 'No messages yet.';
  }

  function renderSessions() {
    const wrap = el('sessionList');
    wrap.innerHTML = '';
    for (const s of sessions) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined sess-card';
      const head = document.createElement('div'); head.className = 'sess-head';
      const title = document.createElement('span'); title.className = 'sess-title'; title.textContent = s.title;
      const badge = document.createElement('span'); badge.className = 'ag-badge st-' + s.status; badge.textContent = s.status;
      head.append(title, badge);
      const meta = document.createElement('div'); meta.className = 'sess-meta';
      for (const t of [s.project, s.agent, `${s.model} · ${s.effort}`, s.branch]) {
        const b = document.createElement('span'); b.className = 'ag-badge ag-badge-neutral'; b.textContent = t; meta.appendChild(b);
      }
      const snip = document.createElement('div'); snip.className = 'sess-snip';
      snip.textContent = lastSnippet(s.id).slice(0, 140);
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'ag-btn ag-btn-tonal'; open.textContent = selectedId === s.id ? '● Open below' : 'Open chat';
      open.addEventListener('click', () => { selectSession(s.id); });
      actions.appendChild(open);
      card.append(head, meta, snip, actions);
      wrap.appendChild(card);
    }
    el('sessionEmpty').hidden = sessions.length > 0;
  }

  function renderChat() {
    const s = sessionById(selectedId);
    const card = el('chatCard');
    if (!s) { card.hidden = true; return; }
    card.hidden = false;
    el('chatTitle').textContent = s.title;
    el('chatMeta').textContent = `${s.agent} · ${s.model} (${s.effort}) · branch ${s.branch} · status ${s.status} — simulated`;
    const thread = el('chatThread');
    thread.innerHTML = '';
    for (const m of messages[s.id] || []) {
      const div = document.createElement('div');
      div.className = 'msg ' + (m.role === 'user' ? 'msg-user' : 'msg-agent');
      const who = document.createElement('span'); who.className = 'msg-role';
      who.textContent = m.role === 'user' ? 'YOU' : 'AGENT (SIM)';
      div.append(who, document.createTextNode(m.text));
      thread.appendChild(div);
    }
    thread.scrollTop = thread.scrollHeight;
  }
  function selectSession(id) {
    selectedId = id;
    renderSessions();
    renderChat();
    el('chatCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function pushMessage(role, text) {
    const s = sessionById(selectedId);
    if (!s) return;
    messages[s.id] = messages[s.id] || [];
    messages[s.id].push({ role, text, ts: new Date().toISOString() });
    s.updated_at = new Date().toISOString();
    persistAll();
    renderSessions();
    renderChat();
  }
  function sendPrompt(text) {
    const t = String(text ?? '').trim();
    if (!t) { el('chatMsg').textContent = 'Type a message first.'; return; }
    const s = sessionById(selectedId);
    pushMessage('user', t);
    el('chatMsg').textContent = 'Agent is replying (simulated)…';
    setTimeout(() => {
      pushMessage('agent', cannedReply(t, s));
      el('chatMsg').textContent = '';
      AG?.device?.haptic?.('success');
    }, 650);
  }
  el('sendBtn').addEventListener('click', () => {
    const v = el('promptInput').value;
    el('promptInput').value = '';
    sendPrompt(v);
  });
  el('promptInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { el('sendBtn').click(); }
  });
  el('statusBtn').addEventListener('click', () => {
    const s = sessionById(selectedId);
    if (!s) return;
    pushMessage('agent', cannedReply('status', s));
    toast('Simulated status posted');
  });

  function renderApprovals() {
    const pend = approvals.filter(a => a.status === 'pending');
    const done = approvals.filter(a => a.status !== 'pending');
    const wrap = el('approvalList');
    wrap.innerHTML = '';
    for (const a of pend) {
      const s = sessionById(a.sessionId);
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined appr-card';
      const head = document.createElement('div'); head.className = 'appr-head';
      const title = document.createElement('span'); title.className = 'appr-title'; title.textContent = a.title;
      const badge = document.createElement('span'); badge.className = 'ag-badge st-waiting'; badge.textContent = 'pending';
      head.append(title, badge);
      const meta = document.createElement('div'); meta.className = 'appr-meta';
      const b = document.createElement('span'); b.className = 'ag-badge ag-badge-neutral';
      b.textContent = s ? s.title : a.sessionId;
      meta.appendChild(b);
      const cmd = document.createElement('div'); cmd.className = 'appr-cmd'; cmd.textContent = '$ ' + a.command;
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const approve = document.createElement('button');
      approve.type = 'button'; approve.className = 'ag-btn'; approve.textContent = '✓ Approve (sim)';
      approve.addEventListener('click', () => decide(a.id, 'approved'));
      const deny = document.createElement('button');
      deny.type = 'button'; deny.className = 'ag-btn ag-btn-danger'; deny.textContent = '✕ Deny (sim)';
      deny.addEventListener('click', () => decide(a.id, 'denied'));
      actions.append(approve, deny);
      card.append(head, meta, cmd, actions);
      wrap.appendChild(card);
    }
    el('approvalEmpty').hidden = pend.length > 0;
    const dw = el('decidedList');
    dw.innerHTML = '';
    for (const a of done) {
      const row = document.createElement('div'); row.className = 'scan-row';
      const badge = document.createElement('span'); badge.className = 'ag-badge st-' + a.status; badge.textContent = a.status;
      const txt = document.createElement('span');
      const strong = document.createElement('b'); strong.textContent = a.title + ' ';
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = a.command + ' · ' + String(a.decided_at || '').slice(0, 19).replace('T', ' ');
      txt.append(strong, sub);
      row.append(badge, txt);
      dw.appendChild(row);
    }
    el('decidedEmpty').hidden = done.length > 0;
  }
  function decide(id, decision) {
    approvals = applyDecision(approvals, id, decision, new Date().toISOString());
    const a = approvals.find(x => x.id === id);
    const s = a ? sessionById(a.sessionId) : null;
    if (s && decision === 'approved' && s.status === 'waiting') s.status = 'running';
    persistAll();
    renderApprovals();
    renderSessions();
    AG?.device?.haptic?.(decision === 'approved' ? 'success' : 'error');
    toast(decision === 'approved' ? 'Approved (simulated)' : 'Denied (simulated)');
  }

  function renderScans() {
    const wrap = el('scanList');
    wrap.innerHTML = '';
    for (const sc of scans) {
      const row = document.createElement('div'); row.className = 'scan-row';
      const badge = document.createElement('span'); badge.className = 'ag-badge ag-badge-primary'; badge.textContent = sc.kind;
      const txt = document.createElement('span');
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = String(sc.payload || '').slice(0, 90) + ' · ' + String(sc.ts || '').slice(0, 19).replace('T', ' ');
      txt.appendChild(sub);
      row.append(badge, txt);
      wrap.appendChild(row);
    }
    el('scanEmpty').hidden = scans.length > 0;
  }
  function doClassify() {
    const raw = el('payloadInput').value;
    const p = classifyPayload(raw);
    el('payloadOut').textContent = payloadSummary(p);
    if (p.kind !== 'empty') {
      scans.unshift({ ts: new Date().toISOString(), kind: p.kind, payload: String(raw).trim().slice(0, 200) });
      storage.set('gxScans', scans);
      renderScans();
    }
    el('scanMsg').textContent = p.kind === 'empty' ? 'Enter a payload first.' : 'Classified as: ' + p.kind;
    el('scanMsg').classList.toggle('ok', p.kind !== 'empty');
    return p;
  }
  el('classifyBtn').addEventListener('click', doClassify);
  el('simulateScanBtn').addEventListener('click', () => {
    const pick = SIMULATED_PAYLOADS[Math.floor(Math.random() * SIMULATED_PAYLOADS.length)];
    el('payloadInput').value = pick;
    doClassify();
    AG?.device?.haptic?.('selection');
  });
  el('copyPayloadBtn').addEventListener('click', () => copyText(el('payloadOut').textContent, 'Payload result copied'));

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
      if (currentTab !== 'sessions') { showTab('sessions'); return true; }
      return false;
    });
  }

  globalThis.__ghostexCompanion = {
    classifyPayload, payloadSummary, cannedReply, applyDecision,
    state: () => ({ sessions: sessions.length, selectedId, approvalsPending: approvals.filter(a => a.status === 'pending').length, scans: scans.length, messages: Object.values(messages).reduce((n, l) => n + l.length, 0) }),
    storedScans: () => scans,
  };

  renderSessions();
  renderChat();
  renderApprovals();
  renderScans();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
