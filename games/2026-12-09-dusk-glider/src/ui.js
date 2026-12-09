// 기능 : HUD · 시작 · 일시정지 · 끝 화면 · 버튼 자리 (style.md 'UI 배치') — 화면 px 좌표, 흔들림 없음
import { DATA } from '../data.js';
import { C, FONT, zoneName, rgba, ease, clamp, lerp } from './look.js';
import { isMuted } from './audio.js';

const TAU = Math.PI * 2;
const fmt = (n) => Math.floor(n).toLocaleString('ko-KR');

// ── 자리 ─────────────────────────────────────────
export function layout(V)
{
    const { W, H } = V;
    const top = V.safeTop;
    if (V.portrait)
    {
        const s = 44;
        return {
            sun: { x: 12, y: top, w: 52, h: 120 },
            zone: { x: 12, y: top + 156, h: 28, font: 14 },
            score: { y: top + 2, h: 44, font: 32 },
            dist: { y: top + 50, font: 15 },
            fever: { y: top + 84, w: 150, h: 12 },
            pause: { x: W - s - 12, y: top, w: s, h: s },
            mute: { x: W - s - 12, y: top + s + 8, w: s, h: s },
        };
    }
    const t2 = Math.max(24, top);
    const s = 48;
    return {
        sun: { x: 24, y: t2, w: 60, h: 144 },
        zone: { x: 24, y: t2 + 180, h: 32, font: 16 },
        score: { y: t2, h: 52, font: 40 },
        dist: { y: t2 + 58, font: 18 },
        fever: { y: t2 + 96, w: 200, h: 14 },
        pause: { x: W - 24 - s * 2 - 8, y: t2, w: s, h: s },
        mute: { x: W - 24 - s, y: t2, w: s, h: s },
    };
}

// 화면별 버튼 (누를 수 있는 것만)
export function buttons(V)
{
    const L = layout(V);
    const { W, H } = V;
    const b = { mute: L.mute, pause: L.pause };
    // 일시정지
    const ry = V.portrait ? H * 0.6 : H * 0.5;
    b.resume = { x: W / 2 - 130, y: ry - 30, w: 260, h: 60 };
    b.restart = { x: W / 2 - 130, y: ry + 30 + 16, w: 260, h: 52 };
    b.pmute = { x: W / 2 - 22, y: ry + 30 + 16 + 52 + 16, w: 44, h: 44 };
    // 끝
    const aw = V.portrait ? 300 : 320;
    const ay = V.portrait ? H - 120 - 64 : Math.min(H - 64 - 40, overPanel(V).y + overPanel(V).h + 20);
    b.again = { x: W / 2 - aw / 2, y: ay, w: aw, h: 64 };
    return b;
}

function overPanel(V)
{
    const w = V.portrait ? Math.min(350, V.W - 20) : 440;
    const h = 330;
    const bottom = V.portrait ? V.H - 120 - 64 - 16 : V.H * 0.5 + h / 2 - 30;
    const y = Math.max(V.safeTop + 8, bottom - h);
    return { x: V.W / 2 - w / 2, y, w, h };
}

// ── 그리기 도우미 ────────────────────────────────
function rr(g, x, y, w, h, r)
{
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
}

function setFont(g, size, weight)
{
    g.font = `${weight} ${size}px ${FONT}`;
}

export function txt(g, s, x, y, size, color, { align = 'center', weight = 700, outline = 0, alpha = 1 } = {})
{
    setFont(g, size, weight);
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.globalAlpha = alpha;
    if (outline > 0)
    {
        g.lineJoin = 'round';
        g.lineWidth = outline;
        g.strokeStyle = C.ink;
        g.strokeText(s, x, y);
    }
    g.fillStyle = color;
    g.fillText(s, x, y);
    g.globalAlpha = 1;
}

function textW(g, s, size, weight)
{
    setFont(g, size, weight);
    return g.measureText(s).width;
}

