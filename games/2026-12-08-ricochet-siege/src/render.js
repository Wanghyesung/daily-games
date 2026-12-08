// 기능 : 캔버스 그리기 — 배치(layout) · 마당 · 돌 · 구슬 · 거인 · HUD · 레벨업 · 시작 · 멈춤 · 끝 화면 · 효과. 모양 · 색은 team/style.md
import { cardText, BALL_NAME, overText } from './text.js';

export const COL = {
    night: '#141B2D', fog: '#2B3A55', light: '#F4E9C8', danger: '#FF5A5A', gold: '#F2B63C', text: '#F7F4EC',
    ink: '#0B0F1A', wall: '#3A3F4F', wallHi: '#55607A', mid: '#1C2740', mist: '#8FA6B8',
};
export const BALL_COL = {
    stone: ['#F4E9C8', '#FFFFFF'], ember: ['#FF8A3D', '#FFE08A'], frost: ['#6EC8FF', '#E6F7FF'], spark: ['#B48CFF', '#FFFFFF'],
    thorn: ['#7EDB8A', '#1F4A2A'], iron: ['#8C96A8', '#3A4152'], steam: ['#FF8A3D', '#F7F4EC'], lance: ['#B48CFF', '#7EDB8A'], meteor: ['#8C96A8', '#FFE08A'],
    pillar: ['#6EC8FF', '#E6F7FF'],
};
const BRICK_COL = {
    plain: ['#3E5446', '#5E7A5A', '#7FA06F'], armored: ['#4A4F5C', '#6A7080', '#A9B1C2'], splitter: ['#5B4636', '#7A6048', '#E0B98A'],
    slider: ['#2F5560', '#467683', '#9FE3F0'], shielded: ['#44405E', '#5E5A80', '#C9D3E6'], gold: ['#F2B63C', '#FFD97A', '#FFF3C4'],
    keystone: ['#5E3340', '#7E4A58', '#FFD6B0'],
};
const FONT = '-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Segoe UI", Roboto, sans-serif';
const font = (px, w = 800) => `${w} ${px}px ${FONT}`;

// ── 배치 ─────────────────────────────────────────
export function makeLayout(D, W, H)
{
    const top = 84;
    const bottom = Math.min(100, Math.max(80, H * 0.12));
    const cw = Math.min(W, 480);           // HUD · 카드 기둥 너비
    const cx = (W - cw) / 2;
    const availH = H - top - bottom;
    const s = Math.min(W / D.fieldW, availH / D.fieldH);
    const fw = D.fieldW * s;
    const ox = (W - fw) / 2;
    const oy = top + (availH - D.fieldH * s);     // 마당 아래를 아래 띠에 붙이고 남는 위는 안개
    // T-37: 카드 아래끝은 경험치 막대(아래 띠 윗변 + 6) 위 — 아래 띠 윗변 − 4 에서 끝낸다.
    // 덮는 높이는 R21 그대로 화면 높이 × cardAreaRatio, 넘치는 만큼 위로 올리되 제목이 HUD 2줄 밑에 오게 top + 50 에서 멈춘다.
    const cardEnd = H - bottom - 4;
    const cardTop = Math.max(top + 50, Math.min(H * (196 / 844), cardEnd - H * D.cardAreaRatio));
    const cardArea = cardEnd - cardTop;
    const ch = (cardArea - 24) / 3;
    const cards = [0, 1, 2].map((i) => ({ x: cx + 16, y: cardTop + i * (ch + 12), w: cw - 32, h: ch }));
    const btnMute = { x: cx + cw - 100 + 22, y: 30, r: 22 };
    const btnPause = { x: cx + cw - 52 + 22, y: 30, r: 22 };
    const again = { x: W / 2 - Math.min(150, cw / 2 - 20), y: H - bottom - 24 - 64 + bottom * 0.4, w: Math.min(300, cw - 40), h: 64 };
    again.y = Math.min(H * (680 / 844) - 32, H - 90);
    const btnMuteBig = { x: W / 2, y: H * 0.42 + 110, r: 28 };
    return { W, H, top, bottom, cw, cx, s, ox, oy, fw, cards, btnMute, btnPause, btnMuteBig, again };
}

export function toField(L, x, y)
{
    return { x: (x - L.ox) / L.s, y: (y - L.oy) / L.s };
}

// ── 기본 도형 ────────────────────────────────────
function rr(ctx, x, y, w, h, r)
{
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
}

function outlinedText(ctx, str, x, y, px, fill, stroke = COL.ink, lw = 3, weight = 800)
{
    ctx.font = font(px, weight);
    ctx.lineJoin = 'round';
    if (lw > 0)
    {
        ctx.lineWidth = lw;
        ctx.strokeStyle = stroke;
        ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(str, x, y);
}

const shortNum = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

export function drawBall(ctx, kind, x, y, r, t = 0, angle = 0)
{
    const [body, inner] = BALL_COL[kind] ?? BALL_COL.stone;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = Math.max(1, r * 0.2);
    ctx.strokeStyle = COL.ink;
    switch (kind)
    {
    case 'thorn':
        ctx.rotate(t * Math.PI * 2);
        ctx.beginPath();
        for (let i = 0; i < 4; ++i)
        {
            const a = (i * Math.PI) / 2;
            ctx.moveTo(Math.cos(a - 0.45) * r * 0.85, Math.sin(a - 0.45) * r * 0.85);
            ctx.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45);
            ctx.lineTo(Math.cos(a + 0.45) * r * 0.85, Math.sin(a + 0.45) * r * 0.85);
        }
        ctx.fillStyle = body; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fillStyle = inner; ctx.fill();
        break;
    case 'iron':
        ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2); ctx.strokeStyle = inner; ctx.lineWidth = Math.max(1, r * 0.25); ctx.stroke();
        break;
    case 'steam':
    {
        const R = r * 1.35;
        ctx.beginPath(); ctx.arc(0, 0, R * 1.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(230,247,255,0.18)'; ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, R, Math.PI / 2, Math.PI * 1.5); ctx.fillStyle = '#FF8A3D'; ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); ctx.fillStyle = '#6EC8FF'; ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 3; ++i)
        {
            const a = t * Math.PI * 3 + (i * Math.PI * 2) / 3;
            ctx.beginPath(); ctx.arc(Math.cos(a) * R * 1.3, Math.sin(a) * R * 1.3, r * 0.35, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(247,244,236,0.8)'; ctx.fill();
        }
        break;
    }
    case 'lance':
    {
        ctx.rotate(angle);
        const R = r * 1.35;
        ctx.beginPath(); ctx.moveTo(R * 1.5, 0); ctx.lineTo(0, R * 0.6); ctx.lineTo(-R * 1.5, 0); ctx.lineTo(0, -R * 0.6); ctx.closePath();
        ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = inner; ctx.lineWidth = Math.max(1, r * 0.3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-R * 0.8, 0); ctx.lineTo(-R * 0.3, -R * 0.25); ctx.lineTo(R * 0.2, R * 0.25); ctx.lineTo(R * 0.8, 0);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1, r * 0.18); ctx.stroke();
        break;
    }
    case 'meteor':
    {
        const R = r * 1.5;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
        g.addColorStop(0, '#FF8A3D'); g.addColorStop(1, '#8C96A8');
        ctx.beginPath();
        for (let i = 0; i < 8; ++i)
        {
            const a = (i * Math.PI) / 4 + Math.PI / 8;
            ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
        }
        ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#3A4152';
        for (const [px, py] of [[-0.3, -0.2], [0.3, 0.1], [-0.05, 0.35]])
        {
            ctx.beginPath(); ctx.arc(px * R, py * R, r * 0.18, 0, Math.PI * 2); ctx.fill();
        }
        break;
    }
    case 'pillar':
    {
        // style.md v3 ② 세로 캡슐(1.6r × 2.8r), 늘 세로, 파랑 → 회색 + 가로 띠 3줄 + 맨 위 작은 별
        const R = r * 1.35;
        const w = 1.6 * R;
        const h = 2.8 * R;
        ctx.beginPath(); ctx.arc(0, 0, 1.6 * R, 0, Math.PI * 2); ctx.fillStyle = 'rgba(110,200,255,0.3)'; ctx.fill();
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        g.addColorStop(0, '#6EC8FF'); g.addColorStop(1, '#8C96A8');
        rr(ctx, -w / 2, -h / 2, w, h, w / 2); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.2); ctx.stroke();
        ctx.strokeStyle = '#E6F7FF'; ctx.lineWidth = Math.max(0.8, r * 0.2);
        for (let i = 1; i <= 3; ++i)
        {
            const yy = -h / 2 + (h * i) / 4;
            ctx.beginPath(); ctx.moveTo(-w * 0.35, yy); ctx.lineTo(w * 0.35, yy); ctx.stroke();
        }
        ctx.lineWidth = Math.max(0.6, r * 0.12);
        for (let i = 0; i < 3; ++i)
        {
            const a = (i * Math.PI) / 3;
            const sy = -h / 2 + h / 8;
            ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.3, sy + Math.sin(a) * r * 0.3); ctx.lineTo(-Math.cos(a) * r * 0.3, sy - Math.sin(a) * r * 0.3); ctx.stroke();
        }
        break;
    }
    default:
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill(); ctx.stroke();
        if (kind === 'stone')
        {
            ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.35, 0, Math.PI * 2); ctx.fillStyle = inner; ctx.fill();
        }
        else if (kind === 'ember')
        {
            ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.45); ctx.lineTo(0, -r * 0.65); ctx.lineTo(r * 0.45, r * 0.45); ctx.closePath(); ctx.fillStyle = inner; ctx.fill();
        }
        else if (kind === 'frost')
        {
            ctx.strokeStyle = inner; ctx.lineWidth = Math.max(1, r * 0.2);
            for (let i = 0; i < 3; ++i)
            {
                const a = (i * Math.PI) / 3;
                ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75); ctx.lineTo(-Math.cos(a) * r * 0.75, -Math.sin(a) * r * 0.75); ctx.stroke();
            }
        }
        else if (kind === 'spark')
        {
            ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.7); ctx.lineTo(r * 0.25, -r * 0.1); ctx.lineTo(-r * 0.25, r * 0.1); ctx.lineTo(r * 0.2, r * 0.7);
            ctx.strokeStyle = inner; ctx.lineWidth = Math.max(1, r * 0.25); ctx.stroke();
        }
        break;
    }
    ctx.restore();
}

function drawEmblem(ctx, x, y, full, alpha = 1)
{
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + 16, y); ctx.lineTo(x + 16, y + 10); ctx.lineTo(x + 8, y + 18); ctx.lineTo(x, y + 10); ctx.closePath();
    if (full) { ctx.fillStyle = COL.danger; ctx.fill(); ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.stroke(); }
    else { ctx.strokeStyle = COL.wallHi; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
}

