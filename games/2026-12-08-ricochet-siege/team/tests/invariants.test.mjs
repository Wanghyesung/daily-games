// 기능 : 자동 조준 봇으로 한 판 끝까지 돌리며(seed 고정) 매 step 규칙을 지키는지 본다. 기대값 = design.md v1.4 R번호 + data.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA, DT, COLW, LX, LY, newGame, run, botInput, defaultPick, comboMul, xpFor, BASIC, EVOLVED, EVO_FROM, TRAIT_FROM, evoReady, ctr, keyDmg, designHint, inDanger, NOTICE_TRAITS } from './helpers.mjs';
import { overHint } from '../../src/core/hint.js';

const SEEDS_A = [1, 2, 3, 4, 5];          // 진화 > 새 구슬 > 강화
const SEEDS_B = [11, 12, 13];             // 강화 · 수리 · 발 수 먼저 (다른 카드 길)
const SEEDS_C = [31, 32, 33];             // 서릿기둥 길: 서리 · 무쇠를 모으고 바꾸어 담기도 그쪽으로 (R39 · R40)
const EPS = 1e-6;
const MAX_SEC = 800;

const pickB = (cards) =>
{
    const order = ['up', 'reforge', 'repair', 'volley', 'evolve', 'new', 'pouch'];
    let bi = 0;
    let br = 99;
    cards.forEach((c, i) =>
    {
        const r = order.indexOf(c.type);
        if (r >= 0 && r < br)
        {
            br = r;
            bi = i;
        }
    });
    return bi;
};

// 서릿기둥(서리 + 무쇠)을 노리는 고르기
const pickC = (cards) =>
{
    const want = (k) => k === 'frost' || k === 'iron';
    const score = (c) =>
    {
        if (c.type === 'evolve') return c.kind === 'pillar' ? 0 : 6;
        if (c.type === 'reforge') return want(c.to) && !want(c.from) ? 1 : 9;
        if (c.type === 'new') return want(c.kind) ? 2 : 5;
        if (c.type === 'up') return want(c.kind) ? 3 : 7;
        return 8;
    };
    let bi = 0;
    cards.forEach((c, i) => { if (score(c) < score(cards[bi])) bi = i; });
    return bi;
};

const V = {};   // 규칙 → 어긋난 기록 (앞 몇 개만)
const C = {};   // 규칙 → 확인한 수
function bad(rule, msg)
{
    V[rule] ??= [];
    if (V[rule].length < 8)
    {
        V[rule].push(msg);
    }
}
function ok(rule, n = 1)
{
    C[rule] = (C[rule] ?? 0) + n;
}

const summary = [];
const CRASH = { n: 0, survived: 0 };
const TINY = { n: 0, max: 0 };
const PILLAR = { n: 0 };
const CRUSH = { n: 0 };
const REFORGE = { cards: 0, picked: 0, forced: 0 };
const DESC = { exact: 0, pushed: 0, shockSkipped: 0 };
const R14S = { multi: 0, steps: 0 };          // v1.4: 같은 step 에 둘 이상 닿은 경우
const SHOCK = { brick: 0, boss: 0, bossKill: 0, exact: 0, inexact: 0 };
const WARN = { n: 0 };
const TNEW = {};
const HINTS = [];
const SEEN = new Map();      // tag → 본 성질 (R44)
const BOSSCR = new Map();    // tag → 지금 거인이 닿은 횟수 (R38)
const TRAIT_EARLY = new Set(['armored', 'gold']);   // R44: 1단계 껍질 · 황금은 tutorialTime 뒤

function speedMul(kind)
{
    return DATA.balls[kind]?.speedMul ?? 1;
}

function hpBaseAt(el)
{
    return DATA.hpBase * DATA.hpGrowth ** (el / 60);
}

// R20 특별 카드(진화 · 바꾸어 담기) 자리 · R41 심지돌 줄 수 · R38 끝 이유
const SPECIAL_POS = [0, 0, 0];
const KEYROWS = { 1: [0, 0], 2: [0, 0], 3: [0, 0] };   // stage → [심지돌 있는 줄, 모든 줄]
const ENDS = [];

