// 기능 : 튕김 산성 v1.3 (T-17) 완료 조건 ①~⑤ 재기 — 규칙 코어로 봇마다 여러 판을 돌려 조건별 숫자를 낸다.
// ① 1단계(첫 거인 나오기 전)에 하트를 잃은 판 비율 · 첫 레벨업 ② 거인에 닿은 판 · 하트 가득에서 닿고 산 판 · 끝 이유(overCause)
// ③ 승률(가운데만 vs 잘하는) ④ 3단계 생존 시간(3단계 들어간 뒤 끝 · 이김까지) ⑤ 판 길이 · 이긴 판 점수 · 연쇄 몫
// 쓰는 법: node team/sim/v13.mjs [판 수=40] [봇들] [덮어쓰기 JSON]   (SEED0=2000 이면 시드 2000부터)
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';
import { makeRng } from '../../src/core/rng.js';
import { BOTS } from './bots.mjs';

const DT = 1 / 30;
const LIMIT = 15 * 60;

export function playV13(D, botName, seed)
{
    const bot = BOTS[botName];
    const g = createGame(D, seed, { skipTitle: true });
    const rng = makeRng(seed * 7919 + 13);
    let wait = 0.5;
    let st = g.state();
    let firstBossAt = null;
    let s1HeartLost = false;   // 첫 거인 나오기 전 돌에 하트를 잃음
    let stage3At = null;
    const crashes = [];        // [하트(닿기 전), 잃은 수, 단계]
    let reforgeSeen = 0;
    let reforgeLv = null;
    let heartsPrev = st.hearts;
    let buildAt = null;        // 플레이어 Lv 가 buildCardFrom 에 닿은 elapsed
    while (st.scene !== 'over' && st.elapsed < LIMIT)
    {
        let input = {};
        if (st.scene === 'levelup')
        {
            if (st.cardLocked === false)
            {
                if (st.cards.some((c) => c.type === 'reforge'))
                {
                    ++reforgeSeen;
                    if (reforgeLv === null) reforgeLv = st.level;
                }
                input = { pick: bot.pick(st, rng, D) };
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
            if (ev.type === 'bossCrash') crashes.push([heartsPrev, ev.lost, ev.stage]);
            else if (ev.type === 'heart' && ev.boss !== true && firstBossAt === null && st.hearts < heartsPrev) s1HeartLost = true;
        }
        if (firstBossAt === null && st.boss !== null) firstBossAt = st.elapsed;
        if (stage3At === null && st.stage >= 3) stage3At = st.elapsed;
        if (buildAt === null && st.level >= D.buildCardFrom) buildAt = st.elapsed;
        heartsPrev = st.hearts;
    }
    const s = st.stats ?? {};
    return {
        bot: botName, seed, len: st.elapsed, won: st.won === true, score: st.score, level: st.level, stage: st.stage,
        cause: st.overCause ?? (st.scene === 'over' ? '?' : 'limit'),
        firstLv: s.firstLevelUpAt ?? null, s1HeartLost, firstBossAt,
        s3Survive: stage3At === null ? null : st.elapsed - stage3At,
        crashes, reforgeSeen, reforgeLv, buildAt,
        combo: s.comboScore ?? 0, fast: s.fastScore ?? 0,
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
    const lens = rs.map((r) => r.len / 60);
    const fl = rs.map((r) => r.firstLv ?? 999);
    const crashed = rs.filter((r) => r.crashes.length > 0);
    const fullCrash = rs.flatMap((r) => r.crashes.filter(([h]) => h >= DATA.startHearts).map(() => r));
    const fullSurvive = rs.filter((r) => r.crashes.length > 0 && r.crashes[0][0] >= DATA.startHearts).filter((r) => !(r.cause === 'boss' && r.crashes.length === 1));
    const fullFirst = rs.filter((r) => r.crashes.length > 0 && r.crashes[0][0] >= DATA.startHearts);
    const causes = {};
    for (const r of rs) causes[r.cause] = (causes[r.cause] ?? 0) + 1;
    const s3 = rs.filter((r) => r.s3Survive !== null).map((r) => r.s3Survive);
    const rf = rs.filter((r) => r.reforgeLv !== null).map((r) => r.reforgeLv);
    return {
        n, lenMed: med(lens), p10: q(lens, 0.1), p90: q(lens, 0.9), under1: pc(rs.filter((r) => r.len < 60).length, n),
        win: pc(wins.length, n), winN: wins.length,
        scoreMed: med(rs.map((r) => r.score)), winScoreMed: med(wins.map((r) => r.score)),
        comboShare: med(wins.map((r) => r.combo / r.score)),
        firstLvMed: med(fl), firstLvP90: q(fl, 0.9), firstLvOver30: pc(fl.filter((x) => x > 30).length, n),
        s1Heart: pc(rs.filter((r) => r.s1HeartLost).length, n),
        crashed: pc(crashed.length, n), fullFirst: fullFirst.length, fullSurvive: fullSurvive.length, fullCrashN: fullCrash.length,
        causes: Object.entries(causes).map(([k, v]) => `${k}:${v}`).join(' '),
        s3Med: med(s3), s3N: s3.length,
        reforgeLvMed: med(rf), reforgeRuns: pc(rf.length, n),
        buildAtMed: med(rs.filter((r) => r.buildAt !== null).map((r) => r.buildAt)),
        levelMed: med(rs.map((r) => r.level)),
    };
}

export function line(name, x)
{
    return `${name.padEnd(8)} n${x.n} len ${x.lenMed.toFixed(2)} (${x.p10.toFixed(2)}-${x.p90.toFixed(2)}) <1m ${x.under1} win ${x.win} score ${x.scoreMed} winScore ${Number.isNaN(x.winScoreMed) ? '-' : x.winScoreMed} combo ${Number.isNaN(x.comboShare) ? '-' : Math.round(100 * x.comboShare) + '%'} 1stLv ${f1(x.firstLvMed)}/${f1(x.firstLvP90)} >30 ${x.firstLvOver30} s1Heart ${x.s1Heart} crashed ${x.crashed} fullCrash1st ${x.fullFirst} surv ${x.fullSurvive} cause[${x.causes}] s3 ${f1(x.s3Med)}s(n${x.s3N}) reforgeLv ${Number.isNaN(x.reforgeLvMed) ? '-' : x.reforgeLvMed} (${x.reforgeRuns}) LvBuild@ ${f1(x.buildAtMed)}s lv ${x.levelMed}`;
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const n = Number(process.argv[2] ?? 40);
    const bots = (process.argv[3] ?? 'good,bottom,topAny,sloppy,random,center,same,keystone').split(',');
    const over = JSON.parse(process.argv[4] ?? '{}');
    const D = { ...DATA, ...over };
    for (const k of ['rowInterval', 'fillChance', 'descendSpeed', 'keystoneChance'])
    {
        if (over[k] !== undefined && typeof over[k] === 'object') { const t = over[k]; D[k] = (s) => t[Math.min(3, Math.max(1, s | 0))]; }
    }
    if (over.balls !== undefined) D.balls = { ...DATA.balls, ...over.balls };
    const seed0 = Number(process.env.SEED0 ?? 1000);
    for (const b of bots)
    {
        const rs = [];
        for (let i = 0; i < n; ++i) rs.push(playV13(D, b, seed0 + i));
        console.log(line(b, summary(rs)));
        if (process.env.DUMP) (await import('node:fs')).writeFileSync(`${process.env.DUMP}-${b}.json`, JSON.stringify(rs));
    }
}
