// 기능 : 진입점 — 캔버스 크기 · DPR, 입력(터치 · 마우스 · 키보드) → 코어 input, 코어 사건 → 효과 · 소리, 최고 점수, 테스트 고리
import { DATA } from '../data.js';
import { createGame } from './core/game.js';
import { makeLayout, toField, drawFrame, BALL_COL, COL, ALERT_IN, ALERT_HOLD, ALERT_OUT } from './render.js';
import { BOSS_NAME, TRAIT_NOTE, traitsOpening } from './text.js';
import { unlockAudio, toggleMute, isMuted, sfx, suspendAudio } from './audio.js';

const ID = '2026-12-08-ricochet-siege';
const BEST_KEY = `${ID}:best`;
const D = DATA;

function loadBest()
{
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
}
function saveBest(n)
{
    try { if (n > loadBest()) localStorage.setItem(BEST_KEY, String(n)); } catch (e) { /* 저장 못 해도 된다 */ }
}

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
let L = null;

function resize()
{
    const W = window.innerWidth;
    const H = window.innerHeight;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    L = makeLayout(D, W, H);
}
window.addEventListener('resize', resize);
resize();

let game = createGame(D, (Date.now() % 100000) + 1, { best: loadBest() });

// ── 입력 → 다음 step 의 input ────────────────────
const pending = { aim: null, down: false, released: false, tap: null, pick: null, pause: false };
let pointer = null; // { id, x0, y0, t0, scene, startAngle, angle, abs, moved }
let keyAngle = null;
const keys = new Set();
// T-08 조준: 마당을 누르면 그 점을 향하고(투석대 둘레 aimNearR 안 · 경계선 아래는 지금 각도 그대로),
// 그다음 끌기는 '상대 끌기' — 손가락 가로 이동만큼 각도가 돈다. 그래서 엄지를 아래로 내려 목표를 가리지 않고 미세 조정한다.
const AIM_NEAR = D.aimNearR;                // 논리 px (T-21)
const DRAG_DEG = D.aimDragDegPerPx;         // 화면 px 당 도 (T-21)
const TAP_MOVE = 8;                         // 화면 px: 이보다 덜 움직이고 떼면 탭
const TAP_TIME = 250;                       // ms

function inCircle(b, x, y) { return Math.hypot(x - b.x, y - b.y) <= b.r + 6; }
function inRect(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
const clampAngle = (a) => Math.max(D.minAngle, Math.min(180 - D.minAngle, a));
function angleTo(f)
{
    return clampAngle(Math.atan2(D.launcherY - f.y, f.x - D.fieldW / 2) * 180 / Math.PI);
}
// 투석대에서 멀고 경계선 위(마당 안)를 누르면 그 점으로 바로 겨눈다
function absoluteOk(f)
{
    return f.y < D.lineY && Math.hypot(f.x - D.fieldW / 2, f.y - D.launcherY) > AIM_NEAR;
}

function onDown(e)
{
    e.preventDefault();
    unlockAudio();
    const x = e.clientX;
    const y = e.clientY;
    const st = game.state();
    // 위 띠 버튼
    if (inCircle(L.btnMute, x, y) && st.scene !== 'over' && st.scene !== 'levelup')
    {
        toggleMute(); sfx.ui();
        return;
    }
    if (st.scene === 'paused' && inCircle(L.btnMuteBig, x, y))
    {
        toggleMute(); sfx.ui();
        return;
    }
    if (inCircle(L.btnPause, x, y) && (st.scene === 'play' || st.scene === 'paused'))
    {
        if (st.scene === 'play') pending.pause = true;
        else pending.tap = { x: 0, y: 0 };
        return;
    }
    if (pointer !== null) return;
    canvas.setPointerCapture?.(e.pointerId);
    pointer = { id: e.pointerId, x0: x, y0: y, t0: performance.now(), scene: st.scene, startAngle: st.aimAngle, angle: st.aimAngle, abs: false, moved: false };
    if (st.scene === 'play')
    {
        keyAngle = null;
        const f = toField(L, x, y);
        if (absoluteOk(f))
        {
            pointer.startAngle = angleTo(f);
            pointer.abs = true;
        }
        pointer.angle = pointer.startAngle;
        pending.down = true;
        pending.aim = aimPoint(pointer.angle);
        view.pullGlow = 1;
        sfx.pull();
    }
}

function onMove(e)
{
    if (pointer === null || e.pointerId !== pointer.id) return;
    e.preventDefault();
    if (pointer.scene === 'play')
    {
        const dx = e.clientX - pointer.x0;
        if (Math.hypot(dx, e.clientY - pointer.y0) >= TAP_MOVE) pointer.moved = true;
        pointer.angle = clampAngle(pointer.startAngle - dx * DRAG_DEG);
        pending.down = true;
        pending.aim = aimPoint(pointer.angle);
    }
}

function onUp(e)
{
    if (pointer === null || e.pointerId !== pointer.id) return;
    e.preventDefault();
    const p = pointer;
    pointer = null;
    const x = e.clientX;
    const y = e.clientY;
    const st = game.state();
    pending.down = false;
    if (st.scene === 'levelup')
    {
        // 레벨업 전에 누르기 시작한 손은 카드로 쓰지 않는다 (R21)
        if (p.scene !== 'levelup') return;
        const i = L.cards.findIndex((r) => inRect(r, x, y));
        if (i >= 0) pending.pick = i;
        return;
    }
    if (st.scene === 'play')
    {
        if (p.scene !== 'play') return; // 멈춤 · 시작에서 누른 손
        const quick = p.moved === false && performance.now() - p.t0 < TAP_TIME;
        if (quick && p.abs)
        {
            pending.tap = toField(L, x, y); // R3 짧은 탭 = 그 점으로 발사
            return;
        }
        pending.aim = aimPoint(p.angle);
        pending.released = true;
        return;
    }
    // title · paused · over: 탭
    pending.tap = toField(L, x, y);
}

function onCancel(e)
{
    if (pointer !== null && e.pointerId === pointer.id)
    {
        pointer = null;
        pending.down = false;
    }
}

canvas.addEventListener('pointerdown', onDown);
canvas.addEventListener('pointermove', onMove);
canvas.addEventListener('pointerup', onUp);
canvas.addEventListener('pointercancel', onCancel);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) =>
{
    unlockAudio();
    const st = game.state();
    const k = e.code;
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(k)) e.preventDefault();
    if (e.repeat === true) { keys.add(k); return; }
    keys.add(k);
    if (k === 'KeyM') { toggleMute(); return; }
    if (k === 'KeyP' || k === 'Escape')
    {
        if (st.scene === 'play' || st.scene === 'levelup') pending.pause = true;
        else if (st.scene === 'paused') pending.tap = { x: 0, y: 0 };
        return;
    }
    if (st.scene === 'levelup')
    {
        if (k === 'Digit1' || k === 'Numpad1') pending.pick = 0;
        if (k === 'Digit2' || k === 'Numpad2') pending.pick = 1;
        if (k === 'Digit3' || k === 'Numpad3') pending.pick = 2;
        return;
    }
    if (k === 'Space' || k === 'Enter')
    {
        if (st.scene === 'play') { if (k === 'Space') { pending.aim = aimPoint(keyAngle ?? st.aimAngle); pending.released = true; } }
        else pending.tap = { x: 0, y: 0 };
    }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

