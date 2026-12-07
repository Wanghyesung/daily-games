// 기능 : 게임을 진짜 브라우저(폰 · PC 화면)로 열고 눌러 본다 — 에러 · 빈 화면 · 가로 넘침 · 외부 요청을 잡는다
//   node tools/smoke.mjs                 games.json 맨 앞(오늘) 게임
//   node tools/smoke.mjs <id> [<id>...]   고른 게임
//   node tools/smoke.mjs --changed <ref>  <ref> 이후 바뀐 게임 (Actions 가 쓴다)
//   node tools/smoke.mjs --all           전부
//   스크린샷: artifacts/<id>-<phone|pc>-<1-start|2-play>.png — 직접 열어 본다
//   로컬 Windows: SMOKE_CHANNEL=msedge 면 설치된 Edge 로 돈다
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACTS = path.join(ROOT, 'artifacts');
const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
    '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.md': 'text/markdown; charset=utf-8',
};
const VIEWS = {
    phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    pc: { viewport: { width: 1280, height: 800 } },
};

function pickTargets(argv)
{
    const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'games.json'), 'utf8'));
    if (argv[0] === '--all')
    {
        return games.map((g) => g.id);
    }
    if (argv[0] === '--changed')
    {
        const out = execFileSync('git', ['diff', '--name-only', `${argv[1]}...HEAD`, '--', 'games/'], { cwd: ROOT, encoding: 'utf8' });
        const ids = new Set(out.split('\n').map((l) => l.split('/')[1]).filter((id) => id && fs.existsSync(path.join(ROOT, 'games', id, 'index.html'))));
        return [...ids];
    }
    if (argv.length > 0)
    {
        return argv;
    }
    return games.length > 0 ? [games[0].id] : [];
}

