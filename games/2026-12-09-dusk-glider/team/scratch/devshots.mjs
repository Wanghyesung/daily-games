// 개발팀 확인용 스크린샷 — node games/2026-12-09-dusk-glider/team/scratch/devshots.mjs [phone|pc]
//   구간 1 · 3 · 5, 공중 예고, 쿵 순간, 끝 화면 → artifacts/dev/<view>/
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, VIEWS, serve, launchBrowser } from '../../../../tools/lib/web.mjs';

const ID = '2026-12-09-dusk-glider';
const view = process.argv[2] ?? 'phone';
const out = path.join(ROOT, 'artifacts', 'dev', view);
fs.mkdirSync(out, { recursive: true });
const server = await serve();
const browser = await launchBrowser();
const ctx = await browser.newContext(VIEWS[view]);
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/games/${ID}/`);
await page.waitForFunction(() => typeof window.__game?.state === 'function');
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, '00-title.png') });
await page.evaluate(() => window.__game.seed(7));
await page.mouse.click(200, 400);
await page.evaluate(() => window.__game.seed(7));
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.autopilot(true));
const shot = async (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
// 첫 공중 (힌트 ↓)
await page.evaluate(() => { let i = 0; while (window.__game.core().grounded && i++ < 600) window.__game.fastForward(1 / 60, true); for (let k = 0; k < 18; ++k) window.__game.fastForward(1 / 60, true); });
await page.waitForTimeout(30);
await shot('01-z1-air');
// 쿵 찾기
const thud = async (name) =>
{
    const ok = await page.evaluate(() =>
    {
        const c = window.__game.core();
        const n0 = c.landCount.thud;
        for (let i = 0; i < 60 * 60 && c.landCount.thud === n0 && c.alive; ++i) window.__game.fastForward(1 / 60, false);
        return c.landCount.thud > n0;
    });
    await page.waitForTimeout(90);
    if (ok) await shot(name);
};
await thud('02-z1-thud');
const toZone = async (z, name) =>
{
    await page.evaluate((zz) =>
    {
        const c = window.__game.core();
        // 해가 다 지지 않게 해를 채워 가며 간다(확인용)
        for (let i = 0; i < 60 * 600 && c.zone < zz && c.alive; ++i)
        {
            c.daylight = Math.max(c.daylight, 40);
            window.__game.fastForward(1 / 60, true);
        }
        for (let i = 0; i < 60 * 3; ++i) window.__game.fastForward(1 / 60, true);
    }, z);
    await page.waitForTimeout(1300);
    await shot(`${name}-ground`);
    await page.evaluate(() =>
    {
        const c = window.__game.core();
        let i = 0;
        while (!(c.grounded === false && c.airTime > 0.35) && i++ < 60 * 20) window.__game.fastForward(1 / 60, true);
    });
    await page.waitForTimeout(30);
    await shot(`${name}-air`);
};
await toZone(2, '03-z2');
await toZone(3, '04-z3');
for (const nm of ['04-z3-mire-a', '04-z3-mire-b'])
{
    await page.evaluate(() =>
    {
        const c = window.__game.core();
        const v = window.__game.view();
        const span = v.W / v.k;
        for (let i = 0; i < 60 * 120; ++i)
        {
            c.daylight = Math.max(c.daylight, 40);
            window.__game.fastForward(1 / 60, true);
            if (c.mires.some((m) => m.x0 > c.x + span * 0.1 && m.x0 < c.x + span * 0.35)) break;
        }
    });
    await page.waitForTimeout(150);
    await shot(nm);
    await page.evaluate(() => { for (let i = 0; i < 60 * 3; ++i) window.__game.fastForward(1 / 60, true); });
}
await toZone(4, '05-z4');
await toZone(5, '06-z5');
await thud('07-z5-thud');
await toZone(6, '08-z6');
await page.evaluate(() => { const c = window.__game.core(); c.daylight = 0.5; });
await page.waitForTimeout(4000);
await shot('09-over');
console.log(JSON.stringify(await page.evaluate(() => window.__game.state())));
console.log('errors', errors.length, errors.slice(0, 5));
await browser.close();
server.close();
