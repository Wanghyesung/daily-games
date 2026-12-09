// 기능 : design v1.4 — R2 구간 속력 상한 (zoneMax = zones[i].maxSpeed ?? maxSpeed) · R5 결과 속력 · R5-예고(돌탑 넘는 공중) · R10 줄 던지기 상한 (T-39)
// 기대값은 design.md v1.4 문장 + data.js 에서만 만든다. 코어는 불러 돌리기만 한다(capOf 같은 코어 함수로 기대값을 만들지 않는다). seed 고정.
// 상한이 있는 판 · 없는 판 · 내려가는 판은 `{...DATA, zones: …}` 복사본으로 만든다(값을 박는 것은 그 복사본뿐 — data.js 판은 data.js 값).
// '없을 때 v1.3 과 같음' 의 기준 코어는 ref-v13-core/ (git 68913e7 의 src/core 를 그대로 복사한 것 — v1.4 코어 전 마지막 판).
// 끝에서 코어를 일부러 틀린 복사본(임시 폴더)으로 같은 검사를 돌려, 검사가 그 틀림을 잡는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DATA, lcg } from './helpers.mjs';
import * as REAL from '../../src/core/game.js';
import * as V13 from './ref-v13-core/game.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CORE_DIR = path.resolve(HERE, '../../src/core');
const DT = DATA.fixedDt;
const EPS = 1e-9;

// ── data.js 의 구간 1 상한. 아직 없으면(밸런스 T-37 전) 'v1.4 DATA' 테스트만 실패하고, 나머지는 시험값 25 로 규칙을 본다.
const CAP1_DATA = DATA.zones[0].maxSpeed;
const HAS_CAP1 = typeof CAP1_DATA === 'number';
const CAP1 = HAS_CAP1 ? CAP1_DATA : 25;

// caps[i]: 숫자면 zones[i].maxSpeed = 그 값, null/undefined 면 maxSpeed 를 뺀다
function withCaps(caps)
{
    const zones = DATA.zones.map((z, i) =>
    {
        const o = { ...z };
        delete o.maxSpeed;
        if (typeof caps[i] === 'number') o.maxSpeed = caps[i];
        return Object.freeze(o);
    });
    return Object.freeze({ ...DATA, zones: Object.freeze(zones) });
}
const D_DATA = HAS_CAP1 ? DATA : withCaps([CAP1]);                 // data.js 그대로 (없으면 구간 1 = 25 시험판)
const D_NONE = withCaps([]);                                       // 상한 없음 = v1.3
const D_DOWN = withCaps([null, 18]);                               // 구간 1 (60) → 구간 2 (18): 내려가는 경계
const D_MULTI = withCaps([CAP1, null, 35, null, 45, null, 22]);    // 여러 구간 + 바퀴 구간(mix)
const NAME_DATA = HAS_CAP1 ? `data.js(구간1 ${CAP1})` : '시험판(구간1 25 — data.js 에 아직 없음)';

// design R8: 구간 n(1부터) → zones 배열 번호 (마지막을 넘으면 loopFrom 부터 돈다)
function idxOf(D, n)
{
    const N = D.zones.length;
    if (n <= N) return n - 1;
    const span = N - D.loopFrom;
    return D.loopFrom + ((n - 1 - N) % span);
}
// design R2 v1.4: zoneMax = zones[i].maxSpeed ?? maxSpeed
const zoneMax = (D, n) => D.zones[idxOf(D, n)].maxSpeed ?? D.maxSpeed;
// design R8: 구간 n 끝 돌탑 x (길이를 0 부터 이어 붙임)
function cairnX(D, n)
{
    let x = 0;
    for (let k = 1; k <= n; ++k) x += D.zones[idxOf(D, k)].length;
    return x;
}
const spd = (s) => Math.hypot(s.vx, s.vy);
const deg = (r) => r * 180 / Math.PI;
const kindAt = (C, D, s, x) =>
{
    const th = deg(Math.atan(C.groundSlope(s, x)));
    return th <= -D.flatSlope ? 'down' : th >= D.flatSlope ? 'up' : 'flat';
};
function putAir(C, s, x, h, vx, vy, airTime = 1)
{
    s.x = x; s.y = C.groundY(s, x) + h; s.vx = vx; s.vy = vy; s.grounded = false; s.airTime = airTime;
}
function putGround(C, s, x, sp)
{
    const th = Math.atan(C.groundSlope(s, x));
    s.x = x; s.y = C.groundY(s, x); s.vx = sp * Math.cos(th); s.vy = sp * Math.sin(th); s.grounded = true; s.airTime = 0;
}
// 경사 봇: 별 아래가 내리막이면 누른다 (지면 · 공중 모두)
const slopeBot = (C, s) => C.groundSlope(s, s.x) < 0;
// 완벽 봇: 지면은 경사 봇, 공중은 '누르면' 점이 완벽이면 누름 · '떼면' 점이 쿵이면 누름
function perfectBot(C, s)
{
    if (s.grounded) return slopeBot(C, s);
    const p = C.predictLanding(s, true);
    if (p && p.quality === 'perfect') return true;
    const r = C.predictLanding(s, false);
    return !!(r && r.quality === 'thud');
}
// 해를 고정하고(테스트 도구) x 까지 달린다
function driveTo(C, D, seed, xTarget, bot = slopeBot)
{
    const s = C.createGame(seed, D);
    for (let i = 0; i < 2000 / DT && s.x < xTarget && s.alive; ++i)
    {
        s.daylight = 50;
        C.step(s, DT, { press: bot(C, s) });
    }
    return s;
}

