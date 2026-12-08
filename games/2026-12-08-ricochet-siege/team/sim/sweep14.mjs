// 기능 : v14.mjs 후보 훑기 — 후보(한 줄에 덮어쓰기 JSON 하나) × 봇을 4개씩 나란히 돌려 후보별로 묶어 찍는다.
// 쓰는 법: [SEED0=2000] node team/sim/sweep14.mjs <후보 파일> <판 수> <봇들>
import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [file, n = '30', bots = 'good,bottom,sloppy'] = process.argv.slice(2);
const cands = readFileSync(file, 'utf8').split('\n').map((s) => s.trim()).filter((s) => s !== '' && !s.startsWith('#'));
const jobs = cands.flatMap((c) => bots.split(',').map((b) => ({ c, b })));
const script = fileURLToPath(new URL('./v14.mjs', import.meta.url));
const out = new Map();
let next = 0;
async function worker()
{
    while (next < jobs.length)
    {
        const j = jobs[next++];
        j.r = await new Promise((res) => execFile('node', [script, n, j.b, j.c], { env: process.env }, (e, so, se) => res(e ? `ERR ${se}` : so.trim())));
    }
}
await Promise.all([1, 2, 3, 4].map(worker));
for (const c of cands)
{
    console.log(`== ${c}`);
    for (const j of jobs.filter((x) => x.c === c)) console.log(j.r.replace(/ score \d+/, '').replace(/ lv \d+$/, ''));
}
