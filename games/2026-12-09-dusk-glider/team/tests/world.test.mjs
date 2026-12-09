// 기능 : R7 해 · R8 구간/돌탑/루프 · R9 지형 · R10 별가루 · R11 수렁 · R12 기류 · R13 점수 · R14 시작 안전 · 결정성 — 기대값 = design.md v1.2 + data.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, V, dustArcsOf, kindOf, createGame, step, groundY, groundSlope, zoneInfo, putAir, putGround, findX, speedOf, slopeBot, lcg, count, expectZone, driveTo } from './helpers.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const Z = DATA.zones;
const N = Z.length;

// 구간 경계 (design R8: 구간 i 길이 = zones[i].length, 시작점부터 이어 붙임)
function zoneBounds(nMax, x0 = 0)
{
    const out = [];
    let x = x0;
    for (let n = 1; n <= nMax; ++n)
    {
        const { idx } = expectZone(n);
        out.push({ n, idx, x0: x, x1: x + Z[idx].length });
        x += Z[idx].length;
    }
    return out;
}

// ── 긴 판 하나를 한 번만 돌려 여러 테스트가 본다 (seed 고정, 해 고정 — 구간 9 까지)
const LONG_SEED = 101;
const BOUNDS = zoneBounds(9);
const long = (() =>
{
    const clears = [];
    const dust = new Map();
    const mires = new Map();
    const ups = new Map();
    const cairns = new Map();
    const heights = [];   // [x, groundY]
    const extremes = [];  // { x, y, peak } — 지형이 만들어졌을 때 groundSlope 부호가 바뀌는 자리를 이분 탐색
    let nextSample = 0;
    let nextSlope = 0;
    let prevSlope = null;
    let probe = null;
    const s = driveTo(LONG_SEED, BOUNDS[8].x0 + 5, {
        onStep: (st, evs, before) =>
        {
            for (const e of evs) if (e.type === 'zoneClear') clears.push({ e, before, after: { daylight: st.daylight, score: st.score, zone: st.zone, x: st.x, fever: st.fever } , evs });
            for (const d of st.dust) { const k = `${d.line}:${d.x}`; if (!dust.has(k)) dust.set(k, { ...d, h: d.y - groundY(st, d.x), ref: d }); }
            for (const m of st.mires) if (!mires.has(m.x0)) mires.set(m.x0, { x0: m.x0, x1: m.x1 });
            for (const u of st.updrafts) ups.set(u.x0, { x0: u.x0, x1: u.x1 });
            for (const c of st.cairns) cairns.set(c.x, c);
            while (nextSample < st.x + 200) { heights.push([nextSample, groundY(st, nextSample)]); nextSample += 1; }
            while (nextSlope < st.x + 200)
            {
                const g = groundSlope(st, nextSlope);
                if (prevSlope !== null && Math.sign(g) !== Math.sign(prevSlope) && g !== 0)
                {
                    let lo = nextSlope - 0.25;
                    let hi = nextSlope;
                    for (let k = 0; k < 40; ++k) { const m = (lo + hi) / 2; if (Math.sign(groundSlope(st, m)) === Math.sign(prevSlope)) lo = m; else hi = m; }
                    const x = (lo + hi) / 2;
                    extremes.push({ x, y: groundY(st, x), peak: prevSlope > 0 });
                }
                if (g !== 0) prevSlope = g;
                nextSlope += 0.25;
            }
        },
    });
    return { s, clears, dust: [...dust.values()], mires: [...mires.values()], ups: [...ups.values()], cairns: [...cairns.values()], heights, extremes };
})();

// ── R7
test('R7: daylight 는 daylightStart 에서 시작하고, 유예 뒤 매초 1씩 준다 (보너스 없는 스텝 — v1.3 불씨 중 완벽 스텝도 뺀다)', () =>
{
    const s = createGame(61, DATA);
    assert.equal(s.daylight, DATA.daylightStart);
    let checked = 0;
    for (let i = 0; i < 40 / DT && s.alive; ++i)
    {
        const d0 = s.daylight;
        const t0 = s.t;
        const f0 = s.fever;
        const evs = step(s, DT, { press: slopeBot(s) });
        // 보너스 스텝은 뺀다: 돌탑(R8) · 별가루(R10, 줄 완성 포함) · (v1.3 R6) 불씨 중 완벽 착지
        if (evs.some((e) => e.type === 'zoneClear' || e.type === 'dust')) continue;
        if (f0 > 0 && evs.some((e) => e.type === 'land' && e.quality === 'perfect')) continue;
        // 그 밖의 스텝(불씨를 켜는 완벽 · 피버 밖 완벽 · 보통 · 쿵 포함)은 해를 돌려주지 않는다
        if (t0 >= DATA.graceTime + DT) { near(s.daylight, d0 - DT, 1e-9, `t=${t0.toFixed(2)} 해`); checked++; }
    }
    assert.ok(checked > 1000);
});

