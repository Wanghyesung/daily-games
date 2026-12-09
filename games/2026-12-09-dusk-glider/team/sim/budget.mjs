// 기능 : v1 초안 손계산 — 규칙 코어 없이, '평균 속력을 가정한 봇' 의 해 시간 예산을 data.js 로 계산한다.
// 물리는 돌리지 않는다. 평균 속력 가정은 코어 시뮬레이션(run.mjs, 다음 차례)에서 실제 값으로 바뀐다.
// 쓰기: node games/2026-12-09-dusk-glider/team/sim/budget.mjs
import { DATA } from '../../data.js';

// 가정: 봇별 평균 x 속력 (m/초) · 구간당 별가루를 줍는 비율
const BOTS = [
  { name: '잘하는(가정 30 m/s, 별가루 50%)', v: 30, dust: 0.5 },
  { name: '보통(가정 22 m/s, 별가루 20%)', v: 22, dust: 0.2 },
  { name: '안 누름(가정 11 m/s, 별가루 0%)', v: 11, dust: 0 },
];

// i 번째(0부터) 지나는 구간의 데이터. 마지막 뒤로는 loopFrom 부터 되풀이
function zoneAt(i) {
  const n = DATA.zones.length;
  if (i < n) return { z: DATA.zones[i] };
  return { z: DATA.zones[DATA.loopFrom + ((i - DATA.loopFrom) % (n - DATA.loopFrom))] };
}

for (const b of BOTS) {
  let day = DATA.daylightStart, t = DATA.graceTime, dist = 0, i = 0;
  const rows = [];
  while (i < 60) {
    const { z } = zoneAt(i);
    const loops = i < DATA.zones.length ? 0 : Math.floor((i - DATA.loopFrom) / (DATA.zones.length - DATA.loopFrom));
    const need = z.length / b.v;
    const dustBack = Math.round((z.dustArcs ?? 0) * DATA.dustPerArc * b.dust) * DATA.dustTime;
    // 별가루 시간은 구간 중간에 고르게 받는다고 보고, 구간 끝 전에 해가 0 이 되는지만 본다(대략)
    if (day + dustBack < need) { t += day + dustBack; dist += (day + dustBack) * b.v; rows.push(`  구간 ${i + 1} ${z.kind} 중간에 끝`); break; }
    day = Math.min(DATA.daylightMax, day - need + dustBack + z.timeBonus * Math.pow(DATA.loopTimeMul, loops));
    t += need; dist += z.length;
    rows.push(`  구간 ${i + 1} ${z.kind.padEnd(9)} 걸림 ${need.toFixed(1).padStart(5)}s  통과 뒤 해 ${day.toFixed(1).padStart(5)}s  누적 ${t.toFixed(0)}s`);
    i++;
  }
  console.log(`${b.name}: 판 길이 ${(t / 60).toFixed(2)}분 · 도달 구간 ${i + 1} · 거리 ${dist.toFixed(0)}m`);
  console.log(rows.join('\n'));
}
