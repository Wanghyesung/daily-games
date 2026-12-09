// 기능 : v1.4 손잡이 훑기 — 바꿀 값 여러 개를 한 줄씩 돌려 사람 봇 핵심 숫자 + 구간 1 머문 시간 · 뜬 속력 · 줄 완성만 찍는다 (balance.md '숫자 바꾼 기록' v1.4 근거)
// 쓰기: node team/sim/sweep14.mjs '[{"zones":{"0":{"maxSpeed":24}}}]' [seeds=20] [bots=dots,dotsSlow,goodHuman,newbieHuman,holdair]
import { DATA } from '../../data.js';
import { patch } from './tune.mjs';
import { first10 } from './v13.mjs';
import { runV14 } from './v14.mjs';

const pc = (x) => `${Math.round(x * 100)}`;
const list = JSON.parse(process.argv[2] ?? '[{}]');
const n = Number(process.argv[3] ?? 20);
const bots = (process.argv[4] ?? 'dots,dotsSlow,goodHuman,newbieHuman,holdair').split(',');
const AB = { dots: 'D', dotsSlow: 'S', goodHuman: 'G', newbieHuman: 'N', holdair: 'H', screen: 'scr', good: 'calc', newbie: 'R' };
for (const over of list)
{
    const D = patch(DATA, over);
    const { out, extra } = runV14(D, n, bots);
    console.log(JSON.stringify(over), `f10 ${pc(first10(D))}%`);
    for (const [b, x] of Object.entries(out))
    {
        const e = extra[b];
        console.log('   ', `${AB[b] ?? b}: ${Math.round(x.timeMed)}s z${x.zoneMed}[${x.zoneHist}] th${pc(x.thud)} z1th${pc(x.z1Thud)} z1blk${pc(x.z1Blocked)} z1t${Math.round(e.z1Time)}s z1to${e.z1Take.toFixed(0)} z1sp${e.z1Sp.map((v) => (Number.isFinite(v) ? v.toFixed(0) : '-')).join('/')} z5p${pc(x.z5Perf)} sc${Math.round(x.score)} du${x.dust.toFixed(0)} ln${x.lines.toFixed(2)} tch${e.touched.toFixed(1)}`);
    }
}