// 잉크 알약 위 글자 (가운데 x 기준)
function pillText(g, s, cx, y, h, size, color, weight = 700, align = 'center')
{
    const w = textW(g, s, size, weight) + h * 0.9;
    const x = align === 'left' ? cx : cx - w / 2;
    g.fillStyle = rgba(C.ink, 0.7);
    rr(g, x, y, w, h, h / 2);
    g.fill();
    txt(g, s, x + w / 2, y + h / 2 + 1, size, color, { weight });
    return { x, y, w, h };
}

function roundBtn(g, b, kind)
{
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    g.fillStyle = rgba(C.ink, 0.7);
    g.beginPath();
    g.arc(cx, cy, b.w / 2, 0, TAU);
    g.fill();
    const u = b.w / 10;
    g.fillStyle = C.text;
    g.strokeStyle = C.text;
    g.lineCap = 'round';
    if (kind === 'pause')
    {
        rr(g, cx - 2.4 * u, cy - 2.6 * u, 1.6 * u, 5.2 * u, 0.8 * u);
        g.fill();
        rr(g, cx + 0.8 * u, cy - 2.6 * u, 1.6 * u, 5.2 * u, 0.8 * u);
        g.fill();
        return;
    }
    // 소리: 사각 + 삼각 + 호 2개 / 음소거: 호 대신 X
    g.beginPath();
    g.moveTo(cx - 3.4 * u, cy - 1.1 * u);
    g.lineTo(cx - 1.9 * u, cy - 1.1 * u);
    g.lineTo(cx + 0.2 * u, cy - 3 * u);
    g.lineTo(cx + 0.2 * u, cy + 3 * u);
    g.lineTo(cx - 1.9 * u, cy + 1.1 * u);
    g.lineTo(cx - 3.4 * u, cy + 1.1 * u);
    g.closePath();
    g.fill();
    g.lineWidth = Math.max(1.8, u * 0.45);
    g.beginPath();
    if (isMuted())
    {
        g.moveTo(cx + 1.5 * u, cy - 1.5 * u);
        g.lineTo(cx + 3.9 * u, cy + 1.5 * u);
        g.moveTo(cx + 3.9 * u, cy - 1.5 * u);
        g.lineTo(cx + 1.5 * u, cy + 1.5 * u);
        g.stroke();
    }
    else
    {
        g.arc(cx + 0.6 * u, cy, 1.7 * u, -0.9, 0.9);
        g.stroke();
        g.beginPath();
        g.arc(cx + 0.6 * u, cy, 3.2 * u, -0.9, 0.9);
        g.stroke();
    }
}

function mainBtn(g, b, label, { alpha = 1, scale = 1, fill = 0 } = {})
{
    g.save();
    g.globalAlpha = alpha;
    g.translate(b.x + b.w / 2, b.y + b.h / 2);
    g.scale(scale, scale);
    g.fillStyle = C.gold;
    rr(g, -b.w / 2, -b.h / 2, b.w, b.h, b.h / 2);
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    txt(g, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 20, C.ink, { alpha: alpha });
    if (fill > 0 && fill < 1)
    {
        // 테두리를 따라 금빛 진행선
        g.save();
        g.strokeStyle = C.gold;
        g.lineWidth = 4;
        const per = 2 * (b.w - b.h) + Math.PI * b.h;
        g.setLineDash([per * fill, per]);
        rr(g, b.x - 4, b.y - 4, b.w + 8, b.h + 8, (b.h + 8) / 2);
        g.stroke();
        g.restore();
    }
}

function subBtn(g, b, label)
{
    g.strokeStyle = C.text;
    g.lineWidth = 2;
    rr(g, b.x, b.y, b.w, b.h, b.h / 2);
    g.stroke();
    txt(g, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 18, C.text, { weight: 600 });
}

