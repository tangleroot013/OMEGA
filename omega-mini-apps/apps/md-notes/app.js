// MD Notes - a tiny Markdown notebook for AntiGem.
// Every note is a real .md file in the app's private data/notes/ folder, named by a stable id.
// No permissions needed: data/ is the app's own folder and sharing is always allowed.

const NOTES_DIR = 'data/notes/';
const EXPORTS_DIR = 'data/exports/';
const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_IMPORT_NOTES = 250;
const MAX_TITLE_LEN = 160;
const MAX_BODY_LEN = 200000;

const $ = (id) => document.getElementById(id);
const byteLength = (text) => new TextEncoder().encode(text).length;

/* ---------------- Markdown ---------------- */

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Strict URL allowlist: absolute http(s)/mailto only, no quotes, angle brackets,
// backslashes or whitespace that could break out of an attribute.
function sanitizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/["'<>\\\s]/.test(trimmed)) return null;

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  if (!schemeMatch) return null; // no scheme: never link bare/relative/protocol-relative text
  const scheme = schemeMatch[1].toLowerCase();
  if (scheme !== 'https' && scheme !== 'http' && scheme !== 'mailto') return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
  } catch (err) { /* not a URL */ }
  return null;
}

// Inline Markdown. Code spans and validated links are tokenized first, then the
// remaining text is escaped, so nothing typed in a note can inject HTML.
function renderInline(text) {
  const tokens = [];
  const stash = (html) => {
    tokens.push(html);
    return '\u0000TOK' + (tokens.length - 1) + '\u0000';
  };

  // 1. inline code first, so its content is never parsed as Markdown
  let work = String(text).replace(/`([^`\r\n]+)`/g, (_, code) =>
    stash('<code>' + escapeHtml(code) + '</code>'));

  // 2. links, validated before anything is escaped
  work = work.replace(/\[([^\]\r\n]+)\]\(([^()\s<>]+)\)/g, (full, label, url) => {
    const safe = sanitizeUrl(url);
    if (!safe) return full; // left as inert text, escaped below
    return stash('<a href="' + escapeHtml(safe) + '" rel="noopener noreferrer">' + escapeHtml(label) + '</a>');
  });

  // 3. escape everything that remains
  work = escapeHtml(work);

  // 4. emphasis on already-escaped text (no lookbehind: old WebViews must parse this)
  work = work
    .replace(/\*\*([^*\r\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\r\n]+)\*/g, '<em>$1</em>')
    .replace(/~~([^~\r\n]+)~~/g, '<del>$1</del>');

  // 5. restore the protected tokens
  return work.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
}

function renderMarkdown(md) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let code = null;   // lines of an open fenced block
  let list = null;   // 'ul' | 'ol'
  let para = [];

  const flushPara = () => {
    if (para.length) { out.push('<p>' + para.map(renderInline).join('<br>') + '</p>'); para = []; }
  };
  const closeList = () => {
    if (list) { out.push('</' + list + '>'); list = null; }
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      flushPara(); closeList();
      if (code) { out.push('<pre><code>' + escapeHtml(code.join('\n')) + '</code></pre>'); code = null; }
      else code = [];
      continue;
    }
    if (code) { code.push(line); continue; }
    if (!line.trim()) { flushPara(); closeList(); continue; }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushPara(); closeList();
      const n = heading[1].length;
      out.push('<h' + n + '>' + renderInline(heading[2]) + '</h' + n + '>');
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushPara(); closeList(); out.push('<hr>'); continue; }
    if (/^\s*>/.test(line)) {
      flushPara(); closeList();
      out.push('<blockquote><p>' + renderInline(line.replace(/^\s*>\s?/, '')) + '</p></blockquote>');
      continue;
    }

    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      flushPara();
      const kind = ul ? 'ul' : 'ol';
      if (list !== kind) { closeList(); out.push('<' + kind + '>'); list = kind; }
      out.push('<li>' + renderInline((ul || ol)[1]) + '</li>');
      continue;
    }
    para.push(line.trim());
  }
  if (code) out.push('<pre><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
  flushPara(); closeList();
  return out.join('\n');
}

/* ---------------- Tags and search (pure helpers) ---------------- */

const TAG_TOKEN_REGEX = /(?:^|[\s([.,;!?])#([a-zA-Z][a-zA-Z0-9_-]{0,30})\b/g;

// #tags never come from code, Markdown links or bare URLs.
function stripMarkdownCodeAndUrls(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ');
}

function extractTags(title, body) {
  const cleaned = stripMarkdownCodeAndUrls(String(title || '') + '\n' + String(body || ''));
  const tags = new Set();
  let match;
  TAG_TOKEN_REGEX.lastIndex = 0;
  while ((match = TAG_TOKEN_REGEX.exec(cleaned)) !== null) tags.add(match[1].toLowerCase());
  return Array.from(tags).sort();
}

// "#tag", "tag:tag" filter by tag; everything else is a text term.
function parseSearchQuery(rawQuery) {
  const tokens = String(rawQuery || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const requiredTags = [];
  const textTerms = [];
  for (const token of tokens) {
    if (token.indexOf('tag:') === 0 && token.length > 4) requiredTags.push(token.slice(4));
    else if (token.charAt(0) === '#' && token.length > 1) requiredTags.push(token.slice(1));
    else textTerms.push(token);
  }
  return { textTerms, requiredTags };
}

function filterNotesFor(notes, rawQuery, activeTag) {
  const active = activeTag ? String(activeTag).toLowerCase() : null;
  const { textTerms, requiredTags } = parseSearchQuery(rawQuery);
  const effectiveTags = new Set(requiredTags);
  if (active) effectiveTags.add(active);

  return (Array.isArray(notes) ? notes : []).filter((note) => {
    const title = String(note.title || '').toLowerCase();
    const body = String(note.body || '').toLowerCase();
    const tags = (note.tags || []).map((t) => String(t).toLowerCase());

    for (const tag of effectiveTags) {
      if (tags.indexOf(tag) === -1) return false;
    }
    for (const term of textTerms) {
      const hit = title.indexOf(term) !== -1
        || body.indexOf(term) !== -1
        || tags.some((t) => t.indexOf(term) !== -1);
      if (!hit) return false;
    }
    return true;
  });
}

function collectTags(notes) {
  const counts = new Map();
  for (const note of Array.isArray(notes) ? notes : []) {
    for (const tag of note.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag, count]) => ({ tag, count }));
}

function createDebounced(fn, delayMs) {
  let timerId = null;
  return (...args) => {
    if (timerId !== null) clearTimeout(timerId);
    timerId = setTimeout(() => { timerId = null; fn(...args); }, delayMs);
  };
}

/* ---------------- Notes, ids and files ---------------- */

const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

// A note file is `# Title` + blank line + body, so every note is valid Markdown.
function splitNote(text) {
  const m = String(text).match(/^#\s+(.*)\n?/);
  if (!m) return { title: '', body: String(text) };
  return { title: m[1].trim(), body: String(text).slice(m[0].length).replace(/^\n+/, '') };
}

function joinNote(title, body) {
  return '# ' + (String(title).trim() || 'Untitled') + '\n\n' + String(body).replace(/\s+$/, '') + '\n';
}

function snippet(text) {
  const flat = String(text)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~[\]()!-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > 70 ? flat.slice(0, 70) + '…' : flat;
}

// Control characters (keeping \n and \t) are never stored.
function stripUnsafeChars(str) {
  return String(str || '')
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
}

// An id is also a file name: only [a-z0-9_-], no dots, slashes or traversal.
function sanitizeNoteId(rawId, fallbackSeed) {
  const base = stripUnsafeChars(rawId || fallbackSeed || 'note')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'note-' + Date.now().toString(36);
}

function noteToMarkdownDoc(note) {
  const title = stripUnsafeChars(note.title || 'Untitled')
    .replace(/\r?\n/g, ' ')
    .trim()
    .slice(0, MAX_TITLE_LEN) || 'Untitled';
  const body = stripUnsafeChars(note.body || '')
    .replace(/\r\n/g, '\n')
    .slice(0, MAX_BODY_LEN);
  return '# ' + title + '\n\n' + body.replace(/^\n+/, '');
}

async function ensureDir(path) {
  if (!(await AntiGem.fs.exists(path))) await AntiGem.fs.mkdir(path);
}

async function listNotes() {
  await ensureDir(NOTES_DIR);
  const files = (await AntiGem.fs.list(NOTES_DIR))
    .filter((f) => f.type === 'file' && /^[a-z0-9_-]+\.md$/i.test(f.name));
  const notes = [];
  for (const f of files) {
    try {
      const text = await AntiGem.fs.read(f.path);
      const { title, body } = splitNote(text);
      const mtime = f.mtime ? (f.mtime < 1e12 ? f.mtime * 1000 : f.mtime) : 0;
      notes.push({
        id: f.name.slice(0, -3),
        title: title || 'Untitled',
        body,
        tags: extractTags(title, body),
        preview: snippet(body),
        mtime,
      });
    } catch (err) {
      console.error('Skipping unreadable note', f.path, err);
    }
  }
  return notes.sort((a, b) => b.mtime - a.mtime);
}

/* ---------------- Import / export ---------------- */

function parseJsonBundle(rawText) {
  if (typeof rawText !== 'string') throw new Error('Import payload must be text.');
  if (byteLength(rawText) > MAX_IMPORT_BYTES) throw new Error('Import file exceeds the 2 MB size limit.');

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new Error('Invalid JSON syntax.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Bundle root must be a JSON object.');
  }
  if (parsed.format !== 'md-notes-bundle' || parsed.version !== 1) {
    throw new Error('Unsupported or missing bundle format/version.');
  }
  if (!Array.isArray(parsed.notes)) throw new Error('Bundle is missing a valid notes array.');
  if (parsed.notes.length > MAX_IMPORT_NOTES) {
    throw new Error('Bundle exceeds the ' + MAX_IMPORT_NOTES + '-note import limit.');
  }

  return parsed.notes.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error('Note at index ' + index + ' is not an object.');
    }

    let title = '';
    let body = '';
    if (typeof entry.markdown === 'string') {
      const lines = stripUnsafeChars(entry.markdown).replace(/\r\n/g, '\n').split('\n');
      let start = 0;
      if (lines[0] && /^#\s+/.test(lines[0])) {
        title = lines[0].replace(/^#\s+/, '').trim();
        start = lines[1] === '' ? 2 : 1;
      }
      body = lines.slice(start).join('\n');
    } else {
      if (typeof entry.title !== 'string' && typeof entry.body !== 'string') {
        throw new Error('Note at index ' + index + ' must include title or body.');
      }
      title = stripUnsafeChars(entry.title || 'Untitled').replace(/\r?\n/g, ' ').trim();
      body = stripUnsafeChars(entry.body || '').replace(/\r\n/g, '\n');
    }

    return {
      id: sanitizeNoteId(entry.id, title || 'imported-' + (index + 1)),
      title: (title || 'Untitled').slice(0, MAX_TITLE_LEN),
      body: body.slice(0, MAX_BODY_LEN),
      updatedAt: Number.isFinite(Number(entry.updatedAt)) ? Number(entry.updatedAt) : Date.now(),
    };
  });
}

