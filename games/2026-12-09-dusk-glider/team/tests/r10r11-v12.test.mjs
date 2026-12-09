// 기능 : design v1.2 R10 별가루 줄(던지는 점 · 각 · dustClear 끊기 · dustMinPerLine · 마루 바꾸기) · R11 수렁 칸 안 착지 — 기대값 = design.md v1.2 + data.js (T-22)
// 코어는 불러 돌리기만 한다. 포물선 · 판정 기대값은 기획서 문장대로 여기서 따로 계산한다. seed 는 1~20 고정.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, V, dustArcsOf, kindOf, thetaDeg, createGame, step, groundY, groundSlope, putAir, speedOf, slopeBot, count, expectZone, driveTo, findX } from './helpers.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const DEG = Math.PI / 180;
const Z = DATA.zones;
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const PER = V('dustPerArc');
const MIN = V('dustMinPerLine');
const CLEAR = V('dustClear');
const GAP = V('dustGap');
const LIFT = V('dustLaunchLift');
const TILT = V('dustLaunchTilt');
const SPEED = V('dustArcSpeed');

// 구간 경계 (R8: 길이를 이어 붙임)
function zoneBounds(nMax)
{
    const out = [];
    let x = 0;
    for (let n = 1; n <= nMax; ++n)
    {
        const { idx } = expectZone(n);
        out.push({ n, idx, x0: x, x1: x + Z[idx].length });
        x += Z[idx].length;
    }
    return out;
}
const BOUNDS = zoneBounds(9);
const zoneOfX = (x) => BOUNDS.find((b) => x >= b.x0 && x < b.x1) ?? null;
const knotEnd = (s) => s.knots[s.knots.length - 1].x; // 지금까지 만든 지형 끝 (state 의 마디 목록)

// design R10 '던지기': (마루 x, groundY + dustLaunchLift) 에서 atan(마루 경사) + dustLaunchTilt 각, dustArcSpeed.
// 떼고 있는 공중 물리 — R1 gravity · R4 airDrag · 기둥 안이면 R12 updraftAccel · maxSpeed. 잘게 따로 적분한다.
// 돌려주는 것: k = 1..nPts 번째 점(k·dustGap 초)의 위치
function arcPoints(D, peakX, peakY, peakSlope, ups, nPts)
{
    const h = 1 / 4000;
    const a = Math.atan(peakSlope) + D.dustLaunchTilt * DEG;
    let x = peakX; let y = peakY + D.dustLaunchLift; let vx = D.dustArcSpeed * Math.cos(a); let vy = D.dustArcSpeed * Math.sin(a);
    const out = [];
    let t = 0;
    for (let k = 1; k <= nPts; ++k)
    {
        const tEnd = k * D.dustGap;
        while (t < tEnd - 1e-12)
        {
            vy -= D.gravity * h;
            vx *= 1 - D.airDrag * h;
            if (ups.some((u) => x >= u.x0 && x <= u.x1)) vy += D.updraftAccel * h;
            const sp = Math.hypot(vx, vy);
            if (sp > D.maxSpeed) { vx *= D.maxSpeed / sp; vy *= D.maxSpeed / sp; }
            x += vx * h; y += vy * h; t += h;
        }
        out.push({ x, y });
    }
    return out;
}

// 해를 고정하고(테스트 도구) 경사 봇으로 달린다 — data D 로 만든 판
function driveD(D, seed, xTarget, onStep = null)
{
    const s = createGame(seed, D);
    for (let i = 0; i < 4000 / DT && s.x < xTarget; ++i)
    {
        s.daylight = 50;
        const e0 = knotEnd(s);
        step(s, DT, { press: slopeBot(s) });
        if (onStep) onStep(s, e0);
    }
    return s;
}