// ── HUD ──────────────────────────────────────────
export function drawHud(g, V)
{
    const L = layout(V);
    const game = V.game;
    const { W } = V;

    drawSunBar(g, V, L.sun);

    // 구간
    pillText(g, `구간 ${game.zone} · ${zoneName(game.zone)}`, L.zone.x, L.zone.y, L.zone.h, L.zone.font, C.text, 600, 'left');

    // 점수 · 거리
    pillText(g, fmt(game.score), W / 2, L.score.y, L.score.h, L.score.font, C.text, 800);
    pillText(g, `${fmt(game.distance)} m`, W / 2, L.dist.y, L.dist.font + 9, L.dist.font, C.sub, 600);

    // 불씨 게이지
    const F = L.fever;
    const fx = W / 2 - F.w / 2;
    if (game.fever > 0)
    {
        g.fillStyle = rgba(C.ink, 0.7);
        rr(g, fx - 4, F.y - 4, F.w + 8, F.h + 8, (F.h + 8) / 2);
        g.fill();
        const fr = clamp(game.fever / DATA.feverTime, 0, 1);
        const gr = g.createLinearGradient(fx, 0, fx + F.w, 0);
        gr.addColorStop(0, C.fire1);
        gr.addColorStop(1, C.fire2);
        g.fillStyle = gr;
        rr(g, fx, F.y, Math.max(F.h, F.w * fr), F.h, F.h / 2);
        g.fill();
        txt(g, `x${DATA.feverMul}`, fx + F.w + 10, F.y + F.h / 2, 16, C.feverText, { align: 'left', weight: 800, outline: 4 });
    }
    else
    {
        const n = DATA.feverStreak;
        const gap = 22;
        const r = F.h / 2 + 1;
        const x0 = W / 2 - (gap * (n - 1)) / 2;
        g.fillStyle = rgba(C.ink, 0.7);
        rr(g, x0 - r - 6, F.y - 5, gap * (n - 1) + r * 2 + 12, F.h + 10, (F.h + 10) / 2);
        g.fill();
        for (let i = 0; i < n; ++i)
        {
            g.beginPath();
            g.arc(x0 + i * gap, F.y + F.h / 2, r, 0, TAU);
            if (i < game.streak)
            {
                g.fillStyle = C.gold;
                g.fill();
            }
            else
            {
                g.strokeStyle = C.sub;
                g.lineWidth = 1.5;
                g.stroke();
            }
        }
    }

    roundBtn(g, L.pause, 'pause');
    roundBtn(g, L.mute, 'mute');
}

function drawSunBar(g, V, b)
{
    const game = V.game;
    const pal = V.palShown ?? V.pal;
    const pop = V.barPop > 0 ? 1 + 0.08 * (V.barPop / 0.12) : 1;
    const warn = V.scene === 'play' && game.daylight < DATA.duskWarn;
    const blink = warn ? (Math.sin(V.t * TAU / 0.5) > 0 ? 1 : 0.45) : 1;
    g.save();
    g.translate(b.x + b.w / 2, b.y + b.h / 2);
    g.scale(pop, pop);
    g.translate(-b.w / 2, -b.h / 2);
    // 바탕 (잉크 테두리)
    g.fillStyle = rgba(C.ink, 0.7);
    rr(g, -3, -3, b.w + 6, b.h + 6, (b.w + 6) / 2);
    g.fill();
    g.save();
    rr(g, 0, 0, b.w, b.h, b.w / 2);
    g.clip();
    const horY = b.h * 0.8;
    const sk = g.createLinearGradient(0, 0, 0, horY);
    sk.addColorStop(0, pal.top);
    sk.addColorStop(0.4, pal.mid);
    sk.addColorStop(1, pal.hor);
    g.fillStyle = sk;
    g.fillRect(0, 0, b.w, horY);
    // 해
    const sr = b.w * 22 / 52 / 2;
    const fr = clamp(V.sunFrac, 0, 1);
    const sy = lerp(horY, b.w / 2, fr);
    g.fillStyle = warn ? rgba(C.warn, blink) : C.sun;
    g.beginPath();
    g.arc(b.w / 2, sy, sr, 0, TAU);
    g.fill();
    g.fillStyle = pal.dune;
    g.fillRect(0, horY, b.w, b.h - horY);
    g.restore();
    if (warn)
    {
        g.strokeStyle = rgba(C.warn, blink);
        g.lineWidth = 3;
        rr(g, -1.5, -1.5, b.w + 3, b.h + 3, (b.w + 3) / 2);
        g.stroke();
    }
    g.restore();
    // 남은 초 — "38초" (숫자 16px · '초' 14px)
    const secs = `${Math.ceil(game.daylight)}`;
    const sc = warn ? 1 + 0.1 * (0.5 + 0.5 * Math.sin(V.t * TAU / 0.5)) : 1;
    const ty = b.y + b.h + 16;
    g.save();
    g.translate(b.x + b.w / 2, ty);
    g.scale(sc, sc);
    const nw = textW(g, secs, 16, 800);
    const uw = textW(g, '초', 14, 700);
    const ph = 24;
    const pw = nw + uw + 2 + ph * 0.9;
    g.fillStyle = rgba(C.ink, 0.7);
    rr(g, -pw / 2, -12, pw, ph, ph / 2);
    g.fill();
    const x0 = -(nw + uw + 2) / 2;
    txt(g, secs, x0, 1, 16, C.text, { align: 'left', weight: 800 });
    txt(g, '초', x0 + nw + 2, 2, 14, C.sub, { align: 'left', weight: 700 });
    g.restore();
}

