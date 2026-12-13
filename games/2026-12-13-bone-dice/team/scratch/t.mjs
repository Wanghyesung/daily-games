import { DATA } from '../../data.js';
import { newDie, evaluate, carve } from '../../src/rules.js';
const f = (p, mark=null) => ({ pip: p, mark });
const ctx = { charms: [], twist: 'none', rerollsUsed: 1, isLast: false };
for (const v of [[1,1,2,3,5],[2,2,3,3,6],[4,4,4,1,2],[1,2,3,4,6],[2,3,4,5,6],[5,5,5,2,2],[6,6,6,6,1],[3,3,3,3,3]]) {
  const e = evaluate(v.map(x=>f(x)), DATA, ctx); console.log(v.join(''), e.name, e.points, e.mult, e.total);
}
console.log(evaluate([f(6),f(6),f(1,'star'),f(2),f(3)], DATA, ctx).name);
const d=[newDie(),newDie()]; console.log(carve(d, DATA.faces[0]), d[0].faces);
