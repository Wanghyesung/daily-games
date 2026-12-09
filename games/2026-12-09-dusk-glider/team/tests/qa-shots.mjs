// QA 화면 장면 찍기 (node --test 대상 아님) — node games/2026-12-09-dusk-glider/team/tests/qa-shots.mjs [phone|pc]
//   예고 두 점 · 금 예고 · 쿵 '오르막!' · (v1.3) 막히지 않은 쿵 '↗ 오르막!' · 막힌 쿵 '↓ 마루에서 꾹!' + 다음 마루 ↓ · 불씨 완벽 '+N초' · '줄 완성 +N초'
//   · 수렁 위 띠 · 일시정지 · 음소거 · 끝 화면 · 한 번 더 → artifacts/qa/<view>/
//   v1.3 보너스 값이 data.js 에서 0(또는 없음)이면 그 장면만 상태 DATA 에 임시 값을 넣어 찍는다(log.bonusData 에 적음).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, VIEWS, serve, launchBrowser } from '../../../../tools/lib/web.mjs';

const ID = '2026-12-09-dusk-glider';
const view = process.argv[2] ?? 'phone';
const out = path.join(ROOT, 'artifacts', 'qa', view);
fs.mkdirSync(out, { recursive: true });
const server = await serve();
const browser = await launchBrowser();
const ctx = await browser.newContext(VIEWS[view]);
const page = await ctx.newPage();
const { width: W, height: H } = VIEWS[view].viewport;
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/games/${ID}/`);
await page.waitForFunction(() => typeof window.__game?.state === 'function');
await page.evaluate(async (id) => { window.__core = await import(`/games/${id}/src/core/game.js`); }, ID);
await page.waitForTimeout(700);
const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
const log = {};
await shot('00-title');
await page.evaluate(() => window.__game.seed(21));
if (view === 'phone') await page.touchscreen.tap(W / 2, H / 2); else await page.keyboard.press('Space');
await page.waitForTimeout(300);
await shot('00b-start-banner');   // (v1.4 T-38) 시작 직후 '구간 1' + '배우는 언덕'
await page.evaluate(() => window.__game.autopilot(true));

// 1. 첫 공중 — 두 점 (+ 첫 세 공중 ↓)
log.air = await page.evaluate(() =>
{
    const c = window.__game.core(); let i = 0;
    while (!(c.grounded === false && c.airTime > 0.2) && i++ < 3600) window.__game.fastForward(1 / 60, false);
    return { grounded: c.grounded, on: window.__core.predictLanding(c, true), off: window.__core.predictLanding(c, false) };
});
await page.waitForTimeout(40);
await shot('01-air-two-points');

// 2. 공중 · '누르면' 이 완벽(금)인 순간
log.gold = await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 120; ++i)
    {
        c.daylight = Math.max(c.daylight, 40);
        window.__game.fastForward(1 / 60, true);
        if (!c.grounded && c.airTime > 0.3)
        {
            const on = window.__core.predictLanding(c, true);
            if (on && on.quality === 'perfect' && on.t > 0.35) return { on, off: window.__core.predictLanding(c, false), zone: c.zone };
        }
    }
    return null;
});
await page.waitForTimeout(40);
await shot('02-air-gold');

// 3. 쿵 순간 — '오르막!' + 빨간 오르막
const thud = async (name) =>
{
    const r = await page.evaluate(() =>
    {
        const c = window.__game.core();
        const n0 = c.landCount.thud;
        for (let i = 0; i < 60 * 90 && c.landCount.thud === n0 && c.alive; ++i) { c.daylight = Math.max(c.daylight, 40); window.__game.fastForward(1 / 60, false); }
        return { got: c.landCount.thud > n0, zone: c.zone };
    });
    await page.waitForTimeout(120);
    await shot(name);
    return r;
};
log.thud = await thud('03-thud');
await page.waitForTimeout(350);
await shot('03b-thud-later');

// 3c. (v1.3 · T-26) 막히지 않은 쿵 → '↗ 오르막!' 이 별을 덮지 않나 / 막힌 쿵 → '↓ 마루에서 꾹!' + 다음 마루 ↓
log.bonusData = await page.evaluate(() =>
{
    const c = window.__game.core();
    const D = c.DATA;
    const pick = (k, v) => (typeof D[k] === 'number' && D[k] > 0 ? D[k] : v);
    const o = { feverPerfectTime: pick('feverPerfectTime', 1), dustLineTime: pick('dustLineTime', 4), dustLineScore: pick('dustLineScore', 100), fromData: ['feverPerfectTime', 'dustLineTime', 'dustLineScore'].filter((k) => typeof D[k] === 'number' && D[k] > 0) };
    c.DATA = Object.freeze({ ...D, feverPerfectTime: o.feverPerfectTime, dustLineTime: o.dustLineTime, dustLineScore: o.dustLineScore });
    return o;
});
const thudKind = async (blocked, name, laters) =>
{
    const r = await page.evaluate((want) =>
    {
        const c = window.__game.core();
        // 막힌 이륙은 data.js diveMul 로는 거의 안 난다(설계 의도) — 그 장면만 diveMul = heavyMul 로 찾고 되돌린다(그림 확인용)
        const D0 = c.DATA;
        if (want) c.DATA = Object.freeze({ ...D0, diveMul: D0.heavyMul });
        const found = (() => {
        for (let i = 0; i < 60 * 240 && c.alive; ++i)
        {
            c.daylight = Math.max(c.daylight, 40);
            // fastForward 뒤 update(0) 이 c.events 를 비우므로 셈(landCount)과 이 공중의 막힘 표시(airBlocked)로 본다
            const n0 = c.landCount.thud;
            const bl = c.grounded === false && c.airBlocked === true;
            window.__game.fastForward(1 / 60, c.grounded); // 지면은 데모 조종, 공중은 떼고 그대로
            if (c.landCount.thud > n0 && bl === want) return { got: true, zone: c.zone, x: c.x, blocked: bl, blockedTakeoffs: c.blockedTakeoffs, tempDiveMul: want ? D0.heavyMul : null };
        }
        return { got: false };
        })();
        c.DATA = D0;
        return found;
    }, blocked);
    const out = [r];
    let waited = 0;
    for (const [ms, nm] of [[120, name], ...laters])
    {
        await page.waitForTimeout(ms - waited);
        waited = ms;
        await shot(nm);
    }
    return out;
};
log.thudUp = await thudKind(false, '03c-thud-up', [[470, '03d-thud-up-later'], [900, '03e-thud-up-end']]);
log.thudBlocked = await thudKind(true, '03f-thud-blocked', [[600, '03g-thud-blocked-later']]);

// 3g2. (T-30 d) 불씨 시작 — '불씨 달리기 x2' 알약 · '완벽 x3'
log.feverStart = await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 300 && c.alive; ++i)
    {
        c.daylight = Math.max(c.daylight, 40);
        const f0 = c.fever;
        window.__game.fastForward(1 / 60, true);
        if (f0 === 0 && c.fever > 0) return { got: true, zone: c.zone, streak: c.streak };
    }
    return { got: false };
});
await page.waitForTimeout(150);
await shot('03g2-fever-start');

// 3h. (v1.3 R6) 불씨 중 완벽 — '+N초' 가 해 막대로
log.feverTime = await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 300 && c.alive; ++i)
    {
        c.daylight = Math.min(c.daylight, 40);
        const p0 = c.perfectCount; const f0 = c.fever; const d0 = c.daylight;
        window.__game.fastForward(1 / 60, true);
        if (c.perfectCount > p0 && f0 > 0) return { got: true, dDay: c.daylight - d0, zone: c.zone, fever: c.fever };
    }
    return { got: false };
});
await page.waitForTimeout(150);
await shot('03h-fever-perfect-time');
await page.waitForTimeout(380); // '+N초' 는 0.3초 늦게 날아간다
await shot('03h2-fever-perfect-time-fly');

// 3i. (v1.3 R10) 줄 완성 — 앞 줄 하나를 별을 옮겨 가며 줍는다(테스트 도구) → '줄 완성 +N초'
log.dustLine = await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 300 && c.alive; ++i)
    {
        c.daylight = Math.max(c.daylight, 40);
        const ahead = c.dust.filter((d) => !d.taken && d.x > c.x + 20 && d.x < c.x + 60);
        const L = ahead.length ? c.dust.filter((d) => d.line === ahead[0].line) : [];
        if (L.length && L.every((d) => !d.taken) && L.length === L[0].lineSize)
        {
            L.sort((a, b) => a.index - b.index);
            const n0 = c.dustLines;
            c.daylight = 40;
            for (const d of L)
            {
                c.x = d.x - 0.3; c.y = d.y; c.vx = 30; c.vy = 0; c.grounded = false; c.airTime = 1;
                window.__game.fastForward(1 / 60, false);
            }
            return { got: c.dustLines > n0, size: L.length, daylight: c.daylight, zone: c.zone };
        }
        window.__game.fastForward(1 / 60, true);
    }
    return { got: false };
});
await page.waitForTimeout(150);
await shot('03i-dust-line');
await page.waitForTimeout(450);
await shot('03j-dust-line-later');

// 4. 구간 3 수렁 — 화면 안에 수렁 칸 (fastForward 로 쌓인 글자가 사라지게 실시간으로 다가간다)
await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 900 && c.zone < 3 && c.alive; ++i) { c.daylight = Math.max(c.daylight, 40); window.__game.fastForward(1 / 60, true); }
});
await page.waitForTimeout(1800);
await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 120; ++i)
    {
        c.daylight = Math.max(c.daylight, 40);
        const sp = Math.hypot(c.vx, c.vy);
        if (c.mires.some((m) => m.x0 - c.x > sp * 1.3 && m.x0 - c.x < sp * 1.3 + 15)) break;
        window.__game.fastForward(1 / 60, true);
    }
});
await page.waitForTimeout(1300);
log.mire = await page.evaluate(() =>
{
    const c = window.__game.core();
    const m = c.mires.find((q) => q.x1 > c.x - 20);
    const kinds = { down: 0, flat: 0, up: 0 };
    for (let x = m.x0; x <= m.x1; x += 0.5) kinds[window.__core.slopeKind(c, x)]++;
    return { zone: c.zone, x: c.x, mire: m, kinds, grounded: c.grounded };
});
await shot('04-mire');
// 수렁 위 공중 (예고 점이 수렁 칸 안)
log.mireAir = await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 120; ++i)
    {
        c.daylight = Math.max(c.daylight, 40);
        window.__game.fastForward(1 / 60, true);
        if (!c.grounded && c.airTime > 0.25)
        {
            const on = window.__core.predictLanding(c, true);
            if (on && c.mires.some((m) => on.x >= m.x0 && on.x <= m.x1)) return { on, off: window.__core.predictLanding(c, false) };
        }
    }
    return null;
});
await page.waitForTimeout(40);
await shot('05-mire-air');

// 4b. (T-30 a) 기류 기둥 안 공중 — 기둥 경계 · 꺾쇠 · 별 둘레 상승 줄
log.updraft = await page.evaluate(() =>
{
    const c = window.__game.core();
    for (let i = 0; i < 60 * 300 && c.alive; ++i)
    {
        c.daylight = Math.max(c.daylight, 40);
        window.__game.fastForward(1 / 60, c.grounded);
        if (!c.grounded && c.updrafts.some((u) => c.x >= u.x0 + 4 && c.x <= u.x1 - 10)) return { got: true, zone: c.zone, x: c.x };
    }
    return { got: false };
});
await page.waitForTimeout(80);
await shot('05b-updraft');

// 5. 일시정지 · 음소거
await page.evaluate(() => window.__game.autopilot(false));
const t0 = (await page.evaluate(() => window.__game.state())).elapsed;
if (view === 'phone') await page.touchscreen.tap(W - 12 - 22, 22); else await page.keyboard.press('KeyP');
await page.waitForTimeout(600);
const ps = await page.evaluate(() => window.__game.state());
log.pause = { scene: ps.scene, dt: ps.elapsed - t0 };
await shot('06-paused');
if (view === 'phone') await page.touchscreen.tap(W / 2, H * 0.6); else await page.keyboard.press('KeyP');
await page.waitForTimeout(300);
log.resumed = (await page.evaluate(() => window.__game.state())).scene;
if (view === 'phone') await page.touchscreen.tap(W - 12 - 22, 44 + 8 + 22); else await page.keyboard.press('KeyM');
await page.waitForTimeout(200);
log.mute = (await page.evaluate(() => window.__game.state())).muted;
await shot('07-muted');
if (view === 'phone') await page.touchscreen.tap(W - 12 - 22, 44 + 8 + 22); else await page.keyboard.press('KeyM');

// 6. 끝 화면 · 한 번 더
await page.evaluate(() => { window.__game.core().daylight = 0.3; });
await page.waitForTimeout(400);
await shot('08-over-early');
await page.waitForTimeout(3200);
await shot('09-over');
const end = await page.evaluate(() => window.__game.state());
if (view === 'phone') await page.touchscreen.tap(W / 2, H - 120 - 32); else await page.keyboard.press('Space');
await page.waitForTimeout(500);
await shot('10b-again-banner');   // (v1.4 T-38) 다시 시작 직후 배너
const again = await page.evaluate(() => window.__game.state());
log.again = { endScene: end.scene, score: end.score, after: again.scene, t: again.elapsed };
await shot('10-again');
// 7. (v1.4 T-35) 다시 시작한 판으로 구간 5 · 6(절벽 둘째 반) · 7(섞임) 하늘 — 구간에 들어서고 배너가 사라진 뒤
await page.evaluate(() => window.__game.autopilot(true));
log.skies = [];
for (const z of [5, 6, 7])
{
    log.skies.push(await page.evaluate((zz) =>
    {
        const c = window.__game.core();
        for (let i = 0; i < 60 * 900 && c.zone < zz && c.alive; ++i) { c.daylight = Math.max(c.daylight, 40); window.__game.fastForward(1 / 60, true); }
        return { zone: c.zone, x: Math.round(c.x) };
    }, z));
    await page.waitForTimeout(1900);
    await shot(`05c-zone${z}-sky`);
}

console.log(JSON.stringify(log, null, 1));
console.log('errors', errors.length, errors.slice(0, 5));
await browser.close();
server.close();