// 화면 글자 (완벽 · 쿵 · 배너 · 날아가는 +초)
// layer 'event' = 사건 글자 · 불씨 배너 · 구간 배너 (HUD 아래), 'hud' = 해 막대로 날아가는 '+N초' (HUD 위)
export function drawTexts(g, V, layer = 'event')
{
    for (const f of V.texts)
    {
        const u = clamp(f.t / f.life, 0, 1);
        if (layer === 'hud')
        {
            if (f.kind !== 'fly') continue;
            const dl = f.delay ?? 0;
            if (f.t < dl) continue;
            const e = ease.inCubic(clamp((f.t - dl) / (f.life - dl), 0, 1));
            const x = lerp(f.x, f.tx, e);
            const y = lerp(f.y, f.ty, e) - Math.sin(e * Math.PI) * 30;
            // T-44: 합쳐져 숫자가 오르면 0.18초 동안 1.35 → 1 로 튄다
            const bt = f.bumpT === undefined ? 1 : (f.t - f.bumpT) / 0.18;
            const s = bt < 1 ? 1 + 0.35 * (1 - ease.outCubic(clamp(bt, 0, 1))) : 1;
            g.save();
            g.translate(x, y);
            g.scale(s, s);
            txt(g, f.text, 0, 0, f.size ?? 16, f.size !== undefined && f.size > 18 ? C.glow : C.text, { outline: f.size !== undefined && f.size > 18 ? 5 : 4, weight: 800 });
            g.restore();
            continue;
        }
        if (f.evt === true)
        {
            drawEventText(g, V, f, u);
        }
        else if (f.kind === 'banner')
        {
            const tt = f.t;
            let s = 1;
            if (tt < 0.3) s = lerp(0.6, 1, ease.outBack(tt / 0.3));
            const a = tt < 1.2 ? 1 : 1 - (tt - 1.2) / 0.3;
            g.save();
            g.translate(f.x, f.y);
            g.scale(s, s);
            txt(g, f.text, 0, 0, 40, C.gold, { outline: 5, weight: 800, alpha: a });
            if (f.sub !== undefined) txt(g, f.sub, 0, 38, 18, C.text, { outline: 4, weight: 700, alpha: a });
            g.restore();
        }
        else if (f.kind === 'fever')
        {
            drawFeverBanner(g, V, f);
        }
    }
}

// 떠 있는 구간 배너의 화면 상자(제목 40px + 둘째 줄 18px, 외곽 · 여백 포함). 없으면 null (T-36)
function bannerBox(g, V)
{
    const f = V.texts.find((q) => q.kind === 'banner' && q.t < q.life);
    if (f === undefined) return null;
    const w = Math.max(textW(g, f.text, 40, 800), f.sub !== undefined ? textW(g, f.sub, 18, 700) : 0) + 5 + 16;
    const top = f.y - 20 - 5 - 8;
    const bot = f.sub !== undefined ? f.y + 38 + 9 + 5 + 8 : f.y + 20 + 5 + 8;
    return { x0: f.x - w / 2, x1: f.x + w / 2, y0: top, y1: bot };
}

