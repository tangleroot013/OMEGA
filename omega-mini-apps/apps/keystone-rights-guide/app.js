// ============================================================================
// Keystone Health - Rights Guide Mini App
// Material 3 Themed: Statute compliance guide with M3 interfaces
// ============================================================================

const AG = window.AntiGem;
const $ = (id) => document.getElementById(id);

// ============================================================================
// Material 3 theming & design system
// ============================================================================
const M3 = {
  colors: {
    primary: '#1E88E5',
    secondary: '#00E676',
    error: '#B00000',
    warning: '#FBC02D',
    info: '#039BE5',
    success: '#4CAF50',
    surface: '#F5F5F5',
    background: '#FAFAFA',
    onPrimary: '#FFFFFF',
    onSecondary: '#000000',
    onError: '#FFFFFF',
    onWarning: '#000000',
    onInfo: '#FFFFFF',
    onSuccess: '#FFFFFF',
    surfaceVariant: '#EEEEEE',
    outline: '#757575',
  },
  radius: {
    tiny: '2px',
    small: '4px',
    medium: '8px',
    large: '16px',
    round: '50%',
  },
  shadow: {
    none: 'none',
    small: '0 1px 2px rgba(0,0,0,0.1)',
    medium: '0 2px 4px rgba(0,0,0,0.1)',
    large: '0 4px 8px rgba(0,0,0,0.1)',
    xl: '0 8px 16px rgba(0,0,0,0.2)',
  },
  zIndex: {
    base: 0,
    overlay: 1000,
    modal: 1500,
    dropdown: 2000,
    tooltip: 3000,
  },
  typography: {
    h1: '32px', h2: '28px', h3: '24px', h4: '20px', h5: '18px', h6: '16px',
    body1: '16px', body2: '14px', caption: '12px',
    button: '14px',
  },
};

// ============================================================================
// PENNSYLVANIA HEALTH INSURANCE STATUTES GUIDE
// ============================================================================
const STATUTE_GUIDE = [
  {
    key: 'act52',
    name: 'Act 52 of 2025 (SB 88)',
    category: 'Cost-Sharing',
    description: 'Addresses diagnostic breast imaging cost-sharing requirements for state-regulated plans.',
    effectiveWindow: 'June 13, 2025 - December 31, 2035',
    applicability: ['commercial', 'pennie'],
    exclusions: ['erisa', 'medicare', 'medicaid'],
    keyProvisions: [
      'Must cover diagnostic mammography without cost-sharing for in-network providers',
      'Applies to commercial and Pennie plans',
      'Excludes ERISA self-funded plans, Medicare, and Medicaid',
      'Annual preventive screening covered at 100%',
      'Prior authorization cannot be required for preventive services',
    ],
    patientRights: [
      'Right to coverage without copay or deductible for preventive diagnostic imaging',
      'Right to in-network provider selection',
      'Right to appeal denial of coverage',
      'Right to clear explanation of benefits',
    ],
    commonIssues: [
      'Unexpected cost-sharing charges for "diagnostic" vs "preventive"',
      'Network status confusion',
      'Prior authorization requirements',
    ],
  },
  {
    key: 'act85',
    name: 'Act 85 of 2026 (HB 2464)',
    category: 'Behavioral Health',
    description: 'Addresses SUD / behavioral health parity requirements for state-regulated plans.',
    effectiveWindow: 'December 21, 2026 - December 31, 2035',
    applicability: ['commercial', 'pennie'],
    exclusions: ['erisa', 'medicare', 'medicaid'],
    keyProvisions: [
      'Parity between medical/surgical and behavioral health benefits',
      'Equal limits on visits, days, and financial requirements',
      'Comparable benefit (NQTL) transparency requirements',
      'Autistic spectrum disorder coverage parity',
      'Parity for substance use disorder treatment',
    ],
    patientRights: [
      'Right to equal coverage for mental health and substance use disorder treatment',
      'Right to parity in visit limits and financial requirements',
      'Right to NQTL documentation review',
      'Right to confidential treatment',
      'Right to continuous treatment without unreasonable delays',
    ],
    commonIssues: [
      'Unequal visit limits between medical and behavioral health',
      'Different copay/coinsurance amounts',
      'NQTL restrictions without transparency',
      'Autistic disorder coverage gaps',
    ],
  },
  {
    key: 'act68',
    name: 'Act 68 of 1998, Art. XXI',
    category: 'Appeals',
    description: 'Internal appeal and external review rights for denied claims.',
    effectiveWindow: 'January 1, 1999 - December 31, 2035',
    applicability: ['commercial', 'pennie'],
    exclusions: [],
    keyProvisions: [
      'Internal appeal right within 180 days of denial',
      'External review right if internal appeal denied',
      'Expedited review available for urgent cases',
      'De novo external review standard',
      'Binding external review decision',
    ],
    patientRights: [
      'Right to internal appeal within 180 days',
      'Right to external review if internal appeal denied',
      'Right to expedited review for urgent cases',
      'Right to representation by authorized representative',
      'Right to continuation of benefits during appeal',
    ],
    commonIssues: [
      'Missing appeal deadline',
      'Inadequate internal appeal process',
      'External review denial on technical grounds',
      'Failure to continue benefits during appeal',
    ],
  },
];

