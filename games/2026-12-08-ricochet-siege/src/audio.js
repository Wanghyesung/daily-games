// 기능 : WebAudio 효과음 — 첫 터치 뒤에 켠다. 음소거는 localStorage 에 둔다
const MUTE_KEY = '2026-12-08-ricochet-siege:mute';

let ctx = null;
let master = null;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { muted = false; }

export function unlockAudio()
{
    if (ctx === null)
    {
        const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (AC === undefined) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function isMuted() { return muted; }

export function toggleMute()
{
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* 저장 못 해도 된다 */ }
    if (master !== null) master.gain.value = muted ? 0 : 0.5;
    return muted;
}

export function suspendAudio(on)
{
    if (ctx === null) return;
    if (on) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
}

function tone(freq, dur, { type = 'sine', vol = 0.3, to = null, delay = 0 } = {})
{
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
}

function noise(dur, { vol = 0.25, freq = 1200, delay = 0 } = {})
{
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; ++i) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
}

// 이름 있는 효과음 (기획 '손맛' 표)
let chainN = 0;
let chainT = 0;
let lastTick = 0;
const last = {};
// 같은 소리가 너무 촘촘히 겹치지 않게 (ms)
function gate(name, ms)
{
    const now = performance.now();
    if (now - (last[name] ?? -1e9) < ms) return false;
    last[name] = now;
    return true;
}
const semi = (n) => Math.pow(2, n / 12);
export const sfx = {
    // 끌기 시작: 낮은 줄 당김 "끼익"
    pull() { tone(140, 0.12, { type: 'sawtooth', vol: 0.06, to: 110 }); },
    // 발사: 발마다 짧은 "퉁" — 음 높이가 조금씩 오른다
    fire(n) { if (gate('fire', 25) === false) return; tone(320 + Math.min(n, 12) * 18, 0.06, { type: 'triangle', vol: 0.12, to: 200 }); },
    wall() { const now = performance.now(); if (now - lastTick < 30) return; lastTick = now; tone(1800, 0.02, { type: 'square', vol: 0.025 }); },
    // 돌 맞음 "톡": 남은 체력이 적을수록 높다
    hit(frac) { if (gate('hit', 22) === false) return; tone(700 + (1 - frac) * 700, 0.04, { type: 'square', vol: 0.05 }); },
    bossHit() { if (gate('bossHit', 40) === false) return; tone(160, 0.06, { type: 'square', vol: 0.06, to: 120 }); },
    // 돌 부서짐 "쾅" + 연속으로 깨면 음이 오른다. kills(R35) 가 있으면 그 단으로 오른다
    kill(kills = 0)
    {
        if (gate('kill', 18) === false) return;
        const now = performance.now();
        chainN = now - chainT < 350 ? chainN + 1 : 0;
        chainT = now;
        const stepN = Math.max(Math.min(chainN, 10), Math.min(Math.max(0, kills - 1) * 2, 14));
        noise(0.12, { vol: 0.22, freq: 900 });
        tone(180 * semi(stepN), 0.1, { type: 'triangle', vol: 0.15 });
    },
    // 한 발 연쇄 (R35): 연쇄 음이 한 단씩 오른다
    combo(kills)
    {
        const n = Math.min(kills, 12);
        tone(523 * semi(n * 2), 0.12, { type: 'triangle', vol: 0.1 });
        tone(784 * semi(n * 2), 0.14, { type: 'sine', vol: 0.06, delay: 0.03 });
    },
    // 아슬아슬: 높은 "칭"
    danger() { if (gate('danger', 60) === false) return; tone(1568, 0.18, { type: 'sine', vol: 0.12 }); tone(2093, 0.22, { type: 'sine', vol: 0.08, delay: 0.04 }); },
    burn() { if (gate('burn', 120) === false) return; noise(0.08, { vol: 0.06, freq: 3000 }); },
    frost() { if (gate('frost', 120) === false) return; tone(2400, 0.06, { type: 'sine', vol: 0.05 }); tone(3200, 0.05, { type: 'sine', vol: 0.03, delay: 0.02 }); },
    chain() { if (gate('chain', 50) === false) return; noise(0.05, { vol: 0.08, freq: 5000 }); tone(900, 0.04, { type: 'sawtooth', vol: 0.03, to: 1800 }); },
    blast() { if (gate('blast', 80) === false) return; tone(90, 0.25, { type: 'sine', vol: 0.3, to: 40 }); noise(0.15, { vol: 0.12, freq: 500 }); },
    block() { if (gate('block', 60) === false) return; tone(2600, 0.03, { type: 'square', vol: 0.03 }); tone(1300, 0.05, { type: 'triangle', vol: 0.05 }); },
    escape() { tone(600, 0.25, { type: 'sine', vol: 0.06, to: 1400 }); },
    levelup() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.15, delay: i * 0.08 })); },
    pick() { tone(988, 0.2, { type: 'sine', vol: 0.15 }); tone(1976, 0.12, { type: 'sine', vol: 0.04, delay: 0.02 }); },
    heart() { tone(110, 0.35, { type: 'sine', vol: 0.4, to: 55 }); noise(0.2, { vol: 0.2, freq: 400 }); },
    boss() { tone(70, 0.3, { type: 'sine', vol: 0.45 }); noise(0.2, { vol: 0.15, freq: 200 }); tone(70, 0.3, { type: 'sine', vol: 0.45, delay: 0.35 }); noise(0.2, { vol: 0.15, freq: 200, delay: 0.35 }); },
    bossKill() { noise(0.4, { vol: 0.35, freq: 700 }); tone(60, 0.4, { type: 'sine', vol: 0.35, to: 30 }); [523, 659, 784, 1047].forEach((f) => tone(f, 0.5, { type: 'triangle', vol: 0.08, delay: 0.15 })); },
    // 빠른 거인 처치 (R36): 밝은 화음 끝에 짧은 "칭"
    fast() { [784, 988, 1175].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.07, delay: 0.45 + i * 0.05 })); tone(2637, 0.2, { type: 'sine', vol: 0.08, delay: 0.75 }); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.14, delay: i * 0.12 })); tone(1568, 0.6, { type: 'sine', vol: 0.06, delay: 0.5 }); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.14, delay: i * 0.14 })); },
    ui() { tone(660, 0.05, { type: 'sine', vol: 0.1 }); },
    // 거인이 깔아 뭉갠 돌: 둔한 바스락
    crush() { if (gate('crush', 80) === false) return; noise(0.08, { vol: 0.08, freq: 600 }); },
    // 심지돌 (R41): 짧은 "쩡" + 낮은 울림
    keystone() { if (gate('keystone', 60) === false) return; tone(1760, 0.12, { type: 'triangle', vol: 0.12, to: 1320 }); tone(98, 0.3, { type: 'sine', vol: 0.25, to: 70, delay: 0.02 }); },
    // 서릿기둥 (R40): 높은 "쨍" + 둔한 "쿵"
    pillar() { if (gate('pillar', 70) === false) return; tone(2637, 0.1, { type: 'sine', vol: 0.08 }); tone(110, 0.18, { type: 'sine', vol: 0.25, to: 60, delay: 0.02 }); },
    // 거인 위험 띠 진입 (R24): 낮은 경고 북 한 번
    warn() { tone(82, 0.25, { type: 'sine', vol: 0.4, to: 60 }); noise(0.12, { vol: 0.1, freq: 250 }); },
    // 거인이 성벽에 닿음 (R24): 무거운 "쿠웅" + 돌 무너지는 소리
    crash() { tone(55, 0.6, { type: 'sine', vol: 0.5, to: 30 }); noise(0.5, { vol: 0.3, freq: 500 }); noise(0.3, { vol: 0.15, freq: 1500, delay: 0.15 }); },
    // 바꾸어 담기 (R39): "딩" 두 번 낮→높
    reforge() { tone(659, 0.15, { type: 'sine', vol: 0.14 }); tone(1319, 0.2, { type: 'sine', vol: 0.14, delay: 0.12 }); },
    // 성벽 충격파 (R42): 둔한 "웅" + 돌 미끄러지는 소리 (거인 처치 때는 조금 밝게)
    shock(cause)
    {
        if (gate('shock', 120) === false) return;
        tone(cause === 'bossKill' ? 98 : 73, 0.35, { type: 'sine', vol: 0.32, to: 147 });
        tone(147, 0.25, { type: 'triangle', vol: 0.08, to: 220, delay: 0.03 });
        noise(0.22, { vol: 0.1, freq: 900, delay: 0.05 });
    },
    // 위험 띠 경고 (R43): 낮은 심장 소리 두 번
    heartbeat()
    {
        if (gate('heartbeat', 400) === false) return;
        tone(62, 0.12, { type: 'sine', vol: 0.45, to: 48 });
        tone(58, 0.12, { type: 'sine', vol: 0.32, to: 44, delay: 0.25 });
    },
    // 새 돌 첫 등장 (R44): 짧은 "또르륵"
    traitNew()
    {
        if (gate('traitNew', 150) === false) return;
        [1319, 1568, 1760, 2093].forEach((f, i) => tone(f, 0.06, { type: 'triangle', vol: 0.07, delay: i * 0.045 }));
    },
};