// 불씨 배너 알약 자리 · 크기 (다 들어온 크기 기준 — 들어오는 260ms 동안도 같은 상자)
function feverGeom(g, V, f)
{
    const pc = V.portrait === false;
    const h = pc ? 40 : 36;
    const size = pc ? 22 : 20;
    let y = V.H * (pc ? 0.22 : 0.268);
    const zb = V.texts.find((q) => q.kind === 'banner');
    if (zb !== undefined) y = Math.max(y, zb.y + 38 + 9 + 12 + h / 2);
    const tw = textW(g, f.text, size, 800);
    const gap = 8;
    const ew = textW(g, f.extra, size, 800);
    const w = tw + gap + ew + 32;
    return { y, h, w, size, tw, gap };
}

// 떠 있는 불씨 배너 알약 상자 + 8px (T-40). 없으면 null
function feverBox(g, V)
{
    const f = V.texts.find((q) => q.kind === 'fever' && q.t < q.life);
    if (f === undefined) return null;
    const { y, h, w } = feverGeom(g, V, f);
    return { x0: V.W / 2 - w / 2 - 8, x1: V.W / 2 + w / 2 + 8, y0: y - h / 2 - 8, y1: y + h / 2 + 8 };
}

// 사건 글자 하나 (style.md v2.2 '사건 글자 자리')
function drawEventText(g, V, f, u)
{
    const { W, H } = V;
    const pc = V.portrait === false;
    const r = V.starR;
    const size = f.size;
    const ol = f.outline ?? 4;
    // 상자 크기 (외곽 포함)
    const tw = textW(g, f.text, size, 800);
    const gap = 6;
    const ew = f.extra !== undefined ? textW(g, f.extra, size, 800) + gap : 0;
    const symW = f.kind === 'pop' ? 0 : 28;
    const bw = symW + tw + ew + ol;
    const bh = size + ol;
    const top24 = H * 0.24;
    // 생길 때 자리 — 별 위 r + 30px, 오른쪽 36px(PC 0)
    if (f.bottom === undefined)
    {
        f.cx = f.bx + (pc ? 0 : 36);
        f.bottom = Math.max(f.by - r - 30, top24 + bh);
        f.side = false;
    }
    // 움직임: 튐(pop · push 위로 40px) · 빠짐(120ms 위로 12px)
    let rise = 0;
    let a = 1;
    let s = 1;
    if (f.kind === 'cause')
    {
        const tt = f.t;
        if (tt < 0.2)
        {
            const k = tt / 0.2;
            s = k < 0.6 ? lerp(0.7, 1.15, ease.outQuad(k / 0.6)) : lerp(1.15, 1, (k - 0.6) / 0.4);
        }
        const hold = f.life - 0.25;
        a = tt < hold ? 1 : 1 - (tt - hold) / 0.25;
    }
    else
    {
        rise = 40 * ease.outQuad(u);
        a = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
    }
    if (f.outT !== undefined)
    {
        const k = ease.inQuad(clamp(f.outT / 0.12, 0, 1));
        rise += 12 * k;
        a *= 1 - k;
    }
    a = clamp(a, 0, 1);
    // 매 프레임 비킴 — 별 원 + 10px 과 겹치면 위로 끌어올림, 24% 에 막히면 별 오른쪽
    const sx = V.X(V.star.vx);
    const sy = V.Y(V.star.vy);
    const R = r + 10;
    const hits = (x0, y0, x1, y1) =>
    {
        const nx = clamp(sx, x0, x1);
        const ny = clamp(sy, y0, y1);
        return (nx - sx) * (nx - sx) + (ny - sy) * (ny - sy) < R * R;
    };
    let cx = clamp(f.cx, 12 + bw / 2, W - 12 - bw / 2);
    let cy;
    if (f.side === false)
    {
        let bot = f.bottom - rise;
        if (hits(cx - bw / 2, bot - bh, cx + bw / 2, bot))
        {
            f.bottom = Math.min(f.bottom, sy - r - 30);
            if (f.bottom - bh < top24) f.side = true;
            bot = f.bottom - rise;
        }
        cy = bot - bh / 2;
    }
    if (f.side === true)
    {
        cx = clamp(sx + r + 16 + bw / 2, 12 + bw / 2, W - 12 - bw / 2);
        cy = sy - rise;
    }
    // (T-36 · T-40) 구간 배너 · 불씨 배너 알약(+8px)과 겹치면 글자 상자 위끝 = 배너 아래끝 + 10px.
    // 그 자리가 별 원 + 10px(또는 다른 배너)과 겹치면 별 오른쪽, 그것도 안 되면 별 아래. 매 프레임 검사
    const boxes = [bannerBox(g, V), feverBox(g, V)].filter((b) => b !== null);
    if (boxes.length > 0)
    {
        const overB = (b, x, y) => x - bw / 2 < b.x1 && x + bw / 2 > b.x0 && y - bh / 2 < b.y1 && y + bh / 2 > b.y0;
        const overAny = (x, y) => boxes.some((b) => overB(b, x, y));
        if (overAny(cx, cy))
        {
            const fits = (x, y) => overAny(x, y) === false && hits(x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2) === false;
            const clampX = (x) => clamp(x, 12 + bw / 2, W - 12 - bw / 2);
            const lowest = Math.max(...boxes.filter((b) => overB(b, cx, cy)).map((b) => b.y1));
            const cands = [
                [cx, lowest + 10 + bh / 2],
                [cx, Math.max(...boxes.map((b) => b.y1)) + 10 + bh / 2],
                [clampX(sx + r + 16 + bw / 2), sy],
                [cx, sy + r + 16 + bh / 2],
            ];
            const pick = cands.find(([x, y]) => fits(x, y)) ?? cands[2];
            cx = pick[0];
            cy = pick[1];
        }
    }
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    const x0 = -bw / 2 + ol / 2;
    if (f.kind !== 'pop')
    {
        g.globalAlpha = a;
        if (f.kind === 'push') pushDot(g, x0 + 10, 0);
        else if (f.sym === 'down') causeDown(g, x0 + 10, 0, f.color);
        else causeArrow(g, x0 + 10, 0, f.color);
        g.globalAlpha = 1;
    }
    txt(g, f.text, x0 + symW, 0, size, f.color, { align: 'left', outline: ol, weight: 800, alpha: a });
    if (f.extra !== undefined)
    {
        txt(g, f.extra, x0 + symW + tw + gap, 0, size, C.xn, { align: 'left', outline: ol, weight: 800, alpha: a });
    }
    g.restore();
}

