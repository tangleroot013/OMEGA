// Keystone Dispute Packet Builder — offline mini app.
// Mirrors ~/Keystone_Health Android-local logic:
//   MainActivity.buildDisputePacketJson (envelope), GfeThreshold ($400 PPDR),
//   IngestionChecks (vague denial tokens + zero-payment anomaly),
//   schema/dispute_packet.schema.json + schema/evidence_record.schema.json.
// No network, no permissions. Drafts/packets live in AntiGem.storage only.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const DISCLAIMER = 'Informational only. Not legal advice. Verify dates, amounts, and eligibility before sending any dispute.';
export const PPDR_THRESHOLD_CENTS = 40000;
const VAGUE_TOKENS = new Set(['', 'N/A', 'NA', 'NONE', 'NULL', 'OTHER', 'OTHERS', 'MISC', 'MISCELLANEOUS', 'UNKNOWN', 'PENDING', 'TBD']);
export const SHA256_RE = /^[a-fA-F0-9]{64}$/;

// ------------------------------------------------------------ money (cents)
export function parseCents(str) {
  if (str === null || str === undefined) return null;
  const s = String(str).trim().replace(/[$,]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const [intPart, fracPart = ''] = body.split('.');
  let cents = BigInt(intPart) * 100n + BigInt((fracPart + '00').slice(0, 2));
  if (fracPart[2] && fracPart[2] >= '5') cents += 1n; // HALF_UP at the cent
  const n = Number(cents);
  return neg ? -n : n;
}
export function formatCents(c) {
  if (c === null || c === undefined || Number.isNaN(c)) return '';
  const sign = c < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(c));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export function evaluateGfe(gfeStr, billedStr) {
  const g = parseCents(gfeStr), b = parseCents(billedStr);
  if (g === null || b === null) return { ok: false, error: 'Enter both amounts as numbers, e.g. 1200 or 1200.50.' };
  if (g < 0 || b < 0) return { ok: false, error: 'Amounts must be non-negative.' };
  const variance = b - g;
  const status = variance >= PPDR_THRESHOLD_CENTS ? 'PPDR_ELIGIBLE_OVER_400'
    : variance > 0 ? 'VARIANCE_UNDER_400_THRESHOLD' : 'AT_OR_BELOW_GFE';
  return {
    ok: true, gfeCents: g, billedCents: b, varianceCents: variance,
    gfe: formatCents(g), billed: formatCents(b), variance: formatCents(variance), status,
  };
}
export function gfeReasoning(v) {
  return `variance = billed - estimate = ${v.billed} - ${v.gfe} = ${v.variance}\nthreshold = 400.00\nstatus = ${v.status}`;
}

// ---------------------------------------------------------- ingestion checks
export function isVagueDenialReason(reason) {
  if (reason === null || reason === undefined) return true;
  const cleaned = String(reason).trim().toUpperCase().replace(/\s+/g, ' ');
  if (VAGUE_TOKENS.has(cleaned) || cleaned.length < 8) return true;
  const tokens = cleaned.match(/[A-Z0-9]+(?:\/[A-Z0-9]+)*/g) || [];
  return tokens.length > 0 && tokens.every(t => VAGUE_TOKENS.has(t));
}
export function hasZeroPaymentAnomaly(allowedCents, paidCents, denialCode) {
  return (allowedCents || 0) > 0 && (paidCents || 0) === 0 && !String(denialCode ?? '').trim();
}

// ------------------------------------------------------------------- packets
export function deriveFindings(draft) {
  const findings = [];
  if (draft.kind === 'gfe_check') {
    const v = evaluateGfe(draft.gfe, draft.billed);
    if (v.ok && v.status === 'PPDR_ELIGIBLE_OVER_400') {
      findings.push({ severity: 'WARN', rule_id: 'GFE-PPDR-400', message: `Variance ${v.variance} is at or over the $400.00 PPDR threshold (45 CFR 149.620).` });
    } else if (v.ok && v.status === 'VARIANCE_UNDER_400_THRESHOLD') {
      findings.push({ severity: 'INFO', rule_id: 'GFE-VARIANCE-UNDER-400', message: `Billed exceeds the estimate by ${v.variance}, under the $400.00 PPDR threshold.` });
    }
  }
  if (draft.kind === 'ingestion_check') {
    if (isVagueDenialReason(draft.denialReason)) {
      findings.push({ severity: 'WARN', rule_id: 'ING-VAGUE-DENIAL', message: 'Denial reason looks vague or like a placeholder — request the specific rationale.' });
    }
    const allowed = parseCents(draft.allowed) ?? 0;
    const paid = parseCents(draft.paid) ?? 0;
    if (hasZeroPaymentAnomaly(allowed, paid, draft.denialCode)) {
      findings.push({ severity: 'WARN', rule_id: 'ING-ZERO-PAYMENT', message: `Allowed ${formatCents(allowed)} with $0.00 paid and no denial code — unexplained zero-payment anomaly.` });
    }
  }
  for (const f of draft.manualFindings || []) {
    findings.push({ severity: f.severity || 'INFO', rule_id: f.rule_id || 'MAN-1', message: f.message });
  }
  return findings;
}

export function buildFields(draft) {
  const fields = {};
  if (draft.kind === 'gfe_check') {
    const v = evaluateGfe(draft.gfe, draft.billed);
    if (v.ok) { fields.gfe = v.gfe; fields.billed = v.billed; fields.variance = v.variance; fields.status = v.status; }
  }
  if (draft.kind === 'ingestion_check') {
    const allowed = parseCents(draft.allowed) ?? 0;
    const paid = parseCents(draft.paid) ?? 0;
    fields.allowed = formatCents(allowed);
    fields.paid = formatCents(paid);
    fields.vague_denial = String(isVagueDenialReason(draft.denialReason));
    fields.zero_payment_anomaly = String(hasZeroPaymentAnomaly(allowed, paid, draft.denialCode));
    fields.denial_code_present = String(!!String(draft.denialCode || '').trim());
  }
  return fields;
}

export function buildPacket(draft, generatedAtIso) {
  const findings = deriveFindings(draft);
  const packet = {
    packet_type: 'keystone_dispute_packet',
    packet_kind: 'on_device_check_summary',
    schema_version: '1.0',
    packet_spec_version: '1',
    generated_at: generatedAtIso,
    source: 'miniapp_packet_builder',
    engine: 'android-local',
    kind: draft.kind || 'manual_summary',
    pii_included: false,
  };
  if (String(draft.claimId || '').trim()) packet.claim_id = String(draft.claimId).trim();
  packet.status = draft.status || 'draft';
  packet.finding_count = findings.length;
  packet.findings = findings;
  packet.fields = buildFields(draft);
  packet.evidence = (draft.evidence || []).map(e => ({ ...e }));
  packet.disclaimer = DISCLAIMER;
  return packet;
}

export function validatePacket(packet) {
  const issues = [];
  const ok = [];
  const need = (cond, label) => { (cond ? ok : issues).push(label); };
  need(packet && packet.packet_type === 'keystone_dispute_packet', 'packet_type = keystone_dispute_packet');
  need(!packet || !packet.packet_kind || ['full_audit_packet', 'on_device_check_summary'].includes(packet.packet_kind), 'packet_kind is a known kind');
  need(!!packet?.schema_version, 'schema_version present');
  need(packet?.packet_spec_version === '1', 'packet_spec_version = "1"');
  need(packet?.engine === 'android-local' || packet?.engine === 'python-full', 'engine is python-full or android-local');
  need(packet?.pii_included === false, 'pii_included = false (no raw PII)');
  const findings = Array.isArray(packet?.findings) ? packet.findings : [];
  need(packet?.finding_count === findings.length, 'finding_count matches findings length');
  let evOk = true;
  for (const e of packet?.evidence || []) {
    if (!e.evidence_uid || !e.retention_class || !e.source_path || !e.collected_at || !SHA256_RE.test(e.sha256 || '')) evOk = false;
  }
  need(evOk, 'evidence records have required fields + 64-hex sha256');
  return { ok: ok.map(t => ({ ok: true, text: t })), issues: issues.map(t => ({ ok: false, text: t })) };
}

export function validateEvidenceInput(ev) {
  if (!String(ev.evidence_uid || '').trim()) return 'evidence_uid is required.';
  if (!String(ev.source_path || '').trim()) return 'source_path is required.';
  if (!SHA256_RE.test(String(ev.sha256 || '').trim())) return 'sha256 must be exactly 64 hex characters.';
  if (!String(ev.retention_class || '').trim()) return 'retention_class is required.';
  return null;
}

export function packetToDraft(packet) {
  const f = packet.fields || {};
  const manual = (packet.findings || []).filter(x => String(x.rule_id || '').startsWith('MAN-'))
    .map(x => ({ severity: x.severity || 'INFO', rule_id: x.rule_id, message: x.message || '' }));
  return {
    claimId: packet.claim_id || '',
    kind: packet.kind || 'manual_summary',
    status: packet.status || 'draft',
    gfe: f.gfe || '', billed: f.billed || '',
    denialReason: '', allowed: f.allowed || '', paid: f.paid || '', denialCode: f.denial_code_present === 'true' ? '(was present)' : '',
    manualFindings: manual,
    evidence: packet.evidence || [],
    generatedAt: packet.generated_at || new Date().toISOString(),
  };
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) {
  if (AG?.ui?.toast) AG.ui.toast(msg);
  else console.log('toast:', msg);
}
async function copyText(text, what = 'Copied') {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('clipboard unavailable');
    AG?.device?.haptic?.('success');
    toast(what);
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — long-press the preview to select and copy manually');
  }
}