// ════════════════════ 검사 함수 (코어 C 를 받아 돌림 — 진짜 코어 · 틀린 복사본 둘 다에 쓴다) ════════════════════

// R2: 매 스텝 뒤 속력 ≤ zoneMax(지금 구간). 구간별 최대 속력 · 완벽 수를 같이 센다.
function chkInvariant(C, D, { seeds, seconds, bot, untilX = Infinity })
{
    const fails = [];
    const maxBy = {};
    let perfect = 0;
    let steps = 0;
    for (const seed of seeds)
    {
        const s = C.createGame(seed, D);
        for (let i = 0; i < seconds / DT && s.alive && s.x < untilX; ++i)
        {
            s.daylight = 50;
            const evs = C.step(s, DT, { press: bot(C, s) });
            perfect += evs.filter((e) => e.type === 'land' && e.quality === 'perfect').length;
            const v = spd(s);
            const lim = zoneMax(D, s.zone);
            maxBy[s.zone] = Math.max(maxBy[s.zone] ?? 0, v);
            steps++;
            if (v > lim + EPS && fails.length < 5) fails.push({ seed, t: +s.t.toFixed(3), zone: s.zone, speed: v, lim, grounded: s.grounded });
        }
    }
    return { fails, maxBy, perfect, steps };
}

// R2 · R5: 구간 1 상한에 닿은 채 내리막에 착지. press=true → 완벽 → 결과 = 상한, press=false → 보통 → 상한 × okMul.
// 점수 · streak 는 완벽 그대로(+perfectScore, streak+1).
function chkLandAtCap(C, D, seeds)
{
    const fails = [];
    let n = 0;
    const cap = zoneMax(D, 1);
    const L = cairnX(D, 1);
    for (const seed of seeds)
    {
        const s0 = C.createGame(seed, D);
        const xs = [];
        for (let x = 40; x < Math.min(L - 40, 300) && xs.length < 4; x += 0.5)
        {
            let ok = true;
            for (let d = -1; d <= 12; d += 0.5) if (kindAt(C, D, s0, x + d) !== 'down') ok = false;
            if (ok) { xs.push(x); x += 30; }
        }
        for (const X of xs)
        {
            for (const press of [true, false])
            {
                const s = C.createGame(seed, D);
                const th = Math.atan(C.groundSlope(s, X));
                putAir(C, s, X, 0.15, cap * Math.cos(th), cap * Math.sin(th) - 1);
                let land = null;
                let score0 = 0; let streak0 = 0;
                for (let i = 0; i < 120 && !land; ++i)
                {
                    score0 = s.score; streak0 = s.streak;
                    const evs = C.step(s, DT, { press });
                    land = evs.find((e) => e.type === 'land') ?? null;
                }
                if (!land) { fails.push({ seed, X, press, why: '착지 없음' }); continue; }
                n++;
                const want = press ? 'perfect' : 'ok';
                if (land.quality !== want) { fails.push({ seed, X, press, why: `판정 ${land.quality}` }); continue; }
                const exp = press ? cap : cap * D.okMul;   // 닿기 직전 속력 = 상한(공중에서도 상한) → 완벽 min(cap, cap+boost) · 보통 cap×okMul
                if (Math.abs(spd(s) - exp) > 1e-6) fails.push({ seed, X, press, why: `결과 속력 ${spd(s)} ≠ ${exp}` });
                if (press)
                {
                    if (s.streak !== streak0 + 1) fails.push({ seed, X, why: `streak ${streak0} → ${s.streak}` });
                    const gain = s.score - score0;
                    if (gain < D.perfectScore - EPS || gain > D.perfectScore + cap * DT * D.distScore + 1e-6) fails.push({ seed, X, why: `점수 +${gain}` });
                }
            }
        }
    }
    return { fails, n };
}