function parseMarkdownImport(rawText, fallbackName) {
  if (typeof rawText !== 'string') throw new Error('Markdown content must be text.');
  if (byteLength(rawText) > MAX_IMPORT_BYTES) throw new Error('Markdown file exceeds the 2 MB size limit.');

  const normalized = stripUnsafeChars(rawText).replace(/\r\n/g, '\n').slice(0, MAX_BODY_LEN);
  const lines = normalized.split('\n');
  let title = '';
  let bodyStart = 0;
  if (lines[0] && /^#\s+/.test(lines[0])) {
    title = lines[0].replace(/^#\s+/, '').trim();
    bodyStart = lines[1] === '' ? 2 : 1;
  }

  const safeFallbackTitle = stripUnsafeChars(fallbackName || 'imported note')
    .replace(/\.(md|markdown)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim() || 'Untitled';

  return {
    id: sanitizeNoteId(safeFallbackTitle, 'imported-md'),
    title: (title || safeFallbackTitle).slice(0, MAX_TITLE_LEN),
    body: lines.slice(bodyStart).join('\n'),
    updatedAt: Date.now(),
  };
}

function parseImportFile(text, name) {
  if (/\.(md|markdown)$/i.test(name)) return [parseMarkdownImport(text, name)];
  if (/\.json$/i.test(name)) return parseJsonBundle(text);
  try { return parseJsonBundle(text); } catch (err) { return [parseMarkdownImport(text, name)]; }
}

// Writes imported notes without ever clobbering unless the user chose "overwrite".
async function applyImportedNotes(incoming, existing, mode) {
  const byId = new Map(existing.map((n) => [n.id, n]));
  let written = 0;

  for (const candidate of incoming) {
    let targetId = sanitizeNoteId(candidate.id, candidate.title || 'note');

    if (byId.has(targetId)) {
      if (mode === 'skip') continue;
      if (mode === 'keep-both') {
        const base = targetId;
        do {
          targetId = sanitizeNoteId(base + '-' + Math.random().toString(36).slice(2, 6), 'note');
        } while (byId.has(targetId));
      }
    }
    if (!/^[a-z0-9_-]+$/.test(targetId)) continue; // belt and braces: never a path

    const record = {
      id: targetId,
      title: candidate.title,
      body: candidate.body,
      updatedAt: candidate.updatedAt || Date.now(),
    };
    await AntiGem.fs.write(NOTES_DIR + targetId + '.md', noteToMarkdownDoc(record));
    byId.set(targetId, record);
    written++;
  }
  return written;
}

/* ---------------- State ---------------- */

let allNotes = [];        // cache from the last refresh
let current = null;       // {id, isNew} of the note in the editor
let dirty = false;
let viewMode = 'auto';    // 'auto' | 'split' | 'edit' | 'preview'
let syncScroll = true;
let query = '';
let activeTag = null;
let saveTimer = null;
let saveGen = 0;
let searchTimer = null;
let previewTimer = null;
let statusTimer = null;
let scrollLock = null;
let scrollTimer = null;

const wideQuery = window.matchMedia('(min-width: 820px)');
const isWide = () => wideQuery.matches;

/* ---------------- List view ---------------- */

function showStatus(message, kind) {
  const el = $('statusBanner');
  el.textContent = message; // textContent only: never innerHTML for messages
  el.className = 'status-banner' + (kind ? ' is-' + kind : '');
  el.hidden = false;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { el.hidden = true; }, 6000);
}

function filterNotes() {
  return filterNotesFor(allNotes, query, activeTag);
}

function renderTagBar() {
  const tags = collectTags(allNotes);
  const bar = $('tagBar');
  bar.textContent = '';
  bar.hidden = tags.length === 0;
  if (activeTag && !tags.some((t) => t.tag === activeTag)) activeTag = null;

  for (const { tag, count } of tags) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'ag-chip' + (tag === activeTag ? ' is-selected' : '');
    chip.textContent = '#' + tag + ' (' + count + ')';
    chip.addEventListener('click', () => {
      activeTag = activeTag === tag ? null : tag;
      AntiGem.device.haptic('selection');
      renderList();
    });
    bar.appendChild(chip);
  }
}

