// 기능 : 세계 그리기 — 하늘(+소품) · 해 · 먼 언덕(+소품) · 바람결 · 기류 · 돌탑 · 앞 언덕(구간 색 · 땅 속 무늬 · 경사 띠) · 쿵 원인 번쩍 ·
//        수렁 · 별가루 줄 · 힌트 · 착지 예고 두 점 · 모래별 (style.md v2 '오브젝트별 그리는 법')
//   위치는 V.X · V.Y(yExag 가 들어간 변환)로만 그린다. 원 · 글자 · 입자 크기는 화면 px.
import { DATA } from '../data.js';
import { groundY, groundSlope, slopeKind } from './core/game.js';
import { C, SKY, NIGHT, SLOPE_RIM, QUALITY, stageOf, deepOf, rgba, mix, brighten, clamp, lerp, ease } from './look.js';
import { drawParts, drawRings } from './fx.js';

const TAU = Math.PI * 2;

// 그림용 고정 난수 (seed 무관)
function hash(n)
{
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
}
const h2 = (i, j) => hash(i * 157.31 + j * 41.77);
const posMod = (a, m) => ((a % m) + m) % m;

// 땅 색 (밤이 오면 밤 색으로)
function duneOf(V, stage)
{
    const d = SKY[stage].dune;
    return V.night > 0 ? mix(d, NIGHT.dune, V.night) : d;
}

// 구간 번호(1부터) — 세계 x 자리로 (돌탑 x 가 경계)
function zoneAtX(game, x)
{
    for (const z of game.zoneList)
    {
        if (x < z.x1) return z.n;
    }
    const last = game.zoneList[game.zoneList.length - 1];
    return last === undefined ? 1 : last.n + 1;
}

export function drawWorld(g, V)
{
    const { W, H, S } = V;
    const game = V.game;
    const pal = V.palShown ?? V.pal;
    const X = V.X;
    const Y = V.Y;
    const t = V.wt;

    // ── 하늘 ─────────────────────────────────────
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, pal.top);
    sky.addColorStop(0.4, pal.mid);
    sky.addColorStop(1, pal.hor);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // ── 해 위치 (폰에서 HUD 23% 위로 가지 않게) ──
    const sunR = S * 0.09;
    const sunX = W * 0.72;
    let sunY = lerp(H * 0.62, H * 0.16, clamp(V.sunFrac, 0, 1));
    if (V.portrait) sunY = Math.max(sunY, H * 0.23);
    if (V.night > 0) sunY += V.night * H * 0.3;

    // ── 하늘 소품 (단계 전환 때 시간으로 섞음) ───
    const skyA = 1 - V.night;
    if (skyA > 0.01)
    {
        const u = V.palT < 1 ? ease.inOutSine(V.palT) : 1;
        if (u < 1 && V.stageFrom !== V.stageTo) drawSkyProps(g, V, V.stageFrom, (1 - u) * skyA, sunX, sunY, sunR);
        drawSkyProps(g, V, V.stageTo, u * skyA, sunX, sunY, sunR);
    }

    // 밤 별 (끝 연출)
    if (V.night > 0)
    {
        const on = V.night * 20;
        for (let i = 0; i < 20; ++i)
        {
            if (i >= on) break;
            const a = (0.4 + hash(i + 50) * 0.4) * clamp(on - i, 0, 1);
            g.fillStyle = rgba(C.text, a);
            g.beginPath();
            g.arc(hash(i) * W, hash(i + 20) * H * 0.25, 1 + hash(i + 40) * 0.5, 0, TAU);
            g.fill();
        }
    }

    // ── 해 ───────────────────────────────────────
    const glow = g.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 3);
    glow.addColorStop(0, rgba(C.sunGlow, 0.5 * (1 - V.night)));
    glow.addColorStop(1, rgba(C.sunGlow, 0));
    g.fillStyle = glow;
    g.fillRect(sunX - sunR * 3, sunY - sunR * 3, sunR * 6, sunR * 6);
    g.fillStyle = C.sun;
    g.beginPath();
    g.arc(sunX, sunY, sunR, 0, TAU);
    g.fill();

    // ── 먼 언덕 2겹 (윗선 폰 40~58% · PC 45~65%) + 먼 소품 ──
    const fb = V.portrait ? [0.46, 0.53] : [0.53, 0.60];
    drawFar(g, V, V.cam.farU * 0.15, mix(pal.hor, pal.dune, 0.25), fb[0], 0.035, 0.018, false, 3);
    drawFar(g, V, V.cam.farU * 0.40, mix(pal.hor, pal.dune, 0.45), fb[1], 0.04, 0.02, true, 11);

    // ── 바람결 — 느릴 때도 흐른다 (T-10 ②) ───────
    if (game.alive && V.scene !== 'over')
    {
        const ratio = Math.hypot(game.vx, game.vy) / DATA.maxSpeed;
        const spd = 90 + 420 * ratio;
        g.strokeStyle = rgba(C.text, 0.16 + 0.12 * ratio);
        g.lineWidth = 1.5;
        g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i < 6; ++i)
        {
            const len = 30 + hash(i + 3) * 40 + 60 * ratio;
            const span = W + len + 40;
            const x = W + 20 - posMod(t * spd * (0.7 + hash(i + 9) * 0.6) + hash(i) * span, span);
            const y = H * (0.28 + hash(i + 5) * 0.4) + Math.sin(t * 1.3 + i) * 4;
            g.moveTo(x, y);
            g.quadraticCurveTo(x + len * 0.5, y - 3, x + len, y);
        }
        g.stroke();
        g.lineCap = 'butt';
    }

    const xL = V.xL;
    const xR = V.xR;

    // (T-41) 끝 식음 1000ms 동안 '하늘 재료'(기류 · 별가루 · 수렁 거품 · 예고 점)를 α 1 → 0.15 (easeInQuad)
    V.skyFade = 1 - 0.85 * ease.inQuad(clamp(V.coolT ?? 0, 0, 1));

    // ── 기류 기둥 (앞 언덕 뒤 · 먼 언덕 앞) ───────
    g.globalAlpha = V.skyFade;
    for (const u of game.updrafts)
    {
        if (u.x1 < xL || u.x0 > xR) continue;
        drawUpdraft(g, V, u);
    }
    g.globalAlpha = 1;

    // ── 돌탑 빛기둥 (앞 언덕 뒤) ─────────────────
    for (const c of game.cairns)
    {
        if (c.x < xL - 20 || c.x > xR + 20) continue;
        const w = S * 0.04;
        g.fillStyle = rgba(C.beam, 0.12);
        g.fillRect(X(c.x) - w / 2, 0, w, Y(groundY(game, c.x)));
    }
    for (const b of V.fx.beams)
    {
        const u = b.t / b.life;
        const w = S * 0.08;
        g.fillStyle = rgba(C.beam, 0.5 * (1 - u));
        g.fillRect(X(b.x) - w / 2, 0, w, Y(groundY(game, b.x)));
    }

    // ── 앞 언덕 ──────────────────────────────────
    drawGround(g, V);

    // ── 쿵 원인: 닿은 오르막 빨강 번쩍 (80ms 켜짐 · 420ms 페이드) ──
    for (const c of V.causes) drawCause(g, V, c);

    // ── 수렁 ─────────────────────────────────────
    for (const m of game.mires)
    {
        if (m.x1 < xL || m.x0 > xR) continue;
        drawMire(g, V, m);
    }

    // ── 돌탑 ─────────────────────────────────────
    for (const c of game.cairns)
    {
        if (c.x < xL - 20 || c.x > xR + 20) continue;
        drawCairn(g, V, c, c.zone < game.zone);
    }

    // ── 힌트 화살표 (첫 두 언덕) ─────────────────
    if (V.hintA > 0)
    {
        const size = V.portrait ? 34 : 44;
        for (const h of V.hints)
        {
            if (h.x < xL || h.x > xR) continue;
            const bob = Math.sin(V.t * TAU / 0.9) * 6;
            drawChevron(g, X(h.x), Y(groundY(game, h.x)) - size * 2.1 + bob, size, h.dir, V.hintA * 0.85);
        }
    }

    // ── (v1.3) 막힌 쿵 뒤 다음 마루 꼭대기 ↓ — 400ms 깜빡임, 별이 그 마루를 지나면 사라짐 ──
    if (V.peakHints !== undefined && V.peakHints.length > 0)
    {
        const size = V.portrait ? 34 : 44;
        for (const h of V.peakHints)
        {
            if (h.x < xL || h.x > xR) continue;
            const blink = Math.sin(h.t * TAU / 0.4) > 0 ? 1 : 0.3;
            const bob = Math.sin(V.t * TAU / 0.9) * 6;
            drawChevron(g, X(h.x), Y(groundY(game, h.x)) - size * 2.1 + bob, size, 1, blink * clamp(h.t / 0.12, 0, 1));
        }
    }

    // ── 별가루 줄 ────────────────────────────────
    g.globalAlpha = V.skyFade;
    drawDust(g, V);

    // ── 착지 예고 두 점 ──────────────────────────
    drawPrediction(g, V);
    g.globalAlpha = 1;

    drawRings(g, V.fx, X, Y);
    drawStar(g, V);
    drawParts(g, V.fx, X, Y);
}

