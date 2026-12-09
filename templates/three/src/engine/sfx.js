// 기능 : 효과음 — 공용 소리(lib/assets/audio)를 WebAudio 로. 첫 입력 뒤에 켜지고 M 으로 끈다
const LIB = '../../lib/assets/';
const buffers = new Map();   // name → AudioBuffer
const files = new Map();     // name → [경로 …] (여러 개면 번갈아 무작위)
let ctx = null;
let master = null;
let muted = false;

// list: { hit: ['audio/impact-sounds/impactGeneric_light_000.ogg', …], click: 'audio/interface-sounds/click_001.ogg' }
export function defineSounds(list)
{
    for (const [name, value] of Object.entries(list))
    {
        files.set(name, Array.isArray(value) === true ? value : [value]);
    }
}

// 첫 클릭 · 키 입력 때 부른다 (브라우저가 그 전에는 소리를 막는다)
export async function unlockAudio()
{
    if (ctx !== null)
    {
        if (ctx.state === 'suspended')
        {
            await ctx.resume();
        }
        return;
    }
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted === true ? 0 : 0.8;
    master.connect(ctx.destination);
    const all = [...new Set([...files.values()].flat())];
    await Promise.all(all.map(async (file) =>
    {
        try
        {
            const data = await (await fetch(LIB + file)).arrayBuffer();
            buffers.set(file, await ctx.decodeAudioData(data));
        }
        catch
        {
            // 소리 하나가 없어도 게임은 돈다
        }
    }));
}

export function play(name, { volume = 1, pitch = 1, jitter = 0.08 } = {})
{
    if (ctx === null || muted === true)
    {
        return;
    }
    const list = files.get(name) ?? [];
    const buffer = buffers.get(list[Math.floor(Math.random() * list.length)]);
    if (buffer === undefined)
    {
        return;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * jitter);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(master);
    src.start();
}

export function toggleMute()
{
    muted = !muted;
    if (master !== null)
    {
        master.gain.value = muted === true ? 0 : 0.8;
    }
    return muted;
}

export function pauseAudio(paused)
{
    if (ctx !== null)
    {
        paused === true ? ctx.suspend() : ctx.resume();
    }
}
