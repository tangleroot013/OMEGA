// Zip & RAR Manager — pure-JS ZIP reader/writer (stored + deflate),
// CRC-32 verification, text/image preview, gzip single-stream extraction,
// and RAR/7z detection. RAR decoding itself is proprietary/native and is
// identified, not unpacked.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
  keys: function () { return Object.keys(memStore); },
};

// ------------------------------------------------------------------- CRC32
const CRC_TABLE = (function () {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function crcHex(bytes) { return crc32(bytes).toString(16).padStart(8, '0'); }

// ------------------------------------------------------------- format sniff
export function detectFormat(bytes) {
  const b = bytes || new Uint8Array(0);
  const starts = function (sig) { return sig.every(function (v, i) { return b[i] === v; }); };
  if (starts([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])) return 'rar';
  if (starts([0x50, 0x4b, 0x03, 0x04]) || starts([0x50, 0x4b, 0x05, 0x06])) return 'zip';
  if (starts([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return '7z';
  if (starts([0x1f, 0x8b])) return 'gzip';
  return 'unknown';
}
export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let x = v / 1024, i = 0;
  while (x >= 1024 && i < units.length - 1) { x /= 1024; i++; }
  return x.toFixed(1) + ' ' + units[i];
}
export function sanitizeEntryPath(name) {
  const parts = String(name || '').split('/').filter(function (p) { return p !== '' && p !== '.' && p !== '..'; });
  return parts.length ? parts.join('/') : 'file';
}
export function b64ToBytes(b64) {
  const bin = atob(String(b64 || '').replace(/\s/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------------------------------------------------------------- ZIP read
function findEocd(view, len) {
  const start = Math.max(0, len - 22 - 65536);
  for (let i = len - 22; i >= start; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      const commentLen = view.getUint16(i + 20, true);
      if (i + 22 + commentLen === len) return i;
    }
  }
  for (let i = len - 22; i >= start; i--) {
    if (view.getUint32(i, true) === 0x06054b50) return i;
  }
  return -1;
}
export function parseZipEntries(bytesIn) {
  const bytes = bytesIn instanceof Uint8Array ? bytesIn : new Uint8Array(bytesIn);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEocd(view, bytes.length);
  if (eocd < 0) throw new Error('Not a ZIP file (no end-of-central-directory record).');
  const total = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    throw new Error('ZIP64 archives are not supported by this mini app.');
  }
  const decoder = new TextDecoder('utf-8');
  const entries = [];
  let off = cdOffset;
  for (let i = 0; i < total; i++) {
    if (off + 46 > bytes.length || view.getUint32(off, true) !== 0x02014b50) {
      throw new Error('Central directory corrupted at entry ' + i + '.');
    }
    const flags = view.getUint16(off + 8, true);
    const method = view.getUint16(off + 10, true);
    const crc = view.getUint32(off + 16, true) >>> 0;
    const compSize = view.getUint32(off + 20, true);
    const uncompSize = view.getUint32(off + 24, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const localOffset = view.getUint32(off + 42, true);
    const name = decoder.decode(bytes.subarray(off + 46, off + 46 + nameLen));
    entries.push({
      name, method, flags, crc, compSize, uncompSize, localOffset,
      encrypted: (flags & 1) !== 0,
      isDir: name.endsWith('/'),
    });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}
export async function extractEntry(bytesIn, entry) {
  if (entry.encrypted) throw new Error('Encrypted entries cannot be extracted here.');
  if (entry.syntheticBytes) return entry.syntheticBytes;
  const bytes = bytesIn instanceof Uint8Array ? bytesIn : new Uint8Array(bytesIn);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lo = entry.localOffset;
  if (lo < 0 || lo + 30 > bytes.length || view.getUint32(lo, true) !== 0x04034b50) {
    throw new Error('Local file header not found for ' + entry.name);
  }
  const nameLen = view.getUint16(lo + 26, true);
  const extraLen = view.getUint16(lo + 28, true);
  const start = lo + 30 + nameLen + extraLen;
  const comp = bytes.slice(start, start + entry.compSize);
  let data;
  if (entry.method === 0) {
    data = comp;
  } else if (entry.method === 8) {
    const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    data = new Uint8Array(await new Response(stream).arrayBuffer());
  } else {
    throw new Error('Unsupported compression method ' + entry.method + ' for ' + entry.name);
  }
  if (entry.uncompSize !== undefined && data.length !== entry.uncompSize) {
    throw new Error('Size mismatch for ' + entry.name + ': got ' + data.length + ', expected ' + entry.uncompSize);
  }
  if (crc32(data) !== entry.crc) throw new Error('CRC mismatch for ' + entry.name);
  return data;
}

// ---------------------------------------------------------------- ZIP write
export function dosDateTime(d) {
  const year = Math.min(2107, Math.max(1980, d.getFullYear()));
  const dosDate = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  return { dosDate, dosTime };
}
async function deflateRaw(data) {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function createZip(files, compress) {
  const encoder = new TextEncoder();
  const chunks = [];
  const centrals = [];
  const stamp = dosDateTime(new Date());
  let offset = 0;
  for (const f of files) {
    const nameBytes = encoder.encode(String(f.name || 'file'));
    const data = f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes);
    const crc = crc32(data);
    const method = compress && data.length > 0 ? 8 : 0;
    const comp = method === 8 ? await deflateRaw(data) : data.slice();
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x800, true);
    local.setUint16(8, method, true);
    local.setUint16(10, stamp.dosTime, true);
    local.setUint16(12, stamp.dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, comp.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, comp);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x800, true);
    central.setUint16(10, method, true);
    central.setUint16(12, stamp.dosTime, true);
    central.setUint16(14, stamp.dosDate, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, comp.length, true);
    central.setUint32(24, data.length, true);
    central.setUint16(28, nameBytes.length, true);
    central.setUint32(42, offset, true);
    centrals.push(new Uint8Array(central.buffer), nameBytes);
    offset += 30 + nameBytes.length + comp.length;
  }
  const cdSize = centrals.reduce(function (a, c) { return a + c.length; }, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(8, files.length, true);
  eocd.setUint16(10, files.length, true);
  eocd.setUint32(12, cdSize, true);
  eocd.setUint32(16, offset, true);
  const all = [...chunks, ...centrals, new Uint8Array(eocd.buffer)];
  const total = all.reduce(function (a, c) { return a + c.length; }, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}
// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what) {
  try {
    if (AG && AG.device && AG.device.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('no clipboard');
    toast(what || 'Copied');
  } catch (e) { toast('Copy failed — long-press to select and copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function loadMsg(text, ok) {
  const m = el('loadMsg');
  m.textContent = text;
  m.classList.toggle('ok', !!ok);
}

function init() {
  let currentBytes = null;
  let currentEntries = [];
  let currentName = '';
  let currentFormat = null;
  let lastPreview = null; // {name, bytes}
  let builderFiles = []; // {name, bytes}
  let builtUrl = null;

  const TEXT_EXTS = ['txt', 'md', 'json', 'js', 'ts', 'py', 'html', 'css', 'csv', 'log', 'xml', 'yml', 'yaml', 'toml', 'kt', 'java', 'c', 'cpp', 'rs', 'go', 'sh'];
  const IMG_EXTS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'];
  function extOf(name) {
    const m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '';
  }

  function renderEntries() {
    const wrap = el('entryList');
    wrap.innerHTML = '';
    for (const e of currentEntries) {
      const card = elem('div', 'ag-card ag-card-outlined entry-card');
      const head = elem('div', 'entry-head');
      const title = elem('span', 'entry-name ag-selectable', e.name);
      head.appendChild(title);
      const meta = elem('div', 'entry-meta');
      const methodLabel = e.encrypted ? '🔒 encrypted' : e.isDir ? 'folder' : e.method === 8 ? 'deflate' : e.method === 0 ? 'stored' : 'method ' + e.method;
      meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', methodLabel));
      if (!e.isDir) {
        meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', formatBytes(e.compSize) + ' → ' + formatBytes(e.uncompSize)));
        meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', 'crc ' + (e.crc >>> 0).toString(16).padStart(8, '0')));
      }
      card.append(head, meta);
      if (!e.isDir) {
        const actions = elem('div', 'entry-actions');
        const previewBtn = elem('button', 'ag-btn ag-btn-tonal', e.encrypted ? '🔒 Encrypted' : 'Preview / extract');
        previewBtn.type = 'button';
        previewBtn.disabled = !!e.encrypted;
        previewBtn.addEventListener('click', function () { previewEntry(e); });
        const saveBtn = elem('button', 'ag-btn', 'Save to data/extracted');
        saveBtn.type = 'button';
        saveBtn.disabled = !!e.encrypted;
        saveBtn.addEventListener('click', async function () {
          try {
            const data = await extractEntry(currentBytes, e);
            const rel = sanitizeEntryPath(e.name);
            if (!AG || !AG.fs || !AG.fs.write) { loadMsg('Saving needs the AntiGem app (AntiGem.fs).', false); return; }
            await AG.fs.write('data/extracted/' + rel, data);
            loadMsg('Saved data/extracted/' + rel + ' (' + formatBytes(data.length) + ').', true);
            toast('Extracted ' + rel);
          } catch (err) { loadMsg('Extract failed: ' + err.message, false); }
        });
        actions.append(previewBtn, saveBtn);
        card.appendChild(actions);
      }
      wrap.appendChild(card);
    }
  }

  async function previewEntry(e) {
    try {
      const data = await extractEntry(currentBytes, e);
      lastPreview = { name: e.name, bytes: data };
      el('previewCard').hidden = false;
      el('previewTitle').textContent = e.name;
      el('previewMeta').textContent = formatBytes(data.length) + ' · crc ' + crcHex(data) + (crcHex(data) === (e.crc >>> 0).toString(16).padStart(8, '0') ? ' · CRC ✓' : '');
      const ext = extOf(e.name);
      const textEl = el('previewText');
      const imgEl = el('previewImg');
      if (IMG_EXTS.includes(ext)) {
        const mime = ext === 'svg' ? 'image/svg+xml' : 'image/' + (ext === 'jpg' ? 'jpeg' : ext);
        imgEl.src = URL.createObjectURL(new Blob([data.slice()], { type: mime }));
        imgEl.hidden = false;
        textEl.hidden = true;
      } else {
        let txt = null;
        try { txt = new TextDecoder('utf-8', { fatal: true }).decode(data); } catch (err) { txt = null; }
        imgEl.hidden = true;
        textEl.hidden = false;
        textEl.textContent = txt !== null && !txt.includes('\u0000') ? txt.slice(0, 20000) : '(binary content — use Save to data/extracted)';
        if (txt !== null && txt.length > 20000) textEl.textContent += '\n… (truncated preview)';
      }
      el('previewCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      loadMsg('Extract failed: ' + err.message, false);
    }
  }
  el('saveExtractBtn').addEventListener('click', async function () {
    if (!lastPreview) return;
    if (!AG || !AG.fs || !AG.fs.write) { loadMsg('Saving needs the AntiGem app (AntiGem.fs).', false); return; }
    const rel = sanitizeEntryPath(lastPreview.name);
    try {
      await AG.fs.write('data/extracted/' + rel, lastPreview.bytes);
      loadMsg('Saved data/extracted/' + rel, true);
      toast('Saved extracted file');
    } catch (e) { loadMsg('Save failed: ' + e.message, false); }
  });

  async function loadBytes(bytesIn, sourceName) {
    const bytes = bytesIn instanceof Uint8Array ? bytesIn : new Uint8Array(bytesIn);
    currentName = sourceName || 'archive';
    currentBytes = null;
    currentEntries = [];
    lastPreview = null;
    el('previewCard').hidden = true;
    const fmt = detectFormat(bytes);
    currentFormat = fmt;
    el('rarBanner').hidden = fmt !== 'rar';
    el('archiveCard').hidden = true;
    if (fmt === 'rar') {
      loadMsg('RAR archive detected (' + formatBytes(bytes.length) + ') — RAR extraction needs the RAR app; this manager handles ZIP.', false);
      el('rarText').textContent = '“' + currentName + '” is a RAR archive (' + formatBytes(bytes.length) + '). This app cannot unpack RAR (proprietary codec, native library in the original). Open it with RAR for Android — or convert/repack it as ZIP there first.';
      return;
    }
    if (fmt === '7z') {
      loadMsg('7z archive detected — extraction needs a native 7-Zip tool; ZIP archives are fully supported here.', false);
      return;
    }
    if (fmt === 'gzip') {
      try {
        const stream = new Blob([bytes.slice()]).stream().pipeThrough(new DecompressionStream('gzip'));
        const data = new Uint8Array(await new Response(stream).arrayBuffer());
        const outName = currentName.replace(/\.gz$/i, '') || 'decompressed';
        currentEntries = [{ name: outName, method: 'gzip', flags: 0, crc: crc32(data), compSize: bytes.length, uncompSize: data.length, localOffset: 0, encrypted: false, isDir: false, syntheticBytes: data }];
        el('rarBanner').hidden = true;
        el('archiveCard').hidden = false;
        el('archiveName').textContent = currentName;
        el('archiveMeta').textContent = 'gzip single-stream · ' + formatBytes(bytes.length) + ' → ' + formatBytes(data.length);
        el('verifyMsg').textContent = '';
        renderEntries();
        loadMsg('Gzip stream decompressed as one file.', true);
      } catch (e) {
        loadMsg('Gzip decompress failed: ' + e.message, false);
      }
      return;
    }
    if (fmt !== 'zip') {
      loadMsg('Unrecognized format (magic bytes do not match ZIP/RAR/7z/gzip).', false);
      return;
    }
    try {
      currentEntries = parseZipEntries(bytes);
    } catch (e) {
      loadMsg('ZIP parse failed: ' + e.message, false);
      return;
    }
    currentBytes = bytes;
    el('archiveCard').hidden = false;
    el('archiveName').textContent = currentName;
    const totalUncomp = currentEntries.reduce(function (a, e) { return a + (e.uncompSize || 0); }, 0);
    el('archiveMeta').textContent = currentEntries.length + ' entries · ' + formatBytes(bytes.length) + ' archive → ' + formatBytes(totalUncomp) + ' extracted';
    el('verifyMsg').textContent = '';
    renderEntries();
    loadMsg('Loaded ' + currentEntries.length + ' entries.', true);
  }

  el('verifyBtn').addEventListener('click', async function () {
    if (!currentBytes) return;
    let pass = 0, failN = 0;
    const failures = [];
    for (const e of currentEntries) {
      if (e.isDir || e.encrypted) continue;
      try { await extractEntry(currentBytes, e); pass++; }
      catch (err) { failN++; failures.push(e.name + ': ' + err.message); }
    }
    const vm = el('verifyMsg');
    vm.textContent = 'CRC verify: ' + pass + ' ok' + (failures.length ? ', ' + failN + ' failed — ' + failures.slice(0, 3).join('; ') : ' — all entries intact.');
    vm.classList.toggle('ok', failN === 0);
    toast(failN ? 'Verification failures found' : 'All CRCs verified');
  });

  // import paths
  el('zipInput').addEventListener('change', async function () {
    const f = el('zipInput').files && el('zipInput').files[0];
    if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      await loadBytes(bytes, f.name);
    } catch (e) { loadMsg('Could not read file: ' + e.message, false); }
    el('zipInput').value = '';
  });
  el('pickBtn').addEventListener('click', async function () {
    if (!AG || !AG.fs || !AG.fs.pick) { loadMsg('AntiGem file pick unavailable here — use “Open a .zip file” above.', false); return; }
    try {
      const picked = await AG.fs.pick({ multiple: false });
      const item = Array.isArray(picked) ? picked[0] : picked;
      if (!item) return;
      const text = await AG.fs.read(item.path, { encoding: 'base64' });
      await loadBytes(b64ToBytes(text), item.name || 'picked-archive');
    } catch (e) { loadMsg('Pick failed: ' + e.message, false); }
  });
  async function scanImports() {
    const wrap = el('importList');
    wrap.innerHTML = '';
    if (!AG || !AG.fs || !AG.fs.list) { loadMsg('data/imports scanning needs the AntiGem app (AntiGem.fs).', false); return; }
    let entries = [];
    try { entries = await AG.fs.list('data/imports'); }
    catch (e) { loadMsg('No data/imports folder yet — pick/open a file first.', false); return; }
    const files = (entries || []).filter(function (e) { return e && (e.isFile || e.type === 'file'); });
    if (!files.length) { loadMsg('data/imports is empty.', false); return; }
    for (const f of files) {
      const card = elem('div', 'ag-card ag-card-outlined entry-card');
      const head = elem('div', 'entry-head');
      const t = elem('span', 'entry-name', f.name);
      head.appendChild(t);
      const meta = elem('div', 'entry-meta');
      meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', f.size ? formatBytes(f.size) : 'file'));
      const actions = elem('div', 'entry-actions');
      const load = elem('button', 'ag-btn', 'Load');
      load.type = 'button';
      load.addEventListener('click', async function () {
        try {
          const path = String(f.path || '').startsWith('data/') ? f.path : 'data/imports/' + f.name;
          const text = await AG.fs.read(path, { encoding: 'base64' });
          await loadBytes(b64ToBytes(text), f.name);
        } catch (e) { loadMsg('Load failed: ' + e.message, false); }
      });
      actions.appendChild(load);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
    loadMsg(files.length + ' file(s) in data/imports.', true);
  }
  el('scanImportsBtn').addEventListener('click', scanImports);

  // ---- create ZIP ----
  function renderBuilder() {
    const wrap = el('builderList');
    wrap.innerHTML = '';
    builderFiles.forEach(function (f, idx) {
      const card = elem('div', 'ag-card ag-card-outlined builder-item');
      const head = elem('div', 'builder-head');
      const t = elem('span', 'builder-name', f.name);
      const size = elem('span', 'ag-badge ag-badge-neutral', formatBytes(f.bytes.length));
      const del = elem('button', 'ag-btn ag-btn-danger builder-del', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', 'Remove ' + f.name);
      del.addEventListener('click', function () { builderFiles.splice(idx, 1); renderBuilder(); });
      head.append(t, size, del);
      card.appendChild(head);
      wrap.appendChild(card);
    });
  }
  el('addTextBtn').addEventListener('click', function () {
    const rawName = el('newFileName').value.trim() || ('text-' + (builderFiles.length + 1) + '.txt');
    const name = sanitizeEntryPath(rawName.replace(/\\/g, '/'));
    const bytes = new TextEncoder().encode(el('newFileText').value);
    builderFiles.push({ name, bytes });
    el('newFileName').value = '';
    el('newFileText').value = '';
    renderBuilder();
    el('createMsg').textContent = 'Added “' + name + '”.';
    el('createMsg').classList.add('ok');
  });
  el('createFilesInput').addEventListener('change', async function () {
    const files = [...(el('createFilesInput').files || [])];
    for (const f of files) {
      try { builderFiles.push({ name: sanitizeEntryPath(f.name), bytes: new Uint8Array(await f.arrayBuffer()) }); }
      catch (e) { /* skip unreadable */ }
    }
    el('createFilesInput').value = '';
    renderBuilder();
    el('createMsg').textContent = files.length ? 'Imported ' + files.length + ' file(s).' : '';
    el('createMsg').classList.add('ok');
  });
  el('buildZipBtn').addEventListener('click', async function () {
    const msgEl = el('createMsg');
    if (!builderFiles.length) { msgEl.textContent = 'Add at least one file first.'; msgEl.classList.remove('ok'); return; }
    let zipName = sanitizeEntryPath(el('zipName').value.trim() || 'archive');
    if (!zipName.toLowerCase().endsWith('.zip')) zipName += '.zip';
    const compress = el('zipMethod').value === 'deflate';
    try {
      const bytes = await createZip(builderFiles, compress);
      if (AG && AG.fs && AG.fs.write) {
        await AG.fs.write('data/created/' + zipName, bytes);
        el('builtInfo').textContent = 'Saved data/created/' + zipName + ' · ' + formatBytes(bytes.length) + ' · ' + builderFiles.length + ' entries.';
      } else {
        el('builtInfo').textContent = 'Built ' + zipName + ' · ' + formatBytes(bytes.length) + ' · ' + builderFiles.length + ' entries (download below).';
      }
      if (builtUrl) URL.revokeObjectURL(builtUrl);
      builtUrl = URL.createObjectURL(new Blob([bytes.slice()], { type: 'application/zip' }));
      const dl = el('downloadZipBtn');
      dl.href = builtUrl;
      dl.download = zipName;
      dl.hidden = false;
      msgEl.textContent = 'ZIP built: ' + zipName + ' (' + formatBytes(bytes.length) + ').';
      msgEl.classList.add('ok');
      toast('ZIP created');
    } catch (e) {
      msgEl.textContent = 'Build failed: ' + e.message;
      msgEl.classList.remove('ok');
    }
  });

  function showTab(tab) {
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      const active = document.querySelector('.ag-navbar-item.is-active');
      if (active && active.dataset.tab !== 'manager') { showTab('manager'); return true; }
      return false;
    });
  }

  globalThis.__zipmgr = {
    state: function () {
      return { format: currentFormat, name: currentName, entries: currentEntries.length, builderFiles: builderFiles.length, lastPreview: lastPreview ? lastPreview.name : null };
    },
    loadBytes,
    createZip,
    parseZipEntries,
  };

  renderBuilder();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
