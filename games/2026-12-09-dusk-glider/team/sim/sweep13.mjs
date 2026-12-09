// 기능 : v1.3 손잡이 훑기 — 바꿀 값 여러 개를 한 줄씩 돌려 사람 봇 핵심 숫자만 찍는다 (balance.md '숫자 바꾼 기록' v1.3 의 근거)
// 쓰기: node team/sim/sweep13.mjs '[{"diveMul":5},{"diveMul":6}]' [seeds=20] [bots=dots,dotsSlow,goodHuman,newbieHuman,holdair]
import { DATA } from '../../data.js';
import { patch } from './tune.mjs';
import { runV13, first10 } from './v13.mjs';

const pc = (x) => `${Math.round(x * 100)}`;
const list = JSON.parse(process.argv[2] ?? '[{}]');
const n = Number(process.argv[3] ?? 20);
const bots = (process.argv[4] ?? 'dots,dotsSlow,goodHuman,newbieHuman,holdair').split(',');
const AB = { dots: 'D', dotsSlow: 'S', goodHuman: 'G', newbieHuman: 'N', holdair: 'H', screen: 'scr', good: 'calc', newbie: 'R' };
for (const over of list)
{
    const D = patch(DATA, over);
    const r = runV13(D, n, bots);
    const parts = Object.entries(r).map(([b, x]) => `${AB[b] ?? b}: ${Math.round(x.timeMed)}s z${x.zoneMed}[${x.zoneHist}] th${pc(x.thud)} z1th${pc(x.z1Thud)} blk${pc(x.blockedOfThud)} z1blk${pc(x.z1Blocked)} z5p${pc(x.z5Perf)} sc${Math.round(x.score)} du${x.dust.toFixed(0)} ln${x.lines.toFixed(1)} earn${x.earnMed.toFixed(0)}`);
    console.log(JSON.stringify(over), `f10 ${pc(first10(D))}%`);
    for (const p of parts) console.log('   ', p);
}