// ── 하늘 소품 (style.md '하늘 소품', 시차 0.05) ───────
function capsule(g, x, y, w, h)
{
    const r = Math.min(h, w) / 2;
    g.beginPath();
    if (w >= h)
    {
        g.moveTo(x + r, y);
        g.lineTo(x + w - r, y);
        g.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
        g.lineTo(x + r, y + h);
        g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
    }
    else
    {
        g.moveTo(x, y + r);
        g.arc(x + r, y + r, r, Math.PI, 0);
        g.lineTo(x + w, y + h - r);
        g.arc(x + r, y + h - r, r, 0, Math.PI);
    }
    g.closePath();
}

function drawSkyProps(g, V, stage, a, sunX, sunY, sunR)
{
    if (a <= 0.01) return;
    const { W, H, S } = V;
    const u = V.cam.farU * 0.05;
    const t = V.wt;
    if (stage === 0 || stage === 1)
    {
        if (stage === 1)
        {
            g.strokeStyle = rgba('#fff0c8', 0.18 * a);
            g.lineWidth = 2;
            for (const m of [1.6, 2.2])
            {
                g.beginPath();
                g.arc(sunX, sunY, sunR * m, 0, TAU);
                g.stroke();
            }
        }
        g.fillStyle = rgba(stage === 0 ? '#fff3d6' : '#ffe0e6', (stage === 0 ? 0.35 : 0.3) * a);
        for (let i = 0; i < 3; ++i)
        {
            const w = S * (0.3 + hash(i + 70 + stage) * 0.2);
            const span = W + w + 40;
            const x = W + 20 - posMod(u * (0.8 + i * 0.25) + hash(i + 80) * span, span);
            const y = H * (0.25 + 0.06 * i + hash(i + 90) * 0.03);
            capsule(g, x, y, w, S * 0.02);
            g.fill();
        }
        return;
    }
    if (stage === 2)
    {
        const y = H * (V.portrait ? 0.46 : 0.53) - S * 0.03;
        const hh = S * 0.04;
        const gr = g.createLinearGradient(0, 0, W, 0);
        gr.addColorStop(0, rgba('#fbe3ef', 0));
        gr.addColorStop(0.2, rgba('#fbe3ef', 0.25 * a));
        gr.addColorStop(0.8, rgba('#fbe3ef', 0.25 * a));
        gr.addColorStop(1, rgba('#fbe3ef', 0));
        g.fillStyle = gr;
        g.fillRect(0, y, W, hh);
        g.fillRect(0, y - hh * 2.2, W, hh * 0.6);
        return;
    }
    if (stage === 3)
    {
        g.fillStyle = rgba('#f3ecff', 0.3 * a);
        const top = H * 0.08;
        const bot = H * 0.48;
        for (let i = 0; i < 5; ++i)
        {
            const h = S * (0.12 + hash(i + 31) * 0.08);
            const span = bot - top + h;
            const x = posMod(hash(i + 37) * W - u * (0.6 + i * 0.1), W + 20) - 10;
            const y = bot - posMod(t * 20 + hash(i + 41) * span, span);
            capsule(g, x, y, S * 0.012, h);
            g.fill();
        }
        return;
    }
    // stage 4 — 첫 별 12개 + 초승달
    for (let i = 0; i < 12; ++i)
    {
        g.fillStyle = rgba('#fff8ec', (0.3 + hash(i + 61) * 0.3) * a);
        g.beginPath();
        g.arc(hash(i + 63) * W, hash(i + 65) * H * 0.3, 1 + hash(i + 67) * 0.5, 0, TAU);
        g.fill();
    }
    const d = S * 0.08;
    const mx = W * 0.18;
    const my = H * 0.3;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.arc(mx + d * 0.21, my - d * 0.21, d / 2, 0, TAU);
    g.clip('evenodd');
    g.fillStyle = rgba('#f6f0ff', 0.9 * a);
    g.beginPath();
    g.arc(mx, my, d / 2, 0, TAU);
    g.fill();
    g.restore();
}

// ── 먼 언덕 + 먼 소품 ─────────────────────────────
const farStage = new Map();     // 먼 소품 칸 → 처음 보인 자리의 구간 단계 (자리로 바뀜)
export function resetFar()
{
    farStage.clear();
}

function drawFar(g, V, u, color, base, a1, a2, props, ph)
{
    const { W, H } = V;
    const yAt = (sx) =>
    {
        const q = sx + u;
        return H * base - (Math.sin(q * 0.0045 + ph) * a1 + Math.sin(q * 0.0123 + ph * 2) * a2) * H;
    };
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, H);
    for (let sx = 0; sx <= W + 8; sx += 8) g.lineTo(sx, yAt(sx));
    g.lineTo(W + 8, H);
    g.closePath();
    g.fill();
    if (props !== true) return;
    const cell = Math.max(220, W * 0.62);
    const i0 = Math.floor(u / cell) - 1;
    const i1 = Math.floor((u + W) / cell) + 1;
    for (let i = i0; i <= i1; ++i)
    {
        if (hash(i) < 0.15) continue;
        const sx = i * cell + hash(i + 7) * cell * 0.6 - u;
        if (sx < -V.S * 0.4 || sx > W + V.S * 0.4) continue;
        let st = farStage.get(i);
        if (st === undefined)
        {
            st = stageOf(zoneAtX(V.game, V.wx(Math.min(W, sx))));
            farStage.set(i, st);
            if (farStage.size > 64) farStage.delete(farStage.keys().next().value);
        }
        g.fillStyle = color;
        g.strokeStyle = color;
        drawFarProp(g, V, st, sx, yAt(sx) + 6, i);
    }
}

function drawFarProp(g, V, st, sx, by, i)
{
    const s = V.S;
    const pal = V.palShown ?? V.pal;
    const col = g.fillStyle;
    g.beginPath();
    if (st === 0)
    {
        // 낮은 둥근 사구 + 천막
        g.ellipse(sx, by, s * 0.11, s * 0.05, 0, Math.PI, 0);
        g.fill();
        const tx = sx + s * 0.05;
        const ty = by - s * 0.035;
        g.beginPath();
        g.moveTo(tx - s * 0.035, ty);
        g.lineTo(tx, ty - s * 0.06);
        g.lineTo(tx + s * 0.035, ty);
        g.closePath();
        g.fill();
        g.fillRect(tx - s * 0.003, ty - s * 0.08, s * 0.006, s * 0.02);
        return;
    }
    if (st === 1)
    {
        // 누운 바람바위: 받침 기둥 + 왼쪽 반원 → 오른쪽으로 가늘어지는 꼬리
        g.fillRect(sx - s * 0.06, by - s * 0.03, s * 0.03, s * 0.03 + 2);
        const cy = by - s * 0.03 - s * 0.035;
        const lx = sx - s * 0.15 + s * 0.035;
        g.beginPath();
        g.arc(lx, cy, s * 0.035, Math.PI / 2, Math.PI * 1.5);
        g.quadraticCurveTo(sx + s * 0.02, cy - s * 0.04, sx + s * 0.15, cy - s * 0.01);
        g.quadraticCurveTo(sx + s * 0.02, cy + s * 0.03, lx, cy + s * 0.035);
        g.closePath();
        g.fill();
        return;
    }
    if (st === 2)
    {
        // 마른 나무 + 물빛 띠
        g.fillStyle = rgba(pal.mid, 0.5);
        g.ellipse(sx, by - 2, s * 0.1, s * 0.006, 0, 0, TAU);
        g.fill();
        g.strokeStyle = col;
        g.lineCap = 'round';
        const h = s * 0.14;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(sx, by);
        g.lineTo(sx, by - h * 0.5);
        g.stroke();
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(sx, by - h * 0.5);
        g.lineTo(sx, by - h);
        const a = 35 * Math.PI / 180;
        const br = (y, len) =>
        {
            g.moveTo(sx, y);
            g.lineTo(sx - Math.sin(a) * len, y - Math.cos(a) * len);
            g.moveTo(sx, y);
            g.lineTo(sx + Math.sin(a) * len, y - Math.cos(a) * len);
        };
        br(by - h * 0.55, h * 0.35);
        br(by - h * 0.85, h * 0.22);
        g.stroke();
        g.lineCap = 'butt';
        return;
    }
    if (st === 3)
    {
        // 버섯 첨탑 2~3개
        const n = 2 + (hash(i + 13) < 0.5 ? 1 : 0);
        for (let j = 0; j < n; ++j)
        {
            const x = sx + (j - (n - 1) / 2) * s * 0.07;
            const h = s * (0.18 + hash(i * 3 + j) * 0.08);
            g.beginPath();
            g.rect(x - s * 0.02, by - h, s * 0.04, h + 2);
            g.ellipse(x, by - h, s * 0.045, s * 0.015, 0, 0, TAU);
            g.fill();
        }
        return;
    }
    // st 4 — 아치 바위 (구멍으로 하늘) + 탁자 바위
    if (hash(i + 21) < 0.6)
    {
        const w = s * 0.26;
        const h = s * 0.14;
        g.moveTo(sx - w / 2, by);
        g.lineTo(sx - w * 0.4, by - h);
        g.lineTo(sx + w * 0.4, by - h);
        g.lineTo(sx + w / 2, by);
        g.closePath();
        g.moveTo(sx + s * 0.06, by + 1);
        g.arc(sx, by + 1, s * 0.06, 0, Math.PI, true);
        g.closePath();
        g.fill('evenodd');
        return;
    }
    const w = s * (0.16 + hash(i + 5) * 0.1);
    const h = s * (0.07 + hash(i + 11) * 0.05);
    g.moveTo(sx - w * 0.5, by);
    g.lineTo(sx - w * 0.36, by - h);
    g.quadraticCurveTo(sx, by - h - s * 0.02, sx + w * 0.36, by - h);
    g.lineTo(sx + w * 0.5, by);
    g.closePath();
    g.fill();
}

