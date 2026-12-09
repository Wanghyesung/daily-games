// 기능 : 진짜 브라우저에서 테스트 고리 · R15(끝 · 최고 점수 · 탭 숨김/일시정지 멈춤) · 한 번 더 지연(design '화면/끝') · 음소거 · 키보드 · 가로 넘침 · 콘솔 에러
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launchBrowser, VIEWS, watchProblems } from '../../../../tools/lib/web.mjs';
import { DATA } from '../../data.js';

const ID = '2026-12-09-dusk-glider';
const KEY = `${ID}:best`;
const st = (page) => page.evaluate(() => window.__game.state());
const wait = (page, ms) => page.waitForTimeout(ms);

async function hide(page, hidden)
{
    await page.evaluate((h) =>
    {
        Object.defineProperty(document, 'hidden', { value: h, configurable: true });
        Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
}

async function finish(page)
{
    return page.evaluate(() =>
    {
        let s = window.__game.state();
        for (let i = 0; i < 60 && s.scene !== 'over'; ++i) s = window.__game.fastForward(30, false);
        return s;
    });
}

async function open(browser, base, view)
{
    const ctx = await browser.newContext(VIEWS[view]);
    const page = await ctx.newPage();
    const problems = watchProblems(page, base);
    await page.goto(`${base}/games/${ID}/`);
    await page.waitForFunction(() => typeof window.__game?.state === 'function');
    return { ctx, page, problems };
}

test('브라우저 폰 390×844: 고리 · 시작 · 누름 · 일시정지 · 음소거 · 탭 숨김 · 끝 · 최고 점수 · 한 번 더 (R1 · R15)', { timeout: 120000 }, async () =>
{
    const server = await serve();
    const base = `http://127.0.0.1:${server.address().port}`;
    const browser = await launchBrowser();
    try
    {
        const { ctx, page, problems } = await open(browser, base, 'phone');
        const { width: W, height: H } = VIEWS.phone.viewport;

        // 고리 모양 (CLAUDE.md: { scene, score, level, alive, elapsed })
        const s0 = await st(page);
        for (const k of ['scene', 'score', 'level', 'alive', 'elapsed']) assert.ok(k in s0, `state().${k} 없음`);
        assert.equal(s0.scene, 'title');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, '가로 넘침');
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('canvas')).touchAction), 'none', 'touch-action');

        // 시작: 탭 → play
        await page.evaluate(() => window.__game.seed(5));
        await page.touchscreen.tap(W / 2, H / 2);
        await wait(page, 300);
        let s = await st(page);
        assert.equal(s.scene, 'play');
        assert.equal(s.level, 1);
        assert.equal(s.alive, true);
        assert.equal(s.seed, 5, 'seed(n) 가 다음 판에 쓰이지 않음');
        await wait(page, 600);
        assert.ok((await st(page)).elapsed > s.elapsed, 'play 인데 시간이 안 흐름');

        // R1 입력: 누르고 있는 동안 pressing, 떼면 false
        await page.mouse.move(W / 2, H / 2);
        await page.mouse.down();
        await wait(page, 200);
        assert.equal((await st(page)).pressing, true, '누름이 코어에 안 감');
        await page.mouse.up();
        await wait(page, 200);
        assert.equal((await st(page)).pressing, false, '뗌이 코어에 안 감');

        // 음소거 버튼 (오른쪽 위 둘째 칸)
        const m0 = (await st(page)).muted;
        await page.touchscreen.tap(W - 12 - 22, 44 + 8 + 22);
        await wait(page, 150);
        s = await st(page);
        assert.equal(s.muted, !m0, '음소거 버튼이 안 먹음');
        assert.equal(s.scene, 'play', '음소거 탭이 다른 일을 함');
        await page.touchscreen.tap(W - 12 - 22, 44 + 8 + 22);
        await wait(page, 150);
        assert.equal((await st(page)).muted, m0);

        // 일시정지 버튼 (오른쪽 위) → 시간 멈춤 → '계속'
        await page.touchscreen.tap(W - 12 - 22, 22);
        await wait(page, 200);
        s = await st(page);
        assert.equal(s.scene, 'paused', '일시정지 버튼');
        await wait(page, 500);
        assert.equal((await st(page)).elapsed, s.elapsed, '일시정지 중 시간이 흐름 (R15)');
        await page.touchscreen.tap(W / 2, H * 0.6);
        await wait(page, 200);
        assert.equal((await st(page)).scene, 'play', '계속 버튼');

        // R15: 탭이 숨으면 멈춘다
        await hide(page, true);
        await wait(page, 200);
        s = await st(page);
        assert.equal(s.scene, 'paused', '탭 숨김에 멈추지 않음');
        await wait(page, 500);
        assert.equal((await st(page)).elapsed, s.elapsed, '숨김 중 시간이 흐름');
        await hide(page, false);
        await wait(page, 300);
        assert.equal((await st(page)).elapsed, s.elapsed, '돌아오자마자 저절로 흐름');
        await page.touchscreen.tap(W / 2, H * 0.6);
        await wait(page, 200);
        assert.equal((await st(page)).scene, 'play');

        // 일시정지 '처음부터' → 새 판 (design '화면/일시정지')
        await wait(page, 1500);
        const before = await st(page);
        await page.touchscreen.tap(W - 12 - 22, 22);
        await wait(page, 200);
        assert.equal((await st(page)).scene, 'paused');
        await page.touchscreen.tap(W / 2, H * 0.6 + 30 + 16 + 26);
        await wait(page, 300);
        s = await st(page);
        assert.equal(s.scene, 'play', '처음부터');
        assert.ok(s.elapsed < before.elapsed && s.elapsed < 1, `처음부터가 새 판이 아님 (${before.elapsed} → ${s.elapsed})`);
        assert.equal(s.level, 1);

        // R15: 끝 → 최고 점수 저장
        const end = await finish(page);
        assert.equal(end.scene, 'over');
        assert.equal(end.alive, false);
        assert.ok(end.score > 0);
        const saved = Number(await page.evaluate((k) => localStorage.getItem(k), KEY));
        assert.equal(saved, end.score, `localStorage ${KEY}`);

        // '한 번 더' 는 graceTime 이 지나야 먹는다 (실수 탭 막기)
        const again = { x: W / 2, y: H - 120 - 32 };
        await page.touchscreen.tap(again.x, again.y);
        await wait(page, 150);
        assert.equal((await st(page)).scene, 'over', '끝나자마자 탭이 새 판을 시작함');
        await wait(page, (1 + DATA.graceTime) * 1000 + 300);
        await page.screenshot({ path: `${process.cwd()}/artifacts/qa-${ID}-phone-over.png` }).catch(() => {});
        await page.touchscreen.tap(again.x, again.y);
        await wait(page, 300);
        s = await st(page);
        assert.equal(s.scene, 'play', '한 번 더');
        assert.ok(s.elapsed < 1 && s.score < end.score && s.score < 50, `새 판이 처음부터가 아님 (t ${s.elapsed}, 점수 ${s.score})`);
        assert.equal(s.level, 1);
        assert.equal(s.alive, true);

        // 더 낮은 점수로는 최고가 안 덮인다 · 다시 열어도 남는다
        await page.evaluate((k) => localStorage.setItem(k, '99999999'), KEY);
        await page.reload();
        await page.waitForFunction(() => typeof window.__game?.state === 'function');
        await page.touchscreen.tap(W / 2, H / 2);
        await wait(page, 200);
        await finish(page);
        await wait(page, 200);
        assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), '99999999', '낮은 점수가 최고를 덮음');

        assert.deepEqual(problems, [], '콘솔 에러 · 외부 요청');
        await ctx.close();
    }
    finally
    {
        await browser.close();
        server.close();
    }
});