function renderList() {
  const notes = filterNotes();
  const ul = $('noteList');
  ul.textContent = '';
  $('clearSearch').hidden = !$('searchInput').value;

  for (const note of notes) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'ag-item';
    btn.type = 'button';

    const avatar = document.createElement('span');
    avatar.className = 'ag-avatar';
    avatar.textContent = '📄';

    const body = document.createElement('span');
    body.className = 'ag-item-body';
    const title = document.createElement('span');
    title.className = 'ag-item-title';
    title.textContent = note.title;
    const sub = document.createElement('span');
    sub.className = 'ag-item-sub';
    sub.textContent = note.preview || 'Empty note';
    body.append(title, sub);

    const trail = document.createElement('span');
    trail.className = 'ag-item-trail meta';
    trail.textContent = note.mtime ? new Date(note.mtime).toLocaleDateString() : '';

    btn.append(avatar, body, trail);
    btn.addEventListener('click', () => {
      AntiGem.device.haptic('selection');
      openNote(note.id);
    });
    li.appendChild(btn);
    ul.appendChild(li);
  }

  const empty = $('empty');
  empty.hidden = notes.length > 0;
  if (!notes.length) {
    const filtering = Boolean(query || activeTag);
    $('emptyIcon').textContent = filtering ? '🔍' : '📝';
    $('emptyTitle').textContent = filtering ? 'No matching notes' : 'No notes yet';
    $('emptyText').textContent = filtering
      ? 'Try another search or clear the filters.'
      : 'Tap ＋ to write your first Markdown note.';
    $('resetFilter').hidden = !filtering;
  }
  renderTagBar();
}