// 불씨 배너 '불씨 달리기 x2' — 화면 고정 잉크 알약 (들어옴 260ms · 유지 1100ms · 나감 180ms)
function drawFeverBanner(g, V, f)
{
    const { y, h, w, size, tw, gap } = feverGeom(g, V, f);
    const tt = f.t;
    let s = 1;
    let a = 1;
    if (tt < 0.26) s = lerp(0.6, 1, ease.outBack(tt / 0.26));
    else if (tt > 1.36) a = clamp(1 - (tt - 1.36) / 0.18, 0, 1);
    g.save();
    g.translate(V.W / 2, y);
    g.scale(s, s);
    g.globalAlpha = a;
    g.fillStyle = rgba(C.ink, 0.85);
    rr(g, -w / 2, -h / 2, w, h, h / 2);
    g.fill();
    g.globalAlpha = 1;
    txt(g, f.text, -w / 2 + 16, 1, size, C.gold, { align: 'left', weight: 800, alpha: a });
    txt(g, f.extra, -w / 2 + 16 + tw + gap, 1, size, C.xn, { align: 'left', weight: 800, alpha: a });
    g.restore();
}

// '마루에서 꾹!' 옆 ↓ (선 3px · 길이 16px + 화살촉, 잉크 받침)
function causeDown(g, x, y, col)
{
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [lw, c] of [[7, C.ink], [3, col]])
    {
        g.strokeStyle = c;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x, y - 8);
        g.lineTo(x, y + 7);
        g.moveTo(x - 5, y + 2);
        g.lineTo(x, y + 7);
        g.lineTo(x + 5, y + 2);
        g.stroke();
    }
    g.lineCap = 'butt';
}