// R2 경계: 구간 1 (D 의 상한) → 구간 2 (더 낮은 상한) 를 지나는 그 스텝에 속력 = 새 상한, 방향 그대로.
// 참고판 Dref(구간 2 상한 없음)와 같은 입력으로 나란히 돌린다 — 돌탑 전까지는 두 판이 같아야 하고(미리 깎지 않음),
// 넘는 스텝에서 속도 = 참고판 속도 × (새 상한 / 참고 속력).
function chkBoundary(C, D, Dref, seeds)
{
    const fails = [];
    const cases = [];
    const L = cairnX(D, 1);
    const cap2 = zoneMax(D, 2);
    for (const seed of seeds)
    {
        for (const mode of ['ground-press', 'ground-free', 'air-free', 'air-press'])
        {
            for (const sp0 of [30, 45])
            {
                const a = driveTo(C, D, seed, L - 40);
                const b = driveTo(C, Dref, seed, L - 40);
                for (const s of [a, b])
                {
                    if (mode.startsWith('ground')) putGround(C, s, L - 1.2, sp0);
                    else putAir(C, s, L - 1.2, 4, sp0, 2);
                }
                const press = mode.endsWith('press');
                let crossed = false;
                for (let i = 0; i < 60 && !crossed; ++i)
                {
                    a.daylight = 50; b.daylight = 50;
                    C.step(a, DT, { press });
                    C.step(b, DT, { press });
                    if (a.zone === 1)
                    {
                        if (Math.abs(spd(a) - spd(b)) > EPS) { fails.push({ seed, mode, sp0, why: `돌탑 전 속력이 다름 ${spd(a)} vs ${spd(b)}` }); break; }
                        continue;
                    }
                    crossed = true;
                    const vr = spd(b);
                    const expSp = Math.min(vr, cap2);
                    const da = Math.atan2(a.vy, a.vx); const db = Math.atan2(b.vy, b.vx);
                    cases.push({ seed, mode, sp0, ref: vr, got: spd(a) });
                    if (Math.abs(spd(a) - expSp) > 1e-9) fails.push({ seed, mode, sp0, why: `넘는 스텝 속력 ${spd(a)} ≠ ${expSp} (참고 ${vr})` });
                    if (Math.abs(da - db) > 1e-9) fails.push({ seed, mode, sp0, why: `방향이 바뀜 ${deg(da)} vs ${deg(db)}` });
                    if (a.zone !== 2) fails.push({ seed, mode, why: `zone ${a.zone}` });
                }
                if (!crossed) fails.push({ seed, mode, sp0, why: '돌탑을 못 넘음' });
                // 넘은 뒤 1초: 새 상한 아래
                for (let i = 0; i < 1 / DT; ++i)
                {
                    a.daylight = 50;
                    C.step(a, DT, { press: slopeBot(C, a) });
                    if (a.zone === 2 && spd(a) > cap2 + EPS) { fails.push({ seed, mode, why: `넘은 뒤 ${spd(a)} > ${cap2}` }); break; }
                }
            }
        }
    }
    return { fails, cases };
}

// R5-예고: 입력을 한 번 정하면 닿을 때까지 그대로 둔다 → 실제 판정 · 닿은 x · 걸린 시간 = 예고.
// 자연 판: seed 들을 구간 1 → 2 너머까지 달림. 돌탑을 넘는 공중(예고 때 x < 돌탑, 닿은 x ≥ 돌탑)을 따로 센다.
function chkPreviewRun(C, D, seeds, untilX)
{
    const L = cairnX(D, 1);
    const fails = [];
    const tot = { checked: 0, cross: 0, perfect: 0, ok: 0, thud: 0, none: 0, nulls: 0 };
    for (const seed of seeds)
    {
        const s = C.createGame(seed, D);
        const rnd = lcg(seed * 13 + 5);
        let plan = null;
        for (let i = 0; i < 400 / DT && s.alive && s.x < untilX; ++i)
        {
            s.daylight = 50;
            let press;
            if (s.grounded) { plan = null; press = slopeBot(C, s); }
            else
            {
                if (plan === null) plan = { at: s.airTime + (rnd() < 0.3 ? 0 : rnd() * 1.2), press: rnd() < 0.6, pred: undefined };
                if (plan.pred === undefined && s.airTime >= plan.at) { plan.pred = C.predictLanding(s, plan.press); plan.t0 = s.t; plan.x0 = s.x; }
                press = plan.pred === undefined ? false : plan.press;
            }
            const evs = C.step(s, DT, { press });
            if (plan && plan.pred !== undefined && s.grounded)
            {
                const p = plan.pred;
                const land = evs.find((e) => e.type === 'land');
                if (p === null) tot.nulls++;
                else
                {
                    tot.checked++;
                    const q = land ? land.quality : 'none';
                    const xHit = land ? land.x : s.x;
                    tot[p.quality]++;
                    if (plan.x0 < L && xHit >= L) tot.cross++;
                    const tol = DT * Math.max(spd(s), 1) + 1e-6;
                    if (q !== p.quality || Math.abs(xHit - p.x) > tol || Math.abs((s.t - plan.t0) - p.t) > DT + 1e-6)
                    {
                        if (fails.length < 5) fails.push({ seed, t: +s.t.toFixed(3), pred: { q: p.quality, x: p.x, t: p.t }, q, xHit, took: s.t - plan.t0, cross: plan.x0 < L && xHit >= L });
                    }
                }
                plan = null;
            }
        }
    }
    return { fails, tot };
}

