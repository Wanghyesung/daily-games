// 기능 : 한 장면씩 짚는 규칙 테스트(seed 고정) — 조준 · 발사 · 회수 · 장면 · 레벨업 카드 · 끝 · 다시 · 거인. 기대값 = design.md v1.4 + data.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, COLW, LX, LY, newGame, run, botInput, defaultPick, lowestTarget, TRAIT_FROM, inDanger, designHint, HINT_TABLE } from './helpers.mjs';
import { overHint } from '../../src/core/hint.js';
import { overHint as overHintFromGame } from '../../src/core/game.js';
import { createGame } from '../../src/core/game.js';

const SEED = 7;
const deg = (rad) => rad * 180 / Math.PI;
const expectAngle = (x, y) =>
{
    let a = deg(Math.atan2(LY - y, x - LX));
    if (y >= LY) a = x >= LX ? DATA.minAngle : 180 - DATA.minAngle;
    return Math.min(180 - DATA.minAngle, Math.max(DATA.minAngle, a));
};
const evAll = (g, sec, inputFn = () => ({})) =>
{
    const out = [];
    run(g, sec, inputFn, (p, c, ev) => { for (const e of ev) out.push({ ...e, t: c.elapsed }); });
    return out;
};
const untilLevelUp = (g) => run(g, 120, (st) => botInput(st, defaultPick, { noPick: true }), null, (st) => st.scene === 'levelup');
const startSlotsOk = (st) =>
{
    assert.equal(st.slots.length, DATA.startSlots);
    for (const s of st.slots)
    {
        assert.equal(s.kind, 'stone');
        assert.equal(s.lv, 1);
        assert.equal(s.count, DATA.ballsPerSlot);
    }
    assert.equal(st.ready, DATA.startSlots * DATA.ballsPerSlot);
};

// ── 마당 · 발사 ─────────────────────────────────
test('R2: 투석대는 (fieldW/2, launcherY) · 경계선 lineY 는 투석대 위', () =>
{
    const g = newGame(SEED);
    assert.deepEqual(g.launcher, { x: DATA.fieldW / 2, y: DATA.launcherY });
    assert.ok(DATA.lineY < DATA.launcherY);
});

test('R3: 조준 각도 = 투석대 → 입력 점, minAngle 아래 · 투석대 아래 점은 위쪽으로 고정', () =>
{
    const pts = [
        [LX, 0], [LX + 100, LY - 100], [LX - 100, LY - 100], [LX + 200, LY - 10], [LX - 200, LY - 10],
        [LX + 100, LY], [LX - 100, LY + 50], [LX + 50, LY + 200], [LX + 3, 20],
    ];
    for (const [x, y] of pts)
    {
        const g = newGame(SEED);
        g.step(DT, { aim: { x, y }, down: true });
        const a = g.state().aimAngle;
        assert.ok(Math.abs(a - expectAngle(x, y)) < 1e-6, `(${x}, ${y}) → ${a} ≠ ${expectAngle(x, y)}`);
        assert.ok(a >= DATA.minAngle - 1e-9 && a <= 180 - DATA.minAngle + 1e-9);
    }
});

test('R3 · R4: 탭한 점으로 발사 — 새 구슬 방향 = 조준 각도, 속력 = ballSpeed', () =>
{
    for (const [x, y] of [[LX + 120, 300], [LX - 150, LY + 30], [10, 100]])
    {
        const g = newGame(SEED);
        g.step(DT, { tap: { x, y } });
        const st = g.state();
        const f = st.events.find((e) => e.type === 'fire');
        assert.ok(f !== undefined, '탭 했는데 발사 없음');
        assert.ok(Math.abs(f.angle - expectAngle(x, y)) < 1e-6, `발사 각 ${f.angle}`);
        const b = st.balls[0];
        assert.ok(Math.abs(deg(Math.atan2(-b.vy, b.vx)) - f.angle) < 1e-6);
        assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - DATA.ballSpeed) < 1e-6);
    }
});

test('R4: released 로 발사 — 끌어서 겨눈 각도로 쏜다', () =>
{
    const g = newGame(SEED);
    g.step(DT, { aim: { x: LX + 100, y: LY - 100 }, down: true });
    g.step(DT, { aim: { x: LX + 100, y: LY - 100 }, down: true });
    g.step(DT, { released: true });
    const f = g.state().events.find((e) => e.type === 'fire');
    assert.ok(f !== undefined);
    assert.ok(Math.abs(f.angle - 45) < 1e-6, `각 ${f.angle}`);
});

test('R4: ready 를 모두 volleyGap 간격으로 쏘고, 쏘는 중 다시 탭하면 무시', () =>
{
    const g = newGame(SEED);
    const ready0 = g.state().ready;
    const fires = [];
    let i = 0;
    run(g, 0.6, () => (i++ === 0 ? { tap: { x: LX + 40, y: 100 } } : (i < 20 ? { tap: { x: LX - 150, y: 100 } } : {})), (p, c, ev) =>
    {
        for (const e of ev) if (e.type === 'fire') fires.push({ t: c.elapsed, angle: e.angle });
    });
    assert.equal(fires.length, ready0, `쏜 수 ${fires.length} ≠ ready ${ready0}`);
    assert.ok(fires.every((f) => f.angle === fires[0].angle), '쏘는 중 탭으로 각도가 바뀜');
    const span = fires.at(-1).t - fires[0].t;
    assert.ok(Math.abs(span - DATA.volleyGap * (ready0 - 1)) <= DT + 1e-9, `줄 길이 ${span}`);
});

test('R1: 오른쪽 · 왼쪽 벽에서 반사 — vx 부호만 바뀌고 vy 와 속력은 그대로', () =>
{
    for (const side of [1, -1])
    {
        const g = newGame(SEED);
        g.step(DT, { tap: { x: LX + side * 300, y: LY } }); // minAngle 로 벽을 향해
        let seen = false;
        run(g, 0.5, () => ({}), (p, c, ev) =>
        {
            if (seen || !ev.some((e) => e.type === 'wall')) return;
            const id = p.balls[0].id;
            const q = p.balls.find((b) => b.id === id);
            const b = c.balls.find((x) => x.id === id);
            if (b === undefined) return;
            seen = true;
            assert.ok(Math.sign(b.vx) === -Math.sign(q.vx), '벽에서 vx 부호가 안 바뀜');
            assert.ok(Math.abs(Math.abs(b.vx) - Math.abs(q.vx)) < 1e-6, '|vx| 가 바뀜');
            assert.ok(Math.abs(b.vy - q.vy) < 1e-6, 'vy 가 바뀜');
            assert.ok(b.x >= b.r - 1e-9 && b.x <= DATA.fieldW - b.r + 1e-9);
        });
        assert.ok(seen, '벽 튕김이 없었다');
    }
});