// ── 배경 · 마당 ──────────────────────────────────
function drawBackground(ctx, L, D, time, fogMul)
{
    const g = ctx.createLinearGradient(0, 0, 0, L.H);
    g.addColorStop(0, COL.fog); g.addColorStop(0.45, COL.mid); g.addColorStop(1, COL.night);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, L.W, L.H);
    // 안개 덩어리
    for (let i = 0; i < 4; ++i)
    {
        const yy = ((time * 6 + i * 90) % (L.H * 0.4 + 60)) - 30;
        const xx = L.W / 2 + Math.sin((time / 9) * Math.PI * 2 + i * 1.7) * 12 + (i - 1.5) * L.fw * 0.18;
        ctx.save();
        ctx.globalAlpha = Math.min(0.3, (0.06 + i * 0.012) * fogMul);
        ctx.fillStyle = COL.mist;
        ctx.beginPath();
        ctx.ellipse(xx, yy, L.fw * (0.3 + i * 0.04), L.fw * 0.04, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function drawCastle(ctx, D, L, time, pulse, view = null)
{
    // 성벽: 경계선 아래 ~ 마당 끝 (논리 좌표)
    const C = D.fieldW / D.cols;
    const y0 = D.lineY;
    ctx.fillStyle = COL.wall;
    ctx.fillRect(-L.ox / L.s, y0, (L.W) / L.s, D.fieldH - y0 + 4);
    ctx.strokeStyle = COL.wallHi;
    ctx.lineWidth = 1 / L.s;
    const bh = C * 0.5;
    let row = 0;
    const xl = -Math.ceil(L.ox / L.s / C) * C;   // 넓은 화면에서는 성벽이 양옆으로 이어진다
    const xr = (L.W - L.ox) / L.s;
    for (let y = y0 + 8; y < D.fieldH; y += bh, ++row)
    {
        ctx.beginPath(); ctx.moveTo(xl, y); ctx.lineTo(xr, y); ctx.stroke();
        for (let x = xl + (row % 2) * C * 0.5; x < xr; x += C)
        {
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Math.min(D.fieldH, y + bh)); ctx.stroke();
        }
    }
    // v4 ① 충격파: 성벽 줄눈 빛 (물결 색 알파 0.6 → 0, 300ms)
    const sk = view?.shock ?? null;
    if (sk !== null)
    {
        ctx.save();
        ctx.globalAlpha = 0.6 * Math.max(0, 1 - sk.t / 0.3);
        ctx.strokeStyle = sk.color;
        row = 0;
        ctx.beginPath();
        for (let y = y0 + 8; y < D.fieldH; y += bh, ++row)
        {
            ctx.moveTo(xl, y); ctx.lineTo(xr, y);
            for (let x = xl + (row % 2) * C * 0.5; x < xr; x += C) { ctx.moveTo(x, y); ctx.lineTo(x, Math.min(D.fieldH, y + bh)); }
        }
        ctx.stroke();
        ctx.restore();
    }
    // 톱니벽
    ctx.fillStyle = COL.wall;
    for (let x = xl + C * 0.2; x < xr; x += C)
    {
        ctx.fillRect(x, y0 + 2, C * 0.6, 6);
    }
    // 위험 띠 (R17) — v4 ② 경고 중에는 심장 맥박 두 번(900ms), 끝나면 200ms 에 보통 띠로
    const w = view?.warn ?? null;
    const wa = w === null ? 0 : w.a;
    const bandA = 0.10 + (heartbeat(w === null ? 0 : w.t) - 0.10) * wa;
    ctx.fillStyle = `rgba(255,90,90,${bandA.toFixed(3)})`;
    ctx.fillRect(0, D.lineY - D.dangerZone, D.fieldW, D.dangerZone);
    if (sk !== null && sk.t < 0.2)
    {
        // 띠 비움 빛 (알파 0.28 → 0, 200ms Quad.In)
        const q = sk.t / 0.2;
        ctx.save(); ctx.globalAlpha = 0.28 * (1 - q * q); ctx.fillStyle = sk.color;
        ctx.fillRect(0, D.lineY - D.dangerZone, D.fieldW, D.dangerZone); ctx.restore();
    }
    ctx.save();
    if (wa > 0)
    {
        ctx.strokeStyle = `rgba(255,90,90,${(0.4 + 0.4 * wa).toFixed(3)})`;
        ctx.lineWidth = 1 + wa;
    }
    else
    {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(255,90,90,0.4)';
        ctx.lineWidth = 1;
    }
    ctx.beginPath(); ctx.moveTo(0, D.lineY - D.dangerZone); ctx.lineTo(D.fieldW, D.lineY - D.dangerZone); ctx.stroke();
    ctx.restore();
    // 경계선 + 톱니
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.strokeStyle = COL.danger;
    ctx.fillStyle = COL.danger;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, D.lineY); ctx.lineTo(D.fieldW, D.lineY); ctx.stroke();
    for (let x = 6; x < D.fieldW; x += 24)
    {
        ctx.beginPath(); ctx.moveTo(x, D.lineY); ctx.lineTo(x + 4, D.lineY - 5); ctx.lineTo(x + 8, D.lineY); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (sk !== null && sk.t < 0.08)
    {
        // 충격파: 경계선 80ms 5px 흰 겹침
        ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, D.lineY); ctx.lineTo(D.fieldW, D.lineY); ctx.stroke(); ctx.restore();
    }
    // 좌우 벽 선
    ctx.strokeStyle = 'rgba(85,96,122,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(1.5, 0); ctx.lineTo(1.5, D.lineY); ctx.moveTo(D.fieldW - 1.5, 0); ctx.lineTo(D.fieldW - 1.5, D.lineY); ctx.stroke();
}

// v4 ② 심장 맥박 두 번: 900ms 한 주기 (알파)
function heartbeat(t)
{
    const ms = ((t % 0.9) + 0.9) % 0.9 * 1000;
    const lerp = (a, b, q) => a + (b - a) * Math.max(0, Math.min(1, q));
    if (ms < 100) return lerp(0.10, 0.34, ms / 100);
    if (ms < 250) return lerp(0.34, 0.16, (ms - 100) / 150);
    if (ms < 350) return lerp(0.16, 0.26, (ms - 250) / 100);
    if (ms < 550) return lerp(0.26, 0.14, (ms - 350) / 200);
    return lerp(0.14, 0.10, (ms - 550) / 350);
}

const backOut = (q) => 1 + 2.70158 * Math.pow(q - 1, 3) + 1.70158 * Math.pow(q - 1, 2);

// v4 ① 충격파 물결: (W/2, lineY) 위쪽 반타원 고리 2개, 300ms Quad.Out, 경계선 아래는 그리지 않는다
function drawShockWave(ctx, D, sk)
{
    if (sk === null) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(-50, -1000, D.fieldW + 100, D.lineY + 1000); ctx.clip();
    const ring = (t, dur, lw, a0) =>
    {
        if (t < 0 || t > dur) return;
        const q = t / dur;
        const e = 1 - (1 - q) * (1 - q);
        const rx = Math.max(0.1, D.fieldW * 0.6 * e);
        const ry = Math.max(0.1, (D.dangerZone + D.shockPush) * e);
        ctx.globalAlpha = a0 * (1 - q);
        ctx.strokeStyle = sk.color; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.ellipse(D.fieldW / 2, D.lineY, rx, ry, 0, Math.PI, Math.PI * 2); ctx.stroke();
    };
    ring(sk.t, 0.3, 4, 0.85);
    ring(sk.t - 0.08, 0.22, 2, 0.6);
    ctx.restore();
}

// v4 ③ 새 돌 고리: 알림이 화면에 떠 있는 동안 그 돌에 (마당 좌표)
function drawTraitRing(ctx, D, ens, a, time)
{
    if (a === null || a === undefined || a.kind !== 'trait' || a.ringId === undefined || a.cut !== undefined || a.t < 0) return;
    const e = ens.find((x) => x.id === a.ringId);
    if (e === undefined) return;
    const gap = D.brickGap;
    let w = e.w - gap;
    let h = e.h - gap;
    let x = e.x + gap / 2;
    let y = e.y + gap / 2;
    if (e.small) { x += w * 0.1; y += h * 0.1; w *= 0.8; h *= 0.8; }
    const out = e.trait === 'gold' ? 5 : e.danger ? 5 : 4;
    const fadeOut = Math.max(0, Math.min(1, 1 - (a.t - (ALERT_IN + (a.hold ?? ALERT_HOLD))) / ALERT_OUT));
    let sc;
    let al;
    if (a.t < 0.22)
    {
        const q = a.t / 0.22;
        const e2 = 1 - (1 - q) * (1 - q);
        sc = 1.6 - 0.6 * e2; al = e2;
    }
    else
    {
        const ph = 0.5 - 0.5 * Math.cos(((a.t - 0.22) / 0.7) * Math.PI);
        sc = 1 + 0.08 * ph; al = 1 - 0.45 * ph;
    }
    al *= fadeOut;
    if (al <= 0) return;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rw = w + out * 2;
    const rh = h + out * 2;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(sc, sc);
    ctx.globalAlpha = al;
    ctx.strokeStyle = '#9FE3F0'; ctx.lineWidth = 2;
    rr(ctx, -rw / 2, -rh / 2, rw, rh, h * 0.18 + 4); ctx.stroke();
    // 네 모서리 바깥 꺾쇠 (L자, 각 변 6px)
    const bx = rw / 2 + 3;
    const by = rh / 2 + 3;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    {
        ctx.moveTo(sx * bx, sy * by + -sy * 6); ctx.lineTo(sx * bx, sy * by); ctx.lineTo(sx * bx + -sx * 6, sy * by);
    }
    ctx.stroke();
    ctx.restore();
}

// v4 ② 돌 수 배지: 경계선에 걸쳐 왼쪽 끝 (화면 좌표). 오른쪽 끝 x 를 돌려준다(마당 좌표, 없으면 -1)
function drawDangerBadge(ctx, D, L, view)
{
    const w = view.warn;
    if (w === undefined || w.a <= 0 || w.count <= 0) return -1;
    const s = 1; // 글자 · 판 크기는 화면 px 그대로
    const x0 = L.ox + 12 * s;
    const cy = L.oy + D.lineY * L.s;
    const str = String(w.count);
    ctx.font = font(15);
    const tw = ctx.measureText(str).width;
    const bw = 8 + 12 + 4 + tw + 8;
    const bh = 22;
    let sc = 1;
    if (w.on && w.shown < 0.15) sc = 0.7 + 0.3 * backOut(w.shown / 0.15);
    if (w.bump < 1) sc *= 1 + 0.15 * Math.sin(w.bump * Math.PI);
    const al = w.on ? 1 : (w.a * w.a);
    ctx.save();
    ctx.globalAlpha = al;
    ctx.translate(x0, cy);
    ctx.scale(sc, sc);
    rr(ctx, 0, -bh / 2, bw, bh, 11); ctx.fillStyle = COL.danger; ctx.fill();
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.stroke();
    rr(ctx, 8, -4.5, 12, 9, 2); ctx.fillStyle = COL.night; ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.night; ctx.fillText(str, 24, 1);
    ctx.restore();
    return (x0 + bw - L.ox) / L.s;
}

function drawLauncher(ctx, D, st, view)
{
    const x = D.fieldW / 2;
    const y = D.launcherY;
    const R = D.fieldW * 0.07;
    const a = (st.aimAngle * Math.PI) / 180;
    // 빛 무리
    const glowR = R * (st.down ? 1.2 : 1);
    const g = ctx.createRadialGradient(x, y, 0, x, y, glowR);
    g.addColorStop(0, 'rgba(244,233,200,0.18)'); g.addColorStop(1, 'rgba(244,233,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, glowR, 0, Math.PI * 2); ctx.fill();
    // 팔
    const pull = st.down ? -4 : view.kick * 6;
    const len = D.fieldW * 0.09;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-a);
    rr(ctx, pull, -D.fieldW * 0.011, len, D.fieldW * 0.022, D.fieldW * 0.011);
    ctx.fillStyle = COL.light; ctx.fill();
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    // 반원 받침
    ctx.beginPath(); ctx.arc(x, y + 8, R, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = COL.wall; ctx.fill(); ctx.strokeStyle = COL.wallHi; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, D.fieldW * 0.035 * 0.7, 0, Math.PI * 2); ctx.fillStyle = COL.light; ctx.fill();
    // 준비된 구슬 수
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.save();
    ctx.globalAlpha = st.ready === 0 ? 0.4 : 1;
    outlinedText(ctx, String(st.ready), x + R + 12, y - 2, 18, COL.text);
    ctx.restore();
}

// 반직선 (x, y) + t(dx, dy) 이 반지름 r 구슬로 사각 e 에 처음 닿는 t 와 축. 사각을 r 만큼 넓혀 판정한다
function rayRect(x, y, dx, dy, e, r)
{
    const x0 = e.x - r;
    const x1 = e.x + e.w + r;
    const y0 = e.y - r;
    const y1 = e.y + e.h + r;
    let tmin = -Infinity;
    let tmax = Infinity;
    let axis = 'x';
    if (Math.abs(dx) < 1e-9) { if (x < x0 || x > x1) return null; }
    else
    {
        const a = (x0 - x) / dx;
        const b = (x1 - x) / dx;
        const lo = Math.min(a, b);
        if (lo > tmin) { tmin = lo; axis = 'x'; }
        tmax = Math.min(tmax, Math.max(a, b));
    }
    if (Math.abs(dy) < 1e-9) { if (y < y0 || y > y1) return null; }
    else
    {
        const a = (y0 - y) / dy;
        const b = (y1 - y) / dy;
        const lo = Math.min(a, b);
        if (lo > tmin) { tmin = lo; axis = 'y'; }
        tmax = Math.min(tmax, Math.max(a, b));
    }
    if (tmax < tmin || tmax < 0 || tmin < 0.5) return null;
    return { t: tmin, axis };
}

