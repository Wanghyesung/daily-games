// 기능 : 튕김 산성 점수 숫자(R27 · R35 · R36 · R26 승리 보너스) 맞추기 — 판을 한 번 돌려 부숨 기록을 모으고, 점수 숫자만 바꿔 다시 셈한다.
// 점수 숫자(comboStep · comboMax · bossParTime · bossTimeBonus · heartBonus · timeBonus · parTime · bossScore)는 판 흐름(승패 · 길이 · 경험치)을 바꾸지 않으므로
// 판을 다시 돌리지 않고 기록만으로 다시 셈할 수 있다. 첫 줄은 지금 data.js 로 다시 셈한 값이 코어 점수와 같은지 확인한다.
// (SEED0=2000 이면 시드 2000부터 — 맞춘 값을 다른 시드로 확인할 때)
// 쓰는 법: node team/sim/score.mjs [판 수=60] [봇들] ['후보 JSON 배열' — 각 원소는 DATA 덮어쓰기]
//   예: node team/sim/score.mjs 60 good,bottom,topAny '[{"comboStep":1,"comboMax":6}]'
//   나눠 돌리기: DUMP=/tmp/good.json node team/sim/score.mjs 60 good  → LOAD=/tmp/good.json,/tmp/bottom.json node team/sim/score.mjs 0 x '[...]'
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';
import { makeRng } from '../../src/core/rng.js';
import { BOTS } from './bots.mjs';

const DT = 1 / 30;
const LIMIT = 15 * 60;

export function record(D, botName, seed)
{
    const bot = BOTS[botName];
    const g = createGame(D, seed, { skipTitle: true });
    const rng = makeRng(seed * 7919 + 13);
    let wait = 0.5;
    let st = g.state();
    const kills = [];      // [base(maxHp × 아슬아슬), k(그 구슬의 몇 번째 부숨, 0 = 구슬 아님)]
    const bosses = [];     // [stage, t]
    let pouches = 0;
    while (st.scene !== 'over' && st.elapsed < LIMIT)
    {
        let input = {};
        if (st.scene === 'levelup')
        {
            if (st.cardLocked === false)
            {
                const i = bot.pick(st, rng, D);
                if (st.cards[i] !== undefined && st.cards[i].type === 'pouch') ++pouches;
                input = { pick: i };
            }
        }
        else if (st.scene === 'play')
        {
            wait -= DT;
            if (wait <= 0 && st.ready > 0 && st.firing === false)
            {
                input = { tap: bot.aim(st, rng, D) };
                wait = bot.delay + rng() * bot.jitter;
            }
        }
        g.step(DT, input);
        st = g.state();
        for (const ev of st.events)
        {
            if (ev.type === 'kill') kills.push([ev.maxHp * (ev.danger === true ? D.dangerMul : 1), ev.kills]);
            else if (ev.type === 'bossKill') bosses.push([ev.stage, ev.time]);
        }
    }
    return { bot: botName, seed, won: st.won, len: st.elapsed, hearts: st.hearts, score: st.score, kills, bosses, pouches, bestCombo: st.bestCombo };
}

// 기록 하나를 점수 숫자 D 로 다시 셈한다 → { total, base, combo, fast, boss, win, pouch }
export function rescore(r, D)
{
    let base = 0;
    let combo = 0;
    for (const [b, k] of r.kills)
    {
        const plain = Math.round(b);
        const mul = k > 0 ? Math.min(1 + D.comboStep * (k - 1), D.comboMax) : 1;
        const pts = Math.round(b * mul);
        base += plain;
        combo += pts - plain;
    }
    let boss = 0;
    let fast = 0;
    for (const [stage, t] of r.bosses)
    {
        boss += D.bossScore[stage];
        fast += Math.round(Math.max(0, D.bossParTime[stage] - t) * D.bossTimeBonus);
    }
    let win = 0;
    if (r.won === true)
    {
        win += r.hearts * D.heartBonus;
        const left = D.parTime - r.len;
        if (left > 0) win += Math.round(left * D.timeBonus);
    }
    const pouch = r.pouches * D.pouchScore;
    return { total: base + combo + boss + fast + win + pouch, base, combo, fast, boss, win, pouch };
}

