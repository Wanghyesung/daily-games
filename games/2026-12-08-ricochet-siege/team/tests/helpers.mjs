// 기능 : QA 테스트 공용 도구 — 코어를 seed 고정으로 돌리는 봇 · 기록기. 기대값은 여기서 만들지 않는다(기획서 · data.js 로만).
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';

export { DATA };
export const DT = 1 / 60;
export const COLW = DATA.fieldW / DATA.cols;
export const LX = DATA.fieldW / 2;
export const LY = DATA.launcherY;

export function newGame(seed = 1, opts = {})
{
    return createGame(DATA, seed, { skipTitle: true, best: 0, ...opts });
}

// 가장 아래(경계선에 가까운) 돌 또는 거인의 가운데
export function lowestTarget(st)
{
    let best = null;
    for (const e of st.enemies)
    {
        if (best === null || e.y + e.h > best.y + best.h)
        {
            best = e;
        }
    }
    if (st.boss !== null && (best === null || st.boss.y + st.boss.h > best.y + best.h - 60))
    {
        best = st.boss;
    }
    return best === null ? null : { x: best.x + best.w / 2, y: best.y + best.h / 2 };
}

// 카드 고르기 기본: 진화 > 새 구슬 > 강화 > 그 밖 (pref 로 바꿀 수 있다)
export function defaultPick(cards)
{
    const order = ['evolve', 'new', 'up', 'repair', 'volley', 'pouch'];
    let bi = 0;
    let br = 99;
    cards.forEach((c, i) =>
    {
        const r = order.indexOf(c.type);
        const rr = r < 0 ? 50 : r;
        if (rr < br)
        {
            br = rr;
            bi = i;
        }
    });
    return bi;
}

// 봇 한 step 의 입력: 레벨업이면 고르고, play 면 가장 아래 돌을 쏜다
export function botInput(st, pick = defaultPick, opts = {})
{
    if (st.scene === 'levelup')
    {
        if (st.cardLocked === true || opts.noPick === true)
        {
            return {};
        }
        return { pick: pick(st.cards, st) };
    }
    if (st.scene === 'play' && opts.noFire !== true && st.ready > 0 && st.firing === false)
    {
        const t = lowestTarget(st);
        if (t !== null)
        {
            return { tap: t };
        }
    }
    return {};
}

// sec 초(호출 수 = sec/DT) 동안 돌린다. 매 step 마다 onStep(prev, cur, events, i) 를 부른다.
// inputFn(st) 가 입력을 낸다. stopWhen(st) 이 true 면 멈춘다.
export function run(g, sec, inputFn = () => ({}), onStep = null, stopWhen = null)
{
    const n = Math.round(sec / DT);
    let prev = g.state();
    for (let i = 0; i < n; ++i)
    {
        g.step(DT, inputFn(prev) || {});
        const cur = g.state();
        if (onStep !== null)
        {
            onStep(prev, cur, cur.events, i);
        }
        prev = cur;
        if (stopWhen !== null && stopWhen(cur) === true)
        {
            break;
        }
    }
    return prev;
}

// 기획서 R10 · R11 · R40 의 구슬 종류 (기대값은 design.md 에서 — 코어 목록을 가져오지 않는다)
export const BASIC = ['stone', 'ember', 'frost', 'spark', 'thorn', 'iron'];
export const EVO_FROM = { steam: ['ember', 'frost'], lance: ['spark', 'thorn'], meteor: ['iron', 'ember'], pillar: ['frost', 'iron'] };
export const EVOLVED = Object.keys(EVO_FROM);
// R13 · R41 성질이 열리는 단계
export const TRAIT_FROM = { plain: 1, armored: 1, gold: 1, splitter: 2, slider: 2, keystone: 2, shielded: 3 };

// 진화 조건(R11)이 맞는 진화 종류
export function evoReady(slots)
{
    const lvOf = (k) => slots.find((s) => s.kind === k)?.lv ?? 0;
    return EVOLVED.filter((k) => EVO_FROM[k].every((m) => lvOf(m) >= DATA.mergeLevel)); // R11 은 이미 가진 진화를 빼지 않는다
}

export const ctr = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });

export function near(a, b, eps = 1e-6)
{
    return Math.abs(a - b) <= eps;
}

export function comboMul(kills)
{
    return Math.min(1 + DATA.comboStep * (kills - 1), DATA.comboMax);
}

export function xpFor(maxHp)
{
    return Math.max(1, Math.round(DATA.xpPerKill * maxHp ** DATA.xpHpPow));
}

// R41 (v1.4): 심지 금 피해 = max(keystoneDmg, ceil(maxHp × keystoneRatio))
export function keyDmg(e)
{
    return Math.max(DATA.keystoneDmg, Math.ceil(e.maxHp * DATA.keystoneRatio));
}

// R42 · R43: 아랫변이 위험 띠 안(> lineY - dangerZone)인 일반 돌 (state().enemies 에는 거인이 없다)
export function inDanger(e)
{
    return e.y + e.h > DATA.lineY - DATA.dangerZone;
}

// R44: 알림을 내는 성질 (이끼 plain 은 빼고)
export const NOTICE_TRAITS = ['armored', 'splitter', 'slider', 'shielded', 'gold', 'keystone'];

// R38 (v1.4) 힌트 표 — design.md 표를 위에서부터 그대로 옮김 (코어 hint.js 를 보지 않고 만든 기대값)
export const HINT_TABLE = [
    ['bossTwice', (s) => s.overCause === 'boss' && s.bossCrashes >= 2],
    ['boss', (s) => s.overCause === 'boss'],
    ['brickBoss', (s) => s.overCause === 'brick' && s.overDuringBoss === true],
    ['shielded', (s) => s.overCause === 'brick' && s.overTrait === 'shielded'],
    ['splitter', (s) => s.overCause === 'brick' && s.overTrait === 'splitter'],
    ['slider', (s) => s.overCause === 'brick' && s.overTrait === 'slider'],
    ['armored', (s) => s.overCause === 'brick' && s.overTrait === 'armored'],
    ['keystone', (s) => s.overCause === 'brick' && s.stage >= 2],
    ['bottom', (s) => s.overCause === 'brick'],
];
export function designHint(s)
{
    for (const [id, f] of HINT_TABLE) if (f(s)) return id;
    return null;
}
