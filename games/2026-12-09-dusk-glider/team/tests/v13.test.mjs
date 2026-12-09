// 기능 : design v1.3 바뀐 규칙 — R1 공중 누름 diveMul · R3 막힌 이륙(pressQuality · blocked · blockedTakeoffs) · R6 불씨 중 완벽 해 · R10 줄 완성 보너스 (T-33)
// 기대값은 design.md v1.3 문장 + data.js 에서만 만든다. 코어는 불러 돌리기만 한다. seed 고정.
// 값이 0 일 때와 아닐 때 둘 다 뜻이 맞는지 보려고 `{ ...DATA, key: 값 }` 판도 같이 돌린다(값을 박는 것은 그 판뿐 — data.js 판은 data.js 값).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, V, createGame, step, groundY, groundSlope, predictLanding, kindOf, thetaDeg, putAir, putGround, findX, speedOf, slopeBot, lcg, count, expectZone, zoneCapOf } from './helpers.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const DEGR = Math.PI / 180;
const DEG = 180 / Math.PI;
const vary = (o) => Object.freeze({ ...DATA, ...o });

// ── data.js 에 v1.3 이름이 있다 (design 'DATA 이름' 표)
test('v1.3 DATA: diveMul · feverPerfectTime · dustLineTime · dustLineScore 가 data.js 에 있고, diveMul ≥ heavyMul (R1 T-27), 보너스 ≥ 0', () =>
{
    for (const k of ['diveMul', 'feverPerfectTime', 'dustLineTime', 'dustLineScore'])
    {
        const v = V(k);
        assert.equal(typeof v, 'number', `${k} 는 숫자`);
        assert.ok(Number.isFinite(v) && v >= 0, `${k} = ${v}`);
    }
    assert.ok(V('diveMul') >= DATA.heavyMul, `diveMul ${V('diveMul')} < heavyMul ${DATA.heavyMul}`);
});

// ── R1 (v1.3)
test('R1 (v1.3): 공중 한 스텝 vy 변화 — 누름 −gravity×diveMul×dt · 뗌 −gravity×dt (data.js · diveMul=heavyMul · heavyMul×2 · ×3 판, 기류 밖)', () =>
{
    const Ds = [['data.js', null], ['=heavyMul', vary({ diveMul: DATA.heavyMul })], ['×2', vary({ diveMul: DATA.heavyMul * 2 })], ['×3', vary({ diveMul: DATA.heavyMul * 3 })]];
    for (const [name, D0] of Ds)
    {
        const D = D0 ?? DATA;
        const dive = D0 ? D.diveMul : V('diveMul');
        for (const vy0 of [0, 6, -9])
        {
            for (const press of [false, true])
            {
                const s = createGame(11, D);
                assert.equal(s.updrafts.some((u) => 150 >= u.x0 - 5 && 150 <= u.x1 + 5), false, '기류 밖이어야 함');
                putAir(s, 150, 25, 10, vy0);
                step(s, DT, { press });
                near(s.vy - vy0, -D.gravity * (press ? dive : 1) * DT, 1e-9, `${name} vy0=${vy0} press=${press}`);
            }
        }
    }
});

test('R1 (v1.3): 지면 누름 경사 가속은 heavyMul 그대로 — diveMul 을 바꿔도 지면 속력 변화 = −gravity×heavyMul×sinθ×dt', () =>
{
    for (const D of [DATA, vary({ diveMul: DATA.heavyMul * 3 })])
    {
        const s0 = createGame(21, D);
        const X = findX(s0, 40, 600, (x) => thetaDeg(s0, x) < -(DATA.flatSlope + 2) && thetaDeg(s0, x + 1) < -(DATA.flatSlope + 2), 0.1);
        assert.ok(X !== null, '내리막 자리');
        for (const press of [true, false])
        {
            const s = createGame(21, D);
            putGround(s, X, 20);
            const th = Math.atan(groundSlope(s, X));
            step(s, DT, { press });
            assert.equal(s.grounded, true);
            const g = D.gravity * (press ? D.heavyMul : 1);
            near(speedOf(s), 20 - g * Math.sin(th) * DT, 1e-6, `diveMul ${D.diveMul} press=${press} 지면 속력`);
        }
    }
});