// ── 기류 기둥 (style.md v2 '상승기류') ───────────────
function drawUpdraft(g, V, u)
{
    const { X, Y, H, W } = V;
    const game = V.game;
    const t = V.wt;
    const pc = V.portrait === false;
    const sx0 = X(u.x0);
    const sx1 = X(u.x1);
    // 보이는 구간 (style v2.2 — 기둥이 화면보다 넓어도 몸통이 화면 안에)
    const vx0 = Math.max(sx0, 0);
    const vx1 = Math.min(sx1, W);
    const vw = vx1 - vx0;
    if (vw <= 1) return;
    const top = H * 0.15;
    // 바닥 = 보이는 구간 앞 언덕 표면 중 가장 낮은 곳 (앞 언덕이 나중에 그려져 덮는다)
    let bottom = top;
    for (let i = 0; i <= 8; ++i)
    {
        bottom = Math.max(bottom, Y(groundY(game, V.wx(lerp(vx0, vx1, i / 8)))));
    }
    if (bottom <= top + 10) return;
    const span = bottom - top;
    // 1 평평한 채움 (위 60px 만 페이드)
    const fill = g.createLinearGradient(0, top, 0, top + 60);
    fill.addColorStop(0, rgba(C.body, 0));
    fill.addColorStop(1, rgba(C.body, 0.20));
    g.fillStyle = fill;
    g.fillRect(vx0, top, vw, span);
    // 2 가장자리 띠 (경계 α 0.40 → 안쪽 0)
    const bandW = pc ? 18 : 14;
    for (const [ex, dir] of [[sx0, 1], [sx1, -1]])
    {
        if (ex < -bandW || ex > W + bandW) continue;
        const gr = g.createLinearGradient(ex, 0, ex + dir * bandW, 0);
        gr.addColorStop(0, rgba(C.body, 0.40));
        gr.addColorStop(1, rgba(C.body, 0));
        g.fillStyle = gr;
        g.fillRect(Math.min(ex, ex + dir * bandW), top, bandW, span);
    }
    // 4 세로 결 (줄 간격 26 · 32, 대시 36 · 28, 위로 120px/s) — 3 보다 먼저(아래)
    const step = pc ? 32 : 26;
    g.save();
    g.lineWidth = 2;
    g.setLineDash([36, 28]);
    g.strokeStyle = rgba(C.body, 0.32);
    const i0 = Math.max(1, Math.ceil((vx0 - sx0) / step));
    for (let i = i0; sx0 + i * step < Math.min(vx1, sx1 - step * 0.5); ++i)
    {
        const lx = sx0 + i * step;
        g.lineDashOffset = t * 120 + hash(i * 7 + u.x0) * 64;
        g.beginPath();
        g.moveTo(lx, top + 20);
        g.lineTo(lx, bottom);
        g.stroke();
    }
    g.restore();
    // 3 가장자리 선: 실선 3 · 4px α 0.55 + 흐르는 흰 대시(14 · 10, 위로 80px/s) α 0.9
    const lw = pc ? 4 : 3;
    g.save();
    for (const ex of [sx0, sx1])
    {
        if (ex < -lw || ex > W + lw) continue;
        g.setLineDash([]);
        g.strokeStyle = rgba(C.body, 0.55);
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(ex, top + 20);
        g.lineTo(ex, bottom);
        g.stroke();
        g.setLineDash([14, 10]);
        g.lineDashOffset = t * 80;
        g.strokeStyle = 'rgba(255,255,255,0.9)';
        g.lineWidth = Math.max(2, lw - 1);
        g.beginPath();
        g.moveTo(ex, top + 20);
        g.lineTo(ex, bottom);
        g.stroke();
    }
    g.restore();
    // 5 꺾쇠: 보이는 폭 110px 마다 1줄(1~4), 줄마다 ^ 5개, 위로 140px/s, 위 30% 에서 페이드
    const rows = clamp(Math.round(vw / 110), 1, 4);
    const w = Math.min((vw / rows) * 0.6, 36);
    const hh = w * 0.45;
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let r = 0; r < rows; ++r)
    {
        const cx = vx0 + vw * ((r + 0.5) / rows);
        for (let i = 0; i < 5; ++i)
        {
            const y = bottom - posMod(t * 140 + (i / 5) * span + r * 37, span);
            const fade = clamp((y - top) / (span * 0.3), 0, 1) * clamp((bottom - y) / 30, 0, 1);
            if (fade <= 0) continue;
            g.strokeStyle = rgba(C.body, 0.85 * fade);
            g.beginPath();
            g.moveTo(cx - w / 2, y + hh / 2);
            g.lineTo(cx, y - hh / 2);
            g.lineTo(cx + w / 2, y + hh / 2);
            g.stroke();
        }
    }
    g.lineCap = 'butt';
    // 6 바닥 분출구: 표면 위 가로 타원(폭 = 보이는 폭 × 0.6, 최대 160, 높이 8) + 호 3개
    const cx = (vx0 + vx1) / 2;
    const gy = Y(groundY(game, V.wx(cx)));
    g.fillStyle = rgba(C.updraftHi, 0.6);
    g.beginPath();
    g.ellipse(cx, gy, Math.max(4, Math.min(vw * 0.6, 160) / 2), 4, 0, 0, TAU);
    g.fill();
    g.lineWidth = 2;
    for (let i = 0; i < 3; ++i)
    {
        const ph = ((t / 0.6) + i / 3) % 1;
        g.strokeStyle = rgba(C.updraftHi, 1 - ph);
        g.beginPath();
        g.arc(cx, gy, 4 + ph * V.S * 0.05, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
    }
}

