// 보스 마당 확인: ?room=7 로 열고 몇 초 동안 베기 · 대시를 섞어 누른다
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('.');
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (q.url.split('?')[0].endsWith('/')) f = path.join(f, 'index.html'); try { const t = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.ogg': 'audio/ogg' }[path.extname(f)] ?? 'application/octet-stream'; r.writeHead(200, { 'content-type': t }); r.end(fs.readFileSync(fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f)); } catch { r.writeHead(404); r.end(); } }).listen(8765);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(`http://localhost:8765/games/2026-12-10-ember-warden/?room=${process.argv[2] ?? 7}`);
await p.waitForFunction(() => window.__game?.state().scene === 'title', null, { timeout: 60000 });
await p.keyboard.press('Enter');
for (let i = 0; i < 16; ++i) { await p.mouse.move(640, 250); await p.mouse.down(); await p.waitForTimeout(400); await p.mouse.up(); if (i % 3 === 0) await p.keyboard.press('Space'); if (i === 6) await p.screenshot({ path: 'games/2026-12-10-ember-warden/team/scratch/boss.png' }); }
console.log(JSON.stringify(await p.evaluate(() => window.__game.state())), errs);
await b.close(); srv.close();
