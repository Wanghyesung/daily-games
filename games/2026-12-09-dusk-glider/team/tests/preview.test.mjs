// 기능 : R5-예고 predictLanding — 실제 판정과 같음 · state 를 안 바꿈 · 지면/못 닿음 null — 기대값 = design.md v1.2 + data.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, V, createGame, step, groundY, predictLanding, kindOf, putAir, putGround, findX, speedOf, slopeBot, lcg, count } from './helpers.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const PMAX = V('previewMax');

// 공중 한 판(이륙 → 착지) 동안 입력을 한 번 정하면 닿을 때까지 그대로 두는 봇.
// 이륙 뒤 delay 만큼 떼고 있다가 press 를 정하고, 그 순간 predictLanding(s, press) 를 받아 둔다.
function runAgreement(seed, seconds, D = DATA)
{
    const s = createGame(seed, D);
    const rnd = lcg(seed * 7 + 3);
    const out = { checked: 0, nulls: 0, none: 0, byQ: { perfect: 0, ok: 0, thud: 0 }, updraftFlights: 0, maxX: 0, fails: [] };
    let plan = null;   // { at, press, pred, t0, sawUp }
    for (let i = 0; i < seconds / DT && s.alive; ++i)
    {
        s.daylight = 50; // 해 고정 (테스트 도구)
        let press;
        if (s.grounded)
        {
            plan = null;
            press = slopeBot(s);
        }
        else
        {
            if (plan === null)
            {
                const r = rnd();
                plan = { at: s.airTime + (r < 0.3 ? 0 : rnd() * 1.2), press: rnd() < 0.6, pred: undefined, sawUp: false };
                if (r < 0.15) plan.press = false;
            }
            if (plan.pred === undefined && s.airTime >= plan.at)
            {
                plan.pred = predictLanding(s, plan.press);
                plan.t0 = s.t;
            }
            press = plan.pred === undefined ? false : plan.press;
        }
        const evs = step(s, DT, { press });
        if (plan && plan.pred !== undefined && count(evs, 'updraft') > 0) plan.sawUp = true;
        if (plan && plan.pred !== undefined && s.grounded)
        {
            const p = plan.pred;
            const land = evs.find((e) => e.type === 'land');
            if (p === null) out.nulls++;
            else
            {
                out.checked++;
                if (plan.sawUp) out.updraftFlights++;
                const actualQ = land ? land.quality : 'none';
                const tol = DT * Math.max(speedOf(s), 1) + 1e-6;
                const xHit = land ? land.x : s.x;
                if (p.quality === 'none') out.none++; else out.byQ[p.quality]++;
                if (actualQ !== p.quality || Math.abs(xHit - p.x) > tol || Math.abs((s.t - plan.t0) - p.t) > DT + 1e-6)
                {
                    out.fails.push({ seed, t: s.t.toFixed(3), pred: p, actualQ, xHit, dt: s.t - plan.t0 });
                }
            }
            plan = null;
        }
        out.maxX = s.x;
    }
    return out;
}

test('R5-예고: 입력을 안 바꾸면 실제 착지 판정 · x · 걸린 시간이 예고와 같다 (seed 12개 × 220초, 구간 4 기류 포함)', () =>
{
    const tot = { checked: 0, nulls: 0, none: 0, perfect: 0, ok: 0, thud: 0, up: 0 };
    const fails = [];
    let far = 0;
    for (let seed = 1; seed <= 12; ++seed)
    {
        const r = runAgreement(seed, 220);
        tot.checked += r.checked; tot.nulls += r.nulls; tot.none += r.none; tot.up += r.updraftFlights;
        for (const q of ['perfect', 'ok', 'thud']) tot[q] += r.byQ[q];
        fails.push(...r.fails);
        far = Math.max(far, r.maxX);
    }
    assert.deepEqual(fails.slice(0, 5), [], `불일치 ${fails.length}/${tot.checked}`);
    assert.ok(tot.checked > 500, `확인한 착지 ${tot.checked}`);
    assert.ok(tot.perfect > 20 && tot.ok > 20 && tot.thud > 5, `세 판정이 다 나와야 함 ${JSON.stringify(tot)}`);
    assert.ok(tot.up > 0, `기류를 지난 비행이 하나도 없음 (가장 멀리 x=${far})`);
    console.log('R5-예고 일치 집계', JSON.stringify(tot), '가장 먼 x', far.toFixed(0));
});