test('R7: 해가 0 이하면 alive=false · gameOver 한 번 · 그 뒤 step 은 아무것도 안 한다; duskWarn 은 한 번', () =>
{
    for (const seed of [1, 2, 3])
    {
        const s = createGame(seed, DATA);
        let over = 0;
        let warns = 0;
        let warnAt = null;
        for (let i = 0; i < 1200 / DT && s.alive; ++i)
        {
            const d0 = s.daylight;
            const evs = step(s, DT, { press: false });
            over += count(evs, 'gameOver');
            if (count(evs, 'duskWarn')) { warns++; warnAt = { d0, d1: s.daylight }; }
        }
        assert.equal(s.alive, false, `seed ${seed}: 안 끝남`);
        assert.equal(over, 1);
        assert.ok(s.daylight <= 0);
        assert.equal(warns, 1, 'duskWarn 횟수');
        assert.ok(warnAt.d0 >= DATA.duskWarn && warnAt.d1 < DATA.duskWarn, 'duskWarn 은 처음 내려갈 때');
        const snap = JSON.stringify([s.x, s.score, s.t]);
        assert.deepEqual(step(s, 1, { press: true }), []);
        assert.equal(JSON.stringify([s.x, s.score, s.t]), snap, '죽은 뒤 움직임');
    }
});

// ── R8
test('R8: 돌탑을 지나면 zoneClear{zone,bonus}, daylight += timeBonus(상한 daylightMax), 점수 + zoneScore × 배율, zone + 1', () =>
{
    assert.ok(long.clears.length >= 8, `구간 9 까지 못 감 (clear ${long.clears.length})`);
    long.clears.forEach((c, i) =>
    {
        const n = i + 1;
        const { idx, loops } = expectZone(n);
        const want = Z[idx].timeBonus * Math.pow(DATA.loopTimeMul, loops);
        assert.equal(c.e.zone, n, '사건 zone');
        near(c.e.bonus, want, 1e-9, `구간 ${n} bonus`);
        assert.equal(c.after.zone, n + 1, 'zone + 1');
        near(c.after.daylight, Math.min(DATA.daylightMax, c.before.daylight + want) - DT, 1e-6, `구간 ${n} 해`);
        const mul = c.before.fever > 0 && c.after.fever > 0 ? DATA.feverMul : (c.before.fever > 0 || c.after.fever > 0 ? null : 1);
        if (mul !== null && !c.evs.some((e) => e.type === 'land' || e.type === 'dust'))
        {
            const dist = (c.after.x - c.before.x) * DATA.distScore * mul;
            near(c.after.score - c.before.score, DATA.zoneScore * mul + dist, 1e-6, `구간 ${n} 점수`);
        }
    });
});

test('R8: 해 상한 — 많이 남았을 때 돌탑 보너스가 daylightMax 를 넘기지 않는다', () =>
{
    const s = driveTo(62, BOUNDS[0].x1 - 3, { daylight: DATA.daylightMax - 1 });
    let clear = null;
    for (let i = 0; i < 600 && !clear; ++i)
    {
        s.daylight = DATA.daylightMax - 1;
        const evs = step(s, DT, { press: false });
        clear = evs.find((e) => e.type === 'zoneClear');
    }
    assert.ok(clear);
    assert.ok(s.daylight <= DATA.daylightMax + 1e-9, `해 ${s.daylight}`);
});

test('R8: 돌탑 x = 구간 길이를 이어 붙인 자리, 지나는 순간 사건', () =>
{
    const xs = long.cairns.map((c) => c.x).sort((a, b) => a - b);
    for (let n = 1; n <= 8; ++n)
    {
        const want = BOUNDS[n - 1].x1;
        assert.ok(xs.some((x) => Math.abs(x - want) < 1e-6), `구간 ${n} 돌탑 ${want} 없음 (${xs.slice(0, 10)})`);
        const c = long.clears[n - 1];
        assert.ok(c.before.x < want && c.after.x >= want, `구간 ${n} 사건 위치 ${c.before.x}→${c.after.x}`);
    }
});

test('R8: 마지막 구간 뒤 loopFrom 부터 돌고, 바퀴마다 보너스 × loopTimeMul (zoneInfo)', () =>
{
    for (let n = 1; n <= 20; ++n)
    {
        const want = expectZone(n);
        const got = zoneInfo(DATA, n);
        assert.equal(got.idx, want.idx, `구간 ${n} idx`);
        assert.equal(got.loops, want.loops, `구간 ${n} loops`);
    }
    // 끝이 난다: 보너스가 계속 줄어든다
    const b = (n) => { const { idx, loops } = expectZone(n); return Z[idx].timeBonus * Math.pow(DATA.loopTimeMul, loops); };
    assert.ok(b(N + 1) < Z[DATA.loopFrom].timeBonus);
    assert.ok(b(N + 1 + 5 * (N - DATA.loopFrom)) < b(N + 1));
});