async function refreshList() {
  allNotes = await listNotes();
  renderList();
}

function clearFilters() {
  query = '';
  activeTag = null;
  $('searchInput').value = '';
  renderList();
}

/* ---------------- Editor ---------------- */

function updateDirtyMark() {
  if (!current) return;
  $('editorTitle').textContent = (current.isNew ? 'New note' : 'Edit note') + (dirty ? ' •' : '');
}

function renderPreview() {
  if ($('preview').hidden) return;
  $('preview').innerHTML = renderMarkdown($('bodyInput').value)
    || '<p class="ag-muted">Nothing to preview yet.</p>';
}

// 'auto' splits only on wide screens; 'split' forces both panes; the rest are single-pane.
function setViewMode(mode) {
  if (['auto', 'split', 'edit', 'preview'].indexOf(mode) === -1) mode = 'auto';
  viewMode = mode;
  AntiGem.storage.set('viewMode', mode);

  const wide = isWide();
  const split = mode === 'split' || (mode === 'auto' && wide);
  const showEdit = mode !== 'preview';
  const showPrev = mode === 'preview' || split;

  $('panes').classList.toggle('split', split);
  $('bodyField').hidden = !showEdit;
  $('preview').hidden = !showPrev;

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (showPrev) renderPreview();
}

function bindScrollPair(a, b, key) {
  a.addEventListener('scroll', () => {
    if (!syncScroll) return;
    if (scrollLock && scrollLock !== key) return;
    scrollLock = key;
    const maxA = a.scrollHeight - a.clientHeight;
    const maxB = b.scrollHeight - b.clientHeight;
    if (maxA > 0 && maxB > 0) b.scrollTop = Math.round((a.scrollTop / maxA) * maxB);
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { scrollLock = null; }, 60);
  }, { passive: true });
}

