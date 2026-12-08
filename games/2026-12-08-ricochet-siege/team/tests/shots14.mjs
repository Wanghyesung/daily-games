// 기능 : QA 재현용 스크린샷 (v1.4) — 새 돌 알림(R44) · 알림이 걷힐 때 · 위험 띠 경고(R43) · 충격파(R42) · 끝 힌트(R38 표)
//   node games/2026-12-08-ricochet-siege/team/tests/shots14.mjs → artifacts/qa/2026-12-08-ricochet-siege/v14-<view>-<이름>.png (테스트가 아님)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launchBrowser, VIEWS } from '../../../../tools/lib/web.mjs';

const ID = '2026-12-08-ricochet-siege';
const OUT = path.join(ROOT, 'artifacts', 'qa', ID);
fs.mkdirSync(OUT, { recursive: true });
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser();
const errors = [];
const ff = (page, sec, auto, stopOn) => page.evaluate(([s, a, o]) => { window.__game.fastForward(s, a, 1 / 30, o); return window.__game.core(); }, [sec, auto, stopOn]);
async function shot(page, view, name, wait = 0)
{
    if (wait > 0) await page.waitForTimeout(wait);
    await page.screenshot({ path: path.join(OUT, `v14-${view}-${name}.png`) });
    const c = await page.evaluate(() => window.__game.core());
    console.log(view, name, `scene ${c.scene} t ${c.elapsed.toFixed(1)} hearts ${c.hearts} danger ${c.dangerCount} seen ${c.seenTraits.join(',')}`, c.overCause ?? '');
}
for (const view of ['phone', 'pc'])
{
    const ctx = await browser.newContext(VIEWS[view]);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${view}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${view}: ${e.message}`));
    await page.goto(`${base}/games/${ID}/`);
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.seed(7));
    const { width, height } = VIEWS[view].viewport;
    if (view === 'phone') await page.touchscreen.tap(width / 2, height / 2);
    else await page.mouse.click(width / 2, height / 2);
    await page.waitForTimeout(300);
    // 쏘지 않는 판
    await ff(page, 60, false, 'traitNew');
    await shot(page, view, 'traitNew', 300);
    for (const ms of [1900, 2300, 2500, 2700]) await shot(page, view, `traitNew-${ms}`, ms - (ms === 1900 ? 300 : [1900, 2300, 2500].find((x, i, a) => a[i + 1] === ms) ?? 0));
    await ff(page, 60, false, 'dangerWarn');
    await shot(page, view, 'dangerWarn', 300);
    await ff(page, 60, false, 'shock');
    await shot(page, view, 'shock', 80);
    let c = await ff(page, 120, false, null);
    for (let i = 0; i < 20 && c.scene !== 'over'; ++i) c = await ff(page, 30, false, null);
    await shot(page, view, `over-${c.overCause}`, 1300);
    await ctx.close();
}
console.log(errors.length === 0 ? '콘솔 에러 0' : `콘솔 에러 ${errors.length}: ${errors.slice(0, 5).join(' | ')}`);
await browser.close();
server.close();
