// 폰 화면에서 지금 언덕(골~마루) 높이 / 화면 높이 — 구간별 실시간 자동 조종 20초씩
import { VIEWS, serve, launchBrowser } from '../../../../tools/lib/web.mjs';
const view = process.argv[2] ?? 'phone';
const server = await serve();
const browser = await launchBrowser();
const page = await (await browser.newContext(VIEWS[view])).newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/games/2026-12-09-dusk-glider/`);
await page.waitForFunction(() => typeof window.__game?.state === 'function');
await page.mouse.click(200, 400);
await page.evaluate(() => { window.__game.seed(11); window.__game.autopilot(true); });
for (const z of [1, 2, 3, 5])
{
    await page.evaluate((zz) => { const c = window.__game.core(); for (let i = 0; i < 60 * 600 && c.zone < zz; ++i) { c.daylight = Math.max(c.daylight, 60); window.__game.fastForward(1 / 60, true); } }, z);
    const r = [];
    for (let i = 0; i < 30; ++i)
    {
        await page.waitForTimeout(500);
        r.push(await page.evaluate(() =>
        {
            const c = window.__game.core();
            c.daylight = Math.max(c.daylight, 60);
            const v = window.__game.view();
            const ks = c.knots;
            let j = ks.findIndex((k, n) => n + 1 < ks.length && k.x <= c.x && ks[n + 1].x > c.x);
            const big = (a, b) => Math.abs(a.h - b.h);
            // 지금 언덕의 큰 쪽 (골~마루)
            let d = 0;
            for (let q = Math.max(0, j - 1); q <= Math.min(ks.length - 2, j + 1); ++q) d = Math.max(d, big(ks[q], ks[q + 1]));
            return { r: d * v.ky / v.H, g: c.grounded, z: c.zone, kk: v.k / v.k0, d };
        }));
    }
    const vals = r.map((o) => o.r).sort((a, b) => a - b);
    const med = vals[vals.length >> 1];
    const gr = r.filter((o) => o.g).map((o) => o.r).sort((a, b) => a - b);
    console.log(`zone ${z}: median ${(med * 100).toFixed(1)}% min ${(vals[0] * 100).toFixed(1)}% ground-median ${gr.length ? (gr[gr.length >> 1] * 100).toFixed(1) : '-'}% zones ${[...new Set(r.map((o) => o.z))]} k/k0 ${(r.reduce((a, o) => a + o.kk, 0) / r.length).toFixed(2)} d ${(r.reduce((a, o) => a + o.d, 0) / r.length).toFixed(1)}`);
}
await browser.close();
server.close();
