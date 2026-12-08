// 기능 : 튕김 산성 봇 시뮬레이션 — 규칙 코어로 봇별 여러 판을 돌려 길이 · 승률 · 점수 · 첫 레벨업 · 단계 도달을 낸다.
// 쓰는 법: node team/sim/run.mjs [판 수=40] [봇들=good,bottom,topAny,sloppy,random] [덮어쓰기 JSON]
//   예: node team/sim/run.mjs 40 good,random '{"ballMaxLife":6}'
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';
import { makeRng } from '../../src/core/rng.js';
import { BOTS } from './bots.mjs';

const DT = 1 / 30;
const LIMIT = 15 * 60; // 15분 넘으면 끊는다

export function playOne(D, botName, seed)
{
    const bot = BOTS[botName];
    const g = createGame(D, seed, { skipTitle: true });
    const rng = makeRng(seed * 7919 + 13);
    let wait = 0.5;
    let stageAt = { 1: 0 };
    let bossAt = {};
    let st = g.state();
    let realT = 0;
    while (st.scene !== 'over' && st.elapsed < LIMIT)
    {
        realT += DT;
        let input = {};
        if (st.scene === 'levelup')
        {
            if (st.cardLocked === false) input = { pick: bot.pick(st, rng, D) };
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
        if (stageAt[st.stage] === undefined) stageAt[st.stage] = st.elapsed;
        if (st.boss !== null && bossAt[st.boss.stage] === undefined) bossAt[st.boss.stage] = st.elapsed;
    }
    return {
        len: st.elapsed, won: st.won, score: st.score, level: st.level, stage: st.stage,
        firstLv: st.stats.firstLevelUpAt, bossAt, stageAt, hearts: st.hearts,
        slots: st.slots.map((s) => `${s.kind}${s.evolved ? '' : s.lv}`).join(' '),
        bossReached: Object.keys(bossAt).length,
    };
}

const q = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
const med = (a) => q(a, 0.5);
const pct = (n, d) => `${Math.round((100 * n) / d)}%`;

export function summarize(name, rs)
{
    const lens = rs.map((r) => r.len / 60);
    const fl = rs.map((r) => r.firstLv ?? 999);
    const byStage = [1, 2, 3].map((s) => rs.filter((r) => r.stage >= s).length);
    const killed = [1, 2, 3].map((s) => rs.filter((r) => (r.stage > s) || (s === 3 && r.won)).length);
    const losses = rs.filter((r) => !r.won).map((r) => r.len / 60);
    return {
        bot: name, n: rs.length,
        lenMed: med(lens).toFixed(2), p10: q(lens, 0.1).toFixed(2), p90: q(lens, 0.9).toFixed(2),
        under1: pct(rs.filter((r) => r.len < 60).length, rs.length),
        win: pct(rs.filter((r) => r.won).length, rs.length),
        lossLenMed: losses.length ? med(losses).toFixed(2) : '-',
        scoreMed: med(rs.map((r) => r.score)), scoreP10: q(rs.map((r) => r.score), 0.1), scoreP90: q(rs.map((r) => r.score), 0.9),
        firstLvMed: med(fl).toFixed(1), firstLvP90: q(fl, 0.9).toFixed(1), firstLvOver30: pct(fl.filter((x) => x > 30).length, rs.length),
        reach: byStage.map((n) => pct(n, rs.length)).join('/'),
        bossKill: killed.map((n) => pct(n, rs.length)).join('/'),
        levelMed: med(rs.map((r) => r.level)),
        bossFight: [1, 2, 3].map((k) => { const d = rs.filter((r) => r.bossAt[k] !== undefined && (r.stageAt[k + 1] !== undefined || (k === 3 && r.won))).map((r) => (k === 3 ? r.len : r.stageAt[k + 1]) - r.bossAt[k]); return d.length ? Math.round(med(d)) : '-'; }).join('/'),
    };
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const n = Number(process.argv[2] ?? 40);
    const bots = (process.argv[3] ?? 'good,bottom,topAny,sloppy,random').split(',');
    const over = JSON.parse(process.argv[4] ?? '{}');
    const D = { ...DATA, ...over };
    // byStage 표는 {1:..,2:..,3:..} 객체로 덮어쓸 수 있다
    for (const k of ['rowInterval', 'fillChance', 'descendSpeed'])
    {
        if (over[k] !== undefined && typeof over[k] === 'object') { const t = over[k]; D[k] = (s) => t[Math.min(3, Math.max(1, s | 0))]; }
    }
    const rows = [];
    for (const b of bots)
    {
        const rs = [];
        for (let i = 0; i < n; ++i) rs.push(playOne(D, b, 1000 + i));
        rows.push(summarize(b, rs));
        if (process.env.VERBOSE) for (const r of rs) console.error(b, JSON.stringify(r));
    }
    if (process.env.TABLE) console.table(rows);
    else for (const r of rows) console.log(`${r.bot.padEnd(7)} n${r.n} len ${r.lenMed} (${r.p10}-${r.p90}) <1m ${r.under1} win ${r.win} lossLen ${r.lossLenMed} score ${r.scoreMed} (${r.scoreP10}-${r.scoreP90}) 1stLv ${r.firstLvMed}/${r.firstLvP90} >30 ${r.firstLvOver30} reach ${r.reach} boss ${r.bossKill} lv ${r.levelMed} bossSec ${r.bossFight}`);
}