test('R5: 회수된 구슬은 returnDelay 초 뒤 ready 가 된다', () =>
{
    const g = newGame(SEED);
    g.step(DT, { tap: { x: LX, y: 0 } });
    const gone = [];
    const back = [];
    run(g, 4, () => ({}), (p, c) =>
    {
        const ids = new Set(c.balls.map((b) => b.id));
        for (const b of p.balls)
        {
            if (!ids.has(b.id))
            {
                gone.push(c.elapsed);
                assert.ok(b.y + b.vy * DT > DATA.launcherY - 1e-6 || c.elapsed > DATA.ballMaxLife, `구슬이 y=${b.y} 에서 사라짐`);
            }
        }
        for (let k = 0; k < c.ready - p.ready; ++k) back.push(c.elapsed);
    }, (st) => st.scene !== 'play');
    assert.ok(gone.length >= 3, `회수 ${gone.length}`);
    assert.equal(back.length, gone.length);
    gone.sort((a, b) => a - b);
    back.sort((a, b) => a - b);
    for (let k = 0; k < gone.length; ++k)
    {
        const d = back[k] - gone[k];
        assert.ok(Math.abs(d - DATA.returnDelay) <= DT + 1e-9, `회수 → ready ${d.toFixed(3)}초 ≠ returnDelay ${DATA.returnDelay}`);
    }
});

test('R8: 아래에서 돌을 맞히면 y 축으로 반사(vy 부호 바뀜, vx 그대로)하고 피해를 준다', () =>
{
    const g = newGame(SEED);
    const st0 = g.state();
    const col = st0.enemies.filter((e) => e.x <= LX && e.x + e.w >= LX);
    assert.ok(col.length > 0, '가운데 칸에 돌이 없다 — seed 바꿔야 함');
    g.step(DT, { tap: { x: LX + 30, y: 0 } });
    let checked = false;
    run(g, 1, () => ({}), (p, c, ev) =>
    {
        if (checked) return;
        const h = ev.find((e) => e.type === 'hit');
        if (h === undefined) return;
        const q = p.balls[0];
        const b = c.balls.find((x) => x.id === q.id);
        checked = true;
        assert.ok(h.dmg > 0, '피해 없음');
        assert.ok(q.vy < 0 && b.vy > 0, `vy ${q.vy} → ${b.vy}`);
        assert.ok(Math.abs(b.vx - q.vx) < 1e-6, `vx ${q.vx} → ${b.vx}`);
        assert.equal(h.dmg, Math.min(DATA.balls.stone.dmg[0], h.maxHp));
    });
    assert.ok(checked);
});

test('R8: 같은 구슬이 같은 돌에 hitCooldown 안에 두 번 피해를 주지 않는다 (구슬 하나만 쏜 판)', () =>
{
    // 칸 하나 · 1발이 되도록 ready 가 1 일 때만 쏜다
    const g = newGame(SEED);
    const lastHit = new Map();
    let bad = null;
    let shots = 0;
    run(g, 20, (st) =>
    {
        if (st.scene === 'levelup') return st.cardLocked ? {} : { pick: 0 };
        if (st.balls.length === 0 && st.ready > 0 && !st.firing) { shots += 1; return { tap: lowestTarget(st) ?? { x: LX, y: 0 } }; }
        return {};
    }, (p, c, ev) =>
    {
        if (c.balls.length !== 1) return; // 한 구슬만 날 때
        for (const e of ev)
        {
            if (e.type !== 'hit' || !Number.isInteger(e.dmg)) continue;
            const t = lastHit.get(e.id);
            if (t !== undefined && c.elapsed - t < DATA.hitCooldown - 1e-9) bad ??= `돌 ${e.id} ${(c.elapsed - t).toFixed(3)}초 만에 또 피해`;
            lastHit.set(e.id, c.elapsed);
        }
    });
    assert.ok(shots > 0);
    assert.equal(bad, null);
});

test('R9: 판 시작 — 돌 구슬 startSlots 칸, 칸마다 ballsPerSlot 발, ready = 둘의 곱', () =>
{
    startSlotsOk(newGame(SEED).state());
});

// ── 첫 10초 ─────────────────────────────────────
test('첫 10초 · R37: 시작 줄 startRows 줄(체력 startRowsHp · 가장 아래 아랫변 startRowsBottomY) 위로 일반 줄 preRows 줄이 빈틈없이 · 맨 위 윗변 ≥ hudTop - rowH', () =>
{
    const base = DATA.hpBase; // elapsed = 0
    const lo = Math.max(1, Math.round(base * (1 - DATA.hpJitter)));
    const hi = Math.round(base * (1 + DATA.hpJitter));
    for (const seed of [1, 2, 3, 4, 5, 6, SEED])
    {
        const st = newGame(seed).state();
        const ys = [...new Set(st.enemies.map((e) => e.y))].sort((a, b) => b - a); // 아래 줄부터
        assert.equal(ys.length, DATA.startRows + DATA.preRows, `seed ${seed} 줄 ${ys.length} ≠ startRows ${DATA.startRows} + preRows ${DATA.preRows}`);
        assert.ok(Math.abs(Math.max(...st.enemies.map((e) => e.y + e.h)) - DATA.startRowsBottomY) < 1e-6, '가장 아래 줄 아랫변');
        for (let i = 1; i < ys.length; ++i)
        {
            assert.ok(Math.abs(ys[i - 1] - ys[i] - DATA.rowH) < 1e-6, `seed ${seed} 줄 ${i} 사이 틈 ${(ys[i - 1] - ys[i] - DATA.rowH).toFixed(2)}`);
        }
        assert.ok(ys.at(-1) >= DATA.hudTop - DATA.rowH - 1e-6, `맨 위 줄 윗변 ${ys.at(-1)} < hudTop - rowH`);
        ys.forEach((y, i) =>
        {
            const row = st.enemies.filter((e) => e.y === y);
            assert.ok(row.length >= 1 && row.length <= DATA.cols - 1, `seed ${seed} 한 줄 ${row.length}개`);
            for (const e of row)
            {
                if (i < DATA.startRows)
                {
                    assert.ok(e.maxHp >= DATA.startRowsHp[0] && e.maxHp <= DATA.startRowsHp[1], `시작 줄 체력 ${e.maxHp}`);
                }
                else
                {
                    // R37: 1단계 일반 줄 규칙 — 성질은 1단계에 열린 것만, 체력 hpBase × (1 ± hpJitter) (황금은 × goldHpMul)
                    assert.ok((TRAIT_FROM[e.trait] ?? 99) <= 1, `앞 줄에 ${e.trait}`);
                    const m = e.trait === 'gold' ? DATA.goldHpMul : 1;
                    assert.ok(e.maxHp >= lo * m - m && e.maxHp <= hi * m + m, `seed ${seed} 앞 줄 ${e.trait} 체력 ${e.maxHp} 범위 [${lo}, ${hi}] × ${m}`);
                }
            }
        });
    }
});