// ── R3 (v1.3): 막힌 이륙
// design R4 · R12 · R1 의 공중 한 걸음 (판정 대조용 — 기대값을 따로 만든다)
function airStepDesign(D, s, b, press)
{
    let { x, y, vx, vy } = b;
    vy -= D.gravity * (press ? D.diveMul ?? NaN : 1) * DT;
    vx *= 1 - D.airDrag * DT;
    if (!press && s.updrafts.some((u) => x >= u.x0 && x <= u.x1)) vy += D.updraftAccel * DT;
    const sp = Math.hypot(vx, vy);
    const cap = zoneCapOf(D, b.zone ?? s.zone);   // (v1.4 R2) 그 스텝을 시작한 구간 상한
    if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
    return { x: x + vx * DT, y: y + vy * DT, vx, vy };
}
// design R5 표
function expectQuality(D, kind, press, diff)
{
    if (kind === 'down' && press) return 'perfect';
    if (kind === 'down' || kind === 'flat') return 'ok';
    return diff <= D.okAngle ? 'ok' : 'thud';
}
function expectSpeed(D, q, sp, feverAtLand, cap = D.maxSpeed)
{
    let ns;
    if (q === 'perfect') ns = sp + D.perfectBoost;
    else if (q === 'ok') ns = sp * D.okMul;
    else ns = Math.min(sp, Math.max(sp * D.thudMul, D.thudFloor));
    const minS = feverAtLand ? D.feverMinSpeed : D.minSpeed;
    return Math.min(cap, Math.max(minS, ns));
}

// 지면은 경사 봇, 공중은 무작위로 한 번 누름을 정하는 봇. 모든 takeoff · land 를 design 으로 대조한다.
function runBlocked(D, seed, seconds)
{
    const s = createGame(seed, D);
    const rnd = lcg(seed * 13 + 5);
    const out = { takeoffs: 0, thudTO: 0, lands: 0, blockedLands: 0, openLands: 0, shortLands: 0, fails: [] };
    let flightPQ;          // 지금 공중의 takeoff.pressQuality (undefined = 공중 아님)
    let pressAt = null;    // 이번 공중에서 누르기 시작할 airTime
    for (let i = 0; i < seconds / DT && s.alive; ++i)
    {
        s.daylight = 50; // 해 고정 (테스트 도구)
        let press;
        if (s.grounded) press = slopeBot(s);
        else
        {
            if (pressAt === null) pressAt = rnd() < 0.25 ? Infinity : rnd() * 1.4;
            press = s.airTime >= pressAt;
        }
        const before = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, grounded: s.grounded, fever: s.fever, airTime: s.airTime, zone: s.zone };
        const evs = step(s, DT, { press });
        const to = evs.find((e) => e.type === 'takeoff');
        const ld = evs.find((e) => e.type === 'land');
        if (to)
        {
            out.takeoffs++;
            // R3: 뜬 바로 그 스텝 뒤 상태에서 predictLanding(state, true).quality (못 닿으면 null)
            const want = s.grounded ? null : (predictLanding(s, true)?.quality ?? null);
            if (!('pressQuality' in to) || to.pressQuality !== want) out.fails.push({ seed, t: s.t, what: 'pressQuality', got: to.pressQuality, want });
            if (to.pressQuality === 'thud') out.thudTO++;
            flightPQ = to.pressQuality;
            pressAt = null;
        }
        if (ld)
        {
            out.lands++;
            const wantBlocked = flightPQ === 'thud';
            if (ld.blocked !== wantBlocked) out.fails.push({ seed, t: s.t, what: 'blocked', got: ld.blocked, want: wantBlocked });
            if (wantBlocked) out.blockedLands++; else out.openLands++;
            // 판정 · 속력은 blocked 와 무관 — design R5 표와 결과 속력으로 대조 (공중에서 시작한 스텝만)
            if (!before.grounded)
            {
                const b = airStepDesign(D, s, before, press);
                const th = Math.atan(groundSlope(s, b.x));
                const diff = Math.abs(Math.atan2(b.vy, b.vx) - th) * DEG;
                const q = expectQuality(D, kindOf(s, b.x), press, diff);
                const sp = Math.hypot(b.vx, b.vy);
                const feverAtLand = q !== 'thud' && (before.fever > 0 || count(evs, 'feverStart') > 0);
                // (v1.4 R2) 착지 결과도 지금 구간 상한 — 돌탑을 넘는 그 스텝이면 새 구간 상한(둘 중 작은 값)
                const ns = expectSpeed(D, q, sp, feverAtLand, Math.min(zoneCapOf(D, before.zone), zoneCapOf(D, s.zone)));
                if (ld.quality !== q || Math.abs(ld.x - b.x) > 1e-6 || Math.abs(speedOf(s) - ns) > 1e-6)
                {
                    out.fails.push({ seed, t: s.t, what: 'judge', blocked: ld.blocked, got: [ld.quality, ld.x, speedOf(s)], want: [q, b.x, ns] });
                }
            }
        }
        if (s.grounded && flightPQ !== undefined)
        {
            if (!ld) out.shortLands++; // minAirTime 미만 착지 — 사건 없음, 이 공중의 표시는 여기서 끝
            flightPQ = undefined;
            pressAt = null;
        }
    }
    if (s.blockedTakeoffs !== out.thudTO) out.fails.push({ seed, what: 'blockedTakeoffs', got: s.blockedTakeoffs, want: out.thudTO });
    return out;
}