// ── R9
test('R9: 구간 성격 순서 ripple → longslope → mire → updraft → cliff → mix (v1.3: 구간 5 cliff 를 둘로 나눠도 순서는 그대로)', () =>
{
    // design v1.3 'DATA 이름' zones: 구간 5 를 둘로 나눠도 된다 — 그때도 kind 순서는 R9 그대로. 이어진 같은 kind 는 하나로 본다
    const kinds = Z.map((z) => z.kind);
    const runs = kinds.filter((k, i) => i === 0 || kinds[i - 1] !== k);
    assert.deepEqual(runs, ['ripple', 'longslope', 'mire', 'updraft', 'cliff', 'mix']);
    assert.equal(kinds.filter((k) => k === 'cliff').length <= 2, true, '나눈 것은 구간 5 cliff 뿐 (둘까지)');
    for (const k of ['ripple', 'longslope', 'mire', 'updraft', 'mix']) assert.equal(kinds.filter((q) => q === k).length, 1, `${k} 하나`);
    assert.equal(kinds[DATA.loopFrom], 'mix', 'loopFrom 은 mix');
    const s = long.s;
    for (const z of s.zoneList ?? [])
    {
        const want = expectZone(z.n);
        if (z.kind !== undefined) assert.equal(z.kind, Z[want.idx].kind, `구간 ${z.n} kind`);
    }
});

test('R9: 같은 seed 면 같은 지형, 다른 seed 면 다른 지형', () =>
{
    const a = createGame(71, DATA);
    const b = createGame(71, DATA);
    const c = createGame(72, DATA);
    let diff = 0;
    for (let x = 0; x < 300; x += 0.5)
    {
        assert.equal(groundY(a, x), groundY(b, x));
        assert.equal(groundSlope(a, x), groundSlope(b, x));
        if (Math.abs(groundY(a, x) - groundY(c, x)) > 1e-6) diff++;
    }
    assert.ok(diff > 100, '다른 seed 인데 지형이 같다');
});

function zoneHeights(n, pad = 20)
{
    const { x0, x1 } = BOUNDS[n - 1];
    return long.heights.filter(([x]) => x >= x0 + pad && x <= x1 - pad).map(([, y]) => y);
}

test('R9: 언덕 높이 — ripple 은 낮고, longslope · cliff 는 ripple 보다 크게 오르내린다 (amp 순서)', () =>
{
    const range = (ys) => Math.max(...ys) - Math.min(...ys);
    const r1 = range(zoneHeights(1));
    const r2 = range(zoneHeights(2));
    const r5 = range(zoneHeights(5));
    const [, hi] = DATA.terrain.ampJitter;
    assert.ok(r1 <= 2 * Z[0].amp * hi + 0.5, `ripple 높이 폭 ${r1}`);
    assert.ok(r2 > r1, `longslope ${r2} ≤ ripple ${r1}`);
    assert.ok(r5 > r1, `cliff ${r5} ≤ ripple ${r1}`);
});

test('R9: ripple 언덕 수 ≈ length / wave (waveJitter 안)', () =>
{
    const ys = zoneHeights(1, 0);
    let minima = 0;
    for (let i = 1; i < ys.length - 1; ++i) if (ys[i] < ys[i - 1] && ys[i] <= ys[i + 1]) minima++;
    const [lo, hi] = DATA.terrain.waveJitter;
    const L = Z[0].length;
    assert.ok(minima >= Math.floor(L / (Z[0].wave * hi)) - 1 && minima <= Math.ceil(L / (Z[0].wave * lo)) + 1, `골 ${minima}개`);
});

// ── R10
// R10 v1.1~1.2: 별가루 '줄'. 줄 = 같은 line 번호. 줄의 마루 = 첫 별가루 바로 앞(왼쪽)의 마루(지형에서 직접 찾은 극대).
const SAMPLED_TO = BOUNDS[7].x1; // 구간 1~8 (긴 판은 구간 9 입구 + 200 m 까지 극대를 찾았다)
const CRESTS = long.extremes.filter((e) => e.peak);
const VALLEYS = long.extremes.filter((e) => !e.peak);
const zoneOfX = (x) => BOUNDS.find((b) => x >= b.x0 && x < b.x1) ?? null;
const LINES = (() =>
{
    const m = new Map();
    for (const d of long.dust)
    {
        if (!m.has(d.line)) m.set(d.line, []);
        m.get(d.line).push(d);
    }
    return [...m.entries()].map(([line, ds]) =>
    {
        ds.sort((a, b) => a.x - b.x);
        const crest = CRESTS.filter((c) => c.x < ds[0].x).at(-1) ?? null;
        return { line, ds, crest, zone: crest ? zoneOfX(crest.x) : null };
    }).filter((l) => l.ds[l.ds.length - 1].x < SAMPLED_TO); // 지형 극대를 다 찾은 범위 안만
})();