// ============================================================================
// STATE MANAGEMENT
// ============================================================================
let selectedStatute = '';
let planType = '';

// ============================================================================
// DOM ELEMENTS
// ============================================================================
const elem = {
  statuteSelect: $('statuteSelect'),
  planSelect: $('planSelect'),
  guideBody: $('guideBody'),
  rightsBody: $('rightsBody'),
  issuesBody: $('issuesBody'),
  selectedStatuteDisplay: $('selectedStatute'),
  // M3 themed elements
  primaryBtn: $('primaryBtn'),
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

// ============================================================================
// RENDER FUNCTIONS (M3 Styled)
// ============================================================================
function renderStatuteGuide() {
  // M3 themed CSS variables
  document.documentElement.style.setProperty('--m3-primary', M3.colors.primary);
  document.documentElement.style.setProperty('--m3-surface', M3.colors.surface);
  
  // Statute selector
  elem.statuteSelect.innerHTML = `
    <label class="ag-field" style="font-size: 14px; margin-bottom: ${M3.radius.small};">
      <span class="ag-label" style="color: ${M3.colors.onSurface};">Select Statute</span>
      <select class="ag-input" id="stSelect" style="
        width: 100%;
        padding: ${M3.radius.small} ${M3.radius.medium};
        border-radius: ${M3.radius.small};
        border: 1px solid ${M3.colors.outline};
        background: ${M3.colors.background};
        color: ${M3.colors.onSurface};
        font-size: 14px;
      " onchange="renderStatuteDetails()">
        <option value="">-- Select a statute --</option>
        ${STATUTE_GUIDE.map(s => `<option value="${s.key}">${s.name}</option>`).join('')}
      </select>
    </label>
  `;
  
  // Initialize with empty state
  elem.guideBody.innerHTML = `
    <div class="ag-card ag-card-outlined" style="
      background: ${M3.colors.surface};
      border: 1px solid ${M3.colors.outline};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 14px;">Statute Guide</div>
      <div class="ag-body-s" style="font-size: 13px; color: ${M3.colors.onSurfaceVariant};">
        Select a statute from the dropdown to view the patient rights guide.
      </div>
    </div>
  `;
  
  elem.rightsBody.innerHTML = '';
  elem.issuesBody.innerHTML = '';
}

function renderStatuteDetails() {
  const key = document.getElementById('stSelect').value;
  if (!key) return;
  
  selectedStatute = key;
  const guide = STATUTE_GUIDE.find(s => s.key === key);
  if (!guide) return;
  
  elem.selectedStatuteDisplay.textContent = guide.name;
  
  // M3 card for statute overview
  elem.guideBody.innerHTML = `
    <div class="ag-card ag-card-filled" style="
      background: ${M3.colors.surface};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
      box-shadow: ${M3.shadow.medium};
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 15px; margin-bottom: ${M3.radius.small};">
        ${guide.name}
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin: ${M3.radius.small} 0; padding: ${M3.radius.small} 0; border-bottom: 1px solid ${M3.colors.outline};">
        <span style="color: ${M3.colors.onSurfaceVariant}; font-size: 12px;">${guide.category}</span>
        <span style="color: ${M3.colors.onSurfaceVariant}; font-size: 12px;">${guide.effectiveWindow}</span>
      </div>
      <p style="font-size: 13px; line-height: 1.6; color: ${M3.colors.onSurface}; margin: ${M3.radius.small} 0;">
        ${guide.description}
      </p>
    </div>
    
    <div class="ag-card ag-card-outlined" style="
      background: ${M3.colors.surface};
      border: 1px solid ${M3.colors.outline};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px;">Patient Rights</div>
      <ul style="font-size: 13px; line-height: 1.8; color: ${M3.colors.onSurface}; margin: 0;">
        ${guide.patientRights.map((right, i) => `<li key="${i}" style="margin: ${M3.radius.small} 0 0 0; padding-left: ${M3.radius.small}; border-left: 2px solid ${M3.colors.primary};">${right}</li>`).join('')}
      </ul>
    </div>
    
    ${guide.commonIssues && guide.commonIssues.length > 0 ? `
    <div class="ag-card ag-card-filled" style="
      background: ${M3.colors.surfaceVariant};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px; margin-bottom: ${M3.radius.small};">
        Common Issues & Solutions
      </div>
      <ul style="font-size: 13px; line-height: 1.6; color: ${M3.colors.onSurfaceVariant}; margin: 0;">
        ${guide.commonIssues.map((issue, i) => `<li key="${i}" style="margin: ${M3.radius.small} 0 0 0; padding-left: ${M3.radius.small};">${issue}</li>`).join('')}
      </ul>
    </div>` : ''}
  `;
  
  // Rights body
  elem.rightsBody.innerHTML = `
    <div class="ag-card ag-card-filled" style="
      background: ${M3.colors.surface};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
      box-shadow: ${M3.shadow.medium};
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px;">Patient Rights Summary</div>
      <p style="font-size: 13px; line-height: 1.6; color: ${M3.colors.onSurface};">
        ${guide.patientRights.join('. ')}.
      </p>
    </div>
  `;
  
  // Issues body
  elem.issuesBody.innerHTML = guide.commonIssues && guide.commonIssues.length > 0
    ? `
    <div class="ag-card ag-card-outlined" style="
      background: ${M3.colors.surface};
      border: 1px solid ${M3.colors.outline};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px;">Common Issues</div>
      <p style="font-size: 13px; line-height: 1.6; color: ${M3.colors.onSurfaceVariant};">
        ${guide.commonIssues.join('. ')}.
      </p>
    </div>` : '';
}

// ============================================================================
// PLAN TYPE SELECTION
// ============================================================================
function renderPlanType() {
  elem.planSelect.innerHTML = `
    <label class="ag-field" style="font-size: 14px; margin: ${M3.radius.small} 0;">
      <span class="ag-label" style="color: ${M3.colors.onSurface};">Plan Type</span>
      <select class="ag-input" id="planSel" style="
        width: 100%;
        padding: ${M3.radius.small} ${M3.radius.medium};
        border-radius: ${M3.radius.small};
        border: 1px solid ${M3.colors.outline};
        background: ${M3.colors.background};
        color: ${M3.colors.onSurface};
        font-size: 14px;
      " onchange="renderApplicability()">
        <option value="">Select plan type</option>
        <option value="commercial">Commercial Insurance</option>
        <option value="pennie">Pennie (PA Health Insurance Exchange)</option>
        <option value="erisa">ERISA Self-Funded</option>
        <option value="medicare">Medicare (Age 65+)</option>
        <option value="medicaid">Medicaid</option>
      </select>
    </label>
  `;
}

// ============================================================================
// APPLICABILITY CHECK
// ============================================================================
function renderApplicability() {
  const plan = document.getElementById('planSel').value;
  const key = document.getElementById('stSelect').value;
  
  if (!plan || !key) return;
  
  const guide = STATUTE_GUIDE.find(s => s.key === key);
  if (!guide) return;
  
  const applicable = guide.applicability.includes(plan);
  
  elem.results.innerHTML = `
    <div class="ag-card ag-card-${applicable ? 'filled' : 'outlined'} ag-card-filled" style="
      background: ${applicable ? M3.colors.success : M3.colors.surface};
      border: ${applicable ? 'none' : '1px solid ' + M3.colors.outline};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
      box-shadow: ${applicable ? M3.shadow.small : M3.shadow.none};
    ">
      <div class="ag-card-title" style="color: ${applicable ? M3.colors.onSuccess : M3.colors.onSurfaceVariant}; font-size: 13px;">
        Applicability: ${applicable ? 'APPLICABLE' : 'NOT APPLICABLE'}
      </div>
      <div class="ag-body-s" style="font-size: 13px; color: ${M3.colors.onSurface};">
        <p>${guide.name} ${applicable ? 'applies to your plan type (' + plan + ')' : 'does not apply to your plan type (' + plan + ')'}</p>
        <p>Effective window: ${guide.effectiveWindow}</p>
        ${!applicable ? '<p><strong>Exclusions:</strong> ' + guide.exclusions.join(', ') + '</strong></p>' : ''}
      </div>
    </div>
  `;
}

// ============================================================================
// RESET FUNCTIONALITY
// ============================================================================
function resetGuide() {
  selectedStatute = '';
  planType = '';
  document.getElementById('stSelect').value = '';
  document.getElementById('planSel').value = '';
  elem.guideBody.innerHTML = '';
  elem.rightsBody.innerHTML = '';
  elem.issuesBody.innerHTML = '';
  elem.results.innerHTML = '';
  announce('Guide reset. Select a statute to begin.');
}

// ============================================================================
// THEMING & INITIALIZATION
// ============================================================================
renderStatuteGuide();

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
announce('Rights Guide loaded. Select a Pennsylvania statute to view patient rights.');
// Initialize on page load
document.addEventListener('DOMContentLoaded', () => renderStatuteGuide());