function showEditor() {
  $('listView').hidden = true;
  $('editorView').hidden = false;
  updateDirtyMark();
  setViewMode(viewMode);
}

function hideEditor() {
  clearTimeout(saveTimer); saveTimer = null;
  clearTimeout(previewTimer); previewTimer = null;
  $('editorView').hidden = true;
  $('listView').hidden = false;
  current = null;
  dirty = false;
}

async function openNote(id) {
  const text = await AntiGem.fs.read(NOTES_DIR + id + '.md');
  const { title, body } = splitNote(text);
  current = { id, isNew: false };
  $('titleInput').value = title;
  $('bodyInput').value = body;
  dirty = false;
  showEditor();
}

function newNote() {
  current = { id: newId(), isNew: true };
  $('titleInput').value = '';
  $('bodyInput').value = '';
  dirty = false;
  showEditor();
  $('titleInput').focus();
}

function markDirty() {
  if (!current) return;
  dirty = true;
  updateDirtyMark();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveNote({ auto: true }), 400);
  if (!$('preview').hidden) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 150);
  }
}

// Debounced autosave with a generation counter: an older async write can
// never overwrite the UI state of a newer one.
async function saveNote(opts) {
  const auto = Boolean(opts && opts.auto);
  if (!current) return;
  clearTimeout(saveTimer);
  saveTimer = null;

  const gen = ++saveGen;
  const id = current.id;
  const title = $('titleInput').value.trim() || 'Untitled';
  const body = $('bodyInput').value;

  try {
    await AntiGem.fs.write(NOTES_DIR + id + '.md', joinNote(title, body));
  } catch (err) {
    console.error(err);
    if (!auto) AntiGem.ui.toast('Could not save');
    return;
  }
  if (gen !== saveGen) return; // a newer save is already in flight

  $('titleInput').value = title;
  current.isNew = false;
  dirty = false;
  updateDirtyMark();

  const entry = { id, title, body, tags: extractTags(title, body), preview: snippet(body), mtime: Date.now() };
  const existing = allNotes.find((n) => n.id === id);
  if (existing) Object.assign(existing, entry);
  else allNotes.unshift(entry);

  if (!auto) {
    AntiGem.device.haptic('success');
    AntiGem.ui.toast('Saved');
  }
}