function aimPoint(angleDeg)
{
    const a = (angleDeg * Math.PI) / 180;
    return { x: D.fieldW / 2 + Math.cos(a) * 200, y: D.launcherY - Math.sin(a) * 200 };
}

// R31 탭이 숨으면 멈춤
document.addEventListener('visibilitychange', () =>
{
    if (document.hidden)
    {
        const sc = game.state().scene;
        if (sc === 'play' || sc === 'levelup') pending.pause = true;
        suspendAudio(true);
    }
    else suspendAudio(false);
});

// ── 보기 상태 (효과) ─────────────────────────────
const view = {
    time: 0, calm: 0, shakeX: 0, shakeY: 0, shake: { amp: 0, t: 0, dur: 0, vertical: false, horizontal: false },
    fx: [], trails: new Map(), kick: 0, redFlash: 0, whiteFlash: 0, dangerFlash: 0,
    cardAge: 0, shownScore: 0, muted: isMuted(), keyAim: false, slow: 0, hitstop: 0, lastHitstop: -1,
    heartBreak: [], xpSweep: 0, pickFly: null, slotGlow: 0, fade: 0, pullGlow: 0,
    // style.md v2 자리 A 알림 띠 · 자리 B 성벽 알약
    alert: null, alerts: [], barIn: 1, pillL: null, pillR: null, pillHide: 1, volleyBest: 0, volleyDanger: 0,
    pillFit: { L: 0, R: 0, layout: null }, // v4 ⑥ 알약 글자 단계 — 판 · 화면 크기마다 한 번 정하면 유지
    bossPulse: 0, bossPlate: null, slotSpin: null,
    // v4 ① 충격파: 물결 · 띠 비움 빛 · 성벽 틈 빛 · 밀린 돌 오프셋 (id → { dy, t })
    shock: null, shockOff: new Map(),
    // v4 ② 위험 띠 경고: on(문턱 위) · t(맥박 시계) · fade(꺼짐 200ms) · bump(숫자 바뀜) · count
    warn: { on: false, t: 0, a: 0, count: 0, bump: 1, shown: 0 },
    flashAt: new Map(), frostAt: new Map(),
    // 흰 덮개: 구슬 직접 맞힘, 50ms, 같은 돌 120ms 에 1번 (그 밖에는 반드시 0)
    flashOf(id) { const t0 = this.flashAt.get(id); if (t0 === undefined) return 0; const t = this.time - t0; return t >= 0 && t < 0.05 ? 1 : 0; },
    frostAge(id) { const t0 = this.frostAt.get(id); return t0 === undefined ? 1 : this.time - t0; },
};