// ── 앞 언덕: 구간 색(자리) · 땅 속 무늬 · 바람 결 · 경사 띠 · 잉크 ──
function drawGround(g, V)
{
    const { W, H } = V;
    const game = V.game;
    const X = V.X;
    const Y = V.Y;
    const pc = V.portrait ? 1 : 1.3;
    // 표면 샘플 (4px)
    const pts = [];
    let minY = H;
    for (let sx = -8; sx <= W + 8; sx += 4)
    {
        const wx = V.wx(sx);
        const sy = Y(groundY(game, wx));
        pts.push({ sx, sy, wx, nx: 0, ny: 1 });
        if (sy < minY) minY = sy;
    }
    // 화면 법선(땅 속 방향) — 띠를 경사에서도 두께 그대로
    for (let i = 0; i < pts.length; ++i)
    {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b.sx - a.sx;
        const dy = b.sy - a.sy;
        const l = Math.hypot(dx, dy) || 1;
        pts[i].nx = -dy / l;
        pts[i].ny = dx / l;
    }
    const surf = (d, from = 0, to = pts.length - 1) =>
    {
        for (let i = from; i <= to; ++i)
        {
            const p = pts[i];
            if (i === from) g.moveTo(p.sx + p.nx * d, p.sy + p.ny * d);
            else g.lineTo(p.sx + p.nx * d, p.sy + p.ny * d);
        }
    };
    const bodyPath = (d) =>
    {
        g.beginPath();
        surf(d);
        g.lineTo(W + 8, H + 10);
        g.lineTo(-8, H + 10);
        g.closePath();
    };
    const topY = Math.min(minY, H - 1);

    // 구간 조각 (돌탑 x 경계)
    const cuts = [];
    for (const z of game.zoneList)
    {
        const bx = X(z.x1);
        if (bx > -30 && bx < W + 30) cuts.push(bx);
    }
    cuts.sort((a, b) => a - b);
    const edges = [-10, ...cuts, W + 10];
    const segs = [];
    for (let i = 0; i + 1 < edges.length; ++i)
    {
        const a = edges[i];
        const b = edges[i + 1];
        if (b - a < 0.5) continue;
        segs.push({ a, b, stage: stageOf(zoneAtX(game, V.wx((a + b) / 2))) });
    }
    const fillOf = (stage) =>
    {
        const d = duneOf(V, stage);
        const gr = g.createLinearGradient(0, topY, 0, H);
        gr.addColorStop(0, d);
        gr.addColorStop(1, deepOf(d));
        return gr;
    };
    for (const sg of segs)
    {
        g.save();
        g.beginPath();
        g.rect(sg.a, 0, sg.b - sg.a, H);
        g.clip();
        bodyPath(0);
        g.fillStyle = fillOf(sg.stage);
        g.fill();
        // 땅 속 무늬: 표면 아래 12px ~ 화면 맨 아래, α 0.55 → 0.25
        bodyPath(12);
        g.clip();
        const pcol = brighten(duneOf(V, sg.stage), 0.18);
        const sgr = g.createLinearGradient(0, topY + 12, 0, H);
        sgr.addColorStop(0, rgba(pcol, 0.55));
        sgr.addColorStop(1, rgba(pcol, 0.25));
        g.strokeStyle = sgr;
        g.fillStyle = sgr;
        drawPattern(g, V, sg.stage, sg.a, sg.b, topY + 12, pc);
        g.restore();
    }
    // 경계 24px 이음
    for (let i = 0; i + 1 < segs.length; ++i)
    {
        const bx = segs[i].b;
        for (let j = 0; j < 6; ++j)
        {
            const x = bx - 12 + j * 4;
            const a = (j + 0.5) / 6;
            g.save();
            g.beginPath();
            g.rect(x, 0, 4.5, H);
            g.clip();
            bodyPath(0);
            g.globalAlpha = x < bx ? a * 0.9 : (1 - a) * 0.9;
            g.fillStyle = fillOf(x < bx ? segs[i + 1].stage : segs[i].stage);
            g.fill();
            g.restore();
        }
    }
    // 바람 결 3줄 (v1 그대로)
    const pal = V.palShown ?? V.pal;
    g.strokeStyle = rgba(brighten(pal.dune, 0.12), 0.5);
    g.lineWidth = 1.5;
    for (const d of [18, 34, 56])
    {
        g.beginPath();
        surf(d);
        g.stroke();
    }

    // 경사 띠 (slopeKind — 물리 경사 그대로). v2.1: 수렁 칸 위에도 그린다 (수렁은 그 아래 층)
    const kinds = pts.map((p) => slopeKind(game, p.wx));
    const bandW = (kind) => (kind === 'down' ? (V.portrait ? 4 + 3 + 1.5 : 5 + 4 + 2) : (V.portrait ? 2.5 : 3));
    for (const m of game.mires)
    {
        if (m.x1 < V.xL || m.x0 > V.xR) continue;
        drawMireUnder(g, V, m, pts, kinds, bandW);
    }
    const runs = [];
    let s0 = 0;
    for (let i = 1; i <= pts.length; ++i)
    {
        if (i === pts.length || kinds[i] !== kinds[s0])
        {
            runs.push({ kind: kinds[s0], from: s0, to: Math.min(pts.length - 1, i) });
            s0 = i;
        }
    }
    const lit = 1 - V.night;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const r of runs)
    {
        if (r.kind === 'down')
        {
            // 하늘 쪽 빛무리 8px α 0.35
            g.strokeStyle = rgba(SLOPE_RIM.down, 0.35 * lit);
            g.lineWidth = 8 * pc;
            g.beginPath();
            surf(-4 * pc, r.from, r.to);
            g.stroke();
            // 두 줄: 4px 띠 + 3px 틈 + 1.5px 가는 줄 (PC 5 · 4 · 2)
            const bw = V.portrait ? 4 : 5;
            const gap = V.portrait ? 3 : 4;
            const tw = V.portrait ? 1.5 : 2;
            g.strokeStyle = rgba(SLOPE_RIM.down, lit);
            g.lineWidth = bw;
            g.beginPath();
            surf(1 + bw / 2, r.from, r.to);
            g.stroke();
            g.lineWidth = tw;
            g.beginPath();
            surf(1 + bw + gap + tw / 2, r.from, r.to);
            g.stroke();
        }
        else
        {
            const lw = V.portrait ? 2.5 : 3;
            g.strokeStyle = rgba(SLOPE_RIM[r.kind], lit);
            g.lineWidth = lw;
            g.beginPath();
            surf(1 + lw / 2, r.from, r.to);
            g.stroke();
        }
    }
    g.lineCap = 'butt';
    g.strokeStyle = C.ink;
    g.lineWidth = V.portrait ? 2 : 3;
    g.beginPath();
    surf(0);
    g.stroke();
}

