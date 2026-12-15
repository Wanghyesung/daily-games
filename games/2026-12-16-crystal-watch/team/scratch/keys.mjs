// 임시: 짓기 · 강화 · 밤 부르기 키가 먹는지 state + DOM 으로 본다 (스크린샷 없음)
import { serve, launchBrowser } from '../../../../tools/lib/web.mjs';
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}`;
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.goto(`${base}/games/2026-12-16-crystal-watch/`);
await page.waitForFunction(() => window.__game?.state().scene === 'title', null, { timeout: 60000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(800);
const txt = (id) => page.$eval('#' + id, (e) => e.textContent + (e.classList.contains('hidden') ? ' [숨김]' : ''));
// 파수꾼 (0,3) → 남쪽 터 (0,7) 로 S 를 누른다
for (let i = 0; i < 8; ++i)
{
    await page.keyboard.down('KeyS'); await page.waitForTimeout(150); await page.keyboard.up('KeyS');
    await page.waitForTimeout(300);
    const t = await txt('tip');
    console.log(i, t, (await page.evaluate(() => window.__game.state().elapsed)));
    if (t.includes('숨김') === false) break;
}
console.log('tip', await txt('tip'), 'crystal', await txt('crystal'));
await page.keyboard.press('Digit1'); await page.waitForTimeout(400);
console.log('after build crystal', await txt('crystal'), 'tip', await txt('tip'));
await page.keyboard.press('KeyE'); await page.waitForTimeout(400);
console.log('after upgrade(E) crystal', await txt('crystal'), 'tip', await txt('tip'));
await page.keyboard.press('KeyE'); await page.waitForTimeout(400);
console.log('upgrade again (should refuse)', await txt('crystal'));
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
console.log('night?', await txt('wave'), await txt('day'));
await page.keyboard.press('Space'); await page.waitForTimeout(300);
await page.waitForTimeout(15000);
console.log('state', JSON.stringify(await page.evaluate(() => window.__game.state())), await txt('day'), await txt('crystal'));
console.log('errors', errs);
await browser.close();
srv.close?.(); process.exit(0);
