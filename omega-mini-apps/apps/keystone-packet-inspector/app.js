// ============================================================================
// Keystone Health - Packet Inspector Mini App
// Material 3 Themed: Claim packet analysis with M3 interfaces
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
// CLAIM PACKET STRUCTURE
// ============================================================================
const claimPacketTemplate = {
  policyId: '',
  serviceDate: '',
  billedAmount: '',
  allowedAmount: '',
  paidAmount: '',
  gfeVariance: '',
  denialReason: '',
  memberId: '',
  clmId: '',
  cptCodes: [],
  icdCodes: [],
};

// ============================================================================
// STATE MANAGEMENT
// ============================================================================
let packet = { ...claimPacketTemplate };
let analysisResults = {};

// ============================================================================
// DOM ELEMENTS
// ============================================================================
const elem = {
  policyId: $('policyId'),
  serviceDate: $('serviceDate'),
  billedAmount: $('billedAmount'),
  allowedAmount: $('allowedAmount'),
  paidAmount: $('paidAmount'),
  gfeVariance: $('gfeVariance'),
  denialReason: $('denialReason'),
  memberId: $('memberId'),
  clmId: $('clmId'),
  cptCodes: $('cptCodes'),
  icdCodes: $('icdCodes'),
  analyzeBtn: $('analyzeBtn'),
  resetBtn: $('resetBtn'),
  results: $('results'),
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
// FORMAT HELPERS
// ============================================================================
function formatCurrency(amount) {
  if (!amount || amount === '') return '$0.00';
  return '$' + parseFloat(amount).toFixed(2);
}

function formatPercentage(val) {
  if (!val || val === '') return 'N/A';
  return parseFloat(val).toFixed(1) + '%';
}

// ============================================================================
// ANALYSIS LOGIC
// ============================================================================
function analyzePacket() {
  // Collect form data
  packet = {
    policyId: elem.policyId.value.trim(),
    serviceDate: elem.serviceDate.value,
    billedAmount: elem.billedAmount.value.trim(),
    allowedAmount: elem.allowedAmount.value.trim(),
    paidAmount: elem.paidAmount.value.trim(),
    gfeVariance: elem.gfeVariance.value.trim(),
    denialReason: elem.denialReason.value.trim(),
    memberId: elem.memberId.value.trim(),
    clmId: elem.clmId.value.trim(),
    cptCodes: elem.cptCodes.value ? elem.cptCodes.value.split(',').map(s => s.trim()).filter(s => s) : [],
    icdCodes: elem.icdCodes.value ? elem.icdCodes.value.split(',').map(s => s.trim()).filter(s => s) : [],
  };
  
  // Validation
  if (!packet.policyId) {
    announce('Please enter a policy ID.');
    return;
  }
  if (!packet.serviceDate) {
    announce('Please enter a service date.');
    return;
  }
  
  // Financial analysis
  const billed = parseFloat(packet.billedAmount) || 0;
  const allowed = parseFloat(packet.allowedAmount) || 0;
  const paid = parseFloat(packet.paidAmount) || 0;
  const gfe = parseFloat(packet.gfeVariance) || 0;
  
  // M3-styled analysis results
  const variance = Math.abs(billed - allowed);
  const overpayment = paid > allowed ? paid - allowed : 0;
  const underpayment = paid < allowed ? allowed - paid : 0;
  const gfeVarianceStatus = gfe > 400 ? '⚠ Above threshold' : gfe === 400 ? '✓ At threshold' : '✓ Within threshold';
  
  elem.results.innerHTML = `
    <div class="ag-card ag-card-filled" style="
      background: ${M3.colors.surface};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
      box-shadow: ${M3.shadow.medium};
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 14px;">Claim Packet Analysis</div>
      <div class="ag-grid" style="width: 100%; border-collapse: collapse; margin: ${M3.radius.medium} 0 0 0;">
        <div style="padding: ${M3.radius.small} ${M3.radius.medium};">
          <div style="display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid ${M3.colors.outline}; padding: ${M3.radius.small} 0 0 0;">
            <span style="color: ${M3.colors.onSurfaceVariant}; font-size: 12px;">Category</span>
            <span style="color: ${M3.colors.onSurface}; font-weight: 500;">Amount</span>
          </div>
          <div style="padding: ${M3.radius.small} 0;">
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">Billed Amount</span>
              <span style="color: ${billed > allowed ? M3.colors.error : M3.colors.onSurfaceVariant}; font-weight: 500;">${formatCurrency(billed)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">Allowed Amount</span>
              <span style="color: ${M3.colors.onSurfaceVariant}; font-weight: 500;">${formatCurrency(allowed)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">Paid Amount</span>
              <span style="color: ${paid > allowed ? M3.colors.error : M3.colors.success}; font-weight: 500;">${formatCurrency(paid)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">GFE Variance</span>
              <span style="color: ${gfe > 400 ? M3.colors.error : gfe === 400 ? M3.colors.warning : M3.colors.success}; font-weight: 500;">$${gfe.toFixed(2)} ${gfeVarianceStatus}</span>
            </div>
          </div>
        </div>
        <div style="padding: ${M3.radius.small} ${M3.radius.medium};">
          <div style="display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid ${M3.colors.outline}; padding: ${M3.radius.small} 0 0 0;">
            <span style="color: ${M3.colors.onSurfaceVariant}; font-size: 12px;">Category</span>
            <span style="color: ${M3.colors.onSurface}; font-weight: 500;">Value</span>
          </div>
          <div style="padding: ${M3.radius.small} 0;">
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">Variance (billed vs allowed)</span>
              <span style="color: ${variance > 400 ? M3.colors.error : variance === 400 ? M3.colors.warning : M3.colors.success}; font-weight: 500;">$${variance.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">Overpayment</span>
              <span style="color: ${overpayment > 0 ? M3.colors.error : M3.colors.success}; font-weight: 500;">${formatCurrency(overpayment)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">Underpayment</span>
              <span style="color: ${underpayment > 0 ? M3.colors.error : M3.colors.success}; font-weight: 500;">${formatCurrency(underpayment)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin: ${M3.radius.small} 0;">
              <span style="color: ${M3.colors.onSurface}; flex: 1;">Paid > Allowed</span>
              <span style="color: ${paid > allowed ? M3.colors.warning : M3.colors.onSurfaceVariant}; font-weight: 500;">${paid > allowed ? 'Yes' : 'No'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    ${packet.cptCodes.length > 0 ? `
    <div class="ag-card ag-card-outlined" style="
      background: ${M3.colors.surface};
      border: 1px solid ${M3.colors.outline};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px;">CPT Codes (${packet.cptCodes.length})</div>
      <div class="ag-body-s" style="font-size: 13px; line-height: 1.6; color: ${M3.colors.onSurface};">
        ${packet.cptCodes.map((c, i) => `<div key="${i}" style="margin: ${M3.radius.small} 0;">CPT ${i + 1}: ${c}</div>`).join('')}
      </div>
    </div>` : ''}
    
    ${packet.icdCodes.length > 0 ? `
    <div class="ag-card ag-card-outlined" style="
      background: ${M3.colors.surface};
      border: 1px solid ${M3.colors.outline};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px;">ICD-10 Codes (${packet.icdCodes.length})</div>
      <div class="ag-body-s" style="font-size: 13px; line-height: 1.6; color: ${M3.colors.onSurface};">
        ${packet.icdCodes.map((c, i) => `<div key="${i}" style="margin: ${M3.radius.small} 0;">ICD-10 ${i + 1}: ${c}</div>`).join('')}
      </div>
    </div>` : ''}
    
    ${packet.denialReason ? `
    <div class="ag-card ag-card-filled" style="
      background: ${M3.colors.surface};
      border-radius: ${M3.radius.medium};
      padding: ${M3.radius.medium};
      margin: ${M3.radius.medium} 0;
      box-shadow: ${M3.shadow.small};
    ">
      <div class="ag-card-title" style="color: ${M3.colors.onSurface}; font-size: 13px;">Denial Reason</div>
      <div class="ag-body-s" style="font-size: 13px; line-height: 1.5; color: ${M3.colors.onSurface};">
        ${packet.denialReason}
      </div>
    </div>` : ''}
  `;
  
  analysisResults = { ...packet, variance, overpayment, underpayment, gfeVarianceStatus };
  announce('Claim packet analysis complete.');
}

// ============================================================================
// RESET FUNCTIONALITY
// ============================================================================
elem.resetBtn.addEventListener('click', () => {
  packet = { ...claimPacketTemplate };
  analysisResults = {};
  elem.policyId.value = '';
  elem.serviceDate.value = '';
  elem.billedAmount.value = '';
  elem.allowedAmount.value = '';
  elem.paidAmount.value = '';
  elem.gfeVariance.value = '';
  elem.denialReason.value = '';
  elem.memberId.value = '';
  elem.clmId.value = '';
  elem.cptCodes.value = '';
  elem.icdCodes.value = '';
  elem.results.innerHTML = '';
  announce('Reset complete. Enter claim packet data to analyze.');
});

// ============================================================================
// THEMING & INITIALIZATION
// ============================================================================
renderUI();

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
announce('Packet Inspector loaded. Enter claim packet data for analysis.');
// Initialize on page load
document.addEventListener('DOMContentLoaded', () => renderUI());
