// 기능 : 해넘이 모래별 봇 + 한 판 돌리기 (v1.1) — 규칙 코어(src/core/game.js)를 그대로 부른다.
// 봇은 state 를 읽기만 하고 input{press} 만 낸다. 미래는 코어의 predictLanding(R5-예고 — 화면의 두 점)으로만 본다.
//   screen (기준) : 화면 봇. design v1.1 '밸런스 목표' 정의 그대로. 반응 0.15초
//   good          : 잘함. 예고를 '지금' 뿐 아니라 '조금 더 떼고 있다가 누르면' 까지 재서, 금색이 되는 마지막 순간에 누름. 지연 없음
//   normal        : 보통(v1 참고). 잘함 머리 + 반응 0.1~0.2초 + 가끔 거꾸로 누름
//   newbie        : 처음 하는 사람. 1초 박자(1초 누름 · 1초 뗌)를 화면과 상관없이 되풀이
//   human         : 플레이테스터 사람 흉내 'fall' 규칙(지면: 내리막 누름 / 공중: 내려가는 중이고 0.3초 앞이 내리막이면 누름), 반응 0.15초
//   random · idle · hold : 무작위 · 안 누름 · 계속 누름
//   (v1.3, T-31) 플레이테스터 '사람' — team/scratch/pt-r2-core.mjs 규칙 그대로 (반응 지연 · 공중 실수):
//   dots (기준) 예고 점 사람 0.2초 · 10% / dotsSlow 0.3초 · 15% / goodHuman 0.12초 · 3% / newbieHuman 0.25초 · 15%
//   holdair 공중 늘 누름 0.2초 (지면은 금빛에서 누름)
import { createGame, step, groundSlope, slopeKind, predictLanding, zoneTracker } from '../../src/core/game.js';
import { airStep } from '../../src/core/physics.js';
import { makeRng } from '../../src/core/rng.js';

export const BOT_DT = 1 / 60;   // 봇이 입력을 고르는 간격 = 화면 한 프레임
export const SCREEN = { delay: 0.15 };
// 보통 봇 손: 반응 지연 범위(초, 판마다 하나) · 실수 횟수/초 · 실수 길이(초)
export const NORMAL = { delayMin: 0.1, delayMax: 0.2, slipRate: 0.1, slipDur: 0.3 };
// 잘함 봇 머리: 떼고 기다리는 안을 몇 초 간격으로 재나 · 다시 재는 간격(초)
export const GOOD = { kStep: 0.05, replan: 0.05 };
// 화면 봇 · 사람 흉내가 보는 화면 폭 (m) = 구간 wave / CAM.waveFracPhone(0.85) — 폰 세로, 줌아웃 없이(보수적으로)
export const VIEW = { waveFrac: 0.85, starX: 0.28 };

const RANK = { perfect: 3, none: 2, ok: 1, thud: 0 };

// 지연: 지금 마음먹은 입력은 delay 초 뒤에 손에 닿는다 (= 손이 보는 것은 delay 초 전 화면)
function delayed(delay, think)
{
    const queue = [];
    return (s, D) =>
    {
        queue.push([s.t, think(s, D)]);
        while (queue.length > 1 && queue[1][0] <= s.t - delay + 1e-9) queue.shift();
        return queue[0][0] <= s.t - delay + 1e-9 ? queue[0][1] : false;
    };
}

// 화면 봇 머리 (지연 없는 판단). 지면: 별 아래 경사 'down' 이면 누름.
// 공중: 뗀 채 두다가 '떼면' 점이 금색 아니고 '누르면' 점이 금색이면 누름 → 닿을 때까지 누른 채
function screenThink()
{
    let committed = false;
    return (s) =>
    {
        if (s.grounded)
        {
            committed = false;
            return slopeKind(s, s.x) === 'down';
        }
        if (committed) return true;
        const off = predictLanding(s, false);
        const on = predictLanding(s, true);
        if ((off === null || off.quality !== 'perfect') && on !== null && on.quality === 'perfect') committed = true;
        return committed;
    };
}

// 공중 상태를 가볍게 복제해 'k 초 더 떼고 있기' 를 굴린다 (state 는 안 바꾼다)
function ghost(s)
{
    // (v1.4) zone · zoneList 도 넘긴다 — predictLanding 이 구간 상한(capOf)을 읽는다
    return { DATA: s.DATA, knots: s.knots, _ki: s._ki, updrafts: s.updrafts.map((u) => ({ ...u })), grounded: false, alive: true, x: s.x, y: s.y, vx: s.vx, vy: s.vy, airTime: s.airTime, zone: s.zone, zoneList: s.zoneList };
}

