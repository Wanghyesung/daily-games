// 기능 : 지형 — 마루/골 매듭점(knot)을 구간마다 seed 로 만들고, 그 사이를 코사인 곡선으로 잇는다 (R9 · R10 · R11 · R12)
// 순수 JS. 구간 n 은 makeRng(mixSeed(seed, n)) 하나로만 만든다 → 만드는 시점과 상관없이 같은 seed = 같은 지형.
import { makeRng, mixSeed } from './rng.js';
import { airStep } from './physics.js';

// 지형 모양 비율 (길이 · 높이가 아니라 zones[i].amp · wave 에 곱하는 비율).
// DATA.terrain 이 있으면 그 값을 쓴다 (밸런스팀 티켓 T-02 — 옮겨 가면 여기 기본값은 쓰이지 않는다).
const SHAPE_DEFAULT = Object.freeze({
    ampJitter: [0.75, 1.1],     // 언덕 높이 흔들림 (× amp)
    waveJitter: [0.8, 1.2],     // 언덕 길이 흔들림 (× wave)
    longDown: 0.62,             // longslope: 언덕 하나 중 내리막이 차지하는 몫 (나머지는 짧고 가파른 오르막 = 발사대)
    cliffDrop: 1.2,             // cliff: 골 깊이 (× amp)
    cliffParts: [0.40, 0.12, 0.10, 0.38], // cliff: 낙하 · 작은 혹 오르기 · 혹 내리기 · 마루까지 오르기 (× wave)
    cliffBump: 0.45,            // cliff: 혹 높이 (× amp, 골 바닥 기준)
    startPad: 60,               // 시작점 뒤로 깔아 두는 평평한 길이 (× 1 m) — 그리기용
    lookahead: 320,             // 지금 x 앞으로 이만큼(m)은 늘 만들어 둔다
    keepBehind: 160,            // 지금 x 뒤로 이만큼(m)보다 먼 것은 버린다
});

export function shapeOf(DATA)
{
    return { ...SHAPE_DEFAULT, ...(DATA.terrain ?? {}) };
}

// 구간 n(1부터) 의 데이터 · 몇 바퀴째인지 (R8 루프)
// R2 (v1.4): 구간 n(1부터) 의 속력 상한 zoneMax = zones[i].maxSpeed ?? maxSpeed (바퀴 구간은 접은 배열 번호의 값). 상한을 읽는 곳은 여기 하나
export function capOf(DATA, n)
{
    return zoneInfo(DATA, n).z.maxSpeed ?? DATA.maxSpeed;
}

export function zoneInfo(DATA, n)
{
    const len = DATA.zones.length;
    const i = n - 1;
    if (i < len)
    {
        return { idx: i, loops: 0, z: DATA.zones[i] };
    }
    const span = len - DATA.loopFrom;
    const idx = DATA.loopFrom + ((i - DATA.loopFrom) % span);
    const loops = Math.floor((i - DATA.loopFrom) / span);
    return { idx, loops, z: DATA.zones[idx] };
}

export function initTerrain(state, DATA)
{
    const sh = shapeOf(DATA);
    const a0 = DATA.zones[0].amp;
    // 시작은 마루 위 — 첫 움직임이 곧바로 내리막 (R14)
    state.knots = [{ x: -sh.startPad, h: a0, peak: true }, { x: 0, h: a0, peak: true }];
    state.zoneList = [];
    state.dust = [];
    state.mires = [];
    state.updrafts = [];
    state.cairns = [];
    state._ki = 0;
    ensureTerrain(state, DATA);
}

// 지금 x 앞까지 지형을 만들고, 뒤는 버린다
export function ensureTerrain(state, DATA)
{
    const sh = shapeOf(DATA);
    for (;;)
    {
        const last = state.zoneList[state.zoneList.length - 1];
        const end = last === undefined ? 0 : last.x1;
        // R5-예고가 닿을 만큼(previewMax × maxSpeed) 앞까지는 늘 만들어 둔다
        if (end >= state.x + Math.max(sh.lookahead, DATA.previewMax * DATA.maxSpeed))
        {
            break;
        }
        genZone(state, DATA, last === undefined ? 1 : last.n + 1, end);
    }
    const cut = state.x - sh.keepBehind;
    let drop = 0;
    while (drop + 2 < state.knots.length && state.knots[drop + 1].x < cut)
    {
        ++drop;
    }
    if (drop > 0)
    {
        state.knots.splice(0, drop);
        state._ki = 0;
    }
    state.dust = state.dust.filter((d) => d.x >= cut);
    state.mires = state.mires.filter((m) => m.x1 >= cut);
    state.updrafts = state.updrafts.filter((u) => u.x1 >= cut);
    state.cairns = state.cairns.filter((c) => c.x >= cut);
    while (state.zoneList.length > 2 && state.zoneList[0].x1 < cut)
    {
        state.zoneList.shift();
    }
}

