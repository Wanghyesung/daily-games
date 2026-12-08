// 기능 : 튕김 산성 v1.4 (T-30) 완료 조건 ①~⑥ 재기 — 규칙 코어로 봇마다 여러 판을 돌려 조건별 숫자를 낸다.
// ① 승률 · 이긴 판 남은 하트 중앙값 ② 승률 ③ 진 판 중 3단계(셋째 거인전 포함)에서 진 비율
// ④ 돌로 진 판 중 "하트 5+ → 0 이 10초 안" 비율 ⑤ 3단계에서 잃은 하트 중앙값(keystone vs sameSafe)
// ⑥ 판 길이 · 첫 레벨업 · 이긴 판 점수 · 연쇄 몫 · 1단계 하트 잃은 판 · 충격파 · 경고 횟수
// 쓰는 법: node team/sim/v14.mjs [판 수=40] [봇들] [덮어쓰기 JSON]   (SEED0=2000 이면 시드 2000부터)
//          sh team/sim/par14.sh <판 수> '<덮어쓰기 JSON>' [봇들]  (봇마다 프로세스 하나)
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';
import { makeRng } from '../../src/core/rng.js';
import { BOTS } from './bots.mjs';

const DT = 1 / 30;
const LIMIT = 15 * 60;

export function playV14(D, botName, seed)
{
    const bot = BOTS[botName];
    const g = createGame(D, seed, { skipTitle: true });
    const rng = makeRng(seed * 7919 + 13);
    let wait = 0.5;
    let st = g.state();
    let firstBossAt = null;
    let s1HeartLost = false;
    let heartsPrev = st.hearts;
    let last5 = 0;              // 하트가 5개 이상이던 마지막 elapsed
    let s3Lost = 0;             // 3단계에서 잃은 하트
    let shocks = 0;
    let warns = 0;
    const bossT = [0, 0, 0];   // 단계별 거인이 마당에 있던 시간 (초)
    let crashes = 0;
    let s1Min = 999;           // (T-34) 1단계 20~90초 play 중 마당 돌 수 최소
    let s1LastDanger = 20;     // (T-34) 위험 띠에 돌이 있던 마지막 elapsed (20초부터 셈)
    let s1Gap = 0;             // (T-34) 20~90초 중 위험 띠가 빈 가장 긴 사이 (초)
    while (st.scene !== 'over' && st.elapsed < LIMIT)
    {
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
        for (const ev of st.events)
        {
            if (ev.type === 'heart' && ev.boss !== true && firstBossAt === null) s1HeartLost = true;
            else if (ev.type === 'shock') ++shocks;
            else if (ev.type === 'dangerWarn') ++warns;
            else if (ev.type === 'bossCrash') ++crashes;
        }
        if (st.hearts < heartsPrev && st.stage >= 3) s3Lost += heartsPrev - st.hearts;
        if (st.hearts >= 5) last5 = st.elapsed;
        if (firstBossAt === null && st.boss !== null) firstBossAt = st.elapsed;
        if (st.scene === 'play' && st.stage === 1 && st.elapsed >= 20 && st.elapsed <= 90)
        {
            s1Min = Math.min(s1Min, st.enemies.length);
            if (st.enemies.some((e) => e.y + e.h > D.lineY - D.dangerZone)) s1LastDanger = st.elapsed;
            s1Gap = Math.max(s1Gap, st.elapsed - s1LastDanger);
        }
        if (st.boss !== null && st.scene === 'play') bossT[Math.min(3, st.stage) - 1] += DT;
        heartsPrev = st.hearts;
    }
    const s = st.stats ?? {};
    const cause = st.overCause ?? (st.scene === 'over' ? '?' : 'limit');
    return {
        bot: botName, seed, len: st.elapsed, won: st.won === true, score: st.score, level: st.level, stage: st.stage,
        hearts: st.hearts, cause, firstLv: s.firstLevelUpAt ?? null, s1HeartLost,
        melt: cause === 'brick' && last5 > 0 && st.elapsed - last5 <= 10,
        everFive: last5 > 0, s3Lost, reached3: st.stage >= 3, shocks, warns,
        combo: s.comboScore ?? 0, bossT, crashes, s1Min, s1Gap,
    };
}

const q = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN; };
const med = (a) => q(a, 0.5);
const pc = (n, d) => (d === 0 ? '-' : `${Math.round((100 * n) / d)}%`);
const f1 = (x) => (Number.isNaN(x) ? '-' : x.toFixed(1));

