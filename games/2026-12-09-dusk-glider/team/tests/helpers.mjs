// 기능 : QA 테스트 공용 도우미 — 기대값은 design.md(R번호) 와 data.js 에서만 만든다. 코어는 불러 돌리기만 한다.
import { DATA } from '../../data.js';
import { createGame, step, groundY, groundSlope, zoneInfo, slopeKind, predictLanding } from '../../src/core/game.js';

export { DATA, createGame, step, groundY, groundSlope, zoneInfo, slopeKind, predictLanding };

// DATA 값 읽기 — v1.2 부터 임시값(pending.js)은 없다. 모두 data.js 에서만 읽고, 없으면 바로 실패한다.
export function V(key)
{
    const v = DATA[key];
    if (v === undefined) throw new Error(`DATA.${key} 가 data.js 에 없다`);
    return v;
}
// 구간 배열 번호 idx 의 줄 수 (R10 dustArcs) — data.js 에 꼭 있어야 한다
export function dustArcsOf(idx)
{
    const v = DATA.zones[idx].dustArcs;
    if (v === undefined) throw new Error(`DATA.zones[${idx}].dustArcs 가 없다`);
    return v;
}

// design v1.1 '경사 종류' 를 기획서 정의대로 직접 계산 (코어 slopeKind 와 대조용)
export const thetaDeg = (s, x) => Math.atan(groundSlope(s, x)) * 180 / Math.PI;
export function kindOf(s, x)
{
    const th = thetaDeg(s, x);
    const f = V('flatSlope');
    return th <= -f ? 'down' : th >= f ? 'up' : 'flat';
}
export const DT = DATA.fixedDt;
export const DEG = Math.PI / 180;
export const speedOf = (s) => Math.hypot(s.vx, s.vy);

// 간단한 경사 봇: 내리막이면 누른다
export function slopeBot(s)
{
    return groundSlope(s, s.x) < 0;
}

// 결정적인 의사 난수 (테스트 입력열용)
export function lcg(seed)
{
    let v = seed >>> 0 || 1;
    return () => { v = (Math.imul(v, 1664525) + 1013904223) >>> 0; return v / 4294967296; };
}

// design 기준 구간 번호 n(1부터) → zones[] 번호와 몇 바퀴째인지 (R8 루프)
export function expectZone(n)
{
    const N = DATA.zones.length;
    if (n <= N) return { idx: n - 1, loops: 0 };
    const span = N - DATA.loopFrom;
    const k = n - 1 - N;                // 0부터 센 '루프 안' 순번
    return { idx: DATA.loopFrom + (k % span), loops: Math.floor(k / span) + 1 };
}

// design R2 (v1.4): 구간 n(1부터) 의 속력 상한 zoneMax = zones[i].maxSpeed ?? maxSpeed (i 는 R8 바퀴를 접은 번호)
export function zoneCapOf(D, n)
{
    const N = D.zones.length;
    const idx = n <= N ? n - 1 : D.loopFrom + ((n - 1 - N) % (N - D.loopFrom));
    return D.zones[idx].maxSpeed ?? D.maxSpeed;
}
// (v1.4) 구간 상한을 모두 뺀 data.js 복사본 — R2 상한과 무관한 규칙(R3 · R4 · R5 표)을 상한보다 빠른 장면 속력으로 볼 때 쓴다.
// design R2 v1.4: '상한이 없으면 maxSpeed' → 이 판은 v1.3 규칙 그대로다. 구간 상한 자체는 v14.test.mjs 가 본다.
export const DATA_NOCAP = Object.freeze({ ...DATA, zones: Object.freeze(DATA.zones.map((z) => { const o = { ...z }; delete o.maxSpeed; return Object.freeze(o); })) });

// 해를 고정해 두고(테스트 도구) 경사 봇으로 x 까지 달린다. onStep(s, evs, before) 로 매 스텝을 본다.
export function driveTo(seed, xTarget, { daylight = 50, onStep = null, maxSec = 4000 } = {})
{
    const s = createGame(seed, DATA);
    const maxSteps = Math.ceil(maxSec / DT);
    for (let i = 0; i < maxSteps && s.x < xTarget; ++i)
    {
        s.daylight = daylight;
        const before = { x: s.x, score: s.score, fever: s.fever, daylight: s.daylight, zone: s.zone, t: s.t };
        const evs = step(s, DT, { press: slopeBot(s) });
        if (onStep) onStep(s, evs, before);
    }
    return s;
}

// 공중 상태로 옮겨 놓는다 (테스트 장면 만들기)
export function putAir(s, x, h, vx, vy, airTime = 1)
{
    s.x = x;
    s.y = groundY(s, x) + h;
    s.vx = vx;
    s.vy = vy;
    s.grounded = false;
    s.airTime = airTime;
}

// 지면에 놓고 경사 방향 속력 sp 를 준다
export function putGround(s, x, sp)
{
    const th = Math.atan(groundSlope(s, x));
    s.x = x;
    s.y = groundY(s, x);
    s.vx = sp * Math.cos(th);
    s.vy = sp * Math.sin(th);
    s.grounded = true;
    s.airTime = 0;
}

// 이미 만들어진 지형 범위 안에서 조건에 맞는 x 를 찾는다
export function findX(s, from, to, pred, stepX = 0.25)
{
    for (let x = from; x <= to; x += stepX)
    {
        if (pred(x)) return x;
    }
    return null;
}

export const types = (evs) => evs.map((e) => e.type);
export const count = (evs, t) => evs.filter((e) => e.type === t).length;
