'use strict';
(() => {
const ID = '2026-12-07-rising-halls';
const COLS = 5, ROWS = 7;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const C = { bg: '#12203a', dark: '#0d1830', hall: '#34568b', cream: '#f2e6c9', teal: '#3fb8af', amber: '#ffb347', coral: '#ff5e6c' };
const KINDS = ['plain', 'gem', 'food', 'mud', 'pump'];
const KIND_LABEL = { plain: '빈 방', gem: '보석 +10', food: '식량 +4걸음', mud: '진흙 -2걸음', pump: '배수 +3칸' };

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const $ = (id) => document.getElementById(id);
const hSteps = $('hSteps'), hFloor = $('hFloor'), hScore = $('hScore'), hTide = $('hTide');
const startEl = $('start'), endEl = $('end');

let W = 300, H = 300, dpr = 1;
let state = 'start';
let grid, pos, vis, steps, floor, score, flooded, tideCount, draft, best = 0;
let shakeT = 0, flashT = 0, flashColor = C.teal, floaters = [], tNow = 0, muted = false;
let L = { cell: 40, ox: 0, oy: 0, panelY: 0, panelH: 100 };

try { best = parseInt(localStorage.getItem(ID + ':best') || '0', 10) || 0; } catch (e) { best = 0; }
try { muted = localStorage.getItem(ID + ':mute') === '1'; } catch (e) { muted = false; }

// ---------- 소리 ----------
let actx = null;
function audioInit() {
  if (actx === null) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
  }
  if (actx !== null && actx.state === 'suspended') { actx.resume(); }
}
function beep(f, d, type, vol, slide) {
  if (muted || actx === null) { return; }
  const t = actx.currentTime;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f, t);
  if (slide) { o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d); }
  g.gain.setValueAtTime(vol || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(actx.destination);
  o.start(t); o.stop(t + d + 0.02);
}
const SFX = {
  step: () => beep(330, 0.08, 'triangle', 0.1),
  place: () => { beep(260, 0.1, 'triangle', 0.12); beep(390, 0.12, 'triangle', 0.1); },
  gem: () => { beep(880, 0.1, 'sine', 0.12); setTimeout(() => beep(1320, 0.14, 'sine', 0.1), 70); },
  food: () => beep(520, 0.18, 'triangle', 0.12, 260),
  mud: () => beep(160, 0.25, 'sawtooth', 0.1, -80),
  pump: () => beep(300, 0.3, 'sine', 0.12, 400),
  block: () => beep(130, 0.12, 'square', 0.08),
  flood: () => beep(200, 0.5, 'sawtooth', 0.1, -120),
  floor: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.12), i * 90)); },
  over: () => beep(400, 0.7, 'sawtooth', 0.12, -330),
};

function setMuteLabel() { $('mute').textContent = muted ? '소리 끔' : '소리 켬'; }
$('mute').addEventListener('click', (e) => {
  e.stopPropagation();
  audioInit();
  muted = !muted;
  try { localStorage.setItem(ID + ':mute', muted ? '1' : '0'); } catch (err) { /* 저장 못 해도 계속 */ }
  setMuteLabel();
});
setMuteLabel();

// ---------- 규칙 ----------
const inB = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
const pop = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
const tideInterval = () => Math.max(5, 10 - floor);

function newFloor() {
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  pos = { c: 2, r: ROWS - 1 };
  vis = { x: pos.c, y: pos.r };
  grid[pos.r][pos.c] = { mask: 1 | 2 | 8, kind: 'plain' };
  flooded = 0;
  tideCount = tideInterval() + 2;
  draft = null;
  syncHud();
}

function rollKind() {
  const mud = Math.min(18, 8 + floor * 2);
  const table = [['plain', 36], ['gem', 24], ['food', 16], ['mud', mud], ['pump', 9]];
  let sum = 0; table.forEach((t) => { sum += t[1]; });
  let x = Math.random() * sum;
  for (const [k, w] of table) { x -= w; if (x < 0) { return k; } }
  return 'plain';
}

function makeOptions(tc, tr, d) {
  const need = 1 << ((d + 2) % 4);
  const opts = [];
  for (let i = 0; i < 3; i++) {
    let m = need;
    for (let k = 0; k < 4; k++) {
      if ((need >> k) & 1) { continue; }
      if (inB(tc + DX[k], tr + DY[k]) && Math.random() < 0.55) { m |= 1 << k; }
    }
    if (pop(m) === 1) {
      const free = [0, 1, 2, 3].filter((k) => !((m >> k) & 1) && inB(tc + DX[k], tr + DY[k]));
      if (free.length > 0 && Math.random() < 0.4) { m |= 1 << free[Math.floor(Math.random() * free.length)]; }
    }
    opts.push({ mask: m, kind: rollKind() });
  }
  // 위로 갈 길이 하나는 꼭 있게
  if (tr > 0 && !opts.some((o) => o.mask & 1) && need !== 1) { opts[0].mask |= 1; }
  return opts;
}

