// 기능 : 게임을 진짜 브라우저(PC 1280×720)로 열고 눌러 본다 — 에러 · 빈 화면 · 창 넘침 · 외부 요청 · 테스트 고리를 잡는다
//   node tools/smoke.mjs                 games.json 맨 앞(오늘) 게임
//   node tools/smoke.mjs <id> [<id>...]   고른 게임
//   node tools/smoke.mjs --changed <ref>  <ref> 이후 바뀐 게임 (Actions 가 쓴다)
//   node tools/smoke.mjs --all           전부
//   스크린샷: artifacts/<id>-pc-<1-start|2-play>.png — 직접 열어 본다
//   node tools/smoke.mjs <id> --cover   플레이 중 화면을 games/<id>/cover.jpg 로 저장한다(목록 카드 그림)
//   로컬 Windows: SMOKE_CHANNEL=msedge 면 설치된 Edge 로 돈다
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, VIEWS, TEAM_SINCE, readGames, serve, launchBrowser, screenColors, watchProblems, gameState } from './lib/web.mjs';

const ARTIFACTS = path.join(ROOT, 'artifacts');
const COVER = process.argv.includes('--cover');

function pickTargets(argv)
{
    const games = readGames();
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

async function play(page, view)
{
    const { width, height } = VIEWS[view].viewport;
    const spots = [[0.5, 0.5], [0.5, 0.75], [0.25, 0.6], [0.75, 0.6], [0.5, 0.3], [0.5, 0.85]];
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
            await page.mouse.click(width * x, height * y);
            await page.waitForTimeout(100);
        }
    }
}

async function runOne(browser, base, game, view)
{
    const warnings = [];
    const context = await browser.newContext(VIEWS[view]);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const problems = watchProblems(page, base);
    const shot = (step) => path.join(ARTIFACTS, `${game.id}-${view}-${step}.png`);
    const needHook = (game.date ?? '') >= TEAM_SINCE;

    try
    {
        await page.goto(`${base}/games/${game.id}/`, { waitUntil: 'load' });
        // 3D 는 모델을 받는 동안 'loading' 이다 — 끝날 때까지(최대 30초) 기다린다
        await page.waitForFunction(() => window.__game?.state?.().scene !== 'loading', null, { timeout: 30000 }).catch(() => problems.push('30초 안에 불러오기가 끝나지 않았다'));
        await page.waitForTimeout(1500);
        const before = await page.screenshot({ path: shot('1-start') });
        if (await screenColors(page, before) < 3)
        {
            problems.push('시작 화면이 비었다 (색 1~2 가지)');
        }
        const startState = await gameState(page);
        if (startState === null && needHook === true)
        {
            problems.push('window.__game.state() 가 없다 — QA · 플레이테스터가 상태를 못 읽는다');
        }
        if (startState?.error !== undefined)
        {
            problems.push(`window.__game.state() 에러: ${startState.error}`);
        }

        await play(page, view);
        await page.waitForTimeout(1500);
        const after = await page.screenshot({ path: shot('2-play') });
        if (COVER === true)
        {
            await page.screenshot({ path: path.join(ROOT, 'games', game.id, 'cover.jpg'), type: 'jpeg', quality: 80 });
        }
        if (await screenColors(page, after) < 3)
        {
            problems.push('누른 뒤 화면이 비었다');
        }
        const overflow = await page.evaluate(() => ({
            x: document.documentElement.scrollWidth - window.innerWidth,
            y: document.documentElement.scrollHeight - window.innerHeight,
        }));
        if (overflow.x > 1 || overflow.y > 1)
        {
            const { width, height } = VIEWS[view].viewport;
            problems.push(`${width}×${height} 창을 넘친다 (가로 ${Math.max(0, overflow.x)}px · 세로 ${Math.max(0, overflow.y)}px) — 스크롤 없이 창에 맞춘다`);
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

const games = readGames();
const targets = pickTargets(process.argv.slice(2).filter((a) => a !== '--cover'));
if (targets.length === 0)
{
    console.log('볼 게임이 없다');
    process.exit(0);
}
fs.mkdirSync(ARTIFACTS, { recursive: true });
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser();

let failed = 0;
for (const id of targets)
{
    const game = games.find((g) => g.id === id) ?? { id };
    if (fs.existsSync(path.join(ROOT, 'games', id, 'index.html')) === false)
    {
        console.error(`✗ ${id}: games/${id}/index.html 이 없다`);
        ++failed;
        continue;
    }
    for (const view of Object.keys(VIEWS))
    {
        const { problems, warnings } = await runOne(browser, base, game, view);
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
console.log(`브라우저 검사 통과 — ${targets.length}개 × PC, 스크린샷: artifacts/`);