function shake(amp, dur, vertical = false, horizontal = false)
{
    // 겹치지 않고 가장 센 것 하나 (style.md 최대 10px)
    const left = view.shake.dur - view.shake.t;
    if (left > 0 && view.shake.amp >= amp) return;
    view.shake = { amp: Math.min(10, amp), t: 0, dur, vertical, horizontal };
}

function hitstop(sec)
{
    // 히트스톱: 0.3초에 한 번까지 (연속 연쇄에 끌려 느려지지 않게)
    if (view.time - view.lastHitstop < 0.3) return;
    view.lastHitstop = view.time;
    view.hitstop = Math.max(view.hitstop, sec);
}

function addFx(f)
{
    f.t = 0;
    f.dur = Math.min(f.dur, D.fxMaxTime);
    view.fx.push(f);
    if (view.fx.length > D.fxMax) view.fx.splice(0, view.fx.length - D.fxMax);
}

// 알림 띠 (style.md v4 ④): 화면 1개 + 기다림 최대 4개. 차례 거인 등장 > 처치 > 단계 > 새 돌, 같은 차례는 온 순서.
// 넘치면 오래된 단계 알림부터 버린다. 새 돌 알림은 버리지 않는다(유지 시간을 줄여 빨리 넘긴다).
// 거인 등장은 떠 있는 단계 · 새 돌 알림을 100ms 에 걷고 끼어든다(걷힌 것은 거인 다음 자리로, 유지 시간 처음부터).
const ALERT_RANK = { boss: 0, kill: 1, stage: 2, trait: 3, other: 1 };
const ALERT_MAX_WAIT = 4;
const ALERT_GAP = 0.12;
function pushAlert(text, color, front = false, kind = front ? 'boss' : 'other', extra = {})
{
    const a = { text, color, t: 0, kind, hold: ALERT_HOLD, parts: null, ...extra };
    const cur = view.alert;
    if (cur === null) { view.alert = a; return; }
    if (kind === 'boss' && (cur.kind === 'stage' || cur.kind === 'trait') && cur.cut === undefined)
    {
        cur.cut = 0; // 100ms 에 걷힘 → updateView 가 거인 등장을 띄우고 cur 를 그 뒤에 되돌린다
    }
    const r = ALERT_RANK[kind] ?? 1;
    let at = view.alerts.length;
    for (let i = 0; i < view.alerts.length; ++i)
    {
        if ((ALERT_RANK[view.alerts[i].kind] ?? 1) > r) { at = i; break; }
    }
    view.alerts.splice(at, 0, a);
    while (view.alerts.length > ALERT_MAX_WAIT)
    {
        const i = view.alerts.findIndex((x) => x.kind === 'stage');
        if (i >= 0) { view.alerts.splice(i, 1); continue; }
        const j = view.alerts.findIndex((x) => x.kind !== 'trait' && x.kind !== 'boss');
        if (j >= 0) { view.alerts.splice(j, 1); continue; }
        break; // 새 돌 · 거인만 남음 — 버리지 않고 유지를 줄인다
    }
}

function alertHold(a)
{
    if (a.kind !== 'trait') return ALERT_HOLD;
    if (view.alerts.length >= ALERT_MAX_WAIT) return 1.2;
    return view.alerts.some((x) => x.kind === 'trait') ? 1.8 : 2.4;
}

function tickAlert(dt)
{
    const a = view.alert;
    if (a === null) return;
    if (a.cut !== undefined)
    {
        a.cut += dt;
        if (a.cut >= 0.1)
        {
            delete a.cut;
            a.t = 0;
            const bi = view.alerts.findIndex((x) => x.kind === 'boss');
            const boss = bi >= 0 ? view.alerts.splice(bi, 1)[0] : null;
            if (boss !== null) { view.alert = boss; view.alerts.unshift(a); }
        }
        return;
    }
    a.t += dt;
    a.hold = alertHold(a);
    if (a.t >= ALERT_IN + a.hold + ALERT_OUT)
    {
        const next = view.alerts.shift() ?? null;
        if (next !== null) next.t = -ALERT_GAP; // 120ms 빈틈 — 단계 표시 · 막대는 돌려놓지 않는다
        view.alert = next;
    }
}

// 성벽 알약: 오브젝트 하나 — 값이 바뀌면 글만 바꾸고 튕김
function setPill(side, text, color, short = text)
{
    const key = side === 'L' ? 'pillL' : 'pillR';
    const p = view[key];
    if (p !== null && p.t < 1.3)
    {
        if (p.text !== text) { p.text = text; p.bounce = 0; }
        p.short = short;
        p.color = color;
        p.t = Math.min(p.t, 0.15);
    }
    else view[key] = { text, short, color, t: 0, bounce: 1 };
    view.pillHide = 1;
}