// 잘함 머리: '떼고 k 초 더 있다가 누르면' 의 예고를 k = 0, 0.05, … 로 재서 고른다(지연 없음).
//   완벽이 되는 k 중 그 사이 떼고 지나가며 줍는 별가루가 가장 많은 k, 같으면 가장 이른 k (빨리 앉아 완벽 가속을 자주).
//   완벽이 없으면 가장 나은 판정(판정 없음 > 보통 > 쿵) 중 가장 이른 k.
function goodThink()
{
    let committed = false, pressAt = null, replanAt = 0;
    return (s, D) =>
    {
        if (s.grounded)
        {
            committed = false; pressAt = null;
            return slopeKind(s, s.x) === 'down';
        }
        if (committed) return true;
        if (pressAt === null || s.t >= replanAt)
        {
            const g = ghost(s);
            const nPer = Math.round(GOOD.kStep / D.fixedDt);
            const r2 = D.dustRadius * D.dustRadius;
            const live = s.dust.filter((d) => !d.taken && d.x > s.x - 2 && d.x < s.x + D.previewMax * D.maxSpeed);
            const got = new Set();
            const zt = zoneTracker(g);   // (v1.4 R2) 떼고 기다리는 동안도 step 과 같은 구간 상한
            let best = null;
            for (let k = 0; k <= D.previewMax; k += GOOD.kStep)
            {
                const p = predictLanding(g, true);
                const r = p === null ? -1 : RANK[p.quality];
                const v = r * 1000 + (r === 3 ? got.size : 0);
                if (best === null || v > best.v) best = { v, k };
                let landed = false;
                for (let i = 0; i < nPer; ++i)
                {
                    airStep(D, g.updrafts, g, false, D.fixedDt, zt.cap);
                    g.airTime += D.fixedDt;
                    zt.pass(g); g.zone = zt.zone;
                    for (const d of live) if ((d.x - g.x) ** 2 + (d.y - g.y) ** 2 <= r2) got.add(d);
                    if (g.y <= groundOf(g)) { landed = true; break; }
                }
                if (landed) break;
            }
            pressAt = s.t + (best ? best.k : 0);
            replanAt = s.t + GOOD.replan;
        }
        if (s.t >= pressAt - 1e-9) committed = true;
        return committed;
    };
}

import { groundY } from '../../src/core/game.js';

// (v1.3) 사람 손 — design v1.3 '밸런스 목표' 의 세 사람. 반응(초) · 공중 하나마다 '점을 늦게 봄' 확률
export const HUMANS = {
    dots: { kind: 'dots', delay: 0.2, miss: 0.1 },
    dotsSlow: { kind: 'dots', delay: 0.3, miss: 0.15 },
    goodHuman: { kind: 'good', delay: 0.12, miss: 0.03 },
    newbieHuman: { kind: 'newbie', delay: 0.25, miss: 0.15 },
    holdair: { kind: 'holdair', delay: 0.2, miss: 0 },
};
// 늦게 본 공중: 착지 이 초 전까지는 누르지 못한다 (pt-r2-core.mjs 와 같다)
export const LATE_SEE = 0.35;

// pt-r2-core.mjs 의 mk() 를 그대로 옮겼다. 처음 하는 사람은 점을 안 보므로 실수 규칙이 닿지 않는다(원본과 같음 — 반응 지연만).
function humanThink(kind, missP, rng)
{
    const P = { hold: false, lg: true, miss: false };
    return (s) =>
    {
        if (s.grounded) { P.hold = false; P.lg = true; return slopeKind(s, s.x) === 'down'; }
        if (P.lg) P.miss = rng() < missP;
        P.lg = false;
        if (kind === 'newbie') return s.vy < 0;
        if (kind === 'holdair') return true;
        const on = predictLanding(s, true), off = predictLanding(s, false);
        const onQ = on ? on.quality : 'none', offQ = off ? off.quality : 'none';
        let want = false;
        if (P.hold) want = true;
        else if (kind === 'dots')
        {
            if ((onQ === 'perfect' && offQ !== 'perfect') || (offQ === 'thud' && onQ !== 'thud')) { P.hold = true; want = true; }
        }
        else
        {
            if (offQ === 'perfect') want = false;
            else if (onQ === 'perfect') { P.hold = true; want = true; }
            else if (offQ === 'thud' && onQ !== 'thud') want = true;
        }
        if (P.miss && want && on && on.t > LATE_SEE) { want = false; P.hold = false; }
        return want;
    };
}
const human = (h) => (rng) => delayed(HUMANS[h].delay, humanThink(HUMANS[h].kind, HUMANS[h].miss, rng));
const groundOf = (g) => groundY(g, g.x);

