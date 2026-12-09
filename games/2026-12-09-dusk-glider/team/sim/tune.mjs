// 기능 : data.js 를 고치지 않고 숫자를 바꿔 본다 — 바꿀 값을 JSON 으로 받아 DATA 에 덮어써서 run 표를 찍는다
// 쓰기: node team/sim/tune.mjs '{"flatSlope":10,"zones":{"0":{"amp":4}},"terrain":{"cliffDrop":1}}' [seeds]   (BOTS=screen,good 로 봇 고르기)
//       zones 는 번호(0부터) → 바꿀 필드. --normal '{"delayMin":0.2}' 로 보통 봇 손도 바꿀 수 있다
import { DATA } from '../../data.js';
import { runAll, table } from './run.mjs';
import { NORMAL } from './bots.mjs';

export function patch(base, over)
{
    const d = { ...base, terrain: { ...(base.terrain ?? {}) }, zones: base.zones.map((z) => ({ ...z })) };
    for (const [k, v] of Object.entries(over))
    {
        if (k === 'zones')
        {
            for (const [i, zv] of Object.entries(v))
            {
                if (i === '*') d.zones.forEach((z) => Object.assign(z, zv));
                else d.zones[Number(i)] = { ...(d.zones[Number(i)] ?? {}), ...zv };
            }
        }
        else if (k === 'terrain') Object.assign(d.terrain, v);
        else d[k] = v;
    }
    return d;
}

if (import.meta.url !== `file://${process.argv[1]}`) { /* 불러 쓸 때는 patch 만 */ } else {
const args = process.argv.slice(2);
const ni = args.indexOf('--normal');
if (ni >= 0) { Object.assign(NORMAL, JSON.parse(args[ni + 1])); args.splice(ni, 2); }
const over = JSON.parse(args[0] ?? '{}');
const n = Number(args[1] ?? 10);
const res = runAll(patch(DATA, over), n, process.env.BOTS ? process.env.BOTS.split(',') : undefined);
console.log(table(res));
}