// R5-예고 (돌탑 넘는 공중을 일부러): 돌탑 앞 d m 에서 여러 속도로 띄우고 press 를 고정 → 실제 = 예고
function chkPreviewCross(C, D, seeds)
{
    const L = cairnX(D, 1);
    const fails = [];
    const tot = { checked: 0, cross: 0 };
    for (const seed of seeds)
    {
        const base = driveTo(C, D, seed, L - 60);
        for (const d of [3, 12, 30])
        {
            for (const [vx, vy] of [[22, 6], [40, 8], [55, 2], [35, -3]])
            {
                for (const press of [false, true])
                {
                    const s = driveTo(C, D, seed, L - 60);
                    void base;
                    putAir(C, s, L - d, 3, vx, vy, 1);
                    const p = C.predictLanding(s, press);
                    const t0 = s.t;
                    let land = null;
                    for (let i = 0; i < (D.previewMax + 1) / DT && !s.grounded; ++i)
                    {
                        s.daylight = 50;
                        const evs = C.step(s, DT, { press });
                        land = evs.find((e) => e.type === 'land') ?? land;
                    }
                    if (p === null) continue;
                    tot.checked++;
                    const xHit = land ? land.x : s.x;
                    if (xHit >= L) tot.cross++;
                    const q = land ? land.quality : 'none';
                    const tol = DT * Math.max(spd(s), 1) + 1e-6;
                    if (q !== p.quality || Math.abs(xHit - p.x) > tol || Math.abs((s.t - t0) - p.t) > DT + 1e-6)
                    {
                        if (fails.length < 5) fails.push({ seed, d, vx, vy, press, pred: { q: p.quality, x: p.x, t: p.t }, q, xHit, took: s.t - t0 });
                    }
                }
            }
        }
    }
    return { fails, tot };
}

// R10 v1.4: 별가루 줄을 그 마루 구간의 zoneMax 로 던진다. design 식(던지는 점 · 각 · dustArcSpeed · 떼고 있는 공중 물리 + 상한)으로
// 잘게 따로 적분한 포물선과 별가루 자리가 tol 안. 상한이 없을 때의 포물선과는 분명히 다른지도 센다.
function arcDesign(D, peakX, peakY, slope, ups, nPts, cap)
{
    const h = 1 / 4000;
    const a = Math.atan(slope) + D.dustLaunchTilt * Math.PI / 180;
    let x = peakX; let y = peakY + D.dustLaunchLift; let vx = D.dustArcSpeed * Math.cos(a); let vy = D.dustArcSpeed * Math.sin(a);
    const out = [];
    let t = 0;
    for (let k = 1; k <= nPts; ++k)
    {
        while (t < k * D.dustGap - 1e-12)
        {
            vy -= D.gravity * h;
            vx *= 1 - D.airDrag * h;
            if (ups.some((u) => x >= u.x0 && x <= u.x1)) vy += D.updraftAccel * h;
            const sp = Math.hypot(vx, vy);
            if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
            x += vx * h; y += vy * h; t += h;
        }
        out.push({ x, y });
    }
    return out;
}
function chkDustCap(C, D, seeds, zoneN)
{
    const x0 = cairnX(D, zoneN - 1);
    const x1 = cairnX(D, zoneN);
    const cap = zoneMax(D, zoneN);
    const fails = [];
    let n = 0; let lines = 0; let worst = 0; let differs = 0;
    for (const seed of seeds)
    {
        const s = driveTo(C, D, seed, Math.max(0, x0 - 250));
        const seen = new Map();
        for (let i = 0; i < 600 / DT && s.x < x1 + 50; ++i)
        {
            s.daylight = 50;
            C.step(s, DT, { press: slopeBot(C, s) });
            if (i % 30 !== 0) continue;
            for (const d of s.dust)
            {
                if (d.peakX < x0 || d.peakX >= x1) continue;
                const key = `${d.line}:${d.index}`;
                if (seen.has(key)) continue;
                seen.set(key, true);
                const ups = s.updrafts.map((u) => ({ x0: u.x0, x1: u.x1 }));
                const py = C.groundY(s, d.peakX); const sl = C.groundSlope(s, d.peakX);
                const p = arcDesign(D, d.peakX, py, sl, ups, d.index + 1, cap)[d.index];
                const q = arcDesign(D, d.peakX, py, sl, ups, d.index + 1, Infinity)[d.index];
                const e = Math.hypot(p.x - d.x, p.y - d.y);
                worst = Math.max(worst, e);
                if (Math.hypot(q.x - p.x, q.y - p.y) > 1) differs++;
                if (d.index === 0) lines++;
                n++;
                if (e > 0.3 && fails.length < 5) fails.push({ seed, line: d.line, index: d.index, err: e, peakX: d.peakX });
            }
        }
    }
    return { fails, n, lines, worst, differs };
}

// ════════════════════ 진짜 코어 ════════════════════

