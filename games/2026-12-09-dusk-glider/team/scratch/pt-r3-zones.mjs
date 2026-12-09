// 플레이테스터 라운드 3 — 데모 조종으로 구간 3 · 4 · 5 · 7 에 가서 1.5초마다 찍는다 (수렁 · 기류 · 별가루가 보이나)
import fs from 'node:fs';
import { VIEWS, serve, launchBrowser } from '/home/user/daily-games/tools/lib/web.mjs';
const view = process.argv[2] ?? 'phone';
const ID = '2026-12-09-dusk-glider';
const OUT = `/home/user/daily-games/artifacts/play/${ID}/playtester/r3-zones-${view}`;
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const server = await serve(); const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser(); const ctx = await browser.newContext(VIEWS[view]); const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(String(e)));
await page.goto(`${base}/games/${ID}/`); await page.waitForFunction(() => window.__game !== undefined);
await page.evaluate(() => window.__game.seed(5));
await page.keyboard.down('Space'); await page.waitForTimeout(60); await page.keyboard.up('Space');
await page.evaluate(() => window.__game.autopilot(true));
for (const z of [1, 3, 4, 5, 7]) {
  // 구간 z 에 닿을 때까지 빨리 감기(해가 모자라면 더해 준다 — 보기 확인용)
  for (let i = 0; i < 400; i++) {
    const st = await page.evaluate((z) => { const g = window.__game.core(); g.daylight = Math.max(g.daylight, 60); return window.__game.fastForward(0.5, true); }, z);
    if (st.level >= z) break;
  }
  let mireSeen = 0, updSeen = 0, dustSeen = 0;
  for (let k = 0; k < 16; k++) {
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => { const g = window.__game.core(); const v = window.__game.view(); const half = v.W / v.k;
      const near = (l) => (l || []).filter(o => (o.x1 ?? o.x ?? o.x0) > g.x - half * 0.3 && (o.x0 ?? o.x) < g.x + half).length;
      g.daylight = Math.max(g.daylight, 60);
      return { z: g.zone, mires: near(g.mires), upd: near(g.updrafts), dust: (g.dust || []).filter(d => !d.taken && d.x > g.x - half*0.3 && d.x < g.x + half).length }; });
    if (info.mires) mireSeen++; if (info.upd) updSeen++; if (info.dust) dustSeen++;
    await page.screenshot({ path: `${OUT}/z${z}-${String(k).padStart(2, '0')}${info.mires ? '-mire' : ''}${info.upd ? '-upd' : ''}${info.dust ? '-dust' : ''}.png` });
  }
  console.log('zone', z, 'shots with mire', mireSeen, 'updraft', updSeen, 'dust', dustSeen, '/16');
}
console.log('errors', errs);
await browser.close(); server.close();
