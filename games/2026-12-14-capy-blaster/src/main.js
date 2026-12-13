// 기능 : 부팅 · 화면 흐름(불러오기 → 제목 → 플레이 ⇄ 일시정지 → 끝) · 프레임 · 테스트 고리
//   게임 내용은 game.js 에 있다. 이 파일은 거의 고치지 않는다
import { createWorld } from './engine/world.js';
import { loadModels } from './engine/assets.js';
import { createInput } from './engine/input.js';
import { defineSounds, unlockAudio, toggleMute, pauseAudio } from './engine/sfx.js';
import { makeRng } from './engine/rng.js';
import { DATA } from '../data.js';
import { createGame, INFO, MODELS, SOUNDS } from './game.js';

const ID = location.pathname.split('/').filter((p) => p !== '' && p !== 'index.html').pop() ?? 'game';
const BEST_KEY = `${ID}:best`;
const $ = (id) => document.getElementById(id);

const world = createWorld($('view'), INFO.world);
const input = createInput();
// 디버그: 주소 끝에 ?seed=123 을 붙이면 같은 판을 다시 본다
let seed = Number(new URLSearchParams(location.search).get('seed')) || 1;
const rng = makeRng(seed);
let scene = 'loading';   // loading · title · play · pause · end
let game = null;
let elapsed = 0;
let acc = 0;
const STEP = 1 / 60;

const ui = {
    hp: (ratio) => { $('hp').style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`; },
    score: (n) => { $('score').textContent = String(n); },
    wave: (text) => { $('wave').textContent = text; },
};

document.title = INFO.title;
$('title').textContent = INFO.title;
$('sub').textContent = INFO.sub;
$('help').textContent = INFO.help;

function showScreen(title, sub, button)
{
    $('title').textContent = title;
    $('sub').textContent = sub;
    $('go').firstChild.textContent = `${button} `;
    const best = Number(localStorage.getItem(BEST_KEY) ?? 0);
    $('best').textContent = best > 0 ? `최고 ${best}` : '';
    $('screen').classList.remove('hidden');
    $('go').focus();
}

async function start()
{
    await unlockAudio();
    rng.reseed(seed);
    game.reset();
    elapsed = 0;
    acc = 0;
    scene = 'play';
    $('screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    lockMouse();
}

function end(result)
{
    scene = 'end';
    document.exitPointerLock?.();
    const best = Math.max(result.score, Number(localStorage.getItem(BEST_KEY) ?? 0));
    localStorage.setItem(BEST_KEY, String(best));
    showScreen(result.title ?? '끝', `점수 ${result.score}${result.note !== undefined ? ` · ${result.note}` : ''}`, '한 번 더');
}

function setPaused(paused)
{
    if (paused === true && scene === 'play')
    {
        scene = 'pause';
        pauseAudio(true);
        showScreen('일시정지', INFO.help, '계속');
    }
    else if (paused === false && scene === 'pause')
    {
        scene = 'play';
        pauseAudio(false);
        $('screen').classList.add('hidden');
        lockMouse();
    }
}

function onGo()
{
    if (scene === 'pause')
    {
        setPaused(false);
    }
    else if (scene === 'title' || scene === 'end')
    {
        start();
    }
}

$('go').addEventListener('click', onGo);
// 3인칭 시점: 플레이 중 클릭하면 마우스를 잠근다. 잠금이 풀리면(Esc) 일시정지
const view = $('view');
let locked = false;
function lockMouse()
{
    try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* 잠금이 안 돼도 마우스 이동으로 돈다 */ }
}
view.addEventListener('mousedown', () => scene === 'play' && document.pointerLockElement !== view && lockMouse());
document.addEventListener('pointerlockchange', () =>
{
    const now = document.pointerLockElement === view;
    if (locked === true && now === false)
    {
        setPaused(true);
    }
    locked = now;
});
document.addEventListener('visibilitychange', () => document.hidden === true && setPaused(true));
window.addEventListener('blur', () => setPaused(true));

let last = performance.now();
function frame(now)
{
    // 게임은 1/60초 고정 걸음으로 돈다 — 그림이 느린 PC · 헤드리스(소프트웨어 GL)에서도 게임 시간은 실제 시간을 따라간다
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (input.wasPressed('KeyM') === true)
    {
        toggleMute();
    }
    if (scene === 'play')
    {
        if (input.wasPressed('Escape') === true || input.wasPressed('KeyP') === true)
        {
            setPaused(true);
        }
        else
        {
            acc += dt;
            while (acc >= STEP && scene === 'play')
            {
                acc -= STEP;
                elapsed += STEP;
                const result = game.update(STEP);
                input.endFrame();   // 이번 프레임에 눌린 키는 첫 걸음에서만 '눌림' 이다
                if (result?.over === true)
                {
                    end(result);
                }
            }
        }
    }
    else if (scene !== 'loading' && (input.wasPressed('Enter') === true || input.wasPressed('Space') === true))
    {
        onGo();
    }
    if (game !== null)
    {
        game.view(scene === 'pause' ? 0 : dt);
    }
    world.render();
    input.endFrame();
    requestAnimationFrame(frame);
}

window.__game = {
    state: () => ({ scene, score: game?.score ?? 0, level: game?.level ?? 1, alive: game?.alive ?? true, elapsed: Math.round(elapsed * 10) / 10 }),
    seed: (n) => { seed = n; rng.reseed(n); },
};

async function boot()
{
    defineSounds(SOUNDS);
    await loadModels(MODELS, (k) => { $('pct').textContent = String(Math.round(k * 100)); });
    game = createGame({ world, input, data: DATA, rng, ui });
    $('loading').classList.add('hidden');
    scene = 'title';
    showScreen(INFO.title, INFO.sub, '시작');
}

requestAnimationFrame(frame);
boot().catch((e) =>
{
    console.error(e);
    $('pct').textContent = `실패 — ${e.message}`;
});
