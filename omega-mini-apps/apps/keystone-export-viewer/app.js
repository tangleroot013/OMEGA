// ============================================================================
// Keystone Health - Export Viewer Mini App
// Material 3 Themed: File hashing and claim preview with M3 interfaces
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
// FILE HASHING (SHA-256 - FIPS 180-4)
// ============================================================================
const k = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(msg) {
  const buf = new TextEncoder().encode(msg);
  const h = new Uint32Array(64);
  for (let i = 0; i < 64; i++) h[i] = k[i];
  
  let len = msg.length;
  let nblk = Math.floor((msg.length + 8 >> 6) + 1);
  let blk = new Uint8Array(nblk << 6);
  for (let i = 0; i < msg.length; i++) blk[i] = msg.charCodeAt(i);
  blk[len] = 0x80;
  const oldLen = len * 8;
  for (let i = 0; i < nblk - 1; i++) {
    const al = blk[32 * i + 31] << 8 | blk[32 * i + 30];
    const ah = blk[32 * i + 29] << 24 | blk[32 * i + 28];
    const w = new Uint32Array(64);
    for (let j = 0; j < 16; j++) {
      w[j] = blk[32 * i + j] << 24 | blk[32 * i + j + 1] << 16 | blk[32 * i + j + 2] << 8 | blk[32 * i + j + 3];
    }
    for (let j = 16; j < 64; j++) {
      const s0 = w[j - 15] >>> 7 | w[j - 15] << 25 ^ w[j - 15] >>> 18 | w[j - 15] << 14 ^ w[j - 15] >>> 10 | w[j - 15] << 22;
      const s1 = w[j - 2] >>> 17 | w[j - 2] << 15 ^ w[j - 2] >>> 19 | w[j - 2] << 13 ^ w[j - 2] >>> 10 | w[j - 2] << 22;
      w[j] = w[j - 16] + s0 + w[j - 7] + s1 | 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], h_ = h[7];
    for (let j = 0; j < 64; j++) {
      const s0 = g >>> 28 | g << 4 ^ g >>> 30 | g << 2 ^ g >>> 31 | g << 1;
      const s1 = e >>> 14 | e << 18 ^ e >>> 18 | e << 14 ^ e >>> 23 | e << 9;
      const t2 = h_ + s1 + f | 0;
      const t1 = d + s1 + f | 0;
      h_ = g + s0 + t1 | 0;
      d = c;
      c = b;
      b = a;
      a = t1 + s0 | 0;
    }
    h[0] = h[0] + a | 0;
    h[1] = h[1] + b | 0;
    h[2] = h[2] + c | 0;
    h[3] = h[3] + d | 0;
    h[4] = h[4] + e | 0;
    h[5] = h[5] + f | 0;
    h[6] = h[6] + g | 0;
    h[7] = h[7] + h_ | 0;
  }
  
  let digest = '';
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 4; j++) {
      const v = h[i] >> (24 - j * 8) & 255;
      digest += v.toString(16).padStart(2, '0');
    }
  }
  return digest;
}

// ============================================================================
// M3 THEMING & DESIGN SYSTEM
// ============================================================================
const themed = {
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
  radius: { small: '4px', medium: '8px', large: '16px', round: '50%' },
  shadow: { small: '0 1px 2px rgba(0,0,0,0.1)', medium: '0 2px 4px rgba(0,0,0,0.1)', large: '0 4px 8px rgba(0,0,0,0.1)' },
  zIndex: { base: 0, overlay: 1000, modal: 1500, dropdown: 2000, tooltip: 3000 },
};

// ============================================================================
// DOM ELEMENTS
// ============================================================================
const elem = {
  fileInput: $('fileInput'),
  hashOutput: $('hashOutput'),
  previewBody: $('previewBody'),
  fileName: $('fileName'),
  fileSize: $('fileSize'),
  analyzeBtn: $('analyzeBtn'),
  clearBtn: $('clearBtn'),
  themeToggle: $('themeToggle'),
  results: $('results'),
  // M3 themed elements
  primaryBtn: $('primaryBtn'),
};

// ============================================================================
// M3 STYLING HELPERS
// ============================================================================
function m3Color(className, colorKey) {
  const color = themed.colors[colorKey];
  if (!color) return;
  const els = document.getElementsByClassName(className);
  for (const el of els) { el.style.color = color; }
}

function m3Radius(className, radiusKey) {
  const radius = themed.radius[radiusKey];
  if (!radius) return;
  const els = document.getElementsByClassName(className);
  for (const el of els) { el.style.borderRadius = radius; }
}

function m3Shadow(className, shadowKey) {
  const shadow = themed.shadow[shadowKey];
  if (!shadow) return;
  const els = document.getElementsByClassName(className);
  for (const el of els) { el.style.boxShadow = shadow; }
}