// 고르게 = 고른 자리(후보 번호)들 사이 간격(끝에서 처음으로 도는 간격 포함)의 최대 − 최소 ≤ 2
// (구간 경계 바로 옆 마루/골을 후보로 치느냐에 따라 한 칸씩 흔들릴 수 있어 2 를 둔다 — 한 곳 몰림은 이보다 훨씬 크다)
function evenGaps(pos, n)
{
    if (pos.length < 2) return [];
    const g = [];
    for (let i = 1; i < pos.length; ++i) g.push(pos[i] - pos[i - 1]);
    g.push(n - pos[pos.length - 1] + pos[0]);
    return g;
}

test('R10: 구간마다 별가루 줄이 dustArcs 개 (구간 1~8, seed 101)', () =>
{
    for (let n = 1; n <= 8; ++n)
    {
        const { idx } = expectZone(n);
        const ls = LINES.filter((l) => l.zone && l.zone.n === n);
        assert.equal(ls.length, dustArcsOf(idx), `구간 ${n} (${Z[idx].kind}) 줄 수 — 줄: ${ls.map((l) => `${l.line}(${l.ds.length}개)`).join(' ')}`);
    }
    assert.ok(LINES.every((l) => l.zone !== null), '마루를 못 찾은 줄');
});

// (v1.2) 줄 길이 · 포물선 · 끊긴 자리 · 짧은 줄 dustLine 은 r10r11-v12.test.mjs (seed 1~20)

test('R10: 줄은 서로 다른 마루에, 구간 안 마루들 사이에 고르게 (구간 2 longslope · 3 mire)', () =>
{
    for (const n of [2, 3])
    {
        const { x0, x1 } = BOUNDS[n - 1];
        const cs = CRESTS.filter((c) => c.x > x0 && c.x < x1);
        const pos = LINES.filter((l) => l.zone && l.zone.n === n).map((l) => cs.indexOf(l.crest)).sort((a, b) => a - b);
        assert.ok(pos.every((p) => p >= 0), `구간 ${n}: 구간 밖 마루`);
        assert.equal(new Set(pos).size, pos.length, `구간 ${n}: 한 마루에 줄 둘`);
        const g = evenGaps(pos, cs.length);
        if (g.length) assert.ok(Math.max(...g) - Math.min(...g) <= 2, `구간 ${n}: 마루 ${cs.length}개 중 ${pos} — 간격 ${g}`);
    }
});

test('R10: updraft 구간은 줄의 절반을 기류 기둥이 있는 마루에 둔다', () =>
{
    let seen = 0;
    for (let n = 1; n <= 8; ++n)
    {
        const { idx } = expectZone(n);
        if (Z[idx].kind !== 'updraft') continue;
        const ls = LINES.filter((l) => l.zone && l.zone.n === n);
        const onUp = ls.filter((l) => long.ups.some((u) => l.crest.x >= u.x0 && l.crest.x <= u.x1)).length;
        assert.ok(onUp >= Math.floor(ls.length / 2) && onUp <= Math.ceil(ls.length / 2), `구간 ${n}: 줄 ${ls.length} 중 기둥 마루 ${onUp}`);
        seen++;
    }
    assert.ok(seen >= 1);
});