export function summary(rs)
{
    const n = rs.length;
    const wins = rs.filter((r) => r.won);
    const loss = rs.filter((r) => !r.won);
    const lens = rs.map((r) => r.len / 60);
    const fl = rs.map((r) => r.firstLv ?? 999);
    const brickLoss = loss.filter((r) => r.cause === 'brick');
    const causes = {};
    for (const r of rs) causes[r.cause] = (causes[r.cause] ?? 0) + 1;
    const r3 = rs.filter((r) => r.reached3);
    return {
        n, lenMed: med(lens), p10: q(lens, 0.1), p90: q(lens, 0.9), under1: pc(rs.filter((r) => r.len < 60).length, n),
        win: pc(wins.length, n), winHearts: med(wins.map((r) => r.hearts)),
        scoreMed: med(rs.map((r) => r.score)), winScoreMed: med(wins.map((r) => r.score)),
        comboShare: med(wins.map((r) => r.combo / r.score)),
        firstLvP90: q(fl, 0.9),
        s1Heart: pc(rs.filter((r) => r.s1HeartLost).length, n),
        loss3: `${loss.filter((r) => r.stage >= 3).length}/${loss.length}`,
        melt: `${brickLoss.filter((r) => r.melt).length}/${brickLoss.length}`,
        s3Lost: med(r3.map((r) => r.s3Lost)), s3N: r3.length,
        causes: Object.entries(causes).map(([k, v]) => `${k}:${v}`).join(' '),
        shocks: med(rs.map((r) => r.shocks)), warns: med(rs.map((r) => r.warns)),
        levelMed: med(rs.map((r) => r.level)),
        bossT: [0, 1, 2].map((i) => med(rs.filter((r) => r.stage > i + 1 || (r.won && i === 2)).map((r) => r.bossT[i]))),
        s1Min: med(rs.map((r) => r.s1Min)), s1Min8: pc(rs.filter((r) => r.s1Min >= 8).length, n),
        s1Gap: med(rs.map((r) => r.s1Gap)), s1Gap30: pc(rs.filter((r) => r.s1Gap <= 30).length, n),
        crashRuns: pc(rs.filter((r) => r.crashes > 0).length, n),
    };
}

export function line(name, x)
{
    return `${name.padEnd(8)} n${x.n} len ${x.lenMed.toFixed(2)} (${x.p10.toFixed(2)}-${x.p90.toFixed(2)}) <1m ${x.under1} win ${x.win} winHearts ${x.winHearts} score ${x.scoreMed} winScore ${Number.isNaN(x.winScoreMed) ? '-' : x.winScoreMed} combo ${Number.isNaN(x.comboShare) ? '-' : Math.round(100 * x.comboShare) + '%'} 1stLvP90 ${f1(x.firstLvP90)} s1Heart ${x.s1Heart} loss@3 ${x.loss3} melt ${x.melt} s3Lost ${x.s3Lost}(n${x.s3N}) cause[${x.causes}] shock ${x.shocks} warn ${x.warns} bossT ${x.bossT.map(f1).join('/')} crashRuns ${x.crashRuns} s1Min ${x.s1Min}(>=8 ${x.s1Min8}) s1Gap ${f1(x.s1Gap)}(<=30 ${x.s1Gap30}) lv ${x.levelMed}`;
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const n = Number(process.argv[2] ?? 40);
    const bots = (process.argv[3] ?? 'good,bottom,sloppy,random,center,keystone,sameSafe').split(',');
    const over = JSON.parse(process.argv[4] ?? '{}');
    const D = { ...DATA, ...over };
    for (const k of ['rowInterval', 'fillChance', 'descendSpeed', 'keystoneChance'])
    {
        if (over[k] !== undefined && typeof over[k] === 'object') { const t = over[k]; D[k] = (s) => t[Math.min(3, Math.max(1, s | 0))]; }
    }
    if (over.traitChance !== undefined) D.traitChance = { ...DATA.traitChance, ...Object.fromEntries(Object.entries(over.traitChance).map(([k, t]) => [k, (s) => t[Math.min(3, Math.max(1, s | 0))]])) };
    if (over.balls !== undefined) D.balls = { ...DATA.balls, ...over.balls };
    const seed0 = Number(process.env.SEED0 ?? 1000);
    for (const b of bots)
    {
        const rs = [];
        for (let i = 0; i < n; ++i) rs.push(playV14(D, b, seed0 + i));
        console.log(line(b, summary(rs)));
    }
}