function tryMove(d) {
  if (state !== 'play') { return; }
  const cur = grid[pos.r][pos.c];
  const tc = pos.c + DX[d], tr = pos.r + DY[d];
  if (!inB(tc, tr) || !((cur.mask >> d) & 1)) { blocked(); return; }
  const nb = grid[tr][tc];
  if (nb === null) {
    draft = { d, tc, tr, opts: makeOptions(tc, tr, d) };
    beep(500, 0.06, 'triangle', 0.08);
  } else if ((nb.mask >> ((d + 2) % 4)) & 1) {
    draft = null;
    enter(tc, tr, null);
  } else { blocked(); }
}

function blocked() {
  shakeT = 0.25; SFX.block();
}

function pick(i) {
  if (state !== 'play' || draft === null || i < 0 || i > 2) { return; }
  const o = draft.opts[i];
  const { tc, tr } = draft;
  grid[tr][tc] = { mask: o.mask, kind: o.kind };
  draft = null;
  SFX.place();
  enter(tc, tr, o.kind);
}

function addFloater(text, c, r, color) {
  floaters.push({ text, x: c, y: r, t: 0, color });
}

function enter(c, r, kind) {
  pos = { c, r };
  const room = grid[r][c];
  steps -= 1;
  if (kind === null) { SFX.step(); }
  if (kind === 'gem') { score += 10; addFloater('+10', c, r, C.amber); SFX.gem(); }
  else if (kind === 'food') { steps += 4; addFloater('+4걸음', c, r, C.amber); SFX.food(); }
  else if (kind === 'mud') { steps -= 2; addFloater('-2걸음', c, r, C.coral); shakeT = 0.3; flashT = 0.25; flashColor = C.coral; SFX.mud(); }
  else if (kind === 'pump') { tideCount += 3; addFloater('물 +3칸', c, r, C.teal); SFX.pump(); }
  if (kind !== null) { room.kind = kind === 'plain' ? 'plain' : room.kind; }
  if (kind !== null && kind !== 'plain') { room.kind = 'plain'; room.used = kind; }
  tideCount -= 1;
  if (tideCount <= 0) {
    flooded += 1;
    tideCount = tideInterval();
    flashT = 0.4; flashColor = C.teal; SFX.flood();
  }
  if (r === 0) {
    const bonus = 50 * floor + Math.max(0, steps) * 2;
    score += bonus;
    addFloater('층 완료 +' + bonus, c, r, C.amber);
    SFX.floor();
    floor += 1;
    steps += 10;
    const keep = score;
    newFloor();
    score = keep;
    return;
  }
  syncHud();
  if (r >= ROWS - flooded) { gameOver('물에 잠겼다'); return; }
  if (steps <= 0) { gameOver('걸음이 바닥났다'); }
}

function syncHud() {
  hSteps.textContent = String(Math.max(0, steps));
  hFloor.textContent = String(floor);
  hScore.textContent = String(score);
  hTide.textContent = String(Math.max(0, tideCount));
  hTide.classList.toggle('warn', tideCount <= 2);
}

function gameOver(why) {
  state = 'over';
  draft = null;
  steps = Math.max(0, steps);
  syncHud();
  SFX.over();
  const isBest = score > best;
  if (isBest) {
    best = score;
    try { localStorage.setItem(ID + ':best', String(best)); } catch (e) { /* 무시 */ }
  }
  $('endTitle').textContent = why;
  $('endScore').textContent = String(score);
  $('endBest').textContent = isBest ? '최고 기록 갱신!' : '최고 ' + best;
  setTimeout(() => { if (state === 'over') { endEl.classList.remove('hidden'); } }, 700);
}

function startGame() {
  audioInit();
  state = 'play';
  steps = 30; floor = 1; score = 0; floaters = [];
  newFloor();
  startEl.classList.add('hidden');
  endEl.classList.add('hidden');
}

$('startBtn').addEventListener('click', startGame);
$('againBtn').addEventListener('click', startGame);
$('bestStart').textContent = best > 0 ? '최고 ' + best : '';

// ---------- 입력 ----------
function cardRect(i) {
  const cs = Math.min(L.panelH - 18, W / 3 - 14);
  const gap = 10;
  const total = cs * 3 + gap * 2;
  const x0 = (W - total) / 2;
  return { x: x0 + i * (cs + gap), y: L.panelY + 8, s: cs };
}