// (v1.3 R1 · R5-예고) 공중 누름 = gravity × diveMul 로 바뀐 뒤에도 예고 = 실제. data.js 값은 위 테스트가 본다(diveMul 을 data.js 에서 읽음).
// 여기서는 diveMul 이 heavyMul 과 확실히 다른 판 둘(하한 = heavyMul · 큰 값 heavyMul × 2)로 '같은 물리' 를 다시 본다.
test('R5-예고 (v1.3): diveMul 판 — data.js 값 · heavyMul · heavyMul×2 모두 입력을 안 바꾸면 실제 착지 판정 · x · 시간 = 예고 (seed 6개 × 150초씩)', () =>
{
    const variants = [
        ['data.js', DATA],
        ['diveMul=heavyMul', Object.freeze({ ...DATA, diveMul: DATA.heavyMul })],
        ['diveMul=heavyMul×2', Object.freeze({ ...DATA, diveMul: DATA.heavyMul * 2 })],
    ];
    V('diveMul'); // data.js 에 있어야 한다 (R1 v1.3)
    for (const [name, D] of variants)
    {
        const tot = { checked: 0, perfect: 0, ok: 0, thud: 0 };
        const fails = [];
        for (let seed = 31; seed <= 36; ++seed)
        {
            const r = runAgreement(seed, 150, D);
            tot.checked += r.checked;
            for (const q of ['perfect', 'ok', 'thud']) tot[q] += r.byQ[q];
            fails.push(...r.fails);
        }
        assert.deepEqual(fails.slice(0, 3), [], `${name}: 불일치 ${fails.length}/${tot.checked}`);
        assert.ok(tot.checked > 200, `${name}: 확인한 착지 ${tot.checked}`);
        assert.ok(tot.perfect > 10 && tot.ok > 10 && tot.thud > 0, `${name}: 세 판정이 다 나와야 함 ${JSON.stringify(tot)}`);
        console.log(`R5-예고 v1.3 ${name}`, JSON.stringify(tot));
    }
});

test('R5-예고: predictLanding 은 state 를 바꾸지 않는다 (호출 전후 깊은 비교, 공중 장면 여럿)', () =>
{
    const s = createGame(201, DATA);
    let checked = 0;
    for (let i = 0; i < 120 / DT && s.alive && checked < 40; ++i)
    {
        s.daylight = 50;
        step(s, DT, { press: s.grounded ? slopeBot(s) : (i % 50) > 25 });
        if (!s.grounded && i % 7 === 0)
        {
            const before = structuredClone(s);
            const a = predictLanding(s, true);
            const b = predictLanding(s, false);
            assert.deepStrictEqual(s, before, `t=${s.t.toFixed(3)}: state 가 바뀜`);
            // 같은 질문엔 같은 답
            assert.deepStrictEqual(predictLanding(s, true), a);
            assert.deepStrictEqual(predictLanding(s, false), b);
            checked++;
        }
    }
    assert.ok(checked >= 20, `공중 장면 ${checked}`);
});

test('R5-예고: 매 스텝 predictLanding 을 불러도 판 결과가 같다 (결정성, seed 3개 × 150초)', () =>
{
    for (const seed of [211, 212, 213])
    {
        const run = (probe) =>
        {
            const s = createGame(seed, DATA);
            const rnd = lcg(seed);
            let press = false;
            const log = [];
            for (let i = 0; i < 150 / DT && s.alive; ++i)
            {
                if (rnd() < 0.02) press = !press;
                if (probe) { predictLanding(s, true); predictLanding(s, false); }
                for (const e of step(s, DT, { press })) log.push(`${i}:${e.type}:${e.quality ?? ''}`);
            }
            return JSON.stringify({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, score: s.score, t: s.t, zone: s.zone, daylight: s.daylight, alive: s.alive, dust: s.dust, mires: s.mires, updrafts: s.updrafts, log });
        };
        assert.equal(run(true), run(false), `seed ${seed}`);
    }
});