test('v1.4 DATA: data.js 에 zones[0].maxSpeed (구간 1 상한) — 숫자, minSpeed · feverMinSpeed 이상, maxSpeed 미만, 다른 구간은 두지 않음 (design R2 · DATA 이름 v1.4 · T-37)', () =>
{
    assert.ok(HAS_CAP1, 'data.js zones[0].maxSpeed 가 없다 (밸런스 T-37 몫)');
    assert.ok(Number.isFinite(CAP1_DATA), `zones[0].maxSpeed = ${CAP1_DATA}`);
    assert.ok(CAP1_DATA >= DATA.minSpeed && CAP1_DATA >= DATA.feverMinSpeed, `상한 ${CAP1_DATA} 가 최소 속력(${DATA.minSpeed} · 불씨 ${DATA.feverMinSpeed})보다 작음 — design R2 '밸런스는 그런 값을 두지 않는다'`);
    assert.ok(CAP1_DATA < DATA.maxSpeed, `구간 1 상한 ${CAP1_DATA} 가 낮지 않음 (maxSpeed ${DATA.maxSpeed})`);
    for (let i = 1; i < DATA.zones.length; ++i) assert.equal(DATA.zones[i].maxSpeed, undefined, `zones[${i}].maxSpeed 가 있음 — design '구간 1 만 둔다'`);
});

test(`R2 (v1.4): 구간 1 에서 늘 누름 · 완벽 거듭을 해도 매 스텝 속력 ≤ zones[0].maxSpeed, 구간 2 에선 그보다 빨라지고 ≤ maxSpeed — ${NAME_DATA}, seed 1~6`, () =>
{
    const D = D_DATA;
    const L2 = cairnX(D, 2);
    const press = chkInvariant(REAL, D, { seeds: [1, 2, 3, 4, 5, 6], seconds: 90, bot: () => true, untilX: L2 });
    const perf = chkInvariant(REAL, D, { seeds: [1, 2, 3, 4, 5, 6], seconds: 150, bot: perfectBot, untilX: L2 });
    console.log(`R2 v1.4 [${NAME_DATA}] 늘 누름 구간별 최대`, JSON.stringify(press.maxBy), `· 완벽 봇`, JSON.stringify(perf.maxBy), `완벽 ${perf.perfect}`);
    assert.deepEqual(press.fails, [], '늘 누름: 상한 넘음');
    assert.deepEqual(perf.fails, [], '완벽 봇: 상한 넘음');
    assert.ok(perf.maxBy[1] >= CAP1 - 0.5, `구간 1 에서 상한 근처까지 가지 않음 — 검사가 비어 있음 (${press.maxBy[1]} · ${perf.maxBy[1]})`);
    assert.ok(perf.perfect >= 30, `완벽 착지 ${perf.perfect} — 완벽을 거듭하는 판이 아님`);
    assert.ok((perf.maxBy[2] ?? 0) > CAP1 + 1, `구간 2 최대 ${perf.maxBy[2]} — 상한이 풀리지 않음`);
    assert.ok(perf.maxBy[2] <= DATA.maxSpeed + EPS);
});

test('R2 (v1.4): 여러 구간 상한 판(구간 1 · 3 · 5 · 바퀴 mix) — 매 스텝 속력 ≤ 지금 구간 zoneMax, 바퀴 구간(8 · 9)도 그 구간 데이터 값, 상한 없는 구간은 maxSpeed (seed 1~2, 구간 9 까지)', () =>
{
    const D = D_MULTI;
    const r = chkInvariant(REAL, D, { seeds: [1, 2], seconds: 1200, bot: slopeBot, untilX: cairnX(D, 8) + 400 });
    console.log('R2 v1.4 여러 상한 구간별 최대', JSON.stringify(Object.fromEntries(Object.entries(r.maxBy).map(([k, v]) => [k, +v.toFixed(2)]))));
    assert.deepEqual(r.fails, []);
    assert.ok(r.maxBy[9] !== undefined, '구간 9 까지 못 감');
    for (const n of [1, 3, 5, 7, 8, 9]) assert.ok(r.maxBy[n] >= zoneMax(D, n) - 1, `구간 ${n} 이 상한 ${zoneMax(D, n)} 근처까지 안 감 (${r.maxBy[n]}) — 검사가 비어 있음`);
    assert.ok(r.maxBy[2] > 35 || r.maxBy[4] > 45 || r.maxBy[6] > 45, '상한 없는 구간에서 더 빨라진 적이 없음');
});

test('R2 (v1.4): 최소 속력이 zoneMax 보다 크면 zoneMax 를 따른다 — 구간 1 상한 5 (< minSpeed) · 상한 10 + 불씨 (< feverMinSpeed): 지면 속력 = 상한', () =>
{
    for (const [cap, fever] of [[5, false], [10, true]])
    {
        assert.ok(cap < (fever ? DATA.feverMinSpeed : DATA.minSpeed), '시험값이 최소 속력보다 작아야 함');
        const D = withCaps([cap]);
        const s = REAL.createGame(7, D);
        let ground = 0;
        for (let i = 0; i < 12 / DT && s.zone === 1; ++i)
        {
            s.daylight = 50;
            if (fever) s.fever = D.feverTime;   // 테스트 도구: 불씨 유지
            REAL.step(s, DT, { press: slopeBot(REAL, s) });
            assert.ok(spd(s) <= cap + EPS, `상한 ${cap}: t=${s.t.toFixed(3)} 속력 ${spd(s)}`);
            if (s.grounded) { ground++; assert.ok(Math.abs(spd(s) - cap) < 1e-9, `상한 ${cap}: 지면 속력 ${spd(s)} ≠ 상한`); }
        }
        assert.ok(ground > 500, `지면 스텝 ${ground}`);
    }
});

