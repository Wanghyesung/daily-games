// 기능 : seed 로 고정되는 난수 (mulberry32). 코어의 모든 무작위는 이것만 쓴다.
export function makeRng(seed)
{
    let a = (seed >>> 0) || 1;
    const next = () =>
    {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)); // 양끝 포함
    next.pick = (arr) => arr[Math.floor(next() * arr.length)];
    return next;
}
