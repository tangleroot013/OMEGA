// Morning Chess — offline chess puzzles from a seeded generator.
// No network, no accounts: a 2000-puzzle pool is dealt deterministically
// (today's puzzle derives from the date; Random deals any pool index).
// Puzzle positions come from weighted-random games searched for a forcing
// tactic (winning capture/check line verified by shallow minimax).

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
  keys: function () { return Object.keys(memStore); },
};

export const COLS = 8;
export const POOL_SIZE = 2000;
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const GLYPHS = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function poolIndexForDate(dateStr) {
  let h = 2166136261;
  for (const ch of String(dateStr)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0) % POOL_SIZE;
}
export function seedForIndex(index) {
  return (Math.imul(index + 1, 7919) + 1013904223) >>> 0;
}

// --------------------------------------------------------------------- FEN
export function squareToXY(sq) {
  const s = String(sq || '');
  if (!/^[a-h][1-8]$/.test(s)) return null;
  return { x: s.charCodeAt(0) - 97, y: 8 - Number(s[1]) };
}
export function xyToSquare(x, y) { return String.fromCharCode(97 + x) + (8 - y); }
export function parseFen(fen) {
  const parts = String(fen || '').trim().split(/\s+/);
  const rows = (parts[0] || '').split('/');
  if (rows.length !== 8) throw new Error('Invalid FEN: expected 8 ranks');
  const board = rows.map(function (row) {
    const out = [];
    for (const ch of row) {
      if (/[1-8]/.test(ch)) { for (let i = 0; i < Number(ch); i++) out.push(null); }
      else if (/[pnbrqkPNBRQK]/.test(ch)) out.push(ch);
      else throw new Error('Invalid FEN piece: ' + ch);
    }
    if (out.length !== 8) throw new Error('Invalid FEN rank width: ' + row);
    return out;
  });
  return {
    board,
    turn: parts[1] === 'b' ? 'b' : 'w',
    castling: !parts[2] || parts[2] === '-' ? '' : parts[2],
    ep: parts[3] && parts[3] !== '-' ? squareToXY(parts[3]) : null,
  };
}
export function toFen(state) {
  const rows = state.board.map(function (row) {
    let s = '', empty = 0;
    for (const p of row) {
      if (!p) empty++;
      else { if (empty) { s += empty; empty = 0; } s += p; }
    }
    if (empty) s += empty;
    return s;
  });
  return rows.join('/') + ' ' + state.turn + ' ' + (state.castling || '-') + ' ' +
    (state.ep ? xyToSquare(state.ep.x, state.ep.y) : '-') + ' 0 1';
}
export function cloneState(st) {
  return {
    board: st.board.map(function (r) { return r.slice(); }),
    turn: st.turn,
    castling: st.castling,
    ep: st.ep ? { x: st.ep.x, y: st.ep.y } : null,
  };
}
export function kingPos(board, white) {
  const k = white ? 'K' : 'k';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (board[y][x] === k) return { x, y };
  return null;
}
export function isSquareAttacked(board, x, y, byWhite) {
  const pawnY = byWhite ? y + 1 : y - 1;
  const pawn = byWhite ? 'P' : 'p';
  for (const dx of [-1, 1]) {
    const px = x + dx;
    if (px >= 0 && px < 8 && pawnY >= 0 && pawnY < 8 && board[pawnY][px] === pawn) return true;
  }
  const knight = byWhite ? 'N' : 'n';
  for (const [dx, dy] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && board[ny][nx] === knight) return true;
  }
  const king = byWhite ? 'K' : 'k';
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && board[ny][nx] === king) return true;
  }
  const rookLike = byWhite ? 'RQ' : 'rq';
  const bishopLike = byWhite ? 'BQ' : 'bq';
  const dirs = [
    [1, 0, rookLike], [-1, 0, rookLike], [0, 1, rookLike], [0, -1, rookLike],
    [1, 1, bishopLike], [1, -1, bishopLike], [-1, 1, bishopLike], [-1, -1, bishopLike],
  ];
  for (const [dx, dy, glyphs] of dirs) {
    let nx = x + dx, ny = y + dy;
    while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      const p = board[ny][nx];
      if (p) { if (glyphs.includes(p)) return true; break; }
      nx += dx; ny += dy;
    }
  }
  return false;
}
function pseudoMoves(state, white) {
  const board = state.board;
  const moves = [];
  const inB = function (x, y) { return x >= 0 && x < 8 && y >= 0 && y < 8; };
  const own = function (p) { return p && (white ? p === p.toUpperCase() : p === p.toLowerCase()); };
  const foe = function (p) { return p && (white ? p === p.toLowerCase() : p === p.toUpperCase()); };
  const push = function (fx, fy, tx, ty, extra) {
    moves.push(Object.assign({ from: { x: fx, y: fy }, to: { x: tx, y: ty } }, extra || {}));
  };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const p = board[y][x];
    if (!own(p)) continue;
    const kind = p.toLowerCase();
    if (kind === 'p') {
      const dir = white ? -1 : 1;
      const startRow = white ? 6 : 1;
      const promoRow = white ? 0 : 7;
      const oneY = y + dir;
      if (inB(x, oneY) && !board[oneY][x]) {
        if (oneY === promoRow) for (const pr of ['q', 'r', 'b', 'n']) push(x, y, x, oneY, { promo: pr });
        else push(x, y, x, oneY);
        const twoY = y + 2 * dir;
        if (y === startRow && !board[twoY][x]) push(x, y, x, twoY, { double: true });
      }
      for (const dx of [-1, 1]) {
        const tx = x + dx, ty = y + dir;
        if (!inB(tx, ty)) continue;
        const target = board[ty][tx];
        const isEp = state.ep && state.ep.x === tx && state.ep.y === ty;
        if (foe(target) || isEp) {
          if (ty === promoRow && foe(target)) for (const pr of ['q', 'r', 'b', 'n']) push(x, y, tx, ty, { promo: pr });
          else push(x, y, tx, ty, { epCapture: !!isEp && !target });
        }
      }
    } else if (kind === 'n') {
      for (const [dx, dy] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) {
        const tx = x + dx, ty = y + dy;
        if (inB(tx, ty) && !own(board[ty][tx])) push(x, y, tx, ty);
      }
    } else if (kind === 'k') {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const tx = x + dx, ty = y + dy;
        if (inB(tx, ty) && !own(board[ty][tx])) push(x, y, tx, ty);
      }
      const row = white ? 7 : 0;
      if (x === 4 && y === row) {
        const safe = function (sx) { return !isSquareAttacked(board, sx, row, !white); };
        if (state.castling.includes(white ? 'K' : 'k') && !board[row][5] && !board[row][6] && board[row][7] === (white ? 'R' : 'r') && safe(4) && safe(5) && safe(6)) push(x, y, 6, row, { castle: 'K' });
        if (state.castling.includes(white ? 'Q' : 'q') && !board[row][3] && !board[row][2] && !board[row][1] && board[row][0] === (white ? 'R' : 'r') && safe(4) && safe(3) && safe(2)) push(x, y, 2, row, { castle: 'Q' });
      }
    } else {
      const dirs = [];
      if (kind === 'b' || kind === 'q') dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
      if (kind === 'r' || kind === 'q') dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
      for (const [dx, dy] of dirs) {
        let tx = x + dx, ty = y + dy;
        while (inB(tx, ty)) {
          if (own(board[ty][tx])) break;
          push(x, y, tx, ty);
          if (foe(board[ty][tx])) break;
          tx += dx; ty += dy;
        }
      }
    }
  }
  return moves;
}
export function applyMove(stateIn, move) {
  const st = cloneState(stateIn);
  const board = st.board;
  const piece = board[move.from.y][move.from.x];
  if (!piece) throw new Error('No piece on ' + xyToSquare(move.from.x, move.from.y));
  const white = piece === piece.toUpperCase();
  board[move.from.y][move.from.x] = null;
  if (move.epCapture) board[move.from.y][move.to.x] = null;
  board[move.to.y][move.to.x] = move.promo ? (white ? move.promo.toUpperCase() : move.promo.toLowerCase()) : piece;
  if (move.castle) {
    const row = move.from.y;
    if (move.to.x === 6) { board[row][5] = board[row][7]; board[row][7] = null; }
    else if (move.to.x === 2) { board[row][3] = board[row][0]; board[row][0] = null; }
  }
  let cast = st.castling;
  const dropRight = function (ch) { cast = cast.replace(ch, ''); };
  if (piece === 'K') { dropRight('K'); dropRight('Q'); }
  if (piece === 'k') { dropRight('k'); dropRight('q'); }
  const rookHomes = { '7,7': 'K', '0,7': 'Q', '7,0': 'k', '0,0': 'q' };
  if (rookHomes[move.from.x + ',' + move.from.y]) dropRight(rookHomes[move.from.x + ',' + move.from.y]);
  if (rookHomes[move.to.x + ',' + move.to.y]) dropRight(rookHomes[move.to.x + ',' + move.to.y]);
  st.castling = cast;
  st.ep = move.double ? { x: move.from.x, y: (move.from.y + move.to.y) / 2 } : null;
  st.turn = st.turn === 'w' ? 'b' : 'w';
  return st;
}
export function legalMoves(state) {
  const white = state.turn === 'w';
  return pseudoMoves(state, white).filter(function (m) {
    const next = applyMove(state, m);
    const kp = kingPos(next.board, white);
    return kp && !isSquareAttacked(next.board, kp.x, kp.y, !white);
  });
}
export function moveToUci(m) { return xyToSquare(m.from.x, m.from.y) + xyToSquare(m.to.x, m.to.y) + (m.promo || ''); }
export function parseUci(uci) {
  const s = String(uci || '').trim().toLowerCase();
  const from = squareToXY(s.slice(0, 2));
  const to = squareToXY(s.slice(2, 4));
  if (!from || !to) return null;
  return { from, to, promo: s[4] || null };
}
export function findMoveByUci(state, uci) {
  const want = parseUci(uci);
  if (!want) return null;
  const cand = legalMoves(state).filter(function (m) { return m.from.x === want.from.x && m.from.y === want.from.y && m.to.x === want.to.x && m.to.y === want.to.y; });
  if (!cand.length) return null;
  if (want.promo) return cand.find(function (m) { return m.promo === want.promo; }) || null;
  return cand.find(function (m) { return m.promo === 'q'; }) || cand[0];
}
export function applyUciSequence(stateIn, ucis) {
  let st = stateIn;
  for (let i = 0; i < ucis.length; i++) {
    const m = findMoveByUci(st, ucis[i]);
    if (!m) return { state: st, applied: i, failedUci: ucis[i] };
    st = applyMove(st, m);
  }
  return { state: st, applied: ucis.length, failedUci: null };
}
export function inCheck(state, white) {
  const kp = kingPos(state.board, white);
  return kp ? isSquareAttacked(state.board, kp.x, kp.y, !white) : false;
}