test('R10 (v1.3): 한 줄을 다 주우면 dustLine 한 번 + 줄 완성 보너스(해 dustLineTime · 점수 dustLineScore · dustLine.time), 덜 주우면 없음', () =>
{
    const s = driveTo(81, BOUNDS[3].x0 + 10); // 구간 4 (줄 넷)
    const byLine = new Map();
    for (const d of s.dust) if (d.x > s.x + 5) { if (!byLine.has(d.line)) byLine.set(d.line, []); byLine.get(d.line).push(d); }
    const ls = [...byLine.values()].filter((ds) => ds.length >= 2 && ds.every((d) => !d.taken)).map((ds) => ds.sort((a, b) => a.x - b.x));
    assert.ok(ls.length >= 2, `앞에 줄이 둘 이상 있어야 함 (${ls.length})`);
    const hit = (d) =>
    {
        s.x = d.x; s.y = d.y; s.vx = 0.5; s.vy = 0; s.grounded = false; s.airTime = 1; s.fever = 0; s.daylight = 30;
        const sc0 = s.score; const x0 = s.x;
        const evs = step(s, DT, { press: false });
        return { evs, dScore: s.score - sc0 - (s.x - x0) * DATA.distScore, dDay: s.daylight - 30 };
    };
    // 줄 A: 다 줍는다
    const A = ls[0];
    let lineEvents = 0;
    A.forEach((d, i) =>
    {
        const r = hit(d);
        assert.equal(count(r.evs, 'dust'), 1, `A ${i}`);
        const le = count(r.evs, 'dustLine');
        lineEvents += le;
        assert.equal(le, i === A.length - 1 ? 1 : 0, `A ${i}: dustLine 은 마지막에만`);
        // (v1.3 R10) 마지막(줄 완성) 에만 + dustLineScore × 배율(피버 0 → 1) · 해 + dustLineTime (30 에서 시작 — 상한 밖)
        const last = i === A.length - 1;
        const wantDay = Math.min(DATA.daylightMax, Math.min(DATA.daylightMax, 30 + DATA.dustTime) + (last ? V('dustLineTime') : 0)) - 30 - DT;
        near(r.dScore, DATA.dustScore + (last ? V('dustLineScore') : 0), 1e-6, `A ${i}: 점수`);
        near(r.dDay, wantDay, 1e-6, `A ${i}: 해`);
        if (last)
        {
            const le = r.evs.find((e) => e.type === 'dustLine');
            near(le.time, Math.min(DATA.daylightMax, 30 + DATA.dustTime + V('dustLineTime')) - Math.min(DATA.daylightMax, 30 + DATA.dustTime), 1e-9, 'dustLine.time = 실제 돌려준 해');
        }
    });
    assert.equal(lineEvents, 1);
    // 다시 지나가도 없다
    assert.equal(count(hit(A[A.length - 1]).evs, 'dustLine'), 0, '같은 줄 dustLine 두 번');
    // 줄 B: 하나 빼고 줍는다
    const B = ls[1];
    let bLine = 0;
    for (const d of B.slice(1))
    {
        const r = hit(d);
        bLine += count(r.evs, 'dustLine');
        near(r.dScore, DATA.dustScore, 1e-6, 'B: 덜 주운 줄은 별가루 몫만 (줄 보너스 없음)');
        near(r.dDay, DATA.dustTime - DT, 1e-6, 'B: 덜 주운 줄은 해도 별가루 몫만');
    }
    assert.equal(bLine, 0, '덜 주웠는데 dustLine');
});


test('R10: 반지름 안에 들어오면 줍는다 — 점수 + dustScore, 해 + dustTime, 사건 dust, 한 번만', () =>
{
    const s = driveTo(81, BOUNDS[1].x0 + 10);
    const d = s.dust.find((q) => !q.taken && q.x > s.x + 5);
    assert.ok(d, '앞에 별가루가 있어야 함');
    s.fever = 0;
    s.daylight = 30;
    s.x = d.x - DATA.dustRadius * 0.5; s.y = d.y; s.vx = 1; s.vy = 0; s.grounded = false; s.airTime = 1;
    const sc0 = s.score;
    const x0 = s.x;
    const evs = step(s, DT, { press: false });
    assert.equal(count(evs, 'dust'), 1);
    assert.equal(d.taken, true);
    near(s.daylight, 30 + DATA.dustTime - DT, 1e-6, '해');
    near(s.score - sc0, DATA.dustScore + (s.x - x0) * DATA.distScore, 1e-6, '점수');
    // 다시 지나가도 없다
    s.x = d.x - DATA.dustRadius * 0.5; s.y = d.y; s.vx = 1; s.vy = 0; s.grounded = false;
    assert.equal(count(step(s, DT, { press: false }), 'dust'), 0);
});

test('R10: 반지름 밖이면 줍지 않는다, 해 상한 daylightMax', () =>
{
    const s = driveTo(82, BOUNDS[1].x0 + 10);
    const d = s.dust.find((q) => !q.taken && q.x > s.x + 5);
    s.x = d.x; s.y = d.y + DATA.dustRadius * 1.6; s.vx = 0.5; s.vy = 0; s.grounded = false; s.airTime = 1;
    assert.equal(count(step(s, DT, { press: false }), 'dust'), 0, '밖인데 주움');
    s.daylight = DATA.daylightMax - 0.5;
    s.x = d.x; s.y = d.y; s.vx = 0.5; s.vy = 0;
    assert.equal(count(step(s, DT, { press: false }), 'dust'), 1);
    assert.ok(s.daylight <= DATA.daylightMax + 1e-9);
});

// ── R11
test('R11: 수렁은 mire 성격 구간에 zones[i].mires 개, ripple 에는 없다', () =>
{
    for (let n = 1; n <= 8; ++n)
    {
        const { idx } = expectZone(n);
        const { x0, x1 } = BOUNDS[n - 1];
        const ms = long.mires.filter((m) => m.x0 >= x0 && m.x0 < x1);
        assert.equal(ms.length, Z[idx].mires ?? 0, `구간 ${n} (${Z[idx].kind}) 수렁 수`);
        for (const m of ms) near(m.x1 - m.x0, DATA.mireLength, 1e-6, '수렁 길이');
    }
});

