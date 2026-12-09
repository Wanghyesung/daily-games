// 기능 : 봇별 · 구간별 평균 x 속력(m/초) · 착지 판정 · 별가루 — 해를 무한으로 두고 속력만 잰다 (구간 길이 · 보너스 맞출 때)
// 쓰기: node team/sim/zones.mjs ['{"flatSlope":12}'] [seeds] [bots=screen,good,idle,hold] [zones=8]
import { DATA } from '../../data.js';
import { createGame, step } from '../../src/core/game.js';
import { makeRng } from '../../src/core/rng.js';
import { BOTS } from './bots.mjs';
import { patch } from './tune.mjs';

export function zoneSpeeds(D, n, b, maxZone = 8)
{
    const acc = {};
    for (let i = 0; i < n; ++i)
    {
        const seed = 1000 + i * 37;
        const s = createGame(seed, D);
        const bot = BOTS[b](makeRng(seed * 7919 + 17));
        let zx = 0, zt = 0, cur = 1;
        while (s.alive && s.t < 900 && s.zone <= maxZone)
        {
            s.daylight = 1e9; // 해를 무한으로 (돌탑 보너스가 daylightMax 로 깎으므로 매번 다시 채운다)
            const ev = step(s, 1 / 60, { press: bot(s, D) });
            for (const e of ev)
            {
                const a = (acc[cur] = acc[cur] ?? { t: 0, x: 0, p: 0, o: 0, th: 0, dust: 0 });
                if (e.type === 'land') a[{ perfect: 'p', ok: 'o', thud: 'th' }[e.quality]]++;
                if (e.type === 'dust') a.dust++;
                if (e.type === 'zoneClear') { a.t += s.t - zt; a.x += s.x - zx; zt = s.t; zx = s.x; cur = s.zone; }
            }
        }
    }
    return acc;
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const D = patch(DATA, JSON.parse(process.argv[2] ?? '{}'));
    const n = Number(process.argv[3] ?? 8);
    const bots = (process.argv[4] ?? 'screen,good,idle,hold').split(',');
    const maxZone = Number(process.argv[5] ?? 8);
    for (const b of bots)
    {
        const acc = zoneSpeeds(D, n, b, maxZone);
        const row = Object.entries(acc).filter(([, a]) => a.t > 0).map(([k, a]) =>
        {
            const L = a.p + a.o + a.th || 1;
            return `z${k} ${(a.x / a.t).toFixed(0)}m/s ${(a.t / n).toFixed(0)}s p${Math.round(a.p / L * 100)}/t${Math.round(a.th / L * 100)} d${(a.dust / n).toFixed(1)}`;
        });
        console.log(b.padEnd(7), row.join(' | '));
    }
}