const fmtNum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const TRAIT_COL = {
    plain: ['#3E5446', '#5E7A5A'], armored: ['#4A4F5C', '#6A7080'], splitter: ['#5B4636', '#7A6048'],
    slider: ['#2F5560', '#467683'], shielded: ['#44405E', '#5E5A80'], gold: ['#F2B63C', '#FFD97A'], keystone: ['#5E3340', '#FFD6B0'],
};
const BOSS_COL = { 1: '#6A7080', 2: '#467683', 3: '#5E5A80' };

function slotScreenX(i)
{
    const size = 40;
    const gap = 8;
    const total = D.maxSlots * size + (D.maxSlots - 1) * gap;
    return L.W / 2 - total / 2 + i * (size + gap) + size / 2;
}

function handleEvents(evs, st)
{
    let killSound = false;
    let hitSound = false;
    const C = D.fieldW / D.cols;
    for (const ev of evs)
    {
        switch (ev.type)
        {
        case 'fire':
            view.kick = 1;
            sfx.fire(ev.n);
            if (ev.n === 0)
            {
                addFx({ type: 'ring', x: ev.x, y: ev.y - 10, r0: 10, r1: 20, color: '#F4E9C8', dur: 0.12 });
                view.volleyBest = 0; // 알약은 '이번 줄 쏘기' 기준
                view.volleyDanger = 0;
            }
            break;
        case 'wall':
            if (view.fx.length < D.fxMax - 4) addFx({ type: 'wall', x: ev.x, y: ev.y, horiz: ev.y === 0, color: BALL_COL[ev.kind]?.[0] ?? '#F4E9C8', dur: 0.1 });
            sfx.wall();
            break;
        case 'hit':
            if (ev.direct === true)
            {
                const last = view.flashAt.get(ev.id);
                if (last === undefined || view.time - last >= 0.12) view.flashAt.set(ev.id, view.time);
            }
            if (hitSound === false) { sfx.hit(ev.hp / Math.max(1, ev.maxHp)); hitSound = true; }
            break;
        case 'kill':
        {
            const [c1, c2] = TRAIT_COL[ev.trait] ?? TRAIT_COL.plain;
            const n = view.fx.length > D.fxMax * 0.75 ? 3 : 5; // 많을 때는 조각을 줄인다
            for (let i = 0; i < n; ++i)
            {
                const a = Math.random() * Math.PI * 2;
                const sp = 60 + Math.random() * 90;
                addFx({ type: 'shard', x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, rot: a, vr: (Math.random() - 0.5) * 12, size: 4 + Math.random() * 3, color: i % 2 === 0 ? c1 : c2, dur: 0.35 });
            }
            if (ev.danger === true)
            {
                const sm = ev.small === true ? 0.8 : 1;
                addFx({ type: 'goldRing', x: ev.x, y: ev.y, w: (C - D.brickGap) * sm, h: (D.rowH - D.brickGap) * sm, dur: 0.2 });
            }
            shake(1.5, 0.08);
            view.flashAt.delete(ev.id); view.frostAt.delete(ev.id);
            if (killSound === false) { sfx.kill(ev.kills); killSound = true; }
            break;
        }
        case 'crush':
            for (let i = 0; i < 3; ++i)
            {
                const a = Math.PI * (0.15 + 0.7 * Math.random());
                addFx({ type: 'shard', x: ev.x, y: ev.y, vx: Math.cos(a) * 70 * (i - 1), vy: -40 - Math.random() * 40, rot: a, vr: 8, size: 4, color: (TRAIT_COL[ev.trait] ?? TRAIT_COL.plain)[0], dur: 0.3 });
            }
            sfx.crush();
            break;
        case 'danger':
            // 마당 안 "×2" 글자는 없다 — 금 고리(kill) + 위험 띠 번쩍 + 오른쪽 알약
            view.dangerFlash = 1;
            view.volleyDanger += 1;
            setPill('R', `아슬아슬 ×${ev.mul} · ${view.volleyDanger}개`, COL.gold, `×${ev.mul} · ${view.volleyDanger}개`);
            sfx.danger();
            break;
        case 'combo':
        {
            // R35 연쇄 — 마당 안 글자 없음: 구슬 꼬리 금색(그림) + 왼쪽 알약 "한 발 N개 · ×배율" (이번 줄 쏘기에서 가장 큰 kills)
            if (ev.kills > view.volleyBest)
            {
                view.volleyBest = ev.kills;
                const mulTxt = Number.isInteger(ev.mul) ? String(ev.mul) : String(Math.round(ev.mul * 100) / 100);
                setPill('L', `한 발 ${ev.kills}개 · ×${mulTxt}`, ev.mul >= D.comboMax ? COL.gold : COL.light, `${ev.kills}개 · ×${mulTxt}`);
            }
            sfx.combo(ev.kills);
            shake(Math.min(3, 1.5 + (ev.kills - D.comboShowFrom) * 0.5), 0.1);
            hitstop(0.04);
            break;
        }
        case 'multi':
            if (ev.n === 4 || ev.n % 4 === 0) shake(3, 0.12);
            break;
        case 'burn':
            sfx.burn();
            break;
        case 'frost':
        {
            const t0 = view.frostAt.get(ev.id);
            if (t0 === undefined || view.time - t0 > 1) view.frostAt.set(ev.id, view.time);
            sfx.frost();
            break;
        }
        case 'chain':
        {
            const j = Array.from({ length: 9 }, () => (Math.random() - 0.5) * 12);
            addFx({ type: 'line', x1: ev.x1, y1: ev.y1, x2: ev.x2, y2: ev.y2, j, color: '#B48CFF', dur: 0.12 });
            sfx.chain();
            break;
        }
        case 'blast':
            addFx({ type: 'ring', x: ev.x, y: ev.y, r0: 2, r1: ev.r, color: ev.kind === 'steam' ? '#E6F7FF' : '#FF8A3D', dur: 0.22 });
            shake(2, 0.1);
            sfx.blast();
            break;
        case 'keystone':
            // R41 줄 가로 빛줄 200ms + 흔들림 2px 100ms (가로만)
            addFx({ type: 'keyLine', x: ev.x, y: ev.y, W: D.fieldW, rowH: D.rowH, dur: 0.2 });
            shake(2, 0.1, false, true);
            sfx.keystone();
            break;
        case 'pillar':
            // R40 칸 세로 기둥 빛 200ms + 서리 조각 4개
            addFx({ type: 'pillarCol', x: ev.x, C, y0: (L.top - L.oy) / L.s, y1: D.lineY, dur: 0.2 });
            for (let i = 0; i < 4; ++i)
            {
                addFx({ type: 'shard', x: ev.x, y: ev.y, vx: (Math.random() - 0.5) * 40, vy: (i % 2 === 0 ? -1 : 1) * (60 + Math.random() * 40), rot: i, vr: 6, size: 3 + Math.random() * 2, color: '#E6F7FF', dur: 0.2 });
            }
            sfx.pillar();
            break;
        case 'shieldBlock':
            for (let i = 0; i < 3; ++i)
            {
                const a = -Math.PI / 2 + (i - 1) * 0.6;
                addFx({ type: 'spark', x: ev.x, y: ev.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, color: '#C9D3E6', dur: 0.15 });
            }
            sfx.block();
            break;
        case 'shock':
        {
            // R42 성벽 충격파 (style v4 ①)
            const color = ev.cause === 'bossKill' ? COL.gold : COL.light;
            view.shock = { t: 0, color, cause: ev.cause };
            let dust = 0;
            for (const o of ev.ids ?? [])
            {
                view.shockOff.set(o.id, { dy: o.dy, t: 0 });
                if (dust < 8 && view.fx.length < D.fxMax - 6)
                {
                    const e = st.enemies.find((x) => x.id === o.id);
                    if (e !== undefined && e.y + e.h + o.dy > 0)
                    {
                        ++dust;
                        for (let i = 0; i < 3; ++i)
                        {
                            addFx({ type: 'dust', x: e.x + e.w * (0.25 + 0.25 * i), y: e.y + e.h + o.dy, vy: 50, size: 3 + (i % 2), color, dur: 0.2 });
                        }
                    }
                }
            }
            shake(3, 0.15, true);
            sfx.shock(ev.cause);
            break;
        }
        case 'dangerWarn':
            // R43 위험 띠 경고: 맥박은 dangerCount 가 문턱 아래로 갈 때까지 (updateView)
            view.warn.t = 0;
            sfx.heartbeat();
            break;
        case 'traitNew':
        {
            // R44 새 돌 알림 한 줄 + 그 돌 고리
            const note = TRAIT_NOTE[ev.trait];
            if (note !== undefined)
            {
                pushAlert(`${note[0]} — ${note[1]}`, '#9FE3F0', false, 'trait', {
                    parts: [{ text: note[0], color: '#9FE3F0' }, { text: ` — ${note[1]}`, color: COL.text }],
                    sizes: [16, 15, 14], drop: true, ringId: ev.id,
                });
            }
            sfx.traitNew();
            break;
        }
        case 'goldEscape':
            addFx({ type: 'rise', x: ev.x, y: ev.y, color: '#F2B63C', dur: 0.4 });
            sfx.escape();
            break;
        case 'heart':
        {
            view.redFlash = 1;
            shake(8, 0.25);
            sfx.heart();
            const n = Math.max(1, ev.n ?? 1);
            for (let i = 0; i < n; ++i) view.heartBreak.push({ i: ev.hearts + i, t: 0 });
            hitstop(0.06);
            navigator.vibrate?.(60);
            break;
        }
        case 'bossWarn':
            view.bossPlate = { t: 0, n: ev.n, out: 0, flash: 0 };
            sfx.warn();
            break;
        case 'bossCrash':
            // R24 거인이 성벽에 닿음: 가장 큰 흔들림 + 판 번쩍 + 무거운 소리
            shake(10, 0.4);
            if (view.bossPlate !== null) { view.bossPlate.flash = 1; view.bossPlate.out = 0.0001; }
            for (let i = 0; i < 8; ++i)
            {
                const a = -Math.PI * (0.1 + 0.8 * Math.random());
                addFx({ type: 'shard', x: ev.x + (Math.random() - 0.5) * 120, y: D.lineY, vx: Math.cos(a) * 90, vy: Math.sin(a) * 120, rot: a, vr: 8, size: 5 + Math.random() * 4, color: '#55607A', dur: 0.4 });
            }
            sfx.crash();
            navigator.vibrate?.(150);
            break;
        case 'levelup':
            view.cardAge = 0;
            view.xpSweep = 1;
            sfx.levelup();
            break;
        case 'pick':
        {
            const r = L.cards[ev.index];
            const card = ev.card;
            let si = st.slots.findIndex((x) => x.kind === card.kind);
            if (card.type === 'reforge') si = card.slot;
            if (r !== undefined) view.pickFly = { ...r, t: 0, card, tx: si >= 0 ? slotScreenX(si) : L.W / 2 };
            if (card.type === 'reforge')
            {
                view.slotSpin = { i: card.slot, t: -0.35, from: card.from }; // 아이콘이 날아와 닿은 뒤 돈다
                sfx.reforge();
            }
            else sfx.pick();
            break;
        }
        case 'boss':
            pushAlert(`거인이 온다 · ${BOSS_NAME[ev.stage] ?? '거인'}`, COL.danger, true);
            view.bossPulse = 0.6;
            view.bossPlate = null;
            shake(4, 0.6, true);
            sfx.boss();
            break;
        case 'bossHit':
            if (hitSound === false) { sfx.bossHit(); hitSound = true; }
            break;
        case 'bossKill':
            for (let i = 0; i < 12; ++i)
            {
                const a = Math.random() * Math.PI * 2;
                const sp = 80 + Math.random() * 120;
                addFx({ type: 'shard', x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: a, vr: 6, size: 8 + Math.random() * 6, color: BOSS_COL[ev.stage] ?? '#6A7080', dur: 0.6 });
            }
            view.whiteFlash = 1;
            view.slow = 0.3;
            view.bossPlate = null;
            shake(10, 0.3);
            sfx.bossKill();
            // R36 알림 띠 (마당 안 글자 없음)
            if (ev.fast > 0)
            {
                pushAlert(`빠른 처치 +${fmtNum(ev.fast)} · ${ev.time.toFixed(1)}초`, COL.gold, false, 'kill');
                sfx.fast();
            }
            else pushAlert(`거인 처치 · ${ev.time.toFixed(1)}초`, COL.light, false, 'kill');
            if (ev.stage < 3)
            {
                // R44 단계 알림에 새 성질 이름 ("2단계 · 쪼개짐 · 미끄럼 · 심지")
                const names = traitsOpening(D, ev.stage + 1);
                const head = `${ev.stage + 1}단계`;
                const parts = [{ text: head, color: COL.light }];
                if (names.length > 0) parts.push({ text: ` · ${names.join(' · ')}`, color: '#9FE3F0' });
                pushAlert(parts.map((x) => x.text).join(''), COL.light, false, 'stage', { parts, sizes: [20, 18, 16] });
            }
            navigator.vibrate?.(120);
            break;
        case 'win': sfx.win(); saveBest(st.score); break;
        case 'lose': sfx.lose(); saveBest(st.score); break;
        case 'start':
            view.shownScore = 0; view.trails.clear(); view.fx = [];
            view.fade = 1; view.heartBreak = []; view.alert = null; view.alerts = [];
            view.pillL = null; view.pillR = null; view.bossPlate = null; view.slotSpin = null;
            view.shock = null; view.shockOff.clear(); view.pillFit = { L: 0, R: 0, layout: null }; view.warn = { on: false, t: 0, a: 0, count: 0, bump: 1, shown: 0 };
            view.flashAt.clear(); view.frostAt.clear();
            sfx.ui();
            break;
        case 'pause': sfx.ui(); break;
        case 'resume': sfx.ui(); break;
        default: break;
        }
    }
}