// ── seed 들을 구간 8 끝 + 400 m 까지 달리며 새로 생긴 줄을 그때의 지형으로 기록한다
const END_X = BOUNDS[7].x1 + 400;
function collect(D, seeds)
{
    return seeds.map((seed) =>
    {
        const lines = new Map();
        const scan = (s, endBefore) =>
        {
            for (const d of s.dust)
            {
                let L = lines.get(d.line);
                if (!L)
                {
                    const py = groundY(s, d.peakX);
                    const crest = py >= groundY(s, d.peakX - 0.5) - 1e-9 && py >= groundY(s, d.peakX + 0.5) - 1e-9
                        && py >= groundY(s, d.peakX - 3) && py >= groundY(s, d.peakX + 3);
                    const ups = s.updrafts.map((u) => ({ x0: u.x0, x1: u.x1 }));
                    const pts = arcPoints(D, d.peakX, py, groundSlope(s, d.peakX), ups, D.dustPerArc + 1);
                    L = {
                        line: d.line, peakX: d.peakX, peakY: py, crest, lineSize: d.lineSize, ups, endBefore,
                        arc: pts.map((p) => ({ ...p, clear: p.y - groundY(s, p.x) })),
                        ds: [], zone: zoneOfX(d.peakX), onUp: ups.some((u) => d.peakX >= u.x0 && d.peakX <= u.x1),
                    };
                    lines.set(d.line, L);
                }
                if (!L.ds.some((q) => q.index === d.index)) L.ds.push({ x: d.x, y: d.y, index: d.index, lineSize: d.lineSize, peakX: d.peakX, h: d.y - groundY(s, d.x) });
            }
        };
        let lastEnd = null; let lastLen = -1;
        const s = driveD(D, seed, END_X, (st, e0) =>
        {
            if (knotEnd(st) !== lastEnd || st.dust.length !== lastLen) { scan(st, e0); lastEnd = knotEnd(st); lastLen = st.dust.length; }
        });
        assert.ok(s.x >= END_X, `seed ${seed}: 구간 8 끝까지 못 감 (x ${s.x})`);
        const all = [...lines.values()].filter((l) => l.zone && l.zone.n <= 8);
        for (const l of all) l.ds.sort((a, b) => a.index - b.index);
        return { seed, lines: all };
    });
}
const RUNS = collect(DATA, SEEDS);
const ALL = RUNS.flatMap((r) => r.lines.map((l) => ({ ...l, seed: r.seed })));

// 끊김 규칙을 실제로 일으키는 판: data.js 값 그대로에서 dustPerArc 만 키운다(지금 값으로는 seed 1~20 에 짧은 줄이 없다).
// 기대값은 같은 R10 문장 + 이 data 의 값으로 만든다. 줄 길이 상한만 바뀐다.
const DLONG = Object.freeze({ ...DATA, dustPerArc: 12 });
const RUNS_L = collect(DLONG, [1, 2, 3, 4, 5, 6]);
const ALL_L = RUNS_L.flatMap((r) => r.lines.map((l) => ({ ...l, seed: r.seed })));

test('R10 (v1.2): 구간 1~8 줄 수 = zones[i].dustArcs — seed 1~20 모두 (마루 x 로 구간을 가름)', () =>
{
    const bad = [];
    for (const r of RUNS)
    {
        for (let n = 1; n <= 8; ++n)
        {
            const { idx } = expectZone(n);
            const got = r.lines.filter((l) => l.zone.n === n).length;
            if (got !== dustArcsOf(idx)) bad.push(`seed ${r.seed} 구간 ${n} (${Z[idx].kind}) ${got}/${dustArcsOf(idx)}`);
        }
    }
    assert.deepEqual(bad, [], `줄 수가 다른 구간 ${bad.length}곳`);
    assert.ok(ALL.length >= 20 * 20, `줄 ${ALL.length}개`);
});

