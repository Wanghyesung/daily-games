// 기능 : 해넘이 모래별 규칙 코어 (R1~R15) — 순수 JS. DOM · window · Phaser · Math.random 없음.
//   createGame(seed, DATA) → state
//   step(state, dt, input{press}) → events[]   (dt 는 DATA.fixedDt 로 쪼개 돈다 — 남은 몫은 다음 호출로 넘긴다)
//   groundY(state, x) · groundSlope(state, x) · slopeKind(state, x) (v1.1)
//   predictLanding(state, press) → { x, y, slopeKind, quality, t } | null (v1.1 R5-예고)
// 좌표: x 오른쪽 +, y 위쪽 +. (x, y) 는 별의 중심이고 지면에 있으면 y = groundY(x).
import { initTerrain, ensureTerrain, groundY, groundSlope, zoneInfo, capOf } from './terrain.js';

export { groundY, groundSlope, zoneInfo, capOf };

const DEG = 180 / Math.PI;
import { airStep, inSpan, clampSpeed, gravOf as physGrav } from './physics.js';

const PROBE_MAX_STEPS = 240; // R3 궤적 미리보기 안전 상한 (계산 횟수 — 게임 숫자 아님)

export function createGame(seed, DATA)
{
    const s = {
        DATA,
        seed: seed >>> 0,
        t: 0,
        x: 0,
        y: 0,
        vx: DATA.minSpeed,
        vy: 0,
        grounded: true,
        pressing: false,
        airTime: 0,
        daylight: DATA.daylightStart,
        zone: 1,               // 지금 달리는 구간 번호 (1부터). DATA.zones 번호는 zoneInfo(DATA, zone).idx
        zoneStartX: 0,
        distance: 0,
        score: 0,
        streak: 0,
        fever: 0,
        perfectCount: 0,
        bestStreak: 0,
        landCount: { perfect: 0, ok: 0, thud: 0 },
        dustCount: 0,
        dustLines: 0,
        blockedTakeoffs: 0,    // (v1.3 R3) 막힌 이륙 수 — 뜬 직후 predictLanding(s, true).quality === 'thud'
        airBlocked: false,     // (v1.3 R3) 지금 공중이 막힌 이륙에서 시작했나 (land.blocked)
        warned: false,
        alive: true,
        events: [],
        _acc: 0,
    };
    initTerrain(s, DATA);
    s.y = groundY(s, s.x);
    return s;
}

function mulOf(s)
{
    return s.fever > 0 ? s.DATA.feverMul : 1;
}

function gravOf(s, press)
{
    return physGrav(s.DATA, press);
}

// R3: 지금 속도로 던진 궤적이 지형보다 liftEps 이상 위로 벌어지면 뜬다
function shouldLift(s, vx, vy, g, dt)
{
    let px = s.x;
    let py = s.y;
    let pvy = vy;
    for (let i = 0; i < PROBE_MAX_STEPS; ++i)
    {
        pvy -= g * dt;
        px += vx * dt;
        py += pvy * dt;
        const gap = py - groundY(s, px);
        if (gap < 0) return false;
        if (gap >= s.DATA.liftEps) return true;
    }
    return false;
}

function endFever(s, ev)
{
    if (s.fever > 0)
    {
        s.fever = 0;
        ev.push({ type: 'feverEnd' });
    }
}

// 경사 종류 (v1.1): θ ≤ −flatSlope → 'down', θ ≥ +flatSlope → 'up', 그 사이 'flat'
export function slopeKind(s, x)
{
    const th = Math.atan(groundSlope(s, x)) * DEG;
    const f = s.DATA.flatSlope;
    if (th <= -f) return 'down';
    if (th >= f) return 'up';
    return 'flat';
}

