// 플레이테스터 라운드 3 — 막힌 쿵 화면만 찍는 판. 실제 누름/뗌(터치 · 스페이스)으로 사람 흉내. 화면에 보이는 것만으로 판단한다.
//   node pt-r3-human.mjs <profile> <view> <seed> [maxSec]
//   profile: rhythm(1초 박자) · newbie(안내문대로: 금빛 띠에 누르고, 공중은 떨어질 때 누름, 점 안 봄)
//            dots(예고 점 보고 반응) · good(두 점 다 읽고 떠 있기 · 내려앉기 고름)
//   결과: artifacts/play/<id>/playtester/r3-<profile>-<view>-s<seed>/
import fs from 'node:fs';
import path from 'node:path';
import { VIEWS, serve, launchBrowser } from '/home/user/daily-games/tools/lib/web.mjs';

const [profile = 'dots', view = 'phone', seedArg = '7', maxArg = '420'] = process.argv.slice(2);
const seed = Number(seedArg);
const maxSec = Number(maxArg);
const ID = '2026-12-09-dusk-glider';
const OUT = `/home/user/daily-games/artifacts/play/${ID}/playtester/r3b-${profile}-${view}-s${seed}`;
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const delay = { rhythm: 0, newbie: 0.25, dots: 0.2, good: 0.12 }[profile];
const missP = { rhythm: 0, newbie: 0.15, dots: 0.1, good: 0.03 }[profile];

const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser();
const ctx = await browser.newContext(VIEWS[view]);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`${base}/games/${ID}/`);
await page.waitForFunction(() => window.__game !== undefined);
await page.evaluate(async ({ seed, profile, missP }) =>
{
    const m = await import('./src/core/game.js');
    window.__game.seed(seed);
    let r = seed * 9301 + 49297;
    const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    const P = { hold: false, lastGround: true, miss: false };
    window.__pt = () =>
    {
        const s = window.__game.core();
        const out = { t: s.t, alive: s.alive, grounded: s.grounded, zone: s.zone, score: Math.floor(s.score), land: { ...s.landCount },
            fever: s.fever, dust: s.dustCount, lines: s.dustLines, daylight: s.daylight, sp: Math.hypot(s.vx, s.vy), streak: s.streak, blocked: s.blockedTakeoffs, airB: s.airBlocked === true };
        let want = false;
        if (profile === 'rhythm')
        {
            want = Math.floor(s.t) % 2 === 0;
        }
        else if (s.grounded)
        {
            P.hold = false;
            P.lastGround = true;
            want = m.slopeKind(s, s.x) === 'down';
        }
        else
        {
            if (P.lastGround) { P.miss = rnd() < missP; }
            P.lastGround = false;
            if (profile === 'newbie')
            {
                // 안내문 '내리막에 눌러 앉기' — 떨어지기 시작하면 누른다. 점은 안 본다.
                want = s.vy < 0;
            }
            else
            {
                const on = m.predictLanding(s, true);
                const off = m.predictLanding(s, false);
                const onQ = on === null ? 'none' : on.quality;
                const offQ = off === null ? 'none' : off.quality;
                if (P.hold) want = true;
                else if (profile === 'dots')
                {
                    if ((onQ === 'perfect' && offQ !== 'perfect') || (offQ === 'thud' && onQ !== 'thud')) { P.hold = true; want = true; }
                }
                else // good
                {
                    if (offQ === 'perfect') want = false;
                    else if (onQ === 'perfect') { P.hold = true; want = true; }
                    else if (offQ === 'thud' && onQ !== 'thud') want = true;
                }
                // 이번 공중은 점을 늦게 봤다: 착지 0.35초 전까지 누르지 못함
                if (P.miss && want && on !== null && on.t > 0.35) { want = false; P.hold = false; }
            }
        }
        out.want = want;
        return out;
    };
}, { seed, profile, missP });

const W = VIEWS[view].viewport.width, H = VIEWS[view].viewport.height;
const cdp = view === 'phone' ? await ctx.newCDPSession(page) : null;
let pressed = false;
async function setPress(on)
{
    if (on === pressed) return;
    pressed = on;
    if (cdp !== null)
    {
        await cdp.send('Input.dispatchTouchEvent', on
            ? { type: 'touchStart', touchPoints: [{ x: W * 0.5, y: H * 0.6, id: 1 }] }
            : { type: 'touchEnd', touchPoints: [] });
    }
    else if (on) await page.keyboard.down('Space');
    else await page.keyboard.up('Space');
}
await setPress(true);
await page.waitForTimeout(80);
await setPress(false);

const q = [];
const log = [];
let shotN = 0, lastShot = -99, lastAirShot = -99, prev = null, thudShots = 0, firstPerfect = false, feverShots = 0, dustShot = false;
const shot = async (tag, st) =>
{
    const f = path.join(OUT, `${String(shotN++).padStart(2, '0')}-${Math.round(st.t)}s-z${st.zone}${tag ? '-' + tag : ''}.png`);
    await page.screenshot({ path: f });
};
const t0 = Date.now();
let feverStarts = 0;
while (true)
{
    const st = await page.evaluate(() => window.__pt());
    const now = (Date.now() - t0) / 1000;
    q.push([now, st.want]);
    while (q.length > 1 && q[1][0] <= now - delay) q.shift();
    const w = q[0][0] <= now - delay ? q[0][1] : false;
    if (st.alive) await setPress(w);
    if (prev !== null)
    {
        for (const k of ['perfect', 'ok', 'thud'])
        {
            if (st.land[k] > prev.land[k])
            {
                log.push({ t: +st.t.toFixed(2), land: k, zone: st.zone, sp: +st.sp.toFixed(1), streak: st.streak, blocked: st.blocked, dl: +st.daylight.toFixed(1), lines: st.lines });
                if (k === 'thud' && prev.airB && thudShots < 4) { thudShots++; await page.waitForTimeout(200); await shot('blockthud', st); await page.waitForTimeout(500); await shot('blockthud-later', st); }
                if (k === 'perfect' && firstPerfect === false) { firstPerfect = true; await shot('perfect', st); }
            }
        }
        if (st.fever > 0 && prev.fever <= 0) { feverStarts++; log.push({ t: +st.t.toFixed(2), fever: 'start' }); if (feverShots < 2) { feverShots++; await page.waitForTimeout(250); await shot('fever', st); } }
        if (st.dust > prev.dust && dustShot === false) { dustShot = true; await shot('dust', st); }
        if (st.zone > prev.zone) { log.push({ t: +st.t.toFixed(2), zone: st.zone }); await page.waitForTimeout(400); await shot('zone', st); }
        if (prev.grounded && st.grounded === false && st.t - lastAirShot > 25) { await page.waitForTimeout(250); lastAirShot = st.t; void 0; }
    }
    if (false) { lastShot = st.t; await shot('', st); }
    prev = st;
    if (st.alive === false || now > maxSec) break;
    await page.waitForTimeout(15);
}
await setPress(false);
await page.waitForTimeout(3500);
await page.screenshot({ path: path.join(OUT, 'over.png') });
const L = prev.land;
const n = L.perfect + L.ok + L.thud;
const sum = { profile, view, seed, len: +prev.t.toFixed(1), zone: prev.zone, score: prev.score, land: L,
    perfectPct: Math.round(L.perfect / n * 100), thudPct: Math.round(L.thud / n * 100), feverStarts, dust: prev.dust, lines: prev.lines, errors };
fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify({ sum, log }, null, 1));
console.log(JSON.stringify(sum));
await browser.close();
server.close();
