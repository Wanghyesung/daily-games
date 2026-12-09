// 기능 : 입자 · 고리 · 빛기둥 — 위치는 세계 좌표(m), 속도는 화면 px/s 로 받아 만들 때 배율 k 로 바꾼다
//   style.md '움직임 원칙': 입자는 중력 + 감속, 최대 700ms, 한 화면 160개 상한(넘으면 오래된 것부터 버린다)
import { rgba } from './look.js';

const MAX_PARTS = 160;
const MAX_LIFE = 0.7;

export function makeFx()
{
    return { parts: [], rings: [], beams: [] };
}

export function clearFx(fx)
{
    fx.parts.length = 0;
    fx.rings.length = 0;
    fx.beams.length = 0;
}

// o: { x, y, speed[px/s] | [lo,hi], angle | [lo,hi] (라디안, 화면 기준 0 = 오른쪽, -π/2 = 위), life, r | [lo,hi], color | [..], shape, grav[px/s²], drag, grow }
//   k = 가로 배율(px/m) 또는 { x, y } (세로는 yExag 가 곱해진 배율 — 화면에서 같은 px 속도로 보이게)
export function burst(fx, k, n, o)
{
    const pick = (v) => (Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v);
    const kx = typeof k === 'number' ? k : k.x;
    const ky = typeof k === 'number' ? k : k.y;
    for (let i = 0; i < n; ++i)
    {
        const sp = pick(o.speed ?? 0);
        const an = o.angles !== undefined ? o.angles[i % o.angles.length] : pick(o.angle ?? [0, Math.PI * 2]);
        const color = Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : o.color;
        fx.parts.push({
            x: o.x,
            y: o.y,
            vx: Math.cos(an) * sp / kx,
            vy: -Math.sin(an) * sp / ky, // 화면 각도(아래 +) → 세계(위 +)
            g: (o.grav ?? 400) / ky,
            drag: o.drag ?? 2,
            life: Math.min(MAX_LIFE, pick(o.life ?? 0.4)),
            t: 0,
            r: pick(o.r ?? 2),
            grow: o.grow ?? 0,
            color,
            alpha: o.alpha ?? 1,
            shape: o.shape ?? 'c',
            rot: Math.random() * Math.PI * 2,
        });
    }
    if (fx.parts.length > MAX_PARTS) fx.parts.splice(0, fx.parts.length - MAX_PARTS);
}

export function ring(fx, o)
{
    fx.rings.push({ t: 0, ...o });
}

export function beam(fx, o)
{
    fx.beams.push({ t: 0, ...o });
}

export function updateFx(fx, dt)
{
    for (const p of fx.parts)
    {
        p.t += dt;
        const d = Math.max(0, 1 - p.drag * dt);
        p.vx *= d;
        p.vy = p.vy * d - p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += dt * 6;
    }
    fx.parts = fx.parts.filter((p) => p.t < p.life);
    for (const r of fx.rings) r.t += dt;
    fx.rings = fx.rings.filter((r) => r.t < r.life);
    for (const b of fx.beams) b.t += dt;
    fx.beams = fx.beams.filter((b) => b.t < b.life);
}

export function drawParts(g, fx, X, Y)
{
    for (const p of fx.parts)
    {
        const u = p.t / p.life;
        const a = p.alpha * (u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5);
        const r = p.r + p.grow * u;
        const x = X(p.x);
        const y = Y(p.y);
        g.fillStyle = rgba(p.color, Math.max(0, a));
        if (p.shape === 'tri')
        {
            g.save();
            g.translate(x, y);
            g.rotate(p.rot);
            g.beginPath();
            g.moveTo(r, 0);
            g.lineTo(-r * 0.6, r * 0.8);
            g.lineTo(-r * 0.6, -r * 0.8);
            g.closePath();
            g.fill();
            g.restore();
        }
        else
        {
            g.beginPath();
            g.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
            g.fill();
        }
    }
}

export function drawRings(g, fx, X, Y)
{
    for (const r of fx.rings)
    {
        const u = r.t / r.life;
        const rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
        g.strokeStyle = rgba(r.color, r.alpha * (1 - u));
        g.lineWidth = r.width ?? 2;
        g.beginPath();
        if (r.half === true)
        {
            g.arc(X(r.x), Y(r.y), rad, r.angle + Math.PI / 2, r.angle + Math.PI * 1.5);
        }
        else
        {
            g.arc(X(r.x), Y(r.y), rad, 0, Math.PI * 2);
        }
        g.stroke();
    }
}