const q = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN; };
const med = (a) => q(a, 0.5);

export function report(recs, D, label)
{
    const bots = [...new Set(recs.map((r) => r.bot))];
    const rows = {};
    for (const b of bots)
    {
        const rs = recs.filter((r) => r.bot === b);
        const wins = rs.filter((r) => r.won);
        const sc = rs.map((r) => rescore(r, D));
        const ws = wins.map((r) => rescore(r, D));
        rows[b] = {
            n: rs.length, win: Math.round((100 * wins.length) / rs.length),
            all: med(sc.map((x) => x.total)), allP10: q(sc.map((x) => x.total), 0.1), allP90: q(sc.map((x) => x.total), 0.9),
            winMed: med(ws.map((x) => x.total)), winP10: q(ws.map((x) => x.total), 0.1), winP90: q(ws.map((x) => x.total), 0.9),
            // 실력 몫 = (연쇄 + 빠른 처치) / 총점, 이긴 판 중앙값
            skill: med(ws.map((x) => (x.combo + x.fast) / x.total)),
            comboShare: med(ws.map((x) => x.combo / x.total)), fastShare: med(ws.map((x) => x.fast / x.total)),
            winShare: med(ws.map((x) => x.win / x.total)),
            bestCombo: med(rs.map((r) => r.bestCombo)),
            bossT: [1, 2, 3].map((s) => { const t = rs.flatMap((r) => r.bosses.filter(([st]) => st === s).map(([, x]) => x)); return t.length ? med(t).toFixed(1) : '-'; }).join('/'),
        };
    }
    const g = rows.good;
    const others = bots.filter((b) => b !== 'good' && b !== 'sloppy' && b !== 'random');
    const ratio = g === undefined ? {} : Object.fromEntries(others.map((b) => [b, (g.winMed / rows[b].winMed).toFixed(2)]));
    return { label, rows, ratio };
}

function print(rep)
{
    console.log(`== ${rep.label}  ratio(win med good/x) ${JSON.stringify(rep.ratio)}`);
    for (const [b, r] of Object.entries(rep.rows))
    {
        const pc = (x) => (Number.isNaN(x) ? '-' : `${Math.round(100 * x)}%`);
        console.log(`${b.padEnd(7)} n${r.n} win ${r.win}% all ${r.all} (${r.allP10}-${r.allP90}) winMed ${r.winMed} (${r.winP10}-${r.winP90}) skill ${pc(r.skill)} [combo ${pc(r.comboShare)} fast ${pc(r.fastShare)}] winBonus ${pc(r.winShare)} bestCombo ${r.bestCombo} bossT ${r.bossT}`);
    }
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const n = Number(process.argv[2] ?? 60);
    const bots = (process.argv[3] ?? 'good,bottom,topAny,sloppy,random').split(',');
    const cands = JSON.parse(process.argv[4] ?? '[]');
    const fs = await import('node:fs');
    const recs = [];
    // LOAD=a.json,b.json 이면 판을 돌리지 않고 저장된 기록(DUMP 로 만든 것)을 읽는다
    if (process.env.LOAD) for (const f of process.env.LOAD.split(',')) recs.push(...JSON.parse(fs.readFileSync(f, 'utf8')));
    else for (const b of bots) for (let i = 0; i < n; ++i) recs.push(record(DATA, b, Number(process.env.SEED0 ?? 1000) + i));
    // 확인: 지금 data.js 로 다시 셈한 값 = 코어 점수
    const bad = recs.filter((r) => rescore(r, DATA).total !== r.score).length;
    console.log(`rescore 불일치 ${bad} / ${recs.length}`);
    print(report(recs, DATA, 'data.js'));
    for (const c of cands) print(report(recs, { ...DATA, ...c }, JSON.stringify(c)));
    if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(recs));
}
