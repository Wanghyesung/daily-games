// 기능 : 묘지 적 — 나타남 예고 · 쫓기 · 빨간 원 예고 뒤 공격 · 유령 구슬 · 불탐 · 흡혈 군주 패턴(돌진 · 구슬 고리 · 해골 부르기)
import * as THREE from 'three';
import { spawn, clipsOf, animator, flash } from './engine/assets.js';
import { play } from './engine/sfx.js';
import { floatText } from './engine/fx.js';

const discGeo = new THREE.CircleGeometry(1, 40);
const rectGeo = new THREE.PlaneGeometry(1, 1);
const orbGeo = new THREE.SphereGeometry(0.28, 10, 8);
const orbMat = new THREE.MeshBasicMaterial({ color: 0xc86bff });
const bossOrbMat = new THREE.MeshBasicMaterial({ color: 0xff3355 });

export function createFoes(ctx)
{
    const { scene, camera, world, data, fx, arena, rng } = ctx;
    const A = data.arena;
    const list = [];
    const warns = [];
    const orbs = [];
    const tmp = new THREE.Vector3();

    function decal(geo, color, opacity)
    {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.04;
        m.visible = false;
        scene.add(m);
        return m;
    }

    function clear()
    {
        list.forEach((e) => { scene.remove(e.obj, e.tele, e.rect); });
        warns.forEach((w) => scene.remove(w.mark));
        orbs.forEach((o) => scene.remove(o.mesh));
        list.length = 0;
        warns.length = 0;
        orbs.length = 0;
    }

    // 나타날 자리: 플레이어에서 spawnMinDist 이상, 기둥 밖
    function findSpot(near)
    {
        for (let i = 0; i < 30; ++i)
        {
            const x = near !== undefined ? near.x + (rng() * 2 - 1) * 3 : (rng() * 2 - 1) * (A.halfX - 1.2);
            const z = near !== undefined ? near.z + (rng() * 2 - 1) * 3 : (rng() * 2 - 1) * (A.halfZ - 1.2);
            const far = Math.hypot(x - ctx.hero.obj.position.x, z - ctx.hero.obj.position.z) >= A.spawnMinDist;
            if (far === true && arena.blocked(x, z, 0.8) === false && Math.abs(x) < A.halfX - 1 && Math.abs(z) < A.halfZ - 1)
            {
                return new THREE.Vector3(x, 0, z);
            }
        }
        return new THREE.Vector3((rng() * 2 - 1) * 4, 0, -A.halfZ + 2);
    }

    function warn(type, near)
    {
        if (list.length + warns.length >= A.maxAlive && type !== 'vampire')
        {
            return;
        }
        const pos = findSpot(near);
        const mark = decal(discGeo, 0x9b5cff, 0.5);
        mark.position.set(pos.x, 0.04, pos.z);
        mark.visible = true;
        warns.push({ type, pos, mark, t: type === 'vampire' ? A.spawnWarn * 2 : A.spawnWarn });
    }

    function create(type, pos)
    {
        const def = data.enemies[type];
        const obj = spawn(def.model, { height: def.height });
        obj.position.copy(pos);
        scene.add(obj);
        const anim = animator(obj, clipsOf(def.model));
        anim.play('walk', { speed: def.speed / 2 });
        const e = { type, def, obj, anim, hp: def.hp, max: def.hp, state: 'chase', t: rng() * def.cooldown, knock: new THREE.Vector3(), burn: 0, burnDps: 0, burnTick: 0, dead: 0, tele: decal(discGeo, 0xff3b3b, 0.35), rect: decal(rectGeo, 0xff3b3b, 0.35), pattern: null, aim: new THREE.Vector3(), lungeHit: false };
        list.push(e);
        fx.burst(pos.clone().setY(0.8), { tex: 'smoke_05.png', color: 0x9b5cff, count: 8, speed: 2, size: 1.2, life: 0.5, up: 1, gravity: 0 });
        if (type === 'vampire')
        {
            ctx.ui.boss(1, def.name);
            world.addShake(0.6);
            play('boss', { volume: 0.8 });
        }
        return e;
    }

    function alive()
    {
        return list.filter((e) => e.dead === 0);
    }

    function inArc(from, forward, range, half)
    {
        return alive().filter((e) =>
        {
            tmp.copy(e.obj.position).sub(from).setY(0);
            const d = tmp.length();
            return d <= range + e.def.radius && (d < 0.3 || forward.angleTo(tmp.normalize()) <= half);
        });
    }

    function inRadius(p, r)
    {
        return alive().filter((e) => Math.hypot(e.obj.position.x - p.x, e.obj.position.z - p.z) <= r + e.def.radius);
    }

    function hit(e, amount, from, knock, burnDps)
    {
        if (e.dead !== 0) { return; }
        e.hp -= amount;
        flash(e.obj, 0xffffff);
        tmp.copy(e.obj.position).sub(from).setY(0).normalize();
        e.knock.copy(tmp).multiplyScalar(knock * e.def.knockTake);
        if (burnDps > 0)
        {
            e.burn = data.fx.burnTime;
            e.burnDps = burnDps;
        }
        const at = e.obj.position.clone().setY(e.def.height * 0.6);
        fx.burst(at, { tex: 'spark_01.png', color: 0xfff1b0, count: 8, speed: 5 });
        floatText(camera, at, String(amount), { size: amount >= 25 ? 1.4 : 1 });
        play('hit');
        if (e.type === 'vampire')
        {
            ctx.ui.boss(Math.max(0, e.hp / e.max), e.def.name);
        }
        if (e.hp <= 0)
        {
            kill(e);
        }
    }

    function kill(e)
    {
        e.dead = 1.1;
        e.tele.visible = false;
        e.rect.visible = false;
        e.anim.play('die', { once: true });
        fx.burst(e.obj.position.clone().setY(0.8), { tex: 'smoke_02.png', color: 0x9aa3b8, count: 8, speed: 2, size: 1.2, life: 0.7, up: 1, gravity: 0 });
        play('die', { volume: 0.6 });
        ctx.onKill(e);
    }

    function shootOrb(from, dir, speed, damage, mat)
    {
        const mesh = new THREE.Mesh(orbGeo, mat);
        mesh.position.copy(from).setY(1);
        scene.add(mesh);
        orbs.push({ mesh, vel: dir.clone().setY(0).normalize().multiplyScalar(speed), life: 4, damage });
    }

    function pickPattern(e, dist)
    {
        if (dist <= e.def.range + 0.4)
        {
            return { id: 'swipe', windup: e.def.windup, cooldown: e.def.cooldown, damage: e.def.damage };
        }
        const rows = data.boss.patterns;
        let roll = rng() * rows.reduce((a, r) => a + r.weight, 0);
        for (const r of rows)
        {
            roll -= r.weight;
            if (roll <= 0) { return r; }
        }
        return rows[0];
    }

    function speedK(e)
    {
        return e.type === 'vampire' && e.hp / e.max < data.boss.phase2At ? data.boss.phase2Speed : 1;
    }

    // 예고가 끝난 순간: 실제로 때린다
    function strike(e, heroPos)
    {
        const p = e.pattern;
        if (e.def.ranged === true)
        {
            shootOrb(e.obj.position, tmp.copy(heroPos).sub(e.obj.position), e.def.orbSpeed, e.def.damage, orbMat);
            play('orb', { volume: 0.4 });
        }
        else if (p === null || p.id === 'swipe')
        {
            e.anim.play('attack-melee-right', { once: true, speed: 1.4, then: 'walk' });
            play('swing', { volume: 0.4, pitch: 0.7 });
            if (Math.hypot(heroPos.x - e.obj.position.x, heroPos.z - e.obj.position.z) <= e.def.range + 0.5)
            {
                ctx.hero.hurt(p?.damage ?? e.def.damage);
            }
        }
        else if (p.id === 'lunge')
        {
            e.state = 'lunge';
            e.t = 0.3;
            e.lungeHit = false;
            play('boss', { volume: 0.5, pitch: 1.5 });
            return;
        }
        else if (p.id === 'ring')
        {
            for (let i = 0; i < p.count; ++i)
            {
                const a = (i / p.count) * Math.PI * 2;
                shootOrb(e.obj.position, tmp.set(Math.cos(a), 0, Math.sin(a)), p.speed, p.damage, bossOrbMat);
            }
            play('orb', { volume: 0.7, pitch: 0.7 });
            world.addShake(0.3);
        }
        else if (p.id === 'summon')
        {
            for (let i = 0; i < p.count; ++i)
            {
                warn('skeleton', e.obj.position);
            }
        }
        e.state = 'recover';
        e.t = (p?.cooldown ?? e.def.cooldown) * speedK(e);
    }

    function updateOne(e, dt, heroPos)
    {
        const def = e.def;
        tmp.copy(heroPos).sub(e.obj.position).setY(0);
        const dist = tmp.length();
        const dir = tmp.clone().normalize();
        e.obj.position.addScaledVector(e.knock, dt);
        e.knock.multiplyScalar(Math.exp(-dt * 8));
        if (e.burn > 0)
        {
            e.burn -= dt;
            e.burnTick -= dt;
            if (e.burnTick <= 0)
            {
                e.burnTick = data.fx.burnTick;
                fx.burst(e.obj.position.clone().setY(1), { tex: 'flame_01.png', color: 0xff8a2a, count: 2, speed: 0.5, size: 0.6, life: 0.4, up: 1.5, gravity: 0 });
                hit(e, Math.round(e.burnDps * data.fx.burnTick), e.obj.position, 0, 0);
                if (e.dead !== 0) { return; }
            }
        }
        e.t -= dt;
        if (e.state === 'chase' || e.state === 'recover')
        {
            e.obj.rotation.y = Math.atan2(dir.x, dir.z);
            let want = def.ranged === true ? (dist > def.keep ? 1 : -0.6) : (dist > def.range * 0.8 ? 1 : 0);
            const mult = e.state === 'recover' ? 0.4 : 1;
            e.obj.position.addScaledVector(dir, want * def.speed * mult * dt / speedK(e));
            const ready = e.t <= 0 && e.state === 'chase';
            if (e.state === 'recover' && e.t <= 0) { e.state = 'chase'; e.t = 0; }
            const inReach = def.ranged === true ? dist < def.range : (e.type === 'vampire' ? true : dist <= def.range);
            if (ready === true && inReach === true && ctx.hero.alive === true)
            {
                e.pattern = e.type === 'vampire' ? pickPattern(e, dist) : null;
                e.state = 'windup';
                e.t = (e.pattern?.windup ?? def.windup) * speedK(e);
                e.aim.copy(dir);
                e.anim.play('idle');
            }
            else if (want !== 0 && e.anim.name !== 'walk' && e.anim.name !== 'attack-melee-right')
            {
                e.anim.play('walk', { speed: def.speed / 2 });
            }
        }
        else if (e.state === 'windup')
        {
            const total = (e.pattern?.windup ?? def.windup) * speedK(e);
            const k = 1 - Math.max(0, e.t) / total;
            if (e.pattern?.id === 'lunge')
            {
                const len = e.pattern.dist;
                e.rect.visible = true;
                e.rect.scale.set(e.pattern.width, len * k, 1);
                e.rect.position.copy(e.obj.position).addScaledVector(e.aim, len * k / 2).setY(0.04);
                e.rect.rotation.z = -Math.atan2(e.aim.x, -e.aim.z);
                e.obj.rotation.y = Math.atan2(e.aim.x, e.aim.z);
            }
            else if (def.ranged === false)
            {
                const r = e.pattern?.id === 'ring' || e.pattern?.id === 'summon' ? 2.2 : def.range;
                e.tele.visible = true;
                e.tele.scale.setScalar(r * (0.3 + 0.7 * k));
                e.tele.position.set(e.obj.position.x, 0.04, e.obj.position.z);
            }
            else if (k > 0.5)
            {
                flash(e.obj, 0xc86bff, 0.05);
            }
            if (e.t <= 0)
            {
                e.tele.visible = false;
                e.rect.visible = false;
                strike(e, heroPos);
            }
        }
        else if (e.state === 'lunge')
        {
            e.obj.position.addScaledVector(e.aim, (e.pattern.dist / 0.3) * dt);
            fx.burst(e.obj.position.clone().setY(1), { tex: 'smoke_04.png', color: 0x802040, count: 1, speed: 0.5, size: 1.4, life: 0.4, up: 0, gravity: 0 });
            if (e.lungeHit === false && dist < def.radius + 0.9)
            {
                e.lungeHit = ctx.hero.hurt(e.pattern.damage);
            }
            if (e.t <= 0)
            {
                e.state = 'recover';
                e.t = e.pattern.cooldown * speedK(e);
            }
        }
        arena.resolve(e.obj.position, def.radius);
    }

    function update(dt)
    {
        const heroPos = ctx.hero.obj.position;
        for (let i = warns.length - 1; i >= 0; --i)
        {
            const w = warns[i];
            w.t -= dt;
            w.mark.scale.setScalar(0.4 + Math.sin(w.t * 20) * 0.08 + (1 - w.t) * 0.5);
            if (w.t <= 0)
            {
                scene.remove(w.mark);
                warns.splice(i, 1);
                create(w.type, w.pos);
            }
        }
        for (let i = list.length - 1; i >= 0; --i)
        {
            const e = list[i];
            if (e.dead > 0)
            {
                e.dead -= dt;
                if (e.dead <= 0)
                {
                    scene.remove(e.obj, e.tele, e.rect);
                    list.splice(i, 1);
                }
                continue;
            }
            updateOne(e, dt, heroPos);
        }
        // 서로 겹치지 않게 살짝 밀기
        const live = alive();
        for (let i = 0; i < live.length; ++i)
        {
            for (let j = i + 1; j < live.length; ++j)
            {
                const a = live[i].obj.position;
                const b = live[j].obj.position;
                const min = live[i].def.radius + live[j].def.radius;
                const d = Math.hypot(a.x - b.x, a.z - b.z);
                if (d < min && d > 0.001)
                {
                    const push = (min - d) / 2 / d;
                    const dx = (a.x - b.x) * push;
                    const dz = (a.z - b.z) * push;
                    a.x += dx; a.z += dz; b.x -= dx; b.z -= dz;
                }
            }
        }
        for (let i = orbs.length - 1; i >= 0; --i)
        {
            const o = orbs[i];
            o.mesh.position.addScaledVector(o.vel, dt);
            o.life -= dt;
            const p = o.mesh.position;
            let gone = o.life <= 0 || Math.abs(p.x) > A.halfX + 1 || Math.abs(p.z) > A.halfZ + 1 || arena.blocked(p.x, p.z, 0.2);
            if (gone === false && Math.hypot(p.x - heroPos.x, p.z - heroPos.z) < 0.65)
            {
                gone = ctx.hero.hurt(o.damage) || ctx.hero.invulnerable === false;
            }
            if (gone === true)
            {
                scene.remove(o.mesh);
                orbs.splice(i, 1);
            }
        }
    }

    // 보스가 쓰러지면 남은 적 · 예고를 모두 걷는다
    function wipe()
    {
        warns.forEach((w) => scene.remove(w.mark));
        warns.length = 0;
        alive().forEach((e) => hit(e, e.hp, e.obj.position, 0, 0));
    }

    return {
        clear, warn, update, wipe, inArc, inRadius, hit,
        get count() { return alive().length + warns.length; },
        animate(dt) { list.forEach((e) => e.anim.update(dt)); },
    };
}
