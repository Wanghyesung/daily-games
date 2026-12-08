// 기능 : 튕김 산성 — 봇의 플레이어 Lv 가 몇 초에 오르나 (R39 buildCardFrom 시점 고르기용). 쓰는 법: node team/sim/lvtime.mjs [판 수=20] [봇=good]
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';
import { makeRng } from '../../src/core/rng.js';
import { BOTS } from './bots.mjs';

const DT = 1 / 30;
const n = Number(process.argv[2] ?? 20);
const name = process.argv[3] ?? 'good';
const bot = BOTS[name];
const at = {};
const stage2 = [];
for (let i = 0; i < n; ++i)
{
    const seed = 1000 + i;
    const g = createGame(DATA, seed, { skipTitle: true });
    const rng = makeRng(seed * 7919 + 13);
    let wait = 0.5;
    let st = g.state();
    let lv = 1;
    let s2 = null;
    while (st.scene !== 'over' && st.elapsed < 900)
    {
        let input = {};
        if (st.scene === 'levelup') { if (st.cardLocked === false) input = { pick: bot.pick(st, rng, DATA) }; }
        else if (st.scene === 'play')
        {
            wait -= DT;
            if (wait <= 0 && st.ready > 0 && st.firing === false) { input = { tap: bot.aim(st, rng, DATA) }; wait = bot.delay + rng() * bot.jitter; }
        }
        g.step(DT, input);
        st = g.state();
        while (lv < st.level) { ++lv; (at[lv] ??= []).push(st.elapsed); }
        if (s2 === null && st.stage >= 2) s2 = st.elapsed;
    }
    if (s2 !== null) stage2.push(s2);
}
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
console.log(`${name} n${n} 2단계 시작 중앙값 ${med(stage2).toFixed(0)}s`);
console.log(Object.entries(at).map(([l, a]) => `Lv${l} ${med(a).toFixed(0)}s`).join(' · '));