// 땅 속 무늬 5종 (style.md '땅 속 무늬'). 세계 x 에 붙는다 — 기준점 X(0) · Y(0)
function drawPattern(g, V, stage, xa, xb, ytop, pc)
{
    const { H } = V;
    const ax = V.X(0);
    const ay = V.Y(0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (stage === 0)
    {
        // 물결 자국: 위로 볼록한 짧은 호
        const dx = 34 * pc;
        const dy = 22 * pc;
        const w = 26 * pc;
        const h = 5 * pc;
        g.lineWidth = 2 * pc;
        g.beginPath();
        const j0 = Math.floor((ytop - ay) / dy) - 1;
        const j1 = Math.ceil((H - ay) / dy) + 1;
        for (let j = j0; j <= j1; ++j)
        {
            const y = ay + j * dy;
            const off = (j & 1) * dx / 2;
            const i0 = Math.floor((xa - ax - off) / dx) - 1;
            const i1 = Math.ceil((xb - ax - off) / dx) + 1;
            for (let i = i0; i <= i1; ++i)
            {
                const x = ax + off + i * dx;
                g.moveTo(x - w / 2, y);
                g.quadraticCurveTo(x, y - h * 2, x + w / 2, y);
            }
        }
        g.stroke();
        return;
    }
    if (stage === 1)
    {
        // 기운 지층: 오른쪽 아래로 18°, 간격 26, 선 3px, 다섯 줄마다 6px
        const tn = Math.tan(18 * Math.PI / 180);
        const sp = 26 * pc / Math.cos(18 * Math.PI / 180);
        const j0 = Math.floor((ytop - ay - tn * (xb - ax)) / sp) - 1;
        const j1 = Math.ceil((H - ay - tn * (xa - ax)) / sp) + 1;
        for (const thick of [false, true])
        {
            g.lineWidth = (thick ? 6 : 3) * pc;
            g.beginPath();
            for (let j = j0; j <= j1; ++j)
            {
                if ((posMod(j, 5) === 0) !== thick) continue;
                g.moveTo(xa, ay + j * sp + tn * (xa - ax));
                g.lineTo(xb, ay + j * sp + tn * (xb - ax));
            }
            g.stroke();
        }
        return;
    }
    if (stage === 2)
    {
        // 기포 화석: 40×40 칸마다 빈 원 하나 + 가로 물결선
        const c = 40 * pc;
        g.lineWidth = 2 * pc;
        g.beginPath();
        const i0 = Math.floor((xa - ax) / c) - 1;
        const i1 = Math.ceil((xb - ax) / c) + 1;
        const j0 = Math.floor((ytop - ay) / c) - 1;
        const j1 = Math.ceil((H - ay) / c) + 1;
        for (let j = j0; j <= j1; ++j)
        {
            for (let i = i0; i <= i1; ++i)
            {
                const x = ax + (i + 0.15 + h2(i, j) * 0.7) * c;
                const y = ay + (j + 0.15 + h2(j, i + 3) * 0.7) * c;
                const r = (3 + h2(i + 7, j) * 4) * pc;
                g.moveTo(x + r, y);
                g.arc(x, y, r, 0, TAU);
            }
        }
        g.stroke();
        const rowH = 120 * pc;
        const k0 = Math.floor((ytop - ay) / rowH) - 1;
        const k1 = Math.ceil((H - ay) / rowH) + 1;
        g.beginPath();
        for (let k = k0; k <= k1; ++k)
        {
            for (const off of [0, 14 * pc])
            {
                const y = ay + k * rowH + off + 20 * pc;
                for (let x = xa; x <= xb + 4; x += 4)
                {
                    const yy = y + Math.sin((x - ax) / (40 * pc) * TAU) * 3 * pc;
                    if (x === xa) g.moveTo(x, yy);
                    else g.lineTo(x, yy);
                }
            }
        }
        g.stroke();
        return;
    }
    if (stage === 3)
    {
        // 세로 결: 대시 18 · 틈 14, 열 간격 20, 열마다 위상 엇갈림
        const cs = 20 * pc;
        const per = 32 * pc;
        const len = 18 * pc;
        g.lineWidth = 2 * pc;
        g.beginPath();
        const i0 = Math.floor((xa - ax) / cs) - 1;
        const i1 = Math.ceil((xb - ax) / cs) + 1;
        for (let i = i0; i <= i1; ++i)
        {
            const x = ax + i * cs;
            const ph = hash(i * 0.731) * per;
            const j0 = Math.floor((ytop - ay - ph) / per) - 1;
            const j1 = Math.ceil((H - ay - ph) / per) + 1;
            for (let j = j0; j <= j1; ++j)
            {
                const y = ay + ph + j * per;
                g.moveTo(x, y);
                g.lineTo(x, y + len);
            }
        }
        g.stroke();
        return;
    }
    // stage 4 — 벽돌 지층: 가로줄 30 + 세로 이음매(40~70, 엇갈림) + 지그재그 금
    const rh = 30 * pc;
    g.lineWidth = 2 * pc;
    g.beginPath();
    const j0 = Math.floor((ytop - ay) / rh) - 1;
    const j1 = Math.ceil((H - ay) / rh) + 1;
    const cw = 55 * pc;
    for (let j = j0; j <= j1; ++j)
    {
        const y = ay + j * rh;
        g.moveTo(xa, y);
        g.lineTo(xb, y);
        const off = (j & 1) * cw * 0.5;
        const i0 = Math.floor((xa - ax - off) / cw) - 1;
        const i1 = Math.ceil((xb - ax - off) / cw) + 1;
        for (let i = i0; i <= i1; ++i)
        {
            const x = ax + off + i * cw + (h2(i, j) - 0.5) * 30 * pc;
            g.moveTo(x, y);
            g.lineTo(x, y + rh);
        }
    }
    g.stroke();
    const cc = 140 * pc;
    const i0 = Math.floor((xa - ax) / cc) - 1;
    const i1 = Math.ceil((xb - ax) / cc) + 1;
    g.lineWidth = 2.5 * pc;
    g.beginPath();
    for (let i = i0; i <= i1; ++i)
    {
        if (hash(i * 1.37) < 0.25) continue;
        let x = ax + (i + hash(i + 0.5)) * cc;
        let y = ytop + 30 * pc + hash(i + 0.9) * Math.max(10, H - ytop - 120 * pc);
        const len = (60 + hash(i + 0.3) * 60) * pc;
        g.moveTo(x, y);
        for (let k = 1; k <= 4; ++k)
        {
            x += len / 4;
            y += (k & 1 ? 1 : -1) * 10 * pc;
            g.lineTo(x, y);
        }
    }
    g.stroke();
}

// 쿵 원인: 착지 x ~ 다음 마루 오르막 윤곽 #ff4d6a 6px + 아래 40px α 0.35 → 0
function drawCause(g, V, c)
{
    const a = c.t < 0.08 ? c.t / 0.08 : Math.max(0, 1 - (c.t - 0.08) / 0.42);
    if (a <= 0) return;
    const game = V.game;
    const sx0 = Math.max(-8, V.X(c.x0));
    const sx1 = Math.min(V.W + 8, V.X(c.x1));
    if (sx1 <= sx0) return;
    const line = (dy) =>
    {
        g.beginPath();
        let first = true;
        for (let sx = sx0; sx < sx1 + 4; sx += 4)
        {
            const xx = Math.min(sx, sx1);
            const y = V.Y(groundY(game, V.wx(xx))) + dy;
            if (first) g.moveTo(xx, y);
            else g.lineTo(xx, y);
            first = false;
        }
    };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let k = 0; k < 5; ++k)
    {
        const off = 4 + k * 8;
        g.strokeStyle = rgba(C.red, 0.35 * (1 - off / 40) * a);
        g.lineWidth = 8;
        line(off);
        g.stroke();
    }
    g.strokeStyle = rgba(C.red, a);
    g.lineWidth = 6;
    line(1);
    g.stroke();
    g.lineCap = 'butt';
}

// ── 수렁 (v2.1 — 층 순서: 웅덩이 → 윤기 → 안개 → 톱니 → (잉크 윤곽) → 잉크 받침 → 경사 띠 → 거품 → 갈대) ──
// 칸 경계 8px 에서 웅덩이 · 잉크 받침만 α 로 사라진다 (경사 띠는 끊기지 않음)
function drawMireUnder(g, V, m, pts, kinds, bandW)
{
    const t = V.wt;
    const pc = V.portrait === false;
    const depth = pc ? 32 : 28;      // v2.2 웅덩이 띠 (화면 px — 줌아웃에도 줄이지 않음)
    const sx0 = V.X(m.x0);
    const sx1 = V.X(m.x1);
    const edgeA = (sx) => clamp(Math.min(sx - sx0, sx1 - sx) / 8, 0, 1);
    const idx = [];
    for (let i = 0; i + 1 < pts.length; ++i)
    {
        if (pts[i + 1].sx >= sx0 && pts[i].sx <= sx1) idx.push(i);
    }
    if (idx.length === 0) return;
    let minY = Infinity;
    for (const i of idx) minY = Math.min(minY, pts[i].sy);
    const off = (p, d) => [p.sx + p.nx * d, p.sy + p.ny * d];
    // 웅덩이 띠 (표면 → 몸 쪽 28 · 32px)
    const grad = g.createLinearGradient(0, minY, 0, minY + depth + 20);
    grad.addColorStop(0, C.mireTop);
    grad.addColorStop(1, C.mireLow);
    g.fillStyle = grad;
    for (const i of idx)
    {
        const a = pts[i];
        const b = pts[i + 1];
        g.globalAlpha = edgeA((a.sx + b.sx) / 2);
        if (g.globalAlpha <= 0) continue;
        g.beginPath();
        g.moveTo(a.sx, a.sy);
        g.lineTo(b.sx + 0.5, b.sy);
        g.lineTo(...off(b, depth));
        g.lineTo(...off(a, depth));
        g.closePath();
        g.fill();
    }
    g.globalAlpha = 1;
    const run = (d, from, to) =>
    {
        g.beginPath();
        for (let k = from; k <= to; ++k)
        {
            const [x, y] = off(pts[idx[k]], d);
            if (k === from) g.moveTo(x, y);
            else g.lineTo(x, y);
        }
    };
    // 윤기 줄 2개 (표면 아래 13 · 21px / PC 16 · 25px, 서로 반대로 천천히 미끄러짐)
    g.save();
    g.strokeStyle = rgba(C.gloss, 0.75);
    g.lineWidth = pc ? 2 : 1.5;
    g.setLineDash([8, 10]);
    g.lineDashOffset = -Math.sin(t * 0.8) * 18;
    run(pc ? 16 : 13, 0, idx.length - 1);
    g.stroke();
    g.lineDashOffset = Math.sin(t * 0.8) * 18 + 9;
    run(pc ? 25 : 21, 0, idx.length - 1);
    g.stroke();
    g.restore();
    // 안개 (표면 위 48px, α 0.30 → 0) — 마디마다 그 표면 높이에서 페이드 (비탈에서도 같은 두께)
    for (const i of idx)
    {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const al = edgeA((p0.sx + p1.sx) / 2);
        if (al <= 0) continue;
        const my = (p0.sy + p1.sy) / 2;
        const fog = g.createLinearGradient(0, my, 0, my - 48);
        fog.addColorStop(0, rgba(C.mireTooth, 0.30 * al));
        fog.addColorStop(1, rgba(C.mireTooth, 0));
        g.fillStyle = fog;
        g.beginPath();
        g.moveTo(p0.sx, p0.sy);
        g.lineTo(p1.sx + 0.5, p1.sy);
        g.lineTo(p1.sx + 0.5, p1.sy - 48);
        g.lineTo(p0.sx, p0.sy - 48);
        g.closePath();
        g.fill();
    }
    // 톱니 (표면 위로 8 · 9px, 밑변 8, 간격 12, 잉크 1px 외곽)
    const th = pc ? 9 : 8;
    g.fillStyle = C.mireTooth;
    g.strokeStyle = C.ink;
    g.lineWidth = 1;
    g.lineJoin = 'round';
    const game = V.game;
    for (let sx = Math.max(sx0, -8); sx < Math.min(sx1, V.W + 8) - 6; sx += 12)
    {
        const y0 = V.Y(groundY(game, V.wx(sx)));
        const ym = V.Y(groundY(game, V.wx(sx + 6)));
        const y1 = V.Y(groundY(game, V.wx(sx + 12)));
        g.beginPath();
        g.moveTo(sx + 2, (y0 * 2 + y1) / 3 + 1);
        g.lineTo(sx + 6, ym - th);
        g.lineTo(sx + 10, (y0 + y1 * 2) / 3 + 1);
        g.closePath();
        g.fill();
        g.stroke();
    }
    // 잉크 받침: 경사 띠 바로 아래까지(띠 + 1.5 · 2px) 잉크 — 내리막 두 줄 사이 틈도 잉크가 된다
    const back = pc ? 2 : 1.5;
    g.strokeStyle = C.ink;
    g.lineCap = 'butt';
    for (const i of idx)
    {
        const a = pts[i];
        const b = pts[i + 1];
        const al = edgeA((a.sx + b.sx) / 2);
        if (al <= 0) continue;
        const w = bandW(kinds[i]) + back;
        g.globalAlpha = al;
        g.lineWidth = w + 1;
        g.beginPath();
        g.moveTo(...off(a, w / 2 + 0.5));
        g.lineTo(...off(b, w / 2 + 0.5));
        g.stroke();
    }
    g.globalAlpha = 1;
}