function updateView(dt, st, running)
{
    view.time += dt;
    if (running) view.calm += dt; // 멈춤 중에는 맥박 · 안개도 멈춘다
    if (st.scene === 'levelup') view.cardAge += dt;
    view.kick = Math.max(0, view.kick - dt / 0.12);
    view.redFlash = Math.max(0, view.redFlash - dt / 0.2);
    view.whiteFlash = Math.max(0, view.whiteFlash - dt / 0.1);
    view.dangerFlash = Math.max(0, view.dangerFlash - dt / 0.12);
    view.xpSweep = Math.max(0, view.xpSweep - dt / 0.25);
    view.slotGlow = Math.max(0, view.slotGlow - dt / 0.2);
    view.fade = Math.max(0, view.fade - dt / 0.2);
    view.pullGlow = Math.max(0, view.pullGlow - dt / 0.12);
    for (const h of view.heartBreak) h.t += dt;
    view.heartBreak = view.heartBreak.filter((h) => h.t < 0.3);
    if (view.pickFly !== null)
    {
        view.pickFly.t += dt;
        if (view.pickFly.t >= 0.35) { view.pickFly = null; view.slotGlow = 1; }
    }
    if (view.slotSpin !== null) { view.slotSpin.t += dt; if (view.slotSpin.t >= 0.3) view.slotSpin = null; }
    // 알림 띠: 레벨업 · 멈춤 동안 시간이 멈춘다
    if (view.alert !== null && st.scene !== 'levelup' && st.scene !== 'paused') tickAlert(dt);
    // T-35: 단계 표시 · 막대는 알림이 다 사라진 뒤 0 부터 150ms 에 돌아온다
    if (view.alert !== null) view.barIn = 0; else view.barIn = Math.min(1, view.barIn + dt);
    // v4 ① 충격파 · 밀린 돌 오프셋 (멈춤 · 레벨업 중에는 멈춘다)
    if (running)
    {
        if (view.shock !== null) { view.shock.t += dt; if (view.shock.t >= 0.3) view.shock = null; }
        for (const [id, o] of view.shockOff) { o.t += dt; if (o.t >= 0.18) view.shockOff.delete(id); }
    }
    // v4 ② 위험 띠 경고: 문턱 위면 켜고, 아래로 가면 200ms 에 끈다
    const w = view.warn;
    const warnOn = (st.scene === 'play' || st.scene === 'paused' || st.scene === 'levelup') && (st.dangerCount ?? 0) >= D.dangerWarnCount;
    if (warnOn)
    {
        if (w.on === false) { w.on = true; w.t = 0; w.shown = 0; }
        if (w.count !== st.dangerCount) { if (w.count > 0) w.bump = 0; w.count = st.dangerCount; }
        w.a = 1;
    }
    else
    {
        w.on = false;
        w.a = Math.max(0, w.a - dt / 0.2);
    }
    if (running) { w.t += dt; w.shown += dt; w.bump = Math.min(1, w.bump + dt / 0.12); }
    // 성벽 알약: 레벨업 덮개가 뜨면 100ms 에 사라짐
    if (st.scene === 'levelup') view.pillHide = Math.max(0, view.pillHide - dt / 0.1);
    for (const key of ['pillL', 'pillR'])
    {
        const p = view[key];
        if (p === null) continue;
        if (st.scene === 'play' || st.scene === 'over') { p.t += dt; p.bounce += dt; }
        if (p.t >= 1.3 || view.pillHide <= 0) view[key] = null;
    }
    if (view[`pillL`] === null && view.pillR === null) view.pillHide = 1;
    // 거인 "하트 −N" 판: 위험 띠 안이면 켜고, 벗어나면 150ms 에 사라짐
    if (running) view.bossPulse = Math.max(0, view.bossPulse - dt);
    const b = st.boss;
    if (b !== null && b.danger === true)
    {
        if (view.bossPlate === null || view.bossPlate.out > 0) view.bossPlate = { t: 0, n: D.bossHitHearts ?? 0, out: 0, flash: 0 };
        else view.bossPlate.t += dt;
    }
    else if (view.bossPlate !== null)
    {
        if (view.bossPlate.out === 0) view.bossPlate.out = 0.0001;
        view.bossPlate.out += dt;
        if (view.bossPlate.out >= 0.15 || b === null) view.bossPlate = null;
    }
    if (view.bossPlate !== null) view.bossPlate.flash = Math.max(0, view.bossPlate.flash - dt / 0.08);
    // 점수 굴려 올림 (200ms 안)
    const diff = st.score - view.shownScore;
    view.shownScore = diff <= 0 ? st.score : view.shownScore + Math.max(1, diff * Math.min(1, dt / 0.2) * 3);
    if (view.shownScore > st.score) view.shownScore = st.score;
    // 흔들림
    const sh = view.shake;
    if (sh.t < sh.dur)
    {
        sh.t += dt;
        const k = Math.max(0, 1 - sh.t / sh.dur);
        view.shakeX = sh.vertical ? 0 : (Math.random() * 2 - 1) * sh.amp * k;
        view.shakeY = sh.horizontal ? 0 : (Math.random() * 2 - 1) * sh.amp * k;
    }
    else { view.shakeX = 0; view.shakeY = 0; }
    if (running)
    {
        for (const f of view.fx)
        {
            f.t += dt;
            if (f.type === 'shard') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 300 * dt; f.rot += f.vr * dt; }
            else if (f.type === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; }
        }
        view.fx = view.fx.filter((f) => f.t < f.dur);
        // 꼬리
        const alive = new Set();
        for (const b2 of st.balls)
        {
            alive.add(b2.id);
            let tr = view.trails.get(b2.id);
            if (tr === undefined) { tr = []; view.trails.set(b2.id, tr); }
            tr.push({ x: b2.x, y: b2.y });
            const max = b2.kind === 'iron' ? Math.round(D.trailLen * 0.6) : b2.kind === 'pillar' ? Math.round(D.trailLen * 0.8) : D.trailLen;
            while (tr.length > max) tr.shift();
        }
        for (const id of view.trails.keys()) if (alive.has(id) === false) view.trails.delete(id);
        // 사라진 돌의 덮개 기록 정리
        if (view.flashAt.size > 400)
        {
            const ids = new Set(st.enemies.map((e) => e.id));
            for (const id of view.flashAt.keys()) if (!ids.has(id)) view.flashAt.delete(id);
            for (const id of view.frostAt.keys()) if (!ids.has(id)) view.frostAt.delete(id);
        }
    }
}