test('R37: 앞 줄 체력은 흔들린다(hpJitter) — 한 판 앞 줄 체력이 모두 같지 않다', () =>
{
    const st = newGame(SEED).state();
    const ys = [...new Set(st.enemies.map((e) => e.y))].sort((a, b) => b - a).slice(DATA.startRows);
    const hps = new Set(st.enemies.filter((e) => ys.includes(e.y) && e.trait !== 'gold').map((e) => e.maxHp));
    if (DATA.hpJitter > 0) assert.ok(hps.size >= 2, `앞 줄 체력 ${[...hps].join(',')}`);
});

// R37 테스트 조건 (v1.4, T-25): 1단계 elapsed 5~40초 step, seed 1~8. 중간선 = (hudTop + lineY)/2
//   R37-a 쏘지 않는 판: 모든 step 에 아랫변이 중간선 아래인 돌 ≥ 1
//   R37-b 무작위 탭 판: (1) 모든 step 에 보이는 돌(아랫변 > hudTop) ≥ 1 · (2) 중간선 아래 돌이 있는 step ≥ 40% (8판 합)
function r37(inputFn, seeds)
{
    const mid = (DATA.hudTop + DATA.lineY) / 2;
    const out = { steps: 0, bad: 0, noVisible: 0, first: [], firstNoVis: [] };
    for (const seed of seeds)
    {
        const g = newGame(seed);
        const inp = inputFn(seed);
        let firstBad = null;
        let firstNoVis = null;
        run(g, 60, inp, (p, c) =>
        {
            if (c.scene !== 'play' || c.stage !== 1 || c.elapsed < 5 || c.elapsed > 40) return;
            out.steps += 1;
            if (!c.enemies.some((e) => e.y + e.h > DATA.hudTop)) { out.noVisible += 1; firstNoVis ??= c.elapsed; }
            if (!c.enemies.some((e) => e.y + e.h > mid)) { out.bad += 1; firstBad ??= c.elapsed; }
        }, (st) => st.elapsed > 40 || st.scene === 'over');
        if (firstBad !== null) out.first.push(`seed ${seed} ${firstBad.toFixed(1)}초`);
        if (firstNoVis !== null) out.firstNoVis.push(`seed ${seed} ${firstNoVis.toFixed(1)}초`);
    }
    return out;
}
// 무작위 탭 봇: 구슬이 다 돌아와 있으면 매 step 5% 확률로 마당 아무 데나 탭 (seed 로 정한 난수 — 결정적)
const lcg = (seed) => { let x = (seed * 2654435761) >>> 0; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296); };
const randomBot = (seed) =>
{
    const r = lcg(seed + 77);
    return (st) =>
    {
        if (st.scene === 'levelup') return st.cardLocked ? {} : { pick: Math.floor(r() * 3) };
        if (st.scene === 'play' && st.ready > 0 && !st.firing && r() < 0.05) return { tap: { x: r() * DATA.fieldW, y: r() * DATA.lineY } };
        return {};
    };
};
const R37_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

test('R37-a: 쏘지 않는 판 — 1단계 5~40초 모든 step 에 중간선 아래 돌이 있다 (seed 1~8)', () =>
{
    const o = r37(() => () => ({}), R37_SEEDS);
    console.log(`R37-a 쏘지 않음: ${o.bad}/${o.steps} step 어긋남`);
    assert.ok(o.steps > 1000, `step ${o.steps}`);
    assert.equal(o.bad, 0, o.first.join(' · '));
});

test('R37-b: 무작위 탭 판 — (1) 모든 step 에 보이는 돌 ≥ 1 · (2) 중간선 아래 돌이 있는 step ≥ 40% (seed 1~8)', () =>
{
    const o = r37(randomBot, R37_SEEDS);
    const okRatio = (o.steps - o.bad) / Math.max(1, o.steps);
    console.log(`R37-b 무작위 탭: 보이는 돌 없는 step ${o.noVisible} · 중간선 아래 돌 있는 step ${(100 * okRatio).toFixed(1)}% (${o.steps - o.bad}/${o.steps})`);
    assert.ok(o.steps > 1000, `step ${o.steps}`);
    assert.equal(o.noVisible, 0, `보이는 돌 0개 step — ${o.firstNoVis.join(' · ')}`);
    assert.ok(okRatio >= 0.4, `중간선 아래 돌 있는 step ${(100 * okRatio).toFixed(1)}% < 40%`);
});

test('R37: (기록) 가장 아래 돌을 쏘는 봇 — 기준 아님, 5~40초 중간선 아래 돌이 없는 step 비율', () =>
{
    const o = r37(() => (st) => botInput(st, defaultPick), R37_SEEDS);
    console.log(`R37 가장 아래 봇: ${o.bad}/${o.steps} step 중간선 아래 빔 (${(100 * o.bad / Math.max(1, o.steps)).toFixed(1)}%)`);
});

test('첫 10초: 한 번도 안 쏘면 hintDelay 초 뒤 힌트', () =>
{
    const g = newGame(SEED);
    run(g, DATA.hintDelay - 0.2);
    assert.equal(g.state().hint, false);
    run(g, 0.4);
    assert.equal(g.state().hint, true);
    g.step(DT, { tap: { x: LX, y: 100 } });
    assert.equal(g.state().hint, false);
});

// ── 하트 · 끝 · 다시 ─────────────────────────────
test('R14 · R15: 아무것도 안 하면 돌이 경계선에 닿은 step 마다 하트 -1, 0 이면 over · alive=false', () =>
{
    const g = newGame(SEED);
    assert.equal(g.state().hearts, DATA.startHearts);
    let losses = 0;
    const end = run(g, 300, () => ({}), (p, c, ev) =>
    {
        for (const e of ev)
        {
            if (e.type !== 'heart') continue;
            losses += 1;
            const lowest = Math.max(...p.enemies.map((x) => x.y + x.h));
            assert.ok(lowest + 1 >= DATA.lineY, `하트를 잃었는데 가장 아래 돌 아랫변 ${lowest}`);
        }
        assert.ok(c.hearts >= 0);
    }, (st) => st.scene === 'over');
    assert.equal(end.scene, 'over');
    assert.equal(end.alive, false);
    assert.equal(end.hearts, 0);
    assert.equal(losses, DATA.startHearts);
    assert.equal(end.won, false);
});