// R5 판정 — land() 와 predictLanding() 이 같이 쓰는 하나뿐인 판정 함수.
// (x 는 닿은 자리, vx · vy 는 닿기 직전 속도, airTime 은 그때까지 공중 시간)
export function judgeLanding(s, x, vx, vy, airTime, press)
{
    const D = s.DATA;
    const th = Math.atan(groundSlope(s, x));
    const kind = slopeKind(s, x);
    const angleDiff = Math.abs(Math.atan2(vy, vx) - th) * DEG;
    let quality;
    if (airTime < D.minAirTime) quality = 'none';
    else if (kind === 'down' && press === true) quality = 'perfect';
    else if (kind === 'down' || kind === 'flat' || angleDiff <= D.okAngle) quality = 'ok';
    else quality = 'thud';
    return { quality, slopeKind: kind, angleDiff, th };
}

// R5 착지
function land(s, ev, press)
{
    const D = s.DATA;
    const gy = groundY(s, s.x);
    const sp = Math.hypot(s.vx, s.vy);
    const j = judgeLanding(s, s.x, s.vx, s.vy, s.airTime, press);
    const th = j.th;
    const info = { type: 'land', quality: j.quality, angleDiff: j.angleDiff, slopeKind: j.slopeKind, pressed: press, blocked: s.airBlocked === true, time: 0, x: s.x };
    s.airBlocked = false;
    let ns;
    if (j.quality === 'none')
    {
        ns = Math.max(0, s.vx * Math.cos(th) + s.vy * Math.sin(th)); // 판정 없음 — 경사 방향 성분만, streak 유지
    }
    else if (j.quality === 'perfect')
    {
        ns = sp + D.perfectBoost;
        s.streak += 1;
        s.perfectCount += 1;
        s.landCount.perfect += 1;
        s.bestStreak = Math.max(s.bestStreak, s.streak);
        s.score += D.perfectScore * mulOf(s);
        info.streak = s.streak;
        // R6 (v1.3): 이미 불씨 중인 완벽 착지는 해를 돌려준다 (불씨를 켜는 착지는 제외)
        if (s.fever > 0)
        {
            const before = s.daylight;
            s.daylight = Math.min(D.daylightMax, s.daylight + (D.feverPerfectTime ?? 0));
            info.time = Math.max(0, s.daylight - before);
        }
        ev.push(info);
        if (s.fever > 0)
        {
            s.fever = D.feverTime;
        }
        else if (s.streak >= D.feverStreak)
        {
            s.fever = D.feverTime;
            ev.push({ type: 'feverStart' });
        }
    }
    else if (j.quality === 'ok')
    {
        ns = sp * D.okMul;
        s.streak = 0;
        s.landCount.ok += 1;
        ev.push(info);
    }
    else
    {
        ns = Math.min(sp, Math.max(sp * D.thudMul, D.thudFloor));
        s.streak = 0;
        s.landCount.thud += 1;
        ev.push(info);
        endFever(s, ev);
    }
    const minS = s.fever > 0 ? D.feverMinSpeed : D.minSpeed;
    ns = Math.min(capOf(D, s.zone), Math.max(minS, ns));   // R2 (v1.4) 지금 구간 상한 — minS 가 더 커도 상한을 따른다
    s.y = gy;
    s.vx = ns * Math.cos(th);
    s.vy = ns * Math.sin(th);
    s.grounded = true;
    s.airTime = 0;
}

