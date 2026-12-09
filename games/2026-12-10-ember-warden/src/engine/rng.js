// 기능 : seed 로 고정되는 무작위 — window.__game.seed(n) 으로 같은 판을 다시 볼 수 있게
export function makeRng(seed = 1)
{
    let s = seed >>> 0 || 1;
    const rng = () =>
    {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.reseed = (n) => { s = n >>> 0 || 1; };
    rng.range = (a, b) => a + (b - a) * rng();
    rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
    return rng;
}