// 한 구간: 벽 또는 첫 돌까지
function castSeg(D, x, y, dx, dy, obstacles)
{
    const r = D.ballRadius;
    const tx = dx > 1e-9 ? (D.fieldW - r - x) / dx : dx < -1e-9 ? (r - x) / dx : Infinity;
    const ty = dy < -1e-9 ? (r - y) / dy : Infinity;
    let best = { t: Math.min(tx, ty), wall: true, axis: tx < ty ? 'x' : 'y' };
    for (const e of obstacles)
    {
        const h = rayRect(x, y, dx, dy, e, r);
        if (h !== null && h.t < best.t) best = { t: h.t, wall: false, axis: h.axis };
    }
    return best;
}

// T-08 조준 점선: 첫 돌(또는 첫 벽)에서 멈추고 맞음 표시, 그다음 첫 튕김을 짧게 보인다
function drawAim(ctx, D, st, time, obstacles = [])
{
    const a = (st.aimAngle * Math.PI) / 180;
    let x = D.fieldW / 2;
    let y = D.launcherY;
    let dx = Math.cos(a);
    let dy = -Math.sin(a);
    const off = (time * 30) % 12;
    const dots = (x0, y0, ddx, ddy, from, to, alpha) =>
    {
        ctx.fillStyle = `rgba(244,233,200,${alpha})`;
        for (let d = from; d < to; d += 12)
        {
            ctx.beginPath(); ctx.arc(x0 + ddx * d, y0 + ddy * d, 2.5, 0, Math.PI * 2); ctx.fill();
        }
    };
    const marker = (hx, hy) =>
    {
        // 맞음 표시: 빈 고리 + 가운데 점 (구슬 크기)
        ctx.beginPath(); ctx.arc(hx, hy, D.ballRadius + 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(244,233,200,0.95)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(hx, hy, 2, 0, Math.PI * 2); ctx.fillStyle = '#F4E9C8'; ctx.fill();
    };
    const s1 = castSeg(D, x, y, dx, dy, obstacles);
    dots(x, y, dx, dy, off + 14, s1.t, 0.8);
    x += dx * s1.t; y += dy * s1.t;
    if (s1.wall === false) marker(x, y);
    if (s1.axis === 'x') dx = -dx; else dy = -dy;
    // 튕긴 뒤 짧게 (40px), 그 사이 돌에 닿으면 거기서 멈춤
    const s2 = castSeg(D, x, y, dx, dy, obstacles);
    const len = Math.min(40, s2.t);
    dots(x, y, dx, dy, 12 - off, len, 0.35);
    if (s1.wall === true && s2.wall === false && s2.t <= 40) marker(x + dx * s2.t, y + dy * s2.t);
}

// fl: 흰 덮개 알파 0~1 (구슬 직접 맞힘만, main 이 120ms 규칙으로 정한다) · frostAge: 얼음 걸린 뒤 초
function drawBrick(ctx, D, e, time, fl = 0, frostAge = 1)
{
    const [body, band, mark] = BRICK_COL[e.trait] ?? BRICK_COL.plain;
    const gap = D.brickGap;
    let w = e.w - gap;
    let h = e.h - gap;
    let x = e.x + gap / 2;
    let y = e.y + gap / 2;
    if (e.small) { x += w * 0.1; y += h * 0.1; w *= 0.8; h *= 0.8; }
    if (fl > 0.5) x += (e.id % 2 === 0 ? 2 : -2);
    if (e.trait === 'gold' && e.age > D.goldEscapeTime - 2) y += Math.sin(time * 40) * 1.5;
    const rad = h * 0.18;
    // 그림자
    ctx.fillStyle = 'rgba(11,15,26,0.35)';
    rr(ctx, x, y - 3, w, h, rad); ctx.fill();
    // 몸통
    rr(ctx, x, y, w, h, rad);
    ctx.fillStyle = body; ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = band;
    ctx.fillRect(x, y + h * 0.84, w, h * 0.16);
    ctx.restore();
    // 성질 표시 (R33)
    ctx.lineWidth = 2;
    switch (e.trait)
    {
    case 'plain':
        ctx.fillStyle = mark;
        for (const [px, py, pr] of [[0.15, 0.22, 2.5], [0.25, 0.16, 2], [0.84, 0.7, 2.5]])
        {
            ctx.beginPath(); ctx.arc(x + w * px, y + h * py, pr, 0, Math.PI * 2); ctx.fill();
        }
        break;
    case 'armored':
        rr(ctx, x + 3.5, y + 3.5, w - 7, h - 7, rad * 0.7); ctx.strokeStyle = mark; ctx.stroke();
        ctx.fillStyle = mark;
        for (const [px, py] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]])
        {
            ctx.beginPath(); ctx.arc(px, py, 1.5, 0, Math.PI * 2); ctx.fill();
        }
        break;
    case 'splitter':
        ctx.strokeStyle = mark;
        ctx.beginPath(); ctx.moveTo(x + w * 0.55, y + 2); ctx.lineTo(x + w * 0.42, y + h * 0.35); ctx.lineTo(x + w * 0.6, y + h * 0.6); ctx.lineTo(x + w * 0.45, y + h - 2);
        ctx.moveTo(x + w * 0.6, y + h * 0.6); ctx.lineTo(x + w * 0.75, y + h * 0.7); ctx.stroke();
        break;
    case 'slider':
        ctx.fillStyle = mark;
        for (const side of [-1, 1])
        {
            ctx.save();
            ctx.globalAlpha = e.dir === side ? 1 : 0.4;
            const bx = side < 0 ? x - 1 : x + w + 1;
            ctx.beginPath(); ctx.moveTo(bx, y + h * 0.3); ctx.lineTo(bx + side * 5, y + h * 0.5); ctx.lineTo(bx, y + h * 0.7); ctx.closePath(); ctx.fill();
            ctx.restore();
        }
        break;
    case 'shielded':
    {
        const bh = h * 0.22;
        ctx.beginPath(); ctx.roundRect(x, y + h - bh, w, bh, [0, 0, rad, rad]); ctx.fillStyle = mark; ctx.fill();
        ctx.strokeStyle = body;
        for (let i = 1; i <= 3; ++i)
        {
            ctx.beginPath(); ctx.moveTo(x + (w * i) / 4, y + h - bh + 2); ctx.lineTo(x + (w * i) / 4, y + h - 2); ctx.stroke();
        }
        break;
    }
    case 'gold':
    {
        rr(ctx, x - 2, y - 2, w + 4, h + 4, rad + 2); ctx.strokeStyle = mark; ctx.stroke();
        // 테 위를 도는 짧은 빛 조각 (1200ms 한 바퀴)
        const a = (time / 1.2) * Math.PI * 2;
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2); ctx.scale(1, h / w);
        ctx.beginPath(); ctx.arc(0, 0, w / 2 + 1, a, a + Math.PI / 6);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
        break;
    }
    case 'keystone':
    {
        // style.md v3 ① 좌우로 뻗은 빛줄(아랫변 위 20%, 양옆 6px 더, 끝 마름모) + 윗변 쐐기. 빛줄만 맥박
        const ly = y + h * 0.8 - h * 0.16 * 0.5;
        const pul = 0.8 + 0.2 * Math.sin((time * Math.PI * 2) / 1.0);
        ctx.save();
        ctx.globalAlpha = pul;
        ctx.strokeStyle = mark; ctx.fillStyle = mark; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 6, ly); ctx.lineTo(x + w + 6, ly); ctx.stroke();
        for (const ex of [x - 6, x + w + 6])
        {
            ctx.beginPath(); ctx.moveTo(ex - 2.5, ly); ctx.lineTo(ex, ly - 2.5); ctx.lineTo(ex + 2.5, ly); ctx.lineTo(ex, ly + 2.5); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        const C = D.fieldW / D.cols;
        const tw = C * 0.22;
        const bw = C * 0.12;
        const wh = h * 0.18;
        ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = mark;
        ctx.beginPath(); ctx.moveTo(x + w / 2 - tw / 2, y + 1.5); ctx.lineTo(x + w / 2 + tw / 2, y + 1.5); ctx.lineTo(x + w / 2 + bw / 2, y + 1.5 + wh); ctx.lineTo(x + w / 2 - bw / 2, y + 1.5 + wh); ctx.closePath(); ctx.fill();
        ctx.restore();
        break;
    }
    default:
        break;
    }
    // 외곽선 / 위험 띠 깜빡
    rr(ctx, x, y, w, h, rad);
    const dangerOn = e.danger && Math.floor(time * 4) % 2 === 0;
    if (dangerOn) { ctx.strokeStyle = COL.danger; ctx.lineWidth = 3; }
    else { ctx.strokeStyle = COL.ink; ctx.lineWidth = 2; }
    ctx.stroke();
    // 흰 덮개: 구슬 직접 맞힘만, 알파 0.45 (style.md v2) — 0 이면 그리지 않는다
    if (fl > 0)
    {
        ctx.save(); ctx.globalAlpha = Math.min(1, fl) * 0.45; ctx.fillStyle = '#FFFFFF'; rr(ctx, x, y, w, h, rad); ctx.fill(); ctx.restore();
    }
    // 상태 효과 — 몸통 색 · 성질 표시는 덮지 않는다 (테 · 모서리 · 표식만)
    const C = D.fieldW / D.cols;
    if (e.burn)
    {
        // 윗변 안쪽 2px 선
        ctx.save();
        ctx.beginPath(); ctx.moveTo(x + rad, y + 2); ctx.lineTo(x + w - rad, y + 2);
        ctx.strokeStyle = 'rgba(255,138,61,0.7)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
        for (let i = 0; i < 3; ++i)
        {
            const fx = x + w * (0.2 + i * 0.3);
            const fh = 4 + 4 * Math.abs(Math.sin(time * 15 + i * 2));
            ctx.beginPath(); ctx.moveTo(fx - 3, y); ctx.lineTo(fx, y - fh); ctx.lineTo(fx + 3, y); ctx.closePath();
            ctx.fillStyle = i % 2 === 0 ? '#FF8A3D' : '#FFE08A'; ctx.fill();
        }
    }
    if (e.frost)
    {
        // 서리 모서리 (왼쪽 위 삼각, C×0.28 × 높이×0.45)
        const cw = C * 0.28;
        const chh = h * 0.45;
        ctx.save();
        rr(ctx, x, y, w, h, rad); ctx.clip();
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + cw, y); ctx.lineTo(x, y + chh); ctx.closePath();
        ctx.fillStyle = 'rgba(230,247,255,0.35)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + cw * 0.25, y + 2); ctx.lineTo(x + 2, y + chh * 0.3);
        ctx.moveTo(x + cw * 0.6, y + 2); ctx.lineTo(x + 2, y + chh * 0.65); ctx.stroke();
        ctx.restore();
        // 바깥 테 2px (위험 띠 빨강 테가 켜졌으면 그 안쪽), 걸리는 순간 1.3→1배
        const grow = frostAge < 0.15 ? 1 + 0.3 * (1 - frostAge / 0.15) : 1;
        const pad = (dangerOn ? -2 : 2) * grow;
        const outer = e.trait === 'gold' ? -1 : pad;
        rr(ctx, x - outer, y - outer, w + outer * 2, h + outer * 2, rad + outer); ctx.strokeStyle = '#6EC8FF'; ctx.lineWidth = 2; ctx.stroke();
    }
    // 오른쪽 위 표식 (불이 바깥쪽, 얼음이 그 왼쪽)
    let mx = x + w - 3;
    const my = y + 3;
    const badge = (ring, draw) =>
    {
        ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fillStyle = COL.night; ctx.fill();
        ctx.strokeStyle = ring; ctx.lineWidth = 1.5; ctx.stroke();
        draw(mx, my);
        mx -= 14;
    };
    if (e.burn)
    {
        badge('#FF8A3D', (cx, cy) => { ctx.beginPath(); ctx.moveTo(cx - 3, cy + 3); ctx.lineTo(cx, cy - 4); ctx.lineTo(cx + 3, cy + 3); ctx.closePath(); ctx.fillStyle = '#FFE08A'; ctx.fill(); });
    }
    if (e.frost)
    {
        badge('#6EC8FF', (cx, cy) =>
        {
            ctx.strokeStyle = '#E6F7FF'; ctx.lineWidth = 1.5;
            for (let i = 0; i < 3; ++i)
            {
                const a = (i * Math.PI) / 3;
                ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 3.5, cy + Math.sin(a) * 3.5); ctx.lineTo(cx - Math.cos(a) * 3.5, cy - Math.sin(a) * 3.5); ctx.stroke();
            }
        });
    }
}

