import { DATA } from '../../data.js';
import { createGame, step, slopeKind, groundSlope } from '../../src/core/game.js';
import { zoneInfo } from '../../src/core/terrain.js';
let bad = 0; let mireLand = 0; let mireLandEv = 0; let short = 0; let total = 0;
for (let seed = 1; seed <= 20; ++seed)
{
    const s = createGame(seed, DATA);
    const lines = new Map();
    let target = 0;
    const endZone = 8;
    for (let i = 0; i < 120 * 2000 && s.zone <= endZone; ++i)
    {
        s.daylight = 80;
        const wasAir = !s.grounded;
        const ev = step(s, 1 / 120, { press: s.grounded ? slopeKind(s, s.x) === 'down' : (s.vy < 0) });
        for (const d of s.dust) lines.set(d.line, d);
        if (wasAir && s.grounded && s.mires.some((m) => s.x >= m.x0 && s.x <= m.x1))
        {
            ++mireLand;
            // 다음 걸음 안에 mireEnter 가 나는지 (이미 들어간 칸이면 안 남)
            const m = s.mires.find((mm) => s.x >= mm.x0 && s.x <= mm.x1);
            const was = m.entered;
            const ev2 = step(s, 1 / 120, { press: false });
            if (was || ev2.some((e) => e.type === 'mireEnter') || ev.some((e) => e.type === 'mireEnter')) ++mireLandEv;
        }
    }
    for (let z = 1; z <= endZone; ++z)
    {
        const want = zoneInfo(DATA, z).z.dustArcs ?? 0;
        const got = [...lines.keys()].filter((l) => Math.floor(l / 100) === z).length;
        if (got !== want) { ++bad; console.log('seed', seed, 'zone', z, got, '!=', want); }
    }
    for (const d of lines.values()) { ++total; if (d.lineSize < DATA.dustMinPerLine) ++short; }
}
console.log('bad', bad, 'mire landings', mireLand, 'with mireEnter', mireLandEv, 'lines', total, 'short', short);