test('R3 (v1.3): takeoff.pressQuality = 그 스텝 뒤 predictLanding(s,true).quality · 막힌 이륙의 land.blocked = true, 아니면 false · blockedTakeoffs = thud 이륙 수 · 판정 · 속력은 R5 표 그대로 (data.js · diveMul=heavyMul · ×2 판, seed 6개 × 120초)', () =>
{
    const Ds = [['data.js', DATA], ['diveMul=heavyMul', vary({ diveMul: DATA.heavyMul })], ['diveMul=heavyMul×2', vary({ diveMul: DATA.heavyMul * 2 })]];
    V('diveMul');
    let blockedAll = 0;
    for (const [name, D] of Ds)
    {
        const tot = { takeoffs: 0, thudTO: 0, lands: 0, blockedLands: 0, openLands: 0, shortLands: 0 };
        const fails = [];
        for (let seed = 41; seed <= 46; ++seed)
        {
            const r = runBlocked(D, seed, 120);
            for (const k of Object.keys(tot)) tot[k] += r[k];
            fails.push(...r.fails);
        }
        assert.deepEqual(fails.slice(0, 4), [], `${name}: 어긋남 ${fails.length}`);
        assert.ok(tot.takeoffs > 100 && tot.openLands > 50, `${name}: 표본 ${JSON.stringify(tot)}`);
        blockedAll += tot.blockedLands;
        console.log(`R3 v1.3 막힌 이륙 ${name}`, JSON.stringify(tot));
    }
    assert.ok(blockedAll > 0, '막힌 이륙 착지가 한 번도 안 나옴 — blocked=true 를 못 봄');
});

