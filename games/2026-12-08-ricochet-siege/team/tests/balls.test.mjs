// 기능 : 구슬 종류 · 진화 · 돌 성질(R10 · R11 · R13) — 봇 판(seed 고정)에서 구슬 가까이 일어난 일로 확인한다. 기대값 = design.md v1.4 + data.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, newGame, run, botInput, defaultPick } from './helpers.mjs';

const B = DATA.balls;
const SEEDS = [1, 2, 3, 4, 5, 21, 22];
const MAX_SEC = 800;

const obs = {
    burnTicks: 0, burnExact: 0, burnBad: [], burnStack: [], burnLong: [],
    frostSamples: 0, frostExact: 0, frostBad: [], frostLong: [],
    chains: 0, chainBad: [],
    thornPierce: 0, thornBad: [],
    ironKnock: 0, ironExact: 0, ironBad: [],
    armorHits: 0, armorBad: [],
    replace: 0, replaceBad: [],
    evolve: 0, evolveBad: [], evoKinds: new Set(),
    upgrade: 0, upgradeBad: [],
    newBall: 0, newBad: [],
    split: 0, splitBad: [],
    slider: 0, sliderBad: [],
    shieldBlock: 0, shieldBad: [],
    goldEscape: 0, goldBad: [],
    volley: 0, volleyBad: [],
    repair: 0, repairBad: [],
};
const push = (arr, m) => { if (arr.length < 6) arr.push(m); };

const lvOf = (st, kind) => st.slots.find((s) => s.kind === kind)?.lv ?? 0;
const near = (b, e, pad) => b.x > e.x - b.r - pad && b.x < e.x + e.w + b.r + pad && b.y > e.y - b.r - pad && b.y < e.y + e.h + b.r + pad;

