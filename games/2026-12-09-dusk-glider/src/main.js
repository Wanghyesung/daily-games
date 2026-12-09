// 기능 : 해넘이 모래별 — 장면 흐름 · 입력 · 카메라 · 사건 → 손맛(파티클 · 흔들림 · 소리) · 루프 · 테스트 고리
//   규칙은 src/core/game.js (순수). 그림 상수는 src/look.js (style.md), 게임 숫자는 data.js
import { DATA } from '../data.js';
import { createGame, step, groundY, groundSlope, zoneInfo, slopeKind, predictLanding, zoneTracker } from './core/game.js';
import { airStep } from './core/physics.js';
import { unlockAudio, toggleMute, isMuted, suspendAudio, sfx, setWind } from './audio.js';
import { SKY, NIGHT, C, CAM, zoneName, stageOf, mixPal, ease, clamp, lerp } from './look.js';
import { makeFx, clearFx, burst, ring, beam, updateFx } from './fx.js';
import { drawWorld, drawOverlay, resetFar } from './world.js';
import { layout, buttons, drawHud, drawTexts, drawTitle, drawPaused, drawOver } from './ui.js';

const ID = '2026-12-09-dusk-glider';
const BEST_KEY = `${ID}:best`;
const HINT_TIME = 15;        // design.md '첫 10초': 첫 완벽 또는 15초 뒤 힌트가 사라진다
const TRAIL_STEP = 0.04;     // style.md: 꼬리 점 40ms 간격
const AIR_HINTS = 3;         // design.md '첫 10초': 첫 세 번의 공중에 '누르면' 점 위 ↓
const PATH_STEP = 0.1;       // style.md: 궤적 점선은 0.1초마다 모은 위치
const PUSH_GAP = 3;          // style.md: '눌러!' 는 3초 안 반복 생략
const TICK_GAP = 0.2;        // 금 전환 톡은 같은 점에 200ms 안 반복 안 함
const PEAK_AHEAD = 0.3;      // 막힌 쿵 ↓ 셰브론: 별에서 화면 폭 30% 넘게 앞의 마루에 (그림 자리 — 게임 숫자 아님)
const SPEED_BURST = 0.8;     // design v1.4 '화면': 첫 돌탑을 넘을 때 속도선이 한 번 길게 뻗는 시간 (그림 연출 — 게임 숫자 아님)
const FLY_MERGE = 0.3;      // T-44: 0.3초 안에 잇단 '+N초' 는 하나로 합친다 (그림 연출 — 게임 숫자 아님)
const BLOCK_HINTS = 3;       // design.md v1.3 '첫 10초': 막힌 쿵 다음 마루 ↓ 는 한 판 처음 3번만

const cv = document.getElementById('c');
const g = cv.getContext('2d');

const V = {
    W: 0, H: 0, S: 0, DPR: 1, portrait: true, pc: false, safeTop: 12,
    scene: 'title', game: null, press: false,
    t: 0, wt: 0, overT: 0,
    best: 0, newBest: false,
    cam: { k: 1, k0: 1, k0From: 1, k0To: 1, k0T: 1, refY: 0, base: CAM.baseAtPhone, fx: CAM.starXPhone, farU: 0, lastX: 0, liftT: 0, firstLift: false },
    yE: CAM.yExagPhone,
    X: (x) => x, Y: (y) => y, wx: (sx) => sx, xL: 0, xR: 0,
    zs: 1, starR: 10, inkW: 2,
    pal: { ...SKY[0] }, palFrom: SKY[0], palTo: SKY[0], palT: 1, night: 0, coolT: 0,
    fx: makeFx(), texts: [],
    flash: 0, shake: { a: 0, d: 1, t: 1 }, feverA: 0, warnA: 0, warnBeat: 0,
    star: { vx: 0, vy: 0, press: 0, popX: 1, popY: 1, popT: 1, popKind: '', normalAng: 0, tiltW: 0, tiltAng: 0 },
    pred: { on: null, off: null, path: [] }, predPop: { on: { q: '', t: 9, last: -9 }, off: { q: '', t: 9, last: -9 } },
    airN: 0, demoHold: false, causes: [], lastPushT: -99,
    stageFrom: 0, stageTo: 0, reedKick: { x: 0, t: 9 },
    trail: [], trailT: 0, sandT: 0, emberT: 0,
    hints: [], hintA: 0, hintOff: false,
    sunFrac: 1, sunTween: null, barPop: 0,
    inMire: false, inUpdraft: false, auto: false,
};

// ── 화면 크기 · DPR ───────────────────────────────
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;top:0;left:0;height:0;padding-top:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
document.body.appendChild(probe);

function resize()
{
    V.DPR = Math.min(3, window.devicePixelRatio || 1);
    V.W = window.innerWidth;
    V.H = window.innerHeight;
    V.S = Math.min(V.W, V.H);
    V.portrait = V.H >= V.W;
    V.pc = window.matchMedia('(pointer: fine)').matches && V.portrait === false;
    V.inkW = V.portrait ? 2 : 3;
    V.yE = V.portrait ? CAM.yExagPhone : CAM.yExagPc;
    V.safeTop = Math.max(12, parseFloat(getComputedStyle(probe).paddingTop) || 0);
    cv.width = Math.round(V.W * V.DPR);
    cv.height = Math.round(V.H * V.DPR);
    cv.style.width = `${V.W}px`;
    cv.style.height = `${V.H}px`;
    if (V.game !== null) snapCamera();
}
window.addEventListener('resize', resize);

function loadBest()
{
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
}
function saveBest(v)
{
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* 저장 못 해도 된다 */ }
}

// ── 판 · 장면 ─────────────────────────────────────
let seedNext = (Date.now() >>> 0) % 1000000 + 1;
let pendingSeed = null;      // __game.seed(n) 로 정한 seed — 다음 판 하나에 그대로 쓴다