test('R3 (v1.3): minAirTime 미만 착지(사건 없음) 뒤 다음 공중은 제 이륙으로만 blocked 가 정해진다 — 막힌 이륙 뒤 짧게 닿고 다시 뜬 착지는 blocked=false', () =>
{
    // 막힌 이륙을 찾아, 그 공중을 minAirTime 전에 지면에 내려놓는다(테스트 도구) → 다음 막히지 않은 이륙의 착지
    let done = false;
    for (let seed = 41; seed <= 60 && !done; ++seed)
    {
        const s = createGame(seed, vary({ diveMul: DATA.heavyMul }));
        const rnd = lcg(seed * 13 + 5);
        let pressAt = null;
        const bot = () =>
        {
            if (s.grounded) { pressAt = null; return slopeBot(s); }
            if (pressAt === null) pressAt = rnd() < 0.25 ? Infinity : rnd() * 1.4;
            return s.airTime >= pressAt;
        };
        for (let i = 0; i < 120 / DT && s.alive && !done; ++i)
        {
            s.daylight = 50;
            const evs = step(s, DT, { press: bot() });
            const to = evs.find((e) => e.type === 'takeoff');
            if (!to || to.pressQuality !== 'thud' || s.grounded) continue;
            // 짧은 착지: 아직 airTime < minAirTime — 지면 바로 위로 내려 한 스텝 (테스트 도구)
            assert.ok(s.airTime < DATA.minAirTime);
            s.y = groundY(s, s.x) + 1e-4; s.vy = -5;
            const e2 = step(s, DT, { press: false });
            assert.equal(s.grounded, true, '짧은 착지가 안 됨');
            assert.equal(count(e2, 'land'), 0, 'minAirTime 미만 착지는 사건 없음 (R5)');
            // 다음 공중들: 착지의 blocked 는 그 공중의 takeoff.pressQuality === 'thud' 로만 정해진다
            let pq;
            for (let j = 0; j < 60 / DT && s.alive; ++j)
            {
                s.daylight = 50;
                const ev = step(s, DT, { press: bot() });
                const t2 = ev.find((e) => e.type === 'takeoff');
                if (t2) pq = t2.pressQuality;
                const l2 = ev.find((e) => e.type === 'land');
                if (l2)
                {
                    assert.notEqual(pq, undefined, '이륙 없이 land');
                    assert.equal(l2.blocked, pq === 'thud', `다음 공중(pressQuality ${pq}) blocked`);
                    if (pq !== 'thud') { done = true; break; }
                }
                if (s.grounded) pq = undefined;
            }
        }
    }
    assert.ok(done, '막힌 이륙 → 짧은 착지 → 막히지 않은 공중 장면을 못 찾음');
});

// ── R6 (v1.3): 불씨 중 완벽 착지는 해를 돌려준다
function stableDownX(s)
{
    return findX(s, 40, 600, (x) =>
    {
        for (let d = 0; d <= 0.8; d += 0.1) if (thetaDeg(s, x + d) > -(DATA.flatSlope + 1)) return false;
        return true;
    }, 0.1);
}
function stableUpX(s)
{
    return findX(s, 40, 600, (x) =>
    {
        for (let d = 0; d <= 0.8; d += 0.1) if (thetaDeg(s, x + d) < DATA.flatSlope + 1) return false;
        return true;
    }, 0.1);
}
// 경사 위에 거의 닿은 채로 diff° 땅 쪽으로 30 m/s. t = 0 (유예 중 → 해는 보너스로만 바뀜)
function landD(D, where, diff, { streak = 0, fever = 0, daylight = 30, press = true } = {})
{
    const s = createGame(51, D);
    const X = where === 'down' ? stableDownX(s) : stableUpX(s);
    assert.ok(X !== null);
    const th = Math.atan(groundSlope(s, X));
    const a = th - diff * DEGR;
    putAir(s, X, 0.002, 30 * Math.cos(a), 30 * Math.sin(a), 1);
    s.streak = streak; s.fever = fever; s.daylight = daylight;
    assert.ok(s.t + 6 * DT < DATA.graceTime, '유예 안');
    const evs = [];
    for (let i = 0; i < 6 && !s.grounded; ++i) evs.push(...step(s, DT, { press }));
    return { s, evs, land: evs.find((e) => e.type === 'land') };
}

