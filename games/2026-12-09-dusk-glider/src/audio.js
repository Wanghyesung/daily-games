// 기능 : WebAudio 효과음 — team/style.md '소리 느낌' 표대로 합성한다. 첫 터치 뒤에 켜고, 음소거는 localStorage 에 둔다
//   마스터 gain 0.6 + DynamicsCompressor. 같은 소리가 60ms 안에 겹치면 하나만 낸다.
const MUTE_KEY = '2026-12-09-dusk-glider:mute';
const MASTER = 0.6;
const DEDUP = 0.06;

let ctx = null;
let master = null;
let noiseBuf = null;
let wind = null;            // { src, bp, gain }
let muted = false;
const lastPlay = new Map();
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { muted = false; }

export function unlockAudio()
{
    if (ctx === null)
    {
        const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (AC === undefined) return;
        ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        master = ctx.createGain();
        master.gain.value = muted ? 0 : MASTER;
        master.connect(comp);
        comp.connect(ctx.destination);
        const n = ctx.sampleRate * 2;
        noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        let s = 12345;
        for (let i = 0; i < n; ++i)
        {
            s = (s * 1103515245 + 12345) & 0x7fffffff;
            d[i] = s / 0x7fffffff * 2 - 1;
        }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function isMuted() { return muted; }

export function toggleMute()
{
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* 저장 못 해도 된다 */ }
    if (master !== null)
    {
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(master.gain.value, t);
        master.gain.linearRampToValueAtTime(muted ? 0 : MASTER, t + 0.08);
    }
    return muted;
}

export function suspendAudio(on)
{
    if (ctx === null) return;
    if (on) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
}

function ready(name)
{
    if (ctx === null || muted || ctx.state !== 'running') return false;
    if (name !== undefined)
    {
        const prev = lastPlay.get(name) ?? -1;
        if (ctx.currentTime - prev < DEDUP) return false;
        lastPlay.set(name, ctx.currentTime);
    }
    return true;
}

function env(gainNode, t0, vol, dur, attack = 0.005)
{
    gainNode.gain.setValueAtTime(0.0001, t0);
    gainNode.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

function tone(freq, dur, { type = 'sine', vol = 0.3, to = null, delay = 0, lp = null, out = master } = {})
{
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const gn = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    env(gn, t0, vol, dur);
    let head = o;
    if (lp !== null)
    {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = lp;
        o.connect(f);
        head = f;
    }
    head.connect(gn);
    gn.connect(out);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
    return o;
}

function noise(dur, { vol = 0.25, type = 'lowpass', freq = 1200, to = null, q = 0.8, delay = 0 } = {})
{
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t0);
    if (to !== null) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const gn = ctx.createGain();
    env(gn, t0, vol, dur);
    src.connect(f);
    f.connect(gn);
    gn.connect(master);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + dur + 0.03);
    return gn;
}

const NOTE = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5 };