test('R29: 끝 화면은 overLock 초 동안 탭을 안 받고, 그 뒤 탭 한 번이면 새 판(level 1 · 점수 0 · 하트 startHearts · 칸 초기화)', () =>
{
    const g = newGame(SEED);
    run(g, 300, (st) => botInput(st, defaultPick), null, (st) => st.scene === 'over' || st.elapsed > 60);
    // 판을 빨리 끝내려고 손을 뗀다
    run(g, 300, () => ({}), null, (st) => st.scene === 'over');
    assert.equal(g.state().scene, 'over');
    g.step(DT, { tap: { x: LX, y: 300 } });
    assert.equal(g.state().scene, 'over', 'overLock 안의 탭으로 넘어감');
    run(g, DATA.overLock);
    g.step(DT, { tap: { x: LX, y: 300 } });
    const st = g.state();
    assert.ok(st.scene === 'play' || st.scene === 'title', `새 판 장면 ${st.scene}`);
    if (st.scene === 'title') g.step(DT, { tap: { x: LX, y: 300 } });
    const s2 = g.state();
    assert.equal(s2.scene, 'play');
    assert.equal(s2.level, 1);
    assert.equal(s2.score, 0);
    assert.equal(s2.hearts, DATA.startHearts);
    assert.ok(s2.elapsed < 0.1);
    assert.equal(s2.alive, true);
    startSlotsOk(s2);
});

test('R28 (코어): best = max(받은 최고, 이번 점수), 새 기록이면 newBest', () =>
{
    const g = createGame(DATA, SEED, { skipTitle: true, best: 999999 });
    run(g, 20, (st) => botInput(st, defaultPick));
    assert.equal(g.state().best, 999999);
    const h = newGame(SEED, { best: 1 });
    run(h, 300, (st) => botInput(st, defaultPick), null, (st) => st.elapsed > 30);
    run(h, 300, () => ({}), null, (st) => st.scene === 'over');
    const st = h.state();
    assert.equal(st.best, st.score);
    assert.equal(st.newBest, true);
});

// ── 장면 · 멈춤 ─────────────────────────────────
test('R30: 시작 화면 탭 → play, 첫 탭은 발사가 아니다', () =>
{
    const g = createGame(DATA, SEED);
    assert.equal(g.state().scene, 'title');
    run(g, 1);
    assert.equal(g.state().scene, 'title');
    assert.equal(g.state().elapsed, 0);
    g.step(DT, { tap: { x: LX, y: 100 } });
    const st = g.state();
    assert.equal(st.scene, 'play');
    assert.ok(!st.events.some((e) => e.type === 'fire'), '첫 탭이 발사됨');
    assert.equal(st.balls.length, 0);
    run(g, 0.3);
    assert.equal(g.state().balls.length, 0);
});

test('R31: 일시정지 — 모든 것이 멈추고, 탭으로 원래 장면(play)에 돌아오며 그 탭은 발사가 아니다', () =>
{
    const g = newGame(SEED);
    g.step(DT, { tap: { x: LX, y: 100 } });
    run(g, 0.2);
    g.step(DT, { pause: true });
    const a = g.state();
    assert.equal(a.scene, 'paused');
    assert.equal(a.alive, true);
    run(g, 2);
    const b = g.state();
    assert.equal(b.elapsed, a.elapsed);
    assert.deepEqual(b.balls, a.balls);
    assert.deepEqual(b.enemies.map((e) => [e.id, e.y, e.hp]), a.enemies.map((e) => [e.id, e.y, e.hp]));
    const readyBefore = b.ready;
    g.step(DT, { tap: { x: LX, y: 100 } });
    const c = g.state();
    assert.equal(c.scene, 'play');
    assert.ok(!c.events.some((e) => e.type === 'fire'), '돌아온 탭이 발사됨');
    assert.ok(c.ready >= readyBefore);
});

test('R31: 레벨업 중 일시정지 → 탭하면 levelup 으로 돌아온다', () =>
{
    const g = newGame(SEED);
    untilLevelUp(g);
    assert.equal(g.state().scene, 'levelup');
    g.step(DT, { pause: true });
    assert.equal(g.state().scene, 'paused');
    run(g, 1);
    g.step(DT, { tap: { x: LX, y: 100 } });
    assert.equal(g.state().scene, 'levelup');
});

// ── 레벨업 카드 ─────────────────────────────────
test('R21: 카드가 뜬 뒤 cardLock 초 동안 고르기 무시, 그 뒤 pick 하나로 바로 고른다', () =>
{
    const g = newGame(SEED);
    untilLevelUp(g);
    const lv = g.state().level;
    g.step(DT, { pick: 0 });
    assert.equal(g.state().scene, 'levelup', 'cardLock 안의 pick 이 먹힘');
    run(g, DATA.cardLock - 3 * DT, () => ({ pick: 1 }));
    assert.equal(g.state().scene, 'levelup', 'cardLock 안의 pick 이 먹힘');
    run(g, 3 * DT);
    const cards = g.state().cards;
    g.step(DT, { pick: 2 });
    const st = g.state();
    const pick = st.events.find((e) => e.type === 'pick');
    assert.ok(pick !== undefined, 'cardLock 뒤 pick 이 안 먹힘');
    assert.equal(pick.index, 2);
    assert.deepEqual(pick.card, cards[2]);
    assert.equal(st.level, lv);
    assert.notEqual(st.scene, 'levelup');
});

test('R21: 카드 3장은 화면 높이의 cardAreaRatio 이상을 덮고, 카드 위 탭 = 그 카드, 카드 밖 탭 = 아무 일 없음', () =>
{
    const g = newGame(SEED);
    untilLevelUp(g);
    run(g, DATA.cardLock + 0.05);
    const st = g.state();
    const R = st.cardRects;
    assert.equal(R.length, 3);
    const top = Math.min(...R.map((r) => r.y));
    const bottom = Math.max(...R.map((r) => r.y + r.h));
    assert.ok(DATA.cardAreaRatio >= 0.6);
    // 코어 cardRects 는 마당(fieldH) 좌표다. 화면 높이 기준 cardAreaRatio 는 브라우저 스크린샷으로 본다(qa.md). 여기선 규칙의 바닥 0.6 만 본다.
    const ratio = (bottom - top) / DATA.fieldH;
    console.log(`R21 코어 카드 덮는 높이 / fieldH = ${ratio.toFixed(3)} (cardAreaRatio ${DATA.cardAreaRatio})`);
    assert.ok(ratio >= 0.6, `카드 덮는 높이 ${ratio.toFixed(3)}`);
    // 카드 밖 탭 (맨 위 또는 맨 아래)
    const outside = top > 5 ? { x: 2, y: 2 } : { x: 2, y: DATA.fieldH - 2 };
    const inAny = R.some((r) => outside.x >= r.x && outside.x <= r.x + r.w && outside.y >= r.y && outside.y <= r.y + r.h);
    if (!inAny)
    {
        g.step(DT, { tap: outside });
        assert.equal(g.state().scene, 'levelup', '카드 밖 탭으로 골라짐');
    }
    const r1 = R[1];
    g.step(DT, { tap: { x: r1.x + r1.w / 2, y: r1.y + r1.h / 2 } });
    const pick = g.state().events.find((e) => e.type === 'pick');
    assert.ok(pick !== undefined);
    assert.equal(pick.index, 1);
});