function playOne(seed, pick)
{
    const g = newGame(seed);
    const tag = `seed ${seed}`;
    SEEN.set(tag, new Set());
    BOSSCR.set(tag, { n: 0 });
    let killXp = 0;
    let bossLevelUps = 0;
    let firstLevelUp = null;
    let firstCards = null;
    let stageStart = 0;
    let bossStart = null;
    let lastRowAt = null;
    let rowClock = 0;           // 첫 tutorialTime 초는 돌과 함께 줄 시계도 × tutorialDescendMul 로 본다
    let lastRowStage = null;
    let goldThisStage = 0;
    let maxKills = 0;
    let volley = null;          // { fires: [elapsed], startReady, slotsOrder: [] }
    const ballBorn = new Map(); // id → elapsed (비행 시작)
    const bossT = {};
    let prevLevelupCards = null;
    let lastGone = -99;

    const end = run(g, MAX_SEC, (st) => botInput(st, pick), (p, c, ev) =>
    {
        const types = ev.map((e) => e.type);
        const dtE = c.elapsed - p.elapsed;
        const playing = p.scene === 'play' && c.scene === 'play';

        // ── R15 · R9 · R6 상한 ───────────────────────
        if (c.hearts > DATA.maxHearts) bad('R15', `${tag} hearts ${c.hearts} > max`);
        if (c.hearts <= 0 && c.scene !== 'over') bad('R15', `${tag} hearts 0 인데 scene ${c.scene}`);
        if (c.scene === 'over' && c.alive !== false) bad('R15', `${tag} over 인데 alive`);
        ok('R15');
        if (c.slots.length > DATA.maxSlots) bad('R9', `${tag} slots ${c.slots.length}`);
        ok('R9');
        if (c.balls.length > DATA.maxBallsOnScreen) bad('R6', `${tag} balls ${c.balls.length}`);
        ok('R6');

        // ── R1 벽 안 · 속력 ─────────────────────────
        const pb = new Map(p.balls.map((b) => [b.id, b]));
        for (const b of c.balls)
        {
            if (b.x < b.r - EPS || b.x > DATA.fieldW - b.r + EPS || b.y < b.r - 1)
            {
                bad('R1', `${tag} t=${c.elapsed.toFixed(2)} 구슬 ${b.id} 마당 밖 (${b.x.toFixed(1)}, ${b.y.toFixed(1)})`);
            }
            const sp = Math.hypot(b.vx, b.vy);
            const base = DATA.ballSpeed * speedMul(b.kind);
            const minVy = DATA.ballSpeed * DATA.minVyRatio;
            if (Math.abs(sp - base) > base * 0.01 && Math.abs(Math.abs(b.vy) - minVy) > 1)
            {
                bad('R1', `${tag} 구슬 ${b.kind} 속력 ${sp.toFixed(1)} ≠ ${base}`);
            }
            ok('R1');
            const q = pb.get(b.id);
            if (q === undefined)
            {
                ballBorn.set(b.id, c.elapsed);
                if (b.kills !== 0) bad('R35', `${tag} 새 구슬 kills ${b.kills}`);
                continue;
            }
            // R7: 튕긴(속도가 바뀐) 구슬은 |vy| 하한
            if ((q.vx !== b.vx || q.vy !== b.vy) && Math.abs(b.vy) < minVy - 1e-6)
            {
                bad('R7', `${tag} 튕긴 뒤 |vy| ${Math.abs(b.vy).toFixed(1)} < ${minVy}`);
            }
            if (q.vx !== b.vx || q.vy !== b.vy) ok('R7');
            if (b.kills < q.kills) bad('R35', `${tag} 구슬 kills 줄어듦`);
            if (c.elapsed - ballBorn.get(b.id) > DATA.ballMaxLife + 2 * DT)
            {
                bad('R5', `${tag} 구슬 ${b.id} 수명 ${(c.elapsed - ballBorn.get(b.id)).toFixed(2)} > ballMaxLife`);
            }
            maxKills = Math.max(maxKills, b.kills);
        }
        // R5: 사라진 구슬은 투석대 줄 아래로 갔거나 수명이 다했다
        const cIds = new Set(c.balls.map((b) => b.id));
        if (p.balls.some((q) => !cIds.has(q.id))) lastGone = c.elapsed;
        // R4 (v1.3 T-14 ③): 구슬은 잃지 않는다 — 다 돌아오면 ready = 칸 발 수 합
        if (c.scene === 'play' && c.balls.length === 0 && c.firing === false && c.elapsed - lastGone > DATA.returnDelay + 2 * DT)
        {
            const total = c.slots.reduce((a, sl) => a + sl.count, 0);
            if (c.ready !== total) bad('R4b', `${tag} t=${c.elapsed.toFixed(2)} 다 돌아왔는데 ready ${c.ready} ≠ 발 수 합 ${total}`);
            ok('R4b');
        }
        if (playing)
        {
            for (const q of p.balls)
            {
                if (cIds.has(q.id)) continue;
                const life = c.elapsed - ballBorn.get(q.id);
                const goesDown = q.y + q.vy * dtE * 1.5 > DATA.launcherY || q.y > DATA.launcherY - 20;
                if (!goesDown && life < DATA.ballMaxLife - 2 * DT)
                {
                    bad('R5', `${tag} 구슬 ${q.id} 가 y=${q.y.toFixed(1)} vy=${q.vy.toFixed(0)} 에서 사라짐 (수명 ${life.toFixed(2)})`);
                }
                ok('R5');
            }
        }

        // ── R2 · R4 발사 ────────────────────────────
        const fires = ev.filter((e) => e.type === 'fire');
        if (fires.length > 0)
        {
            if (volley === null || p.firing === false)
            {
                if (volley !== null) finishVolley();
                volley = { fires: [], startReady: p.ready, broken: false, order: [], slots: p.slots.map((s) => s.kind), angle: fires[0].angle };
            }
            for (const f of fires)
            {
                if (f.x !== LX || f.y !== LY) bad('R2', `${tag} 발사 위치 (${f.x}, ${f.y})`);
                ok('R2');
                volley.fires.push(c.elapsed);
                volley.order.push(volley.slots.indexOf(f.kind));
                if (Math.abs(f.angle - volley.angle) > 1e-9) bad('R4', `${tag} 한 줄 안에서 각도가 바뀜`);
            }
            // 새 구슬 방향 · 속력
            for (const b of c.balls)
            {
                if (pb.has(b.id)) continue;
                const ang = Math.atan2(-b.vy, b.vx) * 180 / Math.PI;
                if (Math.abs(ang - fires[0].angle) > 0.5 && b.y > LY - 30)
                {
                    bad('R4', `${tag} 새 구슬 각도 ${ang.toFixed(1)} ≠ 조준 ${fires[0].angle.toFixed(1)}`);
                }
            }
        }
        if (volley !== null && c.scene !== 'play') volley.broken = true;
        if (fires.length === 0 && volley !== null && c.firing === false && p.firing === true)
        {
            finishVolley();
        }
        function finishVolley()
        {
            const v = volley;
            volley = null;
            if (v.broken) return; // 레벨업 · 끝으로 끊긴 줄은 칸이 바뀔 수 있어 세지 않는다
            if (v.fires.length !== v.startReady && c.balls.length < DATA.maxBallsOnScreen - 1)
            {
                bad('R4', `${tag} 한 줄 발 수 ${v.fires.length} ≠ 쏘기 전 ready ${v.startReady}`);
            }
            for (let i = 1; i < v.fires.length; ++i)
            {
                const gap = v.fires[i] - v.fires[i - 1];
                if (gap > 0 && Math.abs(gap - DATA.volleyGap) > DT + 1e-9) bad('R4', `${tag} 발 간격 ${gap.toFixed(3)}`);
                if (v.order[i] < v.order[i - 1]) bad('R4', `${tag} 칸 순서가 아님 ${v.order.join(',')}`);
            }
            ok('R4');
        }

        // ── R12 · R13 새 줄 ─────────────────────────
        rowClock += dtE * (p.elapsed < DATA.tutorialTime ? DATA.tutorialDescendMul : 1);
        const pIds = new Set(p.enemies.map((e) => e.id));
        const born = c.enemies.filter((e) => !pIds.has(e.id));
        const rowBorn = born.filter((e) => e.small !== true && e.y <= 0 && p.boss === null && c.boss === null);
        if (rowBorn.length > 0 && p.scene === 'play')
        {
            if (rowBorn.length < 1 || rowBorn.length > DATA.cols - 1) bad('R12', `${tag} 한 줄 돌 ${rowBorn.length}개`);
            const ys = new Set(rowBorn.map((e) => e.y.toFixed(3)));
            if (ys.size !== 1) bad('R12', `${tag} 한 줄 y 가 다름`);
            if (lastRowAt !== null && lastRowStage === c.stage)
            {
                const gap = rowClock - lastRowAt;
                if (Math.abs(gap - DATA.rowInterval(c.stage)) > 1.5 * DT) bad('R12', `${tag} 줄 간격 ${gap.toFixed(3)} ≠ ${DATA.rowInterval(c.stage)} (stage ${c.stage})`);
            }
            lastRowAt = rowClock;
            lastRowStage = c.stage;
            const base = hpBaseAt(c.elapsed);
            const lo = Math.max(1, Math.round(base * (1 - DATA.hpJitter)) - 1);
            const hi = Math.round(base * (1 + DATA.hpJitter)) + 1;
            // R41 심지돌: 2단계부터 · 한 줄에 최대 1개
            const keys = rowBorn.filter((e) => e.trait === 'keystone').length;
            if (keys > 1) bad('R41', `${tag} 한 줄에 심지돌 ${keys}개`);
            KEYROWS[c.stage][0] += keys > 0 ? 1 : 0;
            KEYROWS[c.stage][1] += 1;
            for (const e of rowBorn)
            {
                if (Math.abs(e.w - COLW) > 1e-6) bad('R12', `${tag} 돌 너비 ${e.w}`);
                if (Math.abs(e.x / COLW - Math.round(e.x / COLW)) > 1e-6) bad('R12', `${tag} 돌 x 가 칸에 안 맞음 ${e.x}`);
                if ((TRAIT_FROM[e.trait] ?? 99) > c.stage) bad('R13', `${tag} stage ${c.stage} 에 ${e.trait}`);
                if (e.trait === 'gold')
                {
                    goldThisStage += 1;
                    if (e.maxHp < lo * DATA.goldHpMul - DATA.goldHpMul || e.maxHp > hi * DATA.goldHpMul) bad('R13', `${tag} 황금돌 체력 ${e.maxHp} (기준 ${base.toFixed(1)})`);
                }
                else if (e.maxHp < lo || e.maxHp > hi)
                {
                    bad('R13', `${tag} t=${c.elapsed.toFixed(1)} 돌 체력 ${e.maxHp} 범위 [${lo}, ${hi}] 밖`);
                }
                ok('R13');
            }
            ok('R12');
        }
        if (goldThisStage > DATA.goldPerStage) bad('R13', `${tag} stage ${c.stage} 황금돌 ${goldThisStage} > goldPerStage`);

        // ── R12 내려오기 · R14 경계선 ────────────────
        const hitIds = new Set(ev.filter((e) => e.type === 'hit').map((e) => e.id));
        const pe = new Map(p.enemies.map((e) => [e.id, e]));
        const ce = new Map(c.enemies.map((e) => [e.id, e]));
        if (playing && dtE > 0 && types.includes('shock')) DESC.shockSkipped += 1;   // R42 ③: 충격파 step 은 위로 밀리므로 뺀다
        if (playing && dtE > 0 && !types.includes('shock'))
        {
            const tut = (t) => (t < DATA.tutorialTime ? DATA.tutorialDescendMul : 1);
            for (const e of c.enemies)
            {
                const q = pe.get(e.id);
                if (q === undefined || hitIds.has(e.id) || e.frost || q.frost || e.trait === 'gold') continue;
                if (tut(p.elapsed) !== tut(c.elapsed)) continue;
                // 주위 돌과 부딪히는 미끄럼돌 · 거인에 밀린 돌은 빼지 않는다: y 만 본다
                const want = DATA.descendSpeed(c.stage) * dtE * tut(c.elapsed);
                const dy = e.y - q.y;
                // 위로 밀림(겹친 줄 · 무쇠에 밀린 위 돌)은 규칙 밖이라 세기만 한다. 더 빨리 내려오면 안 된다.
                if (dy > want + 1e-3)
                {
                    bad('R12', `${tag} t=${c.elapsed.toFixed(2)} 돌 ${e.trait} dy ${dy.toFixed(4)} > ${want.toFixed(4)}`);
                }
                if (Math.abs(dy - want) <= 1e-3) DESC.exact += 1;
                else DESC.pushed += 1;
                ok('R12');
            }
        }
        // R12 (v1.3 T-14 ①): 어느 step 에도 두 돌이 겹치지 않는다
        if (c.scene === 'play')
        {
            const es = c.enemies;
            for (let i = 0; i < es.length; ++i)
            {
                for (let j = i + 1; j < es.length; ++j)
                {
                    const a = es[i];
                    const b = es[j];
                    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
                    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
                    // 그림 여백 brickGap 보다 작은 겹침(미끄럼돌 모서리 · 새 줄 0.7~2.4px)은 눈에 안 보여 기록만 한다
                    if (ox > 0.5 && oy > 0.5 && (ox <= DATA.brickGap || oy <= DATA.brickGap)) { TINY.n += 1; TINY.max = Math.max(TINY.max, Math.min(ox, oy)); }
                    else if (ox > 0.5 && oy > 0.5) bad('R12o', `${tag} t=${c.elapsed.toFixed(2)} ${a.trait}${a.small ? '(작은)' : ''} ${a.id} 와 ${b.trait}${b.small ? '(작은)' : ''} ${b.id} 겹침 ${ox.toFixed(1)}×${oy.toFixed(1)} (y ${a.y.toFixed(1)} · ${b.y.toFixed(1)})`);
                }
            }
            ok('R12o');
        }
        for (const e of c.enemies)
        {
            if (e.y + e.h >= DATA.lineY + 1e-6) bad('R14', `${tag} 경계선에 닿은 돌이 남아 있음 (아랫변 ${(e.y + e.h).toFixed(1)})`);
        }
        // R14 (v1.4): 돌 때문에 잃는 하트는 step 당 1개뿐, 닿은 돌은 모두 사라진다
        const brickHeart = ev.filter((e) => e.type === 'heart' && e.boss !== true);
        if (brickHeart.length > 1) bad('R14', `${tag} t=${c.elapsed.toFixed(2)} 한 step 에 돌 하트 사건 ${brickHeart.length}개`);
        let touchedNow = [];
        if (p.scene === 'play' && dtE > 0)
        {
            const ceIds = new Set(c.enemies.map((x) => x.id));
            const killed = new Set(ev.filter((x) => (x.type === 'kill' || x.type === 'crush' || x.type === 'goldEscape') && x.id !== undefined).map((x) => x.id));
            const tut = p.elapsed < DATA.tutorialTime ? DATA.tutorialDescendMul : 1;
            touchedNow = p.enemies.filter((e) => !ceIds.has(e.id) && !killed.has(e.id) && e.y + e.h + DATA.descendSpeed(c.stage) * dtE * tut + 1e-3 >= DATA.lineY);
            if (touchedNow.length >= 1 && c.boss === null)
            {
                R14S.steps += 1;
                if (touchedNow.length >= 2) R14S.multi += 1;
                if (brickHeart.length !== 1) bad('R14', `${tag} t=${c.elapsed.toFixed(2)} 경계선 돌 ${touchedNow.length} 인데 돌 하트 사건 ${brickHeart.length}`);
                else if (brickHeart[0].touched !== undefined && brickHeart[0].touched !== touchedNow.length) bad('R14', `${tag} heart.touched ${brickHeart[0].touched} ≠ 닿은 돌 ${touchedNow.length}`);
                const bossLoss = ev.filter((x) => x.type === 'bossCrash').length;
                if (bossLoss === 0 && !types.includes('pick') && p.hearts - c.hearts !== 1) bad('R14', `${tag} t=${c.elapsed.toFixed(2)} 돌 ${touchedNow.length}개 닿음 · 하트 ${p.hearts}→${c.hearts} (1개만 잃어야 함)`);
                ok('R14');
            }
            if (touchedNow.length === 0 && brickHeart.length > 0 && c.boss === null) bad('R14', `${tag} t=${c.elapsed.toFixed(2)} 닿은 돌 없이 돌 하트 사건`);
        }

        // ── R42 성벽 충격파 ─────────────────────────
        const shocks = ev.filter((x) => x.type === 'shock');
        {
            const causes = new Set();
            if (brickHeart.length > 0) causes.add('brick');
            if (types.includes('bossCrash')) causes.add('boss');
            if (types.includes('bossKill')) causes.add('bossKill');
            if (shocks.length > 1) bad('R42', `${tag} t=${c.elapsed.toFixed(2)} 한 step 에 충격파 ${shocks.length}번`);
            if (c.scene === 'over')
            {
                if (shocks.length > 0) bad('R42', `${tag} 판이 끝난 step 에 충격파`);
            }
            else if (causes.size > 0)
            {
                if (shocks.length !== 1) bad('R42', `${tag} t=${c.elapsed.toFixed(2)} 트리거 ${[...causes].join(',')} 인데 충격파 ${shocks.length}`);
                else
                {
                    const sh = shocks[0];
                    if (!causes.has(sh.cause)) bad('R42', `${tag} 충격파 cause ${sh.cause} ∉ ${[...causes].join(',')}`);
                    SHOCK[sh.cause] = (SHOCK[sh.cause] ?? 0) + 1;
                    // ① 트리거 step 끝에 위험 띠 안 일반 돌 0
                    const left = c.enemies.filter(inDanger);
                    if (left.length > 0) bad('R42', `${tag} t=${c.elapsed.toFixed(2)} 충격파 뒤 위험 띠 돌 ${left.length}개`);
                    // R25: 거인 처치 충격파는 레벨업이 열리기 전 같은 step 에
                    if (causes.has('bossKill') && !c.won)
                    {
                        const si = ev.indexOf(sh);
                        const li = ev.findIndex((x) => x.type === 'levelup');
                        if (c.scene !== 'levelup' || li < 0 || si > li) bad('R42', `${tag} 거인 처치 충격파 ${si} · levelup ${li} · scene ${c.scene}`);
                    }
                    // ② 위험 띠 안에 있던 돌은 y 가 정확히 shockPush 줄었다 (다른 이동 없는 돌만: 맞지 않음 · 서리 없음 · 미끄럼 아님 · 황금 아님)
                    const tut = p.elapsed < DATA.tutorialTime ? DATA.tutorialDescendMul : 1;
                    const cm = new Map(c.enemies.map((x) => [x.id, x]));
                    for (const q of p.enemies)
                    {
                        const e = cm.get(q.id);
                        if (e === undefined || hitIds.has(q.id) || q.frost || e.frost || q.trait === 'slider' || q.trait === 'gold' || p.scene !== 'play') continue;
                        const pre = q.y + DATA.descendSpeed(c.stage) * dtE * tut;
                        if (pre + q.h <= DATA.lineY - DATA.dangerZone + 0.5 || pre + q.h >= DATA.lineY) continue;
                        // 아래 돌에 막혀 덜 내려온 돌은 '정확히' 를 셀 수 없다 → 적어도 shockPush 만큼은 올라가야 한다
                        if (e.y > pre - DATA.shockPush + 1e-3) bad('R42', `${tag} t=${c.elapsed.toFixed(2)} 위험 띠 돌 ${q.id} y ${q.y.toFixed(2)}→${e.y.toFixed(2)}, shockPush ${DATA.shockPush} 만큼 안 밀림`);
                        if (Math.abs(e.y - (pre - DATA.shockPush)) <= 1e-3) SHOCK.exact += 1;
                        else SHOCK.inexact += 1;
                    }
                    ok('R42');
                }
            }
            else if (shocks.length > 0) bad('R42', `${tag} t=${c.elapsed.toFixed(2)} 트리거 없이 충격파 (${shocks[0].cause})`);
        }

        // ── R43 위험 띠 경고 ─────────────────────────
        if (c.dangerCount !== c.enemies.filter(inDanger).length) bad('R43', `${tag} t=${c.elapsed.toFixed(2)} dangerCount ${c.dangerCount} ≠ 위험 띠 돌 ${c.enemies.filter(inDanger).length}`);
        {
            const w = ev.filter((x) => x.type === 'dangerWarn');
            const up = (p.dangerCount ?? 0) < DATA.dangerWarnCount && c.dangerCount >= DATA.dangerWarnCount;
            if (w.length > 1) bad('R43', `${tag} 한 step 에 dangerWarn ${w.length}`);
            if (up && w.length !== 1 && p.scene === 'play') bad('R43', `${tag} t=${c.elapsed.toFixed(2)} 문턱을 넘었는데 dangerWarn 없음 (${p.dangerCount}→${c.dangerCount})`);
            if (w.length === 1)
            {
                WARN.n += 1;
                if (!up) bad('R43', `${tag} t=${c.elapsed.toFixed(2)} 문턱을 안 넘었는데 dangerWarn (${p.dangerCount}→${c.dangerCount})`);
                if (w[0].count !== c.dangerCount) bad('R43', `${tag} dangerWarn.count ${w[0].count} ≠ ${c.dangerCount}`);
            }
            ok('R43');
        }

        // ── R44 새 돌 알림 ──────────────────────────
        {
            const seen = SEEN.get(tag);
            for (const x of ev.filter((y) => y.type === 'traitNew'))
            {
                TNEW[x.trait] = (TNEW[x.trait] ?? 0) + 1;
                if (!NOTICE_TRAITS.includes(x.trait)) bad('R44', `${tag} traitNew 성질 ${x.trait}`);
                if (seen.has(x.trait)) bad('R44', `${tag} t=${c.elapsed.toFixed(2)} traitNew ${x.trait} 두 번째`);
                if (TRAIT_EARLY.has(x.trait) && c.stage === 1 && c.elapsed < DATA.tutorialTime) bad('R44', `${tag} t=${c.elapsed.toFixed(2)} 첫 ${DATA.tutorialTime}초 안에 traitNew ${x.trait}`);
                const src = c.enemies.find((e) => e.id === x.id) ?? p.enemies.find((e) => e.id === x.id);
                if (src === undefined || src.trait !== x.trait) bad('R44', `${tag} traitNew id ${x.id} 돌이 ${src?.trait}`);
                seen.add(x.trait);
            }
            if (c.scene === 'play' || c.scene === 'levelup')
            {
                const elig = (e) => NOTICE_TRAITS.includes(e.trait) && e.y + e.h > DATA.hudTop + 1e-6 && !(TRAIT_EARLY.has(e.trait) && c.elapsed < DATA.tutorialTime);
                for (const e of c.enemies) if (elig(e) && !seen.has(e.trait)) bad('R44', `${tag} t=${c.elapsed.toFixed(2)} ${e.trait} 돌이 보이는데 traitNew 없음`);
                const st = new Set(c.seenTraits ?? []);
                if (st.size !== seen.size || [...seen].some((k) => !st.has(k))) bad('R44', `${tag} seenTraits ${[...st].join(',')} ≠ ${[...seen].join(',')}`);
                ok('R44');
            }
        }

        // ── R38 (v1.4) bossCrashes · overTrait · overDuringBoss · overHint ──
        {
            const bk = BOSSCR.get(tag);
            if (p.boss === null && c.boss !== null) bk.n = 0;
            bk.n += ev.filter((x) => x.type === 'bossCrash').length;
            if (c.bossCrashes !== bk.n) bad('R38h', `${tag} t=${c.elapsed.toFixed(2)} bossCrashes ${c.bossCrashes} ≠ 센 값 ${bk.n}`);
            if (c.scene === 'over' && p.scene !== 'over')
            {
                if (c.overCause === 'brick')
                {
                    const minX = touchedNow.slice().sort((a, b) => a.x - b.x)[0];
                    if (minX === undefined) bad('R38h', `${tag} brick 끝인데 닿은 돌을 못 찾음`);
                    else if (c.overTrait !== minX.trait) bad('R38h', `${tag} overTrait ${c.overTrait} ≠ x 가장 작은 닿은 돌 ${minX.trait}`);
                    if (c.overDuringBoss !== (p.boss !== null)) bad('R38h', `${tag} overDuringBoss ${c.overDuringBoss} · 거인 ${p.boss !== null}`);
                }
                if (c.overCause === 'boss' && c.overTrait !== null) bad('R38h', `${tag} 거인 끝인데 overTrait ${c.overTrait}`);
                const want = designHint(c);
                if (overHint(c) !== want) bad('R38h', `${tag} overHint ${overHint(c)} ≠ 표 ${want}`);
                HINTS.push(`${c.overCause}:${overHint(c)}`);
                ok('R38h');
            }
        }

        // ── R16 · R17 · R27 · R35 부숨 ───────────────
        let wantScore = 0;
        for (const e of ev)
        {
            if (e.type === 'kill')
            {
                const q = pe.get(e.id);
                if (q !== undefined)
                {
                    const bottom = q.y + q.h;
                    const edge = DATA.lineY - DATA.dangerZone;
                    if (Math.abs(bottom - edge) > 3 && (bottom > edge) !== e.danger) bad('R17', `${tag} 아랫변 ${bottom.toFixed(1)} 인데 danger=${e.danger}`);
                    ok('R17');
                }
                const dm = e.danger ? DATA.dangerMul : 1;
                const gm = e.trait === 'gold' ? DATA.goldXpMul : 1;
                const want = xpFor(e.maxHp) * dm * gm;
                if (e.xp !== want) bad('R16', `${tag} ${e.trait} maxHp ${e.maxHp} danger ${e.danger} xp ${e.xp} ≠ ${want}`);
                ok('R16');
                killXp += e.xp;
                const k = e.kills ?? 0;
                const cm = k >= 1 ? comboMul(k) : 1;
                if (Math.abs((e.combo ?? 1) - cm) > 1e-9) bad('R35', `${tag} kills ${k} combo ${e.combo} ≠ ${cm}`);
                const pts = Math.round(e.maxHp * dm * cm);
                if (e.pts !== pts) bad('R27', `${tag} 돌 점수 ${e.pts} ≠ round(${e.maxHp}×${dm}×${cm}) = ${pts}`);
                ok('R27');
                wantScore += pts;
                const comboEv = ev.some((x) => x.type === 'combo' && x.kills === k);
                if (k >= DATA.comboShowFrom && !comboEv) bad('R35', `${tag} kills ${k} 인데 combo 팝업 사건 없음`);
                if (k > 0 && k < DATA.comboShowFrom && ev.some((x) => x.type === 'combo' && x.kills === k)) bad('R35', `${tag} kills ${k} < comboShowFrom 인데 팝업`);
                ok('R35');
                maxKills = Math.max(maxKills, k);
            }
            if (e.type === 'boss')
            {
                const el = c.elapsed - stageStart;
                if (Math.abs(el - DATA.stageTime) > 1.5 * DT) bad('R23', `${tag} 거인이 단계 시작 ${el.toFixed(2)}초 뒤 (stageTime ${DATA.stageTime})`);
                ok('R23');
                bossStart = c.elapsed;
                const b = c.boss;
                if (b === null) bad('R24', `${tag} boss 사건인데 state.boss null`);
                else
                {
                    if (Math.abs(b.w - DATA.bossCols * COLW) > 1e-6) bad('R24', `${tag} 거인 너비 ${b.w}`);
                    if (b.maxHp !== DATA.bossHp[c.stage]) bad('R24', `${tag} 거인 체력 ${b.maxHp} ≠ bossHp[${c.stage}]`);
                    if (b.stage !== c.stage) bad('R24', `${tag} 거인 stage ${b.stage} ≠ ${c.stage}`);
                }
                ok('R24');
            }
            if (e.type === 'bossKill')
            {
                const t = c.elapsed - bossStart;
                if (Math.abs(e.time - t) > 1.5 * DT) bad('R36', `${tag} 거인전 시간 ${e.time} ≠ ${t}`);
                const fast = Math.round(Math.max(0, DATA.bossParTime[e.stage] - e.time) * DATA.bossTimeBonus);
                if (e.fast !== fast) bad('R36', `${tag} 빠른 처치 ${e.fast} ≠ ${fast}`);
                if (Math.abs((c.bossTimes[e.stage] ?? -1) - e.time) > 1e-9) bad('R36', `${tag} bossTimes[${e.stage}] ${c.bossTimes[e.stage]} ≠ ${e.time}`);
                bossT[e.stage] = e.time;
                ok('R36');
                wantScore += DATA.bossScore[e.stage] + fast;
                // R25
                const wantHearts = Math.min(DATA.maxHearts, p.hearts + 1);
                if (c.hearts !== wantHearts && !types.includes('heart')) bad('R25', `${tag} 거인 처치 하트 ${p.hearts}→${c.hearts}`);
                if (e.stage < 3)
                {
                    if (c.scene !== 'levelup') bad('R25', `${tag} 거인 처치 뒤 scene ${c.scene}`);
                    if (c.stage !== e.stage + 1) bad('R25', `${tag} 거인 처치 뒤 stage ${c.stage}`);
                    bossLevelUps += 1;
                }
                ok('R25');
                stageStart = c.elapsed;
                goldThisStage = 0;
                lastRowAt = null;
            }
            if (e.type === 'win')
            {
                if (c.scene !== 'over' || c.alive !== false || c.won !== true) bad('R26', `${tag} 승리 뒤 scene ${c.scene} alive ${c.alive} won ${c.won}`);
                const bonus = c.hearts * DATA.heartBonus + Math.max(0, DATA.parTime - c.elapsed) * DATA.timeBonus;
                wantScore += bonus;
                ok('R26');
            }
            if (e.type === 'pick' && e.card.type === 'pouch')
            {
                wantScore += DATA.pouchScore;
            }
        }
        if (c.score < p.score) bad('R27', `${tag} 점수가 줄었다 ${p.score}→${c.score}`);
        if (Math.abs((c.score - p.score) - wantScore) > 1) bad('R27', `${tag} t=${c.elapsed.toFixed(2)} 점수 +${c.score - p.score} ≠ 규칙 합 +${wantScore} (${types.join(',')})`);
        ok('R27');
        if (c.bestCombo !== Math.max(maxKills, c.bestCombo) || c.bestCombo < maxKills) bad('R35', `${tag} bestCombo ${c.bestCombo} < 본 kills ${maxKills}`);

        // ── R23 거인 동안 일반 줄 없음 ───────────────
        if (c.boss !== null && p.boss !== null)
        {
            for (const e of born)
            {
                if (e.small === true) continue;
                const okSummon = (c.boss.stage === 1 && e.trait === 'armored') || (c.boss.stage === 3 && e.trait === 'splitter');
                if (!okSummon) bad('R23', `${tag} 거인 ${c.boss.stage} 동안 ${e.trait} 돌이 생김`);
            }
            ok('R23');
            // R24 내려오기 (1 · 3 거인, 서리 아닐 때)
            if (playing && dtE > 0 && !c.boss.frost && !p.boss.frost && c.boss.stage !== 2 && !types.includes('bossCrash'))
            {
                const dy = c.boss.y - p.boss.y;
                if (Math.abs(dy - DATA.bossDescend * dtE) > 1e-3) bad('R24', `${tag} 거인 ${c.boss.stage} dy ${dy.toFixed(4)} ≠ ${(DATA.bossDescend * dtE).toFixed(4)}`);
                ok('R24');
            }
        }

        // ── R24 (v1.3) 거인이 경계선에 닿음 · 위험 띠 ──
        if (c.boss !== null && p.boss !== null && c.boss.stage === p.boss.stage)
        {
            const inZone = c.boss.y + c.boss.h > DATA.lineY - DATA.dangerZone;
            if (c.boss.danger !== inZone) bad('R24', `${tag} boss.danger ${c.boss.danger} ≠ 위험 띠 ${inZone}`);
            const wasIn = p.boss.y + p.boss.h > DATA.lineY - DATA.dangerZone;
            if (playing && inZone && !wasIn && !types.includes('bossWarn')) bad('R24', `${tag} 거인이 위험 띠에 들어왔는데 bossWarn 없음`);
        }
        for (const e of ev.filter((x) => x.type === 'bossCrash'))
        {
            CRASH.n += 1;
            const B0 = p.boss;
            if (B0 === null) { bad('R24c', `${tag} bossCrash 인데 앞 step 거인 없음`); continue; }
            if (B0.y + B0.h + DATA.bossDescend * dtE + 1 < DATA.lineY) bad('R24c', `${tag} 거인 아랫변 ${(B0.y + B0.h).toFixed(1)} 인데 닿음`);
            const brickH = ev.filter((x) => x.type === 'heart' && x.boss !== true).length;
            const wantH = Math.max(0, p.hearts - DATA.bossHitHearts - brickH);
            if (c.hearts !== wantH) bad('R24c', `${tag} 거인 닿음 하트 ${p.hearts}→${c.hearts} (bossHitHearts ${DATA.bossHitHearts}, 돌 ${brickH})`);
            if (c.hearts > 0)
            {
                if (c.scene === 'over') bad('R24c', `${tag} 하트 ${c.hearts} 남았는데 over (즉사)`);
                if (c.boss === null) bad('R24c', `${tag} 닿은 뒤 거인이 사라짐`);
                else
                {
                    const dy = c.boss.y - B0.y;
                    if (dy > -DATA.bossKnockUp + DATA.bossDescend * dtE + 0.5 || dy < -DATA.bossKnockUp - 2) bad('R24c', `${tag} 닿은 뒤 거인 dy ${dy.toFixed(2)} (bossKnockUp ${DATA.bossKnockUp})`);
                    const hitSum = ev.filter((x) => x.type === 'bossHit').reduce((a, x) => a + x.dmg, 0);
                    if (c.boss.hp > B0.hp || c.boss.hp < B0.hp - hitSum - 1) bad('R24c', `${tag} 닿은 뒤 거인 체력 ${B0.hp}→${c.boss.hp} (맞은 피해 ${hitSum})`);
                    if (c.boss.maxHp !== B0.maxHp) bad('R24c', `${tag} 거인 maxHp 바뀜`);
                    CRASH.survived += 1;
                }
            }
            ok('R24c');
        }

        // ── R38 끝난 이유 ───────────────────────────
        if (c.scene !== 'over' && c.overCause !== null) bad('R38', `${tag} 진행 중인데 overCause ${c.overCause}`);
        if (c.scene === 'over' && p.scene !== 'over')
        {
            let want = null;
            if (c.won === true) want = 'win';
            else
            {
                const last = ev.filter((x) => x.type === 'heart').at(-1);
                if (last !== undefined) want = last.boss === true ? 'boss' : 'brick';
            }
            if (c.overCause !== want) bad('R38', `${tag} overCause ${c.overCause} ≠ ${want}`);
            ENDS.push(c.overCause);
            ok('R38');
        }
        if (c.scene !== 'over') ok('R38', 0);

        // ── R41 심지돌 금 ───────────────────────────
        const keyEv = ev.filter((x) => x.type === 'keystone');
        keyEv.forEach((k) =>
        {
            const q = pe.get(k.id);
            if (q === undefined || q.trait !== 'keystone') { bad('R41', `${tag} keystone 사건인데 심지돌이 아님 (${q?.trait})`); return; }
            const ki = ev.indexOf(k);
            const killEv = ev.find((x) => x.type === 'kill' && x.id === k.id);
            if (killEv === undefined) bad('R41', `${tag} 심지돌이 안 부서졌는데 금`);
            if (q.y + q.h <= DATA.hudTop - 1e-6) return;
            const rowKills = [];
            for (const e of p.enemies)
            {
                if (e.id === k.id) continue;
                const d = Math.abs(ctr(e).y - k.y);
                if (Math.abs(d - DATA.rowH / 2) < 1.5) continue; // 경계는 그 step 의 내려옴에 따라 갈린다
                const killedBefore = ev.findIndex((x) => x.type === 'kill' && x.id === e.id);
                if (killedBefore >= 0 && killedBefore < ki) continue;
                // 같은 step 에 금 전에 맞은 돌은 무쇠 · 운석에 밀려 줄 높이가 바뀌었을 수 있다 — 세지 않는다
                if (ev.some((x, i) => i < ki && x.type === 'hit' && x.id === e.id && Number.isInteger(x.dmg))) continue;
                const hits = ev.filter((x, i) => x.type === 'hit' && x.id === e.id && i > ki);
                const gotKey = hits.some((x) => x.dmg === keyDmg(e));
                if (d < DATA.rowH / 2)
                {
                    if (!gotKey) bad('R41', `${tag} t=${c.elapsed.toFixed(2)} 같은 줄 ${e.trait} 돌이 금 피해 ${keyDmg(e)} (max(keystoneDmg, ceil(maxHp ${e.maxHp} × keystoneRatio))) 를 안 받음 (${hits.map((x) => x.dmg).join(',')})`);
                    ok('R41');
                    // 금 피해 바로 뒤의 부숨만 금으로 부서진 것 (그 뒤 운석 좌우 등으로 부서진 것은 빼고 본다)
                    const hi = ev.findIndex((x, i) => i > ki && x.type === 'hit' && x.id === e.id && x.dmg === keyDmg(e));
                    const kk = hi >= 0 && ev[hi + 1]?.type === 'kill' && ev[hi + 1].id === e.id ? ev[hi + 1] : undefined;
                    if (kk !== undefined) rowKills.push({ d: Math.hypot(ctr(e).x - k.x, ctr(e).y - k.y), kills: kk.kills ?? 0, at: ev.indexOf(kk) });
                }
                else if (gotKey && keyEv.length === 1)
                {
                    bad('R41', `${tag} 다른 줄 ${e.trait} 돌(거리 ${d.toFixed(1)})이 금 피해를 받음`);
                }
            }
            if (keyEv.length === 1 && p.boss !== null && ev.some((x) => x.type === 'bossHit' && (x.dmg === DATA.keystoneDmg || x.dmg === keyDmg(p.boss)))) bad('R41', `${tag} 거인이 금 피해를 받음`);
            // R35: 구슬이 부순 심지돌이면 금으로 부서진 돌도 그 구슬 연쇄에 든다(거리 순으로 하나씩)
            if (killEv !== undefined && (killEv.kills ?? 0) >= 1 && keyEv.length === 1)
            {
                const prevK = killEv.kills;
                rowKills.sort((a, b) => a.at - b.at);
                const sorted = rowKills.slice().sort((a, b) => a.d - b.d);
                for (const r of rowKills)
                {
                    if (r.kills < 1) bad('R35', `${tag} 심지돌 금으로 부서진 돌이 연쇄에 안 듦`);
                }
                const ks = rowKills.map((r) => r.kills);
                for (let i = 1; i < ks.length; ++i) if (ks[i] <= ks[i - 1]) bad('R35', `${tag} 금 연쇄 kills 가 늘지 않음 ${ks.join(',')}`);
                if (ks.length > 0 && ks[0] <= prevK) bad('R35', `${tag} 금 연쇄 첫 kills ${ks[0]} ≤ 심지돌 ${prevK}`);
                if (JSON.stringify(sorted.map((r) => r.kills)) !== JSON.stringify(ks) && sorted.every((r, i) => i === 0 || r.d > sorted[i - 1].d + 1e-6)) bad('R35', `${tag} t=${c.elapsed.toFixed(2)} 금 연쇄가 거리 순이 아님 ${JSON.stringify(rowKills.map((r) => [r.kills, +r.d.toFixed(1)]))}`);
                ok('R35');
            }
        });

        // ── R40 서릿기둥 ────────────────────────────
        const pilEv = ev.filter((x) => x.type === 'pillar');
        // R11 · R12: 이 step 에 무쇠 · 운석 직접 맞음(피해 값이 data.js 의 무쇠 dmg[] · 운석 dmg 와 같고, 껍질이면 armorReduce 뺀 값)으로
        // 위로 올라간 돌 = 밀림 뿌리. 서릿기둥 dmg · columnDmg 만 맞은 돌은 뿌리가 아니다.
        const knockDmg = new Set();
        for (const d of [...DATA.balls.iron.dmg, DATA.balls.meteor.dmg]) { knockDmg.add(d); knockDmg.add(-Math.max(1, d - DATA.armorReduce)); }
        const isKnockHit = (x, trait) => x.type === 'hit' && x.direct === true && (trait === 'armored' ? knockDmg.has(-x.dmg) : knockDmg.has(x.dmg));
        const overlapX = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6;
        // 돌 e 아래(가로로 겹치고 닿은 채로 이어진) 돌 중 무쇠 · 운석에 밀려 올라간 돌이 있으면 그 올라간 거리, 없으면 0
        const knockLiftBelow = (e, depth = 0) =>
        {
            if (depth > 12) return 0;
            let best = 0;
            for (const b of p.enemies)
            {
                if (b.id === e.id || !overlapX(e, b) || b.y <= e.y) continue;
                if (Math.abs(b.y - (e.y + e.h)) > 1) continue;       // 바로 밑에 닿아 있는 돌만
                const bn = ce.get(b.id);
                if (bn === undefined) continue;
                const rise = b.y - bn.y;
                if (rise <= 1e-6) continue;
                const root = ev.some((x) => x.id === b.id && isKnockHit(x, b.trait));
                const viaBelow = root ? 0 : knockLiftBelow(b, depth + 1);
                if (root || viaBelow > 0) best = Math.max(best, root ? rise : Math.min(rise, viaBelow));
            }
            return best;
        };
        pilEv.forEach((pv) =>
        {
            PILLAR.n += 1;
            const pi = ev.indexOf(pv);
            const direct = ev.slice(0, pi).filter((x) => x.type === 'hit' && x.direct === true).at(-1);
            const struckId = direct !== undefined && Math.floor(direct.x / COLW) === pv.col ? direct.id : null;
            if (direct !== undefined && struckId === direct.id)
            {
                const raw = DATA.balls.pillar.dmg;
                if (direct.dmg !== raw && !(direct.trait === 'armored' && direct.dmg === Math.max(1, raw - DATA.armorReduce))) bad('R40', `${tag} 서릿기둥 직접 피해 ${direct.dmg} ≠ dmg ${raw}`);
            }
            const nextP = ev.findIndex((x, i) => i > pi && x.type === 'pillar');
            const end = nextP < 0 ? ev.length : nextP;
            for (const e of p.enemies)
            {
                if (e.id === struckId || e.y + e.h <= 0) continue;
                // "같은 칸(세로 줄)" = 맞은 돌의 세로 띠(가운데 pv.x, 너비 칸 하나). 미끄럼돌은 칸 사이에 있을 수 있어 띠 경계 ±1px 은 빼고 본다
                const dx = Math.abs(ctr(e).x - pv.x);
                if (dx >= COLW / 2 - 1) continue;
                const killedBefore = ev.findIndex((x) => x.type === 'kill' && x.id === e.id);
                if (killedBefore >= 0 && killedBefore < pi) continue;
                const hits = ev.filter((x, i) => x.type === 'hit' && x.id === e.id && i > pi && i < end);
                const want = DATA.balls.pillar.columnDmg;
                const okDmg = hits.some((x) => x.dmg === want || (e.trait === 'armored' && x.dmg === Math.max(1, want - DATA.armorReduce)));
                if (!okDmg) bad('R40', `${tag} t=${c.elapsed.toFixed(2)} 같은 칸(${pv.col}) ${e.trait} 돌 ${e.id} (x ${e.x.toFixed(1)}, y ${e.y.toFixed(1)}) 이 columnDmg ${want} 를 안 받음 (${hits.map((x) => x.dmg).join(',')})`);
                const n = ce.get(e.id);
                if (n !== undefined && pilEv.length === 1)
                {
                    if (n.frost !== true) bad('R40', `${tag} t=${c.elapsed.toFixed(2)} 기둥 맞은 ${e.trait} 돌 ${e.id} 에 서리가 없음 (hp ${n.hp})`);
                    const allHits = ev.filter((x) => x.type === 'hit' && x.id === e.id).length;
                    const splitNow = ev.some((x) => x.type === 'kill' && x.trait === 'splitter' && x.small !== true); // 쪼개진 작은 돌이 칸에 끼면 위 돌이 밀린다(R12)
                    // T-40: 같은 step 에 아래 돌이 무쇠 · 운석 맞음으로 밀려 올라갔으면 R12 대로 위 돌도 같이 밀린다 — 그 만큼까지만 봐준다
                    const lift = knockLiftBelow(e);
                    if (allHits === 1 && !splitNow && n.y < e.y - lift - 1e-6) bad('R40', `${tag} t=${c.elapsed.toFixed(2)} 기둥 맞은 ${e.trait} 돌 ${e.id} 이 위로 밀림 (${(n.y - e.y).toFixed(2)}) 사건 ${ev.map((x) => x.type + (x.id ? '#' + x.id : '')).join(' ')}`);
                }
                ok('R40');
            }
        });

        // ── T-12 깔아 뭉갬: 점수 · 경험치 · 하트 없음 ──
        for (const e of ev.filter((x) => x.type === 'crush'))
        {
            CRUSH.n += 1;
            if (ev.some((x) => x.type === 'kill' && x.id === e.id)) bad('crush', `${tag} 깔린 돌에 kill 사건(점수 · 경험치)`);
            if (c.boss === null && p.boss === null) bad('crush', `${tag} 거인 없이 crush`);
            ok('crush');
        }
        if (ev.some((x) => x.type === 'crush') && !ev.some((x) => x.type === 'heart') && c.hearts !== p.hearts) bad('crush', `${tag} 깔아 뭉갬으로 하트가 바뀜`);

        // ── R39 바꾸어 담기 고름 ─────────────────────
        for (const e of ev)
        {
            if (e.type !== 'pick' || e.card.type !== 'reforge') continue;
            const k = e.card;
            REFORGE.picked += 1;
            const b0 = p.slots[k.slot];
            const a0 = c.slots[k.slot];
            if (b0 === undefined || a0 === undefined || b0.kind !== k.from || a0.kind !== k.to) bad('R39', `${tag} 바꾸어 담기 칸 ${k.slot}: ${b0?.kind}→${a0?.kind} ≠ ${k.from}→${k.to}`);
            else
            {
                if (a0.lv !== b0.lv || a0.lv !== k.lv) bad('R39', `${tag} 바꾸어 담기 Lv ${b0.lv}→${a0.lv} (카드 Lv${k.lv})`);
                if (a0.count !== b0.count) bad('R39', `${tag} 바꾸어 담기 발 수 ${b0.count}→${a0.count}`);
            }
            if (c.slots.length !== p.slots.length) bad('R39', `${tag} 바꾸어 담기로 칸 수가 바뀜`);
            p.slots.forEach((sl, i) => { if (i !== k.slot && c.slots[i]?.kind !== sl.kind) bad('R39', `${tag} 다른 칸 ${i} 이 바뀜`); });
            ok('R39');
        }

        // ── R18 · R20 레벨업 ────────────────────────
        if (c.scene === 'play' && c.xp >= c.xpNext) bad('R18', `${tag} play 인데 xp ${c.xp} ≥ xpNext ${c.xpNext}`);
        if (c.scene === 'play')
        {
            let need = 0;
            for (let l = 1; l < c.level; ++l) need += DATA.xpNext(l);
            // 거인이 연 레벨업은 경험치 없이 오른다
            let bossNeed = 0;
            for (let l = c.level - bossLevelUps; l < c.level; ++l) bossNeed += DATA.xpNext(l);
            const lhs = killXp;
            const rhs = c.xp + need;
            if (Math.abs(lhs - rhs) > 1e-6 && Math.abs(lhs - (c.xp + need - bossNeed)) > 1e-6 && bossLevelUps === 0)
            {
                bad('R18', `${tag} 누적 경험치 ${lhs} ≠ xp ${c.xp} + 지난 레벨 합 ${need}`);
            }
            ok('R18');
        }
        if (types.includes('levelup'))
        {
            if (firstLevelUp === null)
            {
                firstLevelUp = c.elapsed;
                firstCards = c.cards;
            }
        }
        if (p.scene === 'levelup' && c.scene === 'levelup')
        {
            if (c.elapsed !== p.elapsed) bad('R20', `${tag} levelup 중 elapsed 늘어남`);
            if (JSON.stringify(c.balls) !== JSON.stringify(p.balls)) bad('R20', `${tag} levelup 중 구슬이 움직임`);
            if (JSON.stringify(c.enemies.map((e) => [e.id, e.x, e.y, e.hp])) !== JSON.stringify(p.enemies.map((e) => [e.id, e.x, e.y, e.hp]))) bad('R20', `${tag} levelup 중 돌이 바뀜`);
            if (JSON.stringify(c.boss) !== JSON.stringify(p.boss)) bad('R20', `${tag} levelup 중 거인이 바뀜`);
            ok('R20');
        }
        if (c.scene === 'levelup' && JSON.stringify(c.cards) !== prevLevelupCards)
        {
            prevLevelupCards = JSON.stringify(c.cards);
            checkCards(c, tag);
        }
        if (c.scene !== 'levelup') prevLevelupCards = null;
    }, (st) => st.scene === 'over');

    summary.push({ seed, won: end.won, cause: end.overCause, score: end.score, stage: end.stage, level: end.level, elapsed: Math.round(end.elapsed), firstLevelUp, bestCombo: end.bestCombo, bossT });
    return { end, firstLevelUp, firstCards };
}

