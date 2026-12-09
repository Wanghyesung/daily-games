// 기능 : R1 무게 · R2 지면 미끄럼 · R3 이륙 · R4 공중 — 기대값 = design.md v1 + data.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, V, createGame, step, groundY, groundSlope, putAir, putGround, findX, speedOf, slopeBot, lcg, count, DATA_NOCAP, zoneCapOf } from './helpers.mjs';

const G = DATA.gravity;
const GH = DATA.gravity * DATA.heavyMul;      // 지면 누름 (R1)
const GD = () => DATA.gravity * V('diveMul'); // (v1.3) 공중 누름 (R1) — 없으면 이 테스트만 실패
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);

test('R1 (v1.3): 공중에서 누르면 중력 gravity×diveMul, 떼면 gravity', () =>
{
    for (const press of [false, true])
    {
        const s = createGame(11, DATA);
        putAir(s, 150, 20, 10, 0);
        step(s, DT, { press });
        near(s.vy, -(press ? GD() : G) * DT, 1e-9, `press=${press} vy`);
        assert.equal(s.pressing, press);
    }
});

test('R2: 지면 속력 변화 = 경사 방향 중력 성분 (누르면 heavyMul 배)', () =>
{
    const s0 = createGame(12, DATA);
    // 오목한 곳(경사가 점점 커지는 쪽)을 골라 이륙(R3)이 끼지 않게 한다
    const concave = (x) => groundSlope(s0, x + 0.5) > groundSlope(s0, x);
    const xDown = findX(s0, 20, 300, (x) => groundSlope(s0, x) < -0.2 && concave(x));
    const xUp = findX(s0, 20, 300, (x) => groundSlope(s0, x) > 0.2 && concave(x));
    assert.ok(xDown !== null && xUp !== null, 'ripple 에 내리막 · 오르막이 있어야 함');
    for (const [x, name] of [[xDown, '내리막'], [xUp, '오르막']])
    {
        const deltas = {};
        for (const press of [false, true])
        {
            const s = createGame(12, DATA);
            putGround(s, x, 20);
            const th = Math.atan(groundSlope(s, x));
            step(s, DT, { press });
            const g = press ? GH : G;
            near(speedOf(s), 20 - g * Math.sin(th) * DT, 1e-6, `${name} press=${press} 속력`);
            assert.equal(s.grounded, true, `${name} press=${press}: 한 스텝 뒤에도 지면`);
            deltas[press] = speedOf(s) - 20;
        }
        near(deltas[true] / deltas[false], DATA.heavyMul, 1e-6, `${name}: 누름/뗌 변화 비`);
    }
});

test('R2: 오르막에서도 지면 속력은 minSpeed 아래로 안 내려간다', () =>
{
    const s = createGame(13, DATA);
    const xUp = findX(s, 20, 300, (x) => groundSlope(s, x) > 0.25);
    putGround(s, xUp, DATA.minSpeed);
    for (let i = 0; i < 30; ++i)
    {
        step(s, DT, { press: true });
        assert.ok(speedOf(s) >= DATA.minSpeed - 1e-9, `속력 ${speedOf(s)} < minSpeed`);
    }
});

test('R2 (v1.4): 전체 속력은 지금 구간 상한(zoneMax ≤ maxSpeed)을 넘지 않고, 지면 속력은 최소 속력 이상 (여러 seed · 무작위 입력 90초)', () =>
{
    for (const seed of [1, 2, 3, 4, 5])
    {
        const s = createGame(seed, DATA);
        const rnd = lcg(seed * 77);
        let press = false;
        for (let i = 0; i < 90 / DT && s.alive; ++i)
        {
            if (i % 30 === 0) press = rnd() < 0.5 ? slopeBot(s) : rnd() < 0.5;
            s.daylight = 50;
            step(s, DT, { press });
            const sp = speedOf(s);
            assert.ok(sp <= zoneCapOf(DATA, s.zone) + 1e-9, `seed ${seed} t=${s.t.toFixed(2)} 속력 ${sp} > 구간 ${s.zone} 상한 (v1.4 R2)`);
            if (s.grounded)
            {
                const minS = s.fever > 0 ? DATA.feverMinSpeed : DATA.minSpeed;
                assert.ok(sp >= minS - 1e-9, `seed ${seed} t=${s.t.toFixed(2)} 지면 속력 ${sp} < ${minS}`);
            }
        }
    }
});

test('R2: 내리막에서 누르면 떼고 있을 때보다 빨라진다', () =>
{
    const s0 = createGame(14, DATA);
    const xDown = findX(s0, 20, 300, (x) => groundSlope(s0, x) < -0.3);
    const res = {};
    for (const press of [false, true])
    {
        const s = createGame(14, DATA);
        putGround(s, xDown, 15);
        for (let i = 0; i < 12; ++i) step(s, DT, { press });
        res[press] = speedOf(s);
    }
    assert.ok(res[true] > res[false], `누름 ${res[true]} ≤ 뗌 ${res[false]}`);
});