test(`R2 · R5 (v1.4): 구간 1 상한에 닿은 채 착지 — 완벽(내리막 + 누름) 결과 = 상한, 점수 +perfectScore · streak +1 그대로 / 보통(뗌) = 상한 × okMul — ${NAME_DATA}, seed 1~5`, () =>
{
    const r = chkLandAtCap(REAL, D_DATA, [1, 2, 3, 4, 5]);
    assert.deepEqual(r.fails, []);
    assert.ok(r.n >= 20, `착지 ${r.n}`);
    // 상한 없는 판에서는 같은 장면 결과가 상한보다 크다 (상한이 결과를 깎은 것이 맞는지)
    const s = REAL.createGame(1, D_NONE);
    let X = null;
    for (let x = 40; x < 300 && X === null; x += 0.5)
    {
        let ok = true;
        for (let d = -1; d <= 6; d += 0.5) if (kindAt(REAL, D_NONE, s, x + d) !== 'down') ok = false;
        if (ok) X = x;
    }
    const th = Math.atan(REAL.groundSlope(s, X));
    putAir(REAL, s, X, 0.3, CAP1 * Math.cos(th), CAP1 * Math.sin(th) - 1);
    let land = null;
    for (let i = 0; i < 120 && !land; ++i) land = REAL.step(s, DT, { press: true }).find((e) => e.type === 'land') ?? null;
    assert.equal(land?.quality, 'perfect');
    assert.ok(spd(s) > CAP1 + DATA.perfectBoost - 1, `상한 없는 판 완벽 결과 ${spd(s)} — 닿기 직전 + perfectBoost 여야 함`);
});

test('R2 (v1.4): 돌탑 경계 — 상한 60 인 구간 1 → 상한 18 인 구간 2, 지나는 그 스텝에 속력 = 새 상한 · 방향 그대로, 그 전엔 안 깎음, 그 뒤 ≤ 18 (지면 누름/뗌 · 공중 뗌/누름 × 30 · 45 m/s × seed 1~3)', () =>
{
    const r = chkBoundary(REAL, D_DOWN, D_NONE, [1, 2, 3]);
    assert.deepEqual(r.fails, []);
    assert.equal(r.cases.length, 3 * 4 * 2);
    assert.ok(r.cases.every((c) => c.ref > 18), `참고 속력이 18 을 넘지 않은 경우가 있음 — 검사가 비어 있음 ${JSON.stringify(r.cases.filter((c) => c.ref <= 18))}`);
});

test(`R2 (v1.4): 돌탑 경계 — 상한이 올라가는 쪽(${NAME_DATA} 구간 1 → 구간 2 상한 없음)은 넘는 스텝에 속력을 바꾸지 않는다`, () =>
{
    // 참고판: 구간 2 도 구간 1 상한 → 넘는 스텝까지 두 판이 같아야 한다 (올라갈 때 바로 더하는 일 없음)
    const Dref = withCaps([CAP1, CAP1]);
    const L = cairnX(D_DATA, 1);
    for (const seed of [1, 2])
    {
        const a = driveTo(REAL, D_DATA, seed, L - 40);
        const b = driveTo(REAL, Dref, seed, L - 40);
        putGround(REAL, a, L - 1, CAP1); putGround(REAL, b, L - 1, CAP1);
        for (let i = 0; i < 20; ++i)
        {
            REAL.step(a, DT, { press: true }); REAL.step(b, DT, { press: true });
            if (a.zone === 2) { assert.ok(Math.abs(spd(a) - spd(b)) < 1e-9, `넘는 스텝 ${spd(a)} vs ${spd(b)}`); break; }
        }
        assert.equal(a.zone, 2);
    }
});

