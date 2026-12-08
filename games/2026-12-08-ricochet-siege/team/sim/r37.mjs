// 기능 : 튕김 산성 R37 조건 재기 — QA 테스트(scenarios.test.mjs 'R37 무작위 탭')와 같은 무작위 탭 봇 · 같은 seed 1~8 · dt 1/60 으로,
// 1단계 elapsed 5~40초 step 중 중간선((hudTop + lineY)/2) 아래 돌이 없는 step 비율을 DATA 덮어쓰기 후보마다 낸다.
// 쓰는 법: node team/sim/r37.mjs '[{"startRowsBottomY":410,"preRows":8}, ...]'
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';

const DT = 1 / 60;
const lcg = (seed) => { let x = (seed * 2654435761) >>> 0; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296); };

export function r37(D, seeds = [1, 2, 3, 4, 5, 6, 7, 8], shoot = true)
{
    const mid = (D.hudTop + D.lineY) / 2;
    const out = { steps: 0, bad: 0, empty: 0, hearts: 0, first: [] };
    for (const seed of seeds)
    {
        const g = createGame(D, seed, { skipTitle: true });
        const r = lcg(seed + 77);
        let st = g.state();
        let firstBad = null;
        while (st.scene !== 'over' && st.elapsed <= 40)
        {
            let inp = {};
            if (st.scene === 'levelup') inp = st.cardLocked ? {} : { pick: Math.floor(r() * 3) };
            else if (shoot && st.scene === 'play' && st.ready > 0 && !st.firing && r() < 0.05) inp = { tap: { x: r() * D.fieldW, y: r() * D.lineY } };
            g.step(DT, inp);
            st = g.state();
            if (st.scene !== 'play' || st.stage !== 1 || st.elapsed < 5 || st.elapsed > 40) continue;
            out.steps += 1;
            if (st.enemies.length === 0) { out.empty += 1; continue; }
            if (!st.enemies.some((e) => e.y + e.h > mid)) { out.bad += 1; firstBad ??= st.elapsed; }
        }
        out.hearts += D.startHearts - st.hearts;
        if (firstBad !== null) out.first.push(`s${seed} ${firstBad.toFixed(1)}`);
    }
    return out;
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const cands = [{}, ...JSON.parse(process.argv[2] ?? '[]')];
    for (const c of cands)
    {
        const D = { ...DATA, ...c };
        const o = r37(D);
        const n = r37(D, undefined, false);
        console.log(`${JSON.stringify(c)} 무작위 탭 ${o.bad}/${o.steps} (${(100 * o.bad / Math.max(1, o.steps)).toFixed(1)}%) 0개 ${o.empty} 하트 잃음(40초까지 8판 합) ${o.hearts} [${o.first.join(' ')}] · 안 쏨 ${n.bad}/${n.steps}`);
    }
}
