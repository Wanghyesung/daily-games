// 기능 : R5 착지 판정 v1.1 (경사 종류 + 누름) · 경사 종류 정의 · R6 불씨 달리기(피버) — 기대값 = design.md v1.2 + data.js
// (v1.4) 장면이 구간 1 안(x < 600)에서 30 m/s 로 날아드는데 구간 1 상한(zones[0].maxSpeed)이 그보다 낮아 R5 표가 안 보인다.
//   그래서 이 파일은 구간 상한을 뺀 data.js 복사본(helpers DATA_NOCAP — 다른 값은 data.js 그대로)으로 본다. 상한은 v14.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA_NOCAP as DATA, DT, V, createGame, step, groundY, groundSlope, slopeKind, kindOf, thetaDeg, putAir, putGround, findX, speedOf, count } from './helpers.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const DEGR = Math.PI / 180;
const O = DATA.okAngle;
const F = V('flatSlope');
const OKMUL = V('okMul');
const FLOOR = V('thudFloor');

// design R5 표를 그대로 옮긴 기대 판정 (airTime 은 minAirTime 이상일 때)
function expectQuality(kind, press, angleDiff)
{
    if (kind === 'down' && press === true) return 'perfect';
    if (kind === 'down' || kind === 'flat') return 'ok';
    return angleDiff <= O ? 'ok' : 'thud';
}
// design R5 결과 속력 (R2 · R6 최소/최대 포함). feverAfter = 착지 뒤 피버가 남아 있나
function expectSpeed(quality, sp, feverAfter)
{
    let ns;
    if (quality === 'perfect') ns = sp + DATA.perfectBoost;
    else if (quality === 'ok') ns = sp * OKMUL;
    else ns = Math.min(sp, Math.max(sp * DATA.thudMul, FLOOR));
    const minS = feverAfter ? DATA.feverMinSpeed : DATA.minSpeed;
    return Math.min(DATA.maxSpeed, Math.max(minS, ns));
}

// x 에서 앞쪽 [x, x+0.8] 이 모두 같은 경사 종류이고 경계에서 margin 도 이상 떨어진 자리
function stableKindX(s, kind, { from = 40, to = 600, margin = 1 } = {})
{
    return findX(s, from, to, (x) =>
    {
        for (let d = 0; d <= 0.8; d += 0.1)
        {
            const th = thetaDeg(s, x + d);
            if (kindOf(s, x + d) !== kind) return false;
            if (kind === 'flat' && Math.abs(th) > F - margin) return false;
            if (kind !== 'flat' && Math.abs(th) < F + margin) return false;
        }
        return true;
    }, 0.1);
}

// kind 경사 위에 거의 닿은 채로, 경사각보다 diffDeg 만큼 땅 쪽을 향해 sp 로 날아드는 장면
function landScene(kind, diffDeg, { sp = 30, airTime = 1, streak = 0, fever = 0, seed = 51 } = {})
{
    const s = createGame(seed, DATA);
    const X = stableKindX(s, kind);
    assert.ok(X !== null, `seed ${seed}: '${kind}' 자리를 못 찾음`);
    const th = Math.atan(groundSlope(s, X));
    const a = th - diffDeg * DEGR;
    putAir(s, X, 0.002, sp * Math.cos(a), sp * Math.sin(a), airTime);
    s.streak = streak;
    s.fever = fever;
    return s;
}

let lastPre = null; // 닿은 스텝 직전 공중 상태 (기대값 계산용)
function landOnce(s, press)
{
    const all = [];
    for (let i = 0; i < 6 && !s.grounded; ++i)
    {
        lastPre = { x: s.x, vx: s.vx, vy: s.vy, press };
        all.push(...step(s, DT, { press }));
    }
    return all;
}
// design R1(v1.3: 공중 누름 gravity × diveMul) · R4 airDrag · maxSpeed 로 한 걸음 — '닿기 직전' 속도 (기류 없는 자리)
function preContact()
{
    const p = lastPre;
    let vy = p.vy - DATA.gravity * (p.press ? V('diveMul') : 1) * DT;
    let vx = p.vx * (1 - DATA.airDrag * DT);
    const sp = Math.hypot(vx, vy);
    if (sp > DATA.maxSpeed) { vx *= DATA.maxSpeed / sp; vy *= DATA.maxSpeed / sp; }
    return { vx, vy, sp: Math.hypot(vx, vy), a: Math.atan2(vy, vx) * 180 / Math.PI };
}

