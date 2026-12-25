// NicotinD Deck — offline simulation inspired by NicotinD (Capacitor client
// ar.kevinroberts.nicotind for a self-hosted media server: slskd/Soulseek,
// yt-dlp/YouTube, spotdl/Spotify, SoundCloud, Bandcamp, Internet Archive).
// Search a fictional catalog, queue simulated transfer jobs with progress,
// collect finished tracks into a local library and playlists (incl. mood
// auto-playlists). Connected to nothing: no server, no network permission.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const SOURCES = [
  { id: 'slskd', label: 'Soulseek', glyph: '🌐' },
  { id: 'ytdlp', label: 'YouTube', glyph: '▶' },
  { id: 'spotdl', label: 'Spotify', glyph: '🎧' },
  { id: 'soundcloud', label: 'SoundCloud', glyph: '☁' },
  { id: 'bandcamp', label: 'Bandcamp', glyph: '🎺' },
  { id: 'archive', label: 'Internet Archive', glyph: '🏛' },
];
export function sourceLabel(id) {
  const s = SOURCES.find(x => x.id === id);
  return s ? `${s.glyph} ${s.label}` : id;
}
// Fictional demo catalog (invented titles/artists).
export const CATALOG = [
  { id: 't01', title: 'Midnight Cassette', artist: 'The Fictional Tapes', source: 'slskd', quality: 'FLAC', sizeMb: 28, mood: 'Chill', genre: 'Lo-fi', energy: 3 },
  { id: 't02', title: 'Static Bloom', artist: 'Velvet Antennas', source: 'slskd', quality: 'MP3 320', sizeMb: 9, mood: 'Energy', genre: 'Indie Rock', energy: 8 },
  { id: 't03', title: 'Harbor Lights (Live)', artist: 'June Calloway', source: 'ytdlp', quality: 'AAC', sizeMb: 14, mood: 'Chill', genre: 'Folk', energy: 4 },
  { id: 't04', title: 'Neon Reunion', artist: 'DJ Example', source: 'ytdlp', quality: 'MP3 320', sizeMb: 11, mood: 'Energy', genre: 'Dance', energy: 9 },
  { id: 't05', title: 'Paper Planes', artist: 'Milo Hart', source: 'spotdl', quality: 'MP3 320', sizeMb: 8, mood: 'Happy', genre: 'Pop', energy: 7 },
  { id: 't06', title: 'Golden Hour Drives', artist: 'Sable & Pine', source: 'spotdl', quality: 'FLAC', sizeMb: 31, mood: 'Happy', genre: 'Indie Folk', energy: 5 },
  { id: 't07', title: 'Deep Focus Loop', artist: 'Mono Garden', source: 'soundcloud', quality: 'MP3 256', sizeMb: 17, mood: 'Focus', genre: 'Ambient', energy: 2 },
  { id: 't08', title: 'Basement Tapes Vol. 2', artist: 'Rooftop Ghosts', source: 'soundcloud', quality: 'MP3 256', sizeMb: 22, mood: 'Energy', genre: 'Punk', energy: 9 },
  { id: 't09', title: 'Field Recordings: Quarry', artist: 'Ana Serrat', source: 'bandcamp', quality: 'FLAC', sizeMb: 44, mood: 'Focus', genre: 'Experimental', energy: 2 },
  { id: 't10', title: 'Birthday Parade', artist: 'The Musterfield Band', source: 'bandcamp', quality: 'MP3 320', sizeMb: 10, mood: 'Happy', genre: 'Brass', energy: 6 },
  { id: 't11', title: 'Old Radio Waltz (1928)', artist: 'Archival Orchestra', source: 'archive', quality: 'MP3 192', sizeMb: 6, mood: 'Chill', genre: 'Classical', energy: 3 },
  { id: 't12', title: 'Signal & Noise', artist: 'Test Pattern', source: 'archive', quality: 'MP3 256', sizeMb: 13, mood: 'Focus', genre: 'Electronic', energy: 5 },
  { id: 't13', title: 'Velvet Static (Alt Mix)', artist: 'Velvet Antennas', source: 'slskd', quality: 'FLAC', sizeMb: 29, mood: 'Chill', genre: 'Indie Rock', energy: 4, corrupt: true },
  { id: 't14', title: 'Morning Commute', artist: 'Bus Stop Poets', source: 'ytdlp', quality: 'AAC', sizeMb: 12, mood: 'Happy', genre: 'Spoken Word', energy: 5 },
];