test('R6 (v1.3): 불씨 중 완벽 → daylight + feverPerfectTime (상한 daylightMax), land.time = 실제 돌려준 해 (data.js · 0 · 1.5 판)', () =>
{
    const Ds = [['data.js', DATA, () => V('feverPerfectTime')], ['0', vary({ feverPerfectTime: 0 }), () => 0], ['1.5', vary({ feverPerfectTime: 1.5 }), () => 1.5]];
    for (const [name, D, fpt] of Ds)
    {
        const T = fpt();
        // 보통: 해 30
        let r = landD(D, 'down', 10, { streak: 4, fever: 1, daylight: 30 });
        assert.equal(r.land?.quality, 'perfect', name);
        near(r.s.daylight, Math.min(DATA.daylightMax, 30 + T), 1e-9, `${name}: 해`);
        near(r.land.time, Math.min(DATA.daylightMax, 30 + T) - 30, 1e-9, `${name}: land.time`);
        // 상한: daylightMax − T/2 → daylightMax, time = T/2
        const d0 = DATA.daylightMax - T / 2;
        r = landD(D, 'down', 10, { streak: 4, fever: 1, daylight: d0 });
        assert.equal(r.land?.quality, 'perfect');
        near(r.s.daylight, Math.min(DATA.daylightMax, d0 + T), 1e-9, `${name}: 상한 해`);
        assert.ok(r.s.daylight <= DATA.daylightMax + 1e-9);
        near(r.land.time, Math.min(DATA.daylightMax, d0 + T) - d0, 1e-9, `${name}: 상한 land.time`);
    }
});

test('R6 (v1.3): 불씨를 켜는 완벽 · 피버 밖 완벽 · 불씨 중 보통 · 불씨 중 쿵은 해를 안 돌려주고 land.time = 0 (feverPerfectTime 1.5 판 · data.js)', () =>
{
    for (const D of [vary({ feverPerfectTime: 1.5 }), DATA])
    {
        const cases = [
            ['불씨를 켜는 완벽', landD(D, 'down', 10, { streak: DATA.feverStreak - 1, fever: 0 }), 'perfect', (r) => assert.equal(count(r.evs, 'feverStart'), 1)],
            ['피버 밖 완벽', landD(D, 'down', 10, { streak: 0, fever: 0 }), 'perfect', null],
            ['불씨 중 보통 (내리막 뗌)', landD(D, 'down', 10, { streak: 4, fever: 1, press: false }), 'ok', null],
            ['불씨 중 보통 (스친 오르막)', landD(D, 'up', Math.max(1, DATA.okAngle - 15), { streak: 4, fever: 1 }), 'ok', null],
            ['불씨 중 쿵', landD(D, 'up', DATA.okAngle + 15, { streak: 4, fever: 1 }), 'thud', (r) => assert.equal(count(r.evs, 'feverEnd'), 1)],
        ];
        for (const [name, r, q, extra] of cases)
        {
            assert.equal(r.land?.quality, q, name);
            assert.equal(r.land.time, 0, `${name}: land.time`);
            near(r.s.daylight, 30, 1e-9, `${name}: 해 그대로`);
            if (extra) extra(r);
        }
    }
});

// ── R10 (v1.3): 줄 완성 보너스
const Z = DATA.zones;
function zoneX0(n) { let x = 0; for (let k = 1; k < n; ++k) x += Z[expectZone(k).idx].length; return x; }
// D 판으로 경사 봇이 x 까지 (해 고정)
function driveD(D, seed, xTarget)
{
    const s = createGame(seed, D);
    for (let i = 0; i < 4000 / DT && s.x < xTarget; ++i) { s.daylight = 50; step(s, DT, { press: slopeBot(s) }); }
    return s;
}
// 앞에 있는, 하나도 안 주운 줄 하나
function lineAhead(s, k = 0)
{
    const by = new Map();
    for (const d of s.dust) if (d.x > s.x + 5) { if (!by.has(d.line)) by.set(d.line, []); by.get(d.line).push(d); }
    const ls = [...by.values()].filter((ds) => ds.length === ds[0].lineSize && ds.every((d) => !d.taken)).map((ds) => ds.sort((a, b) => a.index - b.index));
    return ls[k] ?? null;
}
// 줄을 index 순으로 줍는다. 줍기 직전 해 = day, fever = fever
function pick(s, ds, { day, fever })
{
    return ds.map((d) =>
    {
        s.x = d.x; s.y = d.y; s.vx = 0.5; s.vy = 0; s.grounded = false; s.airTime = 1; s.fever = fever; s.daylight = day;
        const sc0 = s.score; const x0 = s.x;
        const mul = fever > 0 ? DATA.feverMul : 1;
        const evs = step(s, DT, { press: false });
        return { evs, dScore: s.score - sc0 - (s.x - x0) * DATA.distScore * mul, dDay: s.daylight - day + DT, mul };
    });
}