const landEv = (evs) => evs.find((e) => e.type === 'land');

// ── 경사 종류 정의 (v1.1)
test('경사 종류: slopeKind = θ ≤ −flatSlope 내리막 · θ ≥ +flatSlope 오르막 · 그 사이 평지 (3 seed × 600 m 훑기)', () =>
{
    for (const seed of [51, 52, 53])
    {
        const s = createGame(seed, DATA);
        const seen = { down: 0, flat: 0, up: 0 };
        for (let x = 0; x < 600; x += 0.37)
        {
            const want = kindOf(s, x);
            assert.equal(slopeKind(s, x), want, `seed ${seed} x=${x.toFixed(2)} θ=${thetaDeg(s, x).toFixed(3)}`);
            seen[want]++;
        }
        assert.ok(seen.down > 0 && seen.flat > 0 && seen.up > 0, `seed ${seed}: 세 종류가 다 나와야 함 ${JSON.stringify(seen)}`);
    }
});

test('경사 종류: 경계 ±flatSlope — θ 가 문턱을 넘는 자리를 이분 탐색해 양쪽을 본다', () =>
{
    const s = createGame(51, DATA);
    let checked = 0;
    for (const sign of [-1, 1])
    {
        const f = (x) => thetaDeg(s, x) * sign - F; // ≥ 0 이면 (sign<0: 내리막 / sign>0: 오르막)
        for (let x = 20; x < 400 && checked < 12; x += 0.5)
        {
            if (f(x) < 0 && f(x + 0.5) >= 0)
            {
                let lo = x;
                let hi = x + 0.5;
                for (let k = 0; k < 60; ++k) { const m = (lo + hi) / 2; if (f(m) >= 0) hi = m; else lo = m; }
                const inKind = sign < 0 ? 'down' : 'up';
                assert.ok(f(hi) >= 0 && f(lo) < 0);
                assert.equal(slopeKind(s, hi), inKind, `θ=${thetaDeg(s, hi)} (문턱 ${sign * F}) 쪽`);
                assert.equal(slopeKind(s, lo), 'flat', `θ=${thetaDeg(s, lo)} (문턱 ${sign * F}) 안쪽`);
                assert.ok(Math.abs(Math.abs(thetaDeg(s, hi)) - F) < 1e-6, '문턱에 충분히 붙음');
                checked++;
            }
        }
    }
    assert.ok(checked >= 6, `문턱을 ${checked} 번만 찾음`);
});

// ── R5 세 갈래
test('R5: 내리막 + 누름 → 완벽: 속력 sp + perfectBoost · 경사 방향 · 점수 + perfectScore · streak + 1 · 사건에 slopeKind/pressed', () =>
{
    const s = landScene('down', 10, { streak: 0 });
    const sc0 = s.score;
    const x0 = s.x;
    const evs = landOnce(s, true);
    const land = landEv(evs);
    assert.ok(land, '착지 사건 없음');
    assert.equal(land.quality, 'perfect');
    assert.equal(land.slopeKind, 'down');
    assert.equal(land.pressed, true);
    near(land.angleDiff, 10, 1.5, 'angleDiff');
    assert.equal(s.grounded, true);
    assert.equal(s.streak, 1);
    near(speedOf(s), expectSpeed('perfect', 30, false), 0.6, '완벽 뒤 속력');
    near(Math.atan2(s.vy, s.vx), Math.atan(groundSlope(s, s.x)), 1e-6, '방향 = 경사');
    near(s.score - sc0, DATA.perfectScore + (s.x - x0) * DATA.distScore, 1e-6, '점수 증가');
});

test('R5: 완벽은 각도와 무관하다 — 내리막 + 누름이면 Δ 2° · 30° · 60° 모두 완벽', () =>
{
    for (const d of [2, 30, 60])
    {
        const s = landScene('down', d);
        const land = landEv(landOnce(s, true));
        assert.ok(land, `Δ ${d}: 사건 없음`);
        assert.equal(land.quality, 'perfect', `Δ ${d}`);
    }
});

