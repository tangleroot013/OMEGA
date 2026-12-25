// ============================================================================
// Keystone Health - Appeal Ready Mini App
// Material 3 Themed: Elegantly powerful UI with M3 interfaces
// ============================================================================

const AG = window.AntiGem;
const $ = (id) => document.getElementById(id);

// ============================================================================
// Material 3 theming & design system
// ============================================================================
const M3 = {
  // M3 Color Palette - Keystone Health branding
  colors: {
    primary: '#1E88E5',       // Keystone primary blue
    secondary: '#00E676',     // Health action green
    error: '#B00000',         // Error red
    warning: '#FBC02D',       // Warning amber
    info: '#039BE5',          // Info blue
    success: '#4CAF50',       // Success green
    surface: '#F5F5F5',       // Surface gray
    background: '#FAFAFA',    // Page background
    onPrimary: '#FFFFFF',     // On primary
    onSecondary: '#000000',   // On secondary
    onError: '#FFFFFF',       // On error
    onWarning: '#000000',     // On warning
    onInfo: '#FFFFFF',        // On info
    onSuccess: '#FFFFFF',     // On success
    surfaceVariant: '#EEEEEE',
    outline: '#757575',
  },
  // M3 Shape - Radii
  radius: {
    tiny: '2px',
    small: '4px',
    medium: '8px',
    large: '16px',
    round: '50%',
  },
  // M3 Elevation - Shadows
  shadow: {
    none: 'none',
    small: '0 1px 2px rgba(0,0,0,0.1)',
    medium: '0 2px 4px rgba(0,0,0,0.1)',
    large: '0 4px 8px rgba(0,0,0,0.1)',
    xl: '0 8px 16px rgba(0,0,0,0.2)',
  },
  // M3 Z-Index
  zIndex: {
    base: 0,
    overlay: 1000,
    modal: 1500,
    dropdown: 2000,
    tooltip: 3000,
  },
  // Typographic scale
  typography: {
    h1: '32px', h2: '28px', h3: '24px', h4: '20px', h5: '18px', h6: '16px',
    body1: '16px', body2: '14px', caption: '12px',
    button: '14px',
  },
};

// ============================================================================
// STATUTES (Pennsylvania Health Insurance Laws)
// ============================================================================
const STATUTES = [
  {
    key: 'act52',
    name: 'Act 52 of 2025 (SB 88)',
    topic: 'Diagnostic breast imaging cost-sharing',
    start: '2025-06-13',
    end: '2035-12-31',
    applicable: ['commercial', 'pennie'],
    excluded: ['erisa', 'medicare', 'medicaid'],
  },
  {
    key: 'act85',
    name: 'Act 85 of 2026 (HB 2464)',
    topic: 'SUD / behavioral health parity',
    start: '2026-12-21',
    end: '2035-12-31',
    applicable: ['commercial', 'pennie'],
    excluded: ['erisa', 'medicare', 'medicaid'],
  },
  {
    key: 'act68',
    name: 'Act 68 of 1998, Art. XXI',
    topic: 'Internal appeal and external review',
    start: '1999-01-01',
    end: '2035-12-31',
    applicable: ['commercial', 'pennie'],
    excluded: [],
  },
];

// ============================================================================
// PLAN TYPES
// ============================================================================
const PLAN_TYPES = ['commercial', 'pennie', 'erisa', 'medicare', 'medicaid', 'unknown'];

// ============================================================================
// TEMPLATES (Appeal checklists)
// ============================================================================
const TEMPLATES = [
  {
    id: 'cost-share',
    label: 'Cost-share',
    sub: 'Improper cost-sharing on preventive or diagnostic services (Act 52 model)',
    items: [
      { key: 'eob', label: 'Explanation of Benefits (EOB)', note: 'Shows billed, applied deductible, copay or coinsurance' },
      { key: 'itemized', label: 'Itemized provider statement / superbill', note: 'With CPT/HCPCS and ICD-10 codes' },
      { key: 'order', label: 'Clinical order or risk documentation', note: 'Imaging order or risk assessment when relevant' },
      { key: 'variance', label: 'Cost-share variance calculation', note: 'Billed vs expected in-network share' },
    ],
  },
  {
    id: 'sud',
    label: 'SUD / parity',
    sub: 'Behavioral health / SUD necessity and parity (Act 85 model)',
    items: [
      { key: 'cert', label: 'Clinician certification and referral', note: 'License, certification date, level of care requested' },
      { key: 'notes', label: 'Clinical notes / ASAM criteria summary', note: 'Plus the denial or authorization notice' },
      { key: 'nqtl', label: 'Comparable benefit / NQTL record', note: 'If challenging limits or prior authorization' },
      { key: 'denial', label: 'Denial reference ID documented', note: 'From the plan notice' },
    ],
  },
  {
    id: 'appeal',
    label: 'Appeal / review',
    sub: 'Internal appeal and external review escalation (Act 68 model)',
    items: [
      { key: 'abd', label: 'Adverse benefit determination letter', note: 'With denial date and CARC/RARC codes' },
      { key: 'eob', label: 'EOB or claim denial summary', note: 'Plus treating clinician support records' },
      { key: 'rep', label: 'Authorized representative / release form', note: 'Only if filed by a representative' },
      { key: 'expedited', label: 'Physician certification for expedited review', note: 'Only if requesting expedited review' },
    ],
  },
];