function checkCards(c, tag)
{
    const cards = c.cards;
    if (cards.length !== 3) bad('R20', `${tag} 카드 ${cards.length}장`);
    // R20 (v1.3 T-14 ②): 주머니만 겹쳐도 된다. 같은 카드 = 같은 종류 + 같은 대상 (바꾸어 담기는 from → to)
    const keys = cards.filter((x) => x.type !== 'pouch').map((x) => (x.type === 'reforge' ? `reforge:${x.from}>${x.to}` : `${x.type}:${x.kind ?? ''}`));
    if (new Set(keys).size !== keys.length) bad('R20', `${tag} 같은 카드 겹침 ${keys.join(' ')}`);
    const owned = new Set(c.slots.map((s) => s.kind));
    const hasStone = c.slots.some((s) => s.kind === 'stone');
    const hasEmpty = c.slots.length < DATA.maxSlots;
    for (const x of cards)
    {
        if (x.type === 'new')
        {
            if (owned.has(x.kind)) bad('R20', `${tag} 가진 ${x.kind} 가 새 구슬 카드`);
            if (!hasEmpty && !hasStone) bad('R20', `${tag} 빈칸 · 돌 칸 없는데 새 구슬 카드`);
            if (!['ember', 'frost', 'spark', 'thorn', 'iron', 'stone'].includes(x.kind)) bad('R20', `${tag} 새 구슬 종류 ${x.kind}`);
        }
        if (x.type === 'up')
        {
            const sl = c.slots.find((s) => s.kind === x.kind);
            if (sl === undefined) bad('R20', `${tag} 없는 ${x.kind} 강화 카드`);
            else if (sl.lv >= DATA.ballMaxLevel) bad('R20', `${tag} Lv${sl.lv} ${x.kind} 강화 카드`);
            if (sl?.evolved === true || EVOLVED.includes(x.kind)) bad('R11', `${tag} 진화 구슬 ${x.kind} 강화 카드`);
        }
        if (x.type === 'reforge')
        {
            REFORGE.cards += 1;
            if (c.level < DATA.buildCardFrom) bad('R39', `${tag} Lv${c.level} < buildCardFrom ${DATA.buildCardFrom} 인데 바꾸어 담기`);
            const sl = c.slots[x.slot];
            if (sl === undefined || sl.kind !== x.from) bad('R39', `${tag} 바꾸어 담기 칸 ${x.slot} 이 ${x.from} 이 아님`);
            if (EVOLVED.includes(x.from)) bad('R39', `${tag} 진화 구슬 ${x.from} 을 바꾸어 담기`);
            if (!BASIC.includes(x.to) || owned.has(x.to)) bad('R39', `${tag} 바꾸어 담기 새 종류 ${x.to} (가진 것 ${[...owned].join(',')})`);
            if (x.kind !== x.to) bad('R39', `${tag} 바꾸어 담기 kind ${x.kind} ≠ to ${x.to}`);
            if (sl !== undefined && x.lv !== sl.lv) bad('R39', `${tag} 바꾸어 담기 Lv${x.lv} ≠ 칸 Lv${sl.lv}`);
            // "→ 진화 가능": 바꾼 뒤 새로 열리는 진화가 있으면 꼬리표
            if (sl !== undefined)
            {
                const after = c.slots.map((s2, i) => (i === x.slot ? { ...s2, kind: x.to } : s2));
                const opened = evoReady(after).filter((k) => !evoReady(c.slots).includes(k));
                if (opened.length > 0 && (x.evoOpen === null || !opened.includes(x.evoOpen))) bad('R39', `${tag} ${x.from}→${x.to} 로 ${opened.join(',')} 가 열리는데 evoOpen ${x.evoOpen}`);
                if (opened.length === 0 && x.evoOpen !== null && x.evoOpen !== undefined) bad('R39', `${tag} 열리는 진화가 없는데 evoOpen ${x.evoOpen}`);
            }
            ok('R39');
        }
        if (x.type === 'evolve' || x.type === 'reforge') SPECIAL_POS[cards.indexOf(x)] += 1;
        if (x.type === 'repair' && c.hearts >= DATA.maxHearts) bad('R20', `${tag} 하트 최대인데 수리 카드`);
        if (x.type === 'volley' && c.volleyUps >= DATA.maxVolleyUps) bad('R20', `${tag} 발 수 +1 을 ${c.volleyUps}번 뒤에도 냄`);
    }
    // R11: 진화 조건이 맞으면 3장 중 1장은 진화
    const evo = evoReady(c.slots);
    if (evo.length > 0)
    {
        const n = cards.filter((x) => x.type === 'evolve').length;
        if (n !== 1) bad('R11', `${tag} 진화 조건(${evo.join(',')}) 인데 진화 카드 ${n}장`);
        const e = cards.find((x) => x.type === 'evolve');
        if (e !== undefined && !evo.includes(e.kind)) bad('R11', `${tag} 조건 안 맞는 진화 ${e.kind}`);
        ok('R11');
    }
    else if (cards.some((x) => x.type === 'evolve'))
    {
        bad('R11', `${tag} 조건 없이 진화 카드 ${JSON.stringify(cards.filter((x) => x.type === 'evolve'))} 칸 ${c.slots.map((s2) => `${s2.kind}${s2.lv}`).join(',')}`);
    }
    // R39: Lv ≥ buildCardFrom 레벨업에 진화 카드가 없으면 바꾸어 담기 1장은 반드시 (낼 수 있을 때)
    //   "낼 수 있을 때" = 진화 아닌 칸이 있고, 아직 없는 돌 구슬 아닌 종류가 있을 때 (돌 구슬로 바꾸기는 ASK T-22 — 여기선 빼고 본다)
    const canRe = c.slots.some((s) => !EVOLVED.includes(s.kind)) && BASIC.some((k) => k !== 'stone' && !owned.has(k));
    if (c.level >= DATA.buildCardFrom && !cards.some((x) => x.type === 'evolve') && canRe)
    {
        REFORGE.forced += 1;
        if (!cards.some((x) => x.type === 'reforge')) bad('R39', `${tag} Lv${c.level} 진화 카드 없는데 바꾸어 담기 없음 (${cards.map((x) => x.type).join(',')} · 칸 ${c.slots.map((s) => s.kind).join(',')})`);
        ok('R39');
    }
    ok('R20');
}