// '오르막!' 옆 ↗ (선 3px · 길이 16px + 화살촉, 잉크 받침)
function causeArrow(g, x, y, col)
{
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [lw, c] of [[7, C.ink], [3, col]])
    {
        g.strokeStyle = c;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x - 6, y + 6);
        g.lineTo(x + 5, y - 5);
        g.moveTo(x - 1, y - 6);
        g.lineTo(x + 5, y - 5);
        g.lineTo(x + 6, y + 1);
        g.stroke();
    }
    g.lineCap = 'butt';
}

// '눌러!' 옆 작은 '누르면' 점 (반지름 6px 금 원 + ▼)
function pushDot(g, x, y)
{
    g.fillStyle = C.gold;
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, 6, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = C.ink;
    g.beginPath();
    g.moveTo(x - 3.3, y - 2.3);
    g.lineTo(x + 3.3, y - 2.3);
    g.lineTo(x, y + 2.6);
    g.closePath();
    g.fill();
}

// ── 시작 ─────────────────────────────────────────
export function drawTitle(g, V)
{
    const { W, H, S } = V;
    const L = layout(V);
    const pcT = V.portrait === false;
    // (T-42) PC 제목 44px 굵게 + 잉크 외곽 6px, 폰은 그대로
    txt(g, '해넘이 모래별', W / 2, H * 0.2, pcT ? 44 : 32, C.text, { outline: pcT ? 6 : 4, weight: 800 });

    // 맥박 원
    const cx = W / 2;
    const cy = H * 0.64;
    const R = S * 0.15;
    const per = 1.1;
    const ph = (V.t % per) / per;
    const s = 1 + 0.15 * ease.inOutSine(ph < 0.5 ? ph * 2 : 2 - ph * 2);
    // (T-42) 원판 = 잉크 α 0.72 (뒤 언덕 선이 비치지 않게), 테두리 흰 3px(PC 4px)
    // 밑에 하늘색 불투명 받침을 먼저 깔아 언덕 선이 원판 안으로 비치지 않게 한다 (색은 하늘 위 잉크 α 0.72 그대로)
    g.beginPath();
    g.arc(cx, cy, R * s, 0, TAU);
    g.fillStyle = (V.palShown ?? V.pal).mid;
    g.fill();
    g.fillStyle = rgba(C.ink, 0.72);
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = pcT ? 8 : 6;
    g.stroke();
    g.strokeStyle = C.text;
    g.lineWidth = pcT ? 4 : 3;
    g.stroke();
    // 퍼지는 고리 #fff8ec α 0.35 → 0
    g.strokeStyle = rgba(C.text, 0.35 * (1 - ph));
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, R * (1 + ph * 0.6), 0, TAU);
    g.stroke();
    // 누르는 점
    const press = ph < 0.5 ? ease.outQuad(ph * 2) : 1 - ease.outQuad((ph - 0.5) * 2);
    const dr = S * 0.05;
    g.fillStyle = C.gold;
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(cx, cy + press * dr * 0.3, dr * (1 + press * 0.15), dr * (1 - press * 0.15), 0, 0, TAU);
    g.fill();
    g.stroke();

    // 안내 한 줄 (v1.1): 맥박 원 아래 16px, 잉크 알약 높이 32
    const iy = cy + R * 1.15 + 16;
    pillText(g, '누르면 무겁게 · 내리막에 눌러 앉기', W / 2, iy, 32, 16, C.text, 700);
    if (V.pc)
    {
        pillText(g, '스페이스 · 클릭을 누르고 있기', W / 2, iy + 32 + 10, 28, 14, C.sub, 600);
    }
    const by = Math.min(H - 44, Math.max(H * 0.82 - 14, iy + 32 + (V.pc ? 38 : 0) + 12));
    pillText(g, `최고 ${fmt(V.best)}`, W / 2, by, 30, 16, C.text, 700);
    roundBtn(g, L.mute, 'mute');
}