function sceneAt(seed, listName, startN)
{
    const s = driveTo(seed, BOUNDS[startN - 1].x0 + 5);
    let it = s[listName].find((m) => m.x0 > s.x + 5);
    let guard = 0;
    while (!it && guard++ < 200000)
    {
        s.daylight = 50;
        step(s, DT, { press: slopeBot(s) });
        it = s[listName].find((m) => m.x0 > s.x + 5);
    }
    assert.ok(it, `${listName} 못 찾음`);
    return { s, it };
}

test('R11: 수렁 위를 지면으로 지나면 초당 mireDrag 비율로 감속 + mireEnter 한 번', () =>
{
    const { s, it } = sceneAt(91, 'mires', 3);
    const cx = (it.x0 + it.x1) / 2;
    putGround(s, cx, 20);
    s.fever = 0;
    const th = Math.atan(groundSlope(s, cx));
    const evs = step(s, DT, { press: true });
    assert.equal(count(evs, 'mireEnter'), 1);
    const g = DATA.gravity * DATA.heavyMul;
    near(speedOf(s), (20 - g * Math.sin(th) * DT) * (1 - DATA.mireDrag * DT), 2e-3, '수렁 감속');
    let more = 0;
    for (let i = 0; i < 20; ++i) more += count(step(s, DT, { press: true }), 'mireEnter');
    assert.equal(more, 0, '같은 수렁에서 mireEnter 가 또 남');
    // 오래 있어도 minSpeed 는 지킨다
    putGround(s, it.x0 + 0.5, 20);
    for (let i = 0; i < 0.3 / DT; ++i)
    {
        step(s, DT, { press: true });
        if (s.x > it.x1) break;
        assert.ok(speedOf(s) >= DATA.minSpeed - 1e-9);
    }
});

test('R11: 공중으로 넘으면 수렁 영향이 없다', () =>
{
    const { s, it } = sceneAt(92, 'mires', 3);
    const cx = (it.x0 + it.x1) / 2;
    putAir(s, cx, 8, 20, 0);
    const evs = step(s, DT, { press: false });
    assert.equal(count(evs, 'mireEnter'), 0);
    near(s.vx, 20 * (1 - DATA.airDrag * DT), 1e-9, '공중 vx');
});

// ── R12
test('R12: 기류는 updraft 성격 구간에 zones[i].updrafts 개, 폭 updraftWidth, ripple 에는 없다', () =>
{
    for (let n = 1; n <= 8; ++n)
    {
        const { idx } = expectZone(n);
        const { x0, x1 } = BOUNDS[n - 1];
        const us = long.ups.filter((u) => u.x0 >= x0 && u.x0 < x1);
        assert.equal(us.length, Z[idx].updrafts ?? 0, `구간 ${n} (${Z[idx].kind}) 기류 수`);
        for (const u of us) near(u.x1 - u.x0, DATA.updraftWidth, 1e-6, '기류 폭');
    }
});

test('R12: 기둥 안 · 공중 · 뗌이면 vy += updraftAccel·dt, 누르면 받지 않는다, updraft 사건 한 번', () =>
{
    const { s, it } = sceneAt(93, 'updrafts', 4);
    const cx = (it.x0 + it.x1) / 2;
    putAir(s, cx - 5, 10, 5, 0);
    let evs = step(s, DT, { press: false });
    assert.equal(count(evs, 'updraft'), 1);
    near(s.vy, (-DATA.gravity + DATA.updraftAccel) * DT, 1e-9, '뗌 vy');
    let more = 0;
    for (let i = 0; i < 10; ++i) more += count(step(s, DT, { press: false }), 'updraft');
    assert.equal(more, 0, '같은 기둥에서 updraft 사건이 또 남');
    putAir(s, cx, 10, 5, 0);
    step(s, DT, { press: true });
    near(s.vy, -DATA.gravity * V('diveMul') * DT, 1e-9, '누름 vy (v1.3 R1 공중 누름 = gravity × diveMul)');
});

test('R12: 기둥 안이어도 지면이면 받지 않는다', () =>
{
    const { s, it } = sceneAt(94, 'updrafts', 4);
    const cx = (it.x0 + it.x1) / 2;
    putGround(s, cx, 10);
    step(s, DT, { press: true });
    assert.equal(s.grounded, true);
    assert.ok(Math.abs(s.y - groundY(s, s.x)) < 1e-6);
});