const firsts = [];
for (const s of SEEDS_A) firsts.push(playOne(s, defaultPick));
for (const s of SEEDS_B) firsts.push(playOne(s, pickB));
for (const s of SEEDS_C) firsts.push(playOne(s, pickC));

const expectClean = (rule, minChecks = 1) =>
{
    assert.ok((C[rule] ?? 0) >= minChecks, `${rule}: 확인한 경우가 ${C[rule] ?? 0}개뿐`);
    assert.deepEqual(V[rule] ?? [], [], `${rule} 어긋남`);
};

test('R1: 구슬은 마당 안에 있고(왼 · 오 · 위 벽 반사) 속력은 ballSpeed × speedMul', () => expectClean('R1', 1000));
test('R2: 모든 발사는 투석대 (fieldW/2, launcherY) 에서', () => expectClean('R2', 100));
test('R4: 한 줄 = 쏘기 전 ready 모두 · volleyGap 간격 · 칸 순서 · 같은 각도', () => expectClean('R4', 50));
test('R4 (v1.3): 구슬은 잃지 않는다 — 줄 쏘기가 레벨업으로 끊겨도 다 돌아오면 ready = 칸 발 수 합', () => expectClean('R4b', 100));
test('R5: 구슬은 launcherY 아래로 가거나 ballMaxLife 가 지나야 사라진다', () => expectClean('R5', 100));
test('R6: 마당 위 구슬 수 ≤ maxBallsOnScreen', () => expectClean('R6'));
test('R7: 튕긴 뒤 |vy| ≥ ballSpeed × minVyRatio', () => expectClean('R7', 100));
test('R9: 칸 수 ≤ maxSlots', () => expectClean('R9'));
test('R11: 진화 조건이 맞으면 카드 3장 중 정확히 1장이 진화 · 진화 구슬은 강화 카드 없음', () => expectClean('R11', 1));
test('R12: 줄은 rowInterval(stage) 마다 · 한 줄 1 ~ cols-1 개 · 칸 너비 · descendSpeed(stage) 로 내려옴(첫 tutorialTime 초는 × tutorialDescendMul)', () => expectClean('R12', 100));
test('R12 (v1.3): 어느 step 에도 두 돌이 겹치지 않는다 (brickGap 넘는 겹침 0)', () =>
{
    console.log(`R12 brickGap(${DATA.brickGap}px) 이하 작은 겹침 ${TINY.n} (돌 쌍 × step, 가장 큰 ${TINY.max.toFixed(2)}px) — 기록만`);
    expectClean('R12o', 1000);
});
test('R12: (기록) 돌이 규칙 속도와 다르게 움직인 step 수 — 서리 돌 뒤에 막힘 · 무쇠 밀림 · 줄 겹침 밀림', () =>
{
    console.log(`R12 내려오기: 정확 ${DESC.exact} · 느리거나 위로 ${DESC.pushed}`);
});
test('R13: 새 돌 체력 = hpBase × hpGrowth^(elapsed/60) × (1 ± hpJitter) · 성질은 열린 단계에만 · 황금돌 ≤ goldPerStage', () => expectClean('R13', 100));
test('R14 (v1.4): 경계선에 닿은 돌은 모두 사라지고, 돌 때문에 잃는 하트는 step 당 1개 (heart.touched = 닿은 돌 수)', () =>
{
    console.log(`R14 돌이 닿은 step ${R14S.steps} (그중 둘 이상 ${R14S.multi})`);
    expectClean('R14', 1);
});
test('R42: 성벽 충격파 — 트리거(돌 하트 · 거인 닿음 · 거인 처치) step 끝에 한 번 · 판이 끝난 step 엔 없음 · 뒤에 위험 띠 돌 0 · 띠 안 돌은 shockPush 위로 · 처치는 레벨업 전', () =>
{
    console.log(`R42 충격파 brick ${SHOCK.brick} · boss ${SHOCK.boss} · bossKill ${SHOCK.bossKill} · 띠 안 돌 정확히 shockPush ${SHOCK.exact} / 막혀 덜 내려왔던 돌 ${SHOCK.inexact}`);
    expectClean('R42', 10);
    assert.ok(SHOCK.bossKill >= 3, `거인 처치 충격파 ${SHOCK.bossKill}`);
    assert.ok(SHOCK.exact >= 10, `정확히 밀린 돌 ${SHOCK.exact}`);
    assert.ok(DATA.shockPush >= DATA.dangerZone, `밸런스 조건 shockPush(${DATA.shockPush}) ≥ dangerZone(${DATA.dangerZone})`);
});
test('R12 · R42 ③: 내려오기 검사에서 충격파 step 은 뺐다 (기록)', () =>
{
    console.log(`R12 내려오기 검사에서 뺀 shock step ${DESC.shockSkipped}`);
    assert.ok(DESC.shockSkipped >= 1);
});
test('R43: dangerCount = 위험 띠 안 일반 돌 수 · 문턱 dangerWarnCount 를 아래→위로 넘을 때만 dangerWarn{count}', () =>
{
    console.log(`R43 dangerWarn ${WARN.n}번`);
    expectClean('R43', 1000);
    assert.ok(WARN.n >= 5, `dangerWarn ${WARN.n}번`);
});
test('R44: 성질 첫 등장(아랫변 > hudTop) 때 traitNew 판마다 한 번 · seenTraits · 1단계 껍질 · 황금은 tutorialTime 뒤', () =>
{
    console.log(`R44 traitNew ${JSON.stringify(TNEW)}`);
    expectClean('R44', 1000);
    for (const k of ['armored', 'splitter', 'slider', 'shielded', 'keystone']) assert.ok((TNEW[k] ?? 0) >= 1, `${k} traitNew 0번`);
});
test('R38 (v1.4): bossCrashes(새 거인마다 0) · overTrait(x 가장 작은 닿은 돌) · overDuringBoss · overHint = 기획서 표', () =>
{
    console.log(`R38 힌트: ${HINTS.join(', ')}`);
    expectClean('R38h', SEEDS_A.length + SEEDS_B.length + SEEDS_C.length);
});
test('R15: 하트 ≤ maxHearts · 0 이면 over · alive=false', () => expectClean('R15'));
test('R16: 부순 돌 경험치 = round(xpPerKill × maxHp^xpHpPow) (× dangerMul · × goldXpMul)', () => expectClean('R16', 100));
test('R17: 아랫변이 lineY - dangerZone 아래면 아슬아슬(danger)', () => expectClean('R17', 100));
test('R18: 경험치가 xpNext 를 넘으면 레벨업, 남는 경험치 이어짐', () => expectClean('R18', 100));
test('R20: 레벨업 중 모든 움직임 정지 · 카드 3장 겹침 없음 · 카드 종류 조건', () => expectClean('R20', 10));
test('R23: 거인은 단계 시작 stageTime 초 뒤 · 거인 동안 일반 줄 없음', () => expectClean('R23', 3));
test('R24: 거인 너비 bossCols 칸 · 체력 bossHp[stage] · bossDescend 로 내려옴', () => expectClean('R24', 3));
test('R25: 거인 처치 → 하트 +1(최대 안 넘김) · 레벨업 · 다음 단계', () => expectClean('R25', 3));
test('R27: 점수 = 돌 round(maxHp × 아슬아슬 × 연쇄) + 거인 + 빠른 처치 + 승리 + 주머니, 줄지 않음', () => expectClean('R27', 1000));
test('R35: 연쇄 배율 = min(1 + comboStep×(kills-1), comboMax) · comboShowFrom 이상 팝업 · 새 구슬 kills 0 · bestCombo', () => expectClean('R35', 100));
test('R36: 거인전 시간 t · 빠른 처치 round(max(0, bossParTime - t) × bossTimeBonus) · bossTimes[stage]', () => expectClean('R36', 3));

