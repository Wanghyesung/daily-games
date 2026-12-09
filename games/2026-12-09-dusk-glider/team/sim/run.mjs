// 기능 : 봇 × seed N 판을 돌려 봇별 표 · 화면 봇 목표 대조를 찍는다 (team/balance.md 의 표는 이 출력이다)
// 쓰기: node games/2026-12-09-dusk-glider/team/sim/run.mjs [--seeds 20] [--bots screen,good] [--json out.json]
//       다른 DATA 로 돌리려면 import { runAll } 해서 runAll(DATA, n) 을 부른다 (tune.mjs 참고)
import { DATA as BASE } from '../../data.js';
import { playOne } from './bots.mjs';

export const BOT_NAMES = ['screen', 'good', 'normal', 'human', 'newbie', 'random', 'idle', 'hold'];
const LABEL = { screen: '화면 (기준)', good: '잘함', normal: '보통 (v1 참고)', human: '사람 흉내 fall', newbie: '처음 (1초 박자)', random: '무작위', idle: '안 누름', hold: '계속 누름' };

const q = (arr, p) =>
{
    const a = [...arr].sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(p * (a.length - 1) + 0.5))];
};
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const sum = (a) => a.reduce((x, y) => x + y, 0);

function encStat(list)
{
    const v = list.filter((e) => e && e.time > 3);
    if (v.length === 0) return null;
    return { mean: sum(v.map((e) => e.time)) / Math.max(1, sum(v.map((e) => e.n))), maxGapMed: q(v.map((e) => e.maxGap), 0.5), games: v.length };
}

export function runAll(DATA = BASE, nSeeds = 20, bots = BOT_NAMES)
{
    const out = {};
    for (const b of bots)
    {
        const games = [];
        for (let i = 0; i < nSeeds; ++i) games.push(playOne(DATA, 1000 + i * 37, b));
        const T = games.map((g) => g.time);
        const lands = sum(games.map((g) => g.lands)) || 1;
        const thudN = sum(games.map((g) => g.thudN));
        out[b] = {
            n: games.length,
            timeMed: q(T, 0.5), timeP10: q(T, 0.1), timeP90: q(T, 0.9),
            within25: T.filter((t) => Math.abs(t / q(T, 0.5) - 1) <= 0.25).length / T.length,
            under1min: games.filter((g) => g.time < 60).length / games.length,
            zoneMed: q(games.map((g) => g.zone), 0.5), zoneMin: Math.min(...games.map((g) => g.zone)), zoneMax: Math.max(...games.map((g) => g.zone)),
            scoreMean: mean(games.map((g) => g.score)),
            perfect: sum(games.map((g) => g.perfect)) / lands,
            ok: sum(games.map((g) => g.ok)) / lands,
            thud: sum(games.map((g) => g.thud)) / lands,
            landsPerGame: mean(games.map((g) => g.lands)),
            fever: mean(games.map((g) => g.fever)), feverAny: games.filter((g) => g.fever > 0).length / games.length,
            dust: mean(games.map((g) => g.dust)), dustLines: mean(games.map((g) => g.dustLines)),
            thudRec: thudN ? sum(games.map((g) => g.thudRec)) / thudN : NaN, thudN, floorViol: sum(games.map((g) => g.floorViol)),
            predOk: sum(games.map((g) => g.predOk)), predBad: sum(games.map((g) => g.predBad)), predNull: sum(games.map((g) => g.predNull)),
            encLine: encStat(games.flatMap((g) => g.encLine)), encMire: encStat(games.map((g) => g.encMire)), encUp: encStat(games.map((g) => g.encUp)),
            timedOut: games.filter((g) => g.timedOut).length,
            games,
        };
    }
    return out;
}

const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-');
const pc = (x) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '-');
const mm = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const encS = (e) => (e ? `${f1(e.mean)}s (빈틈 ${f1(e.maxGapMed)}s)` : '-');

export function table(res)
{
    const base = res.screen?.scoreMean ?? 1;
    const lines = [
        '| 봇 | 판 | 길이 중앙 | p10 / p90 | 중앙±25% 안 | 1분 안 끝 | 구간 중앙 (최소~최대) | 점수 평균 | ×화면 | 완벽 / 보통 / 쿵 | 착지/판 | 불씨/판 (1회+ 판) | 별가루/판 · 줄 완주 | 쿵 회복 (쿵 수) | 예고 맞음/틀림/없음 | 15분 넘김 |',
        '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
    ];
    for (const [b, r] of Object.entries(res))
    {
        lines.push(`| ${LABEL[b] ?? b} | ${r.n} | ${mm(r.timeMed)} (${Math.round(r.timeMed)}s) | ${Math.round(r.timeP10)} / ${Math.round(r.timeP90)}s | ${pc(r.within25)} | ${pc(r.under1min)} | ${r.zoneMed} (${r.zoneMin}~${r.zoneMax}) | ${Math.round(r.scoreMean)} | ${(r.scoreMean / base).toFixed(2)} | ${pc(r.perfect)} / ${pc(r.ok)} / ${pc(r.thud)} | ${f1(r.landsPerGame)} | ${f1(r.fever)} (${pc(r.feverAny)}) | ${f1(r.dust)} · ${f1(r.dustLines)} | ${pc(r.thudRec)} (${r.thudN}) | ${r.predOk}/${r.predBad}/${r.predNull} | ${r.timedOut} |`);
    }
    lines.push('', '| 봇 | 별가루 줄 만남 간격 (구간 2~5) | 수렁 만남 간격 (구간 3) | 기류 만남 간격 (구간 4) |', '|---|---|---|---|');
    for (const [b, r] of Object.entries(res))
    {
        lines.push(`| ${LABEL[b] ?? b} | ${encS(r.encLine)} | ${encS(r.encMire)} | ${encS(r.encUp)} |`);
    }
    return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const args = process.argv.slice(2);
    const n = args.includes('--seeds') ? Number(args[args.indexOf('--seeds') + 1]) : 20;
    const bots = args.includes('--bots') ? args[args.indexOf('--bots') + 1].split(',') : BOT_NAMES;
    const t0 = Date.now();
    const res = runAll(BASE, n, bots);
    console.log(table(res));
    console.log(`\n(seed ${n}개 × 봇 ${Object.keys(res).length}종, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
    if (args.includes('--json'))
    {
        const fs = await import('node:fs');
        fs.writeFileSync(args[args.indexOf('--json') + 1], JSON.stringify(res, null, 1));
    }
}