async function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (current && dirty) await saveNote({ auto: true });
}

async function requestClose() {
  if (viewMode === 'preview') { setViewMode('auto'); return; }
  await flushSave();
  if (dirty) {
    const discard = await AntiGem.ui.confirm({
      title: 'Discard changes?',
      message: 'This note has unsaved changes.',
      ok: 'Discard',
      cancel: 'Keep editing',
      destructive: true,
    });
    if (!discard) return;
    dirty = false;
  }
  hideEditor();
  await refreshList();
}

async function deleteNote() {
  if (!current) return;
  const ok = await AntiGem.ui.confirm({
    title: 'Delete note?',
    message: 'The .md file will be deleted from this app.',
    ok: 'Delete',
    cancel: 'Keep',
    destructive: true,
  });
  if (!ok) return;

  clearTimeout(saveTimer); saveTimer = null;
  saveGen++; // invalidate any in-flight save's UI update
  dirty = false;
  await AntiGem.fs.delete(NOTES_DIR + current.id + '.md');
  AntiGem.device.haptic('warning');
  AntiGem.ui.toast('Deleted');
  hideEditor();
  await refreshList();
}

function currentMarkdown() {
  return noteToMarkdownDoc({ title: $('titleInput').value, body: $('bodyInput').value });
}

async function shareNote() {
  const title = $('titleInput').value.trim() || 'Markdown note';
  await AntiGem.device.share({ title, text: currentMarkdown() });
}

async function copyNote() {
  await AntiGem.device.copy(currentMarkdown());
  AntiGem.ui.toast('Copied');
}

async function exportNote() {
  if (!current) return;
  const doc = currentMarkdown();
  const slug = sanitizeNoteId(current.id, 'note');
  await ensureDir(EXPORTS_DIR);
  await AntiGem.fs.write(EXPORTS_DIR + slug + '.md', doc);
  await AntiGem.device.copy(doc);
  AntiGem.ui.toast('Saved .md and copied');
}

/* ---------------- Backup / restore ---------------- */

async function backupAll() {
  const notes = await listNotes();
  if (!notes.length) { AntiGem.ui.toast('No notes to back up'); return; }

  const payload = {
    format: 'md-notes-bundle',
    version: 1,
    exportedAt: new Date().toISOString(),
    notes: notes.map((n) => ({ id: n.id, title: n.title, body: n.body, updatedAt: n.mtime })),
  };
  const text = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const path = EXPORTS_DIR + 'md-notes-' + stamp + '.json';

  await ensureDir(EXPORTS_DIR);
  await AntiGem.fs.write(path, text);
  await AntiGem.device.copy(text);
  AntiGem.device.haptic('success');
  showStatus('Backup saved to ' + path + ' and copied to the clipboard.', 'success');
}