test('R10 (v1.3): 줄 완성 → 해 + dustLineTime (상한) · 점수 + dustLineScore × 배율 · dustLine.time; 하나 덜 주우면 보너스 없음 (data.js · 0/0 · 4/100 판, 피버 밖 · 피버 중 · 상한)', () =>
{
    const Ds = [
        ['data.js', DATA, () => [V('dustLineTime'), V('dustLineScore')]],
        ['0/0', vary({ dustLineTime: 0, dustLineScore: 0 }), () => [0, 0]],
        ['4/100', vary({ dustLineTime: 4, dustLineScore: 100 }), () => [4, 100]],
    ];
    const M = DATA.daylightMax;
    for (const [name, D, vals] of Ds)
    {
        const [LT, LS] = vals();
        const scenes = [
            ['피버 밖', { day: 30, fever: 0 }],
            ['피버 중', { day: 30, fever: 3 }],
            ['상한', { day: M - DATA.dustTime - LT / 2, fever: 0 }],
        ];
        for (const [sname, opt] of scenes)
        {
            const s = driveD(D, 81, zoneX0(2) + 10); // 구간 2 longslope (줄 있음)
            const ds = lineAhead(s);
            assert.ok(ds && ds.length >= DATA.dustMinPerLine, `${name} ${sname}: 앞에 줄`);
            const rs = pick(s, ds, opt);
            rs.forEach((r, i) =>
            {
                const last = i === ds.length - 1;
                const afterDust = Math.min(M, opt.day + DATA.dustTime);
                const afterLine = last ? Math.min(M, afterDust + LT) : afterDust;
                assert.equal(count(r.evs, 'dustLine'), last ? 1 : 0, `${name} ${sname} ${i}: dustLine`);
                near(r.dScore, (DATA.dustScore + (last ? LS : 0)) * r.mul, 1e-6, `${name} ${sname} ${i}: 점수`);
                near(r.dDay, afterLine - opt.day, 1e-6, `${name} ${sname} ${i}: 해`);
                if (last)
                {
                    const e = r.evs.find((q) => q.type === 'dustLine');
                    assert.equal(typeof e.time, 'number', 'dustLine.time');
                    near(e.time, afterLine - afterDust, 1e-9, `${name} ${sname}: dustLine.time`);
                }
            });
        }
        // 하나 덜 주우면: dustLine · 보너스 없음
        const s = driveD(D, 82, zoneX0(2) + 10);
        const ds = lineAhead(s);
        assert.ok(ds);
        for (const [i, r] of pick(s, ds.slice(1), { day: 30, fever: 0 }).entries())
        {
            assert.equal(count(r.evs, 'dustLine'), 0, `${name} 덜 줍기 ${i}`);
            near(r.dScore, DATA.dustScore, 1e-6, `${name} 덜 줍기 ${i}: 점수`);
            near(r.dDay, DATA.dustTime, 1e-6, `${name} 덜 줍기 ${i}: 해`);
        }
    }
});

