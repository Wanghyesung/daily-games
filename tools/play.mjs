// 기능 : 자동 플레이 녹화 — 게임을 N초 동안 막 눌러 보며 몇 초마다 스크린샷과 window.__game.state() 를 남긴다
//   node tools/play.mjs <id> [--seconds 60] [--view phone|pc] [--every 5] [--seed 1]
//   결과: artifacts/play/<id>/<view>/NN-<초>s.png · timeline.json · 끝에 요약
//   QA 는 멈춤 · 에러를, 플레이테스터는 재미 · 흐름을 이걸로 본다
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, VIEWS, serve, launchBrowser, screenColors, watchProblems, gameState } from './lib/web.mjs';

function parseArgs(argv)
{
    const opt = { id: '', seconds: 60, view: 'phone', every: 5, seed: 1 };
    for (let i = 0; i < argv.length; ++i)
    {
        const a = argv[i];
        if (a.startsWith('--') === true)
        {
            opt[a.slice(2)] = a === '--view' ? argv[i + 1] : Number(argv[i + 1]);
            ++i;
        }
        else
        {
            opt.id = a;
        }
    }
    return opt;
}

// 같은 seed 면 같은 입력 순서 — 결과를 다시 볼 수 있게
function rng(seed)
{
    let s = seed >>> 0 || 1;
    return () =>
    {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return (s >>> 0) / 4294967296;
    };
}

async function swipe(cdp, x0, y0, x1, y1)
{
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 6; ++i)
    {
        const t = i / 6;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function act(page, cdp, view, rand)
{
    const { width, height } = VIEWS[view].viewport;
    const x = width * (0.1 + rand() * 0.8);
    const y = height * (0.25 + rand() * 0.7);
    const r = rand();
    if (view === 'phone')
    {
        if (r < 0.6)
        {
            await page.touchscreen.tap(x, y);
        }
        else if (r < 0.9)
        {
            const dx = (rand() - 0.5) * width * 0.6;
            const dy = (rand() - 0.5) * height * 0.4;
            await swipe(cdp, x, y, x + dx, y + dy);
        }
        else
        {
            await swipe(cdp, x, y, x + 1, y + 1);
        }
        return;
    }
    if (r < 0.5)
    {
        const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'Enter'];
        const key = keys[Math.floor(rand() * keys.length)];
        await page.keyboard.down(key);
        await page.waitForTimeout(60 + rand() * 300);
        await page.keyboard.up(key);
    }
    else if (r < 0.85)
    {
        await page.mouse.click(x, y);
    }
    else
    {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + (rand() - 0.5) * 300, y + (rand() - 0.5) * 200, { steps: 6 });
        await page.mouse.up();
    }
}

const opt = parseArgs(process.argv.slice(2));
if (opt.id === '' || fs.existsSync(path.join(ROOT, 'games', opt.id, 'index.html')) === false)
{
    console.error('쓰는 법: node tools/play.mjs <id> [--seconds 60] [--view phone|pc] [--every 5] [--seed 1]');
    process.exit(2);
}
if (VIEWS[opt.view] === undefined)
{
    console.error(`--view 는 ${Object.keys(VIEWS).join(' · ')}`);
    process.exit(2);
}

const outDir = path.join(ROOT, 'artifacts', 'play', opt.id, opt.view);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser();
const context = await browser.newContext(VIEWS[opt.view]);
const page = await context.newPage();
page.setDefaultTimeout(20000);
const problems = watchProblems(page, base);
const cdp = await context.newCDPSession(page);
const rand = rng(opt.seed);

await page.goto(`${base}/games/${opt.id}/`, { waitUntil: 'load' });
await page.evaluate((s) => window.__game?.seed?.(s), opt.seed).catch(() => {});
await page.waitForTimeout(1000);

const timeline = [];
let lastShot = null;
let sameCount = 0;
let maxSame = 0;
let restarts = 0;
const start = Date.now();
let nextShot = 0;
let index = 0;

while (Date.now() - start < opt.seconds * 1000)
{
    const t = (Date.now() - start) / 1000;
    if (t >= nextShot)
    {
        const file = path.join(outDir, `${String(index).padStart(2, '0')}-${Math.round(t)}s.png`);
        const png = await page.screenshot({ path: file });
        const state = await gameState(page);
        const colors = await screenColors(page, png);
        timeline.push({ t: Math.round(t * 10) / 10, shot: path.relative(ROOT, file).split(path.sep).join('/'), state, colors, errors: problems.length });
        sameCount = lastShot !== null && png.equals(lastShot) === true ? sameCount + 1 : 0;
        maxSame = Math.max(maxSame, sameCount);
        lastShot = png;
        ++index;
        nextShot += opt.every;
        // 끝 화면이면 다시 시작해 본다 (한 번 더)
        if (state !== null && state.alive === false)
        {
            ++restarts;
        }
    }
    await act(page, cdp, opt.view, rand);
    await page.waitForTimeout(80 + rand() * 250);
}

fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify({ id: opt.id, view: opt.view, seconds: opt.seconds, seed: opt.seed, problems: [...new Set(problems)], timeline }, null, 2));
await browser.close();
server.close();

const scores = timeline.map((e) => e.state?.score).filter((v) => typeof v === 'number');
const scenes = [...new Set(timeline.map((e) => e.state?.scene).filter(Boolean))];
const levels = timeline.map((e) => e.state?.level).filter((v) => typeof v === 'number');
console.log(`플레이 ${opt.seconds}초 (${opt.view}) — 스크린샷 ${timeline.length}장: ${path.relative(ROOT, outDir).split(path.sep).join('/')}/`);
console.log(`  상태: ${timeline[0]?.state === null ? 'window.__game 없음' : `장면 ${scenes.join(' → ') || '-'} · 점수 ${scores.length > 0 ? `${Math.min(...scores)} → ${Math.max(...scores)}` : '-'} · 단계 ${levels.length > 0 ? Math.max(...levels) : '-'} · 끝 화면 ${restarts}번 봄`}`);
if (maxSame >= 3)
{
    console.log(`  · 스크린샷이 ${maxSame + 1}장 연속 같다 — 멈췄거나 입력이 안 먹는지 확인`);
}
const uniq = [...new Set(problems)];
for (const p of uniq)
{
    console.log(`  - ${p}`);
}
if (uniq.length > 0)
{
    console.error(`플레이 중 문제 ${uniq.length}개`);
    process.exit(1);
}
console.log('플레이 중 에러 없음');
