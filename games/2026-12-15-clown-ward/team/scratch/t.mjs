import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('../../../..');
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; try { const d = fs.readFileSync(f.endsWith('/') ? f + 'index.html' : f); const ext = path.extname(f); r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json' }[ext] ?? 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } }).listen(8765);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', (m) => m.type() === 'error' && console.log('ERR', m.text()));
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
await p.goto('http://localhost:8765/games/2026-12-15-clown-ward/?debug&seed=3');
await p.waitForFunction(() => window.__game?.state().scene === 'title', null, { timeout: 60000 });
await p.keyboard.press('Enter');
await p.waitForTimeout(800);
const st = () => p.evaluate(() => ({ g: window.__game.state(), lives: window.__ward.s.lives, keys: window.__ward.s.keys, need: window.__ward.s.need, open: window.__ward.s.open, clown: window.__ward.clown, hidden: window.__ward.s.hidden !== null, bat: Math.round(window.__ward.s.battery), floor: window.__ward.s.floor, hero: window.__ward.hero, items: window.__ward.items.length }));
console.log('start', JSON.stringify(await st()));
await p.waitForTimeout(5200);
for (let i = 0; i < 30; ++i) { await p.keyboard.press('KeyV'); await p.waitForTimeout(700); const x = await st(); if (x.g.scene === 'end') { console.log('end', JSON.stringify(x)); break; } }
console.log('pre', JSON.stringify(await st()));
await p.keyboard.press('Enter'); await p.waitForTimeout(600);
console.log('again', JSON.stringify(await st()));
for (let f = 0; f < 3; ++f) { await p.keyboard.press('KeyK'); await p.waitForTimeout(300); console.log('keys', JSON.stringify(await st())); await p.keyboard.press('KeyN'); await p.waitForTimeout(800); console.log('exit', JSON.stringify(await st())); }
console.log('fear', await p.evaluate(() => document.getElementById('fear').style.opacity));
await b.close(); srv.close();