function drawMire(g, V, m)
{
    const { X, Y } = V;
    const game = V.game;
    const t = V.wt;
    const sx0 = X(m.x0);
    const sx1 = X(m.x1);
    const sw = sx1 - sx0;
    // 거품 (v2.2): 화면 폭 40px 마다 1개 (4~10개), 반지름 3~6, 표면 위 4px 에서 24px 떠올라 터짐, #e9b6dc α 0.9
    const nb = clamp(Math.floor(sw / 40), 4, 10);
    g.strokeStyle = C.gloss;
    g.lineWidth = 2;
    for (let i = 0; i < nb; ++i)
    {
        const per = 0.9 + hash(i + m.x0) * 0.7;
        const ph = ((t + hash(i * 5 + m.x0) * per) % per) / per;
        const bsx = sx0 + sw * ((i + 0.2 + 0.6 * hash(i * 13 + m.x0)) / nb);
        if (bsx < -10 || bsx > V.W + 10) continue;
        const bx = V.wx(bsx);
        const r = 3 + hash(i * 17 + m.x0) * 3;
        g.globalAlpha = 0.9 * (1 - ph * 0.7) * (V.skyFade ?? 1);
        g.beginPath();
        g.arc(bsx, Y(groundY(game, bx)) - 4 - r - ph * 24, r * (0.6 + ph * 0.4), 0, TAU);
        g.stroke();
    }
    g.globalAlpha = 1;
    // 갈대 (위험 표식) — 양 끝 4개씩 (칸이 120px 넘으면 가운데 3개 더), 키 26~34px, 화면 경사에 수직
    const kick = V.reedKick;
    const groups = [[m.x0, 1, 4], [m.x1, -1, 4]];
    if (sw > 120) groups.push([(m.x0 + m.x1) / 2, 0, 3]);
    for (const [ex, dir, n] of groups)
    {
        if (ex < V.xL - 2 || ex > V.xR + 2) continue;
        let lean = 0;
        if (kick.t < 0.3 && Math.abs(kick.x - ex) < (m.x1 - m.x0)) lean = -12 * Math.PI / 180 * (1 - kick.t / 0.3);
        for (let j = 0; j < n; ++j)
        {
            const rx = dir === 0 ? X(ex) + (j - 1) * 6 : X(ex) + dir * (3 + j * 5);
            const wx = V.wx(rx);
            const ry = Y(groundY(game, wx)) + 1;
            const base = -Math.atan(groundSlope(game, wx) * V.yE);
            const h = 26 + hash(j * 3 + ex) * 8;
            const sway = Math.sin(t * TAU / 1.6 + j * 0.9) * 4 * Math.PI / 180;
            g.save();
            g.translate(rx, ry);
            g.rotate(base + sway + lean + (j - (n - 1) / 2) * 0.08);
            g.beginPath();
            g.moveTo(-2.5, 0);
            g.lineTo(0, -h);
            g.lineTo(2.5, 0);
            g.closePath();
            g.fillStyle = C.mireTooth;
            g.strokeStyle = C.ink;
            g.lineWidth = 1.5;
            g.lineJoin = 'round';
            g.stroke();
            g.fill();
            g.restore();
        }
    }
}

// ── 별가루 줄 (v2) ────────────────────────────────
function drawDust(g, V)
{
    const game = V.game;
    const t = V.wt;
    const r = V.portrait ? 9 : 13;
    const rs = V.starR;
    const xL = V.xL - 10;
    const xR = V.xR + 10;
    const lines = new Map();
    for (const d of game.dust)
    {
        let L = lines.get(d.line);
        if (L === undefined)
        {
            L = [];
            lines.set(d.line, L);
        }
        L.push(d);
    }
    const posOf = (d) => [V.X(d.x), V.Y(d.y) - rs + Math.sin((t - d.index * 0.15) * TAU / 1.2) * 3];
    for (const [line, L] of lines)
    {
        L.sort((a, b) => a.index - b.index);
        if (L[L.length - 1].x < xL || L[0].x > xR) continue;
        const done = L.every((d) => d.taken);
        const fl = V.lineFx.find((f) => f.line === line);
        if (done && fl === undefined) continue;
        const missed = done === false && game.grounded && L.some((d) => d.taken === false && d.x < game.x);
        const la = missed ? 0.5 : 1;
        const P = L.map(posOf);
        // 이음선 (빛무리 아래) — 줄 방향으로 흐르는 점선
        g.save();
        g.setLineDash([4, 6]);
        g.lineDashOffset = -t * 30;
        g.lineWidth = 2;
        for (let i = 0; i + 1 < L.length; ++i)
        {
            let col;
            if (fl !== undefined) col = rgba(C.body, Math.max(0, 1 - fl.t / 0.4));
            else if (L[i].taken) col = rgba(C.body, 0.85);
            else col = rgba(C.glow, 0.4 * la);
            g.strokeStyle = col;
            g.beginPath();
            g.moveTo(P[i][0], P[i][1]);
            g.lineTo(P[i + 1][0], P[i + 1][1]);
            g.stroke();
        }
        g.restore();
        for (let i = 0; i < L.length; ++i)
        {
            const d = L[i];
            const [x, y] = P[i];
            if (d.taken)
            {
                // 빈 고리 자국 — 줄 완성 때 40ms 간격으로 반짝 사라짐
                let a = 0.35;
                let rr = r;
                if (fl !== undefined)
                {
                    const k = fl.t - i * 0.04;
                    if (k > 0.12) continue;
                    if (k > 0)
                    {
                        a = 0.9 * (1 - k / 0.12);
                        rr = r * (1 + k * 6);
                    }
                }
                g.strokeStyle = rgba(C.glow, a);
                g.lineWidth = 2;
                g.beginPath();
                g.arc(x, y, rr, 0, TAU);
                g.stroke();
                continue;
            }
            if (d.x < xL || d.x > xR) continue;
            g.globalAlpha = la * V.skyFade;
            const gr = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.4);
            gr.addColorStop(0, rgba(C.glow, 0.55));
            gr.addColorStop(1, rgba(C.glow, 0));
            g.fillStyle = gr;
            g.beginPath();
            g.arc(x, y, r * 2.4, 0, TAU);
            g.fill();
            g.strokeStyle = rgba(C.body, 0.85);
            g.lineWidth = 2;
            const rot = t * 40 * Math.PI / 180;
            g.beginPath();
            for (let j = 0; j < 4; ++j)
            {
                const an = rot + j * Math.PI / 2;
                g.moveTo(x + Math.cos(an) * r, y + Math.sin(an) * r);
                g.lineTo(x + Math.cos(an) * r * 2.6, y + Math.sin(an) * r * 2.6);
            }
            g.stroke();
            g.fillStyle = C.body;
            g.strokeStyle = C.ink;
            g.lineWidth = V.inkW;
            g.beginPath();
            g.arc(x, y, r, 0, TAU);
            g.fill();
            g.stroke();
            g.globalAlpha = V.skyFade;
        }
    }
}

// ── 착지 예고 두 점 (R5-예고 — 코어 predictLanding 결과 그대로) ─────
function glyph(g, q, cx, cy, size)
{
    if (q === 'none') return;
    g.fillStyle = C.ink;
    g.strokeStyle = C.ink;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const h = size / 2;
    if (q === 'perfect')
    {
        g.beginPath();
        g.moveTo(cx - h, cy - h * 0.7);
        g.lineTo(cx + h, cy - h * 0.7);
        g.lineTo(cx, cy + h * 0.8);
        g.closePath();
        g.fill();
    }
    else if (q === 'ok')
    {
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx - h, cy);
        g.lineTo(cx + h, cy);
        g.stroke();
    }
    else
    {
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx - h * 0.8, cy - h * 0.8);
        g.lineTo(cx + h * 0.8, cy + h * 0.8);
        g.moveTo(cx + h * 0.8, cy - h * 0.8);
        g.lineTo(cx - h * 0.8, cy + h * 0.8);
        g.stroke();
    }
    g.lineCap = 'butt';
}

