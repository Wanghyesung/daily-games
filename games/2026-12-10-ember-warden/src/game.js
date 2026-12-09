// 기능 : 게임 내용 — 이 파일을 오늘 게임으로 바꾼다 (예시: 쿼터뷰 들판에서 몰려오는 좀비를 베는 한 판)
//   숫자는 data.js, 모델 · 소리 이름은 lib/assets/INDEX.md · LIST.md
import * as THREE from 'three';
import { spawn, clipsOf, animator, flash } from './engine/assets.js';
import { groundPoint } from './engine/world.js';
import { play } from './engine/sfx.js';
import { createParticles, floatText, groundRing } from './engine/fx.js';

export const INFO = {
    title: '시작 틀',
    sub: '몰려오는 좀비를 베어 넘겨라',
    help: 'WASD 이동 · 마우스 조준 · 왼쪽 클릭 베기 · Esc 일시정지 · M 소리',
    world: { sky: 0x9cc3d8, fog: [26, 58], offset: [0, 15, 12] },
};

// lib/assets 기준 경로
export const MODELS = {
    hero: 'quaternius/ubc-male.glb',
    heroAnims: 'quaternius/ual-animations.glb',
    zombie: 'kenney/mini-characters/character-zombie.glb',
    runner: 'kenney/mini-characters/character-raider.glb',
    tree: 'kenney/nature-kit/tree_oak.glb',
    pine: 'kenney/nature-kit/tree_pineRoundC.glb',
    rock: 'kenney/nature-kit/rock_largeA.glb',
    bush: 'kenney/nature-kit/plant_bush.glb',
    grass: 'kenney/nature-kit/grass_large.glb',
    stone: 'kenney/nature-kit/rock_smallA.glb',
};

export const SOUNDS = {
    swing: ['audio/rpg-audio/knifeSlice.ogg', 'audio/rpg-audio/drawKnife1.ogg'],
    hit: ['audio/impact-sounds/impactGeneric_light_000.ogg', 'audio/impact-sounds/impactGeneric_light_001.ogg', 'audio/impact-sounds/impactGeneric_light_002.ogg'],
    hurt: 'audio/impact-sounds/impactMetal_heavy_000.ogg',
    wave: 'audio/interface-sounds/confirmation_001.ogg',
};

const ARENA = 22;   // 반지름(m)

