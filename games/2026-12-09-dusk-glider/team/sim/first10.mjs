// 기능 : 첫 10초 배우기 확인 — 처음 하는 사람 흉내 입력으로 10초 안에 뜨는지(첫 이륙 시각) 본다
//   한 번 누름: start 초에 hold 초 누르고 뗀다 / 박자: on 초 누름 · off 초 뗌 을 되풀이
// 쓰기: node team/sim/first10.mjs [seeds]
import { DATA } from '../../data.js';
import { createGame, step } from '../../src/core/game.js';

const n = Number(process.argv[2] ?? 30);
const rows = [];
const CASES = [[0, 0.5], [0, 1], [0, 2], [0, 3], [1, 1], [2, 1], [3, 2]].map(([a, h]) => ({ name: `${a}초에 ${h}초 한 번 누름`, f: (t) => t >= a && t < a + h }))
    .concat([[0.5, 0.5], [1, 1], [1.5, 1.5], [1, 2], [2, 1]].map(([on, off]) => ({ name: `박자 ${on}초 누름 · ${off}초 뗌`, f: (t) => t % (on + off) < on })));
for (const { name, f } of CASES)
{
    let lifted = 0, sumT = 0;
    for (let i = 0; i < n; ++i)
    {
        const s = createGame(1000 + i * 37, DATA);
        let first = null;
        while (s.t < 10 && first === null)
        {
            const press = f(s.t);
            for (const e of step(s, 1 / 60, { press })) if (e.type === 'takeoff' && first === null) first = s.t;
        }
        if (first !== null) { lifted++; sumT += first; }
    }
    rows.push(`| ${name} | ${Math.round(lifted / n * 100)}% | ${lifted ? (sumT / lifted).toFixed(1) + '초' : '-'} |`);
}
console.log('| 입력 | 10초 안에 뜬 판 | 첫 이륙 평균 |\n|---|---|---|\n' + rows.join('\n'));