export const sfx = {
    press: () => { if (ready('press')) tone(110, 0.08, { vol: 0.22, to: 90, lp: 600 }); },
    takeoff: () =>
    {
        if (ready('takeoff') === false) return;
        tone(300, 0.22, { vol: 0.18, to: 900 });
        noise(0.22, { type: 'bandpass', freq: 800, to: 2000, vol: 0.12 });
    },
    perfect: (streak) =>
    {
        if (ready('perfect') === false) return;
        const f = 880 * Math.pow(2, Math.min(streak, 12) / 12);
        tone(f, 0.4, { type: 'triangle', vol: 0.28 });
        tone(f * 2.76, 0.3, { vol: 0.28 * 0.3 });
    },
    ok: () =>
    {
        if (ready('ok') === false) return;
        noise(0.07, { freq: 900, vol: 0.18 });
        tone(140, 0.07, { vol: 0.18 });
    },
    thud: () =>
    {
        if (ready('thud') === false) return;
        tone(80, 0.22, { vol: 0.35, to: 45 });
        noise(0.15, { freq: 400, vol: 0.35 });
        tone(300, 0.15, { vol: 0.2, to: 180, delay: 0.22 });
    },
    feverStart: () =>
    {
        if (ready('feverStart') === false) return;
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) => tone(f, i === 3 ? 0.36 : 0.12, { type: 'triangle', vol: 0.25, delay: i * 0.06 }));
        noise(0.3, { type: 'highpass', freq: 6000, vol: 0.12, delay: 0.12 });
    },
    feverEnd: () =>
    {
        if (ready('feverEnd') === false) return;
        [NOTE.G5, NOTE.E5, NOTE.C5].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.18, delay: i * 0.08, lp: 2000 }));
    },
    // 줄 안 순번마다 반음 2개씩 올림 (최대 +12)
    dust: (index = 0) =>
    {
        if (ready('dust') === false) return;
        const m = Math.pow(2, Math.min(12, Math.max(0, index) * 2) / 12);
        tone(1568 * m, 0.18, { vol: 0.2 });
        tone(2093 * m, 0.18, { vol: 0.14 });
    },
    dustLine: () =>
    {
        if (ready('dustLine') === false) return;
        [1318.5, 1568, 1975.5, 2637].forEach((f, i) => tone(f, i === 3 ? 0.2 : 0.06, { type: 'triangle', vol: 0.22, delay: 0.05 * i }));
        noise(0.2, { type: 'highpass', freq: 6000, vol: 0.12, delay: 0.1 });
    },
    // (v1.3) 해를 돌려받음 — 종소리 뒤 작은 반짝임
    timeBack: () =>
    {
        if (ready('timeBack') === false) return;
        tone(2637, 0.14, { type: 'triangle', vol: 0.12, delay: 0.09 });
        noise(0.08, { type: 'highpass', freq: 7000, vol: 0.07, delay: 0.1 });
    },
    // 예고 점이 금색으로 바뀜 — 아주 작은 틱 (200ms 안에 한 번)
    tick: () =>
    {
        if (ctx === null || muted || ctx.state !== 'running') return;
        const prev = lastPlay.get('tick') ?? -1;
        if (ctx.currentTime - prev < 0.2) return;
        lastPlay.set('tick', ctx.currentTime);
        const t0 = ctx.currentTime;
        const o = ctx.createOscillator();
        const gn = ctx.createGain();
        o.frequency.value = 2400;
        env(gn, t0, 0.08, 0.03, 0.002);
        o.connect(gn);
        gn.connect(master);
        o.start(t0);
        o.stop(t0 + 0.05);
    },
    zoneClear: () =>
    {
        if (ready('zoneClear') === false) return;
        tone(NOTE.C5, 0.13, { type: 'square', vol: 0.22, lp: 2500 });
        tone(NOTE.E5, 0.13, { type: 'square', vol: 0.22, lp: 2500, delay: 0.11 });
        tone(NOTE.G5, 0.32, { type: 'square', vol: 0.22, lp: 2500, delay: 0.22 });
    },
    mireEnter: () =>
    {
        if (ready('mire') === false) return;
        const gn = noise(0.25, { freq: 500, vol: 0.2 });
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = 8;
        lg.gain.value = 0.1;
        lfo.connect(lg);
        lg.connect(gn.gain);
        lfo.start();
        lfo.stop(ctx.currentTime + 0.3);
    },
    updraft: () => { if (ready('updraft')) noise(0.6, { type: 'bandpass', freq: 400, to: 1500, vol: 0.12 }); },
    warnBeat: () => { if (ready('warn')) tone(70, 0.12, { vol: 0.25 }); },
    gameOver: () =>
    {
        if (ready('over') === false) return;
        const t0 = ctx.currentTime;
        const o = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const gn = ctx.createGain();
        o.frequency.setValueAtTime(440, t0);
        o.frequency.exponentialRampToValueAtTime(110, t0 + 1.4);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(3000, t0);
        f.frequency.exponentialRampToValueAtTime(300, t0 + 1.4);
        env(gn, t0, 0.25, 1.4, 0.02);
        o.connect(f);
        f.connect(gn);
        gn.connect(master);
        o.start(t0);
        o.stop(t0 + 1.45);
    },
    button: () => { if (ready('button')) tone(660, 0.04, { vol: 0.12 }); },
};

// 바람: 플레이 중 계속. ratio = 속력/maxSpeed. on=false 면 200ms 페이드
export function setWind(on, ratio, air)
{
    if (ctx === null || ctx.state !== 'running') return;
    if (wind === null)
    {
        if (on === false) return;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.8;
        const gn = ctx.createGain();
        gn.gain.value = 0;
        src.connect(bp);
        bp.connect(gn);
        gn.connect(master);
        src.start();
        wind = { src, bp, gain: gn };
    }
    const t = ctx.currentTime;
    const r = Math.max(0, Math.min(1, ratio));
    const target = on ? 0.04 + 0.08 * r : 0;
    wind.gain.gain.setTargetAtTime(target, t, on ? 0.05 : 0.07);
    wind.bp.frequency.setTargetAtTime((300 + 1200 * r) * (air ? 1.3 : 1), t, 0.08);
}