cv.addEventListener('pointerdown', (e) => {
  audioInit();
  if (state !== 'play') { return; }
  const rect = cv.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  if (draft !== null) {
    for (let i = 0; i < 3; i++) {
      const cr = cardRect(i);
      if (x >= cr.x && x <= cr.x + cr.s && y >= cr.y && y <= cr.y + cr.s) { pick(i); return; }
    }
  }
  const c = Math.floor((x - L.ox) / L.cell), r = Math.floor((y - L.oy) / L.cell);
  if (!inB(c, r)) { draft = null; return; }
  for (let d = 0; d < 4; d++) {
    if (pos.c + DX[d] === c && pos.r + DY[d] === r) { tryMove(d); return; }
  }
  draft = null;
});

window.addEventListener('keydown', (e) => {
  audioInit();
  const k = e.code;
  if (state !== 'play') {
    if (k === 'Enter' || k === 'Space') {
      if (state === 'start' || !endEl.classList.contains('hidden')) { startGame(); }
      e.preventDefault();
    }
    return;
  }
  const map = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
  if (k in map) { tryMove(map[k]); e.preventDefault(); }
  else if (k === 'Digit1') { pick(0); } else if (k === 'Digit2') { pick(1); } else if (k === 'Digit3') { pick(2); }
  else if (k === 'Escape') { draft = null; }
});

// ---------- 그리기 ----------
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(100, cv.clientWidth); H = Math.max(100, cv.clientHeight);
  cv.width = Math.floor(W * dpr); cv.height = Math.floor(H * dpr);
  const panelH = Math.max(100, Math.min(170, H * 0.24));
  const cell = Math.floor(Math.min(W / COLS, (H - panelH - 8) / ROWS));
  L = { cell, ox: Math.floor((W - cell * COLS) / 2), oy: 4, panelY: H - panelH, panelH };
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);

function rr(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); } else { ctx.rect(x, y, w, h); }
}