test('R5: 내리막 + 뗌 → 보통: 속력 sp × okMul · 경사 방향 · streak = 0 · pressed=false', () =>
{
    const s = landScene('down', 10, { streak: 2 });
    const evs = landOnce(s, false);
    const land = landEv(evs);
    assert.ok(land);
    assert.equal(land.quality, 'ok');
    assert.equal(land.slopeKind, 'down');
    assert.equal(land.pressed, false);
    assert.equal(s.streak, 0);
    near(speedOf(s), expectSpeed('ok', 30, false), 0.4, '보통 뒤 속력');
    near(Math.atan2(s.vy, s.vx), Math.atan(groundSlope(s, s.x)), 1e-6, '방향 = 경사');
    assert.equal(count(evs, 'feverStart'), 0);
});

test('R5: 평지 → 누르든 떼든 보통 (Δ 5° · 50°), 속력 sp × okMul', () =>
{
    for (const press of [true, false])
    {
        for (const d of [5, 50])
        {
            const s = landScene('flat', d, { streak: 2 });
            const land = landEv(landOnce(s, press));
            assert.ok(land, `press ${press} Δ ${d}: 사건 없음`);
            assert.equal(land.slopeKind, 'flat', `press ${press} Δ ${d}: 닿은 곳 θ=${thetaDeg(s, land.x)}`);
            assert.equal(land.quality, 'ok', `press ${press} Δ ${d}`);
            assert.equal(s.streak, 0);
            near(speedOf(s), expectSpeed('ok', preContact().sp, false), 1e-6, `press ${press} Δ ${d} 속력 (sp = 닿기 직전 속력)`);
        }
    }
});

test('R5: 오르막 + Δ ≤ okAngle (스치듯) → 보통, 누르고 있어도 완벽은 아님', () =>
{
    for (const press of [true, false])
    {
        const d = Math.max(2, O - 5);
        const s = landScene('up', d, { streak: 2 });
        const land = landEv(landOnce(s, press));
        assert.ok(land);
        assert.equal(land.slopeKind, 'up');
        assert.ok(land.angleDiff <= O, `angleDiff ${land.angleDiff}`);
        assert.equal(land.quality, 'ok', `press ${press}`);
        near(speedOf(s), expectSpeed('ok', 30, false), 0.6, '속력');
    }
});

test('R5: 오르막 + Δ > okAngle → 쿵: 속력 max(sp × thudMul, thudFloor) · streak = 0 · 죽지 않는다', () =>
{
    const d = Math.min(80, O + 15);
    for (const press of [true, false])
    {
        const s = landScene('up', d, { streak: 2 });
        const land = landEv(landOnce(s, press));
        assert.ok(land);
        assert.equal(land.quality, 'thud', `press ${press}`);
        assert.equal(land.slopeKind, 'up');
        assert.equal(land.pressed, press);
        assert.ok(land.angleDiff > O);
        assert.equal(s.streak, 0);
        assert.equal(s.alive, true, '쿵에 죽으면 안 됨');
        near(speedOf(s), expectSpeed('thud', 30, false), 0.6, `press ${press} 쿵 뒤 속력`);
    }
});

test('R5: 쿵 속력 바닥 — sp × thudMul 이 thudFloor 아래면 thudFloor, 단 sp 보다 크게 올리지 않고 minSpeed 는 지킨다', () =>
{
    const d = Math.min(80, O + 15);
    // sp1: sp×thudMul < thudFloor < sp → thudFloor
    const sp1 = (FLOOR / DATA.thudMul + FLOOR) / 2;
    // sp2: thudFloor 보다 느림 → sp 그대로 (올리지 않음), minSpeed 보다는 빠름
    const sp2 = (Math.max(DATA.minSpeed, FLOOR * DATA.thudMul) + FLOOR) / 2;
    // sp3: minSpeed 보다 느림 → minSpeed (R2)
    const sp3 = DATA.minSpeed * 0.6;
    assert.ok(sp1 * DATA.thudMul < FLOOR && FLOOR < sp1, '장면 sp1 준비');
    assert.ok(sp2 < FLOOR && sp2 > DATA.minSpeed, '장면 sp2 준비');
    for (const [sp, want] of [[sp1, FLOOR], [sp2, sp2], [sp3, DATA.minSpeed]])
    {
        const s = landScene('up', d, { sp });
        const land = landEv(landOnce(s, false));
        assert.ok(land);
        assert.equal(land.quality, 'thud', `sp ${sp}`);
        near(speedOf(s), want, 0.25, `sp ${sp.toFixed(2)} 쿵 뒤 속력`);
        assert.ok(speedOf(s) <= Math.max(sp, DATA.minSpeed) + 0.2, `sp ${sp} 보다 커짐`);
    }
});