// ------------------------------------------------------------- puzzle search
export function evaluateWhite(state) {
  let score = 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const p = state.board[y][x];
    if (!p) continue;
    const v = VALUES[p.toLowerCase()] || 0;
    score += p === p.toUpperCase() ? v : -v;
  }
  return score;
}
function captureValue(state, m) {
  if (m.epCapture) return VALUES.p;
  const t = state.board[m.to.y][m.to.x];
  return t ? VALUES[t.toLowerCase()] : 0;
}
function orderedMoves(state, moves, limit) {
  const scored = moves.map(function (m) {
    let s = captureValue(state, m) * 10;
    if (m.promo) s += 800;
    if (m.castle) s += 100;
    try {
      const next = applyMove(state, m);
      if (inCheck(next, next.turn === 'w')) s += 60;
    } catch (e) { /* ignore */ }
    return { m, s };
  });
  scored.sort(function (a, b) { return b.s - a.s; });
  return scored.slice(0, limit).map(function (x) { return x.m; });
}
function searchBest(state, depth, alpha, beta) {
  const moves = legalMoves(state);
  const whiteTurn = state.turn === 'w';
  if (!moves.length) {
    const mated = inCheck(state, whiteTurn);
    return { score: mated ? (whiteTurn ? -100000 : 100000) : 0, line: [], mate: mated };
  }
  if (depth === 0) return { score: evaluateWhite(state), line: [], mate: false };
  const ordered = orderedMoves(state, moves, 12);
  let best = null;
  if (whiteTurn) {
    let bestScore = -Infinity;
    for (const m of ordered) {
      const sub = searchBest(applyMove(state, m), depth - 1, alpha, beta);
      if (sub.score > bestScore) { bestScore = sub.score; best = { score: sub.score, line: [m, ...sub.line], mate: sub.mate }; }
      alpha = Math.max(alpha, bestScore);
      if (beta <= alpha) break;
    }
  } else {
    let bestScore = Infinity;
    for (const m of ordered) {
      const sub = searchBest(applyMove(state, m), depth - 1, alpha, beta);
      if (sub.score < bestScore) { bestScore = sub.score; best = { score: sub.score, line: [m, ...sub.line], mate: sub.mate }; }
      beta = Math.min(beta, bestScore);
      if (beta <= alpha) break;
    }
  }
  return best;
}
export function findTactic(pos) {
  const base = evaluateWhite(pos);
  const white = pos.turn === 'w';
  const candidates = orderedMoves(pos, legalMoves(pos), 8);
  for (const first of candidates) {
    const s1 = applyMove(pos, first);
    const reply = searchBest(s1, 2, -Infinity, Infinity);
    const fullLine = [first, ...reply.line];
    const gain = white ? reply.score - base : base - reply.score;
    const endsMate = reply.mate || legalMoves(s1).length === 0;
    if (gain >= 180 || endsMate) {
      return { line: fullLine, gain, mate: endsMate, firstCapture: captureValue(pos, first), firstValue: VALUES[(pos.board[first.from.y][first.from.x] || 'p').toLowerCase()] || 0 };
    }
  }
  return null;
}
function weightedRandomMove(state, rng) {
  const moves = legalMoves(state);
  if (!moves.length) return null;
  const weights = moves.map(function (m) {
    let w = 2;
    w += captureValue(state, m) / 50;
    if (m.promo) w += 6;
    if (m.castle) w += 3;
    const piece = state.board[m.from.y][m.from.x];
    if (piece && piece.toLowerCase() === 'p') w += 1;
    return w;
  });
  const total = weights.reduce(function (a, b) { return a + b; }, 0);
  let pick = rng() * total;
  for (let i = 0; i < moves.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return moves[i];
  }
  return moves[moves.length - 1];
}
export function generatePuzzle(poolIndex) {
  const idx = ((Math.floor(Number(poolIndex) || 0) % POOL_SIZE) + POOL_SIZE) % POOL_SIZE;
  const rng = mulberry32(seedForIndex(idx));
  let fallbackState = null;
  let fallbackLine = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    let st = parseFen(START_FEN);
    const plies = 6 + Math.floor(rng() * 26);
    let ok = true;
    for (let i = 0; i < plies; i++) {
      const m = weightedRandomMove(st, rng);
      if (!m) { ok = false; break; }
      st = applyMove(st, m);
    }
    if (!ok || !legalMoves(st).length) continue;
    fallbackState = st;
    const tac = findTactic(st);
    if (tac) {
      const solution = tac.line.map(moveToUci);
      const themes = ['tactic'];
      if (tac.mate) themes.push('mate');
      if (tac.firstCapture > 0) themes.push('capture');
      if (tac.firstValue > tac.firstCapture && tac.gain >= 180) themes.push('sacrifice');
      return {
        index: idx, id: 'M2000-' + idx, fen: toFen(st), solution,
        rating: Math.min(2400, 1100 + Math.max(0, Math.round(tac.gain))),
        themes, generatedBy: 'search', gain: tac.gain,
      };
    }
    // remember a fallback line from this position (random legal continuation)
    if (!fallbackLine || solutionLen(fallbackLine) < 1) {
      let fs = st;
      const line = [];
      for (let i = 0; i < 3; i++) {
        const m = weightedRandomMove(fs, rng);
        if (!m) break;
        line.push(moveToUci(m));
        fs = applyMove(fs, m);
      }
      if (line.length) fallbackLine = { state: st, line };
    }
  }
  function solutionLen(x) { return x && x.line ? x.line.length : 0; }
  if (fallbackLine) {
    return {
      index: idx, id: 'M2000-' + idx, fen: toFen(fallbackLine.state), solution: fallbackLine.line,
      rating: 900, themes: ['random-line'], generatedBy: 'fallback', gain: 0,
    };
  }
  if (fallbackState) {
    const m = legalMoves(fallbackState)[0];
    return { index: idx, id: 'M2000-' + idx, fen: toFen(fallbackState), solution: m ? [moveToUci(m)] : [], rating: 900, themes: ['random-line'], generatedBy: 'fallback', gain: 0 };
  }
  throw new Error('Could not generate puzzle for index ' + idx);
}
export function randomSquare(rng) {
  const r = typeof rng === 'function' ? rng : Math.random;
  const x = Math.floor(r() * 8) % 8;
  const rank = Math.floor(r() * 8) % 8 + 1;
  return String.fromCharCode(97 + x) + rank;
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function todayStrLocal() {
  const d = new Date();
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

function init() {
  let currentTab = 'puzzle';
  let puzzle = null;
  let startState = null;
  let pos = null;
  let solIndex = 0;
  let orientation = 'w';
  let selected = null;
  let legalTargets = [];
  let lastMove = null;
  let wrongSquare = null;
  let hintSquare = null;
  let mistakes = 0;
  let solved = false;
  let playingSolution = false;
  let pendingPromo = null;
  let trainer = { active: false, endsAt: 0, timer: null, score: 0, streak: 0, correct: 0, attempts: 0, target: null, flipped: false };
  let trainerBest = storage.get('morningchess.trainerBest', null);

  function puzzleMsg(text, ok) {
    const m = el('puzzleMsg');
    m.textContent = text;
    m.classList.toggle('ok', !!ok);
  }
  function feedback(text, cls) {
    const f = el('puzzleFeedback');
    f.textContent = text;
    f.className = 'ag-body-s feedback-line' + (cls ? ' ' + cls : '');
  }

  function renderBoardInto(container, state, opts) {
    opts = opts || {};
    container.innerHTML = '';
    const flipped = opts.orientation === 'b';
    for (let dr = 0; dr < 8; dr++) {
      for (let dc = 0; dc < 8; dc++) {
        const x = flipped ? 7 - dc : dc;
        const y = flipped ? 7 - dr : dr;
        const sq = xyToSquare(x, y);
        const cell = elem('div', 'sq ' + (((x + y) % 2 === 0) ? 'light' : 'dark'));
        cell.dataset.square = sq;
        const piece = state && state.board ? state.board[y][x] : null;
        if (piece) {
          const glyph = GLYPHS[piece.toLowerCase()] || '';
          cell.appendChild(elem('span', piece === piece.toUpperCase() ? 'pc-w' : 'pc-b', glyph));
        }
        if (dc === 0) cell.appendChild(elem('span', 'coord-r', String(8 - y)));
        if (dr === 7) cell.appendChild(elem('span', 'coord-f', String.fromCharCode(97 + x)));
        if (opts.selected && opts.selected.x === x && opts.selected.y === y) cell.classList.add('selected');
        if (opts.targets && opts.targets.some(function (t) { return t.x === x && t.y === y; })) {
          cell.classList.add(piece ? 'legal-capture' : 'legal');
        }
        if (opts.lastMove) {
          if (opts.lastMove.from.x === x && opts.lastMove.from.y === y) cell.classList.add('last-from');
          if (opts.lastMove.to.x === x && opts.lastMove.to.y === y) cell.classList.add('last-to');
        }
        if (opts.wrong && opts.wrong.x === x && opts.wrong.y === y) cell.classList.add('wrong');
        if (opts.hint && opts.hint.x === x && opts.hint.y === y) cell.classList.add('hintsq');
        container.appendChild(cell);
      }
    }
  }

  function renderPuzzleMeta() {
    if (!puzzle) { el('puzzleMeta').textContent = 'No puzzle loaded.'; return; }
    const themes = (puzzle.themes || []).join(', ') || '—';
    el('puzzleMeta').textContent = 'Puzzle #' + (puzzle.index + 1) + ' of ' + POOL_SIZE + ' · ' + puzzle.id +
      ' · ~' + puzzle.rating + ' · themes: ' + themes + ' · ' + puzzle.generatedBy;
    const wrap = el('solutionChips');
    wrap.innerHTML = '';
    puzzle.solution.forEach(function (uci, i) {
      wrap.appendChild(elem('span', 'sol-chip' + (i < solIndex ? ' done' : i === solIndex ? ' current' : ''), uci));
    });
  }
  function renderPuzzle() {
    renderBoardInto(el('puzzleBoard'), pos, { orientation, selected, targets: legalTargets, lastMove, wrong: wrongSquare, hint: hintSquare });
    renderPuzzleMeta();
  }
  function markSolved() {
    solved = true;
    feedback('Solved! 🎉' + (mistakes ? ' (' + mistakes + ' mistake' + (mistakes === 1 ? '' : 's') + ')' : ' — clean solve!'), 'good');
    el('solvedLine').textContent = puzzle ? 'Puzzle ' + puzzle.id + ' solved · ' + new Date().toLocaleString() : '';
    try { storage.set('morningchess.solved.' + (puzzle ? puzzle.id : 'daily'), { at: Date.now(), mistakes }); } catch (e) { /* best effort */ }
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('success');
  }
  function afterUserMove() {
    selected = null; legalTargets = []; pendingPromo = null;
    el('promoRow').hidden = true;
    wrongSquare = null;
    renderPuzzle();
    if (solIndex >= puzzle.solution.length) { markSolved(); return; }
    setTimeout(function () {
      if (solIndex >= puzzle.solution.length) return;
      const oppUci = puzzle.solution[solIndex];
      const om = findMoveByUci(pos, oppUci);
      if (!om) { feedback('Opponent reply unavailable from here — reset and try the line.', 'bad'); return; }
      pos = applyMove(pos, om);
      lastMove = om;
      solIndex++;
      renderPuzzle();
      if (solIndex >= puzzle.solution.length) markSolved();
      else feedback('Opponent replied — your move.', '');
    }, 450);
  }
  function submitMove(move) {
    if (!puzzle || solved) return;
    const expected = puzzle.solution[solIndex];
    if (!expected) return;
    if (moveToUci(move) !== String(expected).toLowerCase()) {
      mistakes++;
      wrongSquare = { x: move.to.x, y: move.to.y };
      feedback('✗ Not the solution — try again.', 'bad');
      renderPuzzle();
      setTimeout(function () { wrongSquare = null; renderPuzzle(); }, 700);
      return;
    }
    pos = applyMove(pos, move);
    lastMove = move;
    solIndex++;
    feedback('✓ Correct!', 'good');
    afterUserMove();
  }
  function onPuzzleSquare(sq) {
    if (!puzzle || !pos || solved || playingSolution) return;
    const target = squareToXY(sq);
    if (!target) return;
    if (pendingPromo) return;
    if (selected) {
      const candidates = legalTargets.filter(function (m) { return m.to.x === target.x && m.to.y === target.y; });
      if (candidates.length > 1) {
        pendingPromo = { from: selected, to: target, candidates };
        el('promoRow').hidden = false;
        return;
      }
      if (candidates.length === 1) { submitMove(candidates[0]); return; }
    }
    const piece = pos.board[target.y][target.x];
    const myTurnWhite = pos.turn === 'w';
    if (piece && (myTurnWhite ? piece === piece.toUpperCase() : piece === piece.toLowerCase())) {
      selected = target;
      legalTargets = legalMoves(pos).filter(function (m) { return m.from.x === target.x && m.from.y === target.y; });
    } else {
      selected = null;
      legalTargets = [];
    }
    renderPuzzle();
  }
  el('puzzleBoard').addEventListener('click', function (ev) {
    const cell = ev.target.closest('.sq');
    if (cell) onPuzzleSquare(cell.dataset.square);
  });
  document.querySelectorAll('.promo-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!pendingPromo) return;
      const m = pendingPromo.candidates.find(function (c) { return c.promo === b.dataset.promo; });
      pendingPromo = null;
      el('promoRow').hidden = true;
      if (m) submitMove(m);
    });
  });
  el('hintBtn').addEventListener('click', function () {
    if (!puzzle || solved || solIndex >= puzzle.solution.length) return;
    const exp = parseUci(puzzle.solution[solIndex]);
    if (!exp) return;
    hintSquare = exp.from;
    feedback('Hint: look at the piece on ' + xyToSquare(exp.from.x, exp.from.y) + '.', '');
    renderPuzzle();
    setTimeout(function () { hintSquare = null; renderPuzzle(); }, 1300);
  });
  el('resetPuzzleBtn').addEventListener('click', function () {
    if (!startState) return;
    pos = cloneState(startState);
    solIndex = 0;
    selected = null; legalTargets = []; lastMove = null; wrongSquare = null; hintSquare = null;
    mistakes = 0; solved = false; pendingPromo = null;
    el('promoRow').hidden = true;
    feedback('Position reset — find the best move.', '');
    el('solvedLine').textContent = '';
    renderPuzzle();
  });
  el('playSolutionBtn').addEventListener('click', async function () {
    if (!puzzle || playingSolution) return;
    playingSolution = true;
    feedback('Playing the solution…', '');
    while (solIndex < puzzle.solution.length && playingSolution) {
      const uci = puzzle.solution[solIndex];
      const m = findMoveByUci(pos, uci);
      if (!m) { feedback('Could not play ' + uci + ' from here.', 'bad'); break; }
      pos = applyMove(pos, m);
      lastMove = m;
      solIndex++;
      selected = null; legalTargets = [];
      renderPuzzle();
      await new Promise(function (r) { setTimeout(r, 650); });
    }
    playingSolution = false;
    if (solIndex >= puzzle.solution.length) markSolved();
  });
  el('flipBtn').addEventListener('click', function () {
    orientation = orientation === 'w' ? 'b' : 'w';
    renderPuzzle();
  });

  function loadPuzzleByIndex(index) {
    const puz = generatePuzzle(index);
    puzzle = puz;
    startState = parseFen(puz.fen);
    pos = cloneState(startState);
    solIndex = 0;
    orientation = pos.turn;
    selected = null; legalTargets = []; lastMove = null; wrongSquare = null; hintSquare = null;
    mistakes = 0; solved = false; pendingPromo = null; playingSolution = false;
    el('promoRow').hidden = true;
    el('solvedLine').textContent = '';
    feedback('Find the best move — you play ' + (pos.turn === 'w' ? 'White' : 'Black') + '.', '');
    renderPuzzle();
    puzzleMsg('Loaded ' + puz.id + ' (#' + (puz.index + 1) + ' of ' + POOL_SIZE + ').', true);
    return puz;
  }
  el('todayBtn').addEventListener('click', function () {
    loadPuzzleByIndex(poolIndexForDate(todayStrLocal()));
  });
  el('randomBtn').addEventListener('click', function () {
    loadPuzzleByIndex(Math.floor(Math.random() * POOL_SIZE));
  });

  // ---- coordinate trainer ----
  function renderTrainerBoard(flash) {
    const state = { board: Array.from({ length: 8 }, function () { return Array(8).fill(null); }), turn: 'w', castling: '', ep: null };
    renderBoardInto(el('trainerBoard'), state, {
      orientation: trainer.flipped ? 'b' : 'w',
      wrong: flash && flash.wrong ? squareToXY(flash.wrong) : null,
      hint: flash && flash.right ? squareToXY(flash.right) : null,
    });
  }
  function newTarget() {
    trainer.target = randomSquare();
    el('trPrompt').textContent = trainer.target;
  }
  function updateTrainerStats() {
    el('trScore').textContent = trainer.score;
    el('trStreak').textContent = trainer.streak;
    el('trBest').textContent = trainerBest ? trainerBest.score : '—';
  }
  function endTrainer() {
    trainer.active = false;
    if (trainer.timer) { clearInterval(trainer.timer); trainer.timer = null; }
    el('trTime').textContent = '0s';
    const acc = trainer.attempts ? Math.round((trainer.correct / trainer.attempts) * 100) : 0;
    const isBest = !trainerBest || trainer.score > trainerBest.score;
    if (isBest && trainer.attempts > 0) {
      trainerBest = { score: trainer.score, streak: trainer.streak, correct: trainer.correct, attempts: trainer.attempts, accuracy: acc, at: Date.now() };
      storage.set('morningchess.trainerBest', trainerBest);
    }
    el('trMsg').textContent = 'Round over: ' + trainer.score + ' pts · ' + trainer.correct + '/' + trainer.attempts + ' correct (' + acc + '%)' + (isBest && trainer.attempts ? ' — new best! 🏆' : '');
    updateTrainerStats();
  }
  el('trStartBtn').addEventListener('click', function () {
    if (trainer.timer) clearInterval(trainer.timer);
    trainer = { ...trainer, active: true, score: 0, streak: 0, correct: 0, attempts: 0, endsAt: Date.now() + 30000 };
    newTarget();
    updateTrainerStats();
    el('trMsg').textContent = 'Go! Tap the square.';
    renderTrainerBoard(null);
    trainer.timer = setInterval(function () {
      const left = trainer.endsAt - Date.now();
      el('trTime').textContent = Math.max(0, Math.ceil(left / 1000)) + 's';
      if (left <= 0) endTrainer();
    }, 200);
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('success');
  });
  el('trFlipBtn').addEventListener('click', function () {
    trainer.flipped = !trainer.flipped;
    renderTrainerBoard(null);
  });
  el('trainerBoard').addEventListener('click', function (ev) {
    const cell = ev.target.closest('.sq');
    if (!cell || !trainer.active) return;
    const sq = cell.dataset.square;
    trainer.attempts++;
    if (sq === trainer.target) {
      trainer.correct++;
      trainer.streak++;
      trainer.score += 10 + Math.min(trainer.streak, 5) * 2;
      el('trMsg').textContent = '✓ ' + sq + ' — streak ' + trainer.streak;
      if (AG && AG.device && AG.device.haptic) AG.device.haptic('light');
      newTarget();
      renderTrainerBoard(null);
    } else {
      const was = trainer.target;
      trainer.streak = 0;
      el('trMsg').textContent = '✗ That was ' + sq + ' — find ' + was + '.';
      if (AG && AG.device && AG.device.haptic) AG.device.haptic('error');
      renderTrainerBoard({ wrong: sq, right: was });
      setTimeout(function () { if (trainer.active) renderTrainerBoard(null); }, 450);
    }
    updateTrainerStats();
  });

  function showTab(tab) {
    currentTab = tab;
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
      if (currentTab !== 'puzzle') { showTab('puzzle'); return true; }
      return false;
    });
  }

  globalThis.__morningchess = {
    state: function () {
      return {
        puzzleId: puzzle ? puzzle.id : null, puzzleIndex: puzzle ? puzzle.index : null,
        solIndex, solLen: puzzle ? puzzle.solution.length : 0,
        solved, mistakes, orientation,
        trainerScore: trainer.score, trainerActive: trainer.active,
      };
    },
    debugPuzzle: function () { return puzzle; },
    loadIndex: function (i) { return loadPuzzleByIndex(i); },
  };

  updateTrainerStats();
  renderTrainerBoard(null);
  loadPuzzleByIndex(poolIndexForDate(todayStrLocal()));
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