test('R22: 레벨업이 cardTimeout 초 넘게 열리면 가운데 카드를 자동으로 고른다', () =>
{
    const g = newGame(SEED);
    untilLevelUp(g);
    const cards = g.state().cards;
    run(g, DATA.cardTimeout - 0.5);
    assert.equal(g.state().scene, 'levelup', 'cardTimeout 전에 닫힘');
    let pick = null;
    run(g, 1, () => ({}), (p, c, ev) => { pick ??= ev.find((e) => e.type === 'pick') ?? null; });
    assert.ok(pick !== null, '자동 고르기 없음');
    assert.equal(pick.index, 1);
    assert.deepEqual(pick.card, cards[1]);
});

// ── 거인 ─────────────────────────────────────────
// 돌만 쏘고 거인은 쏘지 않는 봇 (거인을 경계선까지 오게 하려고)
const bricksOnly = (st) =>
{
    if (st.scene === 'levelup') return st.cardLocked ? {} : { pick: defaultPick(st.cards) };
    if (st.scene !== 'play' || st.ready === 0 || st.firing) return {};
    let best = null;
    for (const e of st.enemies) if (best === null || e.y + e.h > best.y + best.h) best = e;
    return best === null ? {} : { tap: { x: best.x + best.w / 2, y: best.y + best.h / 2 } };
};

test('R24 (v1.3): 거인이 경계선에 닿으면 하트 -bossHitHearts · bossKnockUp 위로 밀림 · 체력 그대로 · 즉사 없음 / 위험 띠 bossWarn · 바위 거인 bossSummonEvery', () =>
{
    assert.ok(DATA.bossHitHearts >= 2 && DATA.bossHitHearts < DATA.startHearts, '밸런스 조건 2 ≤ bossHitHearts < startHearts');
    const g = newGame(6); // seed 6: 하트 가득한 채로 거인이 닿고, 그 뒤 봇이 거인을 잡는 판
    run(g, 300, (st) => botInput(st, defaultPick), null, (st) => st.boss !== null || st.scene === 'over');
    const s0 = g.state();
    assert.ok(s0.boss !== null, '봇이 첫 거인까지 못 감');
    const bossStart = s0.elapsed;
    const summons = [];
    const crashes = [];
    let warn = 0;
    let bossKill = null;
    let lastCrashAt = null;
    // 거인이 나오면 닿을 때까지 쏘지 않는다(돌만 쏴도 튕긴 구슬이 거인을 잡는다). 한 번 닿은 뒤엔 거인을 잡는다
    const input = (st) => botInput(st, defaultPick, { noFire: crashes.length === 0 });
    run(g, 200, input, (p, c, ev) =>
    {
        const ids = new Set(p.enemies.map((e) => e.id));
        const born = c.enemies.filter((e) => !ids.has(e.id) && e.trait === 'armored');
        if (born.length > 0 && c.boss !== null && c.boss.stage === 1) summons.push(c.elapsed);
        if (ev.some((e) => e.type === 'bossWarn')) warn += 1;
        for (const e of ev)
        {
            if (e.type === 'bossKill' && e.stage === 1) bossKill = { time: e.time, at: c.elapsed };
            if (e.type !== 'bossCrash') continue;
            const brickH = ev.filter((x) => x.type === 'heart' && x.boss !== true).length;
            crashes.push({ before: p.hearts, after: c.hearts, brickH, y0: p.boss.y, y1: c.boss?.y, hp0: p.boss.hp, hp1: c.boss?.hp, scene: c.scene, cause: c.overCause, dt: c.elapsed - p.elapsed, hits: ev.filter((x) => x.type === 'bossHit').length });
            lastCrashAt = c.elapsed;
        }
    }, (st) => st.scene === 'over' || st.stage > 1);
    assert.ok(crashes.length >= 1, '거인이 경계선에 한 번도 안 닿음');
    const k = crashes[0];
    assert.equal(k.after, Math.max(0, k.before - DATA.bossHitHearts - k.brickH), `하트 ${k.before} → ${k.after}`);
    if (k.before === DATA.startHearts) assert.ok(k.after > 0, '하트가 가득했는데 한 번 닿아 끝남');
    if (k.after > 0)
    {
        assert.equal(k.scene, 'play', `닿은 뒤 장면 ${k.scene} (즉사 아님)`);
        const dy = k.y1 - k.y0;
        assert.ok(dy <= -DATA.bossKnockUp + DATA.bossDescend * k.dt + 0.5 && dy >= -DATA.bossKnockUp - 2, `밀림 dy ${dy.toFixed(2)} ≠ -${DATA.bossKnockUp}`);
        if (k.hits === 0) assert.equal(k.hp1, k.hp0, '닿았는데 거인 체력이 바뀜');
    }
    assert.ok(warn >= 1, '위험 띠 bossWarn 없음');
    assert.ok(summons.length >= 2, `부른 줄 ${summons.length}`);
    const uniq = [...new Set(summons.map((t) => t.toFixed(3)))].map(Number);
    for (let i = 1; i < uniq.length; ++i)
    {
        assert.ok(Math.abs(uniq[i] - uniq[i - 1] - DATA.bossSummonEvery) <= 1.5 * DT, `부르기 간격 ${(uniq[i] - uniq[i - 1]).toFixed(3)}`);
    }
    // R36: 밀려 올라가도 t 는 이어서 센다
    assert.ok(bossKill !== null, '닿은 뒤 거인을 못 잡음 — seed 를 바꿔야 함');
    {
        assert.ok(Math.abs(bossKill.time - (bossKill.at - bossStart)) <= 1.5 * DT, `거인전 t ${bossKill.time} ≠ ${bossKill.at - bossStart}`);
        assert.ok(bossKill.time > lastCrashAt - bossStart, 't 가 닿은 뒤 다시 0 부터 셈');
    }
    console.log(`R24 seed 6: 닿음 ${crashes.length}번 ${JSON.stringify(crashes.map((x) => [x.before, x.after]))} · 처치 ${bossKill ? bossKill.time.toFixed(1) + '초' : '못 함'}`);
});

