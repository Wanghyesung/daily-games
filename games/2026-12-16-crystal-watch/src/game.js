// 기능 : 게임 내용 — 낮에 수정탑 둘레에 탑을 짓고, 밤에 몰려오는 UFO 를 쏘며 막는다 (6밤)
//   숫자는 data.js, 모델 · 소리 이름은 lib/assets/INDEX.md · LIST.md
import * as THREE from 'three';
import { spawn, clipsOf, animator, flash } from './engine/assets.js';
import { play } from './engine/sfx.js';
import { createParticles, floatText, groundRing } from './engine/fx.js';
import { createBase } from './build.js';
import { createFoes } from './foes.js';
import { buildStage, applySky, banner, pulse } from './stage.js';

export const INFO = {
    title: '수정 언덕 파수꾼',
    sub: '낮에는 탑을 짓고, 밤에는 쏟아지는 UFO 를 쏘아 수정탑을 지켜라 — 6밤',
    help: 'WASD 이동 · 마우스 조준 · 왼쪽 클릭(꾹) 마력탄 · Space 구르기 · 1/2/3 짓기 · E 강화 · Enter 밤 부르기 · Esc 일시정지 · M 소리',
    world: { sky: 0x9cc3d8, fog: [46, 95], offset: [0, 25, 18] },
};

const TD = 'kenney/tower-defense-kit/';
export const MODELS = {
    hero: 'quaternius/ubc-female.glb',
    heroAnims: 'quaternius/ual-animations.glb',
    core: `${TD}tower-round-crystals.glb`,
    towerSq: `${TD}tower-square-bottom-a.glb`,
    towerRound: `${TD}tower-round-bottom-a.glb`,
    ballista: `${TD}weapon-ballista.glb`,
    cannon: `${TD}weapon-cannon.glb`,
    crystal: `${TD}detail-crystal-large.glb`,
    frame: `${TD}wood-structure.glb`,
    gate: `${TD}spawn-round.glb`,
    ufoA: `${TD}enemy-ufo-a.glb`,
    ufoB: `${TD}enemy-ufo-b.glb`,
    ufoC: `${TD}enemy-ufo-c.glb`,
    ufoD: `${TD}enemy-ufo-d.glb`,
    tree: `${TD}detail-tree-large.glb`,
    rocks: `${TD}detail-rocks-large.glb`,
    pine: 'kenney/nature-kit/tree_pineRoundC.glb',
    grass: 'kenney/nature-kit/grass_large.glb',
};

export const SOUNDS = {
    shot: ['audio/sci-fi-sounds/laserSmall_000.ogg', 'audio/sci-fi-sounds/laserSmall_001.ogg'],
    hit: ['audio/impact-sounds/impactGeneric_light_000.ogg', 'audio/impact-sounds/impactGeneric_light_001.ogg'],
    boom: ['audio/sci-fi-sounds/explosionCrunch_000.ogg', 'audio/sci-fi-sounds/explosionCrunch_001.ogg'],
    zap: 'audio/sci-fi-sounds/laserRetro_000.ogg',
    bow: 'audio/rpg-audio/drawKnife1.ogg',
    cannon: 'audio/sci-fi-sounds/impactMetal_000.ogg',
    coin: ['audio/rpg-audio/handleCoins.ogg', 'audio/rpg-audio/handleCoins2.ogg'],
    build: 'audio/interface-sounds/confirmation_001.ogg',
    error: 'audio/interface-sounds/error_001.ogg',
    core: 'audio/sci-fi-sounds/forceField_000.ogg',
    bell: 'audio/impact-sounds/impactBell_heavy_000.ogg',
    roll: 'audio/rpg-audio/cloth1.ogg',
    hurt: 'audio/impact-sounds/impactMetal_heavy_000.ogg',
};

const $ = (id) => document.getElementById(id);
const ray = new THREE.Raycaster();