// ── 일시정지 ─────────────────────────────────────
export function drawPaused(g, V)
{
    const { W, H } = V;
    const b = buttons(V);
    g.fillStyle = rgba(C.ink, 0.72);
    g.fillRect(0, 0, W, H);
    txt(g, '쉬는 중', W / 2, b.resume.y - 16 - 14, 22, C.text, { weight: 700 });
    mainBtn(g, b.resume, '계속');
    subBtn(g, b.restart, '처음부터');
    roundBtn(g, b.pmute, 'mute');
}

// ── 끝 ───────────────────────────────────────────
export function drawOver(g, V)
{
    const { H } = V;
    const game = V.game;
    const t = V.overT - 1;               // 1초 식음 뒤
    if (t < 0) return;
    const P = overPanel(V);
    // 깊이: 세계 → 어둠 막(0 → 0.35, 300ms) → 불투명 패널 → 버튼
    g.fillStyle = rgba(C.overDim, 0.35 * clamp(t / 0.3, 0, 1));
    g.fillRect(0, 0, V.W, H);
    const up = t < 0.3 ? ease.outBack(t / 0.3) : 1;
    const oy = (1 - up) * (H - P.y);
    g.save();
    g.translate(0, oy);
    g.fillStyle = C.ink;
    rr(g, P.x, P.y, P.w, P.h, 20);
    g.fill();
    g.strokeStyle = C.panelEdge;
    g.lineWidth = 2;
    g.stroke();
    const cx = P.x + P.w / 2;
    let y = P.y + 34;
    txt(g, '해가 졌다', cx, y, 20, C.sub, { weight: 600 });
    y += 50;
    const shown = Math.floor(game.score) * ease.outCubic(clamp(t / 0.3, 0, 1));
    txt(g, fmt(shown), cx, y, 44, C.text, { weight: 800 });
    y += 42;
    if (V.newBest)
    {
        const s = 1 + 0.04 * (1 + Math.sin(V.t * TAU / 1.1));
        g.save();
        g.translate(cx, y);
        g.scale(s, s);
        g.fillStyle = C.gold;
        rr(g, -48, -14, 96, 28, 14);
        g.fill();
        txt(g, '새 기록', 0, 1, 16, C.ink, { weight: 800 });
        g.restore();
    }
    y += 36;
    const rows = [
        ['거리', `${fmt(game.distance)} m`],
        ['도달 구간', `${game.zone}`],
        ['최고 연속 완벽', `${game.bestStreak}`],
        ['최고 점수', fmt(V.best)],
    ];
    const lx = P.x + 36;
    const rx = P.x + P.w - 36;
    for (const [k, v] of rows)
    {
        txt(g, k, lx, y, 16, C.sub, { align: 'left', weight: 500 });
        txt(g, v, rx, y, 16, C.text, { align: 'right', weight: 700 });
        y += 30;
    }
    y += 12;
    txt(g, goalLine(game), cx, y, 14, C.sub, { weight: 500 });
    g.restore();

    const b = buttons(V).again;
    const gt = clamp((V.overT - 1) / DATA.graceTime, 0, 1);
    const since = V.overT - 1 - DATA.graceTime;
    const scale = since >= 0 && since < 0.12 ? lerp(1.06, 1, since / 0.12) : 1;
    g.save();
    g.translate(0, oy);
    mainBtn(g, b, '한 번 더', { alpha: gt < 1 ? 0.4 : 1, scale, fill: gt });
    g.restore();
}

function goalLine(game)
{
    if (game.bestStreak < DATA.feverStreak) return `다음 목표: 완벽 ${DATA.feverStreak}연속으로 불씨 달리기`;
    if (game.zone < DATA.zones.length) return `다음 목표: 구간 ${game.zone + 1} 까지 가기`;
    return `다음 목표: 완벽 ${game.bestStreak + 1}연속`;
}
