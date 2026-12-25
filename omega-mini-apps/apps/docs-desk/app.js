// Docs Desk — local-first document workspace inspired by Google Docs.
// Documents live only in AntiGem.storage on this phone. No account, no
// network permission. Export is copy/share as plain text (paste into
// Google Docs or anywhere). Light markdown: headings, bold/italic/code, lists.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const TEMPLATES = {
  blank: { title: 'Blank document', body: '' },
  meeting: {
    title: 'Meeting notes',
    body: '# Meeting notes\n\nDate:\nAttendees:\n\n## Agenda\n- \n\n## Discussion\n- \n\n## Decisions\n- \n\n## Action items\n- [ ] \n',
  },
  letter: {
    title: 'Letter',
    body: 'Dear ,\n\n\n\nSincerely,\n',
  },
  essay: {
    title: 'Essay outline',
    body: '# Essay outline\n\n## Introduction\n- Thesis:\n\n## Point 1\n- Evidence:\n\n## Point 2\n- Evidence:\n\n## Conclusion\n- Restate thesis:\n',
  },
  resume: {
    title: 'Résumé outline',
    body: '# Your Name\nCity, ST · email · phone · portfolio\n\n## Summary\n\n## Experience\n### Role — Company\n- Achievement with numbers.\n\n## Education\n\n## Skills\n- \n',
  },
};
export const WELCOME_DOC = {
  title: 'Welcome to Docs Desk',
  body: '# Welcome to Docs Desk\n\nThis is a **local-first** writing desk inspired by Google Docs.\n\n- Documents live only on this phone — no account, no sync\n- Use **bold**, *italic* and # headings, then tap Preview\n- Copy or Share any document as text to paste into Google Docs\n\n## Try it\n\nCreate a document from the Docs tab, pick a template, and start writing.\n',
};