// ============================================================================
// STATE MANAGEMENT
// ============================================================================
let templateId = 'cost-share';
let checks = {};
let saved = [];
let planType = 'commercial';
let serviceDate = '';
let denialDate = '';

// ============================================================================
// DOM ELEMENTS (cached)
// ============================================================================
const elem = {
  templateChips: $('templateChips'),
  templateSub: $('templateSub'),
  checklist: $('checklist'),
  progressBar: $('progressBar'),
  progressLabel: $('progressLabel'),
  applicabilityRows: $('applicabilityRows'),
  deadlineBody: $('deadlineBody'),
  planType: $('planType'),
  serviceDate: $('serviceDate'),
  denialDate: $('denialDate'),
  saveBtn: $('saveBtn'),
  resetBtn: $('resetBtn'),
  shareBtn: $('shareBtn'),
  navbar: $('navbar'),
  savedList: $('savedList'),
  progress: { bar: $('progressBar'), label: $('progressLabel') },
  // M3 themed elements
  primaryBtn: $('primaryBtn'),
  secondaryBtn: $('secondaryBtn'),
  themeToggle: $('themeToggle'),
};

// ============================================================================
// M3 STYLING HELPERS
// ============================================================================
function m3Color(className, colorKey) {
  const color = M3.colors[colorKey];
  if (!color) return;
  const els = document.getElementsByClassName(className);
  for (const el of els) { el.style.color = color; }
}

function m3Radius(className, radiusKey) {
  const radius = M3.radius[radiusKey];
  if (!radius) return;
  const els = document.getElementsByClassName(className);
  for (const el of els) { el.style.borderRadius = radius; }
}

function m3Shadow(className, shadowKey) {
  const shadow = M3.shadow[shadowKey];
  if (!shadow) return;
  const els = document.getElementsByClassName(className);
  for (const el of els) { el.style.boxShadow = shadow; }
}

function m3ButtonStyle(btn, variant = 'primary') {
  const colors = variant === 'primary' ? M3.colors.primary :
                 variant === 'secondary' ? M3.colors.secondary :
                 variant === 'error' ? M3.colors.error :
                 variant === 'success' ? M3.colors.success : M3.colors.warning;
  const onColor = variant === 'primary' ? M3.colors.onPrimary :
                  variant === 'secondary' ? M3.colors.onSecondary :
                  variant === 'error' ? M3.colors.onError :
                  variant === 'success' ? M3.colors.onSuccess : M3.colors.onWarning;
  btn.style.background = colors;
  btn.style.color = onColor;
  btn.style.borderRadius = M3.radius.medium;
  btn.style.padding = '8px 16px';
  btn.style.fontWeight = '500';
  btn.style.border = 'none';
  btn.style.cursor = 'pointer';
  btn.style.fontFamily = 'system-ui, -apple-system, sans-serif';
}

function m3CardStyle(card, variant = 'filled') {
  card.style.background = M3.colors.surface;
  card.style.borderRadius = M3.radius.medium;
  card.style.boxShadow = M3.shadow.medium;
  card.style.padding = '16px';
  card.style.margin = '8px 0';
  if (variant === 'outlined') {
    card.style.border = '1px solid ' + M3.colors.outline;
    card.style.background = 'transparent';
  }
  if (variant === 'text') {
    card.style.boxShadow = 'none';
    card.style.padding = '8px';
  }
}