function brickNumber(ctx, D, e, s)
{
    const h = e.h * (e.small ? 0.8 : 1);
    const str = shortNum(e.hp);
    let px = h * (str.length >= 3 ? 0.4 : 0.46);
    px = Math.max(px, 14 / s);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (e.trait === 'gold') outlinedText(ctx, str, e.x + e.w / 2, e.y + e.h / 2 - 1, px, COL.night, '#FFF3C4', 1.5);
    else outlinedText(ctx, str, e.x + e.w / 2, e.y + e.h / 2 - 1, px, COL.text, COL.ink, 3 / s * 1.0);
}

function drawBoss(ctx, D, b, time)
{
    const C = D.fieldW / D.cols;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COL.ink;
    if (b.stage === 1)
    {
        const bump = Math.floor(time) % 2 === 0 ? 0 : 1;
        ctx.translate(0, bump);
        ctx.beginPath();
        const pts = [[0.2, 0], [0.8, 0], [1, 0.35], [0.95, 1], [0.05, 1], [0, 0.35], [0.1, 0.1]];
        pts.forEach(([px, py], i) => { const X = b.x + px * b.w; const Y = b.y + py * b.h; if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); });
        ctx.closePath(); ctx.fillStyle = '#4A4F5C'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#6A7080';
        for (const side of [0, 1])
        {
            const X = side === 0 ? b.x + b.w * 0.05 : b.x + b.w * 0.95;
            const dir = side === 0 ? 1 : -1;
            ctx.beginPath(); ctx.moveTo(X, b.y + b.h * 0.3); ctx.lineTo(X + dir * b.w * 0.2, b.y + b.h * 0.05); ctx.lineTo(X + dir * b.w * 0.25, b.y + b.h * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.globalAlpha = 0.5 + 0.5 * (1 - b.hp / b.maxHp);
        ctx.fillStyle = COL.danger;
        ctx.fillRect(b.x + b.w * 0.25, cy + 6, b.w * 0.5, 4);
    }
    else if (b.stage === 2)
    {
        for (let i = 5; i >= 0; --i)
        {
            const t = i / 5;
            const X = b.x + b.w * (0.12 + t * 0.76);
            const Y = cy + Math.sin(time * (Math.PI * 2 / 0.6) * 0.25 + i) * b.h * 0.2;
            const R = 0.6 * C * Math.pow(0.85, i);
            ctx.beginPath(); ctx.arc(X, Y, R, 0, Math.PI * 2);
            ctx.globalAlpha = 1 - t * 0.3;
            ctx.fillStyle = i === 0 ? '#2F5560' : i < 3 ? '#467683' : COL.mist;
            ctx.fill(); ctx.stroke();
            if (i === 0)
            {
                ctx.fillStyle = '#9FE3F0';
                ctx.beginPath(); ctx.arc(X - R * 0.3, Y - R * 0.2, 2.5, 0, Math.PI * 2); ctx.arc(X + R * 0.3, Y - R * 0.2, 2.5, 0, Math.PI * 2); ctx.fill();
            }
        }
        ctx.globalAlpha = 1;
    }
    else
    {
        const R = 0.9 * C;
        ctx.fillStyle = '#5E5A80';
        for (const dx of [-0.5, 0, 0.5])
        {
            ctx.beginPath(); ctx.ellipse(cx + dx * R, cy + R * 0.85, R * 0.18, R * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#44405E'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 0.35 * C, 0, Math.PI * 2); ctx.strokeStyle = '#C9D3E6'; ctx.lineWidth = 3; ctx.stroke();
        // 방패 호 (위가 +각도인 좌표 → 캔버스는 y 아래)
        const a0 = (-(b.shieldAngle + D.bossShieldArc / 2) * Math.PI) / 180;
        const a1 = (-(b.shieldAngle - D.bossShieldArc / 2) * Math.PI) / 180;
        ctx.beginPath(); ctx.arc(cx, cy, R + 6, a0, a1); ctx.strokeStyle = '#C9D3E6'; ctx.lineWidth = 6; ctx.stroke();
    }
    ctx.restore();
    if (b.flash > 0.8)
    {
        ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.ellipse(cx, cy, b.w / 2, b.h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
}

// ── HUD ──────────────────────────────────────────
function drawButton(ctx, btn, icon, muted)
{
    ctx.beginPath(); ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2); ctx.fillStyle = COL.fog; ctx.fill();
    ctx.strokeStyle = COL.text; ctx.fillStyle = COL.text; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    const { x, y } = btn;
    if (icon === 'mute')
    {
        ctx.beginPath(); ctx.moveTo(x - 9, y - 4); ctx.lineTo(x - 5, y - 4); ctx.lineTo(x, y - 9); ctx.lineTo(x, y + 9); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x - 9, y + 4); ctx.closePath(); ctx.fill();
        if (muted) { ctx.beginPath(); ctx.moveTo(x + 3, y - 6); ctx.lineTo(x + 11, y + 6); ctx.moveTo(x + 11, y - 6); ctx.lineTo(x + 3, y + 6); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(x + 1, y, 5, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 1, y, 10, -0.9, 0.9); ctx.stroke(); }
    }
    else if (icon === 'pause')
    {
        ctx.fillRect(x - 6, y - 8, 4, 16); ctx.fillRect(x + 2, y - 8, 4, 16);
    }
    else
    {
        ctx.beginPath(); ctx.moveTo(x - 5, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x - 5, y + 8); ctx.closePath(); ctx.fill();
    }
}

function drawTopHud(ctx, D, L, st, muted, view)
{
    ctx.fillStyle = 'rgba(20,27,45,0.85)';
    ctx.fillRect(0, 0, L.W, L.top);
    ctx.fillStyle = COL.fog;
    ctx.fillRect(0, L.top - 1, L.W, 1);
    const x0 = L.cx;
    for (let i = 0; i < D.maxHearts; ++i)
    {
        if (i >= D.startHearts && i >= st.hearts) break;
        drawEmblem(ctx, x0 + 16 + i * 20, 21, i < st.hearts);
    }
    // 하트 잃음: 문장이 두 조각으로 갈라져 좌우로 8px 떨어지며 사라진다 (300ms)
    for (const hb of view.heartBreak)
    {
        const p = hb.t / 0.3;
        const hx = x0 + 16 + hb.i * 20;
        for (const side of [-1, 1])
        {
            ctx.save();
            ctx.globalAlpha = 1 - p;
            ctx.translate(hx + 8 + side * 8 * p, 21 + 4 * p);
            ctx.rotate(side * 0.4 * p);
            ctx.beginPath();
            if (side < 0) { ctx.moveTo(-8, 0); ctx.lineTo(0, 0); ctx.lineTo(-2, 9); ctx.lineTo(0, 18); ctx.lineTo(-8, 10); }
            else { ctx.moveTo(0, 0); ctx.lineTo(8, 0); ctx.lineTo(8, 10); ctx.lineTo(0, 18); ctx.lineTo(-2, 9); }
            ctx.closePath(); ctx.fillStyle = COL.danger; ctx.fill();
            ctx.restore();
        }
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // 점수: 가운데에 두되 하트 · 버튼과 겹치면 그 사이로 옮기고, 그래도 좁으면 글자를 줄인다
    const shown = Math.max(D.startHearts, st.hearts);
    const left = x0 + 16 + shown * 20 + 8;
    const right = L.btnMute.x - L.btnMute.r - 8;
    const str = String(Math.round(view.shownScore));
    let px = 28;
    ctx.font = font(px);
    let tw = ctx.measureText(str).width;
    if (tw > right - left) { px = Math.max(16, Math.floor(px * (right - left) / tw)); ctx.font = font(px); tw = ctx.measureText(str).width; }
    const scx = Math.min(right - tw / 2, Math.max(left + tw / 2, x0 + L.cw / 2 - 10));
    outlinedText(ctx, str, scx, 30, px, COL.text);
    drawButton(ctx, L.btnMute, 'mute', muted);
    drawButton(ctx, L.btnPause, st.scene === 'paused' ? 'play' : 'pause');
    // 2줄: 단계 · 시간/거인 막대 — 알림 띠가 떠 있으면 숨긴다 (style.md v2 자리 A)
    // T-35: 알림이 있는 동안(나타남 · 유지 · 걷힘 · 120ms 빈틈 모두) 단계 표시 · 막대는 그리지 않는다.
    // 알림이 완전히 사라진(view.alert === null) 뒤에야 150ms 에 돌려놓는다 (style.md v4 ④ · 자리 A)
    if (view.alert !== null)
    {
        const al = alertAlpha(view.alert);
        if (al > 0) drawAlert(ctx, L, view.alert, al);
        return;
    }
    const barIn = Math.min(1, (view.barIn ?? 1) / 0.15);
    if (barIn <= 0) return;
    ctx.save();
    ctx.globalAlpha = barIn;
    ctx.textAlign = 'left';
    outlinedText(ctx, `${st.stage}/3`, x0 + 16, 68, 14, COL.text, COL.ink, 0);
    const bx = x0 + 60;
    const bw = L.cw - 76;
    rr(ctx, bx, 65, bw, 6, 3); ctx.fillStyle = COL.fog; ctx.fill();
    let frac;
    let fill;
    if (st.boss !== null) { frac = st.boss.hp / st.boss.maxHp; fill = COL.danger; }
    else { frac = st.stageLeft / D.stageTime; fill = st.stageLeft <= 15 ? COL.danger : COL.light; }
    if (frac > 0) { rr(ctx, bx, 65, Math.max(6, bw * frac), 6, 3); ctx.fillStyle = fill; ctx.fill(); }
    if (st.boss === null)
    {
        ctx.fillStyle = COL.danger;
        ctx.beginPath();
        for (let i = 0; i < 7; ++i) { const a = (i * Math.PI * 2) / 7 - Math.PI / 2; ctx.lineTo(bx + bw + Math.cos(a) * 6 - 2, 68 + Math.sin(a) * 6); }
        ctx.closePath(); ctx.fill();
    }
    ctx.restore();
}

// 알림 띠 시간: 나타남 150ms · 유지 1100ms · 사라짐 250ms
export const ALERT_IN = 0.15;
export const ALERT_HOLD = 1.1;
export const ALERT_OUT = 0.25;
function alertAlpha(a)
{
    if (a === null || a === undefined) return 0;
    const hold = a.hold ?? ALERT_HOLD;
    let al;
    if (a.t < 0) al = 0;
    else if (a.t < ALERT_IN) al = a.t / ALERT_IN;
    else if (a.t < ALERT_IN + hold) al = 1;
    else al = Math.max(0, 1 - (a.t - ALERT_IN - hold) / ALERT_OUT);
    if (a.cut !== undefined) al *= Math.max(0, 1 - a.cut / 0.1); // 거인 등장 끼어들기: 100ms 에 걷힘
    return al;
}

// 글 조각들(parts)을 이어 그린다. sizes 를 차례로 줄이고, 그래도 넘치면(drop) 마지막 " · " 덩어리를 뺀다
function fitParts(ctx, a, maxW)
{
    let parts = a.parts ?? [{ text: a.text, color: a.color }];
    const sizes = a.sizes ?? [20, 18, 16];
    const width = (ps, px) => { ctx.font = font(px); return ps.reduce((acc, q) => acc + ctx.measureText(q.text).width, 0); };
    for (;;)
    {
        for (const px of sizes)
        {
            if (width(parts, px) <= maxW) return { parts, px };
        }
        const last = parts[parts.length - 1];
        const cut = last.text.lastIndexOf(' · ');
        if (a.drop !== true || cut <= 0) return { parts, px: sizes[sizes.length - 1] };
        parts = [...parts.slice(0, -1), { ...last, text: last.text.slice(0, cut) }];
    }
}

function drawAlert(ctx, L, a, alpha)
{
    const x0 = L.cx + 12;
    const w = L.cw - 24;
    const y = 56;
    const h = 26;
    const q = Math.min(1, Math.max(0, a.t) / ALERT_IN);
    const back = 1 + 2.7 * Math.pow(q - 1, 3) + 1.7 * Math.pow(q - 1, 2);
    const dy = a.t < ALERT_IN ? -8 * (1 - back) : 0;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, dy);
    rr(ctx, x0, y, w, h, 13); ctx.fillStyle = 'rgba(20,27,45,0.95)'; ctx.fill();
    ctx.globalAlpha = alpha * 0.6; ctx.strokeStyle = a.color; ctx.lineWidth = 1; ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = a.color; ctx.fillRect(x0 + 8, y + 6, 4, 14);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const fit = fitParts(ctx, a, w - 28);
    ctx.font = font(fit.px);
    const total = fit.parts.reduce((acc, p) => acc + ctx.measureText(p.text).width, 0);
    let cx = x0 + w / 2 + 4 - total / 2;
    for (const p of fit.parts)
    {
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, cx, y + h / 2 + 1);
        cx += ctx.measureText(p.text).width;
    }
    ctx.restore();
}

// 성벽 알약 (자리 B): 투석대 양옆, 투석대 중심 높이. 화면 좌표
function drawPills(ctx, D, L, st, view)
{
    const lx = L.ox + (D.fieldW / 2) * L.s;
    const ly = L.oy + D.launcherY * L.s;
    const R = D.fieldW * 0.07 * L.s;
    ctx.font = font(18 * L.s);
    const readyW = ctx.measureText(String(st.ready)).width;
    const leftEdge = Math.max(6, L.ox + 2);
    const rightEdge = Math.min(L.W - 4, L.ox + L.fw + 8);
    for (const side of ['L', 'R'])
    {
        const p = side === 'L' ? view.pillL : view.pillR;
        if (p === null) continue;
        let a;
        if (p.t < 0.15) a = p.t / 0.15;
        else if (p.t < 1.05) a = 1;
        else a = Math.max(0, 1 - (p.t - 1.05) / 0.25);
        if (view.pillHide > 0) a *= view.pillHide;
        if (a <= 0) continue;
        const bq = Math.min(1, p.bounce / 0.12);
        const bump = p.bounce < 0.12 ? 1 + 0.12 * Math.sin(bq * Math.PI) : 1;
        const appear = p.t < 0.15 ? 0.8 + 0.2 * (1 + 2.7 * Math.pow(p.t / 0.15 - 1, 3) + 1.7 * Math.pow(p.t / 0.15 - 1, 2)) : 1;
        const readyRight = lx + R + 12 * L.s + readyW;
        const gap = side === 'L' ? 10 : 6;
        const limit = side === 'L' ? (lx - R - gap) - leftEdge : rightEdge - (readyRight + gap);
        // v4 ⑥ 글자 14px 아래로 줄이지 않는다: 16 → 15 → 14 → 짧은 글 16 → 짧은 글 14. 한 번 정한 단계는 판 · 화면 크기 동안 유지
        const fit = view.pillFit ?? { L: 0, R: 0, layout: null };
        if (fit.layout !== L) { fit.L = 0; fit.R = 0; fit.layout = L; }
        const LEVELS = [[16, false], [15, false], [14, false], [16, true], [14, true]];
        const pad = 12;
        let lvl = fit[side];
        let px;
        let txt;
        let icon;
        let tw;
        for (;;)
        {
            [px, icon] = LEVELS[lvl];
            txt = icon ? (p.short ?? p.text) : p.text;
            icon = icon && side === 'R';
            ctx.font = font(px);
            tw = ctx.measureText(txt).width + (icon ? 16 : 0);
            if (tw + pad * 2 <= limit || lvl >= LEVELS.length - 1) break;
            ++lvl;
        }
        fit[side] = lvl;
        const w = tw + pad * 2;
        const h = 30;
        const x0 = side === 'L' ? (lx - R - gap) - w : readyRight + gap;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(x0 + w / 2, ly);
        ctx.scale(bump * appear, bump * appear);
        rr(ctx, -w / 2, -h / 2, w, h, 15); ctx.fillStyle = 'rgba(20,27,45,0.9)'; ctx.fill();
        ctx.globalAlpha = a * 0.7; ctx.strokeStyle = p.color; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.globalAlpha = a;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (icon)
        {
            // 작은 위험 띠 아이콘 (사각 12×7, 화면 위험 띠의 축소판)
            const ix = -tw / 2;
            ctx.fillStyle = 'rgba(255,90,90,0.35)'; ctx.fillRect(ix, -3.5, 12, 7);
            ctx.fillStyle = COL.danger; ctx.fillRect(ix, -3.5, 12, 1);
            ctx.fillStyle = p.color; ctx.fillText(txt, 8, 1);
        }
        else { ctx.fillStyle = p.color; ctx.fillText(txt, 0, 1); }
        ctx.restore();
    }
}

// R24 거인 "하트 −N" 판: 경계선에 걸쳐 거인 폭만큼 (마당 좌표, 숫자 층 아래)
function drawBossPlate(ctx, D, b, view, time, badgeRight = -1)
{
    const p = view.bossPlate;
    if (p === null || b === null) return;
    let a;
    if (p.out > 0) a = Math.max(0, 1 - p.out / 0.15);
    else a = Math.floor(time * 4) % 2 === 0 ? 1 : 0.35;
    if (a <= 0) return;
    // v4 ②: 돌 수 배지가 있으면 그 오른쪽 +6 부터 (배지는 자리를 옮기지 않는다)
    const x0 = Math.max(b.x + 4, badgeRight >= 0 ? badgeRight + 6 : -Infinity);
    const w = Math.max(40, b.x + b.w - 4 - x0);
    const sc = p.t < 0.15 ? 0.8 + 0.2 * Math.min(1, p.t / 0.15) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x0 + w / 2, D.lineY);
    ctx.scale(sc, sc);
    ctx.fillStyle = COL.danger;
    ctx.fillRect(-w / 2 - 4, -2.5, w + 8, 5);
    rr(ctx, -w / 2, -10, w, 20, 10); ctx.fillStyle = 'rgba(20,27,45,0.9)'; ctx.fill();
    ctx.strokeStyle = COL.danger; ctx.lineWidth = 1.5; ctx.stroke();
    if (p.flash > 0) { ctx.globalAlpha = a * 0.6 * p.flash; ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.globalAlpha = a; }
    const label = `하트 \u2212${p.n}`;
    ctx.font = font(14);
    const tw = ctx.measureText(label).width;
    const iconsW = p.n * 9 + (p.n - 1) * 2 + 4;
    const withIcons = tw + iconsW + 12 <= w;
    const total = withIcons ? tw + iconsW : tw;
    let cx = -total / 2;
    if (withIcons)
    {
        for (let i = 0; i < p.n; ++i)
        {
            ctx.beginPath();
            const ix = cx + i * 11;
            ctx.moveTo(ix, -5); ctx.lineTo(ix + 9, -5); ctx.lineTo(ix + 9, 1); ctx.lineTo(ix + 4.5, 5); ctx.lineTo(ix, 1); ctx.closePath();
            ctx.fillStyle = COL.danger; ctx.fill();
        }
        cx += iconsW;
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.danger; ctx.fillText(label, cx, 1);
    ctx.restore();
}

function drawBottomHud(ctx, D, L, st, time, view)
{
    const y0 = L.H - L.bottom;
    ctx.fillStyle = COL.night;
    ctx.fillRect(0, y0, L.W, L.bottom);
    const x0 = L.cx + 16;
    const w = L.cw - 32;
    rr(ctx, x0, y0 + 6, w, 8, 4); ctx.fillStyle = COL.fog; ctx.fill();
    const f = Math.min(1, st.xp / st.xpNext);
    if (f > 0) { rr(ctx, x0, y0 + 6, Math.max(8, w * f), 8, 4); ctx.fillStyle = COL.gold; ctx.fill(); }
    if (view.xpSweep > 0)
    {
        // 레벨업: 경험치 막대를 흰 빛이 훑는다 (250ms)
        rr(ctx, x0, y0 + 6, w, 8, 4); ctx.fillStyle = COL.gold; ctx.fill();
        const sx = x0 + w * (1 - view.xpSweep);
        const g = ctx.createLinearGradient(sx - 40, 0, sx + 40, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save(); rr(ctx, x0, y0 + 2, w, 16, 8); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(sx - 40, y0 + 2, 80, 16); ctx.restore();
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    outlinedText(ctx, `Lv ${st.level}`, x0 + w, y0 + 24, 14, COL.text, COL.ink, 0);
    drawSlots(ctx, D, st.slots, L.W / 2, y0 + 46, 40, time, view.slotSpin);
    if (view.slotGlow > 0)
    {
        ctx.save(); ctx.globalAlpha = view.slotGlow;
        ctx.beginPath(); ctx.arc(L.W / 2, y0 + 46, 30 + (1 - view.slotGlow) * 40, 0, Math.PI * 2);
        ctx.strokeStyle = COL.gold; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    }
}

export function drawSlots(ctx, D, slots, cx, cy, size, time, spin = null)
{
    const n = D.maxSlots;
    const gap = 8;
    const total = n * size + (n - 1) * gap;
    for (let i = 0; i < n; ++i)
    {
        const x = cx - total / 2 + i * (size + gap);
        const y = cy - size / 2;
        const sl = slots[i];
        rr(ctx, x, y, size, size, 8);
        ctx.fillStyle = COL.fog; ctx.fill();
        if (sl === undefined)
        {
            ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = COL.wallHi; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
            continue;
        }
        if (sl.evolved) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke(); }
        if (spin !== null && spin !== undefined && spin.i === i && spin.t < 0.3)
        {
            // R39 바꾸어 담기: Y축 한 바퀴 (scaleX 1→0→1, 0 에서 그림 바뀜) + 칸 테 빛
            const q = spin.t / 0.3;
            const sx = Math.abs(Math.cos(q * Math.PI));
            if (spin.t < 0.2) { rr(ctx, x, y, size, size, 8); ctx.strokeStyle = '#9FE3F0'; ctx.lineWidth = 3; ctx.stroke(); }
            ctx.save();
            ctx.translate(x + size / 2, 0); ctx.scale(Math.max(0.02, sx), 1); ctx.translate(-(x + size / 2), 0);
            drawBall(ctx, q < 0.5 ? spin.from : sl.kind, x + size / 2, y + size / 2 - 3, size * 0.22, time);
            ctx.restore();
        }
        else drawBall(ctx, sl.kind, x + size / 2, y + size / 2 - 3, size * 0.22, time);
        if (sl.evolved === false)
        {
            for (let k = 0; k < D.ballMaxLevel; ++k)
            {
                ctx.beginPath(); ctx.arc(x + size / 2 + (k - (D.ballMaxLevel - 1) / 2) * 6, y + size - 6, 2, 0, Math.PI * 2);
                ctx.fillStyle = k < sl.lv ? COL.text : COL.wallHi; ctx.fill();
            }
        }
    }
}

// ── 장면 위 덮개 ─────────────────────────────────
function drawLvDots(ctx, D, cx, y, lv)
{
    for (let k = 0; k < D.ballMaxLevel; ++k)
    {
        ctx.beginPath(); ctx.arc(cx + (k - (D.ballMaxLevel - 1) / 2) * 6, y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = k < lv ? COL.text : COL.wallHi; ctx.fill();
    }
}

function drawTag(ctx, text, xr, y, bg, scale = 1)
{
    ctx.font = font(14, 800);
    const tw = ctx.measureText(text).width + 20;
    ctx.save();
    ctx.translate(xr - tw / 2, y + 11);
    ctx.scale(scale, scale);
    rr(ctx, -tw / 2, -11, tw, 22, 11); ctx.fillStyle = bg; ctx.fill();
    ctx.fillStyle = COL.night; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 1);
    ctx.restore();
}

function drawCards(ctx, D, L, st, view, time)
{
    // 덮개는 HUD 아래 마당만 (알림 띠가 보이게, style.md v2)
    ctx.fillStyle = 'rgba(11,15,26,0.7)';
    ctx.fillRect(0, L.top, L.W, L.H - L.top);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    outlinedText(ctx, '레벨 업', L.W / 2, L.cards[0].y - 34, 24, COL.gold);
    const locked = st.cardLocked;
    st.cards.forEach((card, i) =>
    {
        const r = L.cards[i];
        const appear = Math.min(1, Math.max(0, (view.cardAge - i * 0.06) / 0.22));
        const scale = locked ? 0.94 : 1;
        ctx.save();
        if (appear <= 0) { ctx.restore(); return; }
        ctx.globalAlpha = 1; // T-37: 바탕은 나타나는 중 · 잠금 중에도 알파 1 (뒤 돌 숫자가 비치지 않게) — 나타남은 미끄러짐으로 보인다
        ctx.translate(r.x + r.w / 2, r.y + r.h / 2 - (1 - appear) * 12); // T-37: 위에서 내려앉는다 (아래로 밀려 경험치 막대를 덮지 않게)
        ctx.scale(scale, scale);
        ctx.translate(-r.w / 2, -r.h / 2);
        const kind = card.kind ?? 'stone';
        const reforge = card.type === 'reforge';
        const edge = card.type === 'repair' ? COL.danger : card.type === 'pouch' ? COL.gold : card.type === 'volley' ? COL.light : (BALL_COL[kind]?.[0] ?? COL.light);
        rr(ctx, 0, 0, r.w, r.h, 16); ctx.fillStyle = COL.fog; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2;
        ctx.globalAlpha = appear * (locked ? 0.5 : 1); // 안쪽(테두리 · 그림 · 글 · 꼬리표)만 흐리게
        if (reforge) { ctx.save(); ctx.setLineDash([8, 5]); ctx.stroke(); ctx.restore(); }
        else ctx.stroke();
        const ic = Math.min(72, r.h - 20);
        const icy = r.h / 2;
        let tx;
        if (reforge)
        {
            // R39 두 원: 원래(알파 0.55) → 새, 같은 Lv 점
            const d = Math.min(52, r.h - 30);
            const ax = 40;
            const bx = 118;
            for (const [cx, k, al] of [[ax, card.from, 0.55], [bx, card.to, 1]])
            {
                ctx.beginPath(); ctx.arc(cx, icy - 4, d / 2, 0, Math.PI * 2); ctx.fillStyle = COL.night; ctx.fill();
                ctx.save(); ctx.globalAlpha *= al; drawBall(ctx, k, cx, icy - 4, Math.min(14, d * 0.27), time); ctx.restore();
                drawLvDots(ctx, D, cx, icy - 4 + d / 2 + 6, card.lv);
            }
            ctx.beginPath(); ctx.moveTo(79 - 5, icy - 10); ctx.lineTo(79 + 5, icy - 4); ctx.lineTo(79 - 5, icy + 2); ctx.closePath();
            ctx.fillStyle = COL.text; ctx.fill();
            tx = 160;
        }
        else
        {
            ctx.beginPath(); ctx.arc(16 + ic / 2, icy, ic / 2, 0, Math.PI * 2); ctx.fillStyle = COL.night; ctx.fill();
            const icx = 16 + ic / 2;
            if (card.type === 'repair') { ctx.save(); ctx.translate(icx - 16, icy - 18); ctx.scale(2, 2); drawEmblem(ctx, 0, 0, true); ctx.restore(); }
            else if (card.type === 'volley') { for (let k = -1; k <= 1; ++k) drawBall(ctx, 'stone', icx + k * 10, icy + k * 4, 9, time); }
            else if (card.type === 'pouch')
            {
                ctx.beginPath(); ctx.arc(icx, icy, 20, 0, Math.PI * 2); ctx.fillStyle = COL.gold; ctx.fill();
                ctx.strokeStyle = COL.night; ctx.lineWidth = 2;
                for (let k = -1; k <= 1; ++k) { ctx.beginPath(); ctx.moveTo(icx - 10, icy + k * 7); ctx.lineTo(icx + 10, icy + k * 7); ctx.stroke(); }
            }
            else drawBall(ctx, kind, icx, icy, Math.min(20, ic * 0.28), time);
            tx = 16 + ic + 16;
        }
        const t = cardText(D, card);
        ctx.textAlign = 'left';
        // 이름이 꼬리표와 겹치지 않게 줄인다
        ctx.font = font(14, 800);
        const tagW = t.tag !== '' ? ctx.measureText(t.tag).width + 20 + 16 : 0;
        let npx = reforge ? 18 : 20;
        ctx.font = font(npx, 800);
        while (ctx.measureText(t.name).width > r.w - tx - 12 - (t.tag2 ? 0 : tagW) && npx > 14) { npx -= 1; ctx.font = font(npx, 800); }
        const nameY = t.tag2 ? r.h / 2 - 10 : r.h / 2 - 14;
        outlinedText(ctx, t.name, tx, nameY, npx, COL.text, COL.ink, 0);
        ctx.font = font(15, 500);
        ctx.fillStyle = COL.text;
        if (reforge) ctx.globalAlpha *= 0.85;
        wrapText(ctx, t.desc, tx, nameY + 28, r.w - tx - 12, 19);
        if (reforge) ctx.globalAlpha /= 0.85;
        if (t.tag !== '')
        {
            const bg = t.tag === '새로' ? '#7EDB8A' : t.tag === '진화' ? COL.gold : t.tag === '바꿈' ? '#9FE3F0' : COL.light;
            drawTag(ctx, t.tag, r.w - 12, 10, bg);
        }
        if (t.tag2)
        {
            const ta = view.cardAge - i * 0.06 - 0.22;
            const sc = ta > 0 && ta < 0.2 ? 1 + 0.1 * Math.sin((ta / 0.2) * Math.PI) : 1;
            drawTag(ctx, t.tag2, r.w - 12, 36, COL.gold, sc);
        }
        ctx.globalAlpha *= 0.6;
        ctx.textAlign = 'left';
        outlinedText(ctx, String(i + 1), 10, r.h - 12, 14, COL.text, COL.ink, 0);
        ctx.restore();
    });
}

function wrapText(ctx, str, x, y, maxW, lh)
{
    const words = str.split(' ');
    let line = '';
    let yy = y;
    for (const w of words)
    {
        const test = line === '' ? w : `${line} ${w}`;
        if (ctx.measureText(test).width > maxW && line !== '')
        {
            ctx.fillText(line, x, yy);
            line = w;
            yy += lh;
        }
        else line = test;
    }
    ctx.fillText(line, x, yy);
}

// 시작 화면에 한 번 그려 두는 돌 무리 (논리 좌표 · 장식)
const TITLE_STONES = [
    [0, 0, 'plain', 8], [1, 0, 'armored', 12], [3, 0, 'gold', 40], [5, 0, 'plain', 9], [6, 0, 'splitter', 14],
    [0, 1, 'plain', 5], [2, 1, 'plain', 6], [4, 1, 'slider', 7], [5, 1, 'shielded', 11],
];
const TITLE_ROW_Y = 176;

function titleAngle(time) { return 90 + 32 * Math.sin((time * Math.PI * 2) / 3); }

function drawTitleField(ctx, D, L, time)
{
    const C = D.fieldW / D.cols;
    const list = TITLE_STONES.map(([c, r, trait, hp], i) => ({
        id: i, trait, x: c * C, y: TITLE_ROW_Y + r * D.rowH, w: C, h: D.rowH, hp, maxHp: hp, small: false, dir: 1,
        danger: false, flash: 0, age: 0, burn: trait === 'splitter', frost: false,
    }));
    for (const e of list) drawBrick(ctx, D, e, time);
    drawAim(ctx, D, { aimAngle: titleAngle(time) }, time, list);
    for (const e of list) brickNumber(ctx, D, e, L.s);
}

function drawTitle(ctx, D, L, st, time, muted)
{
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ty = Math.max(L.oy + 50, L.H * (150 / 844));
    // 제목 뒤 은은한 빛
    const g = ctx.createRadialGradient(L.W / 2, ty, 10, L.W / 2, ty, Math.min(L.W, 420) * 0.55);
    g.addColorStop(0, 'rgba(244,233,200,0.10)'); g.addColorStop(1, 'rgba(244,233,200,0)');
    ctx.fillStyle = g; ctx.fillRect(0, ty - 160, L.W, 320);
    outlinedText(ctx, '튕김 산성', L.W / 2, ty, 44, COL.light, COL.ink, 4);
    ctx.save(); ctx.globalAlpha = 0.85;
    outlinedText(ctx, '튕겨서 부숴라, 성벽에 닿기 전에', L.W / 2, ty + 42, 16, COL.text, COL.ink, 3, 600);
    ctx.restore();
    const by = L.H - L.bottom;
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin((time * Math.PI * 2) / 1));
    outlinedText(ctx, '눌러서 시작', L.W / 2, by + 28, 20, COL.text);
    ctx.restore();
    if (st.best > 0) outlinedText(ctx, `최고 ${st.best}`, L.W / 2, by + 56, 16, COL.gold, COL.ink, 3);
    drawButton(ctx, L.btnMute, 'mute', muted);
}

function drawPaused(ctx, L, muted)
{
    ctx.fillStyle = 'rgba(11,15,26,0.6)';
    ctx.fillRect(0, L.top, L.W, L.H - L.top);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    outlinedText(ctx, '멈춤', L.W / 2, L.H * 0.42, 32, COL.text);
    outlinedText(ctx, '눌러서 계속', L.W / 2, L.H * 0.42 + 44, 18, COL.text, COL.ink, 0, 600);
    const b = L.btnMuteBig;
    ctx.save();
    ctx.translate(b.x, b.y); ctx.scale(b.r / 22, b.r / 22); ctx.translate(-b.x, -b.y);
    drawButton(ctx, b, 'mute', muted);
    ctx.restore();
    outlinedText(ctx, muted ? '소리 꺼짐' : '소리 켜짐', L.W / 2, b.y + b.r + 18, 14, COL.text, COL.ink, 0, 600);
}

// 끝 장면 연출 (마당 좌표): 승리 = 빛 기둥 + 금 점, 패배 = 성벽 금 3줄
function drawEndFx(ctx, D, L, st)
{
    const t = st.overT;
    if (st.won)
    {
        const p = Math.min(1, t / 0.8);
        if (p >= 1) return;
        const x = D.fieldW / 2;
        const g = ctx.createLinearGradient(0, D.launcherY, 0, 0);
        g.addColorStop(0, `rgba(244,233,200,${0.6 * (1 - p)})`); g.addColorStop(1, 'rgba(242,182,60,0)');
        ctx.fillStyle = g;
        const w = 30 + 60 * p;
        ctx.fillRect(x - w / 2, 0, w, D.launcherY);
        for (let i = 0; i < 20; ++i)
        {
            const px = x + Math.sin(i * 2.4) * (40 + (i % 5) * 26) * p;
            const py = D.launcherY - p * (200 + (i % 7) * 50);
            ctx.globalAlpha = 1 - p;
            ctx.beginPath(); ctx.arc(px, py, 2.5 + (i % 3), 0, Math.PI * 2);
            ctx.fillStyle = i % 2 === 0 ? COL.gold : COL.light; ctx.fill();
        }
        ctx.globalAlpha = 1;
        return;
    }
    const p = Math.min(1, t / 0.4);
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    const cracks = [[0.18, [0, 14, -10, 22, 6, 34]], [0.52, [0, 10, 12, 20, -6, 30, 8, 42]], [0.8, [0, 16, -8, 26, 4, 38]]];
    for (const [fx, pts] of cracks)
    {
        const x0 = D.fieldW * fx;
        const y0 = D.lineY + 2;
        const n = Math.max(1, Math.ceil((pts.length / 2) * p));
        ctx.beginPath(); ctx.moveTo(x0, y0);
        for (let i = 0; i < n; ++i) ctx.lineTo(x0 + pts[i * 2], y0 + pts[i * 2 + 1]);
        ctx.stroke();
    }
}

// 끝 화면 이유 아이콘 (style.md v3 ⑤): 이끼돌 미니 / 그 거인 실루엣 미니 / 투석대 빛 원
function drawReasonIcon(ctx, D, st, cx, cy, time)
{
    ctx.save();
    if (st.overCause === 'win' || st.won)
    {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30);
        g.addColorStop(0, 'rgba(244,233,200,0.45)'); g.addColorStop(1, 'rgba(244,233,200,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fillStyle = COL.light; ctx.fill();
    }
    else if (st.overCause === 'boss')
    {
        const C = D.fieldW / D.cols;
        const k = 36 / 80;
        ctx.translate(cx, cy); ctx.scale(k, k);
        drawBoss(ctx, D, { stage: st.stage, x: -1.5 * C, y: -40, w: 3 * C, h: 80, hp: 1, maxHp: 2, shieldAngle: 90, flash: 0 }, 0);
    }
    else
    {
        const C = D.fieldW / D.cols;
        const k = 36 / C;
        ctx.translate(cx, cy); ctx.scale(k, k);
        drawBrick(ctx, D, { id: 0, trait: st.overTrait ?? 'plain', x: -C / 2, y: -D.rowH / 2, w: C, h: D.rowH, small: false, danger: false, age: 0 }, time);
    }
    ctx.restore();
}

// v4 ⑤ 힌트 두 줄: " — " 가 있으면 그 뒤에서, 없으면 글 가운데에 가장 가까운 띄어쓰기에서
function splitHint(str)
{
    const dash = str.indexOf(' — ');
    if (dash > 0) return [str.slice(0, dash + 2), str.slice(dash + 3)];
    const mid = str.length / 2;
    let best = -1;
    for (let i = 0; i < str.length; ++i)
    {
        if (str[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    }
    if (best < 0) return [str];
    return [str.slice(0, best), str.slice(best + 1)];
}

function drawOver(ctx, D, L, st, time)
{
    // 끝 장면 연출이 먼저 보이고 (0.3초) 덮개가 200ms 에 깔린다
    const a = Math.min(1, Math.max(0, (st.overT - 0.3) / 0.2));
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(11,15,26,0.86)';
    ctx.fillRect(0, 0, L.W, L.H);
    const k = L.H / 844;
    const Y = (v) => v * k;
    rr(ctx, L.cx + 12, Y(96), L.cw - 24, Y(548) - Y(96), 20);
    ctx.fillStyle = 'rgba(20,27,45,0.94)'; ctx.fill();
    ctx.strokeStyle = COL.fog; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // R38 끝난 이유
    const ot = overText(st);
    const win = st.overCause === 'win' || st.won === true;
    const ra = Math.min(1, Math.max(0, (st.overT - 0.5) / 0.25));
    const rq = 1 - (1 - ra) * (1 - ra);
    drawReasonIcon(ctx, D, st, L.W / 2, Y(132), time);
    ctx.save();
    ctx.globalAlpha = a * rq;
    let px = 28;
    ctx.font = font(px);
    if (ctx.measureText(ot.title).width > Math.min(350, L.cw - 40)) px = 24;
    ctx.font = font(px);
    ctx.fillStyle = win ? COL.gold : COL.danger;
    ctx.fillText(ot.title, L.W / 2, Y(184) + 8 * (1 - rq));
    ctx.restore();
    if (ot.hint !== '')
    {
        // v4 ⑤ 힌트 알약: 최대 358px, 글 316px 넘으면 두 줄 15px(높이 54), 위끝 y 208 고정
        const ha = Math.min(1, Math.max(0, (st.overT - 0.65) / 0.25));
        const hq = 1 - (1 - ha) * (1 - ha);
        ctx.save();
        ctx.globalAlpha = a * hq;
        const maxW = Math.min(358, L.cw - 32);
        const inner = maxW - 28 - 14;
        ctx.font = font(16, 700);
        let lines = [ot.hint];
        let px = 16;
        if (ctx.measureText(ot.hint).width > Math.min(316, inner))
        {
            px = 15;
            lines = splitHint(ot.hint);
        }
        ctx.font = font(px, 700);
        const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
        const w = Math.min(maxW, tw + 28 + 14);
        const hh = lines.length === 1 ? 32 : 54;
        const top = Y(208) + 8 * (1 - hq);
        const lx = L.W / 2 - w / 2;
        rr(ctx, lx, top, w, hh, 16); ctx.fillStyle = COL.fog; ctx.fill();
        const firstY = lines.length === 1 ? top + hh / 2 : top + 17;
        ctx.beginPath(); ctx.moveTo(lx + 14, firstY - 4); ctx.lineTo(lx + 20, firstY); ctx.lineTo(lx + 14, firstY + 4); ctx.closePath();
        ctx.fillStyle = COL.light; ctx.fill();
        ctx.fillStyle = COL.text;
        if (lines.length === 1) { ctx.textAlign = 'center'; ctx.fillText(lines[0], L.W / 2 + 7, firstY + 1); }
        else
        {
            ctx.textAlign = 'left';
            lines.forEach((l, i) => ctx.fillText(l, lx + 28, firstY + 1 + i * 20));
        }
        ctx.restore();
        ctx.textAlign = 'center';
    }
    outlinedText(ctx, String(st.score), L.W / 2, Y(296), 48, COL.text, COL.ink, 4);
    if (st.newBest)
    {
        const sh = Math.max(0, 1 - Math.abs(st.overT - 0.9) / 0.3);
        ctx.font = font(16, 800);
        rr(ctx, L.W / 2 - 44, Y(334) - 12, 88, 24, 12); ctx.fillStyle = COL.gold; ctx.fill();
        if (sh > 0) { ctx.save(); ctx.globalAlpha = a * sh * 0.6; ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore(); }
        ctx.fillStyle = COL.night; ctx.fillText('새 기록', L.W / 2, Y(334));
    }
    else outlinedText(ctx, `최고 ${st.best}`, L.W / 2, Y(334), 18, COL.gold, COL.ink, 0);
    outlinedText(ctx, win ? '세 거인을 모두 깼다' : `${st.stage}단계까지`, L.W / 2, Y(366), 18, COL.text, COL.ink, 0, 600);
    drawSlots(ctx, D, st.slots, L.W / 2, Y(416), Math.min(44, 44 * k + 6), time);
    // R35 최고 연쇄 · R36 거인 처치 시간
    const times = [1, 2, 3].map((i) => (st.bossTimes?.[i] == null ? '—' : `${st.bossTimes[i].toFixed(1)}초`));
    const combo = st.bestCombo > 0 ? `${st.bestCombo}개` : '—';
    const lx = L.cx + 36;
    const rx = L.cx + L.cw - 36;
    ctx.textAlign = 'left';
    outlinedText(ctx, '한 발 최고 연쇄', lx, Y(480), 16, COL.text, COL.ink, 0, 600);
    outlinedText(ctx, '거인 처치', lx, Y(518), 16, COL.text, COL.ink, 0, 600);
    ctx.textAlign = 'right';
    outlinedText(ctx, combo, rx, Y(480), 17, COL.gold, COL.ink, 0);
    outlinedText(ctx, times.join(' · '), rx, Y(518), 16, COL.text, COL.ink, 0, 700);
    ctx.textAlign = 'center';
    const b = L.again;
    ctx.globalAlpha = a * (st.overLocked ? 0.4 : 1);
    rr(ctx, b.x, b.y, b.w, b.h, 32); ctx.fillStyle = COL.light; ctx.fill();
    ctx.font = font(22, 800); ctx.fillStyle = COL.night; ctx.fillText('한 번 더', b.x + b.w / 2, b.y + b.h / 2);
    ctx.restore();
}

// ── 효과 ─────────────────────────────────────────
function drawFx(ctx, fx)
{
    for (const f of fx)
    {
        const p = f.t / f.dur;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        switch (f.type)
        {
        case 'shard':
            ctx.translate(f.x, f.y); ctx.rotate(f.rot);
            ctx.beginPath(); ctx.moveTo(0, -f.size); ctx.lineTo(f.size * 0.8, f.size * 0.6); ctx.lineTo(-f.size * 0.8, f.size * 0.6); ctx.closePath();
            ctx.fillStyle = f.color; ctx.fill();
            break;
        case 'ring':
            ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(0.1, f.r0 + (f.r1 - f.r0) * p), 0, Math.PI * 2); ctx.strokeStyle = f.color; ctx.lineWidth = 3; ctx.stroke();
            break;
        case 'line':
            ctx.strokeStyle = f.color; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(f.x1, f.y1);
            for (let i = 1; i < 5; ++i) { const t = i / 5; ctx.lineTo(f.x1 + (f.x2 - f.x1) * t + f.j[i] , f.y1 + (f.y2 - f.y1) * t + f.j[i + 4]); }
            ctx.lineTo(f.x2, f.y2); ctx.stroke();
            ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; ctx.stroke();
            break;
        case 'wall':
            ctx.strokeStyle = f.color; ctx.lineWidth = 2;
            ctx.beginPath();
            if (f.horiz) { ctx.moveTo(f.x - 6, f.y + 2); ctx.lineTo(f.x + 6, f.y + 2); }
            else { ctx.moveTo(f.x, f.y - 6); ctx.lineTo(f.x, f.y + 6); }
            ctx.stroke();
            break;
        case 'pop':
        {
            // 나타남 Back.Out (120ms), 위로 20px 떠오름
            const q = Math.min(1, f.t / 0.12);
            const sc = 0.6 + 0.4 * (1 + 2.7 * Math.pow(q - 1, 3) + 1.7 * Math.pow(q - 1, 2));
            ctx.globalAlpha = p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.4);
            ctx.translate(f.x, f.y - 20 * p);
            ctx.scale(sc, sc);
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            outlinedText(ctx, f.text, 0, 0, f.size, f.color, COL.ink, f.size >= 22 ? 4 : 3);
            break;
        }
        case 'spark':
            ctx.strokeStyle = f.color; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 0.04, f.y - f.vy * 0.04); ctx.stroke();
            break;
        case 'goldRing':
        {
            // 아슬아슬로 부순 돌: 금 고리 1→1.25배, 200ms
            const sc = 1 + 0.25 * p;
            ctx.translate(f.x, f.y); ctx.scale(sc, sc);
            rr(ctx, -f.w / 2, -f.h / 2, f.w, f.h, f.h * 0.18); ctx.strokeStyle = '#F2B63C'; ctx.lineWidth = 2; ctx.stroke();
            break;
        }
        case 'keyLine':
        {
            // 심지돌 금: 뻗기 120ms Quad.Out → 사라짐 80ms
            const t = f.t;
            const ext = t < 0.12 ? 1 - (1 - t / 0.12) * (1 - t / 0.12) : 1;
            ctx.globalAlpha = t < 0.12 ? 1 : Math.max(0, 1 - ((t - 0.12) / 0.08) ** 2);
            const xl = f.x - (f.x - 0) * ext;
            const xr = f.x + (f.W - f.x) * ext;
            ctx.fillStyle = 'rgba(255,214,176,0.22)'; ctx.fillRect(xl, f.y - f.rowH / 2, xr - xl, f.rowH);
            ctx.strokeStyle = '#FFD6B0'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(xl, f.y); ctx.lineTo(xr, f.y); ctx.stroke();
            ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.stroke();
            break;
        }
        case 'pillarCol':
        {
            // 서릿기둥: 칸 세로 기둥 빛, 나타남 60ms(너비 0.3C→C) · 사라짐 140ms
            const t = f.t;
            const wq = t < 0.06 ? 0.3 + 0.7 * (1 - (1 - t / 0.06) ** 2) : 1;
            ctx.globalAlpha = t < 0.06 ? 1 : Math.max(0, 1 - ((t - 0.06) / 0.14) ** 2);
            const w = f.C * wq;
            const g = ctx.createLinearGradient(f.x - w / 2, 0, f.x + w / 2, 0);
            g.addColorStop(0, 'rgba(110,200,255,0)'); g.addColorStop(0.25, 'rgba(110,200,255,0.3)');
            g.addColorStop(0.75, 'rgba(110,200,255,0.3)'); g.addColorStop(1, 'rgba(110,200,255,0)');
            ctx.fillStyle = g; ctx.fillRect(f.x - w / 2, f.y0, w, f.y1 - f.y0);
            ctx.fillStyle = 'rgba(230,247,255,0.9)'; ctx.fillRect(f.x - 1, f.y0, 2, f.y1 - f.y0);
            break;
        }
        case 'dust':
        {
            // 충격파 먼지: 삼각 3~4px, 아래로 10px, 200ms
            ctx.globalAlpha = 0.7 * (1 - p);
            const yy = f.y + 10 * p;
            ctx.beginPath(); ctx.moveTo(f.x, yy - f.size); ctx.lineTo(f.x + f.size * 0.8, yy + f.size * 0.6); ctx.lineTo(f.x - f.size * 0.8, yy + f.size * 0.6); ctx.closePath();
            ctx.fillStyle = f.color; ctx.fill();
            break;
        }
        case 'rise':
            ctx.fillStyle = f.color;
            ctx.beginPath(); ctx.arc(f.x, f.y - 60 * p * p, 6 * (1 - p) + 2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = f.color; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(f.x, f.y - 60 * p * p); ctx.lineTo(f.x, f.y - 60 * p * p + 20); ctx.stroke();
            break;
        default:
            break;
        }
        ctx.restore();
    }
}

// ── 한 프레임 ────────────────────────────────────
function drawPickFly(ctx, L, f, time)
{
    // T-08: 카드 테두리는 날리지 않는다. 카드 아이콘만 1.08배 100ms → 아래 칸 쪽으로 줄어들며 250ms 날아감
    const t = f.t;
    const ic = Math.min(72, f.h - 20);
    let cx = f.x + 16 + ic / 2;
    let cy = f.y + f.h / 2;
    let sc = 1.08;
    let alpha = 1;
    if (t < 0.1) sc = 1 + 0.08 * (t / 0.1);
    else
    {
        const q = Math.min(1, (t - 0.1) / 0.25);
        const e = 1 - (1 - q) * (1 - q);
        const tx = f.tx ?? L.W / 2;
        const ty = L.H - L.bottom + 43;
        cx += (tx - cx) * e; cy += (ty - cy) * e;
        sc = 1.08 * (1 - 0.6 * e);
        alpha = 1 - q * 0.3;
    }
    const card = f.card ?? {};
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.arc(0, 0, ic / 2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,27,45,0.85)'; ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
    if (card.type === 'repair') { ctx.translate(-16, -18); ctx.scale(2, 2); drawEmblem(ctx, 0, 0, true); }
    else if (card.type === 'volley') { for (let k = -1; k <= 1; ++k) drawBall(ctx, 'stone', k * 10, k * 4, 9, time); }
    else if (card.type === 'pouch')
    {
        ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fillStyle = COL.gold; ctx.fill();
    }
    else if (card.kind) drawBall(ctx, card.kind, 0, 0, Math.min(20, ic * 0.28), time);
    ctx.restore();
}

export function drawFrame(ctx, D, L, st, view)
{
    const time = view.time;
    const title = st.scene === 'title';
    // v4 ① 충격파로 밀린 돌: 그린 y 에 +dy 오프셋 → 0 (180ms Back.Out, 넘침 약 6px)
    const ens = view.shockOff.size === 0 ? st.enemies : st.enemies.map((e) =>
    {
        const o = view.shockOff.get(e.id);
        if (o === undefined) return e;
        return { ...e, y: e.y + o.dy * (1 - backOut(Math.min(1, o.t / 0.18))) };
    });
    ctx.save();
    ctx.translate(view.shakeX, view.shakeY);
    drawBackground(ctx, L, D, view.calm, st.boss !== null ? 1.8 : 1);
    // PC 처럼 넓은 화면: 마당 바깥을 살짝 어둡게 해서 마당 테를 보이게
    if (L.ox > 6)
    {
        ctx.fillStyle = 'rgba(11,15,26,0.35)';
        ctx.fillRect(0, 0, L.ox, L.H); ctx.fillRect(L.ox + L.fw, 0, L.W - L.ox - L.fw, L.H);
    }

    // 마당 (논리 좌표) — 위 띠 · 아래 띠 밖은 자른다
    ctx.save();
    if (title === false)
    {
        ctx.beginPath(); ctx.rect(-20, L.top, L.W + 40, L.H - L.top - L.bottom); ctx.clip();
    }
    ctx.translate(L.ox, L.oy);
    ctx.scale(L.s, L.s);
    const pulse = 0.5 + 0.5 * Math.sin((view.calm * Math.PI * 2) / 1.2);
    drawCastle(ctx, D, L, time, pulse, title ? null : view);
    if (view.dangerFlash > 0)
    {
        ctx.fillStyle = `rgba(255,90,90,${0.25 * view.dangerFlash})`;
        ctx.fillRect(0, D.lineY - D.dangerZone, D.fieldW, D.dangerZone);
    }
    if (title === false)
    {
        // 거인 등장: 마당 위 가장자리 붉은 띠 맥박 2번 (300ms × 2)
        if (view.bossPulse > 0)
        {
            const t = 0.6 - view.bossPulse;
            const q = (t % 0.3) / 0.3;
            const top = (L.top - L.oy) / L.s;
            const g = ctx.createLinearGradient(0, top, 0, top + 24);
            g.addColorStop(0, `rgba(255,90,90,${0.35 * (1 - q)})`); g.addColorStop(1, 'rgba(255,90,90,0)');
            ctx.fillStyle = g; ctx.fillRect(0, top, D.fieldW, 24);
        }
        for (const e of ens) drawBrick(ctx, D, e, time, view.flashOf(e.id), view.frostAge(e.id));
        drawTraitRing(ctx, D, ens, view.alert, time);
        if (st.boss !== null) drawBoss(ctx, D, st.boss, time);
        // 구슬 + 꼬리 (연쇄 kills ≥ comboShowFrom 이면 금색 · 길이 ×1.3, 점 수는 trailLen 그대로)
        for (const b of st.balls)
        {
            const tr = view.trails.get(b.id) ?? [];
            const gold = b.kills >= D.comboShowFrom;
            const body = gold ? COL.gold : (b.kind === 'pillar' ? '#E6F7FF' : (BALL_COL[b.kind] ?? BALL_COL.stone)[0]);
            const stretch = gold ? 1.3 : 1;
            for (let i = 0; i < tr.length; ++i)
            {
                const k = (i + 1) / (tr.length + 1);
                const px = b.x + (tr[i].x - b.x) * stretch;
                const py = b.y + (tr[i].y - b.y) * stretch;
                ctx.beginPath(); ctx.arc(px, py, b.r * Math.pow(0.8, tr.length - i), 0, Math.PI * 2);
                ctx.globalAlpha = (gold ? 0.7 : 0.5) * k; ctx.fillStyle = body; ctx.fill();
            }
            ctx.globalAlpha = 1;
            drawBall(ctx, b.kind, b.x, b.y, b.r, time, Math.atan2(b.vy, b.vx));
        }
        if (st.scene === 'play' || st.scene === 'paused')
        {
            const obs = st.boss !== null ? [...st.enemies, st.boss] : st.enemies;
            if (st.down || view.keyAim) drawAim(ctx, D, st, view.calm, obs);
            else if (st.hint) drawAim(ctx, D, { aimAngle: hintAngle(time) }, time, obs);
        }
        if (st.scene === 'over') drawEndFx(ctx, D, L, st);
    }
    else
    {
        drawTitleField(ctx, D, L, time);
    }
    const lst = title ? { ...st, aimAngle: titleAngle(time), down: true } : (st.hint && !st.down ? { ...st, aimAngle: hintAngle(time) } : st);
    drawLauncher(ctx, D, lst, view);
    drawFx(ctx, view.fx);
    if (title === false) drawShockWave(ctx, D, view.shock);
    // 체력 숫자는 효과 위 (R33)
    if (title === false)
    {
        for (const e of ens) brickNumber(ctx, D, e, L.s);
        if (st.boss !== null)
        {
            const b = st.boss;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            // T-36: 숫자는 거인 몸의 보이는 부분(HUD 아래) 안에 묶는다. 보이는 몸이 36px 보다 낮으면 그리지 않는다(HUD 체력 막대가 말한다)
            const hudTop = (L.top - L.oy) / L.s;
            const visTop = Math.max(b.y, hudTop);
            const bot = b.y + b.h;
            if ((bot - visTop) * L.s >= 36)
            {
                const want = b.stage === 2 ? b.y - 4 : b.y + b.h / 2 - 6;
                const ny = Math.min(bot - 18 / L.s, Math.max(hudTop + 18 / L.s, want));
                outlinedText(ctx, shortNum(b.hp), b.x + b.w / 2, ny, Math.max(32 / L.s, 24), COL.text, COL.ink, 4);
            }
        }
    }
    // 힌트 · 시작 화면 손가락 (끌기 손짓: 누름 → 끌기 → 뗌)
    if (st.hint || title)
    {
        const cyc = (time % 3) / 3;
        const a = (title ? titleAngle(time) : hintAngle(time)) * Math.PI / 180;
        const dist = title ? 120 : 130;
        const fx = D.fieldW / 2 + Math.cos(a) * dist;
        const fy = D.launcherY - Math.sin(a) * dist;
        const pressed = cyc > 0.1 && cyc < 0.85;
        ctx.beginPath(); ctx.arc(fx, fy, 18 * (pressed ? 0.85 : 1), 0, Math.PI * 2);
        ctx.fillStyle = pressed ? 'rgba(247,244,236,0.28)' : 'rgba(247,244,236,0.12)'; ctx.fill();
        ctx.strokeStyle = COL.text; ctx.lineWidth = 3; ctx.stroke();
        if (cyc >= 0.85)
        {
            // 뗀 순간: 퍼지는 고리
            const q = (cyc - 0.85) / 0.15;
            ctx.save(); ctx.globalAlpha = 1 - q;
            ctx.beginPath(); ctx.arc(fx, fy, 18 + q * 16, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }
    }
    ctx.restore();

    // 화면 테두리 붉은 번쩍 (알파 0.35 이하)
    if (view.redFlash > 0)
    {
        const g = ctx.createRadialGradient(L.W / 2, L.H / 2, Math.min(L.W, L.H) * 0.3, L.W / 2, L.H / 2, Math.max(L.W, L.H) * 0.7);
        g.addColorStop(0, 'rgba(255,90,90,0)'); g.addColorStop(1, `rgba(255,90,90,${0.35 * view.redFlash})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
    }
    if (view.whiteFlash > 0)
    {
        ctx.fillStyle = `rgba(255,255,255,${0.25 * view.whiteFlash})`; ctx.fillRect(0, 0, L.W, L.H);
    }
    ctx.restore();
    // v4 ② 돌 수 배지 · 거인 "하트 −N" 판 — 숫자 층 위, HUD 아래 (배지가 먼저 자리를 잡는다)
    if (title === false && st.scene !== 'over')
    {
        ctx.save();
        ctx.beginPath(); ctx.rect(0, L.top, L.W, L.H - L.top - L.bottom); ctx.clip();
        const badgeRight = drawDangerBadge(ctx, D, L, view);
        ctx.translate(L.ox, L.oy); ctx.scale(L.s, L.s);
        drawBossPlate(ctx, D, st.boss, view, time, badgeRight);
        ctx.restore();
    }
    // 성벽 알약 (자리 B) — 숫자 층 위, HUD 아래
    if (title === false && st.scene !== 'over') drawPills(ctx, D, L, st, view);

    if (title === false)
    {
        drawTopHud(ctx, D, L, st, view.muted, view);
        drawBottomHud(ctx, D, L, st, time, view);
    }
    if (title) drawTitle(ctx, D, L, st, time, view.muted);
    else if (st.scene === 'levelup') drawCards(ctx, D, L, st, view, time);
    else if (st.scene === 'paused') drawPaused(ctx, L, view.muted);
    else if (st.scene === 'over') drawOver(ctx, D, L, st, time);
    if (view.pickFly !== null) drawPickFly(ctx, L, view.pickFly, time);
    if (view.fade > 0)
    {
        ctx.fillStyle = `rgba(20,27,45,${0.8 * view.fade})`; ctx.fillRect(0, 0, L.W, L.H);
    }
}

function hintAngle(time) { return 90 + 30 * Math.sin(((time % 3) / 3) * Math.PI); }

export { BALL_NAME };