export function searchCatalog(catalog, query, sourceId) {
  const q = String(query ?? '').trim().toLowerCase();
  return (catalog || []).filter(t => {
    if (sourceId && sourceId !== 'all' && t.source !== sourceId) return false;
    if (!q) return true;
    return (t.title + ' ' + t.artist + ' ' + t.genre).toLowerCase().includes(q);
  });
}
export function trackById(id) { return CATALOG.find(t => t.id === id) || null; }
export function createJob(track, id, ts) {
  return {
    id: id || ('job' + Date.now().toString(36)),
    trackId: track.id, title: track.title, artist: track.artist, source: track.source,
    quality: track.quality, sizeMb: track.sizeMb, corrupt: !!track.corrupt,
    state: 'queued', progress: 0, attempt: 1, created_at: ts || new Date().toISOString(),
  };
}
export function tickJob(job, step) {
  const j = { ...job };
  if (j.state === 'done' || j.state === 'failed' || j.state === 'cancelled') return j;
  const next = Math.min(100, Math.max(0, j.progress + Math.trunc(Number(step) || 0)));
  if (j.corrupt && j.attempt === 1 && next >= 70) {
    j.state = 'failed';
    j.progress = 70;
    return j;
  }
  if (next >= 100) { j.state = 'done'; j.progress = 100; }
  else { j.state = 'downloading'; j.progress = next; }
  return j;
}
export function retryJob(job) {
  return { ...job, state: 'queued', progress: 0, attempt: (job.attempt || 1) + 1 };
}
export function cancelJob(job) {
  return { ...job, state: 'cancelled' };
}
export function formatPct(job) { return '↓ ' + Math.trunc(job?.progress || 0) + '%'; }
export function transferStats(jobs) {
  const s = { queued: 0, downloading: 0, done: 0, failed: 0, cancelled: 0, active: 0 };
  for (const j of jobs || []) {
    if (Object.prototype.hasOwnProperty.call(s, j.state)) s[j.state]++;
    if (j.state === 'queued' || j.state === 'downloading') s.active++;
  }
  return s;
}
export function autoPlaylistTracks(tracks, mood, limit) {
  const n = Math.max(1, Math.trunc(Number(limit) || 10));
  return (tracks || [])
    .filter(t => t.mood === mood)
    .sort((a, b) => (b.energy || 0) - (a.energy || 0))
    .slice(0, n);
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
function badge(text, cls) {
  const b = document.createElement('span'); b.className = 'ag-badge ' + (cls || 'ag-badge-neutral'); b.textContent = text;
  return b;
}

function init() {
  let jobs = storage.get('ndJobs', []) || [];
  let library = storage.get('ndLibrary', []) || [];
  let playlists = storage.get('ndPlaylists', []) || [];
  let selectedSource = 'all';
  let currentTab = 'get';

  function persistJobs() { storage.set('ndJobs', jobs); }
  function persistLibrary() { storage.set('ndLibrary', library); }
  function persistPlaylists() { storage.set('ndPlaylists', playlists); }
  function inLibrary(trackId) { return library.some(t => t.id === trackId); }

  function renderChips() {
    const wrap = el('srcChips');
    wrap.innerHTML = '';
    const all = [{ id: 'all', label: 'All sources', glyph: '🔎' }, ...SOURCES];
    for (const s of all) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ag-btn ag-btn-tonal' + (selectedSource === s.id ? ' is-on' : '');
      b.textContent = `${s.glyph} ${s.label}`;
      b.addEventListener('click', () => { selectedSource = s.id; renderChips(); renderResults(); });
      wrap.appendChild(b);
    }
  }

  function renderResults() {
    const found = searchCatalog(CATALOG, el('searchInput').value, selectedSource);
    const wrap = el('resultList');
    wrap.innerHTML = '';
    el('resultStats').textContent = `${found.length} result${found.length === 1 ? '' : 's'} in the fictional catalog`;
    for (const t of found) {
      const active = jobs.some(j => j.trackId === t.id && (j.state === 'queued' || j.state === 'downloading'));
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined track-card';
      const head = document.createElement('div'); head.className = 'track-head';
      const title = document.createElement('span'); title.className = 'track-title'; title.textContent = t.title;
      head.append(title, badge(sourceLabel(t.source), 'ag-badge-primary'));
      const sub = document.createElement('div'); sub.className = 'track-sub'; sub.textContent = t.artist;
      const meta = document.createElement('div'); meta.className = 'track-meta';
      for (const m of [t.quality, `${t.sizeMb} MB`, t.mood, t.genre, `energy ${t.energy}/10`]) meta.appendChild(badge(m));
      if (t.corrupt) meta.appendChild(badge('⚠ corrupt sample', 'ag-badge'));
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const acq = document.createElement('button');
      acq.type = 'button'; acq.className = 'ag-btn';
      acq.textContent = active ? '⏳ Acquiring…' : (inLibrary(t.id) ? '↻ Acquire again' : '⬇ Acquire');
      acq.disabled = active;
      acq.addEventListener('click', () => acquire(t));
      actions.appendChild(acq);
      card.append(head, sub, meta, actions);
      wrap.appendChild(card);
    }
    el('resultEmpty').hidden = found.length > 0;
  }

  function acquire(track) {
    if (jobs.some(j => j.trackId === track.id && (j.state === 'queued' || j.state === 'downloading'))) {
      toast('Already acquiring: ' + track.title);
      return;
    }
    jobs.unshift(createJob(track, uid('job'), new Date().toISOString()));
    persistJobs();
    renderResults();
    renderJobs();
    AG?.device?.haptic?.('success');
    toast('Queued: ' + track.title);
    showTab('transfers');
  }

  function finishJobIfDone(job) {
    if (job.state !== 'done') return;
    const track = trackById(job.trackId);
    if (track && !inLibrary(track.id)) {
      library.unshift({ ...track, acquired_at: new Date().toISOString() });
      persistLibrary();
    }
  }

  function renderJobs() {
    const wrap = el('jobList');
    wrap.innerHTML = '';
    const st = transferStats(jobs);
    el('statActive').textContent = st.active;
    el('statDone').textContent = st.done;
    el('statFailed').textContent = st.failed;
    for (const j of jobs) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined job-card';
      const head = document.createElement('div'); head.className = 'job-head';
      const title = document.createElement('span'); title.className = 'job-title';
      title.textContent = `${j.title} — ${j.artist}`;
      const stateBadge = badge(j.state, j.state === 'done' ? 'ag-badge-primary' : 'ag-badge-neutral');
      head.append(title, stateBadge);
      const meta = document.createElement('div'); meta.className = 'job-meta';
      for (const m of [sourceLabel(j.source), j.quality, `${j.sizeMb} MB`, `attempt ${j.attempt}`, formatPct(j)]) meta.appendChild(badge(m));
      const bar = document.createElement('div'); bar.className = 'progress-track';
      const fill = document.createElement('div');
      fill.className = 'progress-fill' + (j.state === 'done' ? ' is-done' : j.state === 'failed' ? ' is-failed' : '');
      fill.style.width = Math.trunc(j.progress || 0) + '%';
      bar.appendChild(fill);
      const sub = document.createElement('div'); sub.className = 'job-sub';
      sub.textContent = j.state === 'failed'
        ? 'Failed at 70% (corrupt sample in this fiction). Retry usually succeeds on attempt 2.'
        : j.state === 'cancelled' ? 'Cancelled in this simulation.'
        : j.state === 'done' ? 'Done — added to your library.'
        : 'Simulated transfer — progress advances while this tab stays open.';
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      if (j.state === 'queued' || j.state === 'downloading') {
        const cancel = document.createElement('button');
        cancel.type = 'button'; cancel.className = 'ag-btn ag-btn-danger'; cancel.textContent = 'Cancel';
        cancel.addEventListener('click', () => {
          jobs = jobs.map(x => (x.id === j.id ? cancelJob(x) : x));
          persistJobs(); renderJobs(); renderResults();
          toast('Transfer cancelled (simulated)');
        });
        actions.appendChild(cancel);
      }
      if (j.state === 'failed') {
        const retry = document.createElement('button');
        retry.type = 'button'; retry.className = 'ag-btn'; retry.textContent = '↻ Retry';
        retry.addEventListener('click', () => {
          jobs = jobs.map(x => (x.id === j.id ? retryJob(x) : x));
          persistJobs(); renderJobs();
          toast('Retrying (attempt ' + (j.attempt + 1) + ')');
        });
        actions.appendChild(retry);
      }
      card.append(head, meta, bar, sub, actions);
      wrap.appendChild(card);
    }
    el('jobEmpty').hidden = jobs.length > 0;
  }

  function renderLibrary() {
    const wrap = el('libList');
    wrap.innerHTML = '';
    el('libStats').textContent = library.length ? `${library.length} track${library.length === 1 ? '' : 's'} in your (simulated) library` : '';
    for (const t of library) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined track-card';
      const head = document.createElement('div'); head.className = 'track-head';
      const title = document.createElement('span'); title.className = 'track-title'; title.textContent = t.title;
      head.append(title, badge(sourceLabel(t.source), 'ag-badge-primary'));
      const sub = document.createElement('div'); sub.className = 'track-sub'; sub.textContent = t.artist;
      const meta = document.createElement('div'); meta.className = 'track-meta';
      for (const m of [t.quality, `${t.sizeMb} MB`, t.mood, t.genre]) meta.appendChild(badge(m));
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      if (playlists.length) {
        const sel = document.createElement('select'); sel.className = 'ag-input sel'; sel.style.maxWidth = '180px';
        for (const p of playlists) {
          const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; sel.appendChild(o);
        }
        const add = document.createElement('button');
        add.type = 'button'; add.className = 'ag-btn ag-btn-tonal'; add.textContent = '＋ Add to playlist';
        add.addEventListener('click', () => {
          const pl = playlists.find(p => p.id === sel.value);
          if (!pl) return;
          if (pl.trackIds.includes(t.id)) { toast('Already in ' + pl.name); return; }
          pl.trackIds.push(t.id);
          persistPlaylists(); renderPlaylists();
          toast('Added to ' + pl.name);
        });
        actions.append(sel, add);
      }
      card.append(head, sub, meta, actions);
      wrap.appendChild(card);
    }
    el('libEmpty').hidden = library.length > 0;
  }

  function renderPlaylists() {
    const wrap = el('plList');
    wrap.innerHTML = '';
    for (const p of playlists) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined pl-card';
      const head = document.createElement('div'); head.className = 'track-head';
      const title = document.createElement('span'); title.className = 'track-title';
      title.textContent = p.name + (p.autoMood ? ` (auto: ${p.autoMood})` : '');
      head.append(title, badge(`${p.trackIds.length} tracks`, 'ag-badge-primary'));
      const list = document.createElement('div'); list.className = 'pl-tracks';
      list.textContent = p.trackIds.length
        ? p.trackIds.map(id => { const t = trackById(id); return t ? `${t.title} — ${t.artist}` : id; }).join('\n')
        : 'Empty — add tracks from the library above.';
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger'; del.textContent = 'Delete playlist';
      del.addEventListener('click', async () => {
        const okDel = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Delete this playlist?', message: p.name, ok: 'Delete', destructive: true })
          : confirm('Delete playlist "' + p.name + '"?');
        if (!okDel) return;
        playlists = playlists.filter(x => x.id !== p.id);
        persistPlaylists(); renderPlaylists(); renderLibrary();
        toast('Playlist deleted');
      });
      actions.appendChild(del);
      card.append(head, list, actions);
      wrap.appendChild(card);
    }
    el('plEmpty').hidden = playlists.length > 0;
  }

  el('searchInput').addEventListener('input', renderResults);

  el('clearJobsBtn').addEventListener('click', async () => {
    const keep = jobs.filter(j => j.state === 'queued' || j.state === 'downloading');
    if (keep.length === jobs.length) { el('jobMsg').textContent = 'Nothing finished to clear.'; return; }
    const okClear = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Clear finished transfers?', message: `${jobs.length - keep.length} job(s) removed. Library tracks stay.`, ok: 'Clear', destructive: true })
      : confirm('Clear finished/failed transfers?');
    if (!okClear) return;
    jobs = keep;
    persistJobs(); renderJobs(); renderResults();
    el('jobMsg').textContent = 'Cleared. Library unchanged.';
    toast('Transfers cleared');
  });

  el('createPlBtn').addEventListener('click', () => {
    const msg = el('plMsg');
    const name = el('plName').value.trim();
    if (!name) { msg.textContent = 'Give the playlist a name first.'; msg.classList.remove('ok'); return; }
    const mood = el('plMood').value;
    let trackIds = [];
    if (mood) {
      trackIds = autoPlaylistTracks(library, mood, 10).map(t => t.id);
      if (!trackIds.length) { msg.textContent = `No ${mood} tracks in the library yet — acquire some first, or create it manual.`; msg.classList.remove('ok'); return; }
    }
    playlists.unshift({ id: uid('pl'), name, autoMood: mood || '', trackIds, created_at: new Date().toISOString() });
    persistPlaylists();
    el('plName').value = '';
    msg.textContent = `Playlist "${name}" created${mood ? ` with ${trackIds.length} auto ${mood} track(s)` : ''}.`;
    msg.classList.add('ok');
    renderPlaylists(); renderLibrary();
    AG?.device?.haptic?.('success');
    toast('Playlist created');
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
      if (currentTab !== 'get') { showTab('get'); return true; }
      return false;
    });
  }

  // simulation ticker: advance active jobs while the app is open
  setInterval(() => {
    let changed = false;
    let finished = false;
    jobs = jobs.map(j => {
      if (j.state !== 'queued' && j.state !== 'downloading') return j;
      changed = true;
      const nj = tickJob(j, 6 + Math.floor(Math.random() * 13));
      if (nj.state === 'done' && j.state !== 'done') finished = true;
      return nj;
    });
    if (!changed) return;
    jobs.forEach(finishJobIfDone);
    persistJobs();
    if (finished) { persistLibrary(); }
    renderJobs();
    if (finished) { renderResults(); renderLibrary(); renderPlaylists(); toast('Transfer complete — see Library'); }
  }, 1000);

  globalThis.__nicotinDDeck = {
    searchCatalog, createJob, tickJob, retryJob, cancelJob, formatPct, transferStats, autoPlaylistTracks, CATALOG,
    state: () => ({ jobs: jobs.length, library: library.length, playlists: playlists.length, stats: transferStats(jobs) }),
    storedJobs: () => jobs,
    storedLibrary: () => library,
  };

  renderChips();
  renderResults();
  renderJobs();
  renderLibrary();
  renderPlaylists();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
