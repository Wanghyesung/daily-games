// 기능 : 잿불 묘지기 한 판 — 마당 일곱 개를 차례로 치우고, 치울 때마다 잿불 3장 중 1장을 골라 쌓는다. 일곱째는 흡혈 군주
//   숫자는 data.js, 플레이어는 hero.js, 적은 foes.js, 마당은 arena.js
import { play } from './engine/sfx.js';
import { createParticles } from './engine/fx.js';
import { createArena } from './arena.js';
import { createHero } from './hero.js';
import { createFoes } from './foes.js';

export const INFO = {
    title: '잿불 묘지기',
    sub: '묘지 일곱 마당을 베어 넘고, 마당마다 잿불 하나를 골라 쌓아 흡혈 군주를 쓰러뜨려라',
    help: 'WASD 이동 · 마우스 조준 · 왼쪽 클릭 베기(3타) · 오른쪽 클릭 불덩이 · Space 대시 · 1/2/3 잿불 고르기 · Esc 일시정지 · M 소리',
    world: { sky: 0x141b29, fog: [26, 52], offset: [0, 16, 11.5], bloom: 0.5, shadowSize: 16 },
};

// lib/assets 기준 경로
export const MODELS = {
    hero: 'quaternius/ubc-male.glb',
    heroAnims: 'quaternius/ual-animations.glb',
    skeleton: 'kenney/graveyard-kit/character-skeleton.glb',
    zombie: 'kenney/graveyard-kit/character-zombie.glb',
    ghost: 'kenney/graveyard-kit/character-ghost.glb',
    vampire: 'kenney/graveyard-kit/character-vampire.glb',
    fence: 'kenney/graveyard-kit/iron-fence.glb',
    gravestone: 'kenney/graveyard-kit/gravestone-round.glb',
    tomb: 'kenney/graveyard-kit/gravestone-cross-large.glb',
    pine: 'kenney/graveyard-kit/pine-crooked.glb',
    brazier: 'kenney/graveyard-kit/lightpost-single.glb',
    pillar: 'kenney/graveyard-kit/pillar-large.glb',
};

export const SOUNDS = {
    swing: ['audio/rpg-audio/knifeSlice.ogg', 'audio/rpg-audio/knifeSlice2.ogg', 'audio/rpg-audio/drawKnife1.ogg'],
    hit: ['audio/impact-sounds/impactGeneric_light_000.ogg', 'audio/impact-sounds/impactGeneric_light_001.ogg', 'audio/impact-sounds/impactGeneric_light_002.ogg'],
    hurt: 'audio/impact-sounds/impactMetal_heavy_000.ogg',
    dash: ['audio/rpg-audio/cloth1.ogg', 'audio/rpg-audio/cloth2.ogg'],
    cast: 'audio/sci-fi-sounds/thrusterFire_000.ogg',
    boom: ['audio/sci-fi-sounds/explosionCrunch_000.ogg', 'audio/sci-fi-sounds/explosionCrunch_001.ogg'],
    die: ['audio/impact-sounds/impactGlass_light_000.ogg', 'audio/impact-sounds/impactGlass_light_001.ogg'],
    orb: 'audio/sci-fi-sounds/laserRetro_000.ogg',
    boss: 'audio/sci-fi-sounds/lowFrequency_explosion_000.ogg',
    wave: 'audio/interface-sounds/bong_001.ogg',
    clear: 'audio/interface-sounds/confirmation_001.ogg',
    pick: 'audio/interface-sounds/maximize_001.ogg',
};

const $ = (id) => document.getElementById(id);
// 디버그: ?room=7 이면 그 마당부터 (보스 확인용)
const START_ROOM = Math.max(1, Number(new URLSearchParams(location.search).get('room')) || 1) - 1;