test('R5-예고: 지면에서는 null · 결과 모양 {x, y, slopeKind, quality, t} · y = groundY(x) · slopeKind = 닿은 x 경사 종류 · t ≤ previewMax', () =>
{
    const s = createGame(221, DATA);
    assert.equal(s.grounded, true);
    assert.equal(predictLanding(s, true), null);
    assert.equal(predictLanding(s, false), null);
    let n = 0;
    for (const x of [60, 90, 130, 170, 220])
    {
        for (const press of [true, false])
        {
            putAir(s, x, 6, 22, 3, 1);
            const p = predictLanding(s, press);
            assert.ok(p !== null, `x ${x}`);
            assert.deepEqual(Object.keys(p).sort(), ['quality', 'slopeKind', 't', 'x', 'y']);
            near(p.y, groundY(s, p.x), 1e-9, 'y = groundY(x)');
            assert.equal(p.slopeKind, kindOf(s, p.x), 'slopeKind');
            assert.ok(['perfect', 'ok', 'thud'].includes(p.quality));
            assert.ok(p.t > 0 && p.t <= PMAX + 1e-9, `t ${p.t}`);
            n++;
        }
    }
    assert.ok(n === 10);
});

test('R5-예고: 누르면 더 빨리 · 더 가까이 닿는다 (R1 · R4 같은 물리)', () =>
{
    const s = createGame(222, DATA);
    for (const x of [80, 140, 200])
    {
        putAir(s, x, 10, 25, 2, 1);
        const hard = predictLanding(s, true);
        const soft = predictLanding(s, false);
        assert.ok(hard && soft);
        assert.ok(hard.t < soft.t, `x ${x}: 누름 t ${hard.t} ≥ 뗌 t ${soft.t}`);
        assert.ok(hard.x < soft.x, `x ${x}: 누름 x ${hard.x} ≥ 뗌 x ${soft.x}`);
    }
});

test('R5-예고: previewMax 초 안에 못 닿으면 null', () =>
{
    const s = createGame(223, DATA);
    // 떼고 떨어지는 높이 상한 ≈ gravity × previewMax² / 2 (+ 위로 던짐). 그보다 훨씬 높이 둔다.
    const h = 4 * (DATA.gravity * DATA.heavyMul * PMAX * PMAX / 2 + DATA.maxSpeed * PMAX);
    putAir(s, 100, h, 20, 0, 1);
    assert.equal(predictLanding(s, false), null);
    assert.equal(predictLanding(s, true), null);
});

test('R5-예고: minAirTime 전에 닿으면 quality = none, 실제로도 land 사건이 없다', () =>
{
    const s = createGame(224, DATA);
    const x = findX(s, 60, 300, (q) => true);
    putAir(s, x, 0.01, 20, -2, 0);
    const p = predictLanding(s, true);
    assert.ok(p);
    assert.equal(p.quality, 'none');
    let lands = 0;
    for (let i = 0; i < 10 && !s.grounded; ++i) lands += count(step(s, DT, { press: true }), 'land');
    assert.equal(s.grounded, true);
    assert.equal(lands, 0);
});

test('R5-예고: 기류 기둥 위에서 떼면 R12 가속을 넣어 예고한다 — 예고 x 와 실제 x 가 같다', () =>
{
    const s = createGame(225, DATA);
    let it = null;
    for (let i = 0; i < 400 / DT && !it; ++i)
    {
        s.daylight = 50;
        step(s, DT, { press: slopeBot(s) });
        it = s.updrafts.find((u) => u.x0 > s.x + 30) ?? null;
    }
    assert.ok(it, '기류를 못 찾음');
    let tested = 0;
    for (const off of [-10, -5, 0, 5])
    {
        const cx = (it.x0 + it.x1) / 2 + off;
        putAir(s, cx, 3, 40, -2, 1);
        s.fever = 0;
        const p = predictLanding(s, false);
        assert.ok(p, `off ${off}`);
        let land = null;
        let up = 0;
        for (let i = 0; i < (PMAX + 1) / DT && !s.grounded; ++i)
        {
            s.daylight = 50;
            const evs = step(s, DT, { press: false });
            up += count(evs, 'updraft');
            land = evs.find((e) => e.type === 'land') ?? land;
        }
        assert.ok(land, `off ${off}: 착지 없음`);
        assert.equal(land.quality, p.quality, `off ${off}`);
        near(land.x, p.x, DT * DATA.maxSpeed, `off ${off} x`);
        assert.ok(up > 0, `off ${off}: 기둥을 안 지남`);
        tested++;
        it.entered = false;
    }
    assert.equal(tested, 4);
});