function pushKnot(state, x, h, peak, rec)
{
    const k = { x, h, peak };
    state.knots.push(k);
    if (rec !== null)
    {
        (peak ? rec.peaks : rec.valleys).push(k);
    }
}

// 마루 → 골 → 마루 한 벌(언덕 하나)을 kind 모양으로 붙인다
function addHill(state, kind, z, rnd, sh, rec)
{
    const j = (r) => r[0] + (r[1] - r[0]) * rnd();
    const last = state.knots[state.knots.length - 1];
    const A = z.amp * j(sh.ampJitter);
    const W = z.wave * j(sh.waveJitter);
    let x = last.x;
    if (last.peak === false)
    {
        // 골에서 끝났으면 마루부터 올린다
        pushKnot(state, x + W * 0.5, A, true, rec);
        return;
    }
    if (kind === 'longslope')
    {
        x += W * sh.longDown;
        pushKnot(state, x, -A, false, rec);
        x += W * (1 - sh.longDown);
        pushKnot(state, x, A * j(sh.ampJitter), true, rec);
        return;
    }
    if (kind === 'cliff')
    {
        const p = sh.cliffParts;
        const floor = -A * sh.cliffDrop;
        x += W * p[0];
        pushKnot(state, x, floor, false, rec);
        x += W * p[1];
        pushKnot(state, x, floor + A * sh.cliffBump, true, null);
        x += W * p[2];
        pushKnot(state, x, floor + A * sh.cliffBump * 0.4, false, null);
        x += W * p[3];
        pushKnot(state, x, A, true, rec);
        return;
    }
    // ripple · mire · updraft: 고른 물결
    x += W * 0.5;
    pushKnot(state, x, -A, false, rec);
    x += W * 0.5 * j(sh.waveJitter);
    pushKnot(state, x, A * j(sh.ampJitter), true, rec);
}

// 후보 c 중 k 개를 고르게 고른다 — 첫 후보부터 같은 칸 간격 (v1.1 R11 · R12 '구간 첫 골부터 고르게')
// k 가 후보 수보다 많으면 후보 수만큼만(한 곳에 몰지 않는다)
function spread(c, k)
{
    const out = [];
    const m = Math.min(k, c.length);
    for (let i = 0; i < m; ++i)
    {
        out.push(c[Math.floor(i * c.length / m)]);
    }
    return out;
}

// R10 별가루 줄 하나 (v1.2): 던지는 점 = (마루 x, groundY + dustLaunchLift), 방향 = 마루 경사 + dustLaunchTilt(도, 위로),
// 속력 dustArcSpeed, 떼고 있는 공중 물리(airStep — 기둥 안이면 R12). dustGap 초마다 최대 dustPerArc 개.
// 지면 위 dustClear 미만인 첫 점 · 아직 만들지 않은 지형 너머의 첫 점에서 끊는다(뒤는 놓지 않음). 점 목록만 돌려준다.
function throwLine(state, DATA, k, cap)
{
    const th = Math.atan(groundSlope(state, k.x)) + DATA.dustLaunchTilt * Math.PI / 180;
    const sp = DATA.dustArcSpeed;
    const dt = DATA.fixedDt;
    const b = { x: k.x, y: groundY(state, k.x) + DATA.dustLaunchLift, vx: sp * Math.cos(th), vy: sp * Math.sin(th) };
    const lastX = state.knots[state.knots.length - 1].x;
    const out = [];
    let t = 0;
    for (let i = 1; i <= DATA.dustPerArc; ++i)
    {
        const want = i * DATA.dustGap;
        while (t < want - 1e-9)
        {
            airStep(DATA, state.updrafts, b, false, dt, cap);
            t += dt;
        }
        if (b.x >= lastX || b.y - groundY(state, b.x) < DATA.dustClear)
        {
            break;
        }
        out.push({ x: b.x, y: b.y });
    }
    return out;
}

// R10 마루 고르기 (v1.2): 후보 cands 에서 count 개를 고르게 골라 던져 본다. dustMinPerLine 보다 짧으면 그 마루는 버리고
// 안 쓴 후보 중 바로 다음(없으면 바로 앞) 마루로 바꿔 다시 던진다. 후보가 다 떨어질 때만 줄 수가 모자란다.
function pickLines(state, DATA, cands, count, cap)
{
    const used = new Set();
    const out = [];
    for (const p of spread(cands, count))
    {
        const at = cands.indexOf(p);
        const order = [at];
        for (let i = at + 1; i < cands.length; ++i) order.push(i);
        for (let i = at - 1; i >= 0; --i) order.push(i);
        for (const i of order)
        {
            if (used.has(i)) continue;
            used.add(i);
            const pts = throwLine(state, DATA, cands[i], cap);
            if (pts.length >= DATA.dustMinPerLine)
            {
                out.push({ peak: cands[i], pts });
                break;
            }
        }
    }
    return out;
}