test('브라우저 PC 1280×800: 키보드 — 스페이스 시작/누름, P · Esc 일시정지, M 음소거, 스페이스 한 번 더 (R1 · R15)', { timeout: 120000 }, async () =>
{
    const server = await serve();
    const base = `http://127.0.0.1:${server.address().port}`;
    const browser = await launchBrowser();
    try
    {
        const { ctx, page, problems } = await open(browser, base, 'pc');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, '가로 넘침');
        await page.keyboard.press('Space');
        await wait(page, 300);
        assert.equal((await st(page)).scene, 'play', '스페이스로 시작');

        await page.keyboard.down('Space');
        await wait(page, 200);
        assert.equal((await st(page)).pressing, true, '스페이스 누름');
        await page.keyboard.up('Space');
        await wait(page, 200);
        assert.equal((await st(page)).pressing, false, '스페이스 뗌');

        // 마우스 왼쪽 버튼 누름
        await page.mouse.move(640, 500);
        await page.mouse.down();
        await wait(page, 200);
        assert.equal((await st(page)).pressing, true, '마우스 누름');
        await page.mouse.up();
        await wait(page, 150);

        for (const key of ['KeyP', 'Escape'])
        {
            await page.keyboard.press(key);
            await wait(page, 200);
            const s = await st(page);
            assert.equal(s.scene, 'paused', `${key} 일시정지`);
            await wait(page, 400);
            assert.equal((await st(page)).elapsed, s.elapsed, `${key}: 멈춤 중 시간이 흐름`);
            await page.keyboard.press(key);
            await wait(page, 200);
            assert.equal((await st(page)).scene, 'play', `${key} 다시`);
        }

        const m0 = (await st(page)).muted;
        await page.keyboard.press('KeyM');
        await wait(page, 100);
        assert.equal((await st(page)).muted, !m0, 'M 음소거');
        await page.keyboard.press('KeyM');

        const end = await finish(page);
        assert.equal(end.scene, 'over');
        await page.keyboard.press('Space');
        await wait(page, 150);
        assert.equal((await st(page)).scene, 'over', '끝나자마자 스페이스가 새 판을 시작함');
        await wait(page, (1 + DATA.graceTime) * 1000 + 300);
        await page.screenshot({ path: `${process.cwd()}/artifacts/qa-${ID}-pc-over.png` }).catch(() => {});
        await page.keyboard.press('Space');
        await wait(page, 300);
        assert.equal((await st(page)).scene, 'play', '스페이스 한 번 더');

        assert.deepEqual(problems, [], '콘솔 에러 · 외부 요청');
        await ctx.close();
    }
    finally
    {
        await browser.close();
        server.close();
    }
});