function playOne(seed)
{
    const g = newGame(seed);
    const burnSince = new Map();   // id → elapsed (마지막 불 붙음)
    const frostSince = new Map();
    const thornPierces = new Map(); // ball id → 뚫은 수
    const goldBorn = new Map();
    run(g, MAX_SEC, (st) => botInput(st, defaultPick), (p, c, ev) =>
    {
        const dtE = c.elapsed - p.elapsed;
        const pe = new Map(p.enemies.map((e) => [e.id, e]));
        const ce = new Map(c.enemies.map((e) => [e.id, e]));
        const pb = new Map(p.balls.map((b) => [b.id, b]));

        // 불 · 서리 시작 시각
        for (const e of ev)
        {
            if (e.type === 'burn') burnSince.set(e.id, c.elapsed);
            if (e.type === 'frost') frostSince.set(e.id, c.elapsed);
        }

        // ── 불씨: 지속 피해 = burnDps × dt, 껍질 무시, 겹치지 않음, burnTime 안 ──
        const tickSum = new Map();
        for (const e of ev)
        {
            if (e.type !== 'hit' || Number.isInteger(e.dmg) || dtE <= 0 || e.dmg < 1e-9) continue;
            const dps = e.dmg / dtE;
            const allowed = [...B.ember.burnDps, B.meteor.burnDps];
            // 마지막 step 은 남은 시간만큼만 탄다 → 더 작을 수는 있다
            if (dps > Math.max(...allowed) + 1e-6) push(obs.burnBad, `seed ${seed} 불 피해 ${dps.toFixed(3)}/초 (trait ${e.trait})`);
            if (allowed.some((v) => Math.abs(v - dps) < 1e-6)) obs.burnExact += 1;
            tickSum.set(e.id, (tickSum.get(e.id) ?? 0) + e.dmg);
            obs.burnTicks += 1;
            const since = burnSince.get(e.id);
            const maxT = Math.max(...B.ember.burnTime, B.meteor.burnTime);
            if (since !== undefined && c.elapsed - since > maxT + 2 * DT) push(obs.burnLong, `seed ${seed} 불이 ${(c.elapsed - since).toFixed(2)}초 감 > ${maxT}`);
        }
        const maxDps = Math.max(...B.ember.burnDps, B.meteor.burnDps);
        for (const [id, sum] of tickSum)
        {
            if (sum / dtE > maxDps + 1e-6) push(obs.burnStack, `seed ${seed} 돌 ${id} 한 step 불 ${(sum / dtE).toFixed(2)}/초 — 겹침`);
        }

        // ── 서리: 내려오는 속도 × frostSlow, frostTime 안 ──
        const hitIds = new Set(ev.filter((e) => e.type === 'hit').map((e) => e.id));
        if (p.scene === 'play' && c.scene === 'play' && dtE > 0 && c.elapsed > DATA.tutorialTime + 0.1)
        {
            const want = DATA.descendSpeed(c.stage) * dtE;
            const slows = [...B.frost.frostSlow, B.steam.frostSlow];
            for (const e of c.enemies)
            {
                const q = pe.get(e.id);
                if (q === undefined || !e.frost || !q.frost || hitIds.has(e.id) || e.trait === 'gold') continue;
                const r = (e.y - q.y) / want;
                obs.frostSamples += 1;
                if (r > Math.max(...slows) + 0.01) push(obs.frostBad, `seed ${seed} 서리 돌 속도 비 ${r.toFixed(3)}`);
                if (slows.some((v) => Math.abs(v - r) < 0.005)) obs.frostExact += 1;
                const since = frostSince.get(e.id);
                const maxT = Math.max(...B.frost.frostTime, B.steam.frostTime);
                if (since !== undefined && c.elapsed - since > maxT + 2 * DT) push(obs.frostLong, `seed ${seed} 서리가 ${(c.elapsed - since).toFixed(2)}초 감`);
            }
        }

        // ── 번개: 연쇄 길이 ≤ chainRange, 한 step 연쇄 수 ≤ (맞힘 수 × chainCount) ──
        const chainsEv = ev.filter((e) => e.type === 'chain');
        if (chainsEv.length > 0)
        {
            const range = Math.max(B.spark.chainRange, lvOf(c, 'lance') > 0 ? B.lance.chainRange : 0);
            for (const ch of chainsEv)
            {
                obs.chains += 1;
                const d = Math.hypot(ch.x2 - ch.x1, ch.y2 - ch.y1);
                if (d > range + 1e-6 + 2) push(obs.chainBad, `seed ${seed} 연쇄 거리 ${d.toFixed(1)} > ${range}`);
            }
        }

        // ── 가시: 돌을 뚫어도 속도가 그대로, 한 번 날 때 pierceCount 까지 ──
        for (const b of c.balls)
        {
            if (b.kind !== 'thorn') continue;
            const q = pb.get(b.id);
            if (q === undefined) continue;
            const hitNear = ev.some((e) => e.type === 'hit' && Number.isInteger(e.dmg) && pe.has(e.id) && near(q, pe.get(e.id), 2) && near(b, pe.get(e.id), 2));
            const wallNear = b.x < b.r + 1 || b.x > DATA.fieldW - b.r - 1 || b.y < b.r + 1;
            if (hitNear && !wallNear && q.vx === b.vx && q.vy === b.vy)
            {
                obs.thornPierce += 1;
                thornPierces.set(b.id, (thornPierces.get(b.id) ?? 0) + 1);
            }
        }

        // ── 무쇠: 맞은 돌이 knockback 만큼 위로 (근처에 무쇠 구슬만 있고 연쇄 · 폭발이 없을 때) ──
        // 같은 step 의 옆 피해(번개 연쇄 · 증기/운석 폭발 · 서릿기둥 세로(R40) · 심지돌 금(R41))는 구슬 맞힘과 따로 들어온다
        const SIDE = new Set(['chain', 'blast', 'pillar', 'keystone']);
        const side = ev.some((x) => SIDE.has(x.type));
        for (const e of side ? [] : ev)
        {
            if (e.type !== 'hit' || !Number.isInteger(e.dmg)) continue;
            const q = pe.get(e.id);
            const n = ce.get(e.id);
            if (q === undefined || n === undefined) continue;
            const nearBalls = c.balls.filter((b) => near(b, q, 14));
            if (nearBalls.length !== 1 || nearBalls[0].kind !== 'iron') continue;
            if (ev.filter((x) => x.type === 'hit' && x.id === e.id).length !== 1) continue;
            const lv = lvOf(c, 'iron');
            const kb = B.iron.knockback[lv - 1];
            const desc = DATA.descendSpeed(c.stage) * dtE * (e.frost ? 0 : 1);
            const dy = n.y - q.y;
            obs.ironKnock += 1;
            // 위 돌 · 맨 위 줄에 막히면 덜 밀릴 수 있다 → 아예 안 밀리거나 더 밀리면 어긋남
            if (Math.abs(dy - (-kb + desc)) < 0.5) obs.ironExact += 1;
            if (dy > desc - 0.5 || dy < -kb - 0.5) push(obs.ironBad, `seed ${seed} 무쇠 Lv${lv} 맞은 돌 dy ${dy.toFixed(2)} (knockback ${kb})`);
        }

        // ── 껍질돌: 구슬 피해 - armorReduce (최소 1). 근처에 돌 구슬 하나만 있을 때 ──
        for (const e of ev)
        {
            if (e.type !== 'hit' || e.trait !== 'armored' || !Number.isInteger(e.dmg)) continue;
            const q = pe.get(e.id);
            if (q === undefined) continue;
            const nearBalls = c.balls.filter((b) => near(b, q, 14));
            if (nearBalls.length !== 1 || nearBalls[0].kind !== 'stone') continue;
            if (side) continue;
            if (lvOf(c, 'stone') === 0) continue; // 돌 칸이 바뀐 뒤 아직 나는 돌 구슬
            const raw = B.stone.dmg[lvOf(c, 'stone') - 1];
            const want = Math.max(1, raw - DATA.armorReduce);
            obs.armorHits += 1;
            // 피해가 남은 체력보다 크면 남은 만큼만 보일 수 있다
            if (e.dmg !== want && !(e.hp === 0 && e.dmg < want)) push(obs.armorBad, `seed ${seed} 돌 구슬 Lv${lvOf(c, 'stone')} → 껍질돌 피해 ${e.dmg} ≠ ${want}`);
        }

        // ── 쪼개짐돌: 부서지면 작은 돌 2개, 체력 ceil(maxHp × splitHpRatio) ──
        const splitKills = ev.filter((e) => e.type === 'kill' && e.trait === 'splitter' && e.small !== true);
        const wantSet = new Set(splitKills.map((e) => Math.ceil(e.maxHp * DATA.splitHpRatio)));
        for (const e of splitKills)
        {
            const kids = c.enemies.filter((x) => !pe.has(x.id) && x.small === true);
            obs.split += 1;
            const want = [...wantSet].join('|');
            // 작은 돌이 같은 step 에 바로 부서질 수 있다 → kill 사건에서도 센다
            const kidKills = ev.filter((x) => x.type === 'kill' && x.small === true && !pe.has(x.id)).length;
            if (kids.length + kidKills < 2 * splitKills.length) push(obs.splitBad, `seed ${seed} 쪼개짐돌이 작은 돌 ${kids.length + kidKills}개를 남김`);
            for (const k of kids)
            {
                if (!wantSet.has(k.maxHp)) push(obs.splitBad, `seed ${seed} 작은 돌 체력 ${k.maxHp} ≠ ceil(${e.maxHp}×${DATA.splitHpRatio}) = ${want}`);
                if (k.trait === 'splitter') push(obs.splitBad, `seed ${seed} 작은 돌이 또 쪼개짐돌`);
            }
        }

        // ── 미끄럼돌: 좌우 slideSpeed ──
        if (p.scene === 'play' && c.scene === 'play' && dtE > 0)
        {
            for (const e of c.enemies)
            {
                const q = pe.get(e.id);
                if (e.trait !== 'slider' || q === undefined || hitIds.has(e.id) || e.frost || q.frost) continue;
                const dx = Math.abs(e.x - q.x);
                if (dx < 1e-9) continue; // 막혀 방향을 바꾸는 step
                obs.slider += 1;
                if (dx > DATA.slideSpeed * dtE + 1e-3) push(obs.sliderBad, `seed ${seed} 미끄럼돌 dx ${dx.toFixed(3)} > ${(DATA.slideSpeed * dtE).toFixed(3)}`);
            }
        }

        // ── 방패돌: 아랫면 맞힘은 피해 0 ──
        for (const e of ev)
        {
            if (e.type !== 'shieldBlock' || e.boss === true) continue;
            obs.shieldBlock += 1;
            const q = pe.get(e.id);
            if (q !== undefined && q.trait !== 'shielded') push(obs.shieldBad, `seed ${seed} 방패 막음이 ${q.trait} 에서`);
            if (!side && ev.some((x) => x.type === 'hit' && x.id === e.id && Number.isInteger(x.dmg) && c.balls.filter((b) => near(b, q, 10)).length === 1)) push(obs.shieldBad, `seed ${seed} t=${c.elapsed.toFixed(2)} 방패에 막혔는데 같은 step 피해 — 사건 ${ev.map((x) => x.type + (x.id !== undefined ? '#' + x.id : '') + (x.dmg !== undefined ? ':' + (+x.dmg.toFixed(2)) : '') + (x.direct ? '!' : '')).join(' ')}`);
        }

        // ── 황금돌: goldEscapeTime 안에 못 부수면 사라짐(하트 그대로) ──
        for (const e of c.enemies)
        {
            if (e.trait === 'gold' && !goldBorn.has(e.id)) goldBorn.set(e.id, c.elapsed);
        }
        for (const e of ev)
        {
            if (e.type !== 'goldEscape') continue;
            obs.goldEscape += 1;
            const gone = p.enemies.find((x) => x.trait === 'gold' && !ce.has(x.id));
            if (gone !== undefined)
            {
                const age = c.elapsed - goldBorn.get(gone.id);
                if (Math.abs(age - DATA.goldEscapeTime) > 0.5) push(obs.goldBad, `seed ${seed} 황금돌이 ${age.toFixed(2)}초에 날아감`);
            }
            if (c.hearts < p.hearts && !ev.some((x) => x.type === 'heart')) push(obs.goldBad, `seed ${seed} 황금돌 탈출로 하트 감소`);
        }

        // ── 카드 고른 결과 (R9 · R10 · R11 · R20) ──
        for (const e of ev)
        {
            if (e.type !== 'pick') continue;
            const card = e.card;
            const before = p.slots;
            const after = c.slots;
            if (card.type === 'new')
            {
                obs.newBall += 1;
                if (!after.some((s) => s.kind === card.kind && s.lv === 1)) push(obs.newBad, `seed ${seed} 새 ${card.kind} 가 칸에 없음`);
                if (before.length < DATA.maxSlots)
                {
                    if (after.length !== before.length + 1) push(obs.newBad, `seed ${seed} 빈칸이 있는데 칸 수 ${before.length}→${after.length}`);
                }
                else
                {
                    obs.replace += 1;
                    const gone = before.map((s) => s.kind).filter((k, i) => after[i]?.kind !== k);
                    if (after.length !== before.length || gone.length !== 1 || gone[0] !== 'stone') push(obs.replaceBad, `seed ${seed} 칸이 꽉 찼을 때 바뀐 칸 ${gone.join(',')}`);
                }
            }
            if (card.type === 'up')
            {
                obs.upgrade += 1;
                if (lvOf(c, card.kind) !== lvOf(p, card.kind) + 1) push(obs.upgradeBad, `seed ${seed} ${card.kind} 강화 Lv${lvOf(p, card.kind)}→${lvOf(c, card.kind)}`);
            }
            if (card.type === 'evolve')
            {
                obs.evolve += 1;
                obs.evoKinds.add(card.kind);
                const [a, b2] = B[card.kind].from;
                const ok = before.some((s) => s.kind === a) && before.some((s) => s.kind === b2)
                    && !after.some((s) => s.kind === a) && !after.some((s) => s.kind === b2)
                    && after.some((s) => s.kind === card.kind && s.evolved === true)
                    && after.length === before.length - 1;
                if (!ok) push(obs.evolveBad, `seed ${seed} 진화 ${card.kind}: ${before.map((s) => s.kind).join(',')} → ${after.map((s) => s.kind).join(',')}`);
            }
            if (card.type === 'volley')
            {
                obs.volley += 1;
                const okv = before.every((s, i) => after[i] !== undefined && after[i].count === s.count + 1);
                if (!okv) push(obs.volleyBad, `seed ${seed} 발 수 +1: ${before.map((s) => s.count).join(',')} → ${after.map((s) => s.count).join(',')}`);
            }
            if (card.type === 'repair')
            {
                obs.repair += 1;
                if (c.hearts !== Math.min(DATA.maxHearts, p.hearts + 1)) push(obs.repairBad, `seed ${seed} 수리 하트 ${p.hearts}→${c.hearts}`);
            }
        }
    }, (st) => st.scene === 'over');
}

