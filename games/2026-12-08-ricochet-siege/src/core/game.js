// 기능 : 튕김 산성 규칙 코어 — 순수 JS (DOM · Phaser · window 없음). node 에서 시뮬레이션 · 테스트용으로 그대로 불러 쓴다.
//
// 쓰는 법
//   import { DATA } from '../../data.js';
//   import { createGame } from './src/core/game.js';
//   const g = createGame(DATA, 42);                 // 시작 장면 'title'
//   const g = createGame(DATA, 42, { skipTitle: true, best: 0 }); // 바로 'play'
//   g.step(1 / 60, { aim: { x: 120, y: 200 }, released: true });  // 그 방향으로 발사
//   g.state();   // 아래 '상태' 참고
//   g.reset(seed) · g.setNextSeed(n) · g.events() (마지막 step 의 사건 목록)
//
// 좌표: 논리 마당 DATA.fieldW × DATA.fieldH, 위가 y=0. 투석대 = (fieldW/2, launcherY).
//
// input (한 step 에서 받은 것만 처리, 빠진 칸은 기본값)
//   aim:      {x, y} | null   지금 겨누는 점 (끌기 중 · 키보드 조준). 조준 각도를 바꾼다
//   down:     bool            손가락/마우스가 눌린 중 (그림용)
//   released: bool            떼었다 → 지금 조준 각도로 발사 (R4)
//   tap:      {x, y} | null   짧은 탭. play: 그 점으로 발사 / title·paused·over: 넘기기 / levelup: 카드 위면 고르기
//   pick:     0|1|2|null      레벨업 카드 번호로 고르기 (R21)
//   pause:    bool            일시정지 켜기/끄기 (R31)
//
// 상태 state()
//   scene('title'|'play'|'levelup'|'paused'|'over'), score, level, alive, elapsed, stage(1~3), hearts, xp, xpNext,
//   slots[{kind, lv, count, ready, evolved}], balls[{id, kind, x, y, vx, vy, r}], ready, enemies[{id, trait, x, y, w, h, hp, maxHp, burn, frost, dir, small, danger}],
//   cards[{type, kind, lv, (reforge) from, to, evoOpen}], boss({stage, x, y, w, h, hp, maxHp, shieldAngle, burn, frost, danger} | null), best,
//   overCause (R38: null | 'brick' | 'boss' | 'win'),
//   카드 종류는 `type` 칸에 둔다: 'new' | 'up' | 'evolve' | 'reforge' | 'repair' | 'volley' | 'pouch'. `kind` 는 구슬 종류(바꾸어 담기는 새 종류 = to).
//   bestCombo (R35 한 구슬 최다 kills), bossTimes[stage] (R36 거인 처치 시간 초, 1부터 · 못 깬 거인 null), balls[].kills,
//   그 밖: aimAngle(도, 위=90), firing, won, stageLeft, bossTime, cardT, overT, fired, hint, cardRects[], events[]
//
// 사건 events (그림 · 소리용, step 마다 새로): fire · wall · hit · shieldBlock · kill · danger · combo · multi · burn · frost · chain · blast
//   · heart · levelup · pick · boss · bossHit · bossKill · goldEscape · pause · resume · start · win · lose
//   · keystone(R41 줄 금) · pillar(R40 세로 기둥) · bossCrash(R24 거인이 성벽에 닿음) · crush(거인이 깔아 뭉갠 돌, T-12)
//   · (v1.4) shock{cause,pushed,ids}(R42 성벽 충격파) · dangerWarn{count}(R43) · traitNew{trait,id}(R44)
// v1.4 state: overTrait · overDuringBoss · bossCrashes (R38) · dangerCount (R43) · seenTraits (R44). 끝 힌트 id 는 overHint(state) (./hint.js)
import { makeRng } from './rng.js';
export { overHint, HINT_IDS } from './hint.js';

export const BASIC_KINDS = ['stone', 'ember', 'frost', 'spark', 'thorn', 'iron'];
export const EVOLVED_KINDS = ['steam', 'lance', 'meteor', 'pillar'];
const PIERCE_KINDS = new Set(['thorn', 'lance']);
const SCENES_RUNNING = new Set(['play', 'levelup']);

const lvVal = (v, lv) => (Array.isArray(v) ? v[Math.max(0, Math.min(v.length - 1, lv - 1))] : v);
const DEG = Math.PI / 180;

