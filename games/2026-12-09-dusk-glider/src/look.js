// 기능 : 그림 상수 · 색 도우미 · 이징 — 값은 모두 team/style.md (아트팀) 에서 옮겼다. 게임 규칙 숫자는 data.js
import { DATA } from '../data.js';
export const SKY = [
    { top: '#f2a65a', mid: '#f7c27a', hor: '#ffe0a3', dune: '#3a1a0c' }, // S1 ripple — 구운 갈색 모래
    { top: '#d9728f', mid: '#f09a9a', hor: '#ffc9a8', dune: '#3a1426' }, // S2 longslope — 와인빛 비탈
    { top: '#b5739f', mid: '#dc8fa3', hor: '#f7b08e', dune: '#16211a' }, // S3 mire — 이끼 초록 늪땅
    { top: '#9a7cc4', mid: '#c98bb0', hor: '#f4a582', dune: '#2e1640' }, // S4 updraft — 보랏빛 바위땅
    { top: '#7f8fc9', mid: '#9d8fc0', hor: '#e89a8a', dune: '#1a2036' }, // S5 cliff — 청회색 벼랑
];
export const NIGHT = { top: '#141a3d', mid: '#1c2150', hor: '#23285a', dune: '#0b0a1c' };

// zone(1부터) → 단계 번호
// (T-35) 구간 수 · loopFrom 은 DATA 에서 읽는다 — 바퀴 전 구간은 지형 성격(kind)의 단계,
// 바퀴 구간(loopFrom 부터)은 수렁 → 기류 → 벼랑 단계를 돈다. 절벽이 둘이면 둘 다 벼랑 단계(하늘이 뒤로 가지 않는다)
const KIND_STAGE = { ripple: 0, longslope: 1, mire: 2, updraft: 3, cliff: 4 };
const LOOP_STAGES = [2, 3, 4];
export function stageOf(zone)
{
    const i = zone - 1;
    if (i < DATA.loopFrom)
    {
        const k = KIND_STAGE[DATA.zones[i].kind];
        return k ?? Math.min(i, SKY.length - 1);
    }
    return LOOP_STAGES[(i - DATA.loopFrom) % LOOP_STAGES.length];
}

// 구간 화면 이름 (v1.4 — 구간 1 은 '배우는 언덕', 나머지는 지형 성격 이름)
export function zoneName(zone)
{
    if (zone === 1) return '배우는 언덕';
    const n = DATA.zones.length;
    const i = zone - 1;
    const idx = i < n ? i : DATA.loopFrom + ((i - DATA.loopFrom) % (n - DATA.loopFrom));
    return KIND_NAME[DATA.zones[idx].kind] ?? '';
}

export const C = {
    ink: '#1d1030',
    body: '#e8fbff',
    glow: '#7ff0ff',
    gold: '#ffd27a',
    mireTop: '#bc72a6',
    mireSplash: '#9a5a88',
    xn: '#ffb347',
    mireTooth: '#c07aa8',
    mireLow: '#5a2e4a',
    warn: '#ff8a6a',
    text: '#fff8ec',
    sub: '#d9c4d6',
    fire1: '#ffd27a',
    fire2: '#ff7a2f',
    fire3: '#c2304a',
    feverText: '#ffb347',
    sand: '#c9a27a',
    deep: '#0e0a12',
    stone: '#4a3a52',
    stoneHi: '#8d7398',
    cold: '#8a8794',
    sun: '#fff0c8',
    sunGlow: '#ffb36b',
    beam: '#ffe9b0',
    red: '#ff4d6a',
    panelEdge: '#3a2550',
    overDim: '#0b0a1c',
    updraftHi: '#bff4ff',
    gloss: '#e9b6dc',
};

export const FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export const KIND_NAME = {
    ripple: '잔물결',
    longslope: '긴 비탈',
    mire: '수렁',
    updraft: '기류',
    cliff: '벼랑',
    mix: '섞임',
};

// 카메라 (style.md v2 '카메라') — yExag 는 그림 전용 세로 과장(물리 · 판정은 그대로)
export const CAM = {
    yExagPhone: 2.0,
    yExagPc: 1.4,
    zoneHFrac: 0.28,         // style 22% 에서 올림: ampJitter 평균(0.925) · 공중 줌아웃을 빼고도 실제 골~마루가 18~20% 넘게 (T-10 ③ · T-17 측정). capW 가 먼저 걸리는 구간은 그대로
    capWPhone: 1.45,         // 언덕 하나가 화면 폭 capW 배를 넘지 않게
    floorWPhone: 0.75,
    capWPc: 0.60,
    floorWPc: 0.30,
    baseAtPhone: 0.63,       // 지면 중심선(별 x ±0.5 wave 평균) 화면 높이 비율
    baseAtPc: 0.70,
    baseMax: 0.80,           // 줌아웃 중에도 기준선은 63~80% 사이
    baseRate: 5,             // 기준선 따라감 k = 5/s
    baseSamples: 16,
    minZoom: 0.45,
    speedZoom: 0.85,         // 빠를 때 줌아웃 — 공중에서만 (지면에서 언덕이 작아지지 않게, T-10 ③)
    outRate: 2.5,
    inRate: 1.2,
    inRateGround: 2.4,       // 착지 뒤 지면에서는 더 빨리 줌인 — 언덕이 작게 남아 있지 않게 (T-10 ③)
    starXPhone: 0.24,
    starXPc: 0.30,
    lookAhead: 0.04,
    lookAheadSpeed: 0.8,
    starTop: 0.22,
    firstLiftMul: 0.9,
    firstLiftTime: 0.6,
    z0Time: 1.2,
};

// 경사 띠 · 예고 판정색 (style.md v2)
export const SLOPE_RIM = { down: '#ffd27a', flat: '#d9c4d6', up: '#8a6a78' };
export const QUALITY = { perfect: '#ffd27a', ok: '#fff8ec', thud: '#ff4d6a', none: '#fff8ec' };
export const DEEP_INK = '#0e0a12';
export const deepOf = (dune) => mix(dune, DEEP_INK, 0.6);

// ── 색 ───────────────────────────────────────────
const cache = new Map();
export function rgb(hex)
{
    let v = cache.get(hex);
    if (v === undefined)
    {
        const n = parseInt(hex.slice(1), 16);
        v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        cache.set(hex, v);
    }
    return v;
}
export function hex(c)
{
    return '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
}
export function mix(a, b, t)
{
    const A = rgb(a);
    const B = rgb(b);
    return hex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}
export function rgba(h, a)
{
    const c = rgb(h);
    return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}
export function brighten(h, f)
{
    const c = rgb(h);
    return hex(c.map((x) => x + (255 - x) * f));
}
export function mixPal(a, b, t)
{
    return { top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t), hor: mix(a.hor, b.hor, t), dune: mix(a.dune, b.dune, t) };
}

// ── 이징 ─────────────────────────────────────────
export const ease = {
    outQuad: (t) => 1 - (1 - t) * (1 - t),
    inQuad: (t) => t * t,
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inCubic: (t) => t * t * t,
    inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    outBack: (t) =>
    {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