test('R2 (v1.4): zones[i].maxSpeed 가 없으면 v1.3 코어(ref-v13-core)와 같다 — 같은 seed · 같은 입력열, 매 스텝 상태 · 사건 · 예고 두 점 · 별가루가 그대로 (seed 1~4 × 150초, 숫자 1e-9 안)', () =>
{
    // 숫자는 1e-9 안이면 같다고 본다: v1.4 는 돌탑을 넘는 스텝에 '상한으로 깎기'를 한 번 더 해서, 속력이 이미 maxSpeed 에 붙어 있을 때
    // 부동소수 끝자리(1e-14)만 달라질 수 있다(규칙 차이 아님). 사건 종류 · 판정 · 정수 값은 그대로 같아야 한다.
    const same = (p, q) =>
    {
        if (typeof p === 'number' && typeof q === 'number') return Math.abs(p - q) <= 1e-9 * Math.max(1, Math.abs(p));
        if (Array.isArray(p) && Array.isArray(q)) return p.length === q.length && p.every((v, i) => same(v, q[i]));
        if (p && q && typeof p === 'object' && typeof q === 'object')
        {
            const ka = Object.keys(p).sort(); const kb = Object.keys(q).sort();
            return same(ka, kb) && ka.every((k) => same(p[k], q[k]));
        }
        return p === q;
    };
    let steps = 0; let preds = 0; let zoneMaxSeen = 0; let ulp = 0;
    for (const seed of [1, 2, 3, 4])
    {
        const a = REAL.createGame(seed, D_NONE);
        const b = V13.createGame(seed, D_NONE);
        const rnd = lcg(seed * 31 + 7);
        for (let i = 0; i < 150 / DT && a.alive; ++i)
        {
            a.daylight = 50; b.daylight = 50;
            const r = rnd();
            const press = r < 0.15 ? !slopeBot(REAL, a) : (a.grounded ? slopeBot(REAL, a) : perfectBot(REAL, a));
            if (!a.grounded && i % 5 === 0)
            {
                for (const p of [true, false])
                {
                    const pa = REAL.predictLanding(a, p); const pb = V13.predictLanding(b, p);
                    assert.ok(same(pa, pb), `seed ${seed} t=${a.t.toFixed(3)} 예고(${p}) 다름 ${JSON.stringify(pa)} vs ${JSON.stringify(pb)}`);
                    preds++;
                }
            }
            const ea = REAL.step(a, DT, { press });
            const eb = V13.step(b, DT, { press });
            for (const k of ['x', 'y', 'vx', 'vy', 'score', 'daylight', 'zone', 'streak', 'fever', 'grounded', 'airTime', 'blockedTakeoffs', 'dustCount', 'dustLines', 'perfectCount'])
            {
                if (!same(a[k], b[k])) assert.fail(`seed ${seed} t=${a.t.toFixed(4)} ${k}: v1.4 ${a[k]} · v1.3 ${b[k]}`);
                if (a[k] !== b[k]) ulp++;
            }
            if (!same(ea, eb)) assert.fail(`seed ${seed} t=${a.t.toFixed(4)} 사건 다름 ${JSON.stringify(ea)} vs ${JSON.stringify(eb)}`);
            steps++;
            zoneMaxSeen = Math.max(zoneMaxSeen, a.zone);
        }
        assert.ok(same(a.dust.map((d) => [d.x, d.y, d.line, d.index, d.lineSize, d.taken]), b.dust.map((d) => [d.x, d.y, d.line, d.index, d.lineSize, d.taken])), `seed ${seed} 별가루 다름`);
    }
    console.log(`R2 v1.4 상한 없음 = v1.3: ${steps} 스텝 · 예고 ${preds} 번 · 가장 먼 구간 ${zoneMaxSeen} · 끝자리만 다른 값 ${ulp}`);
    assert.ok(zoneMaxSeen >= 3, '구간 3 까지는 가야 함');
});

test(`R5-예고 (v1.4): 입력을 안 바꾸면 실제 착지 = 예고 100% — 돌탑 1→2 를 넘는 공중 포함 (${NAME_DATA} seed 1~12 자연 판 + 돌탑 앞 띄우기 / 내려가는 판 60→18)`, () =>
{
    const nat = chkPreviewRun(REAL, D_DATA, Array.from({ length: 12 }, (_, i) => i + 1), cairnX(D_DATA, 1) + 600);
    console.log(`R5-예고 v1.4 자연 [${NAME_DATA}]`, JSON.stringify(nat.tot));
    assert.deepEqual(nat.fails, [], `불일치`);
    assert.ok(nat.tot.checked >= 50 && nat.tot.perfect >= 10 && nat.tot.ok >= 10, JSON.stringify(nat.tot));
    for (const [name, D] of [[NAME_DATA, D_DATA], ['60→18', D_DOWN]])
    {
        const c = chkPreviewCross(REAL, D, [1, 2, 3]);
        console.log(`R5-예고 v1.4 돌탑 넘기 [${name}]`, JSON.stringify(c.tot));
        assert.deepEqual(c.fails, [], `[${name}] 불일치`);
        assert.ok(c.tot.cross >= 30, `[${name}] 돌탑을 넘는 착지 ${c.tot.cross}`);
    }
});

test('R10 (v1.4): 별가루 줄 던지기 속력 상한 = 그 마루 구간의 zoneMax — 구간 2 상한 = dustArcSpeed × 0.85 판, 별가루 = 상한을 넣은 design 포물선 (0.3 m 안), 상한 없는 포물선과는 1 m 넘게 다른 점이 있음 (seed 1~4)', () =>
{
    const D = withCaps([CAP1, DATA.dustArcSpeed * 0.85]);
    const r = chkDustCap(REAL, D, [1, 2, 3, 4], 2);
    console.log(`R10 v1.4 줄 상한: 별가루 ${r.n} · 줄 ${r.lines} · 최대 어긋남 ${r.worst.toFixed(4)} m · 상한 없는 포물선과 1 m+ 다른 점 ${r.differs}`);
    assert.deepEqual(r.fails, []);
    assert.ok(r.lines >= 4 && r.n >= 12, `줄 ${r.lines} · 별가루 ${r.n}`);
    assert.ok(r.differs >= 4, `상한이 포물선을 바꾸지 않음 — 검사가 비어 있음 (${r.differs})`);
    // data.js 판(구간 2 상한 없음): 별가루 = maxSpeed 포물선 (상한 = maxSpeed)
    const r0 = chkDustCap(REAL, D_DATA, [1, 2], 2);
    assert.deepEqual(r0.fails, []);
    assert.ok(r0.n >= 6);
});