export function createGame(DATA, seed = 1, opts = {})
{
    const D = DATA;
    const C = D.fieldW / D.cols;           // 칸 너비
    const LX = D.fieldW / 2;
    const LY = D.launcherY;
    let best = opts.best ?? 0;
    let nextSeed = null;
    let s = null;
    let rng = null;
    let uid = 1;
    let events = [];

    const emit = (type, data = {}) => { events.push({ type, ...data }); };

    // ── 판 만들기 ─────────────────────────────────
    function reset(sd, scene)
    {
        rng = makeRng(sd);
        uid = 1;
        s = {
            seed: sd,
            scene,
            prevScene: 'play',
            score: 0,
            level: 1,
            xp: 0,
            hearts: D.startHearts,
            stage: 1,
            elapsed: 0,
            stageElapsed: 0,
            alive: true,
            won: false,
            slots: [],
            kindLv: {},
            volleyUps: 0,
            balls: [],
            returns: [],
            volley: null,
            volleyId: 0,
            volleyKills: {},
            aimAngle: 90,
            down: false,
            enemies: [],
            boss: null,
            bossTime: 0,
            rowTimer: D.rowInterval(1),
            goldThisStage: 0,
            pendingLevelUps: 0,
            levelUps: 0,
            cards: [],
            cardT: 0,
            overT: 0,
            fired: false,
            bestCombo: 0,                           // R35 이번 판 한 구슬의 가장 큰 kills
            bossTimes: [null, null, null, null],    // R36 bossTimes[stage] = 그 거인 처치 시간 (초, 1부터)
            overCause: null,                        // R38 null | 'brick' | 'boss' | 'win'
            lastHeartCause: 'brick',
            overTrait: null,                        // R38 (v1.4) 마지막 하트를 앗은 돌 성질 (거인이면 null)
            overDuringBoss: false,                  // R38 (v1.4) 그 순간 거인이 마당에 있었나
            bossCrashes: 0,                         // R38 (v1.4) 지금(또는 마지막) 거인이 경계선에 닿은 횟수
            shockCause: null,                       // R42 이번 step 의 충격파 트리거 (첫 트리거)
            dangerCount: 0,                         // R43 위험 띠 안 일반 돌 수
            dangerWarned: false,                    // R43 문턱 위에 있나 (넘을 때만 사건)
            seenTraits: [],                         // R44 판에서 본 성질
            stats: { kills: 0, shots: 0, firstLevelUpAt: null, comboScore: 0, fastScore: 0 },
        };
        // R9 시작 칸: 돌 구슬
        s.kindLv.stone = 1;
        for (let i = 0; i < D.startSlots; ++i)
        {
            s.slots.push(newSlot('stone'));
        }
        spawnStartRows();
    }

    function newSlot(kind)
    {
        const count = D.ballsPerSlot + s.volleyUps;
        return { uid: uid++, kind, count, ready: count };
    }

    // ── 돌 만들기 (R12 · R13) ────────────────────────
    function hpNow()
    {
        return D.hpBase * Math.pow(D.hpGrowth, s.elapsed / 60);
    }

    // jitter: 새로 생기는 일반 줄 돌에만 (기획 T-02). 쪼개진 돌 · 시작 줄 · 거인에는 쓰지 않는다
    function rollHp(jitter)
    {
        let hp = hpNow();
        if (jitter === true && D.hpJitter > 0)
        {
            hp *= 1 + D.hpJitter * (rng() * 2 - 1);
        }
        return Math.max(1, Math.round(hp));
    }

    function makeEnemy(col, y, trait, hp, extra = {})
    {
        return {
            id: uid++, trait, x: col * C, y, w: C, h: D.rowH, hp, maxHp: hp,
            burnT: 0, burnDps: 0, frostT: 0, frostSlow: 1,
            dir: trait === 'slider' ? (rng() < 0.5 ? -1 : 1) : 0,
            age: 0, small: false, flash: 0, ...extra,
        };
    }

    function rollTrait()
    {
        const r = rng();
        let acc = 0;
        for (const t of ['armored', 'splitter', 'slider', 'shielded'])
        {
            acc += D.traitChance[t](s.stage);
            if (r < acc)
            {
                return t;
            }
        }
        return 'plain';
    }

    // 한 줄에 최소 1 · 최대 cols-1 (늘 빈칸 하나)
    function rollCols(chance, allowed)
    {
        const cols = allowed ?? [...Array(D.cols).keys()];
        let picked = cols.filter(() => rng() < chance);
        const maxN = Math.min(cols.length, D.cols - 1);
        while (picked.length > maxN)
        {
            picked.splice(Math.floor(rng() * picked.length), 1);
        }
        if (picked.length === 0 && cols.length > 0)
        {
            picked = [rng.pick(cols)];
        }
        return picked;
    }

    function spawnStartRows()
    {
        const [lo, hi] = D.startRowsHp;
        for (let r = 0; r < D.startRows; ++r)
        {
            const y = D.startRowsBottomY - D.rowH * (r + 1);
            for (const col of rollCols(D.startRowsFill))
            {
                s.enemies.push(makeEnemy(col, y, 'plain', rng.int(lo, hi)));
            }
        }
        // R37 이어지는 앞 줄: 시작 줄 위로 일반 줄 preRows 줄을 빈틈없이 (1단계 일반 줄 규칙, elapsed 0 체력)
        const top = D.startRowsBottomY - D.rowH * D.startRows;
        const pre = D.preRows ?? 0;
        for (let r = 0; r < pre; ++r)
        {
            spawnRow(top - D.rowH * (r + 1));
        }
    }

    // R12 (T-27): 새 돌(줄 · 부른 돌)이 생길 자리 — 그 칸들의 돌과 겹치면 겹치지 않는 높이까지 위로(줄은 한 y)
    function freeSpawnY(cols, y)
    {
        let out = y;
        for (const col of cols)
        {
            const x0 = col * C;
            for (const o of s.enemies)
            {
                if (o.dead === true) continue;
                if (o.x < x0 + C - 1 && o.x + o.w > x0 + 1) out = Math.min(out, o.y - D.rowH);
            }
        }
        return out;
    }

    function spawnRow(y0 = D.hudTop - D.rowH)
    {
        const cols = rollCols(D.fillChance(s.stage));
        const y = freeSpawnY(cols, y0);
        let goldCol = -1;
        if (s.goldThisStage < D.goldPerStage && rng() < D.goldChance)
        {
            goldCol = rng.pick(cols);
            ++s.goldThisStage;
        }
        // R41 심지돌: 2단계부터 줄마다 keystoneChance(stage), 황금돌과 다른 돌, 줄에 최대 1개
        let keyCol = -1;
        const kc = D.keystoneChance === undefined ? 0 : D.keystoneChance(s.stage);
        if (kc > 0 && rng() < kc)
        {
            const rest = cols.filter((c) => c !== goldCol);
            if (rest.length > 0) keyCol = rng.pick(rest);
        }
        for (const col of cols)
        {
            if (col === goldCol)
            {
                const hp = Math.max(1, Math.round(rollHp(true) * D.goldHpMul));
                s.enemies.push(makeEnemy(col, y, 'gold', hp));
            }
            else if (col === keyCol)
            {
                s.enemies.push(makeEnemy(col, y, 'keystone', rollHp(true)));
            }
            else
            {
                s.enemies.push(makeEnemy(col, y, rollTrait(), rollHp(true)));
            }
        }
    }

    // ── 거인 (R23 · R24) ─────────────────────────────
    function spawnBoss()
    {
        const w = D.bossCols * C;
        const h = D.bossRows * D.rowH;
        s.boss = {
            id: uid++, boss: true, stage: s.stage, x: (D.fieldW - w) / 2, y: D.hudTop - h, w, h,
            hp: D.bossHp[s.stage], maxHp: D.bossHp[s.stage], dir: rng() < 0.5 ? -1 : 1,
            shieldAngle: 90, summonT: 0, splitT: 0, burnT: 0, burnDps: 0, frostT: 0, frostSlow: 1, flash: 0,
        };
        s.bossTime = 0;
        s.bossCrashes = 0; // R38 새 거인마다 0
        s.boss.warned = false;
        emit('boss', { stage: s.stage });
        crushUnderBoss();
    }

    // T-10 · T-12: 거인 사각과 겹친 일반 돌은 거인이 깔아 뭉갠다(점수 · 경험치 · 하트 없음).
    // 등장 · 속도 차 · 안개 뱀 미끄럼 · 밀려 올라감 · 부른 돌 · 쪼개진 돌 모두 step 끝에 여기서 정리한다.
    const overlapBoss = (e, b) => e.x < b.x + b.w - 0.5 && e.x + e.w > b.x + 0.5 && e.y < b.y + b.h - 0.5 && e.y + e.h > b.y + 0.5;
    function crushUnderBoss()
    {
        const b = s.boss;
        if (b === null || b.dead === true) return;
        let any = false;
        for (const e of s.enemies)
        {
            if (e.dead !== true && overlapBoss(e, b))
            {
                e.dead = true;
                any = true;
                emit('crush', { id: e.id, trait: e.trait, x: center(e).x, y: center(e).y });
            }
        }
        if (any === true) s.enemies = s.enemies.filter((e) => e.dead !== true);
    }

    function colsOutsideBoss()
    {
        const b = s.boss;
        const out = [];
        for (let c = 0; c < D.cols; ++c)
        {
            const x0 = c * C;
            if (x0 + C <= b.x + 1 || x0 >= b.x + b.w - 1)
            {
                out.push(c);
            }
        }
        return out;
    }

    // ── 칸 · 구슬 ───────────────────────────────────
    const isEvolved = (kind) => EVOLVED_KINDS.includes(kind);
    const ballLv = (kind) => (isEvolved(kind) ? 1 : (s.kindLv[kind] ?? 1));
    const totalReady = () => s.slots.reduce((a, sl) => a + sl.ready, 0);

    function aimFrom(pt)
    {
        const dx = pt.x - LX;
        const dy = LY - pt.y; // 위가 +
        if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6)
        {
            return s.aimAngle;
        }
        let a = Math.atan2(dy, dx) / DEG; // -180..180
        // R3: 수평에서 위로 minAngle 보다 낮으면 고정. 아래쪽 점도 위쪽으로 고정된 방향
        if (a < D.minAngle || a > 180 - D.minAngle)
        {
            a = dx >= 0 ? D.minAngle : 180 - D.minAngle;
        }
        return a;
    }

    function tryFire()
    {
        // R4: 줄 쏘기 중이면 무시
        if (s.volley !== null || totalReady() === 0)
        {
            return false;
        }
        const queue = [];
        for (const sl of s.slots)
        {
            for (let i = 0; i < sl.ready; ++i)
            {
                queue.push(sl.uid);
            }
        }
        s.volley = { queue, timer: 0, angle: s.aimAngle, id: ++s.volleyId, n: 0 };
        s.volleyKills[s.volley.id] = 0;
        s.fired = true;
        ++s.stats.shots;
        return true;
    }

    function launch(slotUid, angle, volleyId, n)
    {
        const sl = s.slots.find((x) => x.uid === slotUid);
        if (sl === undefined || sl.ready <= 0)
        {
            return;
        }
        --sl.ready;
        const kind = sl.kind;
        const speed = D.ballSpeed * D.balls[kind].speedMul;
        const lv = ballLv(kind);
        s.balls.push({
            id: uid++, slotUid, kind, lv, volleyId,
            x: LX, y: LY, vx: Math.cos(angle * DEG) * speed, vy: -Math.sin(angle * DEG) * speed,
            speed, r: D.ballRadius, life: 0, kills: 0, // R35 발사 때 0
            pierceLeft: PIERCE_KINDS.has(kind) ? lvVal(D.balls[kind].pierceCount, lv) : 0,
            pierced: new Set(), cd: new Map(),
        });
        emit('fire', { kind, n, x: LX, y: LY, angle });
    }

    function recover(ball)
    {
        s.returns.push({ t: D.returnDelay, slotUid: ball.slotUid });
    }

    // R7: |vy| 하한, 속력은 유지
    function fixVy(b)
    {
        const minVy = D.ballSpeed * D.minVyRatio;
        if (Math.abs(b.vy) < minVy)
        {
            const sign = b.vy < 0 ? -1 : 1;
            b.vy = sign * minVy;
            const vx2 = Math.max(0, b.speed * b.speed - b.vy * b.vy);
            b.vx = (b.vx < 0 ? -1 : 1) * Math.sqrt(vx2);
        }
    }

    // ── 피해 ─────────────────────────────────────────
    const center = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });

    // direct: 구슬이 직접 맞힌 피해만 흰 번쩍(style.md v2 — 불 지속 · 연쇄 · 범위는 번쩍이지 않는다)
    function deal(e, amount, armor, src, direct = false)
    {
        if (e.dead === true || amount <= 0)
        {
            return;
        }
        let dmg = amount;
        if (armor === true && e.trait === 'armored')
        {
            dmg = Math.max(1, dmg - D.armorReduce); // R13 껍질
        }
        e.hp -= dmg;
        if (direct === true) e.flash = 1;
        if (e.boss === true)
        {
            emit('bossHit', { dmg, x: center(e).x, y: center(e).y });
            if (e.stage === 2 && src !== null && e.hp > 0)
            {
                e.y -= D.bossHitPush; // R24-2 안개 뱀: 맞을 때마다(불 지속 제외) 조금 위로
            }
            if (e.hp <= 0)
            {
                killBoss();
            }
            return;
        }
        emit('hit', { id: e.id, dmg, hp: Math.max(0, Math.ceil(e.hp)), maxHp: e.maxHp, x: center(e).x, y: center(e).y, trait: e.trait, direct });
        if (e.hp <= 0)
        {
            kill(e, src);
        }
    }

    function setBurn(e, time, dps)
    {
        // R10 불씨: 겹치지 않고 시간만 새로
        e.burnT = Math.max(e.burnT, time);
        e.burnDps = Math.max(e.burnT > 0 ? e.burnDps : 0, dps);
        emit('burn', { id: e.id, x: center(e).x, y: center(e).y });
    }

    function setFrost(e, time, slow)
    {
        e.frostT = Math.max(e.frostT, time);
        e.frostSlow = Math.min(e.frostSlow, slow);
        emit('frost', { id: e.id, x: center(e).x, y: center(e).y });
    }

    function targets()
    {
        const list = s.enemies.filter((e) => e.dead !== true && e.y + e.h > 0);
        if (s.boss !== null && s.boss.dead !== true)
        {
            list.push(s.boss);
        }
        return list;
    }

    function chain(from, count, range, dmg, src)
    {
        const c0 = center(from);
        const near = targets()
            .filter((e) => e !== from)
            .map((e) => { const c = center(e); return { e, c, d: Math.hypot(c.x - c0.x, c.y - c0.y) }; })
            .filter((o) => o.d <= range)
            .sort((a, b) => a.d - b.d)
            .slice(0, count);
        for (const o of near)
        {
            emit('chain', { x1: c0.x, y1: c0.y, x2: o.c.x, y2: o.c.y });
            deal(o.e, dmg, false, src); // 번개 연쇄는 껍질 무시
        }
    }

    const byDistance = (list, c0) => list
        .map((t) => { const c = center(t); return { t, d: Math.hypot(c.x - c0.x, c.y - c0.y) }; })
        .sort((a, b) => a.d - b.d)
        .map((o) => o.t);

    // 구슬이 돌(또는 거인)에 맞았다 — R8 · R10 · R11
    function ballHit(b, e, fromBelow)
    {
        if (e.boss === true)
        {
            // R24-3 우물 귀신 방패
            if (e.stage === 3)
            {
                const c = center(e);
                const a = Math.atan2(c.y - b.y, b.x - c.x) / DEG; // 위가 +
                let diff = ((a - e.shieldAngle) % 360 + 540) % 360 - 180;
                if (Math.abs(diff) <= D.bossShieldArc / 2)
                {
                    emit('shieldBlock', { x: b.x, y: b.y, boss: true });
                    return;
                }
            }
        }
        else if (e.trait === 'shielded' && fromBelow === true)
        {
            emit('shieldBlock', { x: b.x, y: b.y, id: e.id }); // R13 방패돌: 아랫면 피해 0
            return;
        }
        const last = b.cd.get(e.id);
        if (last !== undefined && b.life - last < D.hitCooldown)
        {
            return;
        }
        b.cd.set(e.id, b.life);
        const B = D.balls[b.kind];
        const lv = ballLv(b.kind); // 강화는 나는 중인 구슬에도 바로 든다
        const src = b;
        deal(e, lvVal(B.dmg, lv), true, src, true);
        switch (b.kind)
        {
        case 'ember':
            if (e.dead !== true) setBurn(e, lvVal(B.burnTime, lv), lvVal(B.burnDps, lv));
            break;
        case 'frost':
            if (e.dead !== true) setFrost(e, lvVal(B.frostTime, lv), lvVal(B.frostSlow, lv));
            break;
        case 'spark':
            chain(e, lvVal(B.chainCount, lv), B.chainRange, lvVal(B.chainDmg, lv), src);
            break;
        case 'iron':
            if (e.boss !== true && e.dead !== true) e.y -= lvVal(B.knockback, lv);
            break;
        case 'steam':
        {
            const c0 = center(e);
            emit('blast', { kind: 'steam', x: c0.x, y: c0.y, r: B.steamRadius });
            for (const t of byDistance(targets(), c0)) // R35: 맞은 돌부터 거리 순
            {
                const c = center(t);
                if (Math.hypot(c.x - c0.x, c.y - c0.y) <= B.steamRadius)
                {
                    deal(t, B.steamDmg, true, src);
                    if (t.dead !== true) setFrost(t, B.frostTime, B.frostSlow);
                }
            }
            break;
        }
        case 'lance':
            chain(e, B.chainCount, B.chainRange, B.chainDmg, src);
            break;
        case 'meteor':
        {
            const c0 = center(e);
            emit('blast', { kind: 'meteor', x: c0.x, y: c0.y, r: C * 1.5 });
            if (e.dead !== true) setBurn(e, B.burnTime, B.burnDps);
            if (e.boss !== true && e.dead !== true) e.y -= B.knockback;
            for (const t of byDistance(targets(), c0))
            {
                if (t === e) continue;
                const c = center(t);
                if (Math.abs(c.y - c0.y) <= D.rowH / 2 && Math.abs(c.x - c0.x) <= C * 1.5)
                {
                    deal(t, B.splashDmg, true, src);
                    if (t.dead !== true) setBurn(t, B.burnTime, B.burnDps);
                }
            }
            break;
        }
        case 'pillar':
        {
            // R40 서릿기둥: 맞은 돌 dmg + 서리, 같은 칸(세로 줄)의 다른 모든 돌에 columnDmg + 서리. 밀기 없음. 거인은 기둥 피해에서 뺀다
            const c0 = center(e);
            const colX = e.boss === true ? Math.max(0, Math.min(D.cols - 1, Math.floor(b.x / C))) * C + C / 2 : c0.x;
            emit('pillar', { x: colX, y: c0.y, col: Math.floor(colX / C) });
            if (e.dead !== true) setFrost(e, B.frostTime, B.frostSlow);
            const col = s.enemies.filter((t) => t !== e && t.dead !== true && t.y + t.h > 0 && Math.abs(center(t).x - colX) < C / 2);
            for (const t of byDistance(col, c0))
            {
                deal(t, B.columnDmg, true, src);
                if (t.dead !== true) setFrost(t, B.frostTime, B.frostSlow);
            }
            break;
        }
        default:
            break;
        }
    }

    // ── 부숨 · 경험치 (R16 · R17 · R27) ────────────────
    function gainXp(n)
    {
        s.xp += n;
        while (s.xp >= D.xpNext(s.level))
        {
            s.xp -= D.xpNext(s.level);
            ++s.level;
            ++s.pendingLevelUps;
        }
    }

    function kill(e, src)
    {
        e.dead = true;
        ++s.stats.kills;
        const danger = e.y + e.h > D.lineY - D.dangerZone;
        const mul = danger === true ? D.dangerMul : 1;
        let xp = Math.max(1, Math.round(D.xpPerKill * Math.pow(e.maxHp, D.xpHpPow)));
        if (e.trait === 'gold')
        {
            xp *= D.goldXpMul;
        }
        // R35 한 발 연쇄: 구슬이 부순 돌만 센다 (불 지속 = src null → ×1)
        let kills = 0;
        let combo = 1;
        const isBall = src !== undefined && src !== null && src.kills !== undefined;
        if (isBall === true)
        {
            kills = ++src.kills;
            combo = Math.min(1 + D.comboStep * (kills - 1), D.comboMax);
            s.bestCombo = Math.max(s.bestCombo, kills);
        }
        const pts = Math.round(e.maxHp * mul * combo); // R27
        s.score += pts;
        s.stats.comboScore += pts - Math.round(e.maxHp * mul);
        gainXp(xp * mul); // 경험치는 연쇄와 상관없다 (T-04)
        const c = center(e);
        emit('kill', { id: e.id, trait: e.trait, x: c.x, y: c.y, maxHp: e.maxHp, danger, xp: xp * mul, small: e.small, kills, combo, pts });
        if (isBall === true && kills >= D.comboShowFrom)
        {
            emit('combo', { x: c.x, y: c.y, kills, mul: combo, ball: src.id });
        }
        if (danger === true)
        {
            emit('danger', { x: c.x, y: c.y, mul: D.dangerMul });
        }
        if (src !== undefined && src !== null && src.volleyId !== undefined)
        {
            const n = (s.volleyKills[src.volleyId] ?? 0) + 1;
            s.volleyKills[src.volleyId] = n;
            if (n >= 4)
            {
                emit('multi', { n });
            }
        }
        if (e.trait === 'splitter')
        {
            split(e);
        }
        if (e.trait === 'keystone')
        {
            keystoneBurst(e, src);
        }
    }

    // R41 심지돌: 같은 줄 높이(±rowH/2)의 다른 모든 돌에 금 피해 (껍질 · 방패 무시, 거인 제외). 구슬이 부쉈으면 그 구슬 연쇄에 든다(거리 순)
    // (v1.4 T-23) 금 피해 = 맞는 돌마다 max(keystoneDmg, ceil(maxHp × keystoneRatio))
    function keystoneBurst(e, src)
    {
        const c0 = center(e);
        emit('keystone', { x: c0.x, y: c0.y, id: e.id });
        const row = s.enemies.filter((t) => t !== e && t.dead !== true && Math.abs(center(t).y - c0.y) <= D.rowH / 2);
        for (const t of byDistance(row, c0))
        {
            const dmg = Math.max(D.keystoneDmg, Math.ceil(t.maxHp * D.keystoneRatio));
            deal(t, dmg, false, src, true); // 금 맞은 돌은 한 번 번쩍 (style.md v3 ①)
        }
    }

    // R13 쪼개짐돌: 좌우 빈칸(없으면 같은 칸 위)에 작은 이끼돌 2개
    function split(e)
    {
        const hp = Math.ceil(e.maxHp * D.splitHpRatio);
        const col = Math.max(0, Math.min(D.cols - 1, Math.round(e.x / C)));
        // 빈자리: 다른 돌과 겹치지 않고(T-14 ① 겹침 없음) 거인 사각 밖(T-12 — 바로 깔려 사라지지 않게)
        const free = (c, y) => s.enemies.every((o) => o.dead === true || o === e
            || !(o.x < c * C + C - 1 && o.x + o.w > c * C + 1 && o.y < y + D.rowH - 1 && o.y + o.h > y + 1))
            && !(s.boss !== null && s.boss.dead !== true && overlapBoss({ x: c * C, y, w: C, h: D.rowH }, s.boss));
        for (const dc of [-1, 1])
        {
            const c = col + dc;
            if (c >= 0 && c < D.cols && free(c, e.y))
            {
                s.enemies.push(makeEnemy(c, e.y, 'plain', hp, { small: true }));
                continue;
            }
            // 같은 칸 위로: 처음 나오는 빈자리 (없으면 그 칸 돌 더미 맨 위 — T-27 ② 두 작은 돌이 한 자리에 나지 않게)
            let y = null;
            for (let k = 1; k <= 8; ++k)
            {
                const yy = e.y - D.rowH * k;
                if (free(col, yy)) { y = yy; break; }
            }
            if (y === null) y = freeSpawnY([col], e.y - D.rowH);
            s.enemies.push(makeEnemy(col, y, 'plain', hp, { small: true }));
        }
    }

    function killBoss()
    {
        const b = s.boss;
        b.dead = true;
        s.score += D.bossScore[b.stage];
        // R36 거인 빨리 잡기: t = 거인이 나온 뒤 흐른 elapsed
        const t = s.bossTime;
        const fast = Math.round(Math.max(0, D.bossParTime[b.stage] - t) * D.bossTimeBonus);
        s.score += fast;
        s.stats.fastScore += fast;
        s.bossTimes[b.stage] = t;
        s.hearts = Math.min(D.maxHearts, s.hearts + 1);
        const c = center(b);
        emit('bossKill', { stage: b.stage, x: c.x, y: c.y, time: t, fast });
        s.boss = null;
        if (b.stage >= 3)
        {
            win();
            return;
        }
        trigShock('bossKill'); // R42 (c) — 레벨업이 열리기 전 같은 step 끝에
        // R25 다음 단계 + 레벨업 하나
        s.stage = b.stage + 1;
        s.stageElapsed = 0;
        s.goldThisStage = 0;
        s.rowTimer = D.rowInterval(s.stage);
        ++s.level;
        ++s.pendingLevelUps;
    }

    // ── 끝 (R15 · R26 · R28) ─────────────────────────
    function finish(won)
    {
        s.won = won;
        s.alive = false;
        s.scene = 'over';
        s.overT = 0;
        s.volley = null;
        s.newBest = s.score > best;
        best = Math.max(best, s.score);
        s.overCause = won === true ? 'win' : s.lastHeartCause; // R38 마지막 하트를 앗은 쪽
        emit(won === true ? 'win' : 'lose', { score: s.score });
    }

    function win()
    {
        s.score += s.hearts * D.heartBonus;
        const left = D.parTime - s.elapsed;
        if (left > 0)
        {
            s.score += Math.round(left * D.timeBonus);
        }
        finish(true);
    }

    // R14 (v1.4): 돌 때문에 잃는 하트는 step 당 1개 — 닿은 돌은 모두 사라지고 x 가 가장 작은 돌이 '앗은 돌'
    function loseHeart(touched)
    {
        const e = touched.reduce((a, b) => (b.x < a.x ? b : a));
        s.hearts = Math.max(0, s.hearts - 1);
        s.lastHeartCause = 'brick';
        s.overTrait = e.trait;
        s.overDuringBoss = s.boss !== null && s.boss.dead !== true;
        emit('heart', { x: center(e).x, hearts: s.hearts, n: 1, touched: touched.length, trait: e.trait });
        trigShock('brick');
    }

    // ── R42 성벽 충격파 · R43 위험 띠 · R44 새 돌 ─────────
    function trigShock(cause)
    {
        if (s.shockCause === null) s.shockCause = cause;
    }

    const inDanger = (e) => e.y + e.h > D.lineY - D.dangerZone;

    // R12: 같은 칸(가로로 겹치는) 돌끼리 겹치면 위 돌을 위로 민다 — 아래 돌부터
    function settle()
    {
        // 밀린 돌이 다른 돌을 지나 올라갈 수 있어(미끄럼돌이 두 칸에 걸침) 바뀌지 않을 때까지 다시 본다
        for (let pass = 0; pass < 12; ++pass)
        {
            let moved = false;
            const sorted = s.enemies.filter((e) => e.dead !== true).sort((a, b) => b.y - a.y);
            const done = [];
            for (const e of sorted)
            {
                for (const f of done)
                {
                    if (e.x < f.x + f.w - 1 && f.x < e.x + e.w - 1 && f.y >= e.y - 1e-9 && e.y + e.h > f.y + 1)
                    {
                        e.y = f.y - e.h;
                        moved = true;
                    }
                }
                done.push(e);
            }
            if (moved === false) break;
        }
    }

    function shockwave()
    {
        const cause = s.shockCause;
        s.shockCause = null;
        if (cause === null || s.hearts <= 0 || s.scene === 'over') return;
        const before = new Map(s.enemies.map((e) => [e, e.y]));
        let pushed = 0;
        for (const e of s.enemies)
        {
            if (e.dead !== true && inDanger(e))
            {
                e.y -= D.shockPush;
                ++pushed;
            }
        }
        settle();
        const ids = [];
        for (const e of s.enemies)
        {
            const dy = before.get(e) - e.y;
            if (dy > 1e-6) ids.push({ id: e.id, dy });
        }
        emit('shock', { cause, pushed, ids });
    }

    const TRAITS_NEW = ['armored', 'splitter', 'slider', 'shielded', 'gold', 'keystone'];
    function watchField()
    {
        // R43
        let n = 0;
        for (const e of s.enemies) if (e.dead !== true && inDanger(e)) ++n;
        s.dangerCount = n;
        const over = n >= D.dangerWarnCount;
        if (over === true && s.dangerWarned === false) emit('dangerWarn', { count: n });
        s.dangerWarned = over;
        // R44
        for (const e of s.enemies)
        {
            if (e.dead === true || TRAITS_NEW.includes(e.trait) === false || s.seenTraits.includes(e.trait)) continue;
            if (e.y + e.h <= D.hudTop) continue;
            if (s.stage === 1 && (e.trait === 'armored' || e.trait === 'gold') && s.elapsed < D.tutorialTime) continue;
            s.seenTraits.push(e.trait);
            emit('traitNew', { trait: e.trait, id: e.id, x: center(e).x, y: center(e).y });
        }
    }

    // ── 레벨업 카드 (R11 · R20 · R21 · R22) ────────────
    // kinds/lvOf 를 주면 그 칸 구성으로 본다 (바꾸어 담기 뒤 '진화 가능' 미리 보기)
    function evolutionReady(kinds = null, lvOf = ballLv)
    {
        const out = [];
        const owned = kinds ?? s.slots.map((sl) => sl.kind);
        for (const ev of EVOLVED_KINDS)
        {
            if (D.balls[ev] === undefined) continue;
            const [a, b] = D.balls[ev].from;
            const has = (k) => owned.includes(k);
            if (has(a) && has(b) && lvOf(a) >= D.mergeLevel && lvOf(b) >= D.mergeLevel)
            {
                out.push(ev);
            }
        }
        return out;
    }

    // R39 바꾸어 담기: 가진 비진화 칸 하나 → 아직 없는 기본 종류 하나 (seed 난수). Lv · 발 수 그대로
    function reforgeCard()
    {
        const owned = new Set(s.slots.map((sl) => sl.kind));
        const froms = s.slots.filter((sl) => isEvolved(sl.kind) === false);
        const tos = BASIC_KINDS.filter((k) => k !== 'stone' && owned.has(k) === false);
        if (froms.length === 0 || tos.length === 0)
        {
            return null;
        }
        const from = rng.pick(froms);
        const to = rng.pick(tos);
        const lv = ballLv(from.kind);
        const kinds = s.slots.map((sl) => (sl === from ? to : sl.kind));
        const lvOf = (k) => (k === to ? lv : ballLv(k));
        const evo = evolutionReady(kinds, lvOf);
        return { type: 'reforge', kind: to, lv, from: from.kind, to, slot: s.slots.indexOf(from), evoOpen: evo.length > 0 ? evo[0] : null };
    }

    function buildCards()
    {
        const owned = new Set(s.slots.map((sl) => sl.kind));
        const consumed = new Set();
        for (const ev of EVOLVED_KINDS)
        {
            if (owned.has(ev)) D.balls[ev].from.forEach((k) => consumed.add(k));
        }
        const canNew = s.slots.length < D.maxSlots || s.slots.some((sl) => sl.kind === 'stone');
        const newCards = canNew === true
            ? BASIC_KINDS.filter((k) => k !== 'stone' && owned.has(k) === false && consumed.has(k) === false).map((k) => ({ type: 'new', kind: k, lv: 1 }))
            : [];
        const upCards = [...owned].filter((k) => isEvolved(k) === false && ballLv(k) < D.ballMaxLevel)
            .map((k) => ({ type: 'up', kind: k, lv: ballLv(k) + 1 }));
        const misc = [];
        if (s.hearts < D.maxHearts) misc.push({ type: 'repair', kind: null, lv: 0 });
        if (s.volleyUps < D.maxVolleyUps) misc.push({ type: 'volley', kind: null, lv: 0 });

        const cards = [];
        const evo = evolutionReady();
        let special = null;
        if (evo.length > 0)
        {
            special = { type: 'evolve', kind: rng.pick(evo), lv: 1 };
        }
        else if (s.level >= (D.buildCardFrom ?? Infinity))
        {
            special = reforgeCard(); // R39
        }
        if (special !== null)
        {
            cards.push(special);
        }
        if (s.levelUps === 0 && D.firstCardsHaveNewBall === true && newCards.length > 0)
        {
            cards.push(newCards.splice(Math.floor(rng() * newCards.length), 1)[0]);
        }
        const pool = [...newCards, ...upCards, ...misc];
        while (cards.length < 3 && pool.length > 0)
        {
            cards.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
        }
        while (cards.length < 3)
        {
            cards.push({ type: 'pouch', kind: null, lv: 0 });
        }
        // R20 특별 카드(진화 · 바꾸어 담기) 자리는 seed 난수
        if (special !== null)
        {
            const at = Math.floor(rng() * 3);
            cards.splice(cards.indexOf(special), 1);
            cards.splice(at, 0, special);
        }
        return cards;
    }

    function openLevelUp()
    {
        s.cards = buildCards();
        s.cardT = 0;
        s.scene = 'levelup';
        s.down = false;
        if (s.stats.firstLevelUpAt === null)
        {
            s.stats.firstLevelUpAt = s.elapsed;
        }
        emit('levelup', { level: s.level });
    }

    function choose(i)
    {
        const card = s.cards[i];
        if (card === undefined)
        {
            return;
        }
        if (card.type === 'new' || card.type === 'evolve' || card.type === 'reforge')
        {
            s.volley = null; // R4 (v1.3): 칸이 바뀌면 그 줄 쏘기는 끝, 남은 발은 ready 에 남는다
        }
        switch (card.type)
        {
        case 'new':
        {
            s.kindLv[card.kind] = 1;
            if (s.slots.length < D.maxSlots)
            {
                s.slots.push(newSlot(card.kind));
            }
            else
            {
                const idx = s.slots.findIndex((sl) => sl.kind === 'stone');
                if (idx >= 0) s.slots[idx] = newSlot(card.kind);
            }
            break;
        }
        case 'up':
            s.kindLv[card.kind] = ballLv(card.kind) + 1;
            break;
        case 'evolve':
        {
            const [a, b] = D.balls[card.kind].from;
            const ia = s.slots.findIndex((sl) => sl.kind === a);
            s.slots[ia] = newSlot(card.kind);
            const ib = s.slots.findIndex((sl) => sl.kind === b);
            s.slots.splice(ib, 1);
            break;
        }
        case 'reforge':
        {
            // R39: 그 칸의 종류만 바뀐다. Lv · 발 수(count · ready) · 칸 uid 그대로
            const sl = s.slots[card.slot]?.kind === card.from ? s.slots[card.slot] : s.slots.find((x) => x.kind === card.from);
            if (sl !== undefined)
            {
                s.kindLv[card.to] = card.lv;
                sl.kind = card.to;
            }
            break;
        }
        case 'repair':
            s.hearts = Math.min(D.maxHearts, s.hearts + 1);
            break;
        case 'volley':
            ++s.volleyUps;
            for (const sl of s.slots) { ++sl.count; ++sl.ready; }
            break;
        case 'pouch':
            s.score += D.pouchScore;
            break;
        default:
            break;
        }
        ++s.levelUps;
        --s.pendingLevelUps;
        emit('pick', { index: i, card });
        s.cards = [];
        if (s.pendingLevelUps > 0)
        {
            openLevelUp();
        }
        else
        {
            s.scene = 'play';
        }
    }

    // 코어 기준 카드 자리 (논리 좌표) — 화면은 제 배치를 쓰고 pick 을 넘겨도 된다
    function cardRects()
    {
        const total = D.fieldH * D.cardAreaRatio;
        const top = (D.fieldH - total) / 2;
        const h = total / 3;
        return [0, 1, 2].map((i) => ({ x: 8, y: top + h * i + 4, w: D.fieldW - 16, h: h - 8 }));
    }

    function cardAt(pt)
    {
        return cardRects().findIndex((r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h);
    }

    // ── 한 틱 시뮬레이션 ────────────────────────────
    function simulate(dt)
    {
        s.shockCause = null;
        s.elapsed += dt;
        s.stageElapsed += dt;

        // R4 줄 쏘기
        if (s.volley !== null)
        {
            const v = s.volley;
            v.timer -= dt;
            while (v.timer <= 0 && v.queue.length > 0)
            {
                if (s.balls.length >= D.maxBallsOnScreen) // R6
                {
                    v.queue.length = 0;
                    break;
                }
                launch(v.queue.shift(), v.angle, v.id, v.n++);
                v.timer += D.volleyGap;
            }
            if (v.queue.length === 0)
            {
                s.volley = null;
            }
        }

        // R5 회수 → ready
        for (const r of s.returns)
        {
            r.t -= dt;
            if (r.t <= 0)
            {
                const sl = s.slots.find((x) => x.uid === r.slotUid);
                if (sl !== undefined) sl.ready = Math.min(sl.count, sl.ready + 1);
            }
        }
        s.returns = s.returns.filter((r) => r.t > 0);

        moveBalls(dt);
        if (s.scene !== 'play') return; // 거인 처치 승리 등
        moveEnemies(dt);
        if (s.scene !== 'play') return;
        moveBoss(dt);
        if (s.scene !== 'play') return;
        crushUnderBoss();

        // R12 새 줄 · R23 거인
        if (s.boss === null)
        {
            if (s.stageElapsed >= D.stageTime)
            {
                spawnBoss();
            }
            else
            {
                const mul = s.elapsed < D.tutorialTime ? D.tutorialDescendMul : 1;
                s.rowTimer -= dt * mul;
                if (s.rowTimer <= 0)
                {
                    s.rowTimer += D.rowInterval(s.stage);
                    spawnRow();
                }
            }
        }
        settle();         // R12 (T-27) 새 줄 · 쪼개진 돌 · 밀림이 겹치지 않게
        shockwave();      // R42 — step 끝에 한 번
        crushUnderBoss(); // T-12
        if (s.hearts <= 0)
        {
            finish(false);
            return;
        }
        watchField();     // R43 · R44
        if (s.pendingLevelUps > 0)
        {
            openLevelUp();
        }
    }

    function moveBalls(dt)
    {
        const keep = [];
        for (const b of s.balls)
        {
            b.life += dt;
            const n = Math.max(1, Math.ceil((b.speed * dt) / (b.r * 0.75)));
            const h = dt / n;
            let gone = false;
            for (let k = 0; k < n && gone === false; ++k)
            {
                b.x += b.vx * h;
                b.y += b.vy * h;
                // R1 벽
                if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); fixVy(b); emit('wall', { x: 0, y: b.y, kind: b.kind }); }
                else if (b.x > D.fieldW - b.r) { b.x = D.fieldW - b.r; b.vx = -Math.abs(b.vx); fixVy(b); emit('wall', { x: D.fieldW, y: b.y, kind: b.kind }); }
                if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); fixVy(b); emit('wall', { x: b.x, y: 0, kind: b.kind }); }
                collide(b);
                if (s.scene !== 'play') return;
                // T-11: 돌 반사가 구슬을 벽 밖으로 밀 수 있다(벽 가 칸 돌) → 벽 안으로 되돌리고 vx 는 안쪽으로
                if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
                else if (b.x > D.fieldW - b.r) { b.x = D.fieldW - b.r; b.vx = -Math.abs(b.vx); }
                if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
                if (b.y > LY && b.vy > 0) gone = true; // R5
            }
            if (gone === true || b.life >= D.ballMaxLife)
            {
                recover(b);
            }
            else
            {
                keep.push(b);
            }
        }
        s.balls = keep;
        s.enemies = s.enemies.filter((e) => e.dead !== true);
    }

    function collide(b)
    {
        const list = targets();
        for (const id of [...b.pierced])
        {
            const e = list.find((o) => o.id === id);
            if (e === undefined || overlaps(b, e) === null) b.pierced.delete(id);
        }
        for (const e of list)
        {
            if (e.dead === true) continue;
            const o = overlaps(b, e);
            if (o === null) continue;
            if (b.pierced.has(e.id)) continue;
            // T-28: 아랫면 '막음'은 아래에서 올라오는(vy < 0) 구슬만 — 돌을 뚫고 아래로 빠져나가는 구슬은 막지 않는다
            const fromBelow = o.axis === 'y' && o.below === true && b.vy < 0;
            // R10 가시 · 뇌창: 뚫고 지나간다 (방패돌 아랫면 · 거인 방패도 일단 맞음 판정은 ballHit 이 함)
            if (b.pierceLeft > 0 && e.boss !== true && !(e.trait === 'shielded' && fromBelow))
            {
                --b.pierceLeft;
                b.pierced.add(e.id);
                ballHit(b, e, fromBelow);
                continue;
            }
            // R8 반사: 겹침이 작은 축
            if (o.axis === 'x')
            {
                if (o.left === true) { b.vx = -Math.abs(b.vx); b.x = e.x - b.r; }
                else { b.vx = Math.abs(b.vx); b.x = e.x + e.w + b.r; }
            }
            else if (o.below === true) { b.vy = Math.abs(b.vy); b.y = e.y + e.h + b.r; }
            else { b.vy = -Math.abs(b.vy); b.y = e.y - b.r; }
            fixVy(b);
            ballHit(b, e, fromBelow);
            break; // 한 서브스텝에 반사 하나
        }
    }

    function overlaps(b, e)
    {
        const cx = Math.max(e.x, Math.min(b.x, e.x + e.w));
        const cy = Math.max(e.y, Math.min(b.y, e.y + e.h));
        const dx = b.x - cx;
        const dy = b.y - cy;
        if (dx * dx + dy * dy >= b.r * b.r) return null;
        const penL = b.x + b.r - e.x;
        const penR = e.x + e.w - (b.x - b.r);
        const penT = b.y + b.r - e.y;
        const penB = e.y + e.h - (b.y - b.r);
        const px = Math.min(penL, penR);
        const py = Math.min(penT, penB);
        return { axis: px < py ? 'x' : 'y', left: penL < penR, below: penB < penT };
    }

    function tickStatus(e, dt)
    {
        e.age += dt;
        e.flash = Math.max(0, e.flash - dt * 20);
        if (e.burnT > 0)
        {
            const t = Math.min(dt, e.burnT);
            e.burnT -= dt;
            deal(e, e.burnDps * t, false, null); // 불은 껍질 무시
            if (e.burnT <= 0) e.burnDps = 0;
        }
        if (e.frostT > 0)
        {
            e.frostT -= dt;
            if (e.frostT <= 0) e.frostSlow = 1;
        }
    }

    function moveEnemies(dt)
    {
        const base = D.descendSpeed(s.stage) * (s.elapsed < D.tutorialTime ? D.tutorialDescendMul : 1);
        for (const e of s.enemies)
        {
            tickStatus(e, dt);
        }
        s.enemies = s.enemies.filter((e) => e.dead !== true);
        // 아래 돌부터 내린다. 같은 칸 위 돌은 아래 돌을 뚫지 않는다(서리 · 밀림이 줄을 막는다)
        const sorted = [...s.enemies].sort((a, b) => b.y - a.y);
        const done = [];
        for (const e of sorted)
        {
            let ny = e.y + base * e.frostSlow * dt;
            for (const f of done)
            {
                if (e.x < f.x + f.w - 1 && f.x < e.x + e.w - 1 && f.y >= e.y)
                {
                    // 아래 돌에 막힘. 1px 안쪽 스침(미끄럼돌이 옆에서 들어옴)은 위로 밀지 않고 멈추기만 한다 — 무쇠 밀림 같은 큰 겹침만 밀어 올린다
                    const cap = f.y - e.h;
                    if (cap >= e.y || e.y - cap > 1) ny = Math.min(ny, cap);
                    else ny = Math.min(ny, e.y);
                }
            }
            e.y = ny;
            if (e.trait === 'slider') // R13 미끄럼
            {
                const nx = e.x + e.dir * D.slideSpeed * dt;
                const hitWall = nx < 0 || nx + e.w > D.fieldW;
                const hitOther = s.enemies.some((o) => o !== e && o.dead !== true
                    && nx < o.x + o.w && o.x < nx + e.w && e.y < o.y + o.h - 1 && o.y < e.y + e.h - 1);
                if (hitWall || hitOther) e.dir = -e.dir;
                else e.x = nx;
            }
            done.push(e);
        }
        const keep = [];
        const touched = [];
        for (const e of s.enemies)
        {
            if (e.trait === 'gold' && e.age >= D.goldEscapeTime) // R13 황금돌 도망
            {
                emit('goldEscape', { x: center(e).x, y: center(e).y });
                continue;
            }
            if (e.y + e.h >= D.lineY) // R14
            {
                touched.push(e);
                continue;
            }
            keep.push(e);
        }
        s.enemies = keep;
        if (touched.length > 0) loseHeart(touched);
        if (s.hearts <= 0)
        {
            finish(false);
        }
    }

    function moveBoss(dt)
    {
        const b = s.boss;
        if (b === null) return;
        s.bossTime += dt;
        tickStatus(b, dt);
        if (s.boss === null || s.scene !== 'play') return;
        b.y += D.bossDescend * b.frostSlow * dt;
        if (b.stage === 1)
        {
            b.summonT += dt;
            if (b.summonT >= D.bossSummonEvery)
            {
                b.summonT -= D.bossSummonEvery;
                const cols = rollCols(D.fillChance(s.stage), colsOutsideBoss());
                const y = freeSpawnY(cols, D.hudTop - D.rowH);
                for (const col of cols)
                {
                    s.enemies.push(makeEnemy(col, y, 'armored', rollHp(false)));
                }
            }
        }
        else if (b.stage === 2)
        {
            b.x += b.dir * D.bossSlide * dt;
            if (b.x < 0) { b.x = 0; b.dir = 1; }
            if (b.x + b.w > D.fieldW) { b.x = D.fieldW - b.w; b.dir = -1; }
        }
        else
        {
            b.shieldAngle = (b.shieldAngle + D.bossShieldSpin * dt) % 360;
            if (b.hp < b.maxHp / 2)
            {
                b.splitT += dt;
                if (b.splitT >= D.bossSplitEvery)
                {
                    b.splitT -= D.bossSplitEvery;
                    const cols = colsOutsideBoss();
                    if (cols.length > 0)
                    {
                        const col = rng.pick(cols);
                        s.enemies.push(makeEnemy(col, freeSpawnY([col], D.hudTop - D.rowH), 'splitter', rollHp(false)));
                    }
                }
            }
        }
        // R24 (v1.3) 위험 띠에 들어오면 미리 알림 (그림 · 소리용)
        const inDanger = b.y + b.h > D.lineY - D.dangerZone;
        if (inDanger === true && b.warned !== true)
        {
            emit('bossWarn', { x: center(b).x, n: D.bossHitHearts });
        }
        b.warned = inDanger;
        if (b.y + b.h >= D.lineY) // R24 (v1.3) 거인이 경계선 → 하트 -bossHitHearts, 밀려 올라감 (즉사 없음)
        {
            const n = D.bossHitHearts ?? D.startHearts;
            const before = s.hearts;
            s.hearts = Math.max(0, s.hearts - n);
            s.lastHeartCause = 'boss';
            s.overTrait = null;
            s.overDuringBoss = true;
            ++s.bossCrashes;
            trigShock('boss'); // R42 (b)
            b.y -= D.bossKnockUp ?? 0;
            b.warned = false;
            const c = center(b);
            emit('bossCrash', { x: c.x, y: D.lineY, n, lost: before - s.hearts, stage: b.stage });
            emit('heart', { x: c.x, hearts: s.hearts, n: before - s.hearts, boss: true });
            if (s.hearts <= 0)
            {
                finish(false);
            }
        }
    }

    // ── step ────────────────────────────────────────
    const EMPTY = { aim: null, down: false, released: false, tap: null, pick: null, pause: false };

    function step(dt, input)
    {
        events = [];
        const inp = { ...EMPTY, ...(input ?? {}) };
        dt = Math.max(0, Math.min(dt, 0.1));

        if (inp.pause === true && SCENES_RUNNING.has(s.scene)) // R31
        {
            s.prevScene = s.scene;
            s.scene = 'paused';
            s.down = false;
            emit('pause');
            return;
        }
        switch (s.scene)
        {
        case 'title': // R30 첫 탭은 발사가 아니다
            if (inp.tap !== null || inp.released === true || inp.pick !== null)
            {
                s.scene = 'play';
                emit('start');
            }
            break;
        case 'paused':
            if (inp.tap !== null || inp.released === true || inp.pause === true)
            {
                s.scene = s.prevScene;
                emit('resume');
            }
            break;
        case 'levelup':
            s.cardT += dt;
            if (s.cardT >= D.cardLock)
            {
                if (inp.pick !== null && inp.pick >= 0 && inp.pick <= 2) choose(inp.pick);
                else if (inp.tap !== null)
                {
                    const i = cardAt(inp.tap);
                    if (i >= 0) choose(i);
                }
            }
            if (s.scene === 'levelup' && s.cardT >= D.cardTimeout) choose(1); // R22
            break;
        case 'play':
        {
            s.down = inp.down === true;
            const pt = inp.tap ?? inp.aim;
            if (pt !== null)
            {
                s.aimAngle = aimFrom(pt);
            }
            if (inp.released === true || inp.tap !== null)
            {
                tryFire();
            }
            simulate(dt);
            break;
        }
        case 'over':
            s.overT += dt;
            if (s.overT >= D.overLock && (inp.tap !== null || inp.released === true || inp.pick !== null))
            {
                const sd = nextSeed ?? (s.seed + 1);
                nextSeed = null;
                reset(sd, 'play');
                emit('start');
            }
            break;
        default:
            break;
        }
    }

    function state()
    {
        const danger = (e) => e.y + e.h > D.lineY - D.dangerZone;
        return {
            scene: s.scene,
            score: Math.round(s.score),
            level: s.level,
            alive: s.alive === true && s.scene !== 'over' && s.hearts > 0,
            elapsed: s.elapsed,
            stage: s.stage,
            hearts: s.hearts,
            xp: s.xp,
            xpNext: D.xpNext(s.level),
            slots: s.slots.map((sl) => ({ kind: sl.kind, lv: ballLv(sl.kind), count: sl.count, ready: sl.ready, evolved: isEvolved(sl.kind) })),
            balls: s.balls.map((b) => ({ id: b.id, kind: b.kind, x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, kills: b.kills })),
            bestCombo: s.bestCombo,
            bossTimes: s.bossTimes.slice(),
            overCause: s.overCause,
            overTrait: s.overCause === 'brick' ? s.overTrait : null,
            overDuringBoss: s.overCause === null || s.overCause === 'win' ? false : s.overDuringBoss,
            bossCrashes: s.bossCrashes,
            dangerCount: s.dangerCount,
            seenTraits: s.seenTraits.slice(),
            ready: totalReady(),
            enemies: s.enemies.map((e) => ({
                id: e.id, trait: e.trait, x: e.x, y: e.y, w: e.w, h: e.h, hp: Math.max(0, Math.ceil(e.hp)), maxHp: e.maxHp,
                burn: e.burnT > 0, frost: e.frostT > 0, dir: e.dir, small: e.small, danger: danger(e), flash: e.flash, age: e.age,
            })),
            cards: s.cards.map((c) => ({ ...c })),
            boss: s.boss === null ? null : {
                stage: s.boss.stage, x: s.boss.x, y: s.boss.y, w: s.boss.w, h: s.boss.h, hp: Math.max(0, Math.ceil(s.boss.hp)), maxHp: s.boss.maxHp,
                shieldAngle: s.boss.shieldAngle, burn: s.boss.burnT > 0, frost: s.boss.frostT > 0, flash: s.boss.flash,
                danger: s.boss.y + s.boss.h > D.lineY - D.dangerZone,
            },
            best: Math.max(best, Math.round(s.score)),
            newBest: s.newBest === true,
            aimAngle: s.aimAngle,
            down: s.down,
            firing: s.volley !== null,
            won: s.won,
            stageLeft: s.boss === null ? Math.max(0, D.stageTime - s.stageElapsed) : 0,
            bossTime: s.bossTime,
            cardT: s.cardT,
            cardLocked: s.scene === 'levelup' && s.cardT < D.cardLock,
            overT: s.overT,
            overLocked: s.scene === 'over' && s.overT < D.overLock,
            fired: s.fired,
            hint: s.scene === 'play' && s.fired === false && s.elapsed >= D.hintDelay,
            volleyUps: s.volleyUps,
            levelUps: s.levelUps,
            stats: { ...s.stats },
            cardRects: cardRects(),
            seed: s.seed,
            events: events.slice(),
        };
    }

    reset(seed, opts.skipTitle === true ? 'play' : 'title');

    return {
        step,
        state,
        events: () => events.slice(),
        reset: (sd = seed, scene = 'title') => { reset(sd, scene); },
        setNextSeed: (n) => { nextSeed = n; },
        setBest: (n) => { best = Math.max(best, n); },
        launcher: { x: LX, y: LY },
    };
}