test('R5: 오르막 okAngle 경계 — Δ 가 okAngle −3° … +3° 를 지나며 보통 → 쿵 한 번만 바뀐다', () =>
{
    let prev = 'ok';
    let flips = 0;
    for (let d = O - 3; d <= O + 3 + 1e-9; d += 0.25)
    {
        const s = landScene('up', d);
        const land = landEv(landOnce(s, false));
        assert.ok(land, `Δ ${d}`);
        assert.equal(land.slopeKind, 'up');
        assert.equal(land.quality, land.angleDiff <= O ? 'ok' : 'thud', `Δ ${d} (사건 angleDiff ${land.angleDiff.toFixed(3)})`);
        if (land.quality !== prev) flips++;
        prev = land.quality;
    }
    assert.equal(prev, 'thud', '+3° 에서는 쿵');
    assert.equal(flips, 1, '판정이 오갔다');
});

test('R5: 세 경사 × 누름/뗌 × Δ 1~80° 훑기 — 판정이 design 표와 같다, 사건 slopeKind 는 닿은 x 의 경사 종류', () =>
{
    let n = 0;
    for (const kind of ['down', 'flat', 'up'])
    {
        for (const press of [true, false])
        {
            for (let d = 1; d <= 80; d += 3)
            {
                const s = landScene(kind, d);
                const land = landEv(landOnce(s, press));
                const a0 = preContact().a; // 닿기 직전 속도 방향 (v1.3: 누르면 diveMul 중력 한 걸음)
                assert.ok(land, `${kind} ${press} Δ ${d}: 사건 없음`);
                assert.equal(land.slopeKind, kindOf(s, land.x), `${kind} Δ ${d}: 사건 slopeKind`);
                assert.equal(land.pressed, press);
                near(land.angleDiff, Math.abs(a0 - thetaDeg(s, land.x)), 1e-6, `${kind} Δ ${d} angleDiff (닿은 x 경사 기준)`);
                assert.equal(land.quality, expectQuality(land.slopeKind, press, land.angleDiff), `${kind} press ${press} Δ ${d}`);
                n++;
            }
        }
    }
    assert.ok(n > 150);
});

test('R5: 공중 시간이 minAirTime 미만이면 판정 없음 (land 사건 없음, streak 유지) — 세 경사 모두', () =>
{
    for (const kind of ['down', 'flat', 'up'])
    {
        for (const press of [true, false])
        {
            const s = landScene(kind, kind === 'up' ? O + 15 : 10, { airTime: 0, streak: 2 });
            const evs = landOnce(s, press);
            assert.equal(s.grounded, true, `${kind}: 닿았어야 함`);
            assert.equal(count(evs, 'land'), 0, `${kind} ${press}: 판정이 나면 안 됨`);
            assert.equal(s.streak, 2, `${kind}: streak 유지`);
        }
    }
});

test('R5: 경계 — airTime 이 minAirTime 이상이면 판정한다', () =>
{
    const s = landScene('down', 10, { airTime: DATA.minAirTime + DT });
    const evs = landOnce(s, true);
    assert.equal(count(evs, 'land'), 1);
});

test('R5: 결과 속력은 maxSpeed 를 넘지 않는다 (빠른 완벽 착지)', () =>
{
    const s = landScene('down', 10, { sp: DATA.maxSpeed - 2 });
    const land = landEv(landOnce(s, true));
    assert.equal(land.quality, 'perfect');
    assert.ok(speedOf(s) <= DATA.maxSpeed + 1e-9);
    near(speedOf(s), DATA.maxSpeed, 1e-6, '상한');
});