test('R10 (v1.2): 줄은 구간 안의 마루(극대)에서, 한 마루에 줄 하나, 구간 양끝 마루가 아님', () =>
{
    for (const r of RUNS)
    {
        const xs = r.lines.map((l) => l.peakX);
        assert.equal(new Set(xs).size, xs.length, `seed ${r.seed}: 한 마루에 줄 둘`);
        for (const l of r.lines)
        {
            assert.ok(l.crest, `seed ${r.seed} 줄 ${l.line}: peakX ${l.peakX.toFixed(2)} 가 마루(극대)가 아님`);
            assert.ok(l.peakX > l.zone.x0 && l.peakX < l.zone.x1, `seed ${r.seed} 줄 ${l.line}: 구간 경계 위`);
        }
    }
});

// 두 묶음: data.js 그대로 seed 1~20 · 끊김을 일으키는 dustPerArc 12 판 seed 1~6
const SETS = [
    { name: 'data.js · seed 1~20', D: DATA, runs: RUNS, all: ALL },
    { name: 'dustPerArc 12 · seed 1~6', D: DLONG, runs: RUNS_L, all: ALL_L },
];

test('R10 (v1.2): dustPerArc 12 판에서도 구간 1~8 줄 수 = dustArcs (짧은 마루는 다음/앞 후보로 바뀜), 한 마루에 줄 하나', () =>
{
    const bad = [];
    for (const r of RUNS_L)
    {
        for (let n = 1; n <= 8; ++n)
        {
            const { idx } = expectZone(n);
            const got = r.lines.filter((l) => l.zone.n === n).length;
            if (got !== dustArcsOf(idx)) bad.push(`seed ${r.seed} 구간 ${n} ${got}/${dustArcsOf(idx)}`);
        }
        const xs = r.lines.map((l) => l.peakX);
        assert.equal(new Set(xs).size, xs.length, `seed ${r.seed}: 한 마루에 줄 둘`);
        for (const l of r.lines) assert.ok(l.crest, `seed ${r.seed} 줄 ${l.line}: 마루가 아님`);
    }
    assert.deepEqual(bad, [], '줄 수가 다른 구간');
});

