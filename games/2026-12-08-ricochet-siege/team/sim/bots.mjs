// 기능 : 튕김 산성 봇 — 규칙 코어(createGame)를 그대로 돌리는 조준 · 카드 고르기 봇들. 밸런스팀 시뮬레이션용.
// 봇은 state() 만 보고 input 을 낸다(코어 내부를 건드리지 않는다).

const LX = 180;

// 조준점 헬퍼: 투석대에서 (x, y) 방향
const pt = (x, y) => ({ x, y });

function lowest(st)
{
    let best = null;
    for (const e of st.enemies)
    {
        if (best === null || e.y + e.h > best.y + best.h) best = e;
    }
    return best;
}

// ── 카드 고르기 ─────────────────────────────────
export function pickRandom(st, rng)
{
    return Math.floor(rng() * st.cards.length);
}

// 잘하는: 진화 > 하트 위급 수리 > 새 구슬(칸 남을 때) > 발 수 > 진화 재료 강화 > 아무 강화 > 수리 > 주머니
export function pickSmart(st)
{
    const owned = new Set(st.slots.map((s) => s.kind));
    const pairs = { ember: 'frost', frost: 'ember', spark: 'thorn', thorn: 'spark', iron: 'ember' };
    const score = (c) =>
    {
        switch (c.type)
        {
        case 'evolve': return 100;
        case 'repair': return st.hearts <= 2 ? 90 : 10;
        case 'new':
        {
            const mate = pairs[c.kind];
            return 60 + (mate !== undefined && owned.has(mate) ? 10 : 0);
        }
        case 'volley': return 55;
        case 'up':
        {
            const mate = pairs[c.kind];
            const pairBonus = mate !== undefined && owned.has(mate) && c.lv <= 3 ? 20 : 0;
            return 30 + pairBonus + (c.kind === 'stone' ? -15 : 0);
        }
        default: return 0;
        }
    };
    let bi = 0;
    for (let i = 1; i < st.cards.length; ++i)
    {
        if (score(st.cards[i]) > score(st.cards[bi])) bi = i;
    }
    return bi;
}

// ── 조준 ────────────────────────────────────────
// 맨 아래 돌 가운데
export function aimBottom(st)
{
    const e = lowest(st);
    if (st.boss !== null && (e === null || st.boss.y + st.boss.h > e.y + e.h)) return pt(st.boss.x + st.boss.w / 2, st.boss.y + st.boss.h / 2);
    if (e === null) return pt(LX, 100);
    return pt(e.x + e.w / 2, e.y + e.h / 2);
}

// 위쪽 아무 데나 (개발팀이 찾은 봇): x 무작위, y 0~120
export function aimTopAny(st, rng)
{
    return pt(20 + rng() * 320, rng() * 120);
}

// 무작위 각도
export function aimRandom(st, rng)
{
    return pt(rng() * 360, rng() * 560);
}

// 대충: 아무 돌이나 하나 골라 그 근처(±25px 흔들림)
export function aimSloppy(st, rng)
{
    const list = st.enemies;
    if (st.boss !== null && rng() < 0.5) return pt(st.boss.x + st.boss.w / 2 + (rng() - 0.5) * 50, st.boss.y + st.boss.h / 2);
    if (list.length === 0) return pt(LX, 100);
    const e = list[Math.floor(rng() * list.length)];
    return pt(e.x + e.w / 2 + (rng() - 0.5) * 50, e.y + e.h / 2 + (rng() - 0.5) * 50);
}

// 잘하는: 위험한 돌(경계선 140px 안)이 있으면 그것, 없으면 맨 아래 줄의 틈(빈칸) 너머 위쪽 — 뒤로 돌아 들어가는 샷.
// 방패돌이 맨 아래면 벽 튕김(옆벽을 겨눔)으로 위로 보낸다.
export function aimGood(st, rng, D)
{
    const danger = st.enemies.filter((e) => e.y + e.h > D.lineY - 140);
    if (danger.length > 0)
    {
        const e = danger.reduce((a, b) => (b.y + b.h > a.y + a.h ? b : a));
        if (e.trait === 'shielded') return pt(e.x + e.w / 2 < LX ? 0 : 360, e.y - 60);
        return pt(e.x + e.w / 2, e.y + e.h / 2);
    }
    if (st.boss !== null) return pt(st.boss.x + st.boss.w / 2, st.boss.y + st.boss.h / 2);
    // 틈 찾기: 가장 아래 돌 줄 높이에서 빈 칸
    const e0 = lowest(st);
    if (e0 === null) return pt(LX, 100);
    const C = D.fieldW / D.cols;
    const rowY = e0.y;
    const busy = new Set(st.enemies.filter((e) => Math.abs(e.y - rowY) < D.rowH * 0.9).map((e) => Math.round(e.x / C)));
    const free = [...Array(D.cols).keys()].filter((c) => busy.has(c) === false);
    if (free.length === 0) return pt(e0.x + e0.w / 2, e0.y + e0.h / 2);
    const c = free[Math.floor(rng() * free.length)];
    return pt(c * C + C / 2, rowY + D.rowH / 2);
}