// 점 중심 = 윤곽선 위 3px. 화면 밖이면 오른쪽 가장자리 16px 안 (옆에 → 꺾쇠)
function dotPos(V, p, r)
{
    const { W, H } = V;
    let x = V.X(p.x);
    let y = V.Y(p.y) - 3;
    let out = false;
    if (x > W - 16 - r)
    {
        x = W - 16 - r - 10;
        out = true;
    }
    y = clamp(y, H * 0.15, H - 16 - r);
    return { x, y, out };
}

function popScale(pp)
{
    if (pp.t >= 0.16) return 1;
    return 1 + 0.45 * Math.sin(Math.PI * pp.t / 0.16);
}

function drawPrediction(g, V)
{
    const pr = V.pred;
    if (pr === undefined || (pr.on === null && pr.off === null)) return;
    const pc = V.portrait === false;
    const rOn = pc ? 11 : 8;
    const rOff = pc ? 14 : 10;
    const ringW = pc ? 4 : 3;
    const t = V.wt;
    // 궤적 점선: 별 → '떼면' 점 (0.1초마다 모은 위치)
    if (pr.off !== null && pr.path.length >= 4)
    {
        const sp = [[V.X(V.star.vx), V.Y(V.star.vy)]];
        for (let i = 2; i < pr.path.length - 2; i += 2) sp.push([V.X(pr.path[i]), V.Y(pr.path[i + 1]) - V.starR]);
        const end = dotPos(V, pr.off, rOff);
        sp.push([end.x, end.y]);
        let total = 0;
        for (let i = 1; i < sp.length; ++i) total += Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]);
        const dr = pc ? 2 : 1.5;
        let acc = 0;
        let next = V.starR * 1.6;
        for (let i = 1; i < sp.length && total > 0; ++i)
        {
            const [ax, ay] = sp[i - 1];
            const [bx, by] = sp[i];
            const l = Math.hypot(bx - ax, by - ay);
            while (l > 0 && next <= acc + l && next < total - rOff - 4)
            {
                const u = (next - acc) / l;
                g.fillStyle = rgba(C.text, lerp(0.45, 0.2, next / total));
                g.beginPath();
                g.arc(ax + (bx - ax) * u, ay + (by - ay) * u, dr, 0, TAU);
                g.fill();
                next += 10;
            }
            acc += l;
        }
    }
    const on = pr.on !== null ? dotPos(V, pr.on, rOn) : null;
    const off = pr.off !== null ? dotPos(V, pr.off, rOff) : null;
    const near = on !== null && off !== null && Math.hypot(on.x - off.x, on.y - off.y) < 12;
    // 떼면 = 빈 고리 (안팎 잉크 1.5px)
    if (off !== null)
    {
        const q = pr.off.quality;
        const col = QUALITY[q];
        const a = q === 'none' ? 0.4 : 1;
        const R = (rOff + (near ? 4 : 0)) * popScale(V.predPop.off);
        g.lineWidth = ringW + 3;
        g.strokeStyle = rgba(C.ink, Math.max(a, 0.6));
        g.beginPath();
        g.arc(off.x, off.y, R, 0, TAU);
        g.stroke();
        g.lineWidth = ringW;
        g.strokeStyle = rgba(col, a);
        g.stroke();
        if (near === false) glyph(g, q, off.x, off.y, R * 2 * 0.45);
        popRing(g, V.predPop.off, off, R);
        if (off.out) arrowOut(g, off, R, col);
    }
    // 누르면 = 속 찬 원 (잉크 2px)
    if (on !== null)
    {
        const q = pr.on.quality;
        const col = QUALITY[q];
        const a = q === 'none' ? 0.4 : 1;
        const R = rOn * popScale(V.predPop.on);
        g.fillStyle = rgba(col, a);
        g.strokeStyle = rgba(C.ink, Math.max(a, 0.6));
        g.lineWidth = 2;
        g.beginPath();
        g.arc(on.x, on.y, R, 0, TAU);
        g.fill();
        g.stroke();
        glyph(g, q, on.x, on.y, R * 2 * 0.55);
        popRing(g, V.predPop.on, on, R);
        if (on.out) arrowOut(g, on, R, col);
        // 첫 세 공중: '누르면' 점 위 18px ↓ 셰브론 (400ms 깜빡, 금이면 더 밝게)
        if (V.hintA > 0 && V.airN >= 1 && V.airN <= 3 && V.scene === 'play')
        {
            const blink = 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(t * TAU / 0.4));
            const gold = q === 'perfect' ? 1 : 0.6;
            drawChevron(g, on.x, on.y - R - 18 - 6, 22, 1, V.hintA * blink * gold);
        }
    }
}

function popRing(g, pp, p, R)
{
    if (pp.t >= 0.25) return;
    const u = pp.t / 0.25;
    g.strokeStyle = rgba(C.gold, 0.8 * (1 - u));
    g.lineWidth = 2;
    g.beginPath();
    g.arc(p.x, p.y, lerp(R, R * 2.2, u), 0, TAU);
    g.stroke();
}

function arrowOut(g, p, R, col)
{
    const x = p.x + R + 4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [lw, c] of [[5, C.ink], [2.5, col]])
    {
        g.strokeStyle = c;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x, p.y - 5);
        g.lineTo(x + 6, p.y);
        g.lineTo(x, p.y + 5);
        g.stroke();
    }
    g.lineCap = 'butt';
}

function drawCairn(g, V, c, passed)
{
    const { X, Y, S } = V;
    const zs = V.zs;
    const ws = [0.09, 0.075, 0.06, 0.045];
    let y = Y(groundY(V.game, c.x));
    const cx = X(c.x);
    let topY = y;
    for (let i = 0; i < 4; ++i)
    {
        const w = S * ws[i] * zs;
        const h = w * 0.55;
        const ox = (hash(c.zone * 4 + i) * 2 - 1) * 0.08 * w;
        const ey = y - h / 2 + 1;
        g.fillStyle = C.stone;
        g.strokeStyle = C.ink;
        g.lineWidth = V.inkW;
        g.beginPath();
        g.ellipse(cx + ox, ey, w / 2, h / 2, 0, 0, TAU);
        g.fill();
        g.stroke();
        // 오른쪽 위 하이라이트
        g.strokeStyle = passed ? C.gold : C.stoneHi;
        g.lineWidth = Math.max(2, h * 0.16);
        g.beginPath();
        g.ellipse(cx + ox, ey, w / 2 - g.lineWidth, h / 2 - g.lineWidth, 0, -Math.PI * 0.45, -Math.PI * 0.05);
        g.stroke();
        y -= h * 0.92;
        topY = y;
    }
    // 금빛 리본
    const rw = S * 0.03 * zs;
    const sw = Math.sin(V.wt * TAU / 1.2) * 0.35;
    g.save();
    g.translate(cx, topY + 2);
    g.rotate(sw);
    g.fillStyle = C.gold;
    g.strokeStyle = C.ink;
    g.lineWidth = V.inkW;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -rw * 1.4);
    g.lineTo(rw, -rw * 1.05);
    g.lineTo(0, -rw * 0.7);
    g.stroke();
    g.beginPath();
    g.moveTo(0, -rw * 1.4);
    g.lineTo(rw, -rw * 1.05);
    g.lineTo(0, -rw * 0.7);
    g.closePath();
    g.fill();
    g.restore();
}

function drawChevron(g, x, y, size, dir, a)
{
    g.save();
    g.globalAlpha *= a;
    g.translate(x, y);
    if (dir < 0) g.scale(1, -1);
    // dir > 0 = 아래(↓ 누름) · dir < 0 = 위(↑ 뗌)
    const w = size * 0.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [lw, col] of [[size * 0.2 + 4, C.ink], [size * 0.2, C.text]])
    {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        for (const oy of [-size * 0.3, size * 0.12])
        {
            g.moveTo(-w, oy - w * 0.5);
            g.lineTo(0, oy + w * 0.3);
            g.lineTo(w, oy - w * 0.5);
        }
        g.stroke();
    }
    g.restore();
}

