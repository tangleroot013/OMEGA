// ============================================================================
// Keystone Health - Claim Check Mini App
// Material 3 Themed: Elegantly powerful UI for statute evaluation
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
// STATE MANAGEMENT
// ============================================================================
let selectedStatute = '';
let planSelection = '';
let serviceDate = '';

// ============================================================================
// DOM ELEMENTS
// ============================================================================
const elem = {
  statuteChips: $('statuteChips'),
  statuteSub: $('statuteSub'),
  planSelect: $('planSelect'),
  serviceDateInput: $('serviceDate'),
  applicability: $('applicability'),
  resultBody: $('resultBody'),
  resetBtn: $('resetBtn'),
  results: $('results'),
  // M3 themed elements
  primaryBtn: $('primaryBtn'),
  clearBtn: $('clearBtn'),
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
function renderChips() {
  const box = elem.statuteChips;
  box.innerHTML = '';
  // We'll render statute cards instead of chips for better M3 experience
  box.innerHTML = `
    <div style="display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-start;">
      ${STATUTES.map(st => `
        <button class="ag-chip" style="
          background: ${M3.colors.surface};
          color: ${M3.colors.onSurface};
          border-radius: ${M3.radius.medium};
          padding: ${M3.radius.small} ${M3.radius.large};
          font-size: 13px;
          font-weight: 500;
          border: 1px solid ${M3.colors.outline};
          transition: all 0.2s;
          cursor: pointer;
        " onmouseover="this.style.background='${M3.colors.surfaceVariant}'" onmouseout="this.style.background='${M3.colors.surface}'" onclick="selectStatute('${st.key}')">
          <span style="display: flex; align-items: center; gap: 6px;">
            <strong>${st.name}</strong>
            <span style="font-size: 10px; color: ${M3.colors.onSurfaceVariant};">(${st.topic.substring(0, 20)}...</span>
          </span>
        </button>
      `).join('')}
    </div>
  `;
}

function selectStatute(key) {
  selectedStatute = key;
  renderChips();
  renderStatuteDetails(key);
}

function renderStatuteDetails(key) {
  const st = STATUTES.find(s => s.key === key);
  if (!st) return;
  
  elem.statuteSub.innerHTML = `
    <div class="ag-card ag-card-filled" style="
      background: ${M3.colors.surface};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 14px;">
        ${st.name}
      </div>
      <div class="ag-body-s" style="font-size: 13px; color: ${M3.colors.onSurfaceVariant};">
        ${st.topic}
      </div>
      <div style="margin-top: ${M3.radius.small}; padding: ${M3.radius.small}; background: ${M3.colors.surfaceVariant}; border-radius: ${M3.radius.small};">
        <strong>Effective window:</strong> ${st.start} to ${st.end}
      </div>
    </div>
  `;
  
  // Show plan type selector
  elem.planSelect.innerHTML = `
    <label class="ag-field" style="font-size: 13px;">
      <span class="ag-label" style="color: ${M3.colors.onSurface};">Plan regulatory type</span>
      <select class="ag-input" id="planSel" style="
        width: 100%;
        padding: ${M3.radius.small} ${M3.radius.medium};
        border-radius: ${M3.radius.small};
        border: 1px solid ${M3.colors.outline};
        background: ${M3.colors.background};
        color: ${M3.colors.onSurface};
        font-size: 13px;
      ">
        <option value="">Select plan type</option>
        ${PLAN_TYPES.map(pt => `<option value="${pt}">${pt}</option>`).join('')}
      </select>
    </label>
  `;
  
  // Show service date input
  elem.serviceDateInput.innerHTML = `
    <label class="ag-field" style="font-size: 13px;">
      <span class="ag-label" style="color: ${M3.colors.onSurface};">Service date</span>
      <input type="date" class="ag-input" id="svcDate" style="
        width: 100%;
        padding: ${M3.radius.small} ${M3.radius.medium};
        border-radius: ${M3.radius.small};
        border: 1px solid ${M3.colors.outline};
        background: ${M3.colors.background};
        color: ${M3.colors.onSurface};
        font-size: 13px;
      " />
    </label>
  `;
  
  // Show applicability result
  elem.applicability.innerHTML = '<p class="ag-body-s" style="color: ' + M3.colors.onSurface + '; font-size: 13px;">Select a plan type and service date to evaluate applicability.</p>';
  elem.resultBody.innerHTML = '';
}

// ============================================================================
// EVALUATION LOGIC
// ============================================================================
function evaluateApplicability() {
  const plan = document.getElementById('planSel')?.value || '';
  const date = document.getElementById('svcDate')?.value || '';
  
  if (!plan || !date) {
    elem.applicability.innerHTML = '<p class="ag-body-s" style="color: ' + M3.colors.onSurfaceVariant + ';">Select plan type and service date.</p>';
    elem.resultBody.innerHTML = '';
    return;
  }
  
  const st = STATUTES.find(s => s.key === selectedStatute);
  if (!st) return;
  
  const result = evaluateStatute(st, plan, date);
  
  // M3-styled result card
  const pillColor = result.state === 'applicable' ? M3.colors.success :
                    result.state === 'inapplicable' ? M3.colors.error : M3.colors.warning;
  
  elem.applicability.innerHTML = `
    <div class="ag-card ag-card-outlined" style="
      background: ${M3.colors.surface};
      border: 1px solid ${M3.colors.outline};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: ${M3.radius.small};">
        <span>
          <strong>Result:</strong> <span class="state-pill" style="background: ${pillColor}; color: ${M3.colors.onPrimary}; border-radius: ${M3.radius.small}; padding: ${M3.radius.small} ${M3.radius.large}; font-size: 12px; font-weight: 500;">
            ${result.state.toUpperCase()}
          </span>
        </span>
        <button class="ag-btn ag-btn-text" style="font-size: 12px; padding: 4px 8px;" onclick="copyResult()">Copy</button>
      </div>
      <div class="ag-body-s" style="color: ${M3.colors.onSurface}; font-size: 13px;">
        ${result.reason}
      </div>
      <div style="margin-top: ${M3.radius.small}; padding: ${M3.radius.small}; background: ${M3.colors.surfaceVariant}; border-radius: ${M3.radius.small};">
        <strong>Statute:</strong> ${st.name} <br>
        <strong>Topic:</strong> ${st.topic} <br>
        <strong>Plan:</strong> ${plan} <br>
        <strong>Service date:</strong> ${date}
      </div>
    </div>
  `;
  
  // Enhanced result body
  elem.resultBody.innerHTML = `
    <div class="ag-card ag-card-filled" style="
      background: ${M3.colors.surface};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
      box-shadow: ${M3.shadow.small};
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px;">Applicability Analysis</div>
      <div class="ag-body-s" style="font-size: 13px; line-height: 1.5; color: ${M3.colors.onSurface};">
        <p><strong>Plan type:</strong> ${plan === 'erisa' ? 'ERISA (federal, preempts state law)' : plan === 'medicare' ? 'Medicare (federal age 65+)' : plan === 'medicaid' ? 'Medicaid (state/federal)' : plan === 'pennie' ? 'Pennie (PA health insurance exchange)' : 'Commercial (private insurance)'}</p>
        <p><strong>Statute effective window:</strong> ${st.start} to ${st.end}</p>
        <p><strong>Service date:</strong> ${date}</p>
        ${result.state === 'applicable' ? '<p><span style="color: ' + M3.colors.success + '; font-weight: 500;">✓ This statute applies to your plan type within the effective window.</span></p>' : ''}
        ${result.state === 'inapplicable' ? '<p><span style="color: ' + M3.colors.error + '; font-weight: 500;">✗ This statute does not apply — either the plan type is excluded or the service date is outside the effective window.</span></p>' : ''}
        ${result.state === 'inconclusive' ? '<p><span style="color: ' + M3.colors.warning + '; font-weight: 500;">? Cannot determine — verify plan regulatory type and service date.</span></p>' : ''}
        <p><strong>Reason:</strong> ${result.reason}</p>
      </div>
    </div>
  `;
}

// ============================================================================
// COPY TO CLIPBOARD
// ============================================================================
function copyResult() {
  const resultText = `Appeal Ready - Applicability Analysis

Statute: ${document.querySelector('.ag-card-title') ? document.querySelector('.ag-card-title').textContent : 'N/A'}
Result: ${document.querySelector('.state-pill') ? document.querySelector('.state-pill').textContent : 'N/A'}
Reason: ${document.querySelector('.ag-body-s') ? document.querySelector('.ag-body-s').textContent : 'N/A'}
Plan type: [selected]
Service date: [selected]

Generated via Keystone Health Forensic Audit Engine.
`;
  if (AG.device) {
    AG.device.clipboard({ text: resultText });
    announce('Result copied to clipboard');
  } else {
    navigator.clipboard.writeText(resultText);
    announce('Result copied to clipboard');
  }
}

// ============================================================================
// RESET FUNCTIONALITY
// ============================================================================
elem.resetBtn.addEventListener('click', () => {
  selectedStatute = '';
  planSelection = '';
  serviceDate = '';
  renderChips();
  elem.statuteSub.innerHTML = '';
  elem.planSelect.innerHTML = '';
  elem.serviceDateInput.innerHTML = '';
  elem.applicability.innerHTML = '<p class="ag-body-s" style="color: ' + M3.colors.onSurfaceVariant + ';">Select a statute to begin.</p>';
  elem.resultBody.innerHTML = '';
  announce('Reset complete. Select a statute to begin.');
});

// ============================================================================
// INITIALIZATION (M3 Themed)
// ============================================================================
document.documentElement.style.setProperty('--m3-primary', M3.colors.primary);
document.documentElement.style.setProperty('--m3-surface', M3.colors.surface);

renderChips();
renderStatuteDetails('');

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
announce('Claim Check loaded. Select a statute to evaluate applicability for Pennsylvania health insurance laws.');
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  renderChips();
});
