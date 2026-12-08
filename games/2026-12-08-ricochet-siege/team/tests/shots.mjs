// 기능 : QA 재현용 스크린샷 — seed 고정 · fastForward 로 거인 등장 · 거인 위험 띠(R24) · 거인 닿음 · 3단계 붐빔 · 바꾸어 담기 카드(R39) · 끝 화면(R38)을 찍는다 (테스트가 아니라 손으로 돌리는 도구)
//   node games/2026-12-08-ricochet-siege/team/tests/shots.mjs   → artifacts/qa/2026-12-08-ricochet-siege/<view>-<이름>.png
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

// cond 가 참이 될 때까지 sec 초씩 빨리 돌린다 (auto = 자동 조준 · 가운데 카드)
const until = (page, sec, auto, cond, max = 400) => page.evaluate(([s, a, cs, m]) =>
{
    const f = new Function('c', `return (${cs});`);
    for (let i = 0; i < m; ++i)
    {
        const c = window.__game.core();
        if (f(c) || c.scene === 'over') return c;
        if (!a && c.scene !== 'play') window.__game.fastForward(0.5, true); // 레벨업은 자동으로 넘긴다
        else window.__game.fastForward(s, a);
    }
    return window.__game.core();
}, [sec, auto, cond.toString().replace(/^\(?c\)?\s*=>\s*/, ''), max]);

async function shot(page, view, name, c, wait = 150)
{
    await page.waitForTimeout(wait);
    await page.screenshot({ path: path.join(OUT, `${view}-${name}.png`) });
    console.log(view, name, `scene ${c.scene} stage ${c.stage} hearts ${c.hearts} score ${c.score}`, c.boss ? `boss y+h ${(c.boss.y + c.boss.h).toFixed(0)} hp ${c.boss.hp}` : '', c.overCause ?? '');
}

for (const view of ['phone', 'pc'])
{
    const ctx = await browser.newContext(VIEWS[view]);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${view}: ${m.text()} ${m.location()?.url ?? ''}`); });
    page.on('pageerror', (e) => errors.push(`${view}: ${e.message}`));
    await page.goto(`${base}/games/${ID}/`);
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.seed(6));
    const { width, height } = VIEWS[view].viewport;
    if (view === 'phone') await page.touchscreen.tap(width / 2, height / 2);
    else await page.mouse.click(width / 2, height / 2);
    await page.waitForTimeout(300);

    // 1. 첫 거인 등장 (T-10 · T-12: 거인 안에 돌 없음)
    let c = await until(page, 1, true, (c) => c.boss !== null);
    await page.evaluate(() => window.__game.fastForward(1.5, false));
    await shot(page, view, 'boss1', await page.evaluate(() => window.__game.core()));
    // 2. 거인을 쏘지 않고 위험 띠까지 (R24 "하트 −N" 판)
    c = await until(page, 0.2, false, (c) => c.boss !== null && c.boss.danger === true);
    await shot(page, view, 'boss-warn', c);
    // 3. 경계선에 닿음 (R24: 하트 −bossHitHearts · 밀려 올라감 · 즉사 없음)
    const h0 = c.hearts;
    c = await until(page, 1 / 30, false, (c) => c.boss === null || c.events.some((e) => e.type === 'bossCrash'), 3000);
    console.log(view, 'crash', `hearts ${h0} → ${c.hearts}`, c.scene);
    await shot(page, view, 'boss-crash', c, 60);
    // 손을 놓고 끝까지 (R38 끝난 이유 — 거인이면 'boss')
    c = await until(page, 0.2, false, (c) => c.scene === 'over', 3000);
    await shot(page, view, `over-${c.overCause}`, c, 1200);
    // 새 판 (seed 2): 자동 조준으로 끝까지
    await page.goto(`${base}/games/${ID}/`);
    await page.waitForFunction(() => window.__game);
    await page.evaluate(() => window.__game.seed(2));
    if (view === 'phone') await page.touchscreen.tap(width / 2, height / 2);
    else await page.mouse.click(width / 2, height / 2);
    await page.waitForTimeout(300);
    // 4. 바꾸어 담기 카드 (R39) — 레벨업에서 카드가 뜬 채로
    c = await until(page, 0.1, true, (c) => c.scene === 'levelup' && c.cards.some((k) => k.type === 'reforge'), 6000);
    if (c.scene === 'levelup') await shot(page, view, 'reforge-card', c, 400);
    // 5. 3단계 붐빔 (T-13 · T-16: 마당 안 글자가 돌 숫자를 가리지 않음)
    c = await until(page, 1, true, (c) => c.stage === 3 && c.scene === 'play');
    if (c.scene !== 'over') await shot(page, view, 'stage3', c, 300);
    c = await until(page, 0.5, true, (c) => c.stage === 3 && c.scene === 'play' && c.enemies.length >= 40, 200);
    if (c.scene !== 'over') await shot(page, view, 'stage3-crowded', c, 100);
    // 6. 끝 화면 (R38 끝난 이유)
    c = await until(page, 5, true, (c) => c.scene === 'over');
    await shot(page, view, 'over', c, 1200);
    await ctx.close();
}
console.log(errors.length === 0 ? '콘솔 에러 0' : `콘솔 에러 ${errors.length}: ${errors.slice(0, 5).join(' | ')}`);
await browser.close();
server.close();