// ── R11 · R12 v1.1: 펼침
test('R11: 수렁은 골 바닥 가운데에, 구간 첫 골부터 고르게, 서로 겹치지 않는다 (구간 3)', () =>
{
    const L = DATA.mireLength;
    const all = long.mires.filter((m) => m.x1 < SAMPLED_TO).sort((a, b) => a.x0 - b.x0);
    for (let i = 1; i < all.length; ++i) assert.ok(all[i].x0 >= all[i - 1].x1, `수렁 겹침 ${all[i - 1].x0}~${all[i - 1].x1} / ${all[i].x0}`);
    for (const m of all)
    {
        const c = (m.x0 + m.x1) / 2;
        assert.ok(VALLEYS.some((v) => Math.abs(v.x - c) < 0.05), `수렁 가운데 ${c} 가 골 바닥이 아님`);
    }
    const n = 3;
    const { x0, x1 } = BOUNDS[n - 1];
    const vs = VALLEYS.filter((v) => v.x - L / 2 >= x0 && v.x + L / 2 <= x1); // 구간 안에 다 들어가는 골
    const ms = all.filter((m) => m.x0 >= x0 && m.x0 < x1);
    assert.equal(ms.length, Z[expectZone(n).idx].mires);
    const pos = ms.map((m) => vs.findIndex((v) => Math.abs(v.x - (m.x0 + m.x1) / 2) < 0.05));
    assert.ok(pos.every((p) => p >= 0));
    assert.equal(pos[0], 0, `첫 수렁이 구간 첫 골이 아님 (${pos})`);
    const g = [];
    for (let i = 1; i < pos.length; ++i) g.push(pos[i] - pos[i - 1]);
    g.push(vs.length - pos[pos.length - 1]);
    assert.ok(Math.max(...g) - Math.min(...g) <= 2, `골 ${vs.length}개 중 ${pos} — 간격 ${g} (한 곳 몰림)`);
});

test('R12: 기류 기둥은 마루 가운데에, 고르게, 서로 겹치지 않는다 (구간 4)', () =>
{
    const W = DATA.updraftWidth;
    const all = long.ups.filter((u) => u.x1 < SAMPLED_TO).sort((a, b) => a.x0 - b.x0);
    for (let i = 1; i < all.length; ++i) assert.ok(all[i].x0 >= all[i - 1].x1, `기둥 겹침 ${all[i - 1].x0} / ${all[i].x0}`);
    for (const u of all)
    {
        const c = (u.x0 + u.x1) / 2;
        assert.ok(CRESTS.some((k) => Math.abs(k.x - c) < 0.05), `기둥 가운데 ${c} 가 마루가 아님`);
    }
    const n = 4;
    const { x0, x1 } = BOUNDS[n - 1];
    const cs = CRESTS.filter((k) => k.x - W / 2 >= x0 && k.x + W / 2 <= x1);
    const us = all.filter((u) => u.x0 >= x0 && u.x0 < x1);
    assert.equal(us.length, Z[expectZone(n).idx].updrafts);
    const pos = us.map((u) => cs.findIndex((k) => Math.abs(k.x - (u.x0 + u.x1) / 2) < 0.05));
    assert.ok(pos.every((p) => p >= 0));
    const g = evenGaps(pos, cs.length);
    assert.ok(Math.max(...g) - Math.min(...g) <= 2, `마루 ${cs.length}개 중 ${pos} — 간격 ${g} (한 곳 몰림)`);
});

// ── R13
test('R13 (v1.3): 점수 = 거리 × distScore × 배율 + 완벽 + 돌탑 + 별가루 + 줄 완성 (매 스텝 맞춤, seed 3개 실제 판)', () =>
{
    for (const seed of [111, 112, 113])
    {
        const s = createGame(seed, DATA);
        const x0 = s.x;
        let checked = 0;
        for (let i = 0; i < 400 / DT && s.alive; ++i)
        {
            const b = { score: s.score, x: s.x, fever: s.fever };
            const evs = step(s, DT, { press: slopeBot(s) && (i % 97 > 8) });
            assert.ok(Math.abs(s.distance - (s.x - x0)) < 1e-9, 'distance = 간 x 거리');
            if ((b.fever > 0) !== (s.fever > 0)) continue; // 배율이 바뀌는 스텝은 뺀다
            const mul = s.fever > 0 ? DATA.feverMul : 1;
            let want = (s.x - b.x) * DATA.distScore * mul;
            for (const e of evs)
            {
                if (e.type === 'land' && e.quality === 'perfect') want += DATA.perfectScore * mul;
                if (e.type === 'zoneClear') want += DATA.zoneScore * mul;
                if (e.type === 'dust') want += DATA.dustScore * mul;
                if (e.type === 'dustLine') want += V('dustLineScore') * mul; // (v1.3 R10 · R13) 줄 완성
            }
            near(s.score - b.score, want, 1e-6, `seed ${seed} t=${s.t.toFixed(2)} 점수 변화`);
            checked++;
        }
        assert.ok(checked > 1000);
        assert.ok(s.score > 0);
    }
});

