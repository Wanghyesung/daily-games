// 기능 : 게임 내용 — 3인칭 카피바라가 귤탄을 쏴 양아치 고양이 8 웨이브를 넘기고 왕초를 쓰러뜨린다
//   숫자는 data.js, 모델 · 소리 이름은 lib/assets/INDEX.md · LIST.md
import * as THREE from 'three';
import { flash } from './engine/assets.js';
import { play } from './engine/sfx.js';
import { createParticles, floatText } from './engine/fx.js';
import { buildArena } from './arena.js';
import { buildCapybara, buildOrange, spring } from './critters.js';
import { createCats } from './cats.js';

export const INFO = {
    title: '귤총 카피바라',
    sub: '머리에 총을 묶은 카피바라가 양아치 고양이 패거리에게서 세상을 구한다',
    help: 'WASD 이동 · 마우스 시점 · 왼쪽 클릭 쏘기 · R 장전 · Space 통굴리기 · Esc 일시정지 · M 소리',
    world: { sky: 0xa8d4f0, fog: [40, 95], fov: 62, shadowSize: 26, exposure: 1.05 },
};

// lib/assets 기준 경로
export const MODELS = {
    gun: 'kenney/blaster-kit/blaster-d.glb',
    houseA: 'kenney/city-kit-suburban/building-type-a.glb',
    houseB: 'kenney/city-kit-suburban/building-type-b.glb',
    houseC: 'kenney/city-kit-suburban/building-type-c.glb',
    houseD: 'kenney/city-kit-suburban/building-type-d.glb',
    houseE: 'kenney/city-kit-suburban/building-type-e.glb',
    houseF: 'kenney/city-kit-suburban/building-type-f.glb',
    houseG: 'kenney/city-kit-suburban/building-type-g.glb',
    houseH: 'kenney/city-kit-suburban/building-type-h.glb',
    treeL: 'kenney/city-kit-suburban/tree-large.glb',
    treeS: 'kenney/city-kit-suburban/tree-small.glb',
};

export const SOUNDS = {
    shoot: ['audio/sci-fi-sounds/laserSmall_000.ogg', 'audio/sci-fi-sounds/laserSmall_001.ogg', 'audio/sci-fi-sounds/laserSmall_002.ogg'],
    hit: ['audio/impact-sounds/impactSoft_medium_000.ogg', 'audio/impact-sounds/impactSoft_medium_001.ogg', 'audio/impact-sounds/impactSoft_medium_002.ogg'],
    pop: ['audio/impact-sounds/impactPunch_heavy_000.ogg', 'audio/impact-sounds/impactPunch_heavy_001.ogg'],
    hurt: 'audio/impact-sounds/impactPlate_heavy_000.ogg',
    swipe: 'audio/rpg-audio/knifeSlice.ogg',
    throw: 'audio/rpg-audio/cloth1.ogg',
    splat: 'audio/sci-fi-sounds/slime_000.ogg',
    slam: 'audio/sci-fi-sounds/lowFrequency_explosion_000.ogg',
    reload: 'audio/interface-sounds/switch_002.ogg',
    empty: 'audio/interface-sounds/error_004.ogg',
    roll: 'audio/impact-sounds/footstep_grass_000.ogg',
    pickup: 'audio/interface-sounds/confirmation_002.ogg',
    wave: 'audio/interface-sounds/confirmation_001.ogg',
};

const $ = (id) => document.getElementById(id);
// 디버그: 주소에 ?debug=1 을 붙이면 N 키로 이번 웨이브를 바로 끝낸다 (왕초 확인용)
const DEBUG = new URLSearchParams(location.search).get('debug') === '1';

