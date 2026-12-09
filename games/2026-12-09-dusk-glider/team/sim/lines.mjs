// 기능 : 별가루 줄(R10)이 실제로 몇 개 · 몇 알로 놓이는지 — 코어 그대로 (v1.2 R10: 지면 위 dustClear 미만 첫 점에서 끊김 · 최소 dustMinPerLine)
// 쓰기: node team/sim/lines.mjs ['{"dustArcSpeed":36}'] [seeds=20] [zones=8]
import { DATA } from '../../data.js';
import { createGame } from '../../src/core/game.js';
import { ensureTerrain } from '../../src/core/terrain.js';
import { patch } from './tune.mjs';

export function lineStats(D, n = 20, maxZone = 8)
{
    let want = 0, lines = 0, full = 0, dots = 0, short = 0;
    const sizes = [];
    const perZone = {};
    for (let i = 0; i < n; ++i)
    {
        const s = createGame(1000 + i * 37, D);
        const all = new Map();
        // 지형을 구간 maxZone 끝까지 만든다 (지나간 것을 버리기 전에 모은다)
        for (;;)
        {
            for (const d of s.dust) all.set(d.line + ':' + d.index, d);
            const last = s.zoneList[s.zoneList.length - 1];
            if (last.n > maxZone) break;
            s.x = last.x1 - 1; ensureTerrain(s, D);
        }
        const byLine = new Map();
        for (const d of all.values()) if (d.zone <= maxZone) byLine.set(d.line, d.lineSize);
        for (let z = 1; z <= maxZone; ++z)
        {
            const zi = z <= D.zones.length ? z - 1 : D.loopFrom + ((z - 1 - D.loopFrom) % (D.zones.length - D.loopFrom));
            const w = D.zones[zi].dustArcs;
            want += w;
            const ls = [...byLine.entries()].filter(([l]) => Math.floor(l / 100) === z);
            const pz = (perZone[z] = perZone[z] ?? { want: 0, lines: 0, full: 0 });
            pz.want += w; pz.lines += ls.length; pz.full += ls.filter(([, k]) => k >= D.dustPerArc).length;
            if (ls.length < w) short++;
            for (const [, k] of ls) sizes.push(k);
            lines += ls.length; full += ls.filter(([, k]) => k >= D.dustPerArc).length; dots += ls.reduce((a, [, k]) => a + k, 0);
        }
    }
    sizes.sort((a, b) => a - b);
    return { want, lines, full, dots, perZone, short, min: sizes[0], med: sizes[sizes.length >> 1] };
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const D = patch(DATA, JSON.parse(process.argv[2] ?? '{}'));
    const r = lineStats(D, Number(process.argv[3] ?? 20), Number(process.argv[4] ?? 8));
    console.log(`줄 ${r.lines}/${r.want} 놓임 · 다 찬 줄 ${r.full} (${Math.round(r.full / Math.max(1, r.lines) * 100)}%) · 알 ${r.dots}`);
    console.log(`줄 수 < dustArcs 인 (seed, 구간) ${r.short}곳 · 줄 길이 최소 ${r.min} · 중앙 ${r.med}`);
    console.log(Object.entries(r.perZone).map(([z, p]) => `z${z} ${p.lines}/${p.want} 다참 ${p.full}`).join(' | '));
}