function newGame(seed, toScene)
{
    V.game = createGame(seed, DATA);
    V.scene = toScene;
    V.overT = 0;
    V.newBest = false;
    V.texts = [];
    clearFx(V.fx);
    V.trail = [];
    V.flash = 0;
    V.shake = { a: 0, d: 1, t: 1 };
    V.feverA = 0;
    V.warnA = 0;
    V.night = 0;
    V.coolT = 0;
    setStageNow(0);
    V.sunTween = null;
    V.pred = { on: null, off: null, path: [] };
    V.predPop = { on: { q: '', t: 9, last: -9 }, off: { q: '', t: 9, last: -9 } };
    V.airN = 0;
    V.demoHold = false;
    V.causes = [];
    V.lineFx = [];
    V.peakHints = [];
    V.blockedN = 0;
    V.lastPushT = -99;
    V.star.tiltW = 0;
    resetFar();
    V.sunFrac = V.game.daylight / DATA.daylightMax;
    V.cam.firstLift = false;
    V.cam.liftT = 0;
    V.star.popT = 1;
    V.hintOff = toScene !== 'play';
    V.hintA = 0;
    V.hints = makeHints(V.game);
    V.speedBurst = 0;
    // (v1.4) 시작 직후 구간 배너 '구간 1 · 배우는 언덕' (구간 배너와 같은 모양 · 자리 · 1.5초)
    if (toScene === 'play') V.texts.push({ kind: 'banner', text: '구간 1', sub: zoneName(1), x: V.W / 2, y: V.H * 0.3, t: 0, life: 1.5 });
    snapCamera();
}

// 첫 두 언덕: 내리막 가운데 ↓ · 오르막 꼭대기 ↑
function makeHints(game)
{
    const ks = game.knots.filter((k) => k.x >= 0);
    const out = [];
    for (let i = 0; i + 2 < ks.length && out.length < 4; i += 2)
    {
        const p0 = ks[i];
        const v = ks[i + 1];
        const p1 = ks[i + 2];
        if (p0.peak !== true || v.peak !== false || p1.peak !== true) break;
        out.push({ x: lerp(p0.x, v.x, 0.5), dir: 1 });
        out.push({ x: lerp(v.x, p1.x, 0.85), dir: -1 });
    }
    return out;
}

function startPlay()
{
    if (pendingSeed !== null)
    {
        seedNext = pendingSeed;
        pendingSeed = null;
    }
    else
    {
        seedNext = (seedNext * 1103515245 + 12345) % 2147483647 || 1;
    }
    newGame(seedNext, 'play');
}

function setPaused(on)
{
    if (on && V.scene === 'play')
    {
        V.scene = 'paused';
        V.press = false;
        setWind(false, 0, false);
        setTimeout(() => { if (V.scene === 'paused') suspendAudio(true); }, 220);
    }
    else if (on === false && V.scene === 'paused')
    {
        V.scene = 'play';
        suspendAudio(false);
        sfx.button();
    }
}

function againReady()
{
    return V.overT >= 1 + DATA.graceTime;
}

// ── 입력 ─────────────────────────────────────────
const hit = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function pressOn()
{
    if (V.press) return;
    V.press = true;
    if (V.scene !== 'play') return;
    sfx.press();
    const game = V.game;
    if (game.grounded)
    {
        // 발밑 모래 튐 (뒤 위로)
        burst(V.fx, KK(), 4, { x: game.x, y: game.y, speed: [120, 200], angle: [Math.PI * 0.55, Math.PI * 0.85], life: 0.3, r: [2, 3], color: [C.gold, C.sand], grav: 500 });
    }
}

function down(x, y)
{
    unlockAudio();
    const b = buttons(V);
    if (V.scene === 'paused')
    {
        if (hit(b.resume, x, y)) setPaused(false);
        else if (hit(b.restart, x, y)) { sfx.button(); suspendAudio(false); startPlay(); }
        else if (hit(b.pmute, x, y)) { toggleMute(); sfx.button(); }
        return;
    }
    if (hit(b.mute, x, y))
    {
        toggleMute();
        sfx.button();
        return;
    }
    if (V.scene === 'play' && hit(b.pause, x, y))
    {
        setPaused(true);
        return;
    }
    if (V.scene === 'over')
    {
        if (againReady() && hit(b.again, x, y)) { sfx.button(); startPlay(); }
        return;
    }
    if (V.scene === 'title') startPlay();
    pressOn();
}
function up()
{
    V.press = false;
}