// ════════════════════ 일부러 틀린 코어 — 위 검사가 잡는가 ════════════════════

const MUTANTS = [
    { name: '상한을 늘 전체 maxSpeed 로 (capOf)', file: 'terrain.js', from: 'return zoneInfo(DATA, n).z.maxSpeed ?? DATA.maxSpeed;', to: 'return DATA.maxSpeed;' },
    { name: '예고에 상한 안 씀 (predictLanding airStep cap 빠짐)', file: 'game.js', from: 'airStep(D, s.updrafts, b, p, dt, zt.cap);', to: 'airStep(D, s.updrafts, b, p, dt);' },
    { name: '예고가 돌탑을 넘어도 구간 안 바꿈', file: 'game.js', from: 'zt.pass(b);   // step 의 R8', to: '/* 변이: 넘김 없음 */ //' },
    { name: '돌탑 넘는 스텝에 안 깎음 (다음 스텝에 깎임)', file: 'game.js', from: 'clampSpeed(s, capOf(D, s.zone));', to: '/* 변이 */;' },
    { name: '착지 결과에 구간 상한 안 씀', file: 'game.js', from: 'ns = Math.min(capOf(D, s.zone), Math.max(minS, ns));', to: 'ns = Math.min(D.maxSpeed, Math.max(minS, ns));' },
    { name: '지면 속력에 구간 상한 안 씀', file: 'game.js', from: 'sp = Math.min(cap, Math.max(minS, sp));', to: 'sp = Math.min(D.maxSpeed, Math.max(minS, sp));' },
    { name: '줄 던지기에 구간 상한 안 씀', file: 'terrain.js', from: 'const cap = capOf(DATA, n);', to: 'const cap = DATA.maxSpeed;' },
];

async function loadMutant(m)
{
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-mut-'));
    for (const f of fs.readdirSync(CORE_DIR)) if (f.endsWith('.js')) fs.copyFileSync(path.join(CORE_DIR, f), path.join(dir, f));
    const p = path.join(dir, m.file);
    const src = fs.readFileSync(p, 'utf8');
    const hits = src.split(m.from).length - 1;
    if (hits !== 1) throw new Error(`QA 변이 '${m.name}': 바꿀 자리 ${hits}곳 (코어 글이 바뀜 — QA 가 변이 자리를 고쳐야 함)`);
    fs.writeFileSync(p, src.replace(m.from, m.to));
    const C = await import(pathToFileURL(path.join(dir, 'game.js')).href);
    return { C, dir };
}

// 진짜 코어 검사와 같은 것(조금 작은 판)
function allChecks(C)
{
    const D = D_DATA;
    const L2 = cairnX(D, 2);
    return {
        '구간 1 상한 (늘 누름)': chkInvariant(C, D, { seeds: [1, 2], seconds: 90, bot: () => true, untilX: L2 }).fails.length,
        '구간 1 상한 (완벽 봇)': chkInvariant(C, D, { seeds: [1, 2], seconds: 120, bot: perfectBot, untilX: L2 }).fails.length,
        '착지 결과 = 상한': chkLandAtCap(C, D, [1, 2]).fails.length,
        '돌탑 경계': chkBoundary(C, D_DOWN, D_NONE, [1]).fails.length,
        '예고 자연': chkPreviewRun(C, D, [1, 2, 3, 4], cairnX(D, 1) + 300).fails.length,
        '예고 돌탑 넘기': chkPreviewCross(C, D, [1]).fails.length + chkPreviewCross(C, D_DOWN, [1]).fails.length,
        '줄 던지기 상한': chkDustCap(C, withCaps([CAP1, DATA.dustArcSpeed * 0.85]), [1, 2], 2).fails.length,
    };
}

test('T-39: 일부러 틀린 코어 복사본 7개(상한을 전체 maxSpeed 로 · 예고에 상한 안 씀 · 예고 돌탑 안 넘김 · 경계 안 깎음 · 착지 · 지면 · 줄 상한 빠짐)가 위 검사에 모두 걸린다 · 진짜 코어는 다 통과', async () =>
{
    const real = allChecks(REAL);
    assert.ok(Object.values(real).every((n) => n === 0), `진짜 코어가 걸림 ${JSON.stringify(real)}`);
    const caught = [];
    for (const m of MUTANTS)
    {
        const { C, dir } = await loadMutant(m);
        try
        {
            const r = allChecks(C);
            const by = Object.entries(r).filter(([, n]) => n > 0).map(([k]) => k);
            caught.push(`${m.name} → ${by.length ? by.join(' · ') : '안 걸림'}`);
            assert.ok(by.length > 0, `변이 '${m.name}' 가 어떤 검사에도 안 걸림 ${JSON.stringify(r)}`);
        }
        finally
        {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    }
    console.log('T-39 변이:\n  ' + caught.join('\n  '));
});