test('R10 (v1.2): 줄 길이 dustMinPerLine ≤ lineSize ≤ dustPerArc, 별가루 수 = lineSize, index 0..lineSize−1', () =>
{
    for (const { name, D, all } of SETS)
    {
        const sizes = new Map();
        for (const l of all)
        {
            const tag = `[${name}] seed ${l.seed} 줄 ${l.line}`;
            assert.ok(l.lineSize >= D.dustMinPerLine && l.lineSize <= D.dustPerArc, `${tag}: lineSize ${l.lineSize} (${D.dustMinPerLine}~${D.dustPerArc})`);
            assert.equal(l.ds.length, l.lineSize, `${tag}: 별가루 ${l.ds.length}개 ≠ lineSize`);
            assert.deepEqual(l.ds.map((d) => d.index), [...Array(l.lineSize).keys()], `${tag}: index`);
            for (const d of l.ds)
            {
                assert.equal(d.lineSize, l.lineSize, `${tag}: 별가루마다 lineSize 같음`);
                assert.equal(d.peakX, l.peakX, `${tag}: 별가루마다 peakX 같음`);
            }
            for (let i = 1; i < l.ds.length; ++i) assert.ok(l.ds[i].x > l.ds[i - 1].x, `${tag}: x 가 index 순으로 커져야 함`);
            sizes.set(l.lineSize, (sizes.get(l.lineSize) ?? 0) + 1);
        }
        console.log(`R10 줄 길이 분포 [${name}] ${all.length}줄: ${[...sizes.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}개 ${v}`).join(' · ')}`);
    }
});

test('R10 (v1.2): 모든 별가루는 그 x 의 지면보다 dustClear 이상 위', () =>
{
    for (const { name, D, all } of SETS)
    {
        let n = 0;
        let lowest = Infinity;
        for (const l of all) for (const d of l.ds)
        {
            assert.ok(d.h >= D.dustClear - 1e-9, `[${name}] seed ${l.seed} 줄 ${l.line} ${d.index}번: 지면 위 ${d.h.toFixed(3)} m < dustClear ${D.dustClear}`);
            lowest = Math.min(lowest, d.h);
            n++;
        }
        assert.ok(n > 500, `[${name}] 별가루 ${n}개`);
        console.log(`R10 지면 위 최저 [${name}] ${lowest.toFixed(3)} m (dustClear ${D.dustClear}) · 별가루 ${n}개`);
    }
});

test('R10 (v1.2): 별가루 i 번째 = 마루 위 dustLaunchLift 에서 마루 경사 + dustLaunchTilt 각 · dustArcSpeed 로 던진 (i+1)·dustGap 초 자리 — dustRadius 안', () =>
{
    for (const { name, D, all } of SETS)
    {
        let worst = 0;
        let n = 0;
        for (const l of all)
        {
            for (const d of l.ds)
            {
                const p = l.arc[d.index];
                const e = Math.hypot(p.x - d.x, p.y - d.y);
                worst = Math.max(worst, e);
                assert.ok(e <= D.dustRadius, `[${name}] seed ${l.seed} 줄 ${l.line} ${d.index}번: 포물선에서 ${e.toFixed(3)} m (마루 x ${l.peakX.toFixed(2)})`);
                n++;
            }
        }
        console.log(`R10 v1.2 포물선 최대 어긋남 [${name}] ${worst.toFixed(4)} m (dustRadius ${D.dustRadius}) · 별가루 ${n}개`);
    }
});

test('R10 (v1.2): 끊긴 자리 — 짧은 줄은 다음 점이 dustClear 미만이거나 만든 지형 너머, 놓인 점 앞은 모두 dustClear 위 (dustPerArc 12 판에서 실제로 끊김)', () =>
{
    // 따로 적분한 포물선과 코어 fixedDt 적분의 차 여유. 끊김 판정이 이 여유 안에 걸리는 경계 줄은 따로 센다.
    const TOL = 0.3;
    for (const { name, D, all } of SETS)
    {
        let short = 0; let byEnd = 0; let edge = 0;
        for (const l of all)
        {
            const tag = `[${name}] seed ${l.seed} 줄 ${l.line}`;
            for (let k = 0; k < l.lineSize; ++k) assert.ok(l.arc[k].clear >= D.dustClear - TOL, `${tag}: ${k + 1}번째 포물선 점이 지면 위 ${l.arc[k].clear.toFixed(2)} 인데 놓임`);
            if (l.lineSize >= D.dustPerArc) continue;
            short++;
            const nx = l.arc[l.lineSize];
            const cut = nx.clear < D.dustClear + TOL;
            const beyond = nx.x >= l.endBefore - TOL;
            if (!cut && beyond) byEnd++;
            if (Math.abs(nx.clear - D.dustClear) < TOL) edge++;
            assert.ok(cut || beyond, `${tag}: ${l.lineSize + 1}번째 점이 지면 위 ${nx.clear.toFixed(2)} m · x ${nx.x.toFixed(1)} (지형 끝 ${l.endBefore.toFixed(1)}) — 끊길 이유가 없다`);
        }
        console.log(`R10 짧은 줄 [${name}] ${short}/${all.length} (지형 끝에서 끊김 ${byEnd} · 경계 ±${TOL} m ${edge})`);
        if (D === DLONG) assert.ok(short >= 20, `[${name}] 짧은 줄 ${short} — 끊김 규칙을 충분히 못 봤다`);
    }
});

test('R10 (v1.2): updraft 구간은 줄의 절반(내림)이 기류 기둥 마루', () =>
{
    for (const { name, runs } of SETS)
    {
        let seen = 0;
        for (const r of runs)
        {
            for (let n = 1; n <= 8; ++n)
            {
                const { idx } = expectZone(n);
                if (Z[idx].kind !== 'updraft') continue;
                const ls = r.lines.filter((l) => l.zone.n === n);
                const onUp = ls.filter((l) => l.onUp).length;
                assert.equal(onUp, Math.floor(ls.length / 2), `[${name}] seed ${r.seed} 구간 ${n}: 줄 ${ls.length} 중 기둥 마루 ${onUp}`);
                seen++;
            }
        }
        assert.ok(seen >= runs.length);
    }
});

// 줄 하나를 index 순으로 줍는다 (별을 별가루 자리에 놓고 한 스텝)
function pickLine(s, ds)
{
    const out = [];
    for (const d of ds)
    {
        s.x = d.x; s.y = d.y; s.vx = 0.5; s.vy = 0; s.grounded = false; s.airTime = 1; s.fever = 0; s.daylight = 30;
        const sc0 = s.score; const x0 = s.x;
        const evs = step(s, DT, { press: false });
        out.push({ evs, dScore: s.score - sc0 - (s.x - x0) * DATA.distScore, dDay: s.daylight - 30 });
    }
    return out;
}

test('R10 (v1.2 · v1.3): 짧은 줄도 lineSize 개를 다 주우면 dustLine 한 번 (마지막에) + 줄 완성 보너스; 하나 빼면 dustLine · 보너스 없음', () =>
{
    const shorts = ALL_L.filter((l) => l.lineSize < DLONG.dustPerArc);
    // 길이가 다른 짧은 줄을 고루: 3 · 4 · 5 … 개짜리에서 하나씩 + 덜 줍기 둘
    const bySize = new Map();
    for (const l of shorts) if (!bySize.has(l.lineSize)) bySize.set(l.lineSize, l);
    const full = [...bySize.values()];
    const partial = shorts.filter((l) => !full.includes(l)).slice(0, 2);
    assert.ok(full.length >= 2 && partial.length === 2, `짧은 줄 길이 ${[...bySize.keys()]}`);
    for (const l of full)
    {
        const s = driveD(DLONG, l.seed, l.peakX - 40);
        const ds = s.dust.filter((d) => d.line === l.line).sort((a, b) => a.index - b.index);
        assert.equal(ds.length, l.lineSize, `seed ${l.seed} 줄 ${l.line}`);
        assert.ok(ds.every((d) => !d.taken));
        pickLine(s, ds).forEach((q, i) =>
        {
            assert.equal(count(q.evs, 'dust'), 1, `${i}번 dust`);
            assert.equal(count(q.evs, 'dustLine'), i === ds.length - 1 ? 1 : 0, `seed ${l.seed} 줄 ${l.line} (${l.lineSize}개) ${i}번: dustLine 은 마지막에만`);
            // (v1.3 R10) 줄 완성(마지막) 에만 보너스 — v1.2 의 '보너스 없음' 을 바꿈. 해 30 에서 시작(상한 밖), 피버 0
            const last = i === ds.length - 1;
            near(q.dScore, DATA.dustScore + (last ? V('dustLineScore') : 0), 1e-6, `${i}번 점수`);
            const M = DATA.daylightMax;
            const afterDust = Math.min(M, 30 + DATA.dustTime);
            const afterLine = last ? Math.min(M, afterDust + V('dustLineTime')) : afterDust;
            near(q.dDay, afterLine - 30 - DT, 1e-6, `${i}번 해`);
            if (last) near(q.evs.find((e) => e.type === 'dustLine').time, afterLine - afterDust, 1e-9, 'dustLine.time = 실제 돌려준 해');
        });
    }
    for (const l of partial)
    {
        const s = driveD(DLONG, l.seed, l.peakX - 40);
        const ds = s.dust.filter((d) => d.line === l.line).sort((a, b) => a.index - b.index);
        const r = pickLine(s, ds.slice(0, -1));
        assert.equal(r.reduce((a, q) => a + count(q.evs, 'dustLine'), 0), 0, `seed ${l.seed} 줄 ${l.line}: 하나 덜 주웠는데 dustLine`);
        for (const q of r)
        {
            near(q.dScore, DATA.dustScore, 1e-6, '덜 줍기: 별가루 몫만');
            near(q.dDay, DATA.dustTime - DT, 1e-6, '덜 줍기: 해도 별가루 몫만');
        }
    }
    console.log(`R10 짧은 줄 dustLine: 다 줍기 ${full.map((l) => l.lineSize + '개').join(' · ')} / 덜 줍기 ${partial.length}`);
});

// ── R11 v1.2: 수렁 칸 안 착지 = 그 x 의 경사 종류 판정(R5) · mireEnter · 감속
// design R5 표
function expectQuality(kind, press, diff)
{
    if (kind === 'down' && press) return 'perfect';
    if (kind === 'down' || kind === 'flat') return 'ok';
    return diff <= DATA.okAngle ? 'ok' : 'thud';
}

// 구간 3(mire) 에서 아직 안 지난 수렁 칸 안, 앞 0.8 m 까지 같은 경사 종류이고 끝에서 2 m 이상 떨어진 x
function mireSpot(seed, kind)
{
    const s = driveTo(seed, BOUNDS[2].x0 + 5);
    const F = V('flatSlope');
    for (const m of s.mires.filter((q) => q.x0 > s.x + 5 && q.x1 < BOUNDS[2].x1))
    {
        const X = findX(s, m.x0 + 0.5, m.x1 - 3, (x) =>
        {
            for (let d = 0; d <= 1.6; d += 0.1)
            {
                const th = Math.abs(thetaDeg(s, x + d));
                if (kindOf(s, x + d) !== kind) return false;
                if (kind === 'flat' ? th > F - 1 : th < F + 1) return false;
            }
            return true;
        }, 0.1);
        if (X !== null) return { s, m, X };
    }
    return null;
}

function landIn(seed, kind, press, diff, { dropMires = false, sp = 30 } = {})
{
    const sc = mireSpot(seed, kind);
    if (!sc) return null;
    const { s, m, X } = sc;
    if (dropMires) s.mires.length = 0; // 같은 자리 · 수렁 없음 비교용 (테스트 도구)
    const th = Math.atan(groundSlope(s, X));
    const a = th - diff * DEG;
    putAir(s, X, 0.002, sp * Math.cos(a), sp * Math.sin(a), 1);
    s.fever = 0; s.streak = 0;
    const evs = [];
    for (let i = 0; i < 6 && !s.grounded; ++i) evs.push(...step(s, DT, { press }));
    return { s, m, X, evs, land: evs.find((e) => e.type === 'land') };
}

const CASES = [
    { kind: 'down', press: true, diff: 20 },
    { kind: 'down', press: false, diff: 20 },
    { kind: 'up', press: true, diff: DATA.okAngle + 15 },
    { kind: 'up', press: false, diff: DATA.okAngle + 15 },
    { kind: 'up', press: true, diff: Math.max(1, DATA.okAngle - 15) },
    { kind: 'flat', press: true, diff: 20 },
];

test('R11 (v1.2): 수렁 칸 안 착지 판정 = 그 x 의 경사 종류 판정(R5) — 내리막+누름 완벽 · 오르막 Δ>okAngle 쿵, 수렁 없을 때와 같은 판정', () =>
{
    let done = 0;
    for (const c of CASES)
    {
        let r = null; let seed = 0;
        for (seed of [201, 202, 203, 204, 205, 206]) { r = landIn(seed, c.kind, c.press, c.diff); if (r) break; }
        if (!r) { assert.notEqual(c.kind, 'down', '수렁 안 내리막 자리를 못 찾음'); assert.notEqual(c.kind, 'up', '수렁 안 오르막 자리를 못 찾음'); continue; }
        const tag = `seed ${seed} ${c.kind} ${c.press ? '누름' : '뗌'} Δ${c.diff}`;
        assert.ok(r.X >= r.m.x0 && r.X <= r.m.x1, `${tag}: 칸 밖`);
        assert.ok(r.land, `${tag}: land 사건 없음`);
        assert.ok(r.land.x === undefined || (r.land.x >= r.m.x0 && r.land.x <= r.m.x1), `${tag}: 닿은 x 가 칸 밖`);
        assert.equal(r.land.slopeKind, c.kind, `${tag}: 사건 slopeKind`);
        assert.equal(r.land.quality, expectQuality(c.kind, c.press, c.diff), `${tag}: 판정`);
        const r0 = landIn(seed, c.kind, c.press, c.diff, { dropMires: true });
        assert.equal(r0.land.quality, r.land.quality, `${tag}: 수렁이 판정을 바꿈`);
        near(r0.land.angleDiff, r.land.angleDiff, 1e-9, `${tag}: angleDiff`);
        done++;
    }
    assert.ok(done >= 5, `확인한 경우 ${done}`);
});

test('R11 (v1.2): 칸 안 착지에도 mireEnter 한 번, 착지 뒤 지면이면 초당 mireDrag 감속 (완벽 가속 뒤에도), 또 나지 않음', () =>
{
    for (const c of [CASES[0], CASES[2], CASES[1]])
    {
        let r = null; let seed = 0;
        for (seed of [201, 202, 203, 204, 205, 206]) { r = landIn(seed, c.kind, c.press, c.diff); if (r) break; }
        assert.ok(r, `${c.kind} 자리 못 찾음`);
        const tag = `seed ${seed} ${c.kind} ${c.press ? '누름' : '뗌'}`;
        assert.equal(r.s.grounded, true, `${tag}: 착지 안 됨`);
        // 같은 착지를 수렁 없이: 착지 스텝 속력 비 ∈ [1 − mireDrag·dt, 1] (판정은 같고 속력만 깎임)
        const r0 = landIn(seed, c.kind, c.press, c.diff, { dropMires: true });
        const ratio = speedOf(r.s) / speedOf(r0.s);
        assert.ok(ratio <= 1 + 1e-9 && ratio >= 1 - DATA.mireDrag * DT - 1e-6, `${tag}: 착지 스텝 속력 비 ${ratio}`);
        // '지면으로 처음 칸 안에 있게 될 때' = 착지 스텝 또는 바로 다음 지면 스텝(fixedDt 한 번) 안에 한 번
        const next = step(r.s, DT, { press: c.press });
        const enter = count(r.evs, 'mireEnter') + count(next, 'mireEnter');
        assert.equal(enter, 1, `${tag}: 칸 안 착지 mireEnter (착지 ${r.evs.map((e) => e.type)} / 다음 ${next.map((e) => e.type)})`);
        // 그 뒤 지면 스텝: 속력 = (sp − g·sinθ·dt) × (1 − mireDrag·dt)
        const g = DATA.gravity * (c.press ? DATA.heavyMul : 1);
        let more = 0;
        for (let i = 0; i < 8; ++i)
        {
            const sp = speedOf(r.s);
            const th = Math.atan(groundSlope(r.s, r.s.x));
            const evs = step(r.s, DT, { press: c.press });
            more += count(evs, 'mireEnter');
            if (!r.s.grounded || r.s.x > r.m.x1) break;
            const want = Math.max(DATA.minSpeed, (sp - g * Math.sin(th) * DT) * (1 - DATA.mireDrag * DT));
            near(speedOf(r.s), want, 5e-3, `${tag} 착지 뒤 ${i + 1}스텝 수렁 감속`);
        }
        assert.equal(more, 0, `${tag}: 같은 수렁에서 mireEnter 가 또 남`);
    }
});