// ── 루프 ─────────────────────────────────────────
let last = performance.now();
function frame(now)
{
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // 키보드 조준 (←/→ · A/D)
    const st0 = game.state();
    if (st0.scene === 'play')
    {
        const left = keys.has('ArrowLeft') || keys.has('KeyA');
        const right = keys.has('ArrowRight') || keys.has('KeyD');
        if (left || right)
        {
            keyAngle = (keyAngle ?? st0.aimAngle) + (left ? 1 : -1) * D.keyAimSpeed * dt;
            keyAngle = Math.max(D.minAngle, Math.min(180 - D.minAngle, keyAngle));
            pending.aim = aimPoint(keyAngle);
            view.keyAim = true;
        }
    }
    if (pointer !== null) view.keyAim = false;

    let simDt = dt;
    if (view.hitstop > 0) { view.hitstop -= dt; simDt = 0; }
    else if (view.slow > 0) { view.slow -= dt; simDt = dt * 0.3; }
    game.step(simDt, { ...pending, aim: pending.aim === null ? null : { ...pending.aim } });
    pending.released = false;
    pending.tap = null;
    pending.pick = null;
    pending.pause = false;
    if (pointer === null) pending.aim = null;

    const st = game.state();
    if (st.events.length > 0) handleEvents(st.events, st);
    view.muted = isMuted();
    updateView(dt, st, st.scene === 'play' || st.scene === 'title' || st.scene === 'over');
    drawFrame(ctx, D, L, st, view);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ── 테스트 고리 ──────────────────────────────────
window.__game = {
    state: () =>
    {
        const s = game.state();
        return { scene: s.scene, score: s.score, level: s.level, alive: s.alive, elapsed: s.elapsed };
    },
    seed: (n) =>
    {
        game.setNextSeed(n);
        if (game.state().scene === 'title') game.reset(n, 'title');
    },
    core: () => game.state(),
    // QA 용: 입력 없이 코어를 sec 초 빨리 돌린다 (레벨업 · 끝 화면 보기)
    //   auto=true 면 가장 아래 돌(거인)을 겨눠 쏘고, 레벨업 카드는 가운데를 고른다
    //   stopOn = 사건 이름(예 'shock' · 'dangerWarn' · 'traitNew')을 주면 그 사건이 난 step 에서 멈춘다 (연출 장면 찍기)
    fastForward: (sec, auto = false, dt = 1 / 30, stopOn = null) =>
    {
        for (let t = 0; t < sec; t += dt)
        {
            const c = game.state();
            const inp = {};
            if (auto === true && c.scene === 'levelup' && c.cardLocked === false) inp.pick = 1;
            else if (auto === true && c.scene === 'play' && c.ready > 0 && c.firing === false)
            {
                const tg = c.boss ?? c.enemies.filter((e) => e.y > 0).sort((a, b) => b.y - a.y)[0];
                if (tg !== undefined) inp.tap = { x: tg.x + tg.w / 2 + Math.sin(t * 7) * 20, y: tg.y + tg.h };
            }
            game.step(dt, inp);
            const st = game.state();
            if (st.events.length > 0) handleEvents(st.events, st);
            updateView(dt, st, st.scene === 'play' || st.scene === 'over'); // 알림 띠 · 알약 시계도 같이 흐른다
            if (stopOn !== null && st.events.some((e) => e.type === stopOn)) break;
            if (st.scene !== 'play' && (auto === false || st.scene === 'over')) break;
        }
        return window.__game.state();
    },
};