// ── R6
test('R6: streak 이 feverStreak 에 닿으면 feverStart, fever = feverTime', () =>
{
    const s = landScene('down', 10, { streak: DATA.feverStreak - 1 });
    const evs = landOnce(s, true);
    assert.equal(count(evs, 'feverStart'), 1);
    assert.equal(s.streak, DATA.feverStreak);
    near(s.fever, DATA.feverTime, 2 * DT, 'fever');
});

test('R6: feverStreak 에 못 닿으면 켜지지 않는다', () =>
{
    const s = landScene('down', 10, { streak: Math.max(0, DATA.feverStreak - 2) });
    const evs = landOnce(s, true);
    assert.equal(count(evs, 'feverStart'), 0);
    assert.equal(s.fever, 0);
});

test('R6: 피버 중 완벽 착지면 fever 가 feverTime 으로 다시 찬다, 점수는 feverMul 배', () =>
{
    const s = landScene('down', 10, { streak: 4, fever: 1 });
    const sc0 = s.score;
    const x0 = s.x;
    const evs = landOnce(s, true);
    assert.equal(landEv(evs)?.quality, 'perfect');
    near(s.fever, DATA.feverTime, 2 * DT, '다시 찬 fever');
    assert.equal(count(evs, 'feverStart'), 0, '이미 피버면 feverStart 가 또 나면 안 됨');
    const distPart = (s.x - x0) * DATA.distScore * DATA.feverMul;
    near(s.score - sc0, DATA.perfectScore * DATA.feverMul + distPart, 1e-6, '피버 중 점수');
});

test('R6: 피버 중 쿵 착지면 feverEnd, fever = 0', () =>
{
    const s = landScene('up', Math.min(80, O + 15), { streak: 4, fever: 3 });
    const evs = landOnce(s, false);
    assert.equal(landEv(evs)?.quality, 'thud');
    assert.equal(count(evs, 'feverEnd'), 1);
    assert.equal(s.fever, 0);
    assert.equal(s.streak, 0);
});

test('R6: 피버 중 보통 착지(내리막 뗌 · 평지 · 스친 오르막)는 피버를 끄지 않는다 (streak 만 0), 최소 속력은 feverMinSpeed', () =>
{
    for (const [kind, d, press] of [['down', 10, false], ['flat', 10, true], ['up', Math.max(2, O - 5), true]])
    {
        const sp = DATA.feverMinSpeed * 0.8; // sp × okMul 이 feverMinSpeed 아래 → feverMinSpeed 로 올라야 함 (R5 끝 줄)
        const s = landScene(kind, d, { streak: 4, fever: 3, sp });
        const evs = landOnce(s, press);
        assert.equal(landEv(evs)?.quality, 'ok', kind);
        assert.equal(count(evs, 'feverEnd'), 0, kind);
        assert.ok(s.fever > 0, kind);
        assert.equal(s.streak, 0, kind);
        near(speedOf(s), expectSpeed('ok', sp, true), 0.3, `${kind} 피버 중 보통 속력`);
    }
});

test('R6: 피버 시간이 다 되면 feverEnd 한 번', () =>
{
    const s = createGame(52, DATA);
    s.fever = 0.5;
    let ends = 0;
    for (let i = 0; i < 1.0 / DT; ++i) ends += count(step(s, DT, { press: true }), 'feverEnd');
    assert.equal(ends, 1);
    assert.equal(s.fever, 0);
});

test('R6: 피버 중 지면 최소 속력은 feverMinSpeed', () =>
{
    const s = createGame(53, DATA);
    const xUp = findX(s, 20, 300, (x) => groundSlope(s, x) > 0.25);
    putGround(s, xUp, DATA.feverMinSpeed);
    s.fever = 5;
    for (let i = 0; i < 30; ++i)
    {
        step(s, DT, { press: true });
        assert.ok(speedOf(s) >= DATA.feverMinSpeed - 1e-9, `속력 ${speedOf(s)}`);
    }
});

test('R6: 피버 중 거리 점수 배율 feverMul', () =>
{
    const s = createGame(54, DATA);
    s.fever = 3;
    const sc0 = s.score;
    const x0 = s.x;
    for (let i = 0; i < 60; ++i) step(s, DT, { press: true });
    near(s.score - sc0, (s.x - x0) * DATA.distScore * DATA.feverMul, 1e-6, '피버 거리 점수');
});