function defaultDraft() {
  return {
    claimId: '', kind: 'gfe_check', status: 'draft',
    gfe: '', billed: '',
    denialReason: '', allowed: '', paid: '', denialCode: '',
    manualFindings: [], evidence: [],
    generatedAt: new Date().toISOString(),
  };
}

function init() {
  let draft = { ...defaultDraft(), ...(storage.get('draft', {}) || {}) };
  let packets = storage.get('packets', []) || [];
  let currentTab = 'build';
  let manCounter = (draft.manualFindings || []).length;

  const $ = {
    claimId: el('claimId'), kind: el('kindSel'), status: el('statusSel'),
    gfe: el('gfeInput'), billed: el('billedInput'), gfeResult: el('gfeResult'),
    denial: el('denialInput'), allowed: el('allowedInput'), paid: el('paidInput'), code: el('denialCodeInput'),
    ingResult: el('ingResult'),
    gfeSection: el('gfeSection'), ingSection: el('ingSection'),
  };

  function syncInputs() {
    $.claimId.value = draft.claimId || '';
    $.kind.value = draft.kind || 'gfe_check';
    $.status.value = draft.status || 'draft';
    $.gfe.value = draft.gfe || ''; $.billed.value = draft.billed || '';
    $.denial.value = draft.denialReason || ''; $.allowed.value = draft.allowed || '';
    $.paid.value = draft.paid || ''; $.code.value = draft.denialCode || '';
    syncSections();
  }
  function syncSections() {
    $.gfeSection.hidden = $.kind.value !== 'gfe_check';
    $.ingSection.hidden = $.kind.value !== 'ingestion_check';
  }
  function readInputs() {
    draft.claimId = $.claimId.value; draft.kind = $.kind.value; draft.status = $.status.value;
    draft.gfe = $.gfe.value; draft.billed = $.billed.value;
    draft.denialReason = $.denial.value; draft.allowed = $.allowed.value;
    draft.paid = $.paid.value; draft.denialCode = $.code.value;
  }
  function saveDraft() { storage.set('draft', draft); }

  function renderChecks() {
    const v = evaluateGfe(draft.gfe, draft.billed);
    $.gfeResult.textContent = v.ok ? gfeReasoning(v) : (draft.gfe || draft.billed ? v.error : 'Enter both amounts to run the $400 threshold check (45 CFR 149.620).');
    const allowed = parseCents(draft.allowed) ?? 0;
    const paid = parseCents(draft.paid) ?? 0;
    const vague = isVagueDenialReason(draft.denialReason);
    const zero = hasZeroPaymentAnomaly(allowed, paid, draft.denialCode);
    $.ingResult.textContent =
      `vague_denial = ${vague}\nzero_payment_anomaly = ${zero}\n` +
      ((vague || zero) ? 'Flagged for review — see derived findings in the packet.' : 'No ingestion flags from the entered values.');
  }

  function renderFindings() {
    const wrap = el('findingsList');
    wrap.innerHTML = '';
    for (const f of draft.manualFindings || []) {
      const row = document.createElement('div'); row.className = 'finding-row';
      const badge = document.createElement('span');
      badge.className = 'ag-badge sev-' + (f.severity || 'INFO');
      badge.textContent = f.severity || 'INFO';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = f.rule_id + ': ';
      txt.append(strong, document.createTextNode(f.message));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove finding');
      del.addEventListener('click', () => {
        draft.manualFindings = draft.manualFindings.filter(x => x.rule_id !== f.rule_id);
        saveDraft(); renderFindings(); renderPacket();
      });
      row.append(badge, txt, del);
      wrap.appendChild(row);
    }
    el('findingsEmpty').hidden = (draft.manualFindings || []).length > 0;
  }

  function renderEvidence() {
    const wrap = el('evList');
    wrap.innerHTML = '';
    for (const e of draft.evidence || []) {
      const row = document.createElement('div'); row.className = 'ev-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = e.evidence_uid;
      const sub = document.createElement('div'); sub.className = 'sub';
      sub.textContent = `${e.source_path} · sha256 ${String(e.sha256).slice(0, 12)}… · ${e.verification_status || 'unverified'}`;
      txt.append(strong, sub);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove evidence record');
      del.addEventListener('click', () => {
        draft.evidence = draft.evidence.filter(x => x.evidence_uid !== e.evidence_uid);
        saveDraft(); renderEvidence(); renderPacket();
      });
      row.append(txt, del);
      wrap.appendChild(row);
    }
    el('evEmpty').hidden = (draft.evidence || []).length > 0;
  }

  let currentPacket = null;
  function renderPacket() {
    readInputs();
    currentPacket = buildPacket(draft, draft.generatedAt);
    el('packetPreview').textContent = JSON.stringify(currentPacket, null, 2) + '\n';
    const v = validatePacket(currentPacket);
    const list = el('validationList');
    list.innerHTML = '';
    for (const item of [...v.ok, ...v.issues]) {
      const li = document.createElement('li');
      const mark = document.createElement('span');
      mark.className = item.ok ? 'ok' : 'bad';
      mark.textContent = item.ok ? '✓ ' : '✗ ';
      li.append(mark, document.createTextNode(item.text));
      list.appendChild(li);
    }
  }
  function refreshAll() { readInputs(); saveDraft(); syncSections(); renderChecks(); renderFindings(); renderEvidence(); renderPacket(); }

  // inputs
  for (const input of [$.claimId, $.kind, $.status, $.gfe, $.billed, $.denial, $.allowed, $.paid, $.code]) {
    input.addEventListener('input', refreshAll);
    input.addEventListener('change', refreshAll);
  }

  // manual findings
  el('addFindingBtn').addEventListener('click', () => {
    const text = el('findingText').value.trim();
    if (!text) { toast('Type a finding message first'); el('findingText').focus(); return; }
    manCounter++;
    draft.manualFindings = draft.manualFindings || [];
    draft.manualFindings.push({ severity: el('findingSev').value, rule_id: `MAN-${manCounter}`, message: text });
    el('findingText').value = '';
    saveDraft(); renderFindings(); renderPacket();
    AG?.device?.haptic?.('success');
    toast('Finding added');
  });

  // evidence
  el('addEvBtn').addEventListener('click', () => {
    const ev = {
      evidence_uid: el('evUid').value.trim(),
      retention_class: el('evRetention').value.trim(),
      source_path: el('evPath').value.trim(),
      sha256: el('evSha').value.trim().toLowerCase(),
      collected_at: new Date().toISOString(),
      disposition: el('evDisposition').value,
      verification_status: 'unverified',
      ...(String(el('claimId').value || '').trim() ? { claim_id: String(el('claimId').value).trim() } : {}),
    };
    const err = validateEvidenceInput(ev);
    const msg = el('evMsg');
    if (err) { msg.textContent = err; msg.classList.remove('ok'); return; }
    draft.evidence = draft.evidence || [];
    if (draft.evidence.some(x => x.evidence_uid === ev.evidence_uid)) { msg.textContent = 'That evidence_uid is already in this packet.'; msg.classList.remove('ok'); return; }
    draft.evidence.push(ev);
    msg.textContent = `Added ${ev.evidence_uid} (format-valid sha256; marked unverified).`;
    msg.classList.add('ok');
    el('evUid').value = ''; el('evPath').value = ''; el('evSha').value = ''; el('evRetention').value = '';
    saveDraft(); renderEvidence(); renderPacket();
  });

  // packet actions
  el('refreshBtn').addEventListener('click', () => {
    draft.generatedAt = new Date().toISOString();
    saveDraft(); renderPacket(); toast('Timestamp refreshed');
  });
  el('copyPacketBtn').addEventListener('click', () => copyText(JSON.stringify(currentPacket, null, 2) + '\n', 'Packet JSON copied — save as summary.json'));
  el('sharePacketBtn').addEventListener('click', async () => {
    const text = JSON.stringify(currentPacket, null, 2) + '\n';
    if (AG?.device?.share) await AG.device.share({ title: 'keystone-dispute-packet.json', text });
    else copyText(text);
  });
  el('savePacketBtn').addEventListener('click', () => {
    draft.generatedAt = new Date().toISOString();
    saveDraft(); renderPacket();
    packets.unshift({ savedAt: draft.generatedAt, packet: currentPacket });
    storage.set('packets', packets);
    el('packetMsg').textContent = 'Saved to library.';
    AG?.device?.haptic?.('success');
    renderLibrary();
    toast('Packet saved');
  });

  // library
  function renderLibrary() {
    const wrap = el('libList');
    wrap.innerHTML = '';
    el('libStats').textContent = packets.length ? `${packets.length} saved packet${packets.length === 1 ? '' : 's'} (on this phone only)` : '';
    for (const entry of packets) {
      const p = entry.packet;
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined lib-card';
      const head = document.createElement('div'); head.className = 'lib-head';
      const title = document.createElement('span'); title.className = 'lib-title';
      title.textContent = p.claim_id || '(no claim ID)';
      const badge = document.createElement('span'); badge.className = 'ag-badge ag-badge-primary';
      badge.textContent = p.status || 'draft';
      head.append(title, badge);
      const meta = document.createElement('div'); meta.className = 'lib-meta';
      for (const t of [p.kind || '?', `${p.finding_count ?? (p.findings || []).length} findings`, `${(p.evidence || []).length} evidence`, String(p.generated_at || '').slice(0, 19).replace('T', ' ')]) {
        const b = document.createElement('span'); b.className = 'ag-badge ag-badge-neutral'; b.textContent = t; meta.appendChild(b);
      }
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const load = document.createElement('button');
      load.type = 'button'; load.className = 'ag-btn ag-btn-tonal'; load.textContent = 'Load into builder';
      load.addEventListener('click', () => {
        draft = { ...defaultDraft(), ...packetToDraft(p) };
        manCounter = draft.manualFindings.length;
        saveDraft(); syncInputs(); refreshAll(); showTab('build');
        toast('Packet loaded into builder');
      });
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy JSON';
      copy.addEventListener('click', () => copyText(JSON.stringify(p, null, 2) + '\n'));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger'; del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        const ok = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Delete this saved packet?', message: p.claim_id || '(no claim ID)', ok: 'Delete', destructive: true })
          : confirm('Delete this saved packet?');
        if (!ok) return;
        packets = packets.filter(x => x !== entry);
        storage.set('packets', packets);
        renderLibrary(); toast('Deleted');
      });
      actions.append(load, copy, del);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
    el('libEmpty').hidden = packets.length > 0;
  }
  renderLibrary();

  // tabs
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
      if (currentTab !== 'build') { showTab('build'); return true; }
      return false;
    });
  }

  syncInputs();
  refreshAll();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