test('R3: 누르고 있으면 절대 뜨지 않는다 (seed 5개 × 60초, 해 고정)', () =>
{
    for (const seed of [21, 22, 23, 24, 25])
    {
        const s = createGame(seed, DATA);
        for (let i = 0; i < 60 / DT; ++i)
        {
            s.daylight = 50;
            const evs = step(s, DT, { press: true });
            assert.equal(count(evs, 'takeoff'), 0, `seed ${seed} t=${s.t.toFixed(2)} takeoff`);
            assert.equal(s.grounded, true);
            assert.ok(Math.abs(s.y - groundY(s, s.x)) < 1e-6, '지면에 붙어 있어야 함');
        }
    }
});

test('R3: 마루를 빠르게 넘을 때 떼고 있으면 뜬다(takeoff · grounded=false), 누르면 안 뜬다', () =>
{
    const s0 = createGame(31, DATA);
    // 마루: 경사가 + 에서 - 로 바뀌는 곳
    const crest = findX(s0, 30, 280, (x) => groundSlope(s0, x) > 0 && groundSlope(s0, x + 0.25) <= 0, 0.25);
    assert.ok(crest !== null);
    for (const press of [false, true])
    {
        const s = createGame(31, DATA);
        putGround(s, crest - 4, 40);
        let took = 0;
        for (let i = 0; i < 0.4 / DT; ++i)
        {
            const evs = step(s, DT, { press });
            took += count(evs, 'takeoff');
            if (took > 0) break;
        }
        if (press) assert.equal(took, 0, '누름인데 뜸');
        else
        {
            assert.equal(took, 1, '40 m/s 로 마루를 넘는데 안 뜸');
            assert.equal(s.grounded, false);
        }
    }
});

test('R3: 이륙 순간 별은 지형 위로 벌어지기 시작한다 (liftEps)', () =>
{
    const s = createGame(32, DATA_NOCAP);   // (v1.4) 40 m/s 장면 — 구간 1 상한을 뺀 판 (상한은 v14)
    const crest = findX(s, 30, 280, (x) => groundSlope(s, x) > 0 && groundSlope(s, x + 0.25) <= 0, 0.25);
    putGround(s, crest - 4, 40);
    let i = 0;
    while (s.grounded && i++ < 200) step(s, DT, { press: false });
    assert.equal(s.grounded, false);
    // 떼고 0.1 초 날면 지형보다 liftEps 이상 위에 있어야 한다
    for (let k = 0; k < 12 && !s.grounded; ++k) step(s, DT, { press: false });
    assert.ok(s.grounded || s.y - groundY(s, s.x) >= DATA.liftEps, `뜬 뒤 높이 ${s.y - groundY(s, s.x)}`);
});

test('R4: 공중 수평 속도는 초당 airDrag 비율로 준다, 누르면 더 빨리 떨어진다', () =>
{
    const s = createGame(41, DATA_NOCAP);   // (v1.4) 누름 0.25초에 36 m/s — 구간 1 상한을 뺀 판 (상한은 v14)
    putAir(s, 150, 30, 20, 0);
    step(s, DT, { press: false });
    near(s.vx, 20 * (1 - DATA.airDrag * DT), 1e-9, 'vx 한 스텝');
    // 0.25 초 비교 — (v1.3) 누름 중력 gravity × diveMul 이 커서 0.5초면 maxSpeed 에 닿아 vx 도 깎인다(R2 상한). 상한 아래 시간만 본다
    const TT = 0.25;
    assert.ok(Math.hypot(20, DATA.gravity * V('diveMul') * TT) < DATA.maxSpeed, '장면이 maxSpeed 아래');
    const drop = {};
    for (const press of [false, true])
    {
        const t = createGame(41, DATA_NOCAP);
        putAir(t, 150, 30, 20, 0);
        const y0 = t.y;
        for (let i = 0; i < Math.round(TT / DT); ++i) step(t, DT, { press });
        drop[press] = y0 - t.y;
        assert.equal(t.grounded, false, '공중 그대로');
        near(t.vx, 20 * Math.pow(1 - DATA.airDrag * DT, Math.round(TT / DT)), 1e-6, `press=${press} vx ${TT}초`);
    }
    // (v1.3) 공중 누름 중력 = gravity × diveMul → 낙하 비 ≈ diveMul (세로 정지 출발)
    assert.ok(drop[true] > drop[false] * (V('diveMul') - 0.1), `누름 낙하 ${drop[true]} vs 뗌 ${drop[false]}`);
});
