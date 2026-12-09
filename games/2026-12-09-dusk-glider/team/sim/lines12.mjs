// 기능 : design v1.2 R10 별가루 줄을 '모형' 으로 재 본다 — 코어(T-19)가 바뀌기 전에 dustLaunchLift · dustLaunchTilt · dustClear ·
//   dustMinPerLine · dustArcSpeed · dustGap · dustPerArc 를 고르려고. 코어와 같은 airStep · groundY 를 쓰지만 놓는 규칙은 여기서 흉내 낸다.
//   (코어가 v1.2 가 되면 lines.mjs 로 실제 값을 다시 잰다)
// 쓰기: node team/sim/lines12.mjs ['{"dustClear":2}'] [seeds=20 (seed 1..n)] [zones=8]
import { DATA } from '../../data.js';
import { createGame, groundY, groundSlope } from '../../src/core/game.js';
import { ensureTerrain } from '../../src/core/terrain.js';
import { airStep } from '../../src/core/physics.js';
import { patch } from './tune.mjs';

const P = { dustLaunchLift: 1, dustLaunchTilt: 5, dustClear: 2, dustMinPerLine: 3 };
const get = (D, k) => D[k] ?? P[k];

// 마루 k 에서 던진 줄 길이 (v1.2 규칙)
export function lineLen(s, D, kx)
{
    const th = Math.atan(groundSlope(s, kx)) + get(D, 'dustLaunchTilt') * Math.PI / 180;
    const b = { x: kx, y: groundY(s, kx) + get(D, 'dustLaunchLift'), vx: D.dustArcSpeed * Math.cos(th), vy: D.dustArcSpeed * Math.sin(th) };
    let t = 0, n = 0;
    for (let i = 1; i <= D.dustPerArc; ++i)
    {
        while (t < i * D.dustGap - 1e-9) { airStep(D, s.updrafts, b, false, D.fixedDt); t += D.fixedDt; }
        if (b.y - groundY(s, b.x) < get(D, 'dustClear')) break;
        n++;
    }
    return n;
}

export function model(D0, n = 20, maxZone = 8)
{
    const D = { ...D0, terrain: { ...D0.terrain, keepBehind: 1e9 } };
    const lens = [];
    let short = 0, worst = Infinity;
    for (let seed = 1; seed <= n; ++seed)
    {
        const s = createGame(seed, D);
        while (s.zoneList[s.zoneList.length - 1].n <= maxZone) { s.x = s.zoneList[s.zoneList.length - 1].x1 - 1; ensureTerrain(s, D); }
        s.x = 0;
        for (const z of s.zoneList)
        {
            if (z.n > maxZone) continue;
            const want = D.zones[z.idx].dustArcs;
            if (want === 0) continue;
            const peaks = s.knots.filter((k) => k.peak && k.x > z.x0 && k.x < z.x1);
            const L = peaks.map((k) => lineLen(s, D, k.x));
            const good = L.filter((v) => v >= get(D, 'dustMinPerLine')).length;
            worst = Math.min(worst, good - want);
            if (good < want) short++;
            // 쓰일 법한 줄 길이 = 쓸 수 있는 마루의 길이
            for (const v of L) if (v >= get(D, 'dustMinPerLine')) lens.push(v);
        }
    }
    lens.sort((a, b) => a - b);
    return { short, worst, min: lens[0], med: lens[lens.length >> 1], full: lens.filter((v) => v >= D.dustPerArc).length / lens.length };
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const D = patch(DATA, JSON.parse(process.argv[2] ?? '{}'));
    const r = model(D, Number(process.argv[3] ?? 20), Number(process.argv[4] ?? 8));
    console.log(`줄 수 모자란 구간 ${r.short} · (쓸 수 있는 마루 − dustArcs) 최소 ${r.worst} · 줄 길이 최소 ${r.min} · 중앙 ${r.med} · 다 찬 비율 ${Math.round(r.full * 100)}%`);
}