async function restoreFromFile(file) {
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) {
    showStatus('Import file exceeds the 2 MB size limit.', 'error');
    return;
  }

  const text = await file.text();
  const name = file.name || 'import.md';

  let incoming;
  try {
    incoming = parseImportFile(text, name);
  } catch (err) {
    showStatus(err.message || 'Could not parse that file.', 'error');
    return;
  }
  if (!incoming.length) { showStatus('Nothing to import in that file.', 'error'); return; }

  await ensureDir(NOTES_DIR);
  const existing = await listNotes();
  const existingIds = new Set(existing.map((n) => n.id));
  const hasConflicts = incoming.some((n) => existingIds.has(n.id));

  let mode = 'keep-both';
  if (hasConflicts) {
    const choice = await AntiGem.ui.sheet({
      title: 'Some notes already exist',
      items: [
        { id: 'keep-both', label: 'Keep both (new copies)', icon: '➕' },
        { id: 'overwrite', label: 'Overwrite existing', icon: '✏️', destructive: true },
        { id: 'skip', label: 'Skip existing', icon: '⏭️' },
      ],
    });
    if (!choice) return;
    mode = choice;
  }

  const ok = await AntiGem.ui.confirm({
    title: 'Import ' + incoming.length + ' note' + (incoming.length === 1 ? '' : 's') + '?',
    message: 'They will be added to MD Notes.',
    ok: 'Import',
    cancel: 'Cancel',
  });
  if (!ok) return;

  try {
    const written = await applyImportedNotes(incoming, existing, mode);
    AntiGem.device.haptic('success');
    showStatus(written + ' note' + (written === 1 ? '' : 's') + ' imported.', 'success');
    await refreshList();
  } catch (err) {
    console.error(err);
    showStatus('Import failed: ' + (err.message || 'write error'), 'error');
  }
}

async function openMenu() {
  const choice = await AntiGem.ui.sheet({
    title: 'MD Notes',
    items: [
      { id: 'backup', label: 'Back up all notes (JSON)', icon: '💾' },
      { id: 'restore', label: 'Import notes from a file', icon: '📥' },
    ],
  });
  if (choice === 'backup') await backupAll();
  if (choice === 'restore') $('importFile').click();
}

/* ---------------- Wiring ---------------- */

$('menuBtn').addEventListener('click', openMenu);
$('newBtn').addEventListener('click', newNote);
$('fabNew').addEventListener('click', newNote);
$('resetFilter').addEventListener('click', clearFilters);
$('clearSearch').addEventListener('click', clearFilters);

const runSearch = createDebounced(() => {
  query = $('searchInput').value.trim();
  renderList();
}, 100);
$('searchInput').addEventListener('input', runSearch);

$('backBtn').addEventListener('click', requestClose);
$('saveBtn').addEventListener('click', () => saveNote({ auto: false }));
$('deleteBtn').addEventListener('click', deleteNote);
$('shareBtn').addEventListener('click', shareNote);
$('copyBtn').addEventListener('click', copyNote);
$('exportBtn').addEventListener('click', exportNote);

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => setViewMode(btn.dataset.mode));
});

$('syncScroll').addEventListener('change', () => {
  syncScroll = $('syncScroll').checked;
  AntiGem.storage.set('syncScroll', syncScroll);
});

$('titleInput').addEventListener('input', markDirty);
$('bodyInput').addEventListener('input', markDirty);

bindScrollPair($('bodyInput'), $('preview'), 'edit');
bindScrollPair($('preview'), $('bodyInput'), 'preview');

// Links in the preview are re-verified at click time and open in the system browser.
$('preview').addEventListener('click', (e) => {
  const link = e.target.closest('a');
  if (!link) return;
  e.preventDefault();
  const href = sanitizeUrl(link.getAttribute('href'));
  if (href) AntiGem.device.openUrl(href);
});

$('importFile').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (file) await restoreFromFile(file);
});

wideQuery.addEventListener('change', () => { if (!$('editorView').hidden) setViewMode(viewMode); });

// Back: editor first, then filters, then the app.
AntiGem.onBack(() => {
  if (!$('editorView').hidden) { requestClose(); return true; }
  if (query || activeTag || $('searchInput').value) { clearFilters(); return true; }
  return false;
});

AntiGem.on('resume', () => { if (!$('listView').hidden) refreshList(); });
AntiGem.on('pause', () => { flushSave(); });

// Flush pending edits whenever the app is hidden or unloaded.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave();
});
window.addEventListener('pagehide', () => { flushSave(); });

// Init: restore UI preferences, then load the notes.
(async function init() {
  await AntiGem.ready;
  viewMode = AntiGem.storage.get('viewMode', 'auto') || 'auto';
  syncScroll = AntiGem.storage.get('syncScroll', true) !== false;
  $('syncScroll').checked = syncScroll;
  try {
    await refreshList();
  } catch (err) {
    console.error(err);
    showStatus('Could not load notes.', 'error');
  }
})();
