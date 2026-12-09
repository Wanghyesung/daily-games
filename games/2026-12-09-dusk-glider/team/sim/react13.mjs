// 기능 : 예고 점 사람 규칙의 반응 시간을 바꿔 가며 판 길이 · 도달 구간 분포를 본다 (문턱이 반응 0.1초 차이로 갈리는지 — design v1.3 구간 3 · 5)
// 쓰기: node team/sim/react13.mjs ['{"diveMul":10}'] [seeds=20] [delays=0.1,0.15,0.2,0.25,0.3]
import { DATA } from '../../data.js';
import { patch } from './tune.mjs';
import { HUMANS } from './bots.mjs';
import { runV13 } from './v13.mjs';

const D = patch(DATA, JSON.parse(process.argv[2] ?? '{}'));
const n = Number(process.argv[3] ?? 20);
const delays = (process.argv[4] ?? '0.1,0.15,0.2,0.25,0.3').split(',').map(Number);
console.log('| 반응 (초) · 늦게 봄 | 길이 중앙 | p10 / p90 | 구간 중앙 · 분포 | 쿵 | 점수 평균 |\n|---|---|---|---|---|---|');
for (const d of delays)
{
    const miss = d <= 0.2 ? 0.1 : 0.15;
    HUMANS.tmp = { kind: 'dots', delay: d, miss };
    const { tmp: r } = runV13(D, n, ['tmp']);
    console.log(`| ${d} · ${Math.round(miss * 100)}% | ${Math.round(r.timeMed)}s | ${Math.round(r.timeP10)} / ${Math.round(r.timeP90)}s | ${r.zoneMed} · ${r.zoneHist} | ${Math.round(r.thud * 100)}% | ${Math.round(r.score)} |`);
}