test('R24 · R38: 거인만 막지 않으면 두 번째로 닿을 때 대개 진다 — 끝 이유 overCause = boss', () =>
{
    let bossEnds = 0;
    const res = [];
    for (const seed of [2, 3, 4])
    {
        const g = newGame(seed);
        run(g, 300, (st) => botInput(st, defaultPick), null, (st) => st.boss !== null || st.scene === 'over');
        let n = 0;
        let lastHeart = null;
        run(g, 200, bricksOnly, (p, c, ev) =>
        {
            n += ev.filter((e) => e.type === 'bossCrash').length;
            const h = ev.filter((e) => e.type === 'heart').at(-1);
            if (h !== undefined) lastHeart = h.boss === true ? 'boss' : 'brick';
            if (c.scene !== 'over') assert.equal(c.overCause, null);
        }, (st) => st.scene === 'over');
        const st = g.state();
        assert.equal(st.scene, 'over');
        assert.equal(st.alive, false);
        assert.equal(st.overCause, lastHeart, `seed ${seed} overCause ${st.overCause} ≠ 마지막 하트 ${lastHeart}`);
        if (st.overCause === 'boss') bossEnds += 1;
        res.push(`seed ${seed}: 닿음 ${n} · ${st.overCause}`);
    }
    console.log(`R38 거인 방치: ${res.join(' / ')}`);
    assert.ok(bossEnds >= 1, '거인에게 진 판이 없음');
});

test('R38: 아무것도 안 하면 overCause = brick, 진행 중엔 null', () =>
{
    const g = newGame(SEED);
    assert.equal(g.state().overCause, null);
    run(g, 300, () => ({}), (p, c) => { if (c.scene !== 'over') assert.equal(c.overCause, null); }, (st) => st.scene === 'over');
    assert.equal(g.state().overCause, 'brick');
});

test('R24: 안개 뱀은 bossSlide 로 좌우로 · 맞으면 bossHitPush 만큼 위로 / 우물 귀신 방패는 bossShieldSpin 으로 돌며 막는다 · 반 아래면 쪼개짐돌', () =>
{
    const g = newGame(2);
    const o = { slide: 0, slideBad: [], push: 0, pushBad: [], spin: 0, spinBad: [], block: 0, split: [] };
    // 우물 귀신 체력이 반 아래로 내려가면 16초 동안 쏘지 않는다(쪼개짐돌 부르기를 보려고)
    let halfAt = null;
    const input = (st) =>
    {
        if (st.boss !== null && st.boss.stage === 3 && st.boss.hp < st.boss.maxHp / 2)
        {
            halfAt ??= st.elapsed;
            if (st.elapsed - halfAt < 16) return botInput(st, defaultPick, { noFire: true });
        }
        return botInput(st, defaultPick);
    };
    run(g, 800, input, (p, c, ev) =>
    {
        if (p.scene !== 'play' || c.scene !== 'play' || p.boss === null || c.boss === null) return;
        const dt = c.elapsed - p.elapsed;
        if (dt <= 0) return;
        const B = c.boss;
        const frozen = B.frost || p.boss.frost;
        if (B.stage === 2)
        {
            const dx = Math.abs(B.x - p.boss.x);
            if (dx > 1e-9 && !frozen)
            {
                o.slide += 1;
                if (dx > DATA.bossSlide * dt + 1e-6) o.slideBad.push(dx / dt);
            }
            const hits = ev.filter((e) => e.type === 'bossHit' && Number.isInteger(e.dmg)).length;
            if (!frozen)
            {
                const want = DATA.bossDescend * dt - hits * DATA.bossHitPush;
                o.push += hits > 0 ? 1 : 0;
                if (Math.abs((B.y - p.boss.y) - want) > 0.05 * (hits + 1) + 1e-6 && hits < 3) o.pushBad.push(`dy ${(B.y - p.boss.y).toFixed(3)} ≠ ${want.toFixed(3)} (맞힘 ${hits})`);
            }
        }
        if (B.stage === 3)
        {
            let d = Math.abs(B.shieldAngle - p.boss.shieldAngle) % 360;
            d = Math.min(d, 360 - d);
            o.spin += 1;
            if (Math.abs(d - DATA.bossShieldSpin * dt) > 1e-3) o.spinBad.push(d / dt);
            o.block += ev.filter((e) => e.type === 'shieldBlock' && e.boss === true).length;
            const ids = new Set(p.enemies.map((e) => e.id));
            if (c.enemies.some((e) => !ids.has(e.id) && e.trait === 'splitter')) o.split.push({ t: c.elapsed, half: p.boss.hp < p.boss.maxHp / 2 || B.hp < B.maxHp / 2 });
        }
    }, (st) => st.scene === 'over');
    assert.ok(o.slide > 50, `안개 뱀 미끄럼 ${o.slide}`);
    assert.deepEqual(o.slideBad.slice(0, 5), []);
    assert.ok(o.push >= 3, `안개 뱀 (서리 아닐 때) 구슬 맞힘 step ${o.push}`);
    assert.deepEqual(o.pushBad.slice(0, 5), []);
    assert.ok(o.spin > 50, `우물 귀신 ${o.spin} step`);
    assert.deepEqual(o.spinBad.slice(0, 5), []);
    assert.ok(o.block > 0, '방패가 한 번도 막지 않음');
    assert.ok(o.split.length > 0, '우물 귀신이 쪼개짐돌을 안 부름');
    assert.ok(o.split.every((s) => s.half), '체력 반 위에서 쪼개짐돌을 부름');
    const ts = [...new Set(o.split.map((s) => s.t.toFixed(3)))].map(Number);
    for (let i = 1; i < ts.length; ++i) assert.ok(Math.abs(ts[i] - ts[i - 1] - DATA.bossSplitEvery) <= 1.5 * DT, `쪼개짐돌 간격 ${(ts[i] - ts[i - 1]).toFixed(3)}`);
});

// ── 결정성 ───────────────────────────────────────
test('코어 약속: 같은 seed + 같은 입력 = 같은 결과, 다른 seed 는 다른 판', () =>
{
    const play = (seed) =>
    {
        const g = newGame(seed);
        run(g, 90, (st) => botInput(st, defaultPick));
        const st = g.state();
        return JSON.stringify([st.score, st.level, st.hearts, st.elapsed, st.enemies, st.balls, st.slots]);
    };
    assert.equal(play(31), play(31));
    assert.notEqual(play(31), play(32));
});