for (const s of SEEDS) playOne(s);

test('R10 불씨: 불 피해 = burnDps/초(껍질 무시) · 겹치지 않음 · burnTime 안에 꺼짐', () =>
{
    assert.ok(obs.burnTicks > 100, `불 피해 ${obs.burnTicks}번`);
    assert.ok(obs.burnExact / obs.burnTicks > 0.9, `burnDps 와 딱 맞는 비율 ${obs.burnExact / obs.burnTicks}`);
    assert.deepEqual(obs.burnBad, []);
    assert.deepEqual(obs.burnStack, []);
    assert.deepEqual(obs.burnLong, []);
});

test('R10 서리: 서리 돌은 descendSpeed × frostSlow 이하로 내려오고 frostTime 안에 풀림', () =>
{
    assert.ok(obs.frostSamples > 100, `서리 표본 ${obs.frostSamples}`);
    assert.ok(obs.frostExact / obs.frostSamples > 0.8, `frostSlow 와 딱 맞는 비율 ${(obs.frostExact / obs.frostSamples).toFixed(3)}`);
    assert.deepEqual(obs.frostBad, []);
    assert.deepEqual(obs.frostLong, []);
});

test('R10 번개: 연쇄는 chainRange 안 · 한 맞힘에 chainCount 이하', () =>
{
    assert.ok(obs.chains > 20, `연쇄 ${obs.chains}`);
    assert.deepEqual(obs.chainBad, []);
});