export function createGame({ world, input, data, rng, ui })
{
    const { scene, camera } = world;
    const P = data.player;
    const fx = createParticles(scene);

    // 무대: 땅 + 둘레의 나무 · 바위 (예쁨보다 읽힘: 땅은 한 색, 적은 어둡고 플레이어는 밝게)
    const ground = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 14, 64), new THREE.MeshStandardMaterial({ color: 0x5f8f4a, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const decoRng = Math.random;
    for (let i = 0; i < 70; ++i)
    {
        const key = ['tree', 'pine', 'rock', 'bush'][i % 4];
        const a = (i / 70) * Math.PI * 2 + decoRng() * 0.2;
        const r = ARENA + 1 + decoRng() * 9;
        const deco = spawn(key, { height: { tree: 5, pine: 6, rock: 1.6, bush: 1.1 }[key] * (0.8 + decoRng() * 0.5) });
        deco.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        deco.rotation.y = decoRng() * Math.PI * 2;
        scene.add(deco);
    }
    // 안쪽은 발에 걸리지 않는 풀 · 돌만 (움직임이 보이게 바닥에 기준점을 준다)
    for (let i = 0; i < 90; ++i)
    {
        const key = i % 5 === 0 ? 'stone' : 'grass';
        const deco = spawn(key, { height: key === 'stone' ? 0.25 : 0.45, shadow: false });
        const a = decoRng() * Math.PI * 2;
        const r = Math.sqrt(decoRng()) * ARENA;
        deco.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        deco.rotation.y = decoRng() * Math.PI * 2;
        scene.add(deco);
    }

    const hero = spawn('hero', { height: 1.8 });
    scene.add(hero);
    const heroAnim = animator(hero, clipsOf('heroAnims'));
    heroAnim.play('Sword_Idle');
    const aim = groundRing(scene, { radius: 0.45, color: 0xffe08a, opacity: 0.8 });
    const reach = groundRing(scene, { radius: P.attackRange, color: 0xffffff, opacity: 0.12 });

    const enemies = [];
    const aimPoint = new THREE.Vector3();
    const s = { score: 0, hp: P.hp, alive: true, waveIndex: 0, toSpawn: 0, spawnTimer: 0, cooldown: 0, swing: -1, hurtTimer: 0, deadTimer: 0, hpScale: 1 };

    function clearEnemies()
    {
        enemies.forEach((e) => scene.remove(e.obj));
        enemies.length = 0;
    }

    function startWave(index)
    {
        const rows = data.waves;
        const row = rows[index % rows.length];
        s.waveIndex = index;
        s.hpScale = row.hpScale * (1 + Math.floor(index / rows.length) * 0.5);
        s.toSpawn = row.count;
        s.spawnTimer = 0.5;
        s.waveRow = row;
        ui.wave(`${index + 1} 웨이브`);
        play('wave', { volume: 0.5 });
    }

    function spawnEnemy(row)
    {
        const def = data.enemies[row.enemy];
        const obj = spawn(def.model, { height: def.height });
        const a = rng() * Math.PI * 2;
        obj.position.set(hero.position.x + Math.cos(a) * 16, 0, hero.position.z + Math.sin(a) * 16).clampLength(0, ARENA);
        scene.add(obj);
        const anim = animator(obj, clipsOf(def.model));
        anim.play('walk', { speed: def.speed / 2 });
        enemies.push({ obj, anim, def, hp: def.hp * s.hpScale, cooldown: def.attackCooldown * rng(), dead: 0, knock: new THREE.Vector3() });
    }

    function damageEnemy(e, amount, from)
    {
        e.hp -= amount;
        flash(e.obj, 0xffffff);
        const dir = e.obj.position.clone().sub(from).setY(0).normalize();
        e.knock.copy(dir).multiplyScalar(7);
        const at = e.obj.position.clone().setY(1);
        fx.burst(at, { tex: 'spark_01.png', color: 0xfff1b0, count: 10, speed: 5 });
        floatText(camera, at, String(amount));
        play('hit');
        world.addShake(0.12);
        if (e.hp <= 0)
        {
            e.dead = 1.2;
            e.anim.play('die', { once: true });
            s.score += e.def.score;
            ui.score(s.score);
            fx.burst(at, { tex: 'smoke_02.png', color: 0x9aa39a, count: 8, speed: 2, size: 1.2, life: 0.8, up: 1, gravity: 0 });
        }
    }

    function hurtHero(amount)
    {
        s.hp -= amount;
        ui.hp(s.hp / P.hp);
        flash(hero, 0xff3030, 0.12);
        world.addShake(0.35);
        play('hurt', { volume: 0.7 });
        fx.burst(hero.position.clone().setY(1.2), { tex: 'circle_05.png', color: 0xff4d4d, count: 8, speed: 3 });
        if (s.hp <= 0 && s.alive === true)
        {
            s.alive = false;
            s.deadTimer = 1.6;
            heroAnim.play('Death01', { once: true });
        }
        else
        {
            heroAnim.play('Hit_Chest', { once: true, then: 'Sword_Idle' });
            s.hurtTimer = 0.25;
        }
    }

    function updateHero(dt)
    {
        groundPoint(camera, input.mouse.x, input.mouse.y, aimPoint);
        aim.position.set(aimPoint.x, 0.03, aimPoint.z);
        const face = aimPoint.clone().sub(hero.position).setY(0);
        if (face.lengthSq() > 0.01)
        {
            hero.rotation.y = Math.atan2(face.x, face.z);
        }
        const move = input.axis();
        const moving = move.x !== 0 || move.z !== 0;
        const slow = s.swing >= 0 || s.hurtTimer > 0 ? 0.35 : 1;
        hero.position.x += move.x * P.speed * slow * dt;
        hero.position.z += move.z * P.speed * slow * dt;
        hero.position.clampLength(0, ARENA);
        reach.position.set(hero.position.x, 0.03, hero.position.z);

        s.cooldown -= dt;
        s.hurtTimer -= dt;
        if (input.mouse.left === true && s.cooldown <= 0)
        {
            s.cooldown = P.attackCooldown;
            s.swing = 0;
            heroAnim.play('Sword_Attack', { once: true, speed: 1.6, then: moving === true ? 'Jog_Fwd_Loop' : 'Sword_Idle' });
            play('swing', { volume: 0.6 });
        }
        if (s.swing >= 0)
        {
            s.swing += dt;
            if (s.swing >= P.attackDelay)
            {
                s.swing = -1;
                const forward = face.normalize();
                const half = (P.attackArc / 2) * Math.PI / 180;
                fx.burst(hero.position.clone().add(forward.clone().multiplyScalar(1.4)).setY(1), { tex: 'slash_02.png', color: 0xffffff, count: 3, speed: 1, size: 2.2, life: 0.2, up: 0, gravity: 0 });
                for (const e of enemies.filter((en) => en.dead === 0))
                {
                    const to = e.obj.position.clone().sub(hero.position).setY(0);
                    if (to.length() <= P.attackRange && forward.angleTo(to.normalize()) <= half)
                    {
                        damageEnemy(e, P.attackDamage, hero.position);
                    }
                }
            }
        }
        else if (s.hurtTimer <= 0 && heroAnim.name !== 'Sword_Attack')
        {
            heroAnim.play(moving === true ? 'Jog_Fwd_Loop' : 'Sword_Idle');
        }
    }

    function updateEnemies(dt)
    {
        for (let i = enemies.length - 1; i >= 0; --i)
        {
            const e = enemies[i];
            if (e.dead > 0)
            {
                e.dead -= dt;
                if (e.dead <= 0)
                {
                    scene.remove(e.obj);
                    enemies.splice(i, 1);
                }
                continue;
            }
            const to = hero.position.clone().sub(e.obj.position).setY(0);
            const dist = to.length();
            e.obj.rotation.y = Math.atan2(to.x, to.z);
            e.obj.position.addScaledVector(e.knock, dt);
            e.knock.multiplyScalar(Math.exp(-dt * 8));
            e.cooldown -= dt;
            if (dist > e.def.attackRange)
            {
                e.obj.position.addScaledVector(to.normalize(), e.def.speed * dt);
                if (e.anim.name !== 'walk' && e.cooldown < e.def.attackCooldown - 0.4)
                {
                    e.anim.play('walk', { speed: e.def.speed / 2 });
                }
            }
            else if (e.cooldown <= 0 && s.alive === true)
            {
                e.cooldown = e.def.attackCooldown;
                e.anim.play('attack-melee-right', { once: true, then: 'walk' });
                hurtHero(e.def.damage);
            }
        }
    }

    return {
        get score() { return s.score; },
        get level() { return s.waveIndex + 1; },
        get alive() { return s.alive; },

        reset()
        {
            clearEnemies();
            Object.assign(s, { score: 0, hp: P.hp, alive: true, cooldown: 0, swing: -1, hurtTimer: 0, deadTimer: 0 });
            hero.position.set(0, 0, 0);
            heroAnim.play('Sword_Idle');
            ui.hp(1);
            ui.score(0);
            startWave(0);
        },

        // 플레이 중에만 부른다. 끝나면 { over: true, score } 를 돌려준다
        update(dt)
        {
            if (s.alive === false)
            {
                s.deadTimer -= dt;
                return s.deadTimer <= 0 ? { over: true, score: s.score, title: '쓰러졌다', note: `${s.waveIndex + 1} 웨이브` } : null;
            }
            updateHero(dt);
            updateEnemies(dt);
            s.spawnTimer -= dt;
            if (s.toSpawn > 0 && s.spawnTimer <= 0)
            {
                spawnEnemy(s.waveRow);
                s.toSpawn -= 1;
                s.spawnTimer = s.waveRow.interval;
            }
            if (s.toSpawn === 0 && enemies.length === 0)
            {
                startWave(s.waveIndex + 1);
            }
            return null;
        },

        // 매 프레임(제목 · 일시정지 포함): 애니 · 효과 · 카메라. 일시정지면 dt = 0
        view(dt)
        {
            heroAnim.update(dt);
            enemies.forEach((e) => e.anim.update(dt));
            fx.update(dt);
            world.follow(hero.position, dt, dt === 0);
        },
    };
}