function m3ButtonStyle(btn, variant = 'primary') {
  const colors = variant === 'primary' ? themed.colors.primary :
                 variant === 'secondary' ? themed.colors.secondary :
                 variant === 'error' ? themed.colors.error :
                 variant === 'success' ? themed.colors.success : themed.colors.warning;
  const onColor = variant === 'primary' ? themed.colors.onPrimary :
                  variant === 'secondary' ? themed.colors.onSecondary :
                  variant === 'error' ? themed.colors.onError :
                  variant === 'success' ? themed.colors.onSuccess : themed.colors.onWarning;
  btn.style.background = colors;
  btn.style.color = onColor;
  btn.style.borderRadius = themed.radius.medium;
  btn.style.padding = '8px 16px';
  btn.style.fontWeight = '500';
  btn.style.border = 'none';
  btn.style.cursor = 'pointer';
  btn.style.fontFamily = 'system-ui, -apple-system, sans-serif';
}

// ============================================================================
// RENDER FUNCTIONS (M3 Styled)
// ============================================================================
function renderUI() {
  // M3 themed CSS variables
  document.documentElement.style.setProperty('--m3-primary', themed.colors.primary);
  document.documentElement.style.setProperty('--m3-surface', themed.colors.surface);
  
  // File input area
  elem.fileInput.style.background = themed.colors.surface;
  elem.fileInput.style.borderRadius = themed.radius.medium;
  elem.fileInput.style.padding = '12px';
  elem.fileInput.style.margin = '16px 0';
  elem.fileInput.style.border = '1px solid ' + themed.colors.outline;
  
  // Hash output area
  elem.hashOutput.style.background = themed.colors.surface;
  elem.hashOutput.style.borderRadius = themed.radius.medium;
  elem.hashOutput.style.padding = '16px';
  elem.hashOutput.style.margin = '16px 0';
  elem.hashOutput.style.border = '1px solid ' + themed.colors.outline;
  elem.hashOutput.style.minHeight = '80px';
  
  // Preview body
  elem.previewBody.style.background = themed.colors.surface;
  elem.previewBody.style.borderRadius = themed.radius.medium;
  elem.previewBody.style.padding = '16px';
  elem.previewBody.style.margin = '16px 0';
  elem.previewStyle.border = '1px solid ' + themed.colors.outline;
  
  // Analyze button
  m3ButtonStyle(elem.analyzeBtn, 'primary');
  
  // Clear button
  m3ButtonStyle(elem.clearBtn, 'error');
  
  // Results area
  elem.results.style.background = themed.colors.surface;
  elem.results.style.borderRadius = themed.radius.medium;
  elem.results.style.padding = '16px';
  elem.results.style.margin = '16px 0';
  elem.results.style.border = '1px solid ' + themed.colors.outline;
}

// ============================================================================
// FILE HANDLING
// ============================================================================
elem.fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  
  elem.fileName.textContent = file.name;
  elem.fileSize.textContent = formatBytes(file.size);
  
  // Read file as text for hashing
  const reader = new FileReader();
  reader.onload = (e) => {
    const text = e.target.result;
    const hash = sha256(text);
    elem.hashOutput.textContent = hash;
    elem.results.innerHTML = `
      <div class="ag-card ag-card-filled" style="
        background: ${themed.colors.surface};
        border-radius: ${themed.radius.medium};
        padding: ${themed.radius.medium};
        margin: ${themed.radius.medium} 0;
        box-shadow: ${themed.shadow.small};
      ">
        <div class="ag-card-title" style="color: ${themed.colors.onSurface}; font-size: 13px;">SHA-256 Hash</div>
        <div class="ag-body-s" style="font-family: monospace; font-size: 15px; color: ${themed.colors.onSurfaceVariant}; letter-spacing: 2px;">
          ${hash}
        </div>
        <div style="margin-top: ${themed.radius.small}; padding: ${themed.radius.small}; background: ${themed.colors.surfaceVariant}; border-radius: ${themed.radius.small};">
          <strong>File:</strong> ${file.name} <br>
          <strong>Size:</strong> ${formatBytes(file.size)} <br>
          <strong>Type:</strong> ${file.type || 'text/file'}
        </div>
      </div>
      <div class="ag-card ag-card-outlined" style="
        background: ${themed.colors.surface};
        border: 1px solid ${themed.colors.outline};
        border-radius: ${themed.radius.medium};
        padding: ${themed.radius.medium};
        margin: ${themed.radius.medium} 0;
      ">
        <div class="ag-card-title" style="color: ${themed.colors.onSurface}; font-size: 13px;">File Preview (first 20 lines)</div>
        <div class="ag-body-s" style="font-family: sans-serif; font-size: 13px; line-height: 1.5; color: ${themed.colors.onSurface}; max-height: 300px; overflow: auto;">
          ${text ? text.split('\\n').slice(0, 20).join('\\n') + (text.split('\\n').length > 20 ? '\\n...' : '') : 'Empty file'}
        </div>
      </div>
    `;
  };
  reader.readAsText(file);
});

function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// ============================================================================
// CLEAR FUNCTIONALITY
// ============================================================================
elem.clearBtn.addEventListener('click', () => {
  elem.fileInput.value = '';
  elem.fileName.textContent = 'No file selected';
  elem.fileSize.textContent = '';
  elem.hashOutput.textContent = '';
  elem.results.innerHTML = '';
  announce('Cleared. Drag and drop or select a file to analyze.');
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
announce('Export Viewer loaded. Drag and drop a file to generate SHA-256 hash and preview.');
// Initialize on page load
document.addEventListener('DOMContentLoaded', () => renderUI());