export function createGame({ world, input, data, rng, ui })
{
    const { scene, camera } = world;
    const P = data.player;
    const C = data.core;
    const fx = createParticles(scene);

    const { core, coreLight } = buildStage(scene, P.arena, C.height);

    const hero = spawn('hero', { height: 1.8 });
    scene.add(hero);
    hero.traverse((o) => o.isMesh === true && o.material.color?.multiply(new THREE.Color(0x8f9dff)));   // 보랏빛 파수꾼 — 바닥 · 적과 구분
    const heroAnim = animator(hero, clipsOf('heroAnims'));
    const IDLE = 'Spell_Simple_Idle_Loop';
    heroAnim.play(IDLE);
    const feet = groundRing(scene, { radius: 0.7, color: 0xffd166, opacity: 0.9 });
    const aim = groundRing(scene, { radius: 0.45, color: 0xc9f6ff, opacity: 0.8 });
    const heroLight = new THREE.PointLight(0xffe2a8, 0, 9, 1.5);
    scene.add(heroLight);

    const s = { score: 0, hp: P.hp, coreHp: C.hp, crystal: 0, night: 0, phase: 'day', dayLeft: 0, time: 0, cool: 0, roll: 0, rollCool: 0, rollDir: new THREE.Vector3(), heroDead: 0, over: 0, won: false, dark: 0, shootAnim: 0 };
    const aimPoint = new THREE.Vector3();

    const ctx = {
        scene, world, camera, data, fx, rng, hero, hpScale: 1,
        get heroAlive() { return s.heroDead <= 0; }, get time() { return s.time; },
        spend(n)
        {
            if (s.crystal < n)
            {
                return false;
            }
            s.crystal -= n;
            hud();
            return true;
        },
        gain(n, at)
        {
            s.crystal += n;
            play('coin', { volume: 0.35 });
            floatText(camera, at, `+${n}`, { color: '#7fe3ff', size: 0.8 });
            hud();
        },
        addScore(n) { s.score += n; ui.score(s.score); },
        hitCore(n)
        {
            if (s.over > 0)
            {
                return;
            }
            s.coreHp = Math.max(0, s.coreHp - n);
            flash(core, 0xff3b3b, 0.12);
            world.addShake(0.2);
            play('core', { volume: 0.4 });
            pulse('core-hit');
            if (s.coreHp <= 0)
            {
                s.over = 2;
                fx.burst(new THREE.Vector3(0, 2.5, 0), { tex: 'flare_01.png', color: 0x9fe8ff, count: 30, speed: 8, size: 1.4, life: 1 });
                banner('수정탑이 무너졌다');
            }
            hud();
        },
        hurtHero(n)
        {
            if (s.roll > 0 || s.heroDead > 0)
            {
                return;
            }
            s.hp -= n;
            flash(hero, 0xff3030, 0.12);
            world.addShake(0.3);
            play('hurt', { volume: 0.6 });
            pulse('hurt');
            if (s.hp <= 0)
            {
                s.heroDead = P.respawn;
                heroAnim.play('Death01', { once: true });
                banner(`파수꾼 쓰러짐 — ${P.respawn}초 뒤 수정탑에서 일어난다`);
            }
            else
            {
                heroAnim.play('Hit_Chest', { once: true, then: IDLE });
            }
            hud();
        },
    };
    const base = createBase(ctx);
    ctx.base = base;
    const foes = createFoes(ctx);

    function hud()
    {
        ui.hp(s.hp / P.hp);
        $('core').style.width = `${(s.coreHp / C.hp) * 100}%`;
        $('crystal').textContent = String(s.crystal);
    }

    function startDay()
    {
        s.phase = 'day';
        s.dayLeft = C.dayTime;
        foes.plan(data.nights[s.night]);
        ui.wave(`${s.night + 1}번째 낮 · 오늘 밤 ${data.nights[s.night].lanes}방향`);
        banner(`${s.night + 1}번째 낮 — 빨간 화살표 쪽을 막아라`);
    }

    function startNight()
    {
        s.phase = 'night';
        foes.showWarning(false, 0);
        ui.wave(`${s.night + 1}번째 밤 / ${data.nights.length}`);
        banner(`${s.night + 1}번째 밤이 온다`);
        play('bell', { volume: 0.6 });
        world.addShake(0.3);
    }

    function dawn()
    {
        s.score += data.score.nightClear;
        ui.score(s.score);
        s.night += 1;
        if (s.night >= data.nights.length)
        {
            s.won = true;
            s.over = 2.5;
            banner('6밤을 버텼다 — 새벽이 왔다');
            return;
        }
        const income = C.income + base.dawn();
        s.crystal += income;
        play('coin', { volume: 0.6 });
        floatText(camera, new THREE.Vector3(0, 4.5, 0), `새벽 수입 +${income}`, { color: '#7fe3ff', size: 1.3 });
        s.hp = P.hp;
        hud();
        startDay();
    }

    function updateHero(dt)
    {
        if (s.heroDead > 0)
        {
            s.heroDead -= dt;
            if (s.heroDead <= 0)
            {
                s.hp = P.hp;
                hero.position.set(0, 0, 2.6);
                heroAnim.play(IDLE);
                fx.burst(hero.position.clone().setY(1), { tex: 'star_06.png', color: 0xffd166, count: 16, speed: 3 });
                hud();
            }
            return;
        }
        // 조준은 UFO 가 떠 있는 높이의 판과 만나는 곳 — 화면에서 UFO 를 누르면 그 UFO 로 날아간다
        ray.setFromCamera(new THREE.Vector2(input.mouse.x / innerWidth * 2 - 1, -(input.mouse.y / innerHeight) * 2 + 1), camera);
        ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -C.aimHeight), aimPoint);
        aim.position.set(aimPoint.x, C.aimHeight, aimPoint.z);
        const face = aimPoint.clone().sub(hero.position).setY(0);
        if (face.lengthSq() > 0.01)
        {
            hero.rotation.y = Math.atan2(face.x, face.z);
        }
        face.normalize();
        const move = input.axis();
        const moving = move.x !== 0 || move.z !== 0;
        s.rollCool -= dt;
        if (input.wasPressed('Space') === true && s.rollCool <= 0 && s.roll <= 0)
        {
            s.roll = P.rollTime;
            s.rollCool = P.rollCooldown;
            s.rollDir.set(move.x, 0, move.z);
            if (moving === false)
            {
                s.rollDir.copy(face);
            }
            heroAnim.play('Roll', { once: true, speed: 1.5, then: IDLE });
            play('roll', { volume: 0.5 });
        }
        if (s.roll > 0)
        {
            s.roll -= dt;
            hero.position.addScaledVector(s.rollDir, P.rollSpeed * dt);
            hero.rotation.y = Math.atan2(s.rollDir.x, s.rollDir.z);
        }
        else
        {
            hero.position.x += move.x * P.speed * dt;
            hero.position.z += move.z * P.speed * dt;
            s.cool -= dt;
            s.shootAnim -= dt;
            if (input.mouse.left === true && s.cool <= 0)
            {
                s.cool = P.shotCooldown;
                foes.shoot(hero.position.clone().setY(C.aimHeight).addScaledVector(face, 0.7), face);
                fx.burst(hero.position.clone().setY(1.2).addScaledVector(face, 0.8), { tex: 'muzzle_02.png', color: 0xc9f6ff, count: 2, speed: 0.5, size: 0.6, life: 0.1, up: 0, gravity: 0 });
                play('shot', { volume: 0.25 });
                if (s.shootAnim <= 0)
                {
                    s.shootAnim = 0.4;
                    heroAnim.play('Spell_Simple_Shoot', { once: true, speed: 2, then: IDLE });
                }
            }
            if (s.shootAnim <= 0 && heroAnim.name !== 'Hit_Chest' && heroAnim.name !== 'Roll')
            {
                heroAnim.play(moving === true ? 'Jog_Fwd_Loop' : IDLE);
            }
        }
        hero.position.clampLength(0, P.arena);
        if (hero.position.length() < 1.6)
        {
            hero.position.setLength(1.6);   // 수정탑 몸통은 지나가지 못한다
        }
    }

    function updateBuildKeys()
    {
        const pad = base.padAt(hero.position);
        $('tip').textContent = s.heroDead > 0 ? '' : base.tip(pad);
        $('tip').classList.toggle('hidden', pad === null || s.heroDead > 0);
        if (pad === null || s.heroDead > 0)
        {
            return;
        }
        data.buildings.forEach((def) =>
        {
            if (input.wasPressed(def.key) === true && pad.b === null && base.tryBuild(pad, def) === false)
            {
                refuse(pad);
            }
        });
        if (input.wasPressed('KeyE') === true && pad.b !== null && base.tryUpgrade(pad) === false)
        {
            refuse(pad);
        }
    }

    function coreShot(dt)
    {
        s.coreCool = (s.coreCool ?? 0) - dt;
        const e = s.phase === 'night' && s.coreCool <= 0 ? foes.nearest(new THREE.Vector3(), C.range) : null;
        if (e !== null)
        {
            s.coreCool = C.cooldown;
            foes.beam(new THREE.Vector3(0, C.height, 0), e.obj.position.clone(), 0x7fe3ff);
            foes.damage(e, C.damage, new THREE.Vector3());
        }
    }

    const refuse = (pad) => { play('error', { volume: 0.5 }); floatText(camera, pad.pos.clone().setY(2), '수정이 모자라다', { color: '#ff9a9a' }); };

    function sky(dt)
    {
        s.dark += ((s.phase === 'night' ? 1 : 0) - s.dark) * Math.min(1, dt * 1.5);
        applySky(world, s.dark);
        heroLight.intensity = 14 * s.dark;
        coreLight.intensity = 10 + 30 * s.dark + Math.sin(s.time * 3) * 4;
    }

    return {
        get score() { return s.score; },
        get level() { return s.night + 1; },
        get alive() { return s.coreHp > 0; },

        reset()
        {
            foes.reset();
            base.reset();
            Object.assign(s, { score: 0, hp: P.hp, coreHp: C.hp, crystal: C.startCrystal, night: 0, cool: 0, roll: 0, rollCool: 0, heroDead: 0, over: 0, won: false, shootAnim: 0 });
            hero.position.set(0, 0, 3);
            heroAnim.play(IDLE);
            ui.score(0);
            hud();
            startDay();
        },

        // 플레이 중에만 부른다. 끝나면 { over: true, score } 를 돌려준다
        update(dt)
        {
            s.time += dt;
            if (s.over > 0)
            {
                s.over -= dt;
                foes.updateLoose(dt);
                if (s.over > 0)
                {
                    return null;
                }
                if (s.won === true)
                {
                    const bonus = s.coreHp * data.score.coreLeft + s.crystal * data.score.crystalLeft;
                    return { over: true, score: s.score + bonus, title: '언덕을 지켰다', note: `수정탑 ${s.coreHp} · 남은 수정 ${s.crystal} 보너스 +${bonus}` };
                }
                return { over: true, score: s.score, title: '수정탑이 무너졌다', note: `${s.night + 1}번째 밤` };
            }
            updateHero(dt);
            updateBuildKeys();
            base.update(dt, foes);
            coreShot(dt);
            foes.updateLoose(dt);
            if (s.phase === 'day')
            {
                s.dayLeft -= dt;
                foes.showWarning(true, s.time);
                $('day').textContent = `밤까지 ${Math.ceil(s.dayLeft)}초 · Enter 로 바로 밤`;
                if (s.dayLeft <= 0 || input.wasPressed('Enter') === true)
                {
                    startNight();
                }
            }
            else
            {
                foes.update(dt);
                $('day').textContent = `남은 UFO ${foes.left}`;
                if (foes.cleared === true)
                {
                    dawn();
                }
            }
            return null;
        },

        // 매 프레임(제목 · 일시정지 포함): 애니 · 효과 · 카메라. 일시정지면 dt = 0
        view(dt)
        {
            heroAnim.update(dt);
            fx.update(dt);
            sky(dt);
            feet.position.set(hero.position.x, 0.04, hero.position.z);
            heroLight.position.set(hero.position.x, 3, hero.position.z);
            aim.visible = s.heroDead <= 0;
            world.follow(hero.position.clone().multiplyScalar(0.6), dt, dt === 0);   // 파수꾼과 수정탑 사이를 본다
        },
    };
}