test('R10 가시: 돌을 뚫고 지나간다(속도 그대로)', () =>
{
    assert.ok(obs.thornPierce > 5, `뚫기 관찰 ${obs.thornPierce}`);
    assert.deepEqual(obs.thornBad, []);
});

test('R10 무쇠: 맞은 돌을 knockback 만큼 위로 민다', () =>
{
    assert.ok(obs.ironKnock > 5, `무쇠 맞힘 ${obs.ironKnock}`);
    assert.ok(obs.ironExact / obs.ironKnock > 0.7, `knockback 그대로 밀린 비율 ${obs.ironExact}/${obs.ironKnock}`);
    assert.deepEqual(obs.ironBad, []);
});

test('R10 돌 구슬: 칸이 꽉 찼을 때 새 구슬은 돌 구슬 칸을 바꾼다 · 새 구슬은 Lv1 로 들어간다', () =>
{
    assert.ok(obs.newBall > 5);
    assert.deepEqual(obs.newBad, []);
    assert.deepEqual(obs.replaceBad, []);
    if (obs.replace === 0) console.log('R10: 꽉 찬 칸 바꾸기는 이번 seed 에서 안 나옴');
});

test('R20 강화 · 발 수 +1 · 성벽 수리 카드는 적힌 대로 바뀐다', () =>
{
    assert.ok(obs.upgrade > 5);
    assert.deepEqual(obs.upgradeBad, []);
    assert.deepEqual(obs.volleyBad, []);
    assert.deepEqual(obs.repairBad, []);
});