// R5-예고: 지금부터 press 를 그대로 두면 닿을 곳. step 과 같은 공중 물리 · 같은 판정 함수.
// state 는 바꾸지 않는다(지형 탐색 캐시 _ki 도 되돌린다). 지면이면 · previewMax 초 안에 못 닿으면 null.
export function predictLanding(s, press)
{
    if (s.grounded === true || s.alive === false)
    {
        return null;
    }
    const D = s.DATA;
    const p = press === true;
    const dt = D.fixedDt;
    const n = Math.ceil(D.previewMax / dt - 1e-9);
    const ki = s._ki;
    const b = { x: s.x, y: s.y, vx: s.vx, vy: s.vy };
    const zt = zoneTracker(s);
    zt.pass(b);   // step 안(R3 이륙 판정)에서 불리면 이번 스텝의 R8 이 아직 안 돌았다 — 먼저 맞춘다. 스텝 사이에선 아무것도 안 함
    let air = s.airTime;
    let out = null;
    for (let i = 1; i <= n; ++i)
    {
        airStep(D, s.updrafts, b, p, dt, zt.cap);
        air += dt;
        const gy = groundY(s, b.x);
        if (b.y <= gy)
        {
            // land() 와 같이 '이번 걸음 뒤' 속도 · 자리로 판정한다
            const j = judgeLanding(s, b.x, b.vx, b.vy, air, p);
            out = { x: b.x, y: gy, slopeKind: j.slopeKind, quality: j.quality, t: i * dt };
            break;
        }
        zt.pass(b);   // step 의 R8 과 같은 자리 — 돌탑 x 를 넘으면 그 뒤는 다음 구간 상한
    }
    s._ki = ki;
    return out;
}

// R2 · R5-예고 (v1.4): 따라가는 동안 구간 번호 · 상한을 step 의 R8 과 같게 옮긴다 (state 는 안 바꿈).
// pass(b): b.x 가 지금 구간 돌탑 x 이상이면 한 구간 넘기고 새 상한으로 깎는다(한 걸음에 한 구간 — step 과 같음).
export function zoneTracker(s)
{
    const D = s.DATA;
    const t = {
        zone: s.zone,
        cap: capOf(D, s.zone),
        pass(b)
        {
            const cur = s.zoneList.find((z) => z.n === t.zone);
            if (cur !== undefined && b.x >= cur.x1)
            {
                t.zone += 1;
                t.cap = capOf(D, t.zone);
                clampSpeed(b, t.cap);
            }
        },
    };
    return t;
}