// ── R14
test('R14: 시작 뒤 graceTime 동안 해가 줄지 않는다, 그 뒤 준다', () =>
{
    const s = createGame(121, DATA);
    while (s.t + DT < DATA.graceTime - 1e-9)
    {
        step(s, DT, { press: true });
        assert.equal(s.daylight, DATA.daylightStart, `t=${s.t.toFixed(3)}`);
    }
    for (let i = 0; i < 1 / DT; ++i) step(s, DT, { press: true });
    assert.ok(s.daylight < DATA.daylightStart);
    near(s.daylight, DATA.daylightStart - (s.t - DATA.graceTime), 2 * DT, '유예 뒤 해');
});

test('R14: 첫 구간(ripple)에는 수렁 · 기류가 없다 (seed 10개)', () =>
{
    for (let seed = 1; seed <= 10; ++seed)
    {
        const s = driveTo(seed, BOUNDS[0].x1 - 50);
        const all = [...s.mires, ...s.updrafts];
        assert.equal(all.filter((m) => m.x0 < BOUNDS[0].x1).length, 0, `seed ${seed}`);
    }
});

test('R14: 첫 구간은 내리막으로 시작하고, 첫 누름이 곧바로 가속이다 (seed 10개)', () =>
{
    for (let seed = 1; seed <= 10; ++seed)
    {
        const s = createGame(seed, DATA);
        const x0 = s.x;
        assert.ok(groundSlope(s, x0 + 2) < 0 && groundSlope(s, x0 + 5) < 0, `seed ${seed}: 시작이 내리막이 아님`);
        const v = {};
        for (const press of [false, true])
        {
            const t = createGame(seed, DATA);
            const v0 = speedOf(t);
            for (let i = 0; i < 0.5 / DT; ++i) step(t, DT, { press });
            v[press] = speedOf(t);
            if (press) assert.ok(v[press] > v0, `seed ${seed}: 눌렀는데 안 빨라짐`);
        }
        assert.ok(v[true] > v[false], `seed ${seed}: 누름 ${v[true]} ≤ 뗌 ${v[false]}`);
    }
});

test('R14: 다시 시작(createGame)하면 처음 값으로 돌아간다', () =>
{
    const s = createGame(131, DATA);
    assert.equal(s.zone, 1);
    assert.equal(s.score, 0);
    assert.equal(s.streak, 0);
    assert.equal(s.fever, 0);
    assert.equal(s.alive, true);
    assert.equal(s.grounded, true);
    assert.equal(s.distance, 0);
    assert.equal(s.t, 0);
});

// ── 결정성 (규칙 코어 약속)
function snapshot(s)
{
    return JSON.stringify({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, score: s.score, zone: s.zone, daylight: s.daylight, streak: s.streak, fever: s.fever, alive: s.alive, t: s.t, dust: s.dust, mires: s.mires, updrafts: s.updrafts, cairns: s.cairns });
}

test('결정성: 같은 seed + 같은 입력열 = 같은 결과 (무작위 입력 120초, seed 3개)', () =>
{
    for (const seed of [7, 8, 9])
    {
        const run = () =>
        {
            const s = createGame(seed, DATA);
            const rnd = lcg(seed);
            let press = false;
            const log = [];
            for (let i = 0; i < 120 * 60 && s.alive; ++i)
            {
                if (rnd() < 0.08) press = !press;
                for (const e of step(s, 1 / 60, { press })) log.push(`${i}:${e.type}:${e.quality ?? ''}`);
            }
            return { snap: snapshot(s), log: log.join(',') };
        };
        const a = run();
        const b = run();
        assert.equal(a.snap, b.snap);
        assert.equal(a.log, b.log);
    }
});

test('결정성: 큰 dt 는 fixedDt 로 쪼갠다 — 1/30 한 번 = 1/60 두 번 = fixedDt 여러 번', () =>
{
    const mk = () => createGame(141, DATA);
    const a = mk(); const b = mk(); const c = mk();
    for (let i = 0; i < 300; ++i)
    {
        const press = (i % 40) < 18;
        step(a, 1 / 30, { press });
        step(b, 1 / 60, { press }); step(b, 1 / 60, { press });
        const n = Math.round((1 / 30) / DT);
        for (let k = 0; k < n; ++k) step(c, DT, { press });
    }
    for (const k of ['x', 'y', 'score', 'daylight'])
    {
        near(a[k], c[k], 1e-6, `1/30 vs fixedDt ${k}`);
        near(b[k], c[k], 1e-6, `1/60 vs fixedDt ${k}`);
    }
});

test('결정성: 코어는 Math.random 을 쓰지 않는다', () =>
{
    const orig = Math.random;
    let calls = 0;
    Math.random = () => { calls++; return orig(); };
    try
    {
        const s = createGame(151, DATA);
        for (let i = 0; i < 30 / DT; ++i) step(s, DT, { press: slopeBot(s) });
    }
    finally { Math.random = orig; }
    assert.equal(calls, 0);
});