export function createGame({ world, input, data, rng, ui })
{
    const { scene, camera } = world;
    world.hemi.intensity = 0.55;
    world.hemi.color.set(0x8fa6d8);
    world.sun.intensity = 1.3;
    world.sun.color.set(0xb8c8ff);
    const fx = createParticles(scene);
    const arena = createArena(scene, data);
    const mods = {};
    const ctx = { scene, camera, world, input, data, rng, fx, arena, mods };
    ctx.ui = {
        ...ui,
        hurt()
        {
            const el = $('hpbox');
            el.classList.remove('shake');
            void el.offsetWidth;
            el.classList.add('shake');
        },
        skills(charges, max, boltK)
        {
            $('dash').textContent = `대시 ${'■'.repeat(charges)}${'□'.repeat(Math.max(0, max - charges))}`;
            $('bolt').style.width = `${(1 - boltK) * 100}%`;
        },
        boss(ratio, name)
        {
            $('bossbar').classList.remove('hidden');
            $('bossname').textContent = name;
            $('bosshp').style.width = `${ratio * 100}%`;
        },
    };
    ctx.hero = createHero(ctx);
    ctx.foes = createFoes(ctx);
    const hero = ctx.hero;
    const foes = ctx.foes;
    const levels = new Map();
    const s = { score: 0, room: 0, wave: 0, phase: 'fight', t: 0, offer: [], pick: 0, won: false, deadT: 0 };

    ctx.onKill = (e) =>
    {
        s.score += e.def.score;
        ui.score(s.score);
        if (mods.leech > 0)
        {
            hero.heal(mods.leech);
        }
        if (e.type === 'vampire')
        {
            s.won = true;
            world.addShake(1);
            ctx.foes.wipe();
            $('bossbar').classList.add('hidden');
        }
    };

    function startRoom(index)
    {
        s.room = index;
        s.wave = 0;
        s.phase = 'fight';
        s.t = 0.6;
        foes.clear();
        hero.clearBolts();
        arena.build(data.rooms[index], rng);
        hero.obj.position.set(0, 0, data.arena.halfZ - 2);
        world.follow(hero.obj.position, 0, true);
        $('bossbar').classList.add('hidden');
        const row = data.rooms[index];
        ui.wave(`마당 ${index + 1}/${data.rooms.length} · ${row.name}`);
        banner(row.boss === true ? '흡혈 군주' : `마당 ${index + 1}`, row.name);
        play('wave', { volume: 0.5 });
    }

    function sendWave()
    {
        const row = data.rooms[s.room];
        row.waves[s.wave].forEach(([type, count]) =>
        {
            for (let i = 0; i < count; ++i)
            {
                foes.warn(type);
            }
        });
        s.wave += 1;
    }

    function banner(big, small)
    {
        $('bannerbig').textContent = big;
        $('bannersmall').textContent = small;
        const el = $('banner');
        el.classList.remove('show');
        void el.offsetWidth;
        el.classList.add('show');
    }

    // 잿불 3장: 아직 max 가 아닌 것 중 무작위
    function offer()
    {
        const pool = data.embers.filter((r) => (levels.get(r.id) ?? 0) < r.max);
        const picks = [];
        while (picks.length < 3 && pool.length > 0)
        {
            picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
        }
        s.offer = picks;
        s.pick = 0;
        s.phase = 'choose';
        hero.hideAim(true);
        const box = $('cards');
        box.replaceChildren(...picks.map((r, i) =>
        {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'ember';
            const lv = levels.get(r.id) ?? 0;
            b.innerHTML = `<span class="key">${i + 1}</span><b></b><span class="desc"></span><span class="lv"></span>`;
            b.querySelector('b').textContent = r.name;
            b.querySelector('.desc').textContent = r.desc;
            b.querySelector('.lv').textContent = r.stat === 'heal' ? '바로' : `${lv} → ${lv + 1} 단계`;
            b.addEventListener('click', () => choose(i));
            b.addEventListener('mouseenter', () => highlight(i));
            return b;
        }));
        $('choose').classList.remove('hidden');
        highlight(0);
    }

    function highlight(i)
    {
        s.pick = i;
        [...$('cards').children].forEach((c, k) => c.classList.toggle('on', k === i));
    }

    function choose(i)
    {
        if (s.phase !== 'choose' || i >= s.offer.length)
        {
            return;
        }
        const r = s.offer[i];
        if (r.stat === 'heal')
        {
            hero.heal(r.per);
        }
        else
        {
            levels.set(r.id, (levels.get(r.id) ?? 0) + 1);
            mods[r.stat] += r.per;
        }
        $('owned').textContent = data.embers.filter((e) => levels.has(e.id)).map((e) => `${e.name} ${levels.get(e.id)}`).join(' · ');
        $('choose').classList.add('hidden');
        hero.hideAim(false);
        play('pick', { volume: 0.6 });
        fx.burst(hero.obj.position.clone().setY(1), { tex: 'flame_04.png', color: 0xffb347, count: 16, speed: 3, size: 1, life: 0.6, up: 3, gravity: 0 });
        s.phase = 'fade';
        s.t = 0.5;
        $('fade').classList.add('on');
    }

    function updateChoose()
    {
        for (let i = 0; i < 3; ++i)
        {
            if (input.wasPressed(`Digit${i + 1}`) === true || input.wasPressed(`Numpad${i + 1}`) === true)
            {
                choose(i);
                return;
            }
        }
        if (input.wasPressed('KeyA') === true || input.wasPressed('ArrowLeft') === true)
        {
            highlight((s.pick + s.offer.length - 1) % s.offer.length);
        }
        if (input.wasPressed('KeyD') === true || input.wasPressed('ArrowRight') === true)
        {
            highlight((s.pick + 1) % s.offer.length);
        }
        if (input.wasPressed('Enter') === true || input.wasPressed('Space') === true)
        {
            choose(s.pick);
        }
    }

    function updateFight(dt)
    {
        hero.update(dt);
        foes.update(dt);
        s.t -= dt;
        const waves = data.rooms[s.room].waves;
        if (s.t <= 0 && s.wave < waves.length && (s.wave === 0 || foes.count <= data.arena.nextAt))
        {
            sendWave();
            s.t = 1;
        }
        if (s.wave >= waves.length && foes.count === 0 && hero.alive === true)
        {
            s.score += data.score.roomClear * (s.room + 1);
            ui.score(s.score);
            s.phase = 'cleared';
            s.t = data.arena.clearSlow;
            play('clear', { volume: 0.7 });
            fx.burst(hero.obj.position.clone().setY(0.3), { tex: 'circle_05.png', color: 0xffd27a, count: 1, speed: 0, size: 12, life: 0.6, up: 0, gravity: 0 });
            banner(s.won === true ? '군주가 재로 흩어졌다' : '마당을 치웠다', s.won === true ? '' : '잿불 하나를 고른다');
        }
    }

    return {
        get score() { return s.score; },
        get level() { return s.room + 1; },
        get alive() { return hero.alive; },

        reset()
        {
            ['slash', 'dashBlast', 'finisher', 'bolt', 'leech', 'burn', 'dashCharges', 'armor'].forEach((k) => { mods[k] = 0; });
            levels.clear();
            Object.assign(s, { score: 0, won: false, deadT: 1.8 });
            $('owned').textContent = '';
            $('choose').classList.add('hidden');
            $('fade').classList.remove('on');
            hero.reset();
            ui.hp(1);
            ui.score(0);
            startRoom(Math.min(START_ROOM, data.rooms.length - 1));
        },

        // 플레이 중에만 부른다. 끝나면 { over: true, score } 를 돌려준다
        update(dt)
        {
            if (hero.alive === false)
            {
                foes.update(dt);
                s.deadT -= dt;
                return s.deadT <= 0 ? { over: true, score: s.score, title: '쓰러졌다', note: `마당 ${s.room + 1}/${data.rooms.length}` } : null;
            }
            if (s.phase === 'fight')
            {
                updateFight(dt);
            }
            else if (s.phase === 'cleared')
            {
                // 잠깐 느리게 — 마지막 한 방이 보이게
                s.t -= dt;
                hero.update(dt * 0.3);
                foes.update(dt * 0.3);
                if (s.t <= 0)
                {
                    if (s.won === true)
                    {
                        const bonus = Math.max(0, Math.round(hero.hp)) * data.score.hpBonus;
                        s.score += bonus;
                        return { over: true, score: s.score, title: '군주를 쓰러뜨렸다', note: `남은 체력 보너스 ${bonus}` };
                    }
                    offer();
                }
            }
            else if (s.phase === 'choose')
            {
                updateChoose();
            }
            else if (s.phase === 'fade')
            {
                s.t -= dt;
                if (s.t <= 0)
                {
                    startRoom(s.room + 1);
                    $('fade').classList.remove('on');
                }
            }
            return null;
        },

        // 매 프레임(제목 · 일시정지 포함): 애니 · 효과 · 카메라. 일시정지면 dt = 0
        view(dt)
        {
            const slow = s.phase === 'cleared' ? 0.3 : 1;
            hero.anim.update(dt * slow);
            foes.animate(dt * slow);
            fx.update(dt);
            world.follow(hero.obj.position, dt, dt === 0);
        },
    };
}