// 틈 기둥 (T-05 확인용): 위험 돌 · 거인은 잘하는 봇처럼, 그 밖엔 돌이 가장 적은 기둥의 맨 위 돌 바로 위를 겨눈다(돌 더미 위로 넣어 연쇄 노리기)
export function aimColumn(st, rng, D)
{
    const danger = st.enemies.filter((e) => e.y + e.h > D.lineY - 140);
    if (danger.length > 0 || st.boss !== null || st.enemies.length === 0) return aimGood(st, rng, D);
    const C = D.fieldW / D.cols;
    const cnt = new Array(D.cols).fill(0);
    let top = 999;
    for (const e of st.enemies)
    {
        cnt[Math.min(D.cols - 1, Math.round(e.x / C))] += 1;
        top = Math.min(top, e.y);
    }
    const m = Math.min(...cnt);
    const cs = cnt.map((n, i) => [n, i]).filter(([n]) => n === m).map(([, i]) => i);
    const c = cs[Math.floor(rng() * cs.length)];
    return pt(c * C + C / 2, Math.max(5, top - 15));
}

// ── v1.3 (T-17) 새 봇 ───────────────────────────
// 가운데만 고르기: cardTimeout 처럼 카드를 늘 가운데(1번)로. R20 특별 카드 자리 seed 난수 확인용
export function pickCenter(st)
{
    return Math.min(1, st.cards.length - 1);
}

// 같은 각도 반복: 판 내내 한 점(투석대 오른쪽 위)만 겨눈다. 3단계 '갈기' 확인용 (R41 심지돌 봇과 비교)
// (v1.3 시뮬 뒤) 판 처음부터 한 점만 겨누면 1단계 30초에 진다(40판 모두) → 3단계를 못 봐 ④ 비교가 안 된다.
// 그래서 'same' 은 1 · 2단계는 잘하는 봇처럼 하고, 3단계에 들어서면 판 끝까지 한 점(SAME_PT)만 겨눈다. 처음부터 한 점은 'sameAll'.
export function aimSameAngle()
{
    return pt(SAME_PT.x, SAME_PT.y);
}
export const SAME_PT = { x: Number(process.env.SAME_X ?? LX + 90), y: Number(process.env.SAME_Y ?? 60) }; // SAME_X · SAME_Y 로 바꿔 가장 센 한 점을 찾는다
export function aimSame3(st, rng, D)
{
    if (st.stage < 3) return aimGood(st, rng, D);
    return pt(SAME_PT.x, SAME_PT.y);
}

// 심지돌 노리기: 위험 돌 · 거인은 잘하는 봇처럼, 그 밖엔 심지돌(trait 'keystone' 또는 keystone: true)이 있으면 가장 아래 심지돌
export function aimKeystone(st, rng, D)
{
    const danger = st.enemies.filter((e) => e.y + e.h > D.lineY - 140);
    if (danger.length > 0 || st.boss !== null) return aimGood(st, rng, D);
    const ks = st.enemies.filter((e) => e.trait === 'keystone' || e.keystone === true);
    if (ks.length === 0) return aimGood(st, rng, D);
    const e = ks.reduce((a, b) => (b.y > a.y ? b : a));
    return pt(e.x + e.w / 2, e.y + e.h / 2);
}

// 3단계 같은 각도 + 위험 돌 · 거인은 잘하는 봇처럼 — 'keystone' 봇과 "심지돌 대신 한 점 갈기" 만 다르다(④ 공정 비교)
export function aimSame3Safe(st, rng, D)
{
    if (st.stage < 3) return aimGood(st, rng, D);
    const danger = st.enemies.filter((e) => e.y + e.h > D.lineY - 140);
    if (danger.length > 0 || st.boss !== null) return aimGood(st, rng, D);
    return pt(SAME_PT.x, SAME_PT.y);
}

export const BOTS = {
    good:   { aim: aimGood,    pick: pickSmart,  delay: 0.25, jitter: 0.1 },
    bottom: { aim: aimBottom,  pick: pickSmart,  delay: 0.3,  jitter: 0.1 },
    topAny: { aim: aimTopAny,  pick: pickSmart,  delay: 0.3,  jitter: 0.1 },
    sloppy: { aim: aimSloppy,  pick: pickRandom, delay: 1.2,  jitter: 0.8 },
    random: { aim: aimRandom,  pick: pickRandom, delay: 1.5,  jitter: 1.0 },
    gapcol: { aim: aimColumn,  pick: pickSmart,  delay: 0.25, jitter: 0.1 },
    center: { aim: aimGood,    pick: pickCenter, delay: 0.25, jitter: 0.1 },   // 잘하는 조준 + 가운데 카드만 (T-17 ③)
    same:   { aim: aimSame3, pick: pickSmart, delay: 0.25, jitter: 0.1 },      // 3단계부터 같은 각도 반복 (T-17 ④)
    sameSafe: { aim: aimSame3Safe, pick: pickSmart, delay: 0.25, jitter: 0.1 }, // 3단계 같은 각도, 위험 · 거인만 잘하는 봇처럼
    sameAll: { aim: aimSameAngle, pick: pickSmart, delay: 0.25, jitter: 0.1 }, // 판 처음부터 같은 각도 (1단계 30초에 짐)
    keystone: { aim: aimKeystone, pick: pickSmart, delay: 0.25, jitter: 0.1 }, // 심지돌 노리기 (T-17 ④)
};