export function countWords(text) {
  const t = String(text ?? '').trim();
  if (!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}
export function countChars(text) { return String(text ?? '').length; }
export function readingMinutes(words) {
  const w = Math.trunc(Number(words) || 0);
  return w === 0 ? 0 : Math.max(1, Math.ceil(w / 200));
}
export function makeExcerpt(text, maxLen) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  const n = Math.trunc(Number(maxLen) || 120);
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
}
export function docToText(doc) {
  const title = String(doc?.title || '').trim() || '(untitled)';
  const body = String(doc?.body || '');
  return body ? `${title}\n\n${body}` : title + '\n';
}
export function searchDocs(docs, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return [...(docs || [])];
  return (docs || []).filter(d => ((d.title || '') + ' ' + (d.body || '')).toLowerCase().includes(q));
}
export function sortDocs(docs, mode) {
  const arr = [...(docs || [])];
  if (mode === 'title') arr.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  else if (mode === 'longest') arr.sort((a, b) => countChars(b.body) - countChars(a.body));
  else if (mode === 'starred') arr.sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  else arr.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  return arr;
}
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function inlineMd(s) {
  return escapeHtml(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
/** Render the supported markdown subset to HTML (input is escaped first). */
export function renderMarkdown(text) {
  const lines = String(text ?? '').split('\n');
  let html = '';
  let inList = false;
  const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };
  for (const raw of lines) {
    const line = raw.trim();
    if (/^-\s+/.test(line)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += '<li>' + inlineMd(line.replace(/^-\s+/, '')) + '</li>';
      continue;
    }
    closeList();
    if (!line) continue;
    if (/^###\s+/.test(line)) html += '<h3>' + inlineMd(line.replace(/^###\s+/, '')) + '</h3>';
    else if (/^##\s+/.test(line)) html += '<h2>' + inlineMd(line.replace(/^##\s+/, '')) + '</h2>';
    else if (/^#\s+/.test(line)) html += '<h1>' + inlineMd(line.replace(/^#\s+/, '')) + '</h1>';
    else html += '<p>' + inlineMd(line) + '</p>';
  }
  closeList();
  return html || '<p></p>';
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
function uid() { return 'doc' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }

function init() {
  let docs = storage.get('docs', null);
  if (!Array.isArray(docs)) {
    const now = new Date().toISOString();
    docs = [{ id: uid(), title: WELCOME_DOC.title, body: WELCOME_DOC.body, starred: true, created_at: now, updated_at: now }];
    storage.set('docs', docs);
  }
  let currentId = null;
  let currentTab = 'docs';

  const $ = {
    newTitle: el('newTitle'), newTemplate: el('newTemplate'), createMsg: el('createMsg'),
    search: el('searchInput'), sort: el('sortSel'), list: el('docList'), libStats: el('libStats'),
    editTitle: el('editTitle'), editBody: el('editBody'), starCheck: el('starCheck'),
    insertTemplate: el('insertTemplate'), editMsg: el('editMsg'), editMeta: el('editMeta'),
    previewCard: el('previewCard'), previewOut: el('previewOut'),
  };

  function persist() { storage.set('docs', docs); }
  function currentDoc() { return docs.find(d => d.id === currentId) || null; }

  function updateStats() {
    const body = $.editBody.value;
    const words = countWords(body);
    el('statWords').textContent = words;
    el('statChars').textContent = countChars(body);
    el('statRead').textContent = readingMinutes(words) + ' min';
  }

  function renderLibrary() {
    const found = sortDocs(searchDocs(docs, $.search.value), $.sort.value);
    $.list.innerHTML = '';
    $.libStats.textContent = docs.length ? `${docs.length} document${docs.length === 1 ? '' : 's'} on this phone · ${found.length} shown` : '';
    for (const d of found) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined doc-card';
      const head = document.createElement('div'); head.className = 'doc-head';
      const title = document.createElement('span'); title.className = 'doc-title';
      title.textContent = (d.starred ? '★ ' : '') + (String(d.title || '').trim() || '(untitled)');
      head.appendChild(title);
      const meta = document.createElement('div'); meta.className = 'doc-meta';
      for (const t of [`${countWords(d.body)} words`, String(d.updated_at || '').slice(0, 10)]) {
        const b = document.createElement('span'); b.className = 'ag-badge ag-badge-neutral'; b.textContent = t; meta.appendChild(b);
      }
      const excerpt = document.createElement('div'); excerpt.className = 'doc-excerpt';
      excerpt.textContent = makeExcerpt(d.body) || 'No body text yet.';
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'ag-btn ag-btn-tonal'; open.textContent = 'Open';
      open.addEventListener('click', () => { openDoc(d.id); showTab('editor'); });
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy text';
      copy.addEventListener('click', () => copyText(docToText(d), 'Document copied as text'));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger'; del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        const okDel = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Delete this document?', message: String(d.title || '(untitled)'), ok: 'Delete', destructive: true })
          : confirm('Delete "' + (d.title || '(untitled)') + '"?');
        if (!okDel) return;
        docs = docs.filter(x => x.id !== d.id);
        persist();
        if (currentId === d.id) currentId = null;
        renderLibrary(); toast('Document deleted');
      });
      actions.append(open, copy, del);
      card.append(head, meta, excerpt, actions);
      $.list.appendChild(card);
    }
    el('docEmpty').hidden = found.length > 0;
    el('docEmpty').textContent = docs.length ? 'No documents match that search.' : 'No documents yet — create your first one above.';
  }

  function openDoc(id) {
    const d = docs.find(x => x.id === id);
    if (!d) return;
    currentId = d.id;
    $.editTitle.value = d.title || '';
    $.editBody.value = d.body || '';
    $.starCheck.checked = !!d.starred;
    $.previewCard.hidden = true;
    $.editMeta.textContent = `Created ${String(d.created_at || '').slice(0, 10)} · edited ${String(d.updated_at || '').slice(0, 10)}`;
    $.editMsg.textContent = '';
    updateStats();
  }

  function startNewDoc() {
    const tpl = TEMPLATES[$.newTemplate.value] || TEMPLATES.blank;
    const title = $.newTitle.value.trim() || tpl.title;
    const now = new Date().toISOString();
    const doc = { id: uid(), title, body: tpl.body, starred: false, created_at: now, updated_at: now };
    docs.unshift(doc);
    persist();
    $.newTitle.value = '';
    $.createMsg.textContent = 'Created "' + title + '" — opening in the editor.';
    $.createMsg.classList.add('ok');
    renderLibrary();
    openDoc(doc.id);
    showTab('editor');
    AG?.device?.haptic?.('success');
    toast('Document created');
  }
  el('createBtn').addEventListener('click', startNewDoc);

  $.search.addEventListener('input', renderLibrary);
  $.sort.addEventListener('change', renderLibrary);
  $.editBody.addEventListener('input', updateStats);

  $.insertTemplate.addEventListener('change', () => {
    const id = $.insertTemplate.value;
    if (!id) return;
    const body = (TEMPLATES[id] || {}).body || '';
    if (!body) { $.insertTemplate.value = ''; return; }
    $.editBody.value = ($.editBody.value.trim() ? $.editBody.value.replace(/\s*$/, '\n\n') : '') + body;
    $.insertTemplate.value = '';
    updateStats();
    toast('Template inserted at end');
  });

  el('saveBtn').addEventListener('click', () => {
    const title = $.editTitle.value.trim() || '(untitled)';
    const now = new Date().toISOString();
    const existing = currentDoc();
    if (existing) {
      existing.title = title;
      existing.body = $.editBody.value;
      existing.starred = $.starCheck.checked;
      existing.updated_at = now;
    } else {
      const doc = { id: uid(), title, body: $.editBody.value, starred: $.starCheck.checked, created_at: now, updated_at: now };
      docs.unshift(doc);
      currentId = doc.id;
    }
    persist();
    $.editMeta.textContent = `Saved ${now.slice(0, 19).replace('T', ' ')} · ${countWords($.editBody.value)} words`;
    $.editMsg.textContent = 'Saved on this phone.';
    $.editMsg.classList.add('ok');
    renderLibrary();
    AG?.device?.haptic?.('success');
    toast('Document saved');
  });

  el('previewBtn').addEventListener('click', () => {
    const show = $.previewCard.hidden;
    $.previewCard.hidden = !show;
    if (show) {
      $.previewOut.innerHTML = renderMarkdown($.editBody.value);
      el('previewBtn').textContent = '🙈 Hide preview';
    } else {
      el('previewBtn').textContent = '👁 Preview';
    }
  });

  function editorText() {
    return docToText({ title: $.editTitle.value, body: $.editBody.value });
  }
  el('copyDocBtn').addEventListener('click', () => copyText(editorText(), 'Document copied as text'));
  el('shareDocBtn').addEventListener('click', async () => {
    const text = editorText();
    if (AG?.device?.share) await AG.device.share({ title: ($.editTitle.value.trim() || 'document') + '.txt', text });
    else copyText(text);
  });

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
      if (currentTab !== 'docs') { showTab('docs'); return true; }
      return false;
    });
  }

  globalThis.__docsDesk = {
    countWords, countChars, readingMinutes, makeExcerpt, docToText, renderMarkdown, sortDocs, searchDocs,
    state: () => ({ docs: docs.length, currentId, words: countWords($.editBody.value) }),
    storedDocs: () => docs,
  };

  renderLibrary();
  if (docs.length) openDoc(docs[0].id);
  else updateStats();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