// ── R13 (v1.3): 실제 판 점수에 줄 완성 · 불씨 완벽 해가 같이 맞는다 (보너스를 크게 한 판)
test('R13 · R6 · R10 (v1.3): 보너스 판(feverPerfectTime 1 · dustLineTime 4 · dustLineScore 100)에서 매 스텝 점수 · 해 변화가 design 합과 같다 (seed 3개 × 300초, 경사 봇 + 예고 금이면 누름, 줄은 별을 옮겨 줍게 함)', () =>
{
    const D = vary({ feverPerfectTime: 1, dustLineTime: 4, dustLineScore: 100 });
    let lines = 0;
    let fpts = 0;
    for (const seed of [111, 112, 113])
    {
        const s = createGame(seed, D);
        let checked = 0;
        let airPress = false;
        let queue = [];       // 별을 옮겨 줍게 할 줄 (테스트 도구 — 봇은 줄을 거의 다 먹지 못한다). 옮긴 뒤의 스텝도 똑같이 대조한다
        let forced = 0;
        for (let i = 0; i < 300 / DT && s.alive; ++i)
        {
            if (queue.length === 0 && forced < 4 && s.grounded)
            {
                const first = s.dust.find((d) => !d.taken && d.index === 0 && d.x > s.x + 3 && d.x < s.x + 8);
                const L = first ? s.dust.filter((d) => d.line === first.line) : [];
                if (L.length === first?.lineSize && L.every((d) => !d.taken)) { queue = L.sort((a, b) => a.index - b.index); forced++; }
            }
            if (queue.length > 0)
            {
                const d = queue.shift();
                s.x = d.x - 0.3; s.y = d.y; s.vx = 30; s.vy = 0; s.grounded = false; s.airTime = 1;
            }
            const b = { score: s.score, x: s.x, fever: s.fever, day: s.daylight, t: s.t };
            if (s.grounded) airPress = false;
            else if (i % 6 === 0) airPress = airPress || (predictLanding(s, false)?.quality !== 'perfect' && predictLanding(s, true)?.quality === 'perfect');
            const press = s.grounded ? slopeBot(s) : airPress;
            const evs = step(s, DT, { press });
            if ((b.fever > 0) !== (s.fever > 0)) continue; // 배율이 바뀌는 스텝은 뺀다
            if (evs.some((e) => e.type === 'gameOver')) continue;
            const mul = s.fever > 0 ? D.feverMul : 1;
            let want = (s.x - b.x) * D.distScore * mul;
            let wantDay = b.day;
            for (const e of evs)
            {
                if (e.type === 'land' && e.quality === 'perfect') { want += D.perfectScore * mul; if (b.fever > 0) { wantDay = Math.min(D.daylightMax, wantDay + D.feverPerfectTime); fpts++; } }
                if (e.type === 'zoneClear') { want += D.zoneScore * mul; wantDay = Math.min(D.daylightMax, wantDay + e.bonus); }
                if (e.type === 'dust') { want += D.dustScore * mul; wantDay = Math.min(D.daylightMax, wantDay + D.dustTime); }
                if (e.type === 'dustLine') { want += D.dustLineScore * mul; wantDay = Math.min(D.daylightMax, wantDay + D.dustLineTime); lines++; }
            }
            if (b.t + DT > D.graceTime + 1e-9) wantDay -= DT;
            near(s.score - b.score, want, 1e-6, `seed ${seed} t=${s.t.toFixed(2)} 점수`);
            // 사건 순서와 상한이 겹치는 드문 스텝은 상한 근처만 느슨히
            if (wantDay < D.daylightMax - 6) near(s.daylight, wantDay, 1e-6, `seed ${seed} t=${s.t.toFixed(2)} 해 ${JSON.stringify(evs.map((e) => e.type))}`);
            checked++;
        }
        assert.ok(checked > 1000);
    }
    assert.ok(fpts > 0, '불씨 중 완벽이 한 번도 없음');
    assert.ok(lines > 0, '줄 완성이 한 번도 없음');
    console.log(`R13 v1.3 보너스 판: 불씨 중 완벽 ${fpts} · 줄 완성 ${lines}`);
});