// ============================================================================
// RENDER FUNCTIONS (M3 Styled)
// ============================================================================
function renderChips() {
  const box = elem.templateChips;
  box.innerHTML = '';
  for (const t of TEMPLATES) {
    const b = document.createElement('button');
    b.className = `ag-chip${t.id === templateId ? ' is-selected' : ''}`;
    b.textContent = t.label;
    b.onclick = () => {
      templateId = t.id;
      checks = {};
      renderChips();
      renderChecklist();
      renderApplicability();
      if (AG.device) AG.device.haptic('selection');
    };
    // M3 button styling
    m3ButtonStyle(b, 'primary');
    box.appendChild(b);
  }
  elem.templateSub.textContent = TEMPLATES.find((t) => t.id === templateId)?.sub || '';
}

function renderChecklist() {
  const box = elem.checklist;
  box.innerHTML = '';
  let done = 0;
  for (const item of TEMPLATES.find((t) => t.id === templateId)?.items || []) {
    const checked = !!checks[item.key];
    done += checked ? 1 : 0;
    const row = document.createElement('label');
    row.className = 'check-row ag-chip';
    row.style.background = M3.colors.surface;
    row.style.borderRadius = M3.radius.small;
    row.style.padding = '8px 12px';
    row.style.margin = '4px 0';
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.gap = '8px';
    row.innerHTML =
      '<input type="checkbox" class="ag-checkbox' + (checked ? ' ag-checkbox--checked' : '') + '"' +
      '><span class="check-body" style="flex: 1;"><span>' + item.label + '</span><div class="check-note" style="color: ' + M3.colors.onSurfaceVariant + '; font-size: 12px;;">' + item.note + '</div></span>' ;
    row.querySelector('input').onchange = (e) => {
      checks[item.key] = e.target.checked;
      if (AG.device) AG.device.haptic('light');
      updateProgress();
    };
    box.appendChild(row);
  }
  updateProgress();
}

function updateProgress() {
  const t = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const done = TEMPLATES[0]?.items?.filter((i) => checks[i.key]).length || 0;
  const pct = t.items?.length ? Math.round((done / t.items.length) * 100) : 0;
  elem.progress.bar.style.setProperty('--value', pct + '%');
  elem.progress.label.textContent = done + ' of ' + t.items.length + ' ready (' + pct + '%)';
}

// M3 progress bar styling
elem.progress.bar.style.background = M3.colors.surface;
elem.progress.bar.style.height = '8px';
elem.progress.bar.style.borderRadius = M3.radius.small;
elem.progress.bar.style.transition = 'width 0.3s ease';
elem.progress.label.style.color = M3.colors.onPrimary;
elem.progress.label.style.fontWeight = '500';
elem.progress.label.style.fontSize = '14px';

// M3 statute pill styling
function m3Pill(className, color) {
  const pill = document.querySelector(className);
  if (pill) {
    pill.style.background = color;
    pill.style.color = M3.colors.onPrimary;
    pill.style.borderRadius = M3.radius.small;
    pill.style.padding = '4px 8px';
    pill.style.fontSize = '12px';
    pill.style.fontWeight = '500';
  }
}

// ============================================================================
// APPLICABILITY RENDERING
// ============================================================================
function renderApplicability() {
  const pt = (elem.planType.value || '').trim().toLowerCase();
  const sd = elem.serviceDate.value || '';
  const box = elem.applicabilityRows;
  box.innerHTML = '';
  for (const st of STATUTES) {
    const r = evaluateStatute(st, planType || pt, serviceDate || sd);
    const div = document.createElement('div');
    div.className = 'statute-row ag-card ag-card-outlined';
    div.style.background = M3.colors.surface;
    div.style.border = '1px solid ' + M3.colors.outline;
    div.style.borderRadius = M3.radius.medium;
    div.style.margin = '4px 0';
    div.style.transition = 'background 0.2s';
    div.onmouseover = () => div.style.background = M3.colors.surfaceVariant;
    div.onmouseout = () => div.style.background = M3.colors.surface;
    div.innerHTML =
      '<div style="display: flex; justify-content: space-between; align-items: center;">' +
      '<div><strong>' + st.name + '</strong> <span class="state-pill" style="background: ' + (r.state === 'applicable' ? M3.colors.success : r.state === 'inapplicable' ? M3.colors.error : M3.colors.warning) + '; color: ' + M3.colors.onPrimary + ';">' + r.state + '</span></div>' +
      '</div>' +
      '<div class="ag-caption ag-muted" style="font-size: 12px; color: ' + M3.colors.onSurfaceVariant + ';">' + st.topic + '</div>' +
      '<div class="ag-body-s" style="font-size: 13px; color: ' + M3.colors.onSurface + ';">' + r.reason + '</div>';
    box.appendChild(div);
  }
}

