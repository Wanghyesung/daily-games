// 기능 : seed 난수 (mulberry32) — 규칙 코어의 유일한 무작위. 같은 seed = 같은 수열
export function makeRng(seed)
{
    let a = (seed >>> 0) || 1;
    return () =>
    {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// 두 수를 섞어 하위 seed 를 만든다 (구간마다 따로 난수 — 생성 시점과 무관하게 결정적)
export function mixSeed(a, b)
{
    let h = (a >>> 0) ^ Math.imul((b >>> 0) + 0x9E3779B9, 0x85EBCA6B);
    h = Math.imul(h ^ (h >>> 16), 0x7FEB352D);
    h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
    return (h ^ (h >>> 16)) >>> 0;
}
