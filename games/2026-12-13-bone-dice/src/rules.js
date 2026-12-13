// 기능 : 주사위 점수 규칙 — 그림 없이 숫자만. 족보 찾기 · 점수 계산 · 면 새김 · 상점 뽑기
//   점수 = (족보 점 + 족보에 든 눈 합 + 부적 점) × (족보 배수 + 부적 · 면 배수) × 마지막 잔 곱

// 상자 면 순서(+x, -x, +y, -y, +z, -z)에 맞춘 보통 주사위 — 마주 보는 면의 합이 7
const START_PIPS = [3, 4, 1, 6, 2, 5];

export function newDie()
{
    return { faces: START_PIPS.map((pip) => ({ pip, mark: null })) };
}

// values: 주사위마다 눈(1~6). 맞는 족보마다 { id, idx(족보에 든 주사위) } 를 돌려준다
function matches(values)
{
    const byVal = new Map();
    values.forEach((v, i) => byVal.set(v, [...(byVal.get(v) ?? []), i]));
    const groups = [...byVal.entries()].sort((a, b) => b[1].length - a[1].length || b[0] - a[0]);
    const out = [];
    const all = values.map((_, i) => i);
    const top = groups[0][1];
    const highest = values.indexOf(Math.max(...values));
    out.push({ id: 'high', idx: [highest] });
    if (top.length >= 2) { out.push({ id: 'pair', idx: top.slice(0, 2) }); }
    if (top.length >= 3) { out.push({ id: 'triple', idx: top.slice(0, 3) }); }
    if (top.length >= 4) { out.push({ id: 'four', idx: top.slice(0, 4) }); }
    if (top.length >= 5) { out.push({ id: 'five', idx: all }); }
    if (groups.length >= 2 && top.length >= 2 && groups[1][1].length >= 2)
    {
        out.push({ id: 'twopair', idx: [...top.slice(0, 2), ...groups[1][1].slice(0, 2)] });
        if (top.length === 3)
        {
            out.push({ id: 'house', idx: all });
        }
    }
    for (const len of [5, 4])
    {
        for (let start = 1; start + len - 1 <= 6; ++start)
        {
            const run = [];
            for (let v = start; v < start + len; ++v)
            {
                if (byVal.has(v) === true) { run.push(byVal.get(v)[0]); }
            }
            if (run.length === len)
            {
                out.push({ id: len === 5 ? 'longrun' : 'smallrun', idx: run });
            }
        }
    }
    return out;
}

// 한 족보 후보의 점수. 단계(steps)는 적을 때 주사위마다 떠오르는 숫자 연출에 쓴다
function scoreOf(cand, values, faces, data, ctx)
{
    const pat = data.patterns.find((p) => p.id === cand.id);
    const has = (kind) => ctx.charms.filter((c) => c.kind === kind);
    const set = has('allDice').length > 0 ? values.map((_, i) => i) : cand.idx;
    let points = pat.base;
    let mult = (ctx.twist === 'pairDull' && (cand.id === 'pair' || cand.id === 'twopair')) ? 1 : pat.mult;
    let coins = 0;
    const steps = [];
    for (const i of set)
    {
        const v = values[i];
        const face = faces[i];
        let add = v;
        if ((ctx.twist === 'oddZero' && v % 2 === 1) || (ctx.twist === 'sixBan' && v === 6))
        {
            add = 0;
        }
        has('evenPoints').forEach((c) => { if (v % 2 === 0) { add += c.value; } });
        has('oddPoints').forEach((c) => { if (v % 2 === 1) { add += c.value; } });
        has('lowPoints').forEach((c) => { if (v <= 2) { add += c.value; } });
        let addMult = 0;
        has('sixMult').forEach((c) => { if (v === 6) { addMult += c.value; } });
        const row = face.mark !== null ? data.faces.find((f) => f.id === face.mark) : null;
        if (row !== null)
        {
            addMult += row.mult;
            coins += row.coins;
        }
        points += add;
        mult += addMult;
        steps.push({ i, add, addMult, coins: row?.coins ?? 0 });
    }
    has('patternMult').forEach((c) => { if (c.patterns.includes(cand.id) === true) { mult += c.value; } });
    if (ctx.rerollsUsed === 0)
    {
        has('noRerollMult').forEach((c) => { mult += c.value; });
    }
    let times = 1;
    if (ctx.isLast === true)
    {
        has('lastTimes').forEach((c) => { times *= c.value; });
    }
    return { id: pat.id, name: pat.name, base: pat.base, points, mult, times, coins, steps, total: points * mult * times };
}

// faces: 주사위마다 지금 위를 보는 면 { pip, mark }. 별 면(wild)은 1~6 을 다 넣어 보고 가장 큰 점수를 고른다
export function evaluate(faces, data, ctx)
{
    const wild = faces.map((f, i) => (f.mark !== null && data.faces.find((r) => r.id === f.mark)?.wild === true ? i : -1)).filter((i) => i >= 0);
    let best = null;
    const tries = 6 ** wild.length;
    for (let t = 0; t < tries; ++t)
    {
        const values = faces.map((f) => f.pip);
        let n = t;
        wild.forEach((i) => { values[i] = (n % 6) + 1; n = Math.floor(n / 6); });
        for (const cand of matches(values))
        {
            const s = scoreOf(cand, values, faces, data, ctx);
            if (best === null || s.total > best.total)
            {
                best = { ...s, values };
            }
        }
    }
    return best;
}

// 가장 낮은 눈의 새기지 않은 면에 새긴다. 새긴 { die, face } 를 돌려준다(없으면 null)
export function carve(dice, row)
{
    let pick = null;
    dice.forEach((d, di) => d.faces.forEach((f, fi) =>
    {
        if (f.mark === null && (pick === null || f.pip < dice[pick.die].faces[pick.face].pip))
        {
            pick = { die: di, face: fi };
        }
    }));
    if (pick !== null)
    {
        const f = dice[pick.die].faces[pick.face];
        f.mark = row.id;
        f.pip = Math.min(6, f.pip + row.raise);
    }
    return pick;
}

// 상점 칸 — 부적과 면 새김을 섞어 slots 개. 가진 부적은 다시 나오지 않는다
export function shopOffers(data, owned, rng)
{
    const pool = [
        ...data.charms.filter((c) => owned.includes(c.id) === false).map((c) => ({ type: 'charm', row: c })),
        ...data.faces.map((f) => ({ type: 'face', row: f })),
    ];
    const out = [];
    while (out.length < data.rules.shopSlots && pool.length > 0)
    {
        out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    }
    return out;
}

// 테이블마다 규칙 — random 은 겹치지 않게 뽑는다
export function planTwists(data, rng)
{
    const pool = data.twists.filter((t) => t.id !== 'none' && t.id !== 'boss').map((t) => t.id);
    return data.tables.map((t) =>
    {
        if (t.twist !== 'random') { return t.twist; }
        return pool.length > 0 ? pool.splice(Math.floor(rng() * pool.length), 1)[0] : 'none';
    });
}
