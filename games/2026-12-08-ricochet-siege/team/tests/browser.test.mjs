// 기능 : 진짜 브라우저(폰 화면)에서 테스트 고리 · 시작 · 탭 숨김 멈춤 · 끝 · 최고 점수 localStorage · 콘솔 에러를 본다 (CLAUDE.md 게임 규칙 + R28 · R29 · R30 · R31)
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launchBrowser, VIEWS } from '../../../../tools/lib/web.mjs';
import { DATA } from '../../data.js';

const ID = '2026-12-08-ricochet-siege';
const KEY = `${ID}:best`;

test('브라우저: 고리 · R30 · R31 · R29 · R28 · 콘솔 에러 0 (폰 390×844)', { timeout: 120000 }, async () =>
{
    const server = await serve();
    const base = `http://127.0.0.1:${server.address().port}`;
    const browser = await launchBrowser();
    const errors = [];
    try
    {
        const ctx = await browser.newContext(VIEWS.phone);
        const page = await ctx.newPage();
        page.on('pageerror', (e) => errors.push(String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
        // 없는 파일 요청은 주소로 모은다 (브라우저가 스스로 찾는 /favicon.ico 는 뺀다)
        page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
        await page.goto(`${base}/games/${ID}/`);
        await page.waitForFunction(() => typeof window.__game?.state === 'function');
        const { width, height } = VIEWS.phone.viewport;

        // 테스트 고리 모양
        const s0 = await page.evaluate(() => window.__game.state());
        assert.deepEqual(Object.keys(s0).sort(), ['alive', 'elapsed', 'level', 'scene', 'score']);
        assert.equal(s0.scene, 'title');
        await page.evaluate(() => window.__game.seed(5));

        // 가로 넘침 없음
        const sw = await page.evaluate(() => document.documentElement.scrollWidth);
        assert.ok(sw <= width + 1, `가로 넘침 ${sw}`);

        // R30: 탭 → play
        await page.touchscreen.tap(width / 2, height / 2);
        await page.waitForTimeout(300);
        let s = await page.evaluate(() => window.__game.state());
        assert.equal(s.scene, 'play');
        assert.equal(s.level, 1);
        assert.equal(s.alive, true);
        await page.waitForTimeout(700);
        const s1 = await page.evaluate(() => window.__game.state());
        assert.ok(s1.elapsed > s.elapsed, 'play 인데 elapsed 가 안 늘어남');

        // R31: 탭이 숨으면 멈춤
        await page.evaluate(() =>
        {
            Object.defineProperty(document, 'hidden', { value: true, configurable: true });
            Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.waitForTimeout(200);
        s = await page.evaluate(() => window.__game.state());
        assert.equal(s.scene, 'paused', '탭 숨김에 멈추지 않음');
        const el = s.elapsed;
        await page.evaluate(() =>
        {
            Object.defineProperty(document, 'hidden', { value: false, configurable: true });
            Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.waitForTimeout(500);
        s = await page.evaluate(() => window.__game.state());
        assert.equal(s.scene, 'paused', '보이게 되자마자 저절로 다시 시작함 (탭으로 돌아와야 함)');
        assert.equal(s.elapsed, el, '멈춤 중 elapsed 가 늘어남');
        await page.touchscreen.tap(width / 2, height / 2);
        await page.waitForTimeout(200);
        s = await page.evaluate(() => window.__game.state());
        assert.equal(s.scene, 'play', '탭으로 돌아오지 않음');

        // R28: 판을 끝내고 최고 점수 저장
        const end = await page.evaluate(() =>
        {
            let st = window.__game.state();
            for (let i = 0; i < 40 && st.scene !== 'over'; ++i) st = window.__game.fastForward(30, true);
            return st;
        });
        assert.equal(end.scene, 'over');
        assert.equal(end.alive, false);
        await page.waitForTimeout(300);
        const saved = Number(await page.evaluate((k) => localStorage.getItem(k), KEY));
        assert.equal(saved, end.score, `localStorage ${KEY} = ${saved}, 점수 ${end.score}`);

        // R29: overLock 뒤 탭 → 새 판
        await page.waitForTimeout(DATA.overLock * 1000 + 300);
        await page.touchscreen.tap(width / 2, height / 2);
        await page.waitForTimeout(300);
        s = await page.evaluate(() => window.__game.state());
        if (s.scene === 'title')
        {
            await page.touchscreen.tap(width / 2, height / 2);
            await page.waitForTimeout(300);
            s = await page.evaluate(() => window.__game.state());
        }
        assert.equal(s.scene, 'play');
        assert.equal(s.score, 0);
        assert.equal(s.level, 1);

        // R28: 다시 열어도 최고 점수가 남는다 · 더 낮은 점수로는 안 덮인다
        await page.reload();
        await page.waitForFunction(() => typeof window.__game?.state === 'function');
        const best = await page.evaluate(() => window.__game.core?.().best);
        if (best !== undefined) assert.equal(best, saved, '다시 연 뒤 best');
        assert.equal(Number(await page.evaluate((k) => localStorage.getItem(k), KEY)), saved);

        assert.deepEqual(errors, [], '콘솔 에러');
        await ctx.close();
    }
    finally
    {
        await browser.close();
        server.close();
    }
});