test('코어 약속: state() 는 약속한 칸을 모두 낸다', () =>
{
    const st = newGame(SEED).state();
    for (const k of ['scene', 'score', 'level', 'alive', 'elapsed', 'stage', 'hearts', 'xp', 'xpNext', 'slots', 'balls', 'ready', 'enemies', 'cards', 'boss', 'best', 'bestCombo', 'bossTimes', 'overCause'])
    {
        assert.ok(k in st, `state().${k} 없음`);
    }
    assert.equal(st.level, 1);
    assert.equal(st.stage, 1);
    assert.equal(st.score, 0);
    assert.equal(st.xpNext, DATA.xpNext(1));
    assert.equal(st.boss, null);
    assert.equal(st.overCause, null);
});

test('T-10 · T-12 (R23 · R24): 거인 사각 안에 일반 돌이 겹치지 않는다 (seed 1~3 봇 판)', () =>
{
    const bad = [];
    for (const seed of [1, 2, 3])
    {
        const g = newGame(seed);
        let n = 0;
        run(g, 800, (st) => botInput(st, defaultPick), (p, c) =>
        {
            const B = c.boss;
            if (B === null || c.scene !== 'play') return;
            for (const e of c.enemies)
            {
                const ov = e.x < B.x + B.w - 0.5 && e.x + e.w > B.x + 0.5 && e.y < B.y + B.h - 0.5 && e.y + e.h > B.y + 0.5;
                if (ov) n += 1;
                if (ov && bad.length < 6) bad.push(`seed ${seed} t=${c.elapsed.toFixed(2)} 거인 ${B.stage} 안에 ${e.trait} 돌 (${e.x.toFixed(0)}, ${e.y.toFixed(1)})`);
            }
        }, (st) => st.scene === 'over');
        if (n > 0) bad.push(`seed ${seed}: 겹친 (돌 × step) ${n}`);
    }
    assert.deepEqual(bad, []);
});

// ── v1.4: R14 step 당 하트 1 · R42 충격파 · R43 경고 · R44 새 돌 · R38 힌트 표 ──
test('R14 · R42 ④ (v1.4): 쏘지 않는 판 — 돌로 잃는 하트는 step 당 1개, 하트 startHearts 개를 잃는 데 서로 다른 step 이 그만큼 든다 · 마지막 step 엔 충격파 없음', () =>
{
    for (const seed of [1, 2, 3, SEED])
    {
        const g = newGame(seed);
        const lossSteps = [];
        let shockOnOver = 0;
        let shocks = 0;
        let multiTouch = 0;
        run(g, 400, () => ({}), (p, c, ev) =>
        {
            const h = ev.filter((e) => e.type === 'heart' && e.boss !== true);
            assert.ok(h.length <= 1, `seed ${seed} t=${c.elapsed.toFixed(2)} 한 step 돌 하트 ${h.length}`);
            if (c.boss === null) assert.ok(p.hearts - c.hearts <= 1, `seed ${seed} 하트 ${p.hearts}→${c.hearts}`);
            if (h.length === 1)
            {
                lossSteps.push(c.elapsed);
                if ((h[0].touched ?? 1) >= 2) multiTouch += 1;
            }
            const sh = ev.filter((e) => e.type === 'shock');
            shocks += sh.length;
            if (c.scene === 'over' && sh.length > 0) shockOnOver += 1;
            if (h.length === 1 && c.scene !== 'over')
            {
                assert.equal(sh.length, 1, `seed ${seed} 하트를 잃은 step 에 충격파 ${sh.length}`);
                assert.equal(c.enemies.filter(inDanger).length, 0, `seed ${seed} 충격파 뒤 위험 띠 돌`);
            }
        }, (st) => st.scene === 'over');
        const st = g.state();
        assert.equal(st.scene, 'over');
        assert.equal(shockOnOver, 0, `seed ${seed} 판이 끝난 step 에 충격파`);
        // 거인 하트(bossHitHearts)가 섞이면 돌 하트 step 이 줄어든다 — 거인 없이 끝난 판만 정확히 본다
        if (st.overCause === 'brick' && st.bossCrashes === 0) assert.ok(lossSteps.length >= DATA.startHearts, `seed ${seed} 하트 ${DATA.startHearts}개를 ${lossSteps.length} step 에 잃음`);
        console.log(`R42 ④ seed ${seed}: 하트 잃은 step ${lossSteps.length} (${lossSteps.map((t) => t.toFixed(1)).join(' · ')}) · 둘 이상 닿은 step ${multiTouch} · 충격파 ${shocks} · 끝 ${st.overCause}`);
    }
});

test('R42 (b) · R24: 거인이 닿은 step 끝에 충격파 cause boss (하트가 남았을 때) · 거인은 충격파로 안 밀림', () =>
{
    const g = newGame(6);
    run(g, 300, (st) => botInput(st, defaultPick), null, (st) => st.boss !== null || st.scene === 'over');
    let seen = 0;
    run(g, 200, (st) => botInput(st, defaultPick, { noFire: true }), (p, c, ev) =>
    {
        if (!ev.some((e) => e.type === 'bossCrash')) return;
        const sh = ev.filter((e) => e.type === 'shock');
        if (c.scene === 'over') { assert.equal(sh.length, 0, '끝난 step 에 충격파'); return; }
        seen += 1;
        assert.equal(sh.length, 1, `거인 닿음 step 충격파 ${sh.length}`);
        assert.ok(['boss', 'brick'].includes(sh[0].cause), `cause ${sh[0].cause}`);
        assert.equal(c.enemies.filter(inDanger).length, 0, '충격파 뒤 위험 띠 돌');
        assert.equal(c.bossCrashes, p.bossCrashes + 1, `bossCrashes ${p.bossCrashes}→${c.bossCrashes}`);
    }, (st) => st.scene === 'over' || st.stage > 1);
    assert.ok(seen >= 1, '하트가 남은 채로 거인이 닿은 적이 없음');
});

test('R43: 쏘지 않는 판 — dangerCount = 위험 띠 일반 돌 수, 문턱을 넘을 때만 dangerWarn', () =>
{
    const g = newGame(SEED);
    let warns = 0;
    run(g, 200, () => ({}), (p, c, ev) =>
    {
        assert.equal(c.dangerCount, c.enemies.filter(inDanger).length, `t=${c.elapsed.toFixed(2)} dangerCount`);
        const w = ev.filter((e) => e.type === 'dangerWarn');
        const up = p.dangerCount < DATA.dangerWarnCount && c.dangerCount >= DATA.dangerWarnCount;
        assert.equal(w.length, up ? 1 : 0, `t=${c.elapsed.toFixed(2)} ${p.dangerCount}→${c.dangerCount} dangerWarn ${w.length}`);
        if (w.length === 1) { warns += 1; assert.equal(w[0].count, c.dangerCount); }
    }, (st) => st.scene === 'over');
    assert.ok(warns >= 1, 'dangerWarn 이 한 번도 없음');
});