export const BOTS = {
    screen: () => delayed(SCREEN.delay, screenThink()),
    good: () => goodThink(),
    normal: (rng) =>
    {
        const delay = NORMAL.delayMin + (NORMAL.delayMax - NORMAL.delayMin) * rng();
        const head = goodThink();
        let slipUntil = -1, slipVal = false;
        return delayed(delay, (s, D) =>
        {
            let want = head(s, D);
            if (s.t > slipUntil && rng() < NORMAL.slipRate * BOT_DT) { slipUntil = s.t + NORMAL.slipDur; slipVal = !want; }
            if (s.t <= slipUntil) want = slipVal;
            return want;
        });
    },
    fast: () => screenThink(),            // 참고: 화면 봇 규칙을 지연 없이
    newbie: () => (s) => (s.t % 2) < 1,
    human: () => delayed(SCREEN.delay, (s) => s.grounded ? groundSlope(s, s.x) < 0 : (s.vy < 0 && groundSlope(s, s.x + s.vx * 0.3) < 0)),
    random: (rng) =>
    {
        let until = 0, p = false;
        return (s) =>
        {
            if (s.t >= until) { p = rng() < 0.5; until = s.t + 0.2 + 0.8 * rng(); }
            return p;
        };
    },
    idle: () => () => false,
    hold: () => () => true,
    dots: human('dots'),
    dotsSlow: human('dotsSlow'),
    goodHuman: human('goodHuman'),
    newbieHuman: human('newbieHuman'),
    holdair: human('holdair'),
    tmp: human('tmp'),   // react13.mjs 가 HUMANS.tmp 를 바꿔 끼워 쓴다
};

// 다음 골을 지난 뒤의 첫 마루 x (쿵 회복 판정: '다음 내리막 하나' 안에 돌아오나)
function recoverLimit(s)
{
    let seenValley = false;
    for (const k of s.knots)
    {
        if (k.x <= s.x) continue;
        if (!k.peak) seenValley = true;
        else if (seenValley) return k.x;
    }
    return Infinity;
}

