// Block Drop — falling-block game (canvas, touch + keyboard).
// Ghost piece, hold slot, next queue (7-bag), levels, combo + back-to-back
// scoring, synthesized wood/sfx sounds. High score + settings on-device only.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const COLS = 10;
export const ROWS = 20;
export const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

function mat(rows) { return rows.map(function (r) { return r.split('').map(function (c) { return c === '1' ? 1 : 0; }); }); }
export function rotateMatrix(m) {
  const n = m.length;
  const out = [];
  for (let y = 0; y < n; y++) {
    const row = [];
    for (let x = 0; x < n; x++) row.push(m[n - 1 - x][y]);
    out.push(row);
  }
  return out;
}
const BASE_SHAPES = {
  I: mat(['....', '1111', '....', '....']),
  O: mat(['11', '11']),
  T: mat(['010', '111', '000']),
  S: mat(['011', '110', '000']),
  Z: mat(['110', '011', '000']),
  J: mat(['100', '111', '000']),
  L: mat(['001', '111', '000']),
};
export const SHAPES = {};
for (const t of TYPES) {
  const rots = [BASE_SHAPES[t]];
  for (let i = 1; i < 4; i++) rots.push(rotateMatrix(rots[i - 1]));
  SHAPES[t] = rots;
}
export function collidesOn(board, matrix, px, py) {
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (!matrix[y][x]) continue;
      const bx = px + x, by = py + y;
      if (bx < 0 || bx >= COLS || by >= ROWS) return true;
      if (by >= 0 && board[by][bx]) return true;
    }
  }
  return false;
}
export function createBag(rng) {
  const bag = TYPES.slice();
  const r = typeof rng === 'function' ? rng : Math.random;
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
  }
  return bag;
}
export function gravityMs(level, settings) {
  const base = settings && settings.baseMs ? settings.baseMs : 800;
  const accel = settings && settings.accelMs ? settings.accelMs : 50;
  return Math.max(50, base - Math.max(0, level - 1) * accel);
}
export function scoreFor(cleared, level, combo, b2bBefore) {
  const base = [0, 100, 300, 500, 1200][cleared] || 0;
  const isTetris = cleared === 4;
  let points = base * level;
  if (isTetris && b2bBefore) points = Math.floor(points * 1.5);
  const comboBonus = combo > 0 ? 50 * combo * level : 0;
  return { points, comboBonus, isTetris, total: points + comboBonus };
}
export const THEMES = {
  wood: { bg: '#241708', grid: 'rgba(255,214,170,0.10)', colors: { I: '#E07B39', O: '#D9A441', T: '#9C6644', S: '#7A8B3D', Z: '#B33A2B', J: '#C89F6A', L: '#E3B04B' } },
  classic: { bg: '#101623', grid: 'rgba(255,255,255,0.08)', colors: { I: '#00B7EB', O: '#F5D90A', T: '#B04FE0', S: '#37C978', Z: '#F03A47', J: '#3A7BF0', L: '#F28C28' } },
  neon: { bg: '#07070F', grid: 'rgba(120,240,255,0.09)', colors: { I: '#22D3EE', O: '#FACC15', T: '#E879F9', S: '#4ADE80', Z: '#FB7185', J: '#60A5FA', L: '#FB923C' } },
};

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }

function init() {
  let settings = Object.assign({ ghost: true, sound: true, swipeUpHold: true, theme: 'wood', baseMs: 800, accelMs: 50 }, storage.get('blockdrop.settings', {}) || {});
  let high = storage.get('blockdrop.high', null);
  let mode = 'ready'; // ready | playing | paused | over
  let board = [];
  let active = null;
  let bagQueue = [];
  let holdType = null;
  let canHold = true;
  let score = 0, lines = 0, level = 1, combo = -1, b2b = false, lockedCount = 0;
  let fallAcc = 0, lastTs = 0, softDrop = false;
  let groundedSince = null, lockResets = 0;
  let audioCtx = null;

  const boardCv = el('board'), holdCv = el('holdCanvas'), nextCv = el('nextCanvas');
  const bctx = boardCv.getContext('2d'), hctx = holdCv.getContext('2d'), nctx = nextCv.getContext('2d');

  function saveSettings() { storage.set('blockdrop.settings', settings); }
  function theme() { return THEMES[settings.theme] || THEMES.wood; }

  // ---- synth sfx (wood-ish clicks via oscillator envelopes) ----
  function ensureAudio() {
    if (!settings.sound) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const sfx = {
    move: function () { tone(180, 0.04, 'square', 0.05); },
    rotate: function () { tone(260, 0.05, 'square', 0.06); },
    hold: function () { tone(320, 0.07, 'triangle', 0.10); tone(210, 0.09, 'triangle', 0.08, null, 0.05); },
    drop: function () { tone(160, 0.12, 'sine', 0.18, 55); tone(90, 0.08, 'triangle', 0.12, 50, 0.02); },
    clear: function (n) { const base = 440 + n * 60; tone(base, 0.09, 'triangle', 0.12); tone(base * 1.25, 0.09, 'triangle', 0.12, null, 0.07); tone(base * 1.5, 0.14, 'triangle', 0.13, null, 0.14); },
    levelup: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.12, 'triangle', 0.13, null, i * 0.09); }); },
    gameover: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.22, 'sawtooth', 0.07, null, i * 0.16); }); },
  };

  // ---- core state ops ----
  function emptyBoard() { return Array.from({ length: ROWS }, function () { return Array(COLS).fill(null); }); }
  function matrixOf(a) { return SHAPES[a.type][a.rot]; }
  function collides(matrix, px, py) { return collidesOn(board, matrix, px, py); }
  function refill() { while (bagQueue.length < 7) bagQueue = bagQueue.concat(createBag()); }
  function takeNext() { refill(); return bagQueue.shift(); }
  function spawn(type) {
    const m = SHAPES[type][0];
    active = { type, rot: 0, x: Math.floor((COLS - m[0].length) / 2), y: type === 'I' ? -1 : 0 };
    groundedSince = null; lockResets = 0; fallAcc = 0;
    if (collides(matrixOf(active), active.x, active.y)) gameOver();
  }
  function isGrounded() { return active && collides(matrixOf(active), active.x, active.y + 1); }
  function afterSuccessfulMove() {
    if (isGrounded()) {
      if (groundedSince === null) groundedSince = performance.now();
      else if (lockResets < 5) { groundedSince = performance.now(); lockResets++; }
    }
  }
  function tryMove(dx, dy) {
    if (mode !== 'playing' || !active) return false;
    if (!collides(matrixOf(active), active.x + dx, active.y + dy)) {
      active.x += dx; active.y += dy;
      if (dx !== 0) sfx.move();
      afterSuccessfulMove();
      return true;
    }
    return false;
  }
  function tryRotate(dir) {
    if (mode !== 'playing' || !active) return false;
    const nr = (active.rot + (dir > 0 ? 1 : 3)) % 4;
    const m = SHAPES[active.type][nr];
    const kicks = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]];
    for (const k of kicks) {
      if (!collides(m, active.x + k[0], active.y + k[1])) {
        active.rot = nr; active.x += k[0]; active.y += k[1];
        sfx.rotate();
        afterSuccessfulMove();
        return true;
      }
    }
    return false;
  }
  function ghostY() {
    if (!active) return 0;
    let y = active.y;
    while (!collides(matrixOf(active), active.x, y + 1)) y++;
    return y;
  }
  function hardDrop() {
    if (mode !== 'playing' || !active) return;
    active.y = ghostY();
    sfx.drop();
    lockPiece();
  }
  function lockPiece() {
    const m = matrixOf(active);
    for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) {
      if (!m[y][x]) continue;
      const by = active.y + y, bx = active.x + x;
      if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) board[by][bx] = active.type;
    }
    lockedCount++;
    let cleared = 0;
    board = board.filter(function (row) {
      if (row.every(Boolean)) { cleared++; return false; }
      return true;
    });
    while (board.length < ROWS) board.unshift(Array(COLS).fill(null));
    if (cleared > 0) {
      combo++;
      const sc = scoreFor(cleared, level, combo, b2b);
      score += sc.total;
      if (sc.isTetris) b2b = true;
      lines += cleared;
      const newLevel = Math.floor(lines / 10) + 1;
      sfx.clear(cleared);
      if (newLevel > level) { level = newLevel; sfx.levelup(); setCombo('Level ' + level + ' — faster!'); }
      else setCombo(combo > 0 ? 'Combo x' + combo + ' 🔥' : (sc.isTetris ? (b2b && sc.points > 1200 * level ? 'BACK-TO-BACK TETRIS!' : 'TETRIS!') : ''));
    } else {
      combo = -1; setCombo('');
    }
    canHold = true;
    updateStats();
    spawn(takeNext());
    drawMinis();
  }
  function holdPiece() {
    if (mode !== 'playing' || !active || !canHold) return;
    sfx.hold();
    const cur = active.type;
    const incoming = holdType;
    holdType = cur;
    canHold = false;
    if (incoming) spawn(incoming); else spawn(takeNext());
    drawMinis();
  }
  function setCombo(t) { el('comboLine').textContent = t; }

  // ---- modes / overlay ----
  function showOverlay(title, sub, btn) {
    el('overlayTitle').textContent = title;
    el('overlaySub').innerHTML = sub;
    el('overlayBtn').textContent = btn;
    el('boardOverlay').hidden = false;
  }
  function hideOverlay() { el('boardOverlay').hidden = true; }
  function startGame() {
    ensureAudio();
    board = emptyBoard();
    bagQueue = [];
    holdType = null; canHold = true;
    score = 0; lines = 0; level = 1; combo = -1; b2b = false; lockedCount = 0;
    fallAcc = 0; groundedSince = null; lockResets = 0; softDrop = false;
    setCombo('');
    mode = 'playing';
    spawn(takeNext());
    hideOverlay();
    el('pauseBtn').textContent = '❚❚';
    updateStats(); drawMinis();
  }
  function pauseGame() {
    if (mode !== 'playing') return;
    mode = 'paused';
    showOverlay('Paused', 'Score ' + score + ' · Level ' + level, '▶ Resume');
    el('pauseBtn').textContent = '▶';
  }
  function resumeGame() {
    if (mode !== 'paused') return;
    mode = 'playing';
    hideOverlay();
    el('pauseBtn').textContent = '❚❚';
    lastTs = performance.now();
  }
  function gameOver() {
    mode = 'over';
    sfx.gameover();
    const isHigh = !high || score > high.score;
    if (isHigh && score > 0) {
      high = { score, lines, level, at: new Date().toISOString() };
      storage.set('blockdrop.high', high);
    }
    updateStats(true);
    showOverlay('Game over', 'Score ' + score + (isHigh && score > 0 ? ' — NEW HIGH SCORE! 🏆' : '<br>High ' + (high ? high.score : 0)), '↻ Play again');
    el('pauseBtn').textContent = '❚❚';
  }
  el('overlayBtn').addEventListener('click', function () {
    ensureAudio();
    if (mode === 'paused') resumeGame(); else startGame();
  });
  el('pauseBtn').addEventListener('click', function () {
    ensureAudio();
    if (mode === 'playing') pauseGame(); else if (mode === 'paused') resumeGame();
  });

  // ---- drawing ----
  function drawCell(ctx, x, y, size, color, ghost) {
    const px = x * size, py = y * size;
    if (ghost) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = color;
      ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, size * 0.08);
      ctx.strokeRect(px + size * 0.08, py + size * 0.08, size * 0.84, size * 0.84);
      return;
    }
    ctx.fillStyle = color;
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(px, py, size, Math.max(2, size * 0.18));
    ctx.fillRect(px, py, Math.max(2, size * 0.18), size);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px, py + size - Math.max(2, size * 0.16), size, Math.max(2, size * 0.16));
    ctx.fillRect(px + size - Math.max(2, size * 0.16), py, Math.max(2, size * 0.16), size);
  }
  function drawBoard() {
    const th = theme();
    const W = boardCv.width, H = boardCv.height;
    if (!W) return;
    const cell = W / COLS;
    bctx.fillStyle = th.bg;
    bctx.fillRect(0, 0, W, H);
    bctx.strokeStyle = th.grid;
    bctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) { bctx.beginPath(); bctx.moveTo(x * cell, 0); bctx.lineTo(x * cell, H); bctx.stroke(); }
    for (let y = 1; y < ROWS; y++) { bctx.beginPath(); bctx.moveTo(0, y * cell); bctx.lineTo(W, y * cell); bctx.stroke(); }
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = board[y] && board[y][x];
      if (t) drawCell(bctx, x, y, cell, th.colors[t], false);
    }
    if (active && mode !== 'over') {
      const m = matrixOf(active);
      if (settings.ghost && mode === 'playing') {
        const gy = ghostY();
        if (gy !== active.y) for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) if (m[y][x]) drawCell(bctx, active.x + x, gy + y, cell, th.colors[active.type], true);
      }
      for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const by = active.y + y;
        if (by >= 0) drawCell(bctx, active.x + x, by, cell, th.colors[active.type], false);
      }
    }
  }
  function trimmedCells(type) {
    const m = SHAPES[type][0];
    const cells = [];
    let minX = 99, maxX = -1, minY = 99, maxY = -1;
    for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) if (m[y][x]) {
      cells.push([x, y]);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return { cells, w: maxX - minX + 1, h: maxY - minY + 1, minX, minY };
  }
  function drawMini(ctx, canvas, type, dim) {
    const th = theme();
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);
    if (!type) return;
    const t = trimmedCells(type);
    const cell = Math.min(W / t.w, H / t.h) * 0.82;
    const ox = (W - t.w * cell) / 2 - t.minX * cell;
    const oy = (H - t.h * cell) / 2 - t.minY * cell;
    ctx.save();
    if (dim) ctx.globalAlpha = 0.35;
    for (const c of t.cells) drawCellAt(ctx, ox + c[0] * cell, oy + c[1] * cell, cell, th.colors[type]);
    ctx.restore();
  }
  function drawCellAt(ctx, px, py, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(px, py, size, Math.max(2, size * 0.18));
  }
  function drawMinis() {
    drawMini(hctx, holdCv, holdType, !canHold);
    // next: draw up to 3 queued pieces stacked (each cell block in thirds)
    const th = theme();
    const W = nextCv.width, H = nextCv.height;
    if (!W) return;
    nctx.clearRect(0, 0, W, H);
    nctx.fillStyle = th.bg;
    nctx.fillRect(0, 0, W, H);
    refill();
    const shown = bagQueue.slice(0, 3);
    shown.forEach(function (type, idx) {
      const segH = H / 3;
      const t = trimmedCells(type);
      const cell = Math.min(W / t.w, segH / t.h) * 0.8;
      const ox = (W - t.w * cell) / 2 - t.minX * cell;
      const oy = idx * segH + (segH - t.h * cell) / 2 - t.minY * cell;
      for (const c of t.cells) drawCellAt(nctx, ox + c[0] * cell, oy + c[1] * cell, cell, th.colors[type]);
    });
  }
  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const bw = boardCv.clientWidth;
    if (bw > 0) { boardCv.width = Math.round(bw * dpr); boardCv.height = Math.round(bw * 2 * dpr); }
    for (const cv of [holdCv, nextCv]) {
      const w = cv.clientWidth;
      if (w > 0) { cv.width = Math.round(w * dpr); cv.height = Math.round(cv.clientHeight * dpr) || cv.width; }
    }
    drawMinis();
  }
  window.addEventListener('resize', resize);

  function updateStats(forceHigh) {
    el('scoreVal').textContent = score;
    el('highVal').textContent = high ? high.score : 0;
    el('levelVal').textContent = level;
    el('linesVal').textContent = lines;
    el('highDetail').textContent = high
      ? 'Score ' + high.score + ' · level ' + high.level + ' · ' + high.lines + ' lines · ' + new Date(high.at).toLocaleString()
      : 'No scores yet — play a game.';
  }

  // ---- main loop ----
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    const dt = Math.min(100, ts - lastTs);
    lastTs = ts;
    if (mode === 'playing' && active) {
      fallAcc += dt;
      const interval = softDrop ? 35 : gravityMs(level, settings);
      let guard = 0;
      while (fallAcc >= interval && guard++ < ROWS + 2) {
        fallAcc -= interval;
        if (!tryMove(0, 1)) break;
      }
      if (isGrounded()) {
        if (groundedSince === null) groundedSince = ts;
        else if (ts - groundedSince >= 500) lockPiece();
      } else {
        groundedSince = null; lockResets = 0;
      }
    }
    drawBoard();
  }

  // ---- controls: buttons (hold-to-repeat) ----
  function bindRepeat(btn, fn) {
    let t1 = null, t2 = null;
    const stop = function () { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; };
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      ensureAudio();
      fn();
      t1 = setTimeout(function () { t2 = setInterval(fn, 55); }, 170);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
  }
  bindRepeat(el('btnLeft'), function () { tryMove(-1, 0); });
  bindRepeat(el('btnRight'), function () { tryMove(1, 0); });
  el('btnDown').addEventListener('pointerdown', function (e) { e.preventDefault(); ensureAudio(); softDrop = true; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el('btnDown').addEventListener(ev, function () { softDrop = false; });
  el('btnRotL').addEventListener('click', function () { ensureAudio(); tryRotate(-1); });
  el('btnRotR').addEventListener('click', function () { ensureAudio(); tryRotate(1); });
  el('btnDrop').addEventListener('click', function () { ensureAudio(); hardDrop(); });
  el('btnHold').addEventListener('click', function () { ensureAudio(); holdPiece(); drawMinis(); });

  // ---- controls: board gestures (drag move, flick drop, tap rotate, swipe-up hold) ----
  let gesture = null;
  boardCv.addEventListener('pointerdown', function (e) {
    ensureAudio();
    gesture = { id: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, t: Date.now(), dropped: false };
    boardCv.setPointerCapture(e.pointerId);
  });
  boardCv.addEventListener('pointermove', function (e) {
    if (!gesture || e.pointerId !== gesture.id || mode !== 'playing') return;
    const cellPx = boardCv.clientWidth / COLS;
    let dx = e.clientX - gesture.lastX;
    while (dx > cellPx * 0.7) { if (tryMove(1, 0)) gesture.lastX += cellPx * 0.7; else { gesture.lastX = e.clientX; break; } dx = e.clientX - gesture.lastX; }
    while (dx < -cellPx * 0.7) { if (tryMove(-1, 0)) gesture.lastX -= cellPx * 0.7; else { gesture.lastX = e.clientX; break; } dx = e.clientX - gesture.lastX; }
    const dy = e.clientY - gesture.startY;
    if (dy > 55 && !gesture.dropped) { gesture.dropped = true; hardDrop(); }
    else softDrop = dy > 20;
  });
  function endGesture(e) {
    if (!gesture || e.pointerId !== gesture.id) return;
    const dt = Date.now() - gesture.t;
    const dx = e.clientX - gesture.startX, dy = e.clientY - gesture.startY;
    const dist = Math.hypot(dx, dy);
    if (mode === 'playing') {
      if (dy < -55 && settings.swipeUpHold) holdPiece();
      else if (dt < 260 && dist < 14) tryRotate(1);
    }
    gesture = null;
    softDrop = false;
    drawMinis();
  }
  boardCv.addEventListener('pointerup', endGesture);
  boardCv.addEventListener('pointercancel', function () { gesture = null; softDrop = false; });

  // ---- keyboard ----
  window.addEventListener('keydown', function (e) {
    const k = e.key;
    if (mode === 'ready' || mode === 'over') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); startGame(); }
      return;
    }
    if (k === 'p' || k === 'P' || k === 'Escape') {
      if (mode === 'playing') pauseGame(); else if (mode === 'paused') resumeGame();
      return;
    }
    if (mode !== 'playing') return;
    ensureAudio();
    if (k === 'ArrowLeft') { e.preventDefault(); tryMove(-1, 0); }
    else if (k === 'ArrowRight') { e.preventDefault(); tryMove(1, 0); }
    else if (k === 'ArrowDown') { e.preventDefault(); softDrop = true; }
    else if (k === 'ArrowUp' || k === 'x' || k === 'X') { e.preventDefault(); tryRotate(1); }
    else if (k === 'z' || k === 'Z') tryRotate(-1);
    else if (k === ' ') { e.preventDefault(); hardDrop(); }
    else if (k === 'c' || k === 'C') { holdPiece(); drawMinis(); }
  });
  window.addEventListener('keyup', function (e) { if (e.key === 'ArrowDown') softDrop = false; });
  document.addEventListener('visibilitychange', function () { if (document.hidden && mode === 'playing') pauseGame(); });

  // ---- settings ----
  function renderSettings() {
    el('setGhost').checked = !!settings.ghost;
    el('setSound').checked = !!settings.sound;
    el('setSwipeHold').checked = !!settings.swipeUpHold;
    el('setTheme').value = settings.theme || 'wood';
    el('setBaseMs').value = String(settings.baseMs || 800);
    el('setAccelMs').value = String(settings.accelMs || 50);
  }
  function onSettingsChange() {
    settings.ghost = el('setGhost').checked;
    settings.sound = el('setSound').checked;
    settings.swipeUpHold = el('setSwipeHold').checked;
    settings.theme = el('setTheme').value || 'wood';
    settings.baseMs = Number(el('setBaseMs').value) || 800;
    settings.accelMs = Number(el('setAccelMs').value) || 50;
    saveSettings();
    el('settingsMsg').textContent = 'Settings saved.';
    drawMinis();
  }
  for (const id of ['setGhost', 'setSound', 'setSwipeHold', 'setTheme', 'setBaseMs', 'setAccelMs']) {
    el(id).addEventListener('change', onSettingsChange);
  }
  el('resetHighBtn').addEventListener('click', async function () {
    const ok = AG && AG.ui && AG.ui.confirm
      ? await AG.ui.confirm({ title: 'Reset high score?', message: 'Your best score will be forgotten.', ok: 'Reset', destructive: true })
      : confirm('Reset high score?');
    if (!ok) return;
    high = null;
    storage.remove('blockdrop.high');
    updateStats(true);
    toast('High score reset');
  });

  // ---- tabs ----
  let currentTab = 'play';
  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (tab === 'play') { resize(); }
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      if (currentTab !== 'play') { showTab('play'); return true; }
      return false;
    });
  }

  // debug/test handle (used by miniapp_eval verification)
  globalThis.__blockdrop = {
    state: function () { return { mode, score, lines, level, lockedCount, activeType: active ? active.type : null, holdType, queue: bagQueue.slice(0, 3) }; },
    start: function () { startGame(); },
  };

  board = emptyBoard();
  renderSettings();
  updateStats(true);
  resize();
  // canvases may have 0 size before layout settles; retry once after paint
  requestAnimationFrame(function () { resize(); drawMinis(); });
  requestAnimationFrame(loop);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