function drawStar(g, V)
{
    const game = V.game;
    const st = V.star;
    const r = V.starR;
    const px = V.X(st.vx);
    const py = V.Y(st.vy);
    const fever = game.fever > 0 && game.alive;
    const cool = V.coolT;          // 0 → 1 식음

    // 꼬리
    const hist = V.trail;
    if (fever)
    {
        const n = Math.min(14, hist.length);
        for (let i = n - 1; i >= 0; --i)
        {
            const h = hist[i];
            const u = (i + 1) / 15;
            const col = u < 0.5 ? mix(C.fire1, C.fire2, u * 2) : mix(C.fire2, C.fire3, (u - 0.5) * 2);
            g.fillStyle = rgba(col, 0.9 * (1 - u));
            g.beginPath();
            g.arc(V.X(h.x), V.Y(h.y), r * lerp(0.9, 0.2, u), 0, TAU);
            g.fill();
        }
    }
    else
    {
        const n = Math.min(10, hist.length);
        // 공중에서 누르는 동안 꼬리 점이 아래로 처진다 (개당 4px)
        const droop = game.grounded ? 0 : st.press * 4;
        for (let i = 0; i < n; ++i)
        {
            const h = hist[i];
            if (h.air === false) continue;
            const u = (i + 1) / 11;
            g.fillStyle = rgba(C.glow, 0.5 * (1 - u) * (1 - cool));
            g.beginPath();
            g.arc(V.X(h.x), V.Y(h.y) + droop * (i + 1), r * lerp(0.5, 0.15, u), 0, TAU);
            g.fill();
        }
    }

    // 속도선 (지면 · 빠를 때)
    const sp = Math.hypot(game.vx, game.vy);
    const ratio = sp / DATA.maxSpeed;
    if (game.grounded && game.alive && cool === 0)
    {
        // 빠르면 3~8줄, 느려도(쿵 뒤) 2줄은 남긴다 (T-10 ②)
        const fast = ratio > 0.55;
        let n = fast ? Math.round(3 + 5 * clamp((ratio - 0.55) / 0.45, 0, 1)) : 2;
        if (V.inMire) n = Math.max(1, n >> 1);
        const ang = Math.atan2(-game.vy * V.yE, game.vx);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        g.strokeStyle = rgba(C.text, fast ? 0.35 : 0.22);
        g.lineWidth = 2;
        g.beginPath();
        for (let i = 0; i < n; ++i)
        {
            const off = (hash(i + 1) - 0.5) * r * 2.2;
            const len = r * 2 * (0.6 + hash(i + 9) * 0.6) * Math.max(ratio, 0.4);
            const back = r * 1.4 + ((V.wt * 9 + hash(i + 4) * 3) % 1) * r * 2;
            const bx = px - ca * back - sa * off;
            const by = py - sa * back + ca * off;
            g.moveTo(bx, by);
            g.lineTo(bx - ca * len, by - sa * len);
        }
        g.stroke();
    }

    // (v1.4) 첫 돌탑 — 상한이 풀리며 속도선이 한 번 길게 뻗는다 (지면 · 공중 모두, main SPEED_BURST 초 동안 줄어듦)
    const sb = V.speedBurst ?? 0;
    if (sb > 0 && game.alive)
    {
        const k = clamp(sb / (V.speedBurstMax ?? sb), 0, 1);
        const ang = Math.atan2(-game.vy * V.yE, game.vx);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        g.strokeStyle = rgba(C.glow, 0.55 * k);
        g.lineWidth = 2.5;
        g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i < 7; ++i)
        {
            const off = (hash(i + 21) - 0.5) * r * 2.6;
            const len = r * (6 + hash(i + 30) * 6) * (0.4 + 0.6 * k);
            const back = r * 1.3;
            const bx = px - ca * back - sa * off;
            const by = py - sa * back + ca * off;
            g.moveTo(bx, by);
            g.lineTo(bx - ca * len, by - sa * len);
        }
        g.stroke();
        g.lineCap = 'butt';
    }

    // 기류 선 (v2.2): 별 x −20 · +2 · +22 에 16px 세로 줄, 별 아래 30px → 위 40px 를 200px/s, 300ms 마다 한 세트
    if (V.inColumn === true && cool <= 0)
    {
        g.lineWidth = 2;
        g.lineCap = 'round';
        const travel = 70;
        const per = 0.3;
        for (let k = 0; k < 2; ++k)
        {
            const age = ((V.wt % per) + k * per);
            const d = age * 200;
            if (d > travel) continue;
            const a = 0.8 * clamp((travel - d) / 30, 0, 1);
            g.strokeStyle = rgba(C.body, a);
            g.beginPath();
            for (const ox of [-20, 2, 22])
            {
                const y0 = py + 30 - d;
                g.moveTo(px + ox, y0);
                g.lineTo(px + ox, y0 - 16);
            }
            g.stroke();
        }
        g.lineCap = 'butt';
    }

    // 빛무리
    const pulse = cool > 0 ? 1 : 1 + 0.12 * (0.5 + 0.5 * Math.sin(V.wt * TAU / 1.4));
    const glowR = r * lerp(2.2, 1.6, st.press) * pulse;
    // 기류 안 · 공중 · 뗌이면 빛무리가 #bff4ff 로 400ms 맥박
    const upd = V.inUpdraft && fever === false;
    const glowCol = fever ? '#ff8a3d' : upd ? C.updraftHi : C.glow;
    const ga = (upd ? 0.55 + 0.25 * (0.5 + 0.5 * Math.sin(V.wt * TAU / 0.4)) : 0.55) * (1 - cool);
    if (ga > 0.01)
    {
        const gr = g.createRadialGradient(px, py, r * 0.5, px, py, glowR);
        gr.addColorStop(0, rgba(glowCol, ga));
        gr.addColorStop(1, rgba(glowCol, 0));
        g.fillStyle = gr;
        g.beginPath();
        g.arc(px, py, glowR, 0, TAU);
        g.fill();
    }

    // 몸
    let bodyCol = fever ? '#fff1c2' : mix(C.body, '#9ee9ff', st.press);
    if (cool > 0) bodyCol = mix(C.body, C.cold, cool);
    g.save();
    g.translate(px, py);
    let sx = 1;
    let sy = 1;
    let rot = st.normalAng;
    if (game.grounded === false && cool === 0)
    {
        // 속도 방향(화면) 늘임 — 누르는 동안은 '누르면' 점의 화면 경사 쪽으로 기운다 (R4, 150ms / 200ms)
        const va = Math.atan2(-game.vy * V.yE, game.vx);
        const w = ease.outQuad(st.tiltW);
        rot = va + (st.tiltAng - va) * w;
        sx *= 1.12;
        sy *= 0.9;
    }
    sx *= 1 + 0.18 * st.press;
    sy *= 1 - 0.18 * st.press;
    sx *= st.popX;
    sy *= st.popY;
    g.rotate(rot);
    g.scale(sx, sy);
    g.fillStyle = bodyCol;
    g.strokeStyle = C.ink;
    g.lineWidth = V.inkW;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.stroke();
    g.restore();
    // 그림자 초승달(왼쪽 아래) · 하이라이트(오른쪽 위) — 빛 방향은 화면 기준
    g.save();
    g.translate(px, py);
    g.scale(sx > sy ? 1 + (sx - 1) * 0.5 : 1, sy < 1 ? 1 - (1 - sy) * 0.5 : 1);
    g.fillStyle = rgba(C.ink, 0.25);
    g.beginPath();
    g.arc(0, 0, r * 0.86, Math.PI * 0.55, Math.PI * 1.15);
    g.arc(r * 0.18, -r * 0.18, r * 0.86, Math.PI * 1.1, Math.PI * 0.6, true);
    g.closePath();
    g.fill();
    g.fillStyle = `rgba(255,255,255,${0.9 * (1 - cool * 0.6)})`;
    g.beginPath();
    g.arc(r * 0.35, -r * 0.35, r * 0.35, 0, TAU);
    g.fill();
    g.restore();
}

// 화면 위에 덮는 것 — 번쩍임 · 불씨 테두리 · 해 경고 가장자리
export function drawOverlay(g, V)
{
    const { W, H } = V;
    if (V.flash > 0)
    {
        const f = V.flash;
        // 0.26 → 0 : 처음 80ms 는 꽉, 뒤 180ms 페이드
        const a = f > 0.18 ? 0.3 : 0.3 * (f / 0.18);
        g.fillStyle = `rgba(255,255,255,${a})`;
        g.fillRect(0, 0, W, H);
    }
    if (V.feverA > 0)
    {
        const bw = V.portrait ? 12 : 16;
        const pulse = 0.875 + 0.125 * Math.sin(V.t * TAU / 0.4);
        edge(g, W, H, bw * 2, C.fire2, 0.55 * V.feverA * pulse);
    }
    if (V.warnA > 0)
    {
        edge(g, W, H, 28, '#0b0820', 0.45 * V.warnA);
    }
}

function edge(g, W, H, bw, col, a)
{
    const sides = [
        [0, 0, 0, bw, 0, 0, W, bw],
        [0, H, 0, H - bw, 0, H - bw, W, bw],
        [0, 0, bw, 0, 0, 0, bw, H],
        [W, 0, W - bw, 0, W - bw, 0, bw, H],
    ];
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of sides)
    {
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, rgba(col, a));
        gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr;
        g.fillRect(rx, ry, rw, rh);
    }
}