// ============================================================================
// STATE MANAGEMENT FUNCTIONS
// ============================================================================
function renderSaved() {
  const box = elem.savedList;
  box.innerHTML = '';
  if (!saved.length) {
    box.innerHTML =
      '<div class="ag-empty" style="padding: 32px; color: ' + M3.colors.onSurfaceVariant + ';">' +
      '<div class="ag-empty-icon">≡</div>' +
      '<div class="ag-empty-title">No saved cases</div>' +
      '<p>Prepare a case and tap Save case.</p></div>';
    return;
  }
  for (const c of saved) {
    const t = TEMPLATES.find((x) => x.id === c.templateId) || TEMPLATES[0];
    const done = TEMPLATES[0]?.items?.filter((i) => c.checks[i.key]).length || 0;
    const card = document.createElement('section');
    card.className = 'ag-card ag-card-outlined saved-item';
    m3CardStyle(card, 'outlined');
    card.style.border = '1px solid ' + M3.colors.outline;
    card.style.transition = 'transform 0.2s, box-shadow 0.2s';
    card.onmouseover = () => {
      card.style.transform = 'translateY(-2px)';
      card.style.boxShadow = M3.shadow.medium;
    };
    card.onmouseout = () => {
      card.style.transform = 'translateY(0)';
      card.style.boxShadow = M3.shadow.medium;
    };
    card.innerHTML =
      '<div class="ag-card-title" style="color: ' + M3.colors.onSurface + '; font-size: 14px;">' + t.label + ' · ' + (c.planType || 'unknown') + '</div>' +
      '<div class="saved-meta" style="color: ' + M3.colors.onSurfaceVariant + '; font-size: 12px; margin-top: 4px;">' + c.at + ' · ' + done + '/' + t.items.length + ' items · service ' + (c.serviceDate || '?') + '</div>';
    const actions = document.createElement('div');
    actions.className = 'ag-card-actions';
    actions.style.display = 'flex';
    actions.style.gap = '8px';
    actions.style.marginTop = '8px';
    const open = document.createElement('button');
    open.className = 'ag-btn ag-btn-text';
    m3ButtonStyle(open, 'primary');
    open.textContent = 'Open';
    open.onclick = () => {
      templateId = c.templateId;
      checks = { ...c.checks };
      elem.planType.value = c.planType || '';
      elem.serviceDate.value = c.serviceDate || '';
      elem.denialDate.value = c.denialDate || '';
      showTab('plan');
      renderChips(); renderChecklist(); renderApplicability(); renderDeadline();
    };
    const del = document.createElement('button');
    del.className = 'ag-btn ag-btn-text';
    m3ButtonStyle(del, 'error');
    del.textContent = 'Delete';
    del.onclick = () => {
      saved = saved.filter((x) => x.id !== c.id);
      persistSaved();
      renderSaved();
    };
    actions.append(open, del);
    card.appendChild(actions);
    box.appendChild(card);
  }
}

function showTab(tab) {
  const VIEWS = ['plan', 'saved'];
  for (const v of VIEWS) {
    const hidden = document.getElementById('view-' + v);
    if (hidden) hidden.classList.toggle('hidden', v !== tab);
  }
  document.querySelectorAll('.ag-navbar-item').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.tab === tab);
  });
  if (tab === 'saved') renderSaved();
}

elem.navbar.addEventListener('click', (e) => {
  const item = e.target.closest('.ag-navbar-item');
  if (item) showTab(item.dataset.tab);
});

$('saveBtn').addEventListener('click', () => {
  const t = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const done = TEMPLATES[0]?.items?.filter((i) => checks[i.key]).length || 0;
  if (!done) { if (AG.ui) AG.ui.toast('Check at least one item first'); return; }
  saved.unshift({
    id: 'k' + Date.now(), at: new Date().toLocaleString(), templateId,
    checks: { ...checks }, planType: elem.planType.value, serviceDate: elem.serviceDate.value, denialDate: elem.denialDate.value,
  });
  persistSaved();
  if (AG.ui) AG.ui.toast('Case saved');
  if (AG.device) AG.device.haptic('success');
});

elem.resetBtn.addEventListener('click', async () => {
  const ok = await (AG.ui ? AG.ui.confirm({ title: 'Reset this case?', message: 'Checklist and context are cleared.', ok: 'Reset', destructive: true }) : confirm('Reset this case?'));
  if (!ok) return;
  checks = {};
  elem.planType.value = ''; elem.serviceDate.value = ''; elem.denialDate.value = '';
  renderChecklist(); renderApplicability(); renderDeadline();
});