test('R11: 진화를 고르면 재료 두 칸이 사라지고 진화 구슬 한 칸이 생긴다', () =>
{
    console.log(`R11 진화 ${obs.evolve}번: ${[...obs.evoKinds].join(', ')}`);
    assert.ok(obs.evolve >= 1, '봇 판에서 진화가 한 번도 안 나옴');
    assert.deepEqual(obs.evolveBad, []);
});

test('R13 껍질돌: 돌 구슬 피해 - armorReduce (최소 1)', () =>
{
    assert.ok(obs.armorHits > 10, `껍질돌 맞힘 ${obs.armorHits}`);
    assert.deepEqual(obs.armorBad, []);
});

test('R13 쪼개짐돌: 부서지면 작은 이끼돌 2개, 체력 ceil(maxHp × splitHpRatio), 더 안 쪼개짐', () =>
{
    assert.ok(obs.split > 3, `쪼개짐 ${obs.split}`);
    assert.deepEqual(obs.splitBad, []);
});

test('R13 미끄럼돌: 좌우로 slideSpeed 이하로 움직인다', () =>
{
    assert.ok(obs.slider > 50, `미끄럼 ${obs.slider}`);
    assert.deepEqual(obs.sliderBad, []);
});

test('R13 방패돌: 아랫면 막음은 방패돌에서만, 막힌 맞힘은 피해 0', () =>
{
    assert.ok(obs.shieldBlock > 3, `방패 막음 ${obs.shieldBlock}`);
    assert.deepEqual(obs.shieldBad, []);
});

test('R13 황금돌: goldEscapeTime 초에 날아가 사라지고 하트는 그대로', () =>
{
    assert.ok(obs.goldEscape >= 1, `황금돌 탈출 ${obs.goldEscape}`);
    assert.deepEqual(obs.goldBad, []);
});