function drawIcon(kind, cx, cy, u) {
  ctx.lineWidth = Math.max(1.5, u * 0.12); ctx.strokeStyle = C.bg;
  if (kind === 'gem') {
    ctx.fillStyle = C.amber; ctx.beginPath();
    ctx.moveTo(cx, cy - u); ctx.lineTo(cx + u, cy); ctx.lineTo(cx, cy + u); ctx.lineTo(cx - u, cy); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (kind === 'food') {
    ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(cx, cy, u * 0.9, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - u * 0.4, cy - u * 0.1); ctx.lineTo(cx + u * 0.4, cy - u * 0.1); ctx.stroke();
  } else if (kind === 'mud') {
    ctx.fillStyle = C.coral; ctx.beginPath(); ctx.arc(cx, cy, u * 0.9, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - u * 0.45, cy - u * 0.45); ctx.lineTo(cx + u * 0.45, cy + u * 0.45);
    ctx.moveTo(cx + u * 0.45, cy - u * 0.45); ctx.lineTo(cx - u * 0.45, cy + u * 0.45); ctx.stroke();
  } else if (kind === 'pump') {
    ctx.fillStyle = C.teal; ctx.beginPath(); ctx.arc(cx, cy, u * 0.9, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.bg; ctx.beginPath();
    ctx.moveTo(cx, cy - u * 0.5); ctx.lineTo(cx + u * 0.45, cy + u * 0.35); ctx.lineTo(cx - u * 0.45, cy + u * 0.35); ctx.closePath(); ctx.fill();
  }
}

function drawRoom(x, y, s, room, used) {
  ctx.fillStyle = C.dark; rr(x + 1, y + 1, s - 2, s - 2, s * 0.1); ctx.fill();
  const cw = s * 0.4, m = (s - cw) / 2;
  ctx.fillStyle = C.hall;
  ctx.fillRect(x + m, y + m, cw, cw);
  if (room.mask & 1) { ctx.fillRect(x + m, y, cw, m); }
  if (room.mask & 2) { ctx.fillRect(x + m + cw, y + m, m, cw); }
  if (room.mask & 4) { ctx.fillRect(x + m, y + m + cw, cw, m); }
  if (room.mask & 8) { ctx.fillRect(x, y + m, m, cw); }
  if (room.kind !== 'plain') { drawIcon(room.kind, x + s / 2, y + s / 2, s * 0.15); }
  else if (used) { ctx.fillStyle = C.bg; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.05, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
}

function frame(ts) {
  const dt = Math.min(0.05, (ts - tNow) / 1000 || 0.016);
  tNow = ts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  if (grid) { drawBoard(dt); }
  requestAnimationFrame(frame);
}

function drawBoard(dt) {
  const { cell, ox, oy } = L;
  ctx.save();
  if (shakeT > 0) { shakeT -= dt; ctx.translate((Math.random() - 0.5) * 8 * (shakeT / 0.3 + 0.2), (Math.random() - 0.5) * 6); }
  vis.x += (pos.c - vis.x) * Math.min(1, dt * 14);
  vis.y += (pos.r - vis.y) * Math.min(1, dt * 14);
  // 칸
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = ox + c * cell, y = oy + r * cell, room = grid[r][c];
      if (room) { drawRoom(x, y, cell, room, room.used); }
      else {
        ctx.strokeStyle = C.hall; ctx.globalAlpha = 0.35; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        rr(x + 3, y + 3, cell - 6, cell - 6, cell * 0.1); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
    }
  }
  // 갈 수 있는 옆 칸 표시
  if (state === 'play') {
    const cur = grid[pos.r][pos.c];
    const pulse = 0.5 + 0.5 * Math.sin(tNow / 220);
    for (let d = 0; d < 4; d++) {
      const c = pos.c + DX[d], r = pos.r + DY[d];
      if (!inB(c, r) || !((cur.mask >> d) & 1)) { continue; }
      const nb = grid[r][c];
      const ok = nb === null || ((nb.mask >> ((d + 2) % 4)) & 1);
      if (!ok) { continue; }
      ctx.strokeStyle = C.teal; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.5 * pulse;
      rr(ox + c * cell + 2, oy + r * cell + 2, cell - 4, cell - 4, cell * 0.12); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  // 물
  const wy = oy + (ROWS - flooded) * cell;
  if (flooded > 0) {
    ctx.fillStyle = 'rgba(63,184,175,0.55)';
    ctx.beginPath(); ctx.moveTo(ox, oy + ROWS * cell); ctx.lineTo(ox, wy);
    for (let x = 0; x <= cell * COLS; x += 6) { ctx.lineTo(ox + x, wy + Math.sin(x / 14 + tNow / 300) * 3); }
    ctx.lineTo(ox + cell * COLS, oy + ROWS * cell); ctx.closePath(); ctx.fill();
  }
  if (tideCount <= 2 && state === 'play') {
    const ny = oy + (ROWS - flooded - 1) * cell;
    ctx.strokeStyle = C.coral; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(tNow / 120);
    ctx.strokeRect(ox + 1, ny + 1, cell * COLS - 2, cell - 2); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  // 플레이어
  const px = ox + vis.x * cell + cell / 2, py = oy + vis.y * cell + cell / 2;
  ctx.fillStyle = C.cream; ctx.strokeStyle = C.teal; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py - cell * 0.02, cell * 0.17, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.bg; ctx.beginPath(); ctx.arc(px - cell * 0.06, py - cell * 0.04, cell * 0.025, 0, 7); ctx.arc(px + cell * 0.06, py - cell * 0.04, cell * 0.025, 0, 7); ctx.fill();
  // 떠오르는 글자
  ctx.textAlign = 'center'; ctx.font = 'bold ' + Math.floor(cell * 0.3) + 'px system-ui, sans-serif';
  floaters = floaters.filter((f) => f.t < 1.1);
  for (const f of floaters) {
    f.t += dt;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1); ctx.fillStyle = f.color;
    ctx.fillText(f.text, ox + f.x * cell + cell / 2, oy + f.y * cell + cell * 0.2 - f.t * cell * 0.7);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // 아래 칸: 방 고르기
  drawPanel();
  if (flashT > 0) { flashT -= dt; ctx.globalAlpha = Math.max(0, flashT) * 0.6; ctx.fillStyle = flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

function drawPanel() {
  ctx.fillStyle = '#0b1528'; ctx.fillRect(0, L.panelY, W, L.panelH);
  ctx.textAlign = 'center';
  if (draft === null) {
    ctx.fillStyle = C.cream; ctx.globalAlpha = 0.8; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('옆 칸을 눌러 방을 놓고 위로 올라가세요', W / 2, L.panelY + L.panelH * 0.4);
    ctx.fillStyle = C.teal; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('물은 ' + Math.max(0, tideCount) + '걸음 뒤에 한 줄 차오릅니다', W / 2, L.panelY + L.panelH * 0.62);
    ctx.globalAlpha = 1;
    return;
  }
  for (let i = 0; i < 3; i++) {
    const cr = cardRect(i), o = draft.opts[i];
    ctx.fillStyle = C.bg; rr(cr.x - 3, cr.y - 3, cr.s + 6, cr.s + 6, 10); ctx.fill();
    ctx.strokeStyle = C.teal; ctx.lineWidth = 2; ctx.stroke();
    drawRoom(cr.x, cr.y, cr.s, o, false);
    ctx.fillStyle = C.cream; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText((i + 1) + ' ' + KIND_LABEL[o.kind], cr.x + cr.s / 2, cr.y + cr.s + 14);
  }
}

// ---------- 시작 ----------
resize();
if (typeof ResizeObserver !== 'undefined') { new ResizeObserver(resize).observe(cv); }
steps = 30; floor = 1; score = 0; flooded = 0; tideCount = 12;
newFloor();
requestAnimationFrame(frame);
})();