test('R11 · R40: 진화는 넷 — 증기(불씨+서리) · 뇌창(번개+가시) · 운석(무쇠+불씨) · 서릿기둥(서리+무쇠), data.js 재료가 기획서와 같다', () =>
{
    for (const k of EVOLVED)
    {
        assert.ok(DATA.balls[k] !== undefined, `DATA.balls.${k} 없음`);
        assert.deepEqual([...DATA.balls[k].from].sort(), [...EVO_FROM[k]].sort(), `${k} 재료`);
    }
    for (const n of ['dmg', 'columnDmg', 'speedMul']) assert.ok(typeof DATA.balls.pillar[n] === 'number', `pillar.${n}`);
});
test('R24 (v1.3): 거인이 경계선에 닿으면 하트 -bossHitHearts · bossKnockUp 위로 · 체력 그대로 · 하트가 남으면 계속 (봇 판에서 일어난 만큼)', () =>
{
    console.log(`R24 봇 판 거인 닿음 ${CRASH.n}번 (살아남음 ${CRASH.survived})`);
    expectClean('R24c', 0);
    assert.ok(DATA.bossHitHearts >= 2 && DATA.bossHitHearts < DATA.startHearts, `밸런스 조건 2 ≤ bossHitHearts(${DATA.bossHitHearts}) < startHearts(${DATA.startHearts})`);
});
test('R38: overCause 는 진행 중 null, 끝나면 마지막 하트를 앗은 쪽(brick · boss) 또는 win', () =>
{
    console.log(`R38 끝 이유: ${ENDS.join(', ')}`);
    expectClean('R38', SEEDS_A.length + SEEDS_B.length + SEEDS_C.length);
});
test('R39: Lv ≥ buildCardFrom 에 진화 카드가 없으면 바꾸어 담기 1장 · 대상(비진화 칸 → 없는 종류) · Lv · 발 수 그대로 · 진화 가능 꼬리표', () =>
{
    console.log(`R39 바꾸어 담기 카드 ${REFORGE.cards}장 · 확정이어야 할 레벨업 ${REFORGE.forced} · 고름 ${REFORGE.picked}`);
    expectClean('R39', 5);
    assert.ok(REFORGE.picked >= 1, '봇이 바꾸어 담기를 한 번도 안 고름');
});
test('R20 (v1.3): 특별 카드(진화 · 바꾸어 담기) 자리는 한 곳에 몰리지 않는다', () =>
{
    console.log(`R20 특별 카드 자리 [위, 가운데, 아래] = ${SPECIAL_POS.join(', ')}`);
    const n = SPECIAL_POS.reduce((a, b) => a + b, 0);
    assert.ok(n >= 10, `특별 카드 ${n}장뿐`);
    assert.ok(SPECIAL_POS.filter((v) => v > 0).length === 3, '세 자리 중 안 나온 자리가 있다');
    assert.ok(SPECIAL_POS[1] < n * 0.6, '가운데에 몰림');
});
test('R41 (v1.4): 심지돌 — 2단계부터 · 줄에 최대 1개 · 줄 비율 ≈ keystoneChance(stage) · 부서지면 같은 줄 다른 돌에 max(keystoneDmg, ceil(maxHp × keystoneRatio))(껍질 무시, 거인 제외) · 연쇄에 듦', () =>
{
    console.log(`R41 심지돌 줄 / 모든 줄: 1단계 ${KEYROWS[1].join('/')} · 2단계 ${KEYROWS[2].join('/')} · 3단계 ${KEYROWS[3].join('/')}`);
    expectClean('R41', 20);
    assert.equal(KEYROWS[1][0], 0, '1단계에 심지돌');
    for (const st of [2, 3])
    {
        const [k, n] = KEYROWS[st];
        const pr = DATA.keystoneChance(st);
        const sd = Math.sqrt(n * pr * (1 - pr));
        assert.ok(Math.abs(k - n * pr) <= 4 * sd + 2, `${st}단계 심지돌 줄 ${k}/${n}, 기대 ${(n * pr).toFixed(1)}`);
    }
});
test('R40: 서릿기둥 — 맞은 돌 dmg · 같은 칸 다른 돌 모두 columnDmg + 서리 · 밀기 없음 (봇 판에서 일어난 만큼, 몰아 보기는 v13.test)', () =>
{
    console.log(`R40 봇 판 서릿기둥 사건 ${PILLAR.n}번`);
    expectClean('R40', 20);
});
test('T-12: 거인이 깔아 뭉갠 돌(crush)은 점수 · 경험치 · 하트가 없다', () =>
{
    console.log(`crush ${CRUSH.n}번`);
    expectClean('crush', 0);
});

test('R19: 자동 조준 봇의 첫 레벨업은 firstLevelUpTarget 초 안 (11 seed)', () =>
{
    for (const f of firsts)
    {
        assert.ok(f.firstLevelUp !== null && f.firstLevelUp <= DATA.firstLevelUpTarget, `첫 레벨업 ${f.firstLevelUp}`);
    }
});

test('R20: 첫 레벨업 카드에 새 구슬이 1장 이상 (firstCardsHaveNewBall)', () =>
{
    for (const f of firsts)
    {
        if (DATA.firstCardsHaveNewBall === true) assert.ok(f.firstCards.some((c) => c.type === 'new'), JSON.stringify(f.firstCards));
    }
});

test('R26: 봇 판 중 이긴 판은 승리 처리(over · alive false · won · 보너스)', () =>
{
    const wins = summary.filter((s) => s.won === true).length;
    // 이긴 판이 없으면 R26 확인이 안 된 것 — 기록만 남긴다
    if (wins === 0) console.log('R26: 봇 판 중 이긴 판이 없음 — scenario 의 승리 테스트를 본다');
    assert.deepEqual(V.R26 ?? [], []);
});

test('기록: 봇 판 요약', () =>
{
    console.log(JSON.stringify(summary));
});