test('R44: 1단계 껍질 · 황금 알림은 tutorialTime 전에 안 나고, 그 뒤 처음 보일 때 한 번 (쏘지 않는 판 seed 1~6)', () =>
{
    let armored = 0;
    for (const seed of [1, 2, 3, 4, 5, 6])
    {
        const g = newGame(seed);
        const got = {};
        let earlyVisible = false;
        run(g, 60, () => ({}), (p, c, ev) =>
        {
            if (c.elapsed < DATA.tutorialTime && c.enemies.some((e) => e.trait === 'armored' && e.y + e.h > DATA.hudTop)) earlyVisible = true;
            for (const e of ev.filter((x) => x.type === 'traitNew'))
            {
                got[e.trait] = (got[e.trait] ?? 0) + 1;
                if (e.trait === 'armored' || e.trait === 'gold') assert.ok(c.elapsed >= DATA.tutorialTime - 1e-9, `seed ${seed} ${e.trait} 알림이 ${c.elapsed.toFixed(2)}초`);
                assert.ok(c.seenTraits.includes(e.trait), 'seenTraits 에 없음');
            }
            if (c.elapsed >= DATA.tutorialTime && c.enemies.some((e) => e.trait === 'armored' && e.y + e.h > DATA.hudTop)) assert.equal(got.armored, 1, `seed ${seed} t=${c.elapsed.toFixed(2)} 껍질돌이 보이는데 알림 ${got.armored}`);
        }, (st) => st.scene === 'over' || st.stage > 1);
        for (const [k, n] of Object.entries(got)) assert.equal(n, 1, `seed ${seed} ${k} 알림 ${n}번`);
        if (got.armored === 1 && earlyVisible) armored += 1;
    }
    assert.ok(armored >= 1, '첫 10초에 껍질돌이 보였던 판이 없음 — seed 를 바꿔야 함');
});

test('R38 (v1.4): overHint — 기획서 9줄 표를 위에서부터, 이기거나 진행 중이면 null (game.js 다시 내보내기도 같음)', () =>
{
    const base = { overCause: 'brick', overTrait: 'plain', overDuringBoss: false, bossCrashes: 0, stage: 1 };
    const cases = [
        [{ overCause: 'boss', overTrait: null, bossCrashes: 2, stage: 3 }, 'bossTwice'],
        [{ overCause: 'boss', overTrait: null, bossCrashes: 3, overDuringBoss: true }, 'bossTwice'],
        [{ overCause: 'boss', overTrait: null, bossCrashes: 1 }, 'boss'],
        [{ overCause: 'boss', overTrait: null, bossCrashes: 0 }, 'boss'],
        [{ overDuringBoss: true, overTrait: 'shielded', stage: 3 }, 'brickBoss'],
        [{ overTrait: 'shielded', stage: 3 }, 'shielded'],
        [{ overTrait: 'splitter', stage: 2 }, 'splitter'],
        [{ overTrait: 'slider', stage: 2 }, 'slider'],
        [{ overTrait: 'armored', stage: 1 }, 'armored'],
        [{ overTrait: 'armored', stage: 3 }, 'armored'],
        [{ overTrait: 'keystone', stage: 2 }, 'keystone'],
        [{ overTrait: 'gold', stage: 3 }, 'keystone'],
        [{ overTrait: 'plain', stage: 2 }, 'keystone'],
        [{ overTrait: 'plain', stage: 1 }, 'bottom'],
        [{ overTrait: 'gold', stage: 1 }, 'bottom'],
        [{ overCause: 'win', overTrait: null }, null],
        [{ overCause: null, overTrait: null }, null],
    ];
    for (const [over, want] of cases)
    {
        const st = { ...base, ...over };
        assert.equal(designHint(st), want, `표 옮김 ${JSON.stringify(over)}`);
        assert.equal(overHint(st), want, `overHint ${JSON.stringify(over)}`);
        assert.equal(overHintFromGame(st), want, `game.js overHint ${JSON.stringify(over)}`);
    }
    assert.equal(HINT_TABLE.length, 9);
});

test('R38 (v1.4): 끝난 판의 overTrait · overDuringBoss · bossCrashes 가 힌트로 이어진다 (쏘지 않음 → bottom · 거인 방치 → boss/bossTwice)', () =>
{
    const g = newGame(SEED);
    run(g, 300, () => ({}), null, (st) => st.scene === 'over');
    const a = g.state();
    assert.equal(a.overCause, 'brick');
    assert.equal(typeof a.overTrait, 'string');
    assert.equal(overHint(a), designHint(a));
    const res = [`쏘지 않음 ${a.overTrait}/${a.stage}단계/거인 ${a.overDuringBoss} → ${overHint(a)}`];
    for (const seed of [2, 3, 4])
    {
        const h = newGame(seed);
        run(h, 300, (st) => botInput(st, defaultPick), null, (st) => st.boss !== null || st.scene === 'over');
        let crashes = 0;
        run(h, 200, bricksOnly, (p, c, ev) => { crashes += ev.filter((e) => e.type === 'bossCrash').length; }, (st) => st.scene === 'over');
        const st = h.state();
        if (st.overCause === 'boss')
        {
            assert.equal(st.overTrait, null);
            assert.equal(st.bossCrashes, crashes, `seed ${seed} bossCrashes ${st.bossCrashes} ≠ ${crashes}`);
            assert.equal(overHint(st), crashes >= 2 ? 'bossTwice' : 'boss');
        }
        if (st.overCause === 'brick') assert.equal(st.overDuringBoss, true, `seed ${seed} 거인전 중 돌로 짐`);
        assert.equal(overHint(st), designHint(st));
        res.push(`seed ${seed} ${st.overCause} 닿음 ${crashes} → ${overHint(st)}`);
    }
    console.log(`R38 힌트: ${res.join(' / ')}`);
});

test('코어 약속 (v1.4): state() 가 overTrait · overDuringBoss · bossCrashes · dangerCount · seenTraits 를 낸다', () =>
{
    const st = newGame(SEED).state();
    for (const k of ['overTrait', 'overDuringBoss', 'bossCrashes', 'dangerCount', 'seenTraits']) assert.ok(k in st, `state().${k} 없음`);
    assert.equal(st.overTrait, null);
    assert.equal(st.bossCrashes, 0);
    assert.ok(Array.isArray(st.seenTraits));
});
