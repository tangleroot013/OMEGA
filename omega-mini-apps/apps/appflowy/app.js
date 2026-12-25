// AppFlowy-style local workspace: nested pages (Markdown editor + preview),
// a task board database, search, and Markdown export. Everything is stored
// on-device in AntiGem.storage. Unofficial; not affiliated with AppFlowy.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const STATUSES = ['todo', 'doing', 'done'];
export const TEMPLATES = {
  blank: '',
  meeting: ['# Meeting notes', '', 'Date: ', 'Attendees: ', '', '## Agenda', '- ', '', '## Decisions', '- ', '', '## Action items', '- [ ] '].join('\n'),
  project: ['# Project brief', '', '## Goal', '', '## Scope', '- ', '', '## Milestones', '- [ ] Kickoff', '- [ ] First milestone', '- [ ] Launch', '', '## Notes', ''].join('\n'),
  journal: ['# Journal', '', '## Today I noticed', '', '## Ideas', '- ', '', '## Gratitude', '- '].join('\n'),
};

export function makeId(prefix, now) {
  return prefix + '-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 7);
}
export function createPageObj(fields, now) {
  const t = now || Date.now();
  return {
    id: fields.id || makeId('page', t),
    title: String(fields.title || '').trim() || 'Untitled',
    emoji: String(fields.emoji || '').trim() || '📄',
    parentId: fields.parentId || null,
    body: String(fields.body || ''),
    favorite: !!fields.favorite,
    createdAt: t,
    updatedAt: t,
  };
}
export function createTaskObj(fields, now) {
  const t = now || Date.now();
  return {
    id: fields.id || makeId('task', t),
    title: String(fields.title || '').trim(),
    status: STATUSES.includes(fields.status) ? fields.status : 'todo',
    priority: ['low', 'normal', 'high'].includes(fields.priority) ? fields.priority : 'normal',
    due: fields.due || null,
    pageId: fields.pageId || null,
    createdAt: t,
  };
}
export function moveStatus(status, dir) {
  const i = STATUSES.indexOf(status);
  const j = Math.min(STATUSES.length - 1, Math.max(0, i + dir));
  return STATUSES[j];
}
export function pageDepth(pages, page) {
  let depth = 0;
  let cur = page;
  const seen = new Set();
  while (cur && cur.parentId && !seen.has(cur.parentId)) {
    seen.add(cur.parentId);
    const parent = pages.find(function (p) { return p.id === cur.parentId; });
    if (!parent) break;
    depth++;
    cur = parent;
  }
  return depth;
}
export function flattenTree(pages) {
  const byParent = new Map();
  for (const p of pages) {
    const key = p.parentId && pages.some(function (x) { return x.id === p.parentId; }) ? p.parentId : null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(p);
  }
  const out = [];
  const walk = function (parentKey, depth) {
    const kids = (byParent.get(parentKey) || []).slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    for (const k of kids) { out.push({ page: k, depth }); walk(k.id, depth + 1); }
  };
  walk(null, 0);
  // any orphans/cycles not reached: append flat
  for (const p of pages) if (!out.some(function (o) { return o.page.id === p.id; })) out.push({ page: p, depth: pageDepth(pages, p) });
  return out;
}
export function isDescendantOf(pages, candidateId, ancestorId) {
  let cur = pages.find(function (p) { return p.id === candidateId; });
  const seen = new Set();
  while (cur && cur.parentId && !seen.has(cur.parentId)) {
    if (cur.parentId === ancestorId) return true;
    seen.add(cur.parentId);
    cur = pages.find(function (p) { return p.id === cur.parentId; });
  }
  return false;
}
export function toggleChecklistLine(body, lineIndex, checked) {
  const lines = String(body || '').split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return body;
  lines[lineIndex] = lines[lineIndex].replace(/^(\s*-\s+)\[[ xX]\]/, '$1[' + (checked ? 'x' : ' ') + ']');
  return lines.join('\n');
}
export function wordCount(body) {
  const t = String(body || '').trim();
  return t ? t.split(/\s+/).length : 0;
}
export function searchAll(pages, tasks, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return { pages: [], tasks: [] };
  return {
    pages: pages.filter(function (p) { return (p.title + ' ' + p.body).toLowerCase().includes(q); })
      .map(function (p) { return { id: p.id, title: p.title, emoji: p.emoji }; }),
    tasks: tasks.filter(function (t) { return t.title.toLowerCase().includes(q); })
      .map(function (t) { return { id: t.id, title: t.title, status: t.status, priority: t.priority }; }),
  };
}
export function exportWorkspace(pages, tasks) {
  const lines = ['# Flow Workspace export', '', 'Exported ' + new Date().toISOString() + ' from the AppFlowy mini app (local copy).', ''];
  for (const item of flattenTree(pages)) {
    const p = item.page;
    lines.push('#'.repeat(1) + ' ' + p.emoji + ' ' + p.title, '');
    lines.push(p.body || '(empty page)', '', '');
  }
  lines.push('## Tasks', '');
  for (const st of STATUSES) {
    const group = tasks.filter(function (t) { return t.status === st; });
    if (!group.length) continue;
    lines.push('### ' + st, '');
    for (const t of group) lines.push('- [' + (st === 'done' ? 'x' : ' ') + '] ' + t.title + (t.due ? ' (due ' + t.due + ')' : '') + ' · ' + t.priority);
    lines.push('');
  }
  return lines.join('\n');
}
export function seedWorkspace(now) {
  const t = now || Date.now();
  const pages = [
    createPageObj({ id: 'page-welcome', title: 'Welcome to your workspace', emoji: '👋', favorite: true, body: ['# Welcome 👋', '', 'This is your local AppFlowy-style workspace. Everything lives on this phone.', '', '## Try it', '- [ ] Create a page above', '- [ ] Add a task on the Board tab', '- [ ] Search for something', '', 'Pages support **bold**, `code`, lists and checklists. Tick a checklist item in Preview and the source updates too.', '', '```', 'Shortcuts are your friends:', '- Board: move tasks with the arrows', '- Search: finds pages and tasks', '```'].join('\n') }, t),
    createPageObj({ id: 'page-project', title: 'Project plan', emoji: '🚀', parentId: 'page-welcome', body: ['# Project plan', '', '## Goal', 'Ship the thing, one slice at a time.', '', '## Milestones', '- [x] Workspace set up', '- [ ] First milestone', '- [ ] Launch'].join('\n') }, t + 1),
  ];
  const tasks = [
    createTaskObj({ id: 'task-1', title: 'Review workspace feature list', status: 'todo', priority: 'high', due: '2026-12-20', pageId: 'page-project' }, t),
    createTaskObj({ id: 'task-2', title: 'Draft launch notes', status: 'doing', priority: 'normal', due: '2026-12-18', pageId: 'page-project' }, t),
    createTaskObj({ id: 'task-3', title: 'Clean out old inbox', status: 'done', priority: 'low' }, t),
    createTaskObj({ id: 'task-4', title: 'Plan AppFlowy deep-dive reading', status: 'todo', priority: 'normal', due: '2026-12-10', pageId: 'page-welcome' }, t),
  ];
  return { pages, tasks };
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what) {
  try {
    if (AG && AG.device && AG.device.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('no clipboard');
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('success');
    toast(what || 'Copied');
  } catch (e) { toast('Copy failed — long-press to select and copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function fmtDate(ts) { return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }); }
function todayStr() {
  const d = new Date();
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

function appendInline(parent, text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**')) parent.appendChild(elem('strong', null, part.slice(2, -2)));
    else if (part.startsWith('`') && part.endsWith('`')) parent.appendChild(elem('code', null, part.slice(1, -1)));
    else parent.appendChild(document.createTextNode(part));
  }
}
function renderMarkdown(container, body, onToggle) {
  container.innerHTML = '';
  const lines = String(body || '').split('\n');
  let inCode = false;
  let codeBuf = [];
  let listEl = null;
  const flushList = function () { listEl = null; };
  const flushCode = function () {
    if (!codeBuf.length) return;
    const pre = elem('pre');
    const code = elem('code', null, codeBuf.join('\n'));
    pre.appendChild(code);
    container.appendChild(pre);
    codeBuf = [];
  };
  lines.forEach(function (line, idx) {
    if (line.trim().startsWith('```')) {
      if (inCode) { flushCode(); inCode = false; } else { flushList(); inCode = true; }
      return;
    }
    if (inCode) { codeBuf.push(line); return; }
    const check = line.match(/^(\s*-\s+)\[([ xX])\]\s+(.*)$/);
    if (check) {
      flushList();
      const label = elem('label', 'md-check' + (check[2].toLowerCase() === 'x' ? ' done' : ''));
      const box = elem('input');
      box.type = 'checkbox'; box.className = 'ag-checkbox';
      box.checked = check[2].toLowerCase() === 'x';
      box.addEventListener('change', function () { onToggle(idx, box.checked); });
      const span = elem('span', 'md-check-text');
      appendInline(span, check[3]);
      label.append(box, span);
      container.appendChild(label);
      return;
    }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flushList();
      const elH = elem('h' + h[1].length);
      appendInline(elH, h[2]);
      container.appendChild(elH);
      return;
    }
    const li = line.match(/^\s*-\s+(.*)$/);
    if (li) {
      if (!listEl) { listEl = elem('ul'); container.appendChild(listEl); }
      const item = elem('li');
      appendInline(item, li[1]);
      listEl.appendChild(item);
      return;
    }
    flushList();
    if (line.trim() === '') return;
    const p = elem('p');
    appendInline(p, line);
    container.appendChild(p);
  });
  if (inCode) flushCode();
}

function init() {
  let pages, tasks;
  const storedPages = storage.get('flow.pages', null);
  const storedTasks = storage.get('flow.tasks', null);
  if (!Array.isArray(storedPages) || !Array.isArray(storedTasks)) {
    const seed = seedWorkspace();
    pages = seed.pages; tasks = seed.tasks;
    storage.set('flow.pages', pages); storage.set('flow.tasks', tasks);
  } else {
    pages = storedPages; tasks = storedTasks;
  }
  let editingId = null;
  let currentTab = 'pages';
  let previewOpen = false;

  function savePages() { storage.set('flow.pages', pages); }
  function saveTasks() { storage.set('flow.tasks', tasks); }
  function byId(id) { return pages.find(function (p) { return p.id === id; }); }
  function msg(id, text, isErr) {
    const m = el(id);
    m.textContent = text;
    m.classList.toggle('err', !!isErr);
  }

  function populateParentSelect(sel, excludeId, allowNoneLabel) {
    const cur = sel.value;
    sel.innerHTML = '';
    const none = elem('option', null, allowNoneLabel || '— No parent (top level) —');
    none.value = '';
    sel.appendChild(none);
    for (const item of flattenTree(pages)) {
      if (excludeId && item.page.id === excludeId) continue;
      const o = elem('option', null, item.page.emoji + ' ' + item.page.title);
      o.value = item.page.id;
      sel.appendChild(o);
    }
    if (cur) sel.value = cur;
  }

  function pageCard(p, depth) {
    const card = elem('div', 'ag-card ag-card-outlined page-card');
    if (depth) card.style.paddingLeft = (12 + depth * 16) + 'px';
    const head = elem('div', 'page-head');
    const title = elem('span', 'page-title', p.emoji + ' ' + p.title);
    const fav = elem('span', 'ag-badge ' + (p.favorite ? 'ag-badge-warning' : 'ag-badge-neutral'), p.favorite ? '★ favorite' : '☆');
    head.append(title, fav);
    const firstLine = String(p.body || '').split('\n').find(function (l) { return l.trim() && !l.trim().startsWith('#'); }) || '';
    const preview = elem('p', 'ag-body-s page-preview', firstLine.replace(/[#>*`]/g, '').slice(0, 110));
    const meta = elem('div', 'page-meta');
    const kids = pages.filter(function (x) { return x.parentId === p.id; }).length;
    meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', fmtDate(p.updatedAt)));
    if (kids) meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', kids + ' subpage' + (kids === 1 ? '' : 's')));
    const linked = tasks.filter(function (t) { return t.pageId === p.id; }).length;
    if (linked) meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', linked + ' linked task' + (linked === 1 ? '' : 's')));
    const actions = elem('div', 'page-actions');
    const open = elem('button', 'ag-btn ag-btn-tonal', 'Open');
    open.type = 'button';
    open.addEventListener('click', function () { openPage(p.id); });
    actions.appendChild(open);
    card.append(head, preview, meta, actions);
    return card;
  }
  function renderPages() {
    const favs = pages.filter(function (p) { return p.favorite; });
    const favWrap = el('favList');
    favWrap.innerHTML = '';
    el('favEmpty').hidden = favs.length > 0;
    for (const p of favs) favWrap.appendChild(pageCard(p, 0));
    const wrap = el('pageList');
    wrap.innerHTML = '';
    const flat = flattenTree(pages);
    el('pageEmpty').hidden = flat.length > 0;
    for (const item of flat) wrap.appendChild(pageCard(item.page, item.depth));
    populateParentSelect(el('newPageParent'), null);
    populateTaskPageSelect();
    renderStats();
  }
  function populateTaskPageSelect() {
    const sel = el('taskPage');
    const cur = sel.value;
    sel.innerHTML = '';
    const none = elem('option', null, '— Not linked —');
    none.value = '';
    sel.appendChild(none);
    for (const p of pages) {
      const o = elem('option', null, p.emoji + ' ' + p.title);
      o.value = p.id;
      sel.appendChild(o);
    }
    if (cur) sel.value = cur;
  }

  function openPage(id) {
    const p = byId(id);
    if (!p) return;
    editingId = id;
    el('editorWrap').hidden = false;
    el('editorHeading').textContent = p.emoji + ' ' + p.title;
    el('edTitle').value = p.title;
    el('edEmoji').value = p.emoji || '';
    populateParentSelect(el('edParent'), id);
    el('edParent').value = p.parentId || '';
    el('edBody').value = p.body || '';
    el('favBtn').textContent = p.favorite ? '★ Favorite' : '☆ Favorite';
    updateWordCount();
    if (previewOpen) renderPreview();
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('light');
  }
  function updateWordCount() {
    el('wordCount').textContent = wordCount(el('edBody').value) + ' words';
  }
  el('edBody').addEventListener('input', updateWordCount);
  function renderPreview() {
    renderMarkdown(el('edPreview'), el('edBody').value, function (idx, checked) {
      el('edBody').value = toggleChecklistLine(el('edBody').value, idx, checked);
      renderPreview();
    });
  }
  el('togglePreviewBtn').addEventListener('click', function () {
    previewOpen = !previewOpen;
    el('edPreview').hidden = !previewOpen;
    el('togglePreviewBtn').textContent = previewOpen ? 'Hide preview' : 'Preview';
    if (previewOpen) renderPreview();
  });

  el('createPageBtn').addEventListener('click', function () {
    const title = el('newPageTitle').value.trim();
    if (!title) { msg('pageMsg', 'Give the page a title first.', true); el('newPageTitle').focus(); return; }
    const page = createPageObj({
      title,
      emoji: el('newPageEmoji').value.trim() || '📄',
      parentId: el('newPageParent').value || null,
      body: TEMPLATES[el('templateSel').value] || '',
    });
    pages.unshift(page);
    savePages();
    el('newPageTitle').value = '';
    el('newPageEmoji').value = '';
    msg('pageMsg', 'Created “' + page.title + '”.', false);
    renderPages();
    openPage(page.id);
  });

  el('savePageBtn').addEventListener('click', function () {
    const p = byId(editingId);
    if (!p) return;
    const title = el('edTitle').value.trim();
    if (!title) { msg('pageMsg', 'Title cannot be empty.', true); return; }
    const parentId = el('edParent').value || null;
    if (parentId === p.id || (parentId && isDescendantOf(pages, parentId, p.id))) {
      msg('pageMsg', 'A page cannot be nested inside itself or its own subpages.', true);
      return;
    }
    p.title = title;
    p.emoji = el('edEmoji').value.trim() || '📄';
    p.parentId = parentId;
    p.body = el('edBody').value;
    p.updatedAt = Date.now();
    savePages();
    msg('pageMsg', 'Saved “' + p.title + '”.', false);
    renderPages();
    if (previewOpen) renderPreview();
    toast('Page saved');
  });
  el('favBtn').addEventListener('click', function () {
    const p = byId(editingId);
    if (!p) return;
    p.favorite = !p.favorite;
    p.updatedAt = Date.now();
    el('favBtn').textContent = p.favorite ? '★ Favorite' : '☆ Favorite';
    savePages(); renderPages();
  });
  el('dupPageBtn').addEventListener('click', function () {
    const p = byId(editingId);
    if (!p) return;
    const copy = createPageObj({ title: p.title + ' copy', emoji: p.emoji, parentId: p.parentId, body: p.body, favorite: false });
    pages.unshift(copy);
    savePages();
    msg('pageMsg', 'Duplicated as “' + copy.title + '”.', false);
    renderPages();
  });
  el('delPageBtn').addEventListener('click', async function () {
    const p = byId(editingId);
    if (!p) return;
    const ok = AG && AG.ui && AG.ui.confirm
      ? await AG.ui.confirm({ title: 'Delete this page?', message: p.title + ' (subpages move up a level; linked tasks become unlinked)', ok: 'Delete', destructive: true })
      : confirm('Delete this page?');
    if (!ok) return;
    for (const c of pages) if (c.parentId === p.id) c.parentId = p.parentId;
    for (const t of tasks) if (t.pageId === p.id) t.pageId = null;
    pages = pages.filter(function (x) { return x.id !== p.id; });
    tasks = tasks.map(function (t) { return { ...t }; });
    savePages(); saveTasks();
    editingId = null;
    el('editorWrap').hidden = true;
    msg('pageMsg', 'Deleted “' + p.title + '”.', false);
    renderPages(); renderBoard();
    toast('Page deleted');
  });

  // ---- board ----
  function taskCard(t) {
    const card = elem('div', 'ag-card ag-card-outlined task-card');
    const title = elem('div', 'task-title' + (t.status === 'done' ? ' done' : ''), t.title);
    const meta = elem('div', 'task-meta');
    const pri = elem('span', 'ag-badge ag-badge-neutral' + (t.priority === 'high' ? ' pri-high' : ''), t.priority);
    meta.appendChild(pri);
    if (t.due) {
      const today = todayStr();
      const cls = t.status !== 'done' && t.due < today ? 'ag-badge overdue' : t.status !== 'done' && t.due <= today ? 'ag-badge due-soon' : 'ag-badge ag-badge-neutral';
      meta.appendChild(elem('span', cls, 'due ' + t.due));
    }
    const linked = t.pageId ? byId(t.pageId) : null;
    if (linked) meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', linked.emoji + ' ' + linked.title));
    const actions = elem('div', 'task-actions');
    const left = elem('button', 'ag-btn ag-btn-tonal', '←');
    left.type = 'button'; left.setAttribute('aria-label', 'Move task left');
    left.addEventListener('click', function () { moveTask(t.id, -1); });
    const right = elem('button', 'ag-btn ag-btn-tonal', '→');
    right.type = 'button'; right.setAttribute('aria-label', 'Move task right');
    right.addEventListener('click', function () { moveTask(t.id, 1); });
    const del = elem('button', 'ag-btn ag-btn-danger', '✕');
    del.type = 'button'; del.setAttribute('aria-label', 'Delete task');
    del.addEventListener('click', async function () {
      const ok = AG && AG.ui && AG.ui.confirm
        ? await AG.ui.confirm({ title: 'Delete this task?', message: t.title, ok: 'Delete', destructive: true })
        : confirm('Delete this task?');
      if (!ok) return;
      tasks = tasks.filter(function (x) { return x.id !== t.id; });
      saveTasks(); renderBoard();
    });
    actions.append(left, right, del);
    card.append(title, meta, actions);
    return card;
  }
  function moveTask(id, dir) {
    const t = tasks.find(function (x) { return x.id === id; });
    if (!t) return;
    t.status = moveStatus(t.status, dir);
    saveTasks(); renderBoard();
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('light');
  }
  function renderBoard() {
    for (const st of STATUSES) {
      const wrap = el('col-' + st);
      wrap.innerHTML = '';
      const group = tasks.filter(function (t) { return t.status === st; });
      el('count-' + st).textContent = group.length ? String(group.length) : '';
      for (const t of group) wrap.appendChild(taskCard(t));
    }
    const c = { todo: 0, doing: 0, done: 0 };
    for (const t of tasks) c[t.status]++;
    el('boardStats').textContent = tasks.length
      ? tasks.length + ' tasks · ' + c.todo + ' to do · ' + c.doing + ' doing · ' + c.done + ' done'
      : 'No tasks yet — add your first one above.';
  }
  el('addTaskBtn').addEventListener('click', function () {
    const title = el('taskTitle').value.trim();
    if (!title) { msg('taskMsg', 'Give the task a title first.', true); el('taskTitle').focus(); return; }
    const task = createTaskObj({
      title,
      priority: el('taskPri').value,
      due: el('taskDue').value || null,
      pageId: el('taskPage').value || null,
    });
    tasks.unshift(task);
    saveTasks();
    el('taskTitle').value = ''; el('taskDue').value = '';
    msg('taskMsg', 'Added “' + task.title + '”.', false);
    renderBoard();
    toast('Task added');
  });

  // ---- search ----
  function renderSearch() {
    const q = el('searchInput').value;
    const wrap = el('searchResults');
    wrap.innerHTML = '';
    const res = searchAll(pages, tasks, q);
    const total = res.pages.length + res.tasks.length;
    el('searchEmpty').hidden = total > 0 || !q.trim();
    for (const p of res.pages) {
      const card = elem('div', 'ag-card ag-card-outlined page-card');
      const head = elem('div', 'page-head');
      const t = elem('span', 'page-title', p.emoji + ' ' + p.title);
      head.append(t, elem('span', 'ag-badge ag-badge-neutral', 'page'));
      const actions = elem('div', 'page-actions');
      const open = elem('button', 'ag-btn ag-btn-tonal', 'Open page');
      open.type = 'button';
      open.addEventListener('click', function () { showTab('pages'); openPage(p.id); el('editorWrap').scrollIntoView({ behavior: 'smooth' }); });
      actions.appendChild(open);
      card.append(head, actions);
      wrap.appendChild(card);
    }
    for (const t of res.tasks) {
      const card = elem('div', 'ag-card ag-card-outlined page-card');
      const head = elem('div', 'page-head');
      const tt = elem('span', 'page-title', t.title);
      head.append(tt, elem('span', 'ag-badge ag-badge-primary', 'task · ' + t.status));
      const actions = elem('div', 'page-actions');
      const open = elem('button', 'ag-btn ag-btn-tonal', 'Open board');
      open.type = 'button';
      open.addEventListener('click', function () { showTab('board'); });
      actions.appendChild(open);
      card.append(head, actions);
      wrap.appendChild(card);
    }
  }
  el('searchInput').addEventListener('input', renderSearch);

  // ---- settings ----
  function renderStats() {
    el('statsLine').textContent = pages.length + ' pages · ' + tasks.length + ' tasks · ' +
      pages.filter(function (p) { return p.favorite; }).length + ' favorites. Stored only on this phone.';
  }
  el('exportBtn').addEventListener('click', function () { copyText(exportWorkspace(pages, tasks), 'Workspace export copied'); });
  el('shareBtn').addEventListener('click', async function () {
    const text = exportWorkspace(pages, tasks);
    if (AG && AG.device && AG.device.share) await AG.device.share({ title: 'Flow Workspace export', text });
    else copyText(text, 'Export copied');
  });
  el('clearAllBtn').addEventListener('click', async function () {
    const ok = AG && AG.ui && AG.ui.confirm
      ? await AG.ui.confirm({ title: 'Clear entire workspace?', message: 'All pages and tasks on this phone will be deleted and the welcome workspace reseeded.', ok: 'Clear everything', destructive: true })
      : confirm('Clear entire workspace?');
    if (!ok) return;
    const seed = seedWorkspace();
    pages = seed.pages; tasks = seed.tasks;
    editingId = null;
    el('editorWrap').hidden = true;
    savePages(); saveTasks();
    renderPages(); renderBoard(); renderSearch();
    msg('settingsMsg', 'Workspace cleared and reseeded.', false);
    toast('Workspace reset');
  });

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (tab === 'search') renderSearch();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      if (currentTab !== 'pages') { showTab('pages'); return true; }
      return false;
    });
  }

  globalThis.__flow = {
    state: function () { return { pages: pages.length, tasks: tasks.length, editingId }; },
    openPage: openPage,
  };

  renderPages();
  renderBoard();
  renderSearch();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