function genZone(state, DATA, n, x0)
{
    const sh = shapeOf(DATA);
    const { idx, loops, z } = zoneInfo(DATA, n);
    const rnd = makeRng(mixSeed(state.seed, n));
    const x1 = x0 + z.length;
    const rec = { peaks: [], valleys: [] };
    const mixKinds = ['ripple', 'longslope', 'cliff'];
    while (state.knots[state.knots.length - 1].x < x1)
    {
        const kind = z.kind === 'mix' ? mixKinds[Math.floor(rnd() * mixKinds.length)] : z.kind;
        addHill(state, kind, z, rnd, sh, rec);
    }
    const inside = (k, m) => k.x > x0 + m && k.x < x1 - m;

    // R11 수렁: 골 바닥에 mireLength 칸
    const mireCount = z.mires ?? 0;
    const mireAt = spread(rec.valleys.filter((k) => inside(k, DATA.mireLength)), mireCount);
    const mireSet = new Set();
    for (const k of mireAt)
    {
        if (mireSet.has(k) === false)
        {
            mireSet.add(k);
            state.mires.push({ x0: k.x - DATA.mireLength / 2, x1: k.x + DATA.mireLength / 2, entered: false });
        }
    }

    // R12 상승기류: 마루 위에 updraftWidth 기둥
    const upCount = z.updrafts ?? 0;
    const upAt = spread(rec.peaks.filter((k) => inside(k, DATA.updraftWidth)), upCount);
    const upSet = new Set();
    for (const k of upAt)
    {
        if (upSet.has(k) === false)
        {
            upSet.add(k);
            state.updrafts.push({ x0: k.x - DATA.updraftWidth / 2, x1: k.x + DATA.updraftWidth / 2, entered: false });
        }
    }

    // R10 별가루 줄: dustArcs 개 마루를 고르게. updraft 구간은 절반을 기류 기둥 마루에 (기둥 마루끼리 바꾸기)
    const arcCount = z.dustArcs ?? 0;
    const onUp = Math.min(arcCount >> 1, upSet.size);
    const upPeaks = [...upSet].sort((p, q) => p.x - q.x);
    const others = rec.peaks.filter((k) => inside(k, 0) && upSet.has(k) === false);
    const cap = capOf(DATA, n);   // (v1.4 R10) 줄 던지기 상한 = 그 마루 구간의 zoneMax
    const lines = [...pickLines(state, DATA, upPeaks, onUp, cap), ...pickLines(state, DATA, others, arcCount - onUp, cap)];
    lines.sort((p, q) => p.peak.x - q.peak.x);
    state.zoneList.push({ n, idx, loops, kind: z.kind, x0, x1 });
    state.cairns.push({ x: x1, zone: n });
    // 별가루 줄 (줄 번호 = 구간 × 100 + 차례 — 결정적). lineSize = 실제 개수 (dustMinPerLine ~ dustPerArc)
    lines.forEach((L, i) =>
    {
        L.pts.forEach((q, j) => state.dust.push({ x: q.x, y: q.y, taken: false, zone: n, line: n * 100 + i, index: j, lineSize: L.pts.length, peakX: L.peak.x }));
    });
}

function findSeg(state, x)
{
    const k = state.knots;
    let i = state._ki;
    if (i >= k.length - 1 || k[i].x > x)
    {
        // 이분 탐색
        let lo = 0;
        let hi = k.length - 1;
        while (hi - lo > 1)
        {
            const mid = (lo + hi) >> 1;
            if (k[mid].x <= x) lo = mid;
            else hi = mid;
        }
        i = lo;
    }
    while (i < k.length - 2 && k[i + 1].x <= x)
    {
        ++i;
    }
    state._ki = i;
    return i;
}

export function groundY(state, x)
{
    const k = state.knots;
    if (x <= k[0].x) return k[0].h;
    if (x >= k[k.length - 1].x) return k[k.length - 1].h;
    const i = findSeg(state, x);
    const a = k[i];
    const b = k[i + 1];
    const u = (x - a.x) / (b.x - a.x);
    return a.h + (b.h - a.h) * (1 - Math.cos(Math.PI * u)) / 2;
}

// dy/dx
export function groundSlope(state, x)
{
    const k = state.knots;
    if (x <= k[0].x || x >= k[k.length - 1].x) return 0;
    const i = findSeg(state, x);
    const a = k[i];
    const b = k[i + 1];
    const w = b.x - a.x;
    const u = (x - a.x) / w;
    return (b.h - a.h) * Math.PI * Math.sin(Math.PI * u) / (2 * w);
}