// ============================================================================
// SHARED UTILITIES
// ============================================================================
function persistSaved() {
  try {
    localStorage.setItem('keystone_appeal_saved', JSON.stringify(saved));
  } catch (e) {
    console.log('LocalStorage not available, using in-memory only');
  }
}

function loadSaved() {
  try {
    const data = localStorage.getItem('keystone_appeal_saved');
    if (data) saved = JSON.parse(data);
  } catch (e) {
    saved = [];
  }
}

// ============================================================================
// STATUTE EVALUATION (Contrarian Angle: conditional applicability)
// ============================================================================
function evaluateStatute(statute, planType, serviceDate) {
  if (!serviceDate) return { state: 'inconclusive', reason: 'no service date entered' };
  if (serviceDate < statute.start || serviceDate > statute.end) {
    return { state: 'inapplicable', reason: 'outside effective window ' + statute.start + ' to ' + statute.end };
  }
  if (statute.excluded.includes(planType)) {
    return { state: 'inapplicable', reason: 'plan type "' + planType + '" is excluded (federal program or ERISA self-funded)' };
  }
  if (!PLAN_TYPES.includes(planType) || planType === 'unknown') {
    return { state: 'inconclusive', reason: 'verify plan regulatory type' };
  }
  if (statute.applicable.includes(planType)) {
    return { state: 'applicable', reason: 'state-regulated plan inside effective window' };
  }
  return { state: 'inconclusive', reason: 'plan type not classified' };
}

// ============================================================================
// EVENT HANDLERS (M3-enhanced)
// ============================================================================
function renderDeadline() {
  // Placeholder for deadline calculation
  elem.deadlineBody.innerHTML = '<div class="ag-body-s" style="color: ' + M3.colors.onSurface + ';">Appeal deadlines vary by statute and plan type. Consult the specific statute for exact timelines.</div>';
}

function renderSaved() {
  const box = elem.savedList;
  box.innerHTML = '';
  if (!saved.length) {
    box.innerHTML =
      '<div class="ag-empty" style="padding: 32px; color: ' + M3.colors.onSurfaceVariant + ';">' +
      '<div class="ag-empty-icon">≡</div>' +
      '<div class="ag-empty-title">No saved cases</div>' +
      '<p>Prepare a case and tap Save case.</p></div>';
    return;
  }
  for (const c of saved) {
    const t = TEMPLATES.find((x) => x.id === c.templateId) || TEMPLATES[0];
    const done = TEMPLATES[0]?.items?.filter((i) => c.checks[i.key]).length || 0;
    const card = document.createElement('section');
    card.className = 'ag-card ag-card-outlined saved-item';
    m3CardStyle(card, 'outlined');
    card.style.border = '1px solid ' + M3.colors.outline;
    card.style.transition = 'transform 0.2s, box-shadow 0.2s';
    card.onmouseover = () => {
      card.style.transform = 'translateY(-2px)';
      card.style.boxShadow = M3.shadow.medium;
    };
    card.onmouseout = () => {
      card.style.transform = 'translateY(0)';
      card.style.boxShadow = M3.shadow.medium;
    };
    card.innerHTML =
      '<div class="ag-card-title" style="color: ' + M3.colors.onSurface + '; font-size: 14px;">' + t.label + ' · ' + (c.planType || 'unknown') + '</div>' +
      '<div class="saved-meta" style="color: ' + M3.colors.onSurfaceVariant + '; font-size: 12px; margin-top: 4px;">' + c.at + ' · ' + done + '/' + t.items.length + ' items · service ' + (c.serviceDate || '?') + '</div>';
    const actions = document.createElement('div');
    actions.className = 'ag-card-actions';
    actions.style.display = 'flex';
    actions.style.gap = '8px';
    actions.style.marginTop = '8px';
    const open = document.createElement('button');
    open.className = 'ag-btn ag-btn-text';
    m3ButtonStyle(open, 'primary');
    open.textContent = 'Open';
    open.onclick = () => {
      templateId = c.templateId;
      checks = { ...c.checks };
      elem.planType.value = c.planType || '';
      elem.serviceDate.value = c.serviceDate || '';
      elem.denialDate.value = c.denialDate || '';
      showTab('plan');
      renderChips(); renderChecklist(); renderApplicability(); renderDeadline();
    };
    const del = document.createElement('button');
    del.className = 'ag-btn ag-btn-text';
    m3ButtonStyle(del, 'error');
    del.textContent = 'Delete';
    del.onclick = () => {
      saved = saved.filter((x) => x.id !== c.id);
      persistSaved();
      renderSaved();
    };
    actions.append(open, del);
    card.appendChild(actions);
    box.appendChild(card);
  }
}