function sub(s, dt, press, ev)
{
    const D = s.DATA;
    const g = gravOf(s, press);
    const cap = capOf(D, s.zone);   // R2 (v1.4) 지금 구간 상한
    const x0 = s.x;
    let takeoffEv = null;

    if (s.grounded === true)
    {
        // R2 지면 미끄럼
        const th = Math.atan(groundSlope(s, s.x));
        let sp = Math.hypot(s.vx, s.vy);
        sp += -g * Math.sin(th) * dt;
        // R11 수렁
        const mire = inSpan(s.mires, s.x);
        if (mire !== null)
        {
            sp *= Math.max(0, 1 - D.mireDrag * dt);
            if (mire.entered === false)
            {
                mire.entered = true;
                ev.push({ type: 'mireEnter' });
            }
        }
        const minS = s.fever > 0 ? D.feverMinSpeed : D.minSpeed;
        sp = Math.min(cap, Math.max(minS, sp));
        const vx = sp * Math.cos(th);
        const vy = sp * Math.sin(th);
        // R3 이륙 (누르면 붙는다)
        if (press === false && shouldLift(s, vx, vy, g, dt) === true)
        {
            s.grounded = false;
            s.airTime = 0;
            s.vx = vx;
            s.vy = vy;
            takeoffEv = { type: 'takeoff', speed: sp, pressQuality: null };
            ev.push(takeoffEv);
        }
        else
        {
            s.x += vx * dt;
            s.y = groundY(s, s.x);
            const th2 = Math.atan(groundSlope(s, s.x));
            s.vx = sp * Math.cos(th2);
            s.vy = sp * Math.sin(th2);
        }
    }

    if (s.grounded === false)
    {
        // R4 공중 · R12 상승기류 (physics.airStep — 예고와 같은 물리)
        const up = airStep(D, s.updrafts, s, press, dt, cap);
        if (up !== null && up.entered === false)
        {
            up.entered = true;
            ev.push({ type: 'updraft' });
        }
        s.airTime += dt;
        if (s.y <= groundY(s, s.x))
        {
            land(s, ev, press);
        }
        else if (takeoffEv !== null)
        {
            // R3 (v1.3): 뜬 그 스텝 뒤 '지금 누르면' 판정 — 'thud' 면 막힌 이륙
            const pl = predictLanding(s, true);
            takeoffEv.pressQuality = pl === null ? null : pl.quality;
            if (takeoffEv.pressQuality === 'thud')
            {
                s.airBlocked = true;
                s.blockedTakeoffs += 1;
            }
        }
    }

    // R13 거리 점수
    const dx = s.x - x0;
    s.distance = s.x;
    s.score += dx * D.distScore * mulOf(s);

    // R10 별가루 (줄 — 한 줄을 다 주우면 dustLine)
    const r2 = D.dustRadius * D.dustRadius;
    for (const d of s.dust)
    {
        if (d.taken === false && (d.x - s.x) * (d.x - s.x) + (d.y - s.y) * (d.y - s.y) <= r2)
        {
            d.taken = true;
            s.dustCount += 1;
            s.score += D.dustScore * mulOf(s);
            s.daylight = Math.min(D.daylightMax, s.daylight + D.dustTime);
            let got = 0;
            for (const q of s.dust)
            {
                if (q.line === d.line && q.taken === true) ++got;
            }
            ev.push({ type: 'dust', x: d.x, y: d.y, line: d.line, index: d.index, got, of: d.lineSize });
            if (got >= d.lineSize)
            {
                s.dustLines += 1;
                // R10 (v1.3): 줄 완성 보너스 — 해 dustLineTime (상한) · 점수 dustLineScore × 배율
                const before = s.daylight;
                s.daylight = Math.min(D.daylightMax, s.daylight + (D.dustLineTime ?? 0));
                s.score += (D.dustLineScore ?? 0) * mulOf(s);
                ev.push({ type: 'dustLine', line: d.line, x: d.x, y: d.y, count: d.lineSize, time: Math.max(0, s.daylight - before) });
            }
        }
    }

    // R8 돌탑
    const cur = s.zoneList.find((z) => z.n === s.zone);
    if (cur !== undefined && s.x >= cur.x1)
    {
        const bonus = cur.loops > 0 ? s.DATA.zones[cur.idx].timeBonus * Math.pow(D.loopTimeMul, cur.loops) : s.DATA.zones[cur.idx].timeBonus;
        s.daylight = Math.min(D.daylightMax, s.daylight + bonus);
        s.score += D.zoneScore * mulOf(s);
        ev.push({ type: 'zoneClear', zone: s.zone, bonus });
        s.zone += 1;
        s.zoneStartX = cur.x1;
        // R2 (v1.4): 돌탑을 지나는 이 스텝부터 다음 구간 상한 — 내려가면 방향 그대로 크기만 깎는다
        clampSpeed(s, capOf(D, s.zone));
    }

    // R6 피버 시간
    if (s.fever > 0)
    {
        s.fever -= dt;
        if (s.fever <= 0)
        {
            s.fever = 0;
            ev.push({ type: 'feverEnd' });
        }
    }

    // R7 · R14 해
    s.t += dt;
    if (s.t > D.graceTime)
    {
        s.daylight -= dt;
    }
    if (s.warned === false && s.daylight < D.duskWarn)
    {
        s.warned = true;
        ev.push({ type: 'duskWarn' });
    }
    if (s.daylight <= 0)
    {
        s.daylight = 0;
        s.alive = false;
        ev.push({ type: 'gameOver' });
    }
    ensureTerrain(s, D);
}

export function step(s, dt, input = {})
{
    const ev = [];
    s.events = ev;
    if (s.alive === false)
    {
        return ev;
    }
    const press = input.press === true;
    s.pressing = press;
    const fd = s.DATA.fixedDt;
    s._acc += dt;
    while (s._acc >= fd - 1e-9 && s.alive === true)
    {
        s._acc -= fd;
        sub(s, fd, press, ev);
    }
    if (s._acc < 0) s._acc = 0;
    return ev;
}

// 지금 구간 정보 (그리기 · 시뮬용)
export function currentZone(s)
{
    return s.zoneList.find((z) => z.n === s.zone) ?? s.zoneList[0];
}