export function createGame({ world, input, data, rng, ui })
{
    const { scene, camera } = world;
    const P = data.player;
    const C = data.camera;
    const fx = createParticles(scene);
    camera.fov = C.fov;
    camera.updateProjectionMatrix();
    buildArena(scene, data.arena.radius);

    const capy = buildCapybara(P.height);
    const hero = capy.root;
    scene.add(hero);

    const s = { score: 0, hp: P.hp, alive: true, wave: 0, queue: [], spawnTimer: 0, escortLeft: 0, escortTimer: 0, nextWave: -1, won: false, endTimer: 0, kills: 0,
        yaw: 0, pitch: C.pitchStart, fireCd: 0, ammo: P.mag, reload: 0, roll: 0, rollCd: 0, invuln: 0, shake: 0, cheer: 0, look: { dx: 0, dy: 0 } };
    const rollDir = new THREE.Vector3();
    const bullets = [];
    const oranges = [];
    const v = { dir: new THREE.Vector3(), cam: new THREE.Vector3(), anchor: new THREE.Vector3(), aim: new THREE.Vector3(), muzzle: new THREE.Vector3(), c: new THREE.Vector3(), seg: new THREE.Vector3() };
    const bulletGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const bulletMat = new THREE.MeshStandardMaterial({ color: 0xffa020, emissive: 0xff7a00, emissiveIntensity: 2 });

    window.addEventListener('mousemove', (e) => { s.look.dx += e.movementX ?? 0; s.look.dy += e.movementY ?? 0; });

    const cats = createCats({
        scene, camera, data, rng, fx, hero,
        hurtHero,
        shake: (a) => { s.shake = Math.min(1.2, s.shake + a); },
        onKill(cat)
        {
            s.score += cat.def.score;
            s.kills += 1;
            ui.score(s.score);
            if (rng() < data.pickups.orange.chance && cat.type !== 'boss')
            {
                const o = buildOrange();
                o.position.copy(cat.body.root.position).setY(0.4);
                o.position.clampLength(0, data.arena.radius - 1);
                scene.add(o);
                oranges.push({ obj: o, life: data.pickups.orange.life });
            }
            if (cat.type === 'boss')
            {
                s.won = true;
                s.endTimer = 2.5;
                banner('세상을 구했다!', '왕초 고양이가 별이 되었다');
            }
        },
    });

    let bannerTimer = 0;
    function banner(big, small)
    {
        $('banner-big').textContent = big;
        $('banner-small').textContent = small;
        $('banner').classList.remove('hidden');
        bannerTimer = 2.6;
    }

    function ammoUi()
    {
        $('ammo').textContent = s.reload > 0 ? '장전 중' : `${s.ammo} / ${P.mag}`;
        $('ammo').classList.toggle('low', s.ammo <= 3 && s.reload <= 0);
    }

    function hurtHero(amount, from)
    {
        if (s.alive === false || s.roll > 0 || s.invuln > 0)
        {
            return;
        }
        s.hp -= amount;
        s.invuln = P.hurtInvuln;
        ui.hp(s.hp / P.hp);
        flash(hero, 0xff3030, 0.15);
        s.shake = Math.min(1.2, s.shake + 0.5);
        play('hurt', { volume: 0.7 });
        // 휘청: 맞은 쪽 반대로 몸이 홱 기운다
        const side = Math.sign((hero.position.x - from.x) * Math.cos(s.yaw) - (hero.position.z - from.z) * Math.sin(s.yaw)) || 1;
        capy.pose.tiltV = (capy.pose.tiltV ?? 0) + side * 14;
        fx.burst(hero.position.clone().setY(0.8), { tex: 'circle_05.png', color: 0xff4d4d, count: 10, speed: 4 });
        const el = $('hurt');
        el.classList.remove('on');
        void el.offsetWidth;
        el.classList.add('on');
        if (s.hp <= 0)
        {
            s.alive = false;
            s.endTimer = 2.2;
            capy.pose.roll = 0;
        }
    }

    function startWave(i)
    {
        const row = data.waves[i];
        s.wave = i;
        s.queue = Array.from({ length: row.count }, () => rng.pick(row.mix));
        s.spawnTimer = 0.8;
        s.escortLeft = row.escortCount ?? 0;
        s.escortTimer = row.escortInterval ?? 0;
        ui.wave(`${i + 1} / ${data.waves.length} 웨이브`);
        banner(`${i + 1} 웨이브`, row.note);
        play('wave', { volume: 0.5 });
    }

    // 생성 위치: 카메라 앞쪽 반원의 가장자리(화면 밖에서 갑자기 붙지 않게)
    function spawnPos()
    {
        const a = Math.atan2(-Math.sin(s.yaw), -Math.cos(s.yaw)) + (rng() - 0.5) * 2.4;
        const p = new THREE.Vector3(hero.position.x + Math.cos(a) * 15, 0, hero.position.z + Math.sin(a) * 15);
        return p.clampLength(0, data.arena.radius - 0.5);
    }

    function updateSpawns(dt)
    {
        const row = data.waves[s.wave];
        s.spawnTimer -= dt;
        if (s.queue.length > 0 && s.spawnTimer <= 0 && cats.list.length < data.arena.maxCats)
        {
            cats.spawn(s.queue.pop(), spawnPos());
            s.spawnTimer = row.interval;
        }
        if (s.escortLeft > 0 && s.queue.length === 0)
        {
            s.escortTimer -= dt;
            if (s.escortTimer <= 0)
            {
                cats.spawn(row.escort, spawnPos());
                s.escortLeft -= 1;
                s.escortTimer = row.escortInterval;
            }
        }
        if (s.nextWave < 0 && s.won === false && s.queue.length === 0 && cats.living === 0 && (s.escortLeft === 0 || row.escort === undefined))
        {
            s.nextWave = 2.4;
            s.cheer = 1.4;   // 만세
            if (s.wave + 1 < data.waves.length)
            {
                banner('웨이브 정리!', '카피바라 만세');
            }
            else
            {
                s.won = true;
                s.endTimer = 2.5;
                banner('세상을 구했다!', '양아치 고양이 패거리가 사라졌다');
            }
        }
        if (s.nextWave >= 0)
        {
            s.nextWave -= dt;
            if (s.nextWave < 0 && s.wave + 1 < data.waves.length)
            {
                startWave(s.wave + 1);
            }
        }
    }

    function aimRay()
    {
        const cp = Math.cos(s.pitch);
        v.dir.set(-Math.sin(s.yaw) * cp, -Math.sin(s.pitch), -Math.cos(s.yaw) * cp);
        v.anchor.set(Math.cos(s.yaw) * C.shoulder, C.height, -Math.sin(s.yaw) * C.shoulder).add(hero.position).setY(C.height);
        v.cam.copy(v.anchor).addScaledVector(v.dir, -C.distance);
        if (v.cam.y < 0.3)
        {
            v.cam.y = 0.3;
        }
    }

    function aimPoint()
    {
        // 화면 가운데 줄 위에서 가장 가까운 고양이, 없으면 땅 · 먼 곳
        let best = v.dir.y < -0.01 ? -v.cam.y / v.dir.y : 80;
        best = Math.min(best, 80);
        for (const c of cats.list)
        {
            if (c.dead > 0)
            {
                continue;
            }
            cats.center(c, v.c).sub(v.cam);
            const t = v.c.dot(v.dir);
            if (t > C.distance && t < best && v.c.lengthSq() - t * t < c.body.radius * c.body.radius * 1.4)
            {
                best = t;
            }
        }
        return v.aim.copy(v.cam).addScaledVector(v.dir, best);
    }

    function fire()
    {
        s.fireCd = P.fireRate;
        s.ammo -= 1;
        capy.muzzle(v.muzzle);
        const target = aimPoint();
        const dir = target.clone().sub(v.muzzle).normalize();
        const mesh = new THREE.Mesh(bulletGeo, bulletMat);
        mesh.position.copy(v.muzzle);
        scene.add(mesh);
        bullets.push({ mesh, vel: dir.multiplyScalar(P.bulletSpeed), life: P.bulletLife });
        fx.burst(v.muzzle, { tex: 'muzzle_02.png', color: 0xffd080, count: 2, speed: 0.5, size: 0.9, life: 0.08, up: 0, gravity: 0 });
        capy.pose.squashV = (capy.pose.squashV ?? 0) - 5;   // 반동에 몸이 납작
        s.shake = Math.min(1.2, s.shake + 0.05);
        play('shoot', { volume: 0.35 });
        if (s.ammo === 0)
        {
            startReload();
        }
        ammoUi();
    }

    function startReload()
    {
        if (s.reload > 0 || s.ammo === P.mag)
        {
            return;
        }
        s.reload = P.reloadTime;
        play('reload', { volume: 0.6 });
        ammoUi();
    }

    function updateHero(dt)
    {
        s.yaw -= s.look.dx * C.sensitivity;
        s.pitch = Math.min(C.pitchMax, Math.max(C.pitchMin, s.pitch + s.look.dy * C.sensitivity));
        s.look.dx = 0;
        s.look.dy = 0;
        const f = { x: -Math.sin(s.yaw), z: -Math.cos(s.yaw) };
        const r = { x: Math.cos(s.yaw), z: -Math.sin(s.yaw) };
        const a = input.axis();   // z: 위(W) = -1
        const mx = r.x * a.x - f.x * a.z;
        const mz = r.z * a.x - f.z * a.z;
        const moving = a.x !== 0 || a.z !== 0;
        s.rollCd -= dt;
        s.invuln -= dt;
        if (input.wasPressed('Space') === true && s.roll <= 0 && s.rollCd <= 0)
        {
            s.roll = P.rollTime;
            s.rollCd = P.rollCooldown;
            rollDir.set(moving === true ? mx : f.x, 0, moving === true ? mz : f.z).normalize();
            play('roll', { volume: 0.8, pitch: 0.7 });
            fx.burst(hero.position.clone().setY(0.2), { tex: 'smoke_02.png', color: 0xd8c8a8, count: 6, speed: 2, size: 0.8, life: 0.4, up: 0.3, gravity: 0 });
        }
        if (s.roll > 0)
        {
            s.roll -= dt;
            hero.position.addScaledVector(rollDir, P.rollSpeed * dt);
            hero.rotation.y = Math.atan2(rollDir.x, rollDir.z);
            capy.pose.roll = (1 - Math.max(0, s.roll) / P.rollTime) * Math.PI * 2;
            if (s.roll <= 0)
            {
                capy.pose.roll = 0;
                capy.pose.squashV = -6;
            }
        }
        else
        {
            const slow = s.reload > 0 ? 0.6 : 1;
            hero.position.x += mx * P.speed * slow * dt;
            hero.position.z += mz * P.speed * slow * dt;
            hero.rotation.y = s.yaw + Math.PI;
        }
        hero.position.clampLength(0, data.arena.radius);

        s.fireCd -= dt;
        if (input.wasPressed('KeyR') === true)
        {
            startReload();
        }
        if (s.reload > 0)
        {
            s.reload -= dt;
            capy.pose.shake = 1;
            capy.pose.gunSpin = (1 - s.reload / P.reloadTime) * Math.PI * 4;
            if (s.reload <= 0)
            {
                s.ammo = P.mag;
                capy.pose.shake = 0;
                capy.pose.gunSpin = 0;
                ammoUi();
            }
        }
        else if (input.mouse.left === true && s.fireCd <= 0 && s.roll <= 0)
        {
            if (s.ammo > 0)
            {
                fire();
            }
        }
        if (input.mouse.clicked === true && s.ammo === 0 && s.reload <= 0)
        {
            play('empty', { volume: 0.4 });
        }
        s.moving = moving || s.roll > 0;
    }

    function updateBullets(dt)
    {
        for (let i = bullets.length - 1; i >= 0; --i)
        {
            const b = bullets[i];
            const from = b.mesh.position.clone();
            b.mesh.position.addScaledVector(b.vel, dt);
            b.life -= dt;
            let dead = b.life <= 0 || b.mesh.position.y < 0;
            v.seg.copy(b.mesh.position).sub(from);
            const len2 = v.seg.lengthSq();
            for (const c of cats.list)
            {
                if (dead === true || c.dead > 0)
                {
                    continue;
                }
                cats.center(c, v.c);
                const t = Math.max(0, Math.min(1, v.c.clone().sub(from).dot(v.seg) / len2));
                const closest = from.clone().addScaledVector(v.seg, t);
                if (closest.distanceTo(v.c) <= c.body.radius + 0.13)
                {
                    cats.hit(c, P.damage, b.vel.clone().setY(0).normalize());
                    hitMarker();
                    dead = true;
                }
            }
            if (dead === true)
            {
                if (b.mesh.position.y < 0.1)
                {
                    fx.burst(b.mesh.position.clone().setY(0.1), { tex: 'spark_01.png', color: 0xffa040, count: 3, speed: 2 });
                }
                scene.remove(b.mesh);
                bullets.splice(i, 1);
            }
        }
    }

    function hitMarker()
    {
        const el = $('cross');
        el.classList.remove('hit');
        void el.offsetWidth;
        el.classList.add('hit');
    }

    function updateOranges(dt)
    {
        for (let i = oranges.length - 1; i >= 0; --i)
        {
            const o = oranges[i];
            o.life -= dt;
            o.obj.position.y = 0.4 + Math.abs(Math.sin(o.life * 4)) * 0.3;
            o.obj.rotation.y += dt * 3;
            o.obj.visible = o.life > 2.5 || Math.sin(o.life * 20) > 0;
            const near = o.obj.position.distanceTo(hero.position.clone().setY(0.4)) < data.pickups.orange.radius;
            if (near === true && s.alive === true)
            {
                s.hp = Math.min(P.hp, s.hp + data.pickups.orange.heal);
                ui.hp(s.hp / P.hp);
                floatText(camera, o.obj.position, `+${data.pickups.orange.heal}`, { color: '#ffb347', size: 1.2 });
                fx.burst(o.obj.position.clone(), { tex: 'star_06.png', color: 0xffb347, count: 8, speed: 3 });
                play('pickup', { volume: 0.6 });
                capy.pose.squashV = 7;
            }
            if (near === true || o.life <= 0)
            {
                scene.remove(o.obj);
                oranges.splice(i, 1);
            }
        }
    }

    function clearAll()
    {
        cats.clear();
        bullets.forEach((b) => scene.remove(b.mesh));
        oranges.forEach((o) => scene.remove(o.obj));
        bullets.length = 0;
        oranges.length = 0;
    }

    return {
        get score() { return s.score; },
        get level() { return s.wave + 1; },
        get alive() { return s.alive; },

        reset()
        {
            clearAll();
            Object.assign(s, { score: 0, hp: P.hp, alive: true, won: false, endTimer: 0, nextWave: -1, kills: 0, yaw: 0, pitch: C.pitchStart, fireCd: 0, ammo: P.mag, reload: 0, roll: 0, rollCd: 0, invuln: 0, shake: 0, cheer: 0 });
            s.look.dx = 0;
            s.look.dy = 0;
            Object.assign(capy.pose, { squash: 0, tilt: 0, roll: 0, shake: 0, stand: 0, gunSpin: 0, headTurn: 0, lean: 0 });
            hero.position.set(0, 0, 8);
            hero.rotation.set(0, Math.PI, 0);
            ui.hp(1);
            ui.score(0);
            ammoUi();
            startWave(0);
        },

        update(dt)
        {
            if (s.alive === false || s.won === true)
            {
                cats.update(dt);
                s.endTimer -= dt;
                if (s.endTimer <= 0)
                {
                    return s.won === true
                        ? { over: true, score: s.score, title: '세상을 구했다', note: `고양이 ${s.kills}마리를 날려 보냈다` }
                        : { over: true, score: s.score, title: '카피바라가 뻗었다', note: `${s.wave + 1} 웨이브 · 고양이 ${s.kills}마리` };
                }
                return null;
            }
            updateHero(dt);
            if (DEBUG === true && input.wasPressed('KeyN') === true)
            {
                if (s.wave + 1 < data.waves.length)
                {
                    s.queue.length = 0;
                }
                s.escortLeft = 0;
                cats.list.filter((c) => c.dead === 0).forEach((c) => cats.hit(c, 99999, new THREE.Vector3(0, 0, 1)));
            }
            cats.update(dt);
            updateBullets(dt);
            updateOranges(dt);
            updateSpawns(dt);
            return null;
        },

        // 매 프레임(제목 · 일시정지 포함): 몸짓 · 효과 · 카메라. 일시정지면 dt = 0
        view(dt)
        {
            const p = capy.pose;
            s.cheer -= dt;
            const dead = s.alive === false;
            spring(p, 'squash', 0, dt);
            spring(p, 'tilt', dead === true ? Math.PI * 0.95 : 0, dt, 90, 7);
            spring(p, 'stand', s.cheer > 0 || s.won === true ? 1 : 0, dt, 80, 8);
            // 멍: 가만히 서 있으면 가끔 고개를 홱 돌려 카메라를 본다
            const idleStare = s.moving !== true && Math.sin(p.t * 0.7) > 0.85;
            spring(p, 'headTurn', idleStare === true ? Math.PI * 0.85 : 0, dt, 50, 6);
            capy.apply(dt, s.moving === true && dead === false, dead);
            fx.update(dt);
            bannerTimer -= dt;
            if (bannerTimer <= 0)
            {
                $('banner').classList.add('hidden');
            }
            aimRay();
            camera.position.copy(v.cam);
            if (s.shake > 0)
            {
                camera.position.x += (Math.random() - 0.5) * s.shake * 0.5;
                camera.position.y += (Math.random() - 0.5) * s.shake * 0.5;
                s.shake = Math.max(0, s.shake - dt * 3);
            }
            camera.lookAt(v.anchor.clone().addScaledVector(v.dir, 10));
            world.sun.position.copy(hero.position).add(new THREE.Vector3(14, 26, 10));
            world.sun.target.position.copy(hero.position);
        },
    };
}