function showTab(tab) {
  const VIEWS = ['plan', 'saved'];
  for (const v of VIEWS) {
    const hidden = document.getElementById('view-' + v);
    if (hidden) hidden.classList.toggle('hidden', v !== tab);
  }
  document.querySelectorAll('.ag-navbar-item').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.tab === tab);
  });
  if (tab === 'saved') renderSaved();
}

elem.navbar.addEventListener('click', (e) => {
  const item = e.target.closest('.ag-navbar-item');
  if (item) showTab(item.dataset.tab);
});

$('saveBtn').addEventListener('click', () => {
  const t = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const done = TEMPLATES[0]?.items?.filter((i) => checks[i.key]).length || 0;
  if (!done) { if (AG.ui) AG.ui.toast('Check at least one item first'); return; }
  saved.unshift({
    id: 'k' + Date.now(), at: new Date().toLocaleString(), templateId,
    checks: { ...checks }, planType: elem.planType.value, serviceDate: elem.serviceDate.value, denialDate: elem.denialDate.value,
  });
  persistSaved();
  if (AG.ui) AG.ui.toast('Case saved');
  if (AG.device) AG.device.haptic('success');
});

elem.resetBtn.addEventListener('click', async () => {
  const ok = await (AG.ui ? AG.ui.confirm({ title: 'Reset this case?', message: 'Checklist and context are cleared.', ok: 'Reset', destructive: true }) : confirm('Reset this case?'));
  if (!ok) return;
  checks = {};
  elem.planType.value = ''; elem.serviceDate.value = ''; elem.denialDate.value = '';
  renderChecklist(); renderApplicability(); renderDeadline();
});

// ============================================================================
// INITIALIZATION (M3 Themed)
// ============================================================================
// M3 themed CSS variables
document.documentElement.style.setProperty('--m3-primary', M3.colors.primary);
document.documentElement.style.setProperty('--m3-surface', M3.colors.surface);
document.documentElement.style.setProperty('--m3-on-surface', M3.colors.onSurface);

renderChips();
renderChecklist();
renderApplicability();
renderDeadline();
loadSaved();
renderSaved();

// ============================================================================
// KEYBOARD SHORTCUTS (Accessibility)
// ============================================================================
document.addEventListener('keydown', (e) => {
  // Escape key to close modals/back navigation
  if (e.key === 'Escape') {
    const active = document.querySelector('.ag-navbar-item.is-active');
    if (active && active.dataset.tab !== 'plan') {
      showTab('plan');
      e.preventDefault();
    }
  }
  // Enter key on focused checkbox
  if (e.key === 'Enter') {
    const checkbox = document.activeElement;
    if (checkbox && checkbox.type === 'checkbox') {
      checkbox.click();
      e.preventDefault();
    }
  }
});

// ============================================================================
// SHARE FUNCTIONALITY
// ============================================================================
elem.shareBtn.addEventListener('click', () => {
  const t = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const lines = ['Appeal Ready - ' + t.label, t.sub, 'Plan: ' + (elem.planType.value || 'unknown'), 'Service date: ' + (elem.serviceDate.value || '?'), 'Denial date: ' + (elem.denialDate.value || '?'), ''];
  for (const item of TEMPLATES[0]?.items || []) lines.push((checks[item.key] ? '[x] ' : '[ ] ') + item.label);
  if (AG.device) AG.device.share({ title: 'Appeal checklist', text: lines.join('\n') });
});

// ============================================================================
// ANTIGEM BACK BUTTON HANDLER
// ============================================================================
AntiGem.onBack(() => {
  const active = document.querySelector('.ag-navbar-item.is-active');
  if (active && active.dataset.tab !== 'plan') { showTab('plan'); return true; }
  return false;
});

// ============================================================================
// ACCESSIBILITY ANNOUNCEMENTS
// ============================================================================
function announce(message) {
  const ariaLive = document.querySelector('[role="status"]');
  if (ariaLive) {
    ariaLive.setAttribute('aria-live', 'polite');
    ariaLive.textContent = message;
  }
}

// Announce initial state
announce('Appeal Ready checklist loaded. Select a dispute type to begin.');
