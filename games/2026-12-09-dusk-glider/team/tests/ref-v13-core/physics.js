// 기능 : 공중 한 걸음 (R1 · R4 · R12 · maxSpeed) — step · predictLanding(R5-예고) · 별가루 줄(R10) 이 같이 쓴다.
// 순수 JS. b = { x, y, vx, vy } 를 그 자리에서 바꾼다. 기류 기둥 안이었으면 그 기둥을 돌려준다(아니면 null).
export function inSpan(list, x)
{
    for (const r of list)
    {
        if (x >= r.x0 && x <= r.x1) return r;
    }
    return null;
}

// R1 (v1.3): 지면 누름 = gravity × heavyMul, 공중 누름 = gravity × diveMul (없으면 heavyMul), 뗌 = gravity
export function gravOf(D, press, air = false)
{
    if (press !== true) return D.gravity;
    return D.gravity * (air === true ? (D.diveMul ?? D.heavyMul) : D.heavyMul);
}

export function airStep(D, updrafts, b, press, dt)
{
    b.vy -= gravOf(D, press, true) * dt;
    b.vx *= Math.max(0, 1 - D.airDrag * dt);
    const up = press === true ? null : inSpan(updrafts, b.x);
    if (up !== null)
    {
        b.vy += D.updraftAccel * dt;
    }
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > D.maxSpeed)
    {
        const k = D.maxSpeed / sp;
        b.vx *= k;
        b.vy *= k;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    return up;
}