const pointers = new Set();
cv.addEventListener('pointerdown', (e) =>
{
    e.preventDefault();
    pointers.add(e.pointerId);
    down(e.clientX, e.clientY);
});
const release = (e) =>
{
    pointers.delete(e.pointerId);
    if (pointers.size === 0) up();
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
cv.addEventListener('contextmenu', (e) => e.preventDefault());

const HOLD_KEYS = new Set(['Space', 'Enter', 'ArrowDown', 'KeyS']);
window.addEventListener('keydown', (e) =>
{
    if (HOLD_KEYS.has(e.code))
    {
        e.preventDefault();
        if (e.repeat) return;
        unlockAudio();
        if (V.scene === 'over') { if (againReady()) { sfx.button(); startPlay(); } return; }
        if (V.scene === 'paused') { setPaused(false); return; }
        if (V.scene === 'title') startPlay();
        pressOn();
    }
    else if (e.code === 'KeyP' || e.code === 'Escape')
    {
        if (V.scene === 'play') setPaused(true);
        else if (V.scene === 'paused') setPaused(false);
    }
    else if (e.code === 'KeyM')
    {
        unlockAudio();
        toggleMute();
    }
});
window.addEventListener('keyup', (e) =>
{
    if (HOLD_KEYS.has(e.code)) up();
});

document.addEventListener('visibilitychange', () =>
{
    if (document.hidden)
    {
        setPaused(true);
        V.press = false;
        if (V.scene !== 'play') suspendAudio(true);
    }
    else if (V.scene !== 'paused')
    {
        suspendAudio(false);
    }
    last = performance.now();
});
window.addEventListener('blur', () => { V.press = false; pointers.clear(); });

// ── 사건 → 손맛 ───────────────────────────────────
function shakeOn(a, d)
{
    if (V.shake.t < V.shake.d && V.shake.a * (1 - V.shake.t / V.shake.d) > a) return;
    V.shake = { a, d, t: 0 };
}

// 사건 글자 (style.md v2.2 '사건 글자 자리'): 생길 때 별 화면 자리를 기준으로 화면 좌표에 둔다.
// 한 번에 하나 — 새 글자가 뜨면 앞 글자는 120ms 에 빠진다. '눌러!' 는 다른 글자가 떠 있으면 생략.
function eventText(f)
{
    const live = V.texts.filter((q) => q.evt === true && q.outT === undefined);
    if (f.kind === 'push' && live.length > 0) return false;
    for (const q of live) q.outT = 0;
    f.evt = true;
    f.t = 0;
    f.bx = V.X(V.star.vx);
    f.by = V.Y(V.star.vy);
    V.texts.push(f);
    return true;
}

function popText(text, color, size, extra, life = 0.52, outline = 4)
{
    eventText({ kind: 'pop', text, color, size, extra, outline, life });
}

// 해를 돌려받는 '+N초' — 별에서 해 막대로 날아간다
function secText(sec)
{
    return `+${Math.round(sec * 10) / 10}초`;
}

// T-44: 잇단 '+N초' 는 겹치지 않게 — 같은 크기로 아직 막 떠난(FLY_MERGE 안) 글자가 있으면 하나로 합쳐 숫자만 올리고 튀긴다.
// 크기가 다른 글자(줄 완성 큰 글자 · 불씨 완벽 작은 글자)와 출발 자리가 겹치면 새 글자를 위로 쌓는다.
function flyPos(f)
{
    const dl = f.delay ?? 0;
    const e = ease.inCubic(Math.max(0, Math.min(1, (f.t - dl) / (f.life - dl))));
    return { x: f.x + (f.tx - f.x) * e, y: f.y + (f.ty - f.y) * e - Math.sin(e * Math.PI) * 30 };
}

function flyTime(sec, wx, wy, size, delay = 0)
{
    const L = layout(V);
    const fly = V.texts.filter((q) => q.kind === 'fly' && q.t < q.life);
    // 작은 글자(별가루 · 불씨 완벽)끼리, 큰 글자(줄 완성)끼리 합친다
    const big = size > 18;
    const same = fly.find((q) => (q.size > 18) === big && q.t - (q.delay ?? 0) < FLY_MERGE);
    if (same !== undefined)
    {
        const dl = same.delay ?? 0;
        const p = same.t > dl ? flyPos(same) : { x: same.x, y: same.y };
        const nd = Math.min(Math.max(0, dl - same.t), delay);   // 더 빨리 보여야 할 쪽에 맞춘다
        same.sec += sec;
        same.text = secText(same.sec);
        same.size = Math.max(same.size, size);
        same.x = p.x;
        same.y = p.y;
        same.t = 0;                 // 합친 자리에서 다시 날아간다
        same.delay = nd;
        same.life = 0.6 + nd;
        same.bumpT = nd;            // 숫자가 바뀌면 보이는 순간 한 번 튄다
        return same;
    }
    let y = V.Y(wy);
    const x = V.X(wx);
    for (let k = 0; k < 4; k++)
    {
        const hit = fly.find((q) =>
        {
            const p = q.t > (q.delay ?? 0) ? flyPos(q) : { x: q.x, y: q.y };
            return Math.abs(p.x - x) < 70 && Math.abs(p.y - y) < ((q.size ?? 16) + size) / 2 + 8;
        });
        if (hit === undefined) break;
        const p = hit.t > (hit.delay ?? 0) ? flyPos(hit) : { x: hit.x, y: hit.y };
        y = p.y - ((hit.size ?? 16) + size) / 2 - 8;
    }
    const f = { kind: 'fly', sec, text: secText(sec), size, x, y, tx: L.sun.x + L.sun.w / 2, ty: L.sun.y + L.sun.h / 2, t: 0, delay, life: 0.6 + delay, onEnd: 'bar' };
    V.texts.push(f);
    return f;
}

// 쿵 원인: 닿은 곳 ~ 다음 마루(최대 화면 폭 60%) 오르막 윤곽 빨강 번쩍 + '↗ 오르막!'
// (v1.3 R3) 막힌 이륙의 쿵이면 '↓ 마루에서 꾹!' + 다음 마루 꼭대기 ↓ 셰브론(한 판 처음 3번)
function thudCause(x, blocked)
{
    const game = V.game;
    const pk = game.knots.find((q) => q.peak === true && q.x > x + 0.5);
    const lim = V.wx(V.X(x) + V.W * 0.6);
    const x1 = Math.min(pk === undefined ? lim : pk.x, lim);
    V.causes.push({ x0: x, x1, t: 0 });
    const pc = V.portrait === false;
    if (blocked === true)
    {
        eventText({ kind: 'cause', sym: 'down', text: '마루에서 꾹!', size: pc ? 26 : 22, color: C.red, outline: 5, life: 1.2 });
        // 다음 마루 = 별 앞 화면 폭 PEAK_AHEAD 이상 떨어진 첫 마루 (바로 코앞 마루는 보기 전에 지나가 버린다)
        const minX = V.wx(V.X(game.x) + V.W * PEAK_AHEAD);
        const nx = game.knots.find((q) => q.peak === true && q.x > minX);
        if (V.blockedN < BLOCK_HINTS && nx !== undefined)
        {
            V.blockedN += 1;
            V.peakHints = [{ x: nx.x, t: 0 }];
        }
    }
    else
    {
        eventText({ kind: 'cause', sym: 'up', text: '오르막!', size: pc ? 26 : 22, color: C.red, outline: 5, life: 0.95 });
    }
}

function onEvents(evs)
{
    const game = V.game;
    const k = V.cam.k;
    const sw = { x: V.star.vx, y: V.star.vy };
    const r = V.starR;
    for (const e of evs)
    {
        switch (e.type)
        {
            case 'takeoff':
                if (e.speed > DATA.minSpeed * 1.2) sfx.takeoff();
                V.star.popKind = 'lift';
                V.star.popT = 0;
                ring(V.fx, { x: sw.x, y: sw.y, r0: 0, r1: r * 2, life: 0.25, color: C.body, alpha: 0.6, half: true, angle: Math.atan2(-game.vy, game.vx) });
                V.airN += 1;
                if (V.cam.firstLift === false)
                {
                    V.cam.firstLift = true;
                    V.cam.liftT = CAM.firstLiftTime;
                }
                break;
            case 'land':
                if (e.quality === 'perfect')
                {
                    sfx.perfect(e.streak);
                    V.flash = 0.26;
                    shakeOn(3, 0.09);
                    burst(V.fx, KK(), 14, { ...sw, speed: [180, 320], angle: [Math.PI / 6, Math.PI * 5 / 6], life: 0.5, r: [2, 4], color: [C.gold, C.gold, C.gold, C.gold, C.gold, C.gold, C.gold, C.text, C.text, C.text], grav: 600 });
                    ring(V.fx, { ...sw, r0: 0, r1: r * 5, life: 0.3, color: C.gold, alpha: 0.9, width: 3 });
                    popText('완벽', C.gold, V.portrait ? 24 : 28, e.streak >= 2 ? `x${e.streak}` : undefined, 0.6, 5);
                    V.hintOff = true;
                    // (v1.3 R6) 불씨 중 완벽 — 해를 조금 돌려받음 (작은 '+N초')
                    if ((e.time ?? 0) > 0)
                    {
                        sfx.timeBack();
                        flyTime(e.time, sw.x, sw.y, 14, 0.3);   // '완벽' 글자가 먼저 읽히게
                    }
                }
                else if (e.quality === 'ok')
                {
                    sfx.ok();
                    // 떼고 내리막에 닿음 → '눌러!' (3초 안 반복 생략)
                    if (e.slopeKind === 'down' && e.pressed === false && V.wt - V.lastPushT >= PUSH_GAP)
                    {
                        V.lastPushT = V.wt;
                        eventText({ kind: 'push', text: '눌러!', size: V.portrait ? 18 : 22, color: C.text, outline: 4, life: 0.7 });
                    }
                    burst(V.fx, KK(), 6, { x: game.x, y: game.y, speed: [80, 140], angles: [Math.PI * 0.05, Math.PI * 0.95, Math.PI * 0.12, Math.PI * 0.88, Math.PI * 0.2, Math.PI * 0.8], life: 0.35, r: [3, 5], color: C.sand, grav: 200 });
                }
                else
                {
                    sfx.thud();
                    shakeOn(9, 0.26);
                    thudCause(e.x ?? game.x, e.blocked === true);
                    burst(V.fx, KK(), 12, { x: game.x, y: game.y, speed: [100, 220], angle: [Math.PI * 0.15, Math.PI * 0.85], life: 0.6, r: [3, 6], color: [C.mireLow, C.sand], shape: 'tri', grav: 500 });
                    burst(V.fx, KK(), 5, { x: game.x, y: game.y, speed: [20, 60], angle: [0, Math.PI], life: 0.45, r: 8, grow: 10, color: C.sand, alpha: 0.6, grav: 0, drag: 3 });
                    V.star.popKind = 'thud';
                    V.star.popT = 0;
                }
                break;
            case 'feverStart':
                sfx.feverStart();
                burst(V.fx, KK(), 18, { ...sw, speed: [200, 260], angles: Array.from({ length: 18 }, (_, i) => i * Math.PI * 2 / 18), life: 0.4, r: [2, 3], color: [C.fire1, C.fire2], grav: 0, drag: 3 });
                V.texts = V.texts.filter((f) => f.kind !== 'fever');
                V.texts.push({ kind: 'fever', text: '불씨 달리기', extra: `x${DATA.feverMul}`, t: 0, life: 1.54 });
                break;
            case 'feverEnd':
                sfx.feverEnd();
                burst(V.fx, KK(), 8, { ...sw, speed: [10, 40], angle: [0, Math.PI], life: 0.6, r: 4, grow: 10, color: C.cold, alpha: 0.5, grav: -60, drag: 1 });
                break;
            case 'dust':
            {
                sfx.dust(e.index ?? 0);
                const dy = e.y + r / V.ky;
                burst(V.fx, KK(), 10, { x: e.x, y: dy, speed: 200, angle: [0, Math.PI * 2], life: 0.4, r: [2, 3], color: [C.glow, C.body], grav: 0, drag: 3 });
                flyTime(DATA.dustTime, e.x, dy, 16);
                break;
            }
            case 'dustLine':
            {
                sfx.dustLine();
                const dy = e.y + r / V.ky;
                ring(V.fx, { x: e.x, y: dy, r0: 0, r1: 70, life: 0.45, color: C.glow, alpha: 1, width: 4 });
                V.lineFx.push({ line: e.line, t: 0 });
                // (v1.3 R10) 줄 완성 보너스 — "줄 완성 +N초" + 큰 '+N초' 가 해 막대로, 막대가 튐
                const tm = e.time ?? 0;
                popText(tm > 0 ? `줄 완성 ${secText(tm)}` : '줄 완성', C.glow, V.portrait ? 18 : 22, undefined, tm > 0 ? 0.9 : 0.52, 4);
                if (tm > 0)
                {
                    sfx.timeBack();
                    flyTime(tm, e.x, dy, 24, 0.4).onEnd = 'barBig';   // 글자가 먼저 읽히고 그다음 해 막대로
                }
                break;
            }
            case 'zoneClear':
            {
                sfx.zoneClear();
                const cx = game.zoneList.find((z) => z.n === e.zone)?.x1 ?? game.x;
                beam(V.fx, { x: cx, life: 0.9 });
                burst(V.fx, KK(), 20, { x: cx, y: groundY(game, cx), speed: [220, 380], angle: [Math.PI * 0.35, Math.PI * 0.65], life: 0.7, r: [2, 4], color: [C.gold, C.text], grav: 700 });
                V.texts.push({ kind: 'banner', text: `구간 ${e.zone + 1}`, sub: `${zoneName(e.zone + 1)} · +${Math.round(e.bonus)}초`, x: V.W / 2, y: V.H * 0.3, t: 0, life: 1.5 });
                if (e.zone === 1) V.speedBurst = V.speedBurstMax = SPEED_BURST;   // (v1.4) 상한이 풀림 — 속도선 한 번 길게
                setStage(stageOf(e.zone + 1));
                setK0(baseK(e.zone + 1));
                V.sunTween = { from: V.sunFrac, t: 0 };
                break;
            }
            case 'mireEnter':
                sfx.mireEnter();
                V.reedKick = { x: game.x, t: 0 };
                burst(V.fx, KK(), 8, { x: game.x, y: game.y, speed: [80, 160], angle: [Math.PI * 0.25, Math.PI * 0.75], life: 0.45, r: [2, 4], color: [C.mireSplash, C.mireTooth], grav: 500 });
                break;
            case 'updraft':
                sfx.updraft();
                break;
            case 'gameOver':
                sfx.gameOver();
                break;
            default:
                break;
        }
    }
}

function setStage(i)
{
    V.palFrom = { ...V.pal };
    V.palTo = SKY[i];
    V.palT = 0;
    V.stageFrom = V.stageTo;
    V.stageTo = i;
}

// ── 카메라 (style.md v2 '카메라') ─────────────────
// 월드 → 화면: sx = ox + (x − gx)·k, sy = 기준선 − (y − refY)·k·yExag. yExag 는 그림에만 — 물리 · 판정은 그대로.
function baseK(zone)
{
    const z = zoneInfo(DATA, zone).z;
    const cliffDrop = DATA.terrain?.cliffDrop ?? 1;
    const hv = z.kind === 'cliff' ? z.amp * (1 + cliffDrop) : 2 * z.amp;
    const capW = V.portrait ? CAM.capWPhone : CAM.capWPc;
    const floorW = V.portrait ? CAM.floorWPhone : CAM.floorWPc;
    const zH = CAM.zoneHFrac * V.H / (hv * V.yE);
    const zW = capW * V.W / z.wave;
    return Math.max(Math.min(zH, zW), floorW * V.W / z.wave);
}
function setK0(to)
{
    V.cam.k0From = V.cam.k0;
    V.cam.k0To = to;
    V.cam.k0T = 0;
}

function baseFrac()
{
    return V.portrait ? CAM.baseAtPhone : CAM.baseAtPc;
}

// 지면 중심선: 별 x 앞뒤 ±0.5 wave 의 지면 평균 (16 점)
function centerLine(game)
{
    const wave = zoneInfo(DATA, game.zone).z.wave;
    const n = CAM.baseSamples;
    let sum = 0;
    for (let i = 0; i < n; ++i) sum += groundY(game, game.x - wave * 0.5 + wave * (i + 0.5) / n);
    return sum / n;
}

function snapCamera()
{
    const game = V.game;
    const c = V.cam;
    c.k0 = c.k0From = c.k0To = baseK(game.zone);
    c.k0T = 1;
    c.k = c.k0;
    c.fx = V.portrait ? CAM.starXPhone : CAM.starXPc;
    c.refY = centerLine(game);
    c.base = baseFrac();
    c.lastX = game.x;
    if (V.scene === 'title' || V.game.zone === 1) setStageNow(stageOf(game.zone));
    setTransforms();
}
function setStageNow(i)
{
    const p = SKY[i];
    V.pal = { ...p };
    V.palFrom = p;
    V.palTo = p;
    V.palT = 1;
    V.stageFrom = i;
    V.stageTo = i;
}

function updateCamera(dt)
{
    const game = V.game;
    const c = V.cam;
    const { W, H } = V;
    const yE = V.yE;
    if (c.k0T < 1)
    {
        c.k0T = Math.min(1, c.k0T + dt / CAM.z0Time);
        c.k0 = c.k0From * Math.pow(c.k0To / c.k0From, ease.inOutSine(c.k0T));
    }
    // 공중 줌아웃: 높이를 화면 px(yExag 포함)로
    const gy = groundY(game, game.x);
    const hpx = Math.max(0, game.y - gy) * c.k0 * yE;
    const sp = Math.hypot(game.vx, game.vy) / DATA.maxSpeed;
    let z = clamp(0.5 * H / (0.5 * H + hpx), CAM.minZoom, 1) * (game.grounded ? 1 : lerp(1, CAM.speedZoom, clamp(sp, 0, 1)));
    if (c.liftT > 0)
    {
        z *= CAM.firstLiftMul;
        c.liftT -= dt;
    }
    const kt = c.k0 * z;
    const rate = kt < c.k ? CAM.outRate : game.grounded ? CAM.inRateGround : CAM.inRate;
    c.k += (kt - c.k) * (1 - Math.exp(-rate * dt));
    // 만들어 둔 지형 밖은 비추지 않는다
    const kn = game.knots;
    const fxBase = V.portrait ? CAM.starXPhone : CAM.starXPc;
    const fxT = fxBase + (sp >= CAM.lookAheadSpeed ? CAM.lookAhead : 0);
    c.fx += (fxT - c.fx) * (1 - Math.exp(-2 * dt));
    const ahead = kn[kn.length - 1].x - game.x;
    const behind = game.x - kn[0].x;
    if (ahead > 1) c.k = Math.max(c.k, (1 - c.fx) * W / ahead);
    if (behind > 1) c.k = Math.max(c.k, c.fx * W / behind);
    // 세로: 지면 중심선을 63%(폰) · 70%(PC) 에, k = 5/s 로 따라감
    c.refY += (centerLine(game) - c.refY) * (1 - Math.exp(-CAM.baseRate * dt));
    // 별이 화면 위 22% 보다 위로 가지 않게 — 기준선을 80% 까지 내리고, 그래도 넘으면 더 줌아웃
    const r = V.starR;
    const lift = Math.max(0, game.y - c.refY) * yE;
    const top = CAM.starTop * H + r * 2;
    const maxBase = CAM.baseMax * H;
    if (lift > 0 && maxBase - lift * c.k < top) c.k = Math.max(1e-3, (maxBase - top) / lift);
    const want = clamp((top + lift * c.k) / H, baseFrac(), CAM.baseMax);
    c.base = want;
    c.farU += (game.x - c.lastX) * c.k;
    c.lastX = game.x;
}

function setTransforms()
{
    const c = V.cam;
    const game = V.game;
    const { W, H, S } = V;
    let sx = 0;
    let sy = 0;
    if (V.shake.t < V.shake.d)
    {
        const a = V.shake.a * (1 - V.shake.t / V.shake.d);
        sx = (Math.random() * 2 - 1) * a;
        sy = (Math.random() * 2 - 1) * a;
    }
    const ox = W * c.fx + sx;
    V.groundAt = c.base;
    const oy = H * c.base + sy;
    const k = c.k;
    const ky = k * V.yE;
    const gx = game.x;
    const ry = c.refY;
    V.X = (x) => ox + (x - gx) * k;
    V.Y = (y) => oy + (ry - y) * ky;
    V.wx = (px) => gx + (px - ox) / k;
    V.ky = ky;
    V.xL = V.wx(-20);
    V.xR = V.wx(W + 20);
    V.zs = clamp(k / c.k0, 0.75, 1);
    // 별 화면 반지름: 폰 14px 안팎, 줌아웃해도 10px 아래로 안 간다
    V.starR = Math.max(10, S * 0.036 * V.zs);
    // 별 그림 중심 = 화면 경사(yExag 포함)의 법선 방향으로 r 만큼 위
    const sl = groundSlope(game, game.x) * V.yE;
    const n = Math.hypot(1, sl);
    V.star.vx = game.x - (sl / n) * V.starR / k;
    V.star.vy = game.y + (1 / n) * V.starR / ky;
    V.star.normalAng = -Math.atan(sl);
}

// 파티클 배율 (가로 px/m · 세로 px/m)
function KK()
{
    return { x: V.cam.k, y: V.cam.k * V.yE };
}

// ── 갱신 ─────────────────────────────────────────
// 데모 · autopilot = 화면 봇 (design.md '밸런스 목표'): 화면에 보이는 것만 본다.
//   지면: 별 아래가 내리막이면 누름. 공중: '떼면' 점이 금이 아니고 '누르면' 점이 금이면 누르고 닿을 때까지 둔다.
//   (덧붙임) '떼면' 점이 빨강이고 '누르면' 점이 빨강이 아니면 눌러서 피한다.
function demoPress(s)
{
    if (s.grounded)
    {
        V.demoHold = false;
        return slopeKind(s, s.x) === 'down';
    }
    if (V.demoHold) return true;
    const on = predictLanding(s, true);
    const off = predictLanding(s, false);
    if (on === null) return false;
    const offQ = off === null ? 'none' : off.quality;
    if ((on.quality === 'perfect' && offQ !== 'perfect') || (offQ === 'thud' && on.quality !== 'thud'))
    {
        V.demoHold = true;
        return true;
    }
    return false;
}

// R5-예고 두 점 + '떼면' 궤적 (코어 predictLanding 결과를 그대로 그린다)
function updatePrediction(dt)
{
    const game = V.game;
    const pr = V.pred;
    const show = game.grounded === false && game.alive && (V.scene === 'play' || V.scene === 'title');
    pr.on = show ? predictLanding(game, true) : null;
    pr.off = show ? predictLanding(game, false) : null;
    pr.path.length = 0;
    if (pr.off !== null)
    {
        // 같은 공중 물리(core/physics.airStep)로 0.1초마다 위치를 모은다 — 끝은 예고 점
        const b = { x: game.x, y: game.y, vx: game.vx, vy: game.vy };
        const zt = zoneTracker(game);   // (v1.4 R2) 예고와 같은 구간 상한
        const fd = DATA.fixedDt;
        const every = Math.max(1, Math.round(PATH_STEP / fd));
        pr.path.push(game.x, game.y);
        const n = Math.round(pr.off.t / fd);
        for (let i = 1; i < n; ++i)
        {
            airStep(DATA, game.updrafts, b, false, fd, zt.cap);
            zt.pass(b);
            if (i % every === 0) pr.path.push(b.x, b.y);
        }
        pr.path.push(pr.off.x, pr.off.y);
    }
    // 금으로 바뀌는 순간: 점 톡 + 금 고리 + 틱
    for (const key of ['on', 'off'])
    {
        const pp = V.predPop[key];
        const cur = pr[key];
        const q = cur === null ? '' : cur.quality;
        pp.t += dt;
        if (q === 'perfect' && pp.q !== 'perfect' && pp.q !== '' && V.wt - pp.last >= TICK_GAP)
        {
            pp.t = 0;
            pp.last = V.wt;
            if (V.scene === 'play') sfx.tick();
        }
        pp.q = q;
    }
}

function update(dt)
{
    V.t += dt;
    const game = V.game;
    const playing = V.scene === 'play' || V.scene === 'title';
    if (playing)
    {
        V.wt += dt;
        const p = V.scene === 'title' || V.auto ? demoPress(game) : V.press;
        V.heavyNow = p;
        const evs = step(game, dt, { press: p });
        if (V.scene === 'play')
        {
            onEvents(evs);
            if (game.alive === false)
            {
                V.scene = 'over';
                V.overT = 0;
                V.press = false;
                const sc = Math.floor(game.score);
                if (sc > V.best) { V.best = sc; V.newBest = true; saveBest(sc); }
            }
        }
        else if (game.alive === false)
        {
            newGame(game.seed + 1, 'title');
            return;
        }
    }
    else if (V.scene === 'over')
    {
        V.wt += dt;
        V.overT += dt;
        V.night = clamp(V.overT, 0, 1);
        V.coolT = V.night;
    }

    if (V.scene !== 'paused')
    {
        // 별 눌림 (80ms 눌림 · 120ms 폄)
        const st = V.star;
        const heavy = (V.scene === 'title' || V.auto ? V.heavyNow === true : V.press) && game.alive;
        st.press = heavy ? Math.min(1, st.press + dt / 0.08) : Math.max(0, st.press - dt / 0.12);
        // 공중 누름 기울기 (R4): '누르면' 점 화면 경사 쪽으로 150ms, 떼면 200ms 로 풀림
        const tiltOn = heavy && game.grounded === false && V.pred.on !== null;
        st.tiltW = tiltOn ? Math.min(1, st.tiltW + dt / 0.15) : Math.max(0, st.tiltW - dt / 0.2);
        if (tiltOn) st.tiltAng = clamp(-Math.atan(V.yE * groundSlope(game, V.pred.on.x)), -Math.PI / 3, Math.PI / 3);
        st.popT += dt;
        if (st.popKind === 'lift')
        {
            const u = st.popT;
            const s = u < 0.12 ? ease.outQuad(u / 0.12) : u < 0.34 ? 1 - ease.outBack((u - 0.12) / 0.22) : 0;
            st.popX = 1 + 0.15 * s;
            st.popY = 1 - 0.1 * s;
        }
        else if (st.popKind === 'thud')
        {
            const u = Math.min(1, st.popT / 0.18);
            const e = ease.outBack(u);
            st.popX = lerp(1.35, 1, e);
            st.popY = lerp(0.65, 1, e);
        }
        else
        {
            st.popX = 1;
            st.popY = 1;
        }

        // 하늘 단계
        if (V.palT < 1)
        {
            V.palT = Math.min(1, V.palT + dt / 1.2);
            V.pal = mixPal(V.palFrom, V.palTo, ease.inOutSine(V.palT));
        }
        let pal = V.pal;
        if (V.night > 0) pal = mixPal(V.pal, NIGHT, V.night);
        V.palShown = pal;

        // 해 위치
        const frac = clamp(game.daylight / DATA.daylightMax, 0, 1);
        if (V.sunTween !== null)
        {
            V.sunTween.t += dt;
            const u = Math.min(1, V.sunTween.t / 0.8);
            V.sunFrac = lerp(V.sunTween.from, frac, ease.outBack(u));
            if (u >= 1) V.sunTween = null;
        }
        else
        {
            V.sunFrac = frac;
        }

        // 흔들림 · 번쩍임 · 테두리
        V.shake.t += dt;
        V.flash = Math.max(0, V.flash - dt);
        V.speedBurst = Math.max(0, (V.speedBurst ?? 0) - dt);
        V.barPop = Math.max(0, V.barPop - dt);
        V.feverA = game.fever > 0 && V.scene === 'play' ? Math.min(1, V.feverA + dt / 0.15) : Math.max(0, V.feverA - dt / 0.3);
        const warn = V.scene === 'play' && game.daylight < DATA.duskWarn;
        if (warn)
        {
            const per = game.daylight < 5 ? 0.6 : 1.0;
            V.warnBeat -= dt;
            if (V.warnBeat <= 0)
            {
                V.warnBeat = per;
                sfx.warnBeat();
            }
            V.warnA = 0.5 - 0.5 * Math.cos(((V.t % per) / per) * Math.PI * 2);
        }
        else
        {
            V.warnBeat = 0;
            V.warnA = Math.max(0, V.warnA - dt * 2);
        }

        // 힌트
        const hintOn = V.scene === 'play' && V.hintOff === false && game.t < HINT_TIME;
        V.hintA = hintOn ? Math.min(1, V.hintA + dt / 0.3) : Math.max(0, V.hintA - dt / 0.3);

        updateFx(V.fx, dt);
        for (const f of V.texts)
        {
            f.t += dt;
            if (f.onEnd === 'bar' && f.t >= f.life) V.barPop = Math.max(V.barPop, 0.12);
            if (f.onEnd === 'barBig' && f.t >= f.life) V.barPop = 0.24;
            if (f.outT !== undefined) f.outT += dt;
        }
        V.texts = V.texts.filter((f) => f.t < f.life && (f.outT === undefined || f.outT < 0.12));
        // 막힌 쿵 다음 마루 ↓ — 별이 그 마루를 지나면 사라짐
        for (const h of V.peakHints) h.t += dt;
        V.peakHints = V.peakHints.filter((h) => game.x < h.x);

        for (const c of V.causes) c.t += dt;
        V.causes = V.causes.filter((c) => c.t < 0.5);
        for (const f of V.lineFx) f.t += dt;
        V.lineFx = V.lineFx.filter((f) => f.t < 0.7);
        V.reedKick.t += dt;

        updateCamera(dt);
        setTransforms();
        updatePrediction(dt);
        trailAndAmbient(dt);
    }
    else
    {
        setTransforms();
    }

    // 바람 소리
    if (V.scene === 'play')
    {
        setWind(true, Math.hypot(game.vx, game.vy) / DATA.maxSpeed, game.grounded === false);
    }
    else
    {
        setWind(false, 0, false);
    }
}

function trailAndAmbient(dt)
{
    const game = V.game;
    const k = V.cam.k;
    if (game.alive === false) return;
    V.trailT += dt;
    if (V.trailT >= TRAIL_STEP)
    {
        V.trailT = 0;
        V.trail.unshift({ x: V.star.vx, y: V.star.vy, air: game.grounded === false });
        if (V.trail.length > 14) V.trail.length = 14;
    }
    V.inMire = game.grounded && game.mires.some((m) => game.x >= m.x0 && game.x <= m.x1);
    V.inUpdraft = game.grounded === false && game.pressing === false && game.updrafts.some((u) => game.x >= u.x0 && game.x <= u.x1);
    V.inColumn = game.updrafts.some((u) => game.x >= u.x0 && game.x <= u.x1);   // style v2.2: 공중 · 지면 모두 별 둘레 상승 줄
    const ratio = Math.hypot(game.vx, game.vy) / DATA.maxSpeed;
    // 모래 꼬리 — 빠르면 40ms, 느려도(쿵 뒤) 80ms 마다 하나는 늘 (style.md v2, T-10 ②)
    if (game.grounded && ratio > 0)
    {
        V.sandT += dt;
        const fast = ratio > 0.55;
        if (V.sandT >= (fast ? 0.04 : 0.08))
        {
            V.sandT = 0;
            if (fast) burst(V.fx, KK(), 1, { x: game.x, y: game.y, speed: [40, 90], angle: [Math.PI * 0.6, Math.PI * 0.9], life: 0.35, r: [1.5, 2.5], color: [C.sand, C.gold], grav: 300 });
            else burst(V.fx, KK(), 1, { x: game.x, y: game.y, speed: [30, 70], angle: [Math.PI * 0.6, Math.PI * 0.85], life: 0.45, r: [1.5, 2.5], color: C.sand, alpha: 0.6, grav: 200 });
        }
    }
    // 불티
    if (game.fever > 0)
    {
        V.emberT += dt;
        if (V.emberT >= 0.05)
        {
            V.emberT = 0;
            burst(V.fx, KK(), 2, { x: V.star.vx, y: V.star.vy, speed: [40, 120], angle: [Math.PI * 0.4, Math.PI * 1.1], life: 0.5, r: [1.5, 3], color: [C.fire1, C.fire2, C.fire3], grav: -80 });
        }
    }
}

// ── 그리기 ───────────────────────────────────────
function draw()
{
    g.setTransform(V.DPR, 0, 0, V.DPR, 0, 0);
    drawWorld(g, V);
    drawOverlay(g, V);
    if (V.scene === 'title')
    {
        drawTitle(g, V);
        return;
    }
    // style.md v2.2 그리는 순서: 세계 → 불씨 테두리 막 → 사건 글자 · 배너 → HUD (날아가는 '+N초' 는 HUD 위)
    drawTexts(g, V, 'event');
    if (V.scene !== 'over' || V.overT < 1) drawHud(g, V);
    drawTexts(g, V, 'hud');
    if (V.scene === 'paused') drawPaused(g, V);
    if (V.scene === 'over') drawOver(g, V);
}

// ── 루프 ─────────────────────────────────────────
let last = performance.now();
function frame(now)
{
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
}

// ── 테스트 고리 ───────────────────────────────────
window.__game = {
    state: () => ({
        scene: V.scene,
        score: Math.floor(V.game.score),
        level: V.game.zone,
        alive: V.game.alive,
        elapsed: V.game.t,
        distance: V.game.distance,
        daylight: V.game.daylight,
        streak: V.game.streak,
        fever: V.game.fever,
        grounded: V.game.grounded,
        pressing: V.game.pressing,
        seed: V.game.seed,
        muted: isMuted(),
    }),
    seed: (n) =>
    {
        seedNext = n >>> 0;
        if (V.scene === 'title' || V.scene === 'over') pendingSeed = seedNext;
        else newGame(seedNext, 'play');
    },
    core: () => V.game,
    // QA · 스크린샷용: 플레이 중 데모 조종을 켠다/끈다
    autopilot: (on = true) => { V.auto = on === true; },
    zone: () => zoneInfo(DATA, V.game.zone),
    // 스크린샷 · 측정용: 지금 카메라 (가로 px/m · 세로 px/m(yExag 포함) · 화면)
    view: () => ({ k: V.cam.k, ky: V.ky, k0: V.cam.k0, yExag: V.yE, base: V.cam.base, W: V.W, H: V.H }),
    // QA 용: 입력 없이 코어를 sec 초 빨리 돌린다 (auto=true 면 데모 조종)
    fastForward: (sec, auto = false) =>
    {
        if (V.scene !== 'play') return window.__game.state();
        const dt = 1 / 60;
        for (let t = 0; t < sec && V.game.alive; t += dt)
        {
            onEvents(step(V.game, dt, { press: auto ? demoPress(V.game) : false }));
            // 화면 글자 · 셰브론도 같은 시간만큼 흘린다 (빨리 돌린 뒤 지난 글자가 쌓여 보이지 않게)
            for (const f of V.texts)
            {
                f.t += dt;
                if (f.outT !== undefined) f.outT += dt;
            }
            V.texts = V.texts.filter((f) => f.t < f.life && (f.outT === undefined || f.outT < 0.12));
            for (const h of V.peakHints) h.t += dt;
            V.peakHints = V.peakHints.filter((h) => V.game.x < h.x);
        }
        update(0);
        return window.__game.state();
    },
};

resize();
V.best = loadBest();
newGame(seedNext, 'title');
requestAnimationFrame((t) => { last = t; frame(t); });