function serve()
{
    const server = http.createServer((req, res) =>
    {
        const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let file = path.normalize(path.join(ROOT, urlPath));
        if (file.startsWith(ROOT) === false)
        {
            res.writeHead(403).end();
            return;
        }
        if (fs.existsSync(file) === true && fs.statSync(file).isDirectory() === true)
        {
            file = path.join(file, 'index.html');
        }
        if (fs.existsSync(file) === false)
        {
            res.writeHead(404).end('not found');
            return;
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// 화면에 무엇이 있는지 — 큰 canvas 의 색 가짓수(3픽셀마다, 64 까지), 보이는 글자 수, 가로 넘침
function probe(page)
{
    return page.evaluate(() =>
    {
        let colors = 0;
        let canvases = 0;
        for (const c of document.querySelectorAll('canvas'))
        {
            const r = c.getBoundingClientRect();
            if (r.width < 100 || r.height < 100 || c.width === 0 || c.height === 0)
            {
                continue;
            }
            ++canvases;
            const ctx = c.getContext('2d');
            if (ctx === null)
            {
                continue;
            }
            const data = ctx.getImageData(0, 0, c.width, c.height).data;
            const set = new Set();
            for (let i = 0; i < data.length && set.size < 64; i += 4 * 3)
            {
                set.add((data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3]);
            }
            colors = Math.max(colors, set.size);
        }
        return {
            canvases,
            colors,
            text: document.body.innerText.trim().length,
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
        };
    });
}

async function play(page, view)
{
    const { width, height } = VIEWS[view].viewport;
    const spots = [[0.5, 0.5], [0.5, 0.75], [0.25, 0.6], [0.75, 0.6], [0.5, 0.3], [0.5, 0.85]];
    if (view === 'phone')
    {
        for (let round = 0; round < 3; ++round)
        {
            for (const [x, y] of spots)
            {
                await page.touchscreen.tap(width * x, height * y);
                await page.waitForTimeout(150);
            }
        }
        return;
    }
    await page.mouse.click(width / 2, height / 2);
    for (const key of ['Enter', 'Space'])
    {
        await page.keyboard.press(key);
        await page.waitForTimeout(150);
    }
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'];
    for (let round = 0; round < 2; ++round)
    {
        for (const key of keys)
        {
            await page.keyboard.down(key);
            await page.waitForTimeout(120);
            await page.keyboard.up(key);
        }
        for (const [x, y] of spots)
        {
            await page.mouse.move(width * x, height * y);
            await page.mouse.click(width * x, height * y);
            await page.waitForTimeout(100);
        }
    }
}

async function runOne(browser, base, id, view)
{
    const problems = [];
    const warnings = [];
    const context = await browser.newContext(VIEWS[view]);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => problems.push(`JS 에러: ${e.message}`));
    page.on('console', (m) =>
    {
        // 'Failed to load resource' 는 아래 response 가 주소와 함께 잡는다 (favicon 은 뺀다)
        if (m.type() === 'error' && m.text().startsWith('Failed to load resource') === false)
        {
            problems.push(`콘솔 에러: ${m.text()}`);
        }
    });
    page.on('request', (r) =>
    {
        const url = r.url();
        if (url.startsWith(base) === false && url.startsWith('data:') === false && url.startsWith('blob:') === false)
        {
            problems.push(`외부 요청: ${url}`);
        }
    });
    page.on('response', (r) =>
    {
        if (r.status() >= 400 && r.url().endsWith('/favicon.ico') === false)
        {
            problems.push(`${r.status()}: ${r.url().replace(base, '')}`);
        }
    });

    const shot = (step) => path.join(ARTIFACTS, `${id}-${view}-${step}.png`);
    try
    {
        await page.goto(`${base}/games/${id}/`, { waitUntil: 'load' });
        await page.waitForTimeout(1200);
        const before = await page.screenshot({ path: shot('1-start') });
        const start = await probe(page);
        if (start.colors < 2 && start.text === 0)
        {
            problems.push('시작 화면이 비었다 (canvas 한 가지 색, 글자 없음)');
        }

        await play(page, view);
        await page.waitForTimeout(1500);
        const after = await page.screenshot({ path: shot('2-play') });
        const end = await probe(page);
        if (end.colors < 2 && end.text === 0)
        {
            problems.push('누른 뒤 화면이 비었다');
        }
        if (view === 'phone' && Math.max(start.overflowX, end.overflowX) > 1)
        {
            problems.push(`폰 화면에서 가로로 ${Math.max(start.overflowX, end.overflowX)}px 넘친다`);
        }
        if (before.equals(after) === true)
        {
            warnings.push('눌러도 화면이 그대로다 — 조작이 먹는지 스크린샷으로 확인');
        }
    }
    catch (e)
    {
        problems.push(`열거나 누르다 멈췄다: ${e.message.split('\n')[0]}`);
    }
    await context.close();
    return { problems: [...new Set(problems)], warnings };
}

const targets = pickTargets(process.argv.slice(2));
if (targets.length === 0)
{
    console.log('볼 게임이 없다');
    process.exit(0);
}
fs.mkdirSync(ARTIFACTS, { recursive: true });
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: process.env.SMOKE_CHANNEL || undefined });

let failed = 0;
for (const id of targets)
{
    if (fs.existsSync(path.join(ROOT, 'games', id, 'index.html')) === false)
    {
        console.error(`✗ ${id}: games/${id}/index.html 이 없다`);
        ++failed;
        continue;
    }
    for (const view of Object.keys(VIEWS))
    {
        const { problems, warnings } = await runOne(browser, base, id, view);
        console.log(`${problems.length === 0 ? '✓' : '✗'} ${id} (${view})`);
        for (const p of problems)
        {
            console.log(`    - ${p}`);
        }
        for (const w of warnings)
        {
            console.log(`    · ${w}`);
        }
        if (problems.length > 0)
        {
            ++failed;
        }
    }
}
await browser.close();
server.close();

if (failed > 0)
{
    console.error(`브라우저 검사 실패 ${failed}건 — 스크린샷: artifacts/`);
    process.exit(1);
}
console.log(`브라우저 검사 통과 — ${targets.length}개 × 폰 · PC, 스크린샷: artifacts/`);