// 한 판. 결과 집계
export function playOne(DATA, seed, botName, opt = {})
{
    const s = createGame(seed, DATA);
    const rng = makeRng(seed * 7919 + 17);
    const bot = BOTS[botName](rng);
    const maxT = opt.maxT ?? 15 * 60;
    let feverCount = 0;
    // (v1.3) 구간 1 착지 · 쿵 · 이륙 · 막힘, 막힌 쿵, 번 해(불씨 완벽 + 줄 완성), 구간 5 완벽
    const v13 = { z1Land: 0, z1Thud: 0, z1Take: 0, z1Blocked: 0, blockedThud: 0, takeoffs: 0, blockedTakeoffs: 0, fevTime: 0, lineTime: 0, z5Land: 0, z5Perf: 0 };
    // 쿵 회복
    const thuds = [];
    let pending = null;
    let floorViol = 0;
    // 예고 정확
    let pred = null, lastPress = null, predOk = 0, predBad = 0, predNull = 0;
    // 만남: 구간 2+ 별가루 줄 · 구간 3 수렁 · 구간 4 기류 — 화면에 처음 들어온 시각
    const seen = new Set();
    const enc = { line: [], mire: [], up: [] };
    const zoneEnter = { 1: 0 };
    const zoneTime = {};
    while (s.alive && s.t < maxT)
    {
        const press = bot(s, DATA);
        if (!s.grounded)
        {
            if (pred === null || press !== lastPress) pred = { q: predictLanding(s, press) };
        }
        lastPress = press;
        const wasAir = !s.grounded;
        const airBefore = s.airTime;
        const spBefore = Math.hypot(s.vx, s.vy);
        const ev = step(s, BOT_DT, { press });
        if (opt.onStep) opt.onStep(s, ev, press);   // (v1.4) v14.mjs 가 구간 1 시간 · 이륙 속력 · 각도를 더 센다 — 판은 안 바꾼다
        const sp = Math.hypot(s.vx, s.vy);
        let landEv = null;
        for (const e of ev)
        {
            if (e.type === 'feverStart') feverCount++;
            if (e.type === 'takeoff')
            {
                v13.takeoffs++;
                if (e.pressQuality === 'thud') v13.blockedTakeoffs++;
                if (s.zone === 1) { v13.z1Take++; if (e.pressQuality === 'thud') v13.z1Blocked++; }
            }
            if (e.type === 'land')
            {
                if (e.quality === 'thud' && e.blocked) v13.blockedThud++;
                if (s.zone === 1) { v13.z1Land++; if (e.quality === 'thud') v13.z1Thud++; }
                if (s.zone === 5) { v13.z5Land++; if (e.quality === 'perfect') v13.z5Perf++; }
                v13.fevTime += e.time ?? 0;
            }
            if (e.type === 'dustLine') v13.lineTime += e.time ?? 0;
            if (e.type === 'land') landEv = e;
            if (e.type === 'zoneClear') zoneEnter[s.zone] = s.t;
            if (e.type === 'land' && e.quality === 'thud')
            {
                if (pending) thuds.push(pending.ok);
                pending = { pre: spBefore, lim: recoverLimit(s), ok: false };
                if (s.fever <= 0 && sp < Math.min(DATA.thudFloor ?? 0, spBefore) - 0.5 && !(s.mires.some((m) => s.x >= m.x0 && s.x <= m.x1))) floorViol++;
            }
        }
        // 예고 대조: 공중이었다가 이번 걸음에 내려앉음
        const newPhase = wasAir && (s.grounded || s.airTime < airBefore);
        if (newPhase && pred !== null)
        {
            const actual = landEv ? landEv.quality : 'none';
            if (pred.q === null) predNull++;
            else if (pred.q.quality === actual) predOk++;
            else predBad++;
        }
        if (s.grounded || newPhase) pred = null;
        if (pending)
        {
            if (sp >= 0.7 * pending.pre) pending.ok = true;
            if (pending.ok || s.x >= pending.lim) { thuds.push(pending.ok); pending = null; }
        }
        // 만남
        if (s.zone >= 2)
        {
            const wave = currentWave(s, DATA);
            const W = wave / VIEW.waveFrac;
            const a = s.x - VIEW.starX * W, b = s.x + (1 - VIEW.starX) * W;
            for (const d of s.dust)
            {
                const key = 'L' + d.line;
                if (!seen.has(key) && d.x >= a && d.x <= b) { seen.add(key); enc.line.push({ t: s.t, z: Math.floor(d.line / 100) }); }
            }
            for (const m of s.mires)
            {
                const key = 'M' + m.x0;
                if (!seen.has(key) && m.x1 >= a && m.x0 <= b) { seen.add(key); enc.mire.push({ t: s.t, z: s.zone }); }
            }
            for (const u of s.updrafts)
            {
                const key = 'U' + u.x0;
                if (!seen.has(key) && u.x1 >= a && u.x0 <= b) { seen.add(key); enc.up.push({ t: s.t, z: s.zone }); }
            }
        }
    }
    if (pending) thuds.push(pending.ok);
    // 구간별 머문 시간
    for (const [z, t0] of Object.entries(zoneEnter))
    {
        const t1 = zoneEnter[Number(z) + 1] ?? s.t;
        zoneTime[z] = t1 - t0;
    }
    // 만남 간격: 그 구간에 머문 시간 / 만난 수, 그리고 구간 안 가장 긴 빈틈(들어선 때 · 만남 · 나간 때 사이)
    const gapOf = (list, z) =>
    {
        if (zoneTime[z] === undefined) return null;
        const t0 = zoneEnter[z], t1 = t0 + zoneTime[z];
        const ts = list.filter((e) => e.t >= t0 && e.t <= t1).map((e) => e.t);
        let maxGap = 0, prev = t0;
        for (const t of [...ts, t1]) { maxGap = Math.max(maxGap, t - prev); prev = t; }
        return { n: ts.length, time: zoneTime[z], mean: zoneTime[z] / Math.max(1, ts.length), maxGap };
    };
    const lc = s.landCount;
    const lands = lc.perfect + lc.ok + lc.thud;
    return {
        seed, bot: botName,
        time: s.t, zone: s.zone, score: Math.round(s.score), dist: Math.round(s.distance),
        perfect: lc.perfect, ok: lc.ok, thud: lc.thud, lands,
        fever: feverCount, dust: s.dustCount, dustLines: s.dustLines, bestStreak: s.bestStreak,
        thudRec: thuds.filter(Boolean).length, thudN: thuds.length, floorViol,
        predOk, predBad, predNull,
        encLine: [2, 3, 4, 5].map((z) => gapOf(enc.line, z)), encMire: gapOf(enc.mire, 3), encUp: gapOf(enc.up, 4),
        timedOut: s.alive,
        ...v13,
    };
}

function currentWave(s, DATA)
{
    const z = s.zoneList.find((q) => q.n === s.zone) ?? s.zoneList[0];
    return DATA.zones[z.idx].wave;
}
