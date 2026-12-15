// 기능 : UFO(출현 · 날기 · 빔) · 파수꾼 마력탄 · 수정 조각 · 출현문과 오늘 밤 방향 예고
import * as THREE from 'three';
import { spawn, flash } from './engine/assets.js';
import { play } from './engine/sfx.js';
import { floatText, groundRing } from './engine/fx.js';

const HOVER = 1.7;
const CORE_R = 1.6;

export function createFoes(ctx)
{
    const { scene, data, fx, camera, rng } = ctx;
    const defs = Object.fromEntries(data.enemies.map((e) => [e.id, e]));
    const list = [];
    const bolts = [];
    const shards = [];
    const beams = [];
    const night = { queue: [], timer: 0, interval: 1, lanes: [] };

    // 출현문 + 예고 화살표(낮에 오늘 밤 올 문만 빨갛게)
    const gates = data.gates.map((g) =>
    {
        const pos = new THREE.Vector3(g.x, 0, g.z);
        const pad = spawn('gate', { height: 0.5 });
        pad.position.copy(pos);
        scene.add(pad);
        const arrows = new THREE.Group();
        for (let i = 0; i < 3; ++i)
        {
            const a = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 3), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.8 }));
            a.rotation.x = Math.PI / 2;
            a.position.z = 2.5 + i * 2.2;
            arrows.add(a);
        }
        arrows.position.set(pos.x, 0.25, pos.z);
        arrows.lookAt(0, 0.25, 0);
        arrows.visible = false;
        scene.add(arrows);
        const light = new THREE.PointLight(0xff3b3b, 0, 10, 1.5);
        light.position.set(pos.x, 2, pos.z);
        scene.add(light);
        return { pos, arrows, light };
    });

    // 밤 계획: lanes 개의 문을 seed 로 고르고, 마리 순서를 섞는다
    function plan(row)
    {
        const order = [0, 1, 2, 3].sort(() => rng() - 0.5);
        night.lanes = order.slice(0, row.lanes);
        night.queue = [];
        data.enemies.forEach((e) => { for (let i = 0; i < (row[e.id] ?? 0); ++i) { night.queue.push(e.id); } });
        night.queue.sort(() => rng() - 0.5);
        night.interval = row.interval;
        night.timer = 1;
        gates.forEach((g, i) => { g.arrows.visible = night.lanes.includes(i); });
    }

    function showWarning(on, t)
    {
        gates.forEach((g, i) =>
        {
            const active = on === true && night.lanes.includes(i);
            g.arrows.visible = active;
            g.light.intensity = active ? 18 : 0;
            g.arrows.children.forEach((a, k) => { a.material.opacity = 0.35 + 0.5 * Math.max(0, Math.sin(t * 4 - k)); });
        });
    }

    function spawnOne(id)
    {
        const def = defs[id];
        const gate = gates[night.lanes[Math.floor(rng() * night.lanes.length)]];
        const obj = spawn(def.model, { height: def.height });
        const side = new THREE.Vector3(-gate.pos.z, 0, gate.pos.x).normalize().multiplyScalar((rng() - 0.5) * 6);
        obj.position.copy(gate.pos).add(side).setY(HOVER);
        scene.add(obj);
        const mark = groundRing(scene, { radius: def.height * 0.7, color: 0xff3b3b, opacity: 0.85 });   // 적 발밑 빨간 고리 — 밤에도 위치가 읽힌다
        const glow = new THREE.PointLight(0xff4040, 6, 5, 1.5);
        glow.position.y = -0.4;
        obj.add(glow);
        list.push({ obj, mark, def, hp: def.hp * ctx.hpScale, cool: def.cooldown * rng(), dead: 0, t: rng() * 6, knock: new THREE.Vector3() });
        fx.burst(obj.position.clone(), { tex: 'magic_02.png', color: 0xff5050, count: 8, speed: 2 });
    }

    function beam(from, to, color)
    {
        const len = from.distanceTo(to);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
        mesh.position.lerpVectors(from, to, 0.5);
        mesh.lookAt(to);
        mesh.rotateX(Math.PI / 2);
        scene.add(mesh);
        beams.push({ mesh, t: 0.18 });
    }

    function dropShards(pos, n)
    {
        for (let i = 0; i < n; ++i)
        {
            const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshStandardMaterial({ color: 0x7fe3ff, emissive: 0x38b6ff, emissiveIntensity: 1.6 }));
            const a = rng() * Math.PI * 2;
            mesh.position.set(pos.x, 0.5, pos.z);
            scene.add(mesh);
            shards.push({ mesh, vx: Math.cos(a) * 2.5, vz: Math.sin(a) * 2.5, life: data.core.shardLife, pull: false });
        }
    }

    function damage(e, amount, from)
    {
        if (e.dead > 0)
        {
            return;
        }
        e.hp -= amount;
        flash(e.obj, 0xffffff, 0.07);
        e.knock.copy(e.obj.position).sub(from).setY(0).normalize().multiplyScalar(3);
        const at = e.obj.position.clone();
        fx.burst(at, { tex: 'spark_01.png', color: 0xfff1b0, count: 6, speed: 4 });
        floatText(camera, at, String(Math.round(amount)), { size: 0.8 });
        play('hit', { volume: 0.5 });
        if (e.hp <= 0)
        {
            e.dead = 0.6;
            ctx.addScore(e.def.score);
            fx.burst(at, { tex: 'smoke_02.png', color: 0x9aa39a, count: 10, speed: 3, size: 1.3, life: 0.8, up: 1, gravity: 0 });
            fx.burst(at, { tex: 'flame_03.png', color: 0xff7a3d, count: 10, speed: 5, size: 0.8 });
            play('boom', { volume: 0.6 });
            ctx.world.addShake(0.18);
            dropShards(at, e.def.drop);
        }
    }

    function nearest(pos, range)
    {
        let best = null;
        let bestD = range;
        for (const e of list)
        {
            const d = e.dead === 0 ? Math.hypot(e.obj.position.x - pos.x, e.obj.position.z - pos.z) : Infinity;
            if (d < bestD)
            {
                best = e;
                bestD = d;
            }
        }
        return best;
    }

    function splash(pos, radius, amount)
    {
        list.filter((e) => e.dead === 0 && Math.hypot(e.obj.position.x - pos.x, e.obj.position.z - pos.z) <= radius).forEach((e) => damage(e, amount, pos));
    }

    function shoot(from, dir)
    {
        const P = data.player;
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc9f6ff }));
        mesh.position.copy(from);
        scene.add(mesh);
        bolts.push({ mesh, v: dir.clone().multiplyScalar(P.shotSpeed), life: P.shotLife });
    }

    function updateEnemy(e, dt)
    {
        e.t += dt;
        const pos = e.obj.position;
        // 목표: 가까운 파수꾼 > (약탈선이면) 가까운 건물 > 수정탑
        const hero = ctx.hero.position;
        let goal = new THREE.Vector3(0, 0, 0);
        let reach = e.def.range + CORE_R;
        let kind = 'core';
        let pad = null;
        if (e.def.targets === 'building')
        {
            pad = ctx.base.nearestBuilding(pos);
            if (pad !== null)
            {
                goal = pad.pos;
                reach = e.def.range + 0.8;
                kind = 'building';
            }
        }
        if (ctx.heroAlive === true && Math.hypot(hero.x - pos.x, hero.z - pos.z) <= e.def.range + 0.6)
        {
            goal = hero;
            reach = e.def.range + 0.6;
            kind = 'hero';
        }
        const to = new THREE.Vector3(goal.x - pos.x, 0, goal.z - pos.z);
        const dist = to.length();
        pos.addScaledVector(e.knock, dt);
        e.knock.multiplyScalar(Math.exp(-dt * 6));
        if (dist > reach)
        {
            pos.addScaledVector(to.normalize(), e.def.speed * dt);
        }
        pos.y = HOVER + Math.sin(e.t * 3) * 0.15;
        e.obj.rotation.y += dt * 2;
        e.cool -= dt;
        if (dist <= reach + 0.2 && e.cool <= 0)
        {
            e.cool = e.def.cooldown;
            const at = kind === 'core' ? new THREE.Vector3(0, 2.5, 0) : new THREE.Vector3(goal.x, 1, goal.z);
            beam(pos.clone(), at, 0xff3b3b);
            play('zap', { volume: 0.35 });
            if (kind === 'core') { ctx.hitCore(e.def.damage); }
            else if (kind === 'building') { ctx.base.hit(pad, e.def.damage); }
            else { ctx.hurtHero(e.def.damage); }
        }
    }

    function update(dt)
    {
        night.timer -= dt;
        if (night.queue.length > 0 && night.timer <= 0)
        {
            spawnOne(night.queue.pop());
            night.timer = night.interval;
        }
        for (let i = list.length - 1; i >= 0; --i)
        {
            const e = list[i];
            if (e.dead > 0)
            {
                e.dead -= dt;
                e.obj.position.y -= dt * 3;
                e.obj.rotation.z += dt * 6;
                if (e.dead <= 0)
                {
                    scene.remove(e.obj, e.mark);
                    list.splice(i, 1);
                }
                continue;
            }
            updateEnemy(e, dt);
            e.mark.position.set(e.obj.position.x, 0.05, e.obj.position.z);
        }
        for (let i = bolts.length - 1; i >= 0; --i)
        {
            const b = bolts[i];
            b.mesh.position.addScaledVector(b.v, dt);
            b.life -= dt;
            const hitE = list.find((e) => e.dead === 0 && e.obj.position.distanceTo(b.mesh.position) <= e.def.height * 0.75 + 0.3);
            if (hitE !== undefined)
            {
                damage(hitE, data.player.shotDamage, b.mesh.position.clone().sub(b.v));
            }
            if (hitE !== undefined || b.life <= 0)
            {
                scene.remove(b.mesh);
                bolts.splice(i, 1);
            }
        }
    }

    // 낮 · 밤 모두: 조각 줍기 · 빔 사라짐
    function updateLoose(dt)
    {
        const P = data.player;
        const hero = ctx.hero.position;
        for (let i = shards.length - 1; i >= 0; --i)
        {
            const s = shards[i];
            const m = s.mesh.position;
            s.life -= dt;
            const d = Math.hypot(hero.x - m.x, hero.z - m.z);
            if (ctx.heroAlive === true && d <= P.magnet)
            {
                s.pull = true;
            }
            if (s.pull === true && ctx.heroAlive === true)
            {
                const k = Math.min(1, dt * 10);
                m.x += (hero.x - m.x) * k;
                m.z += (hero.z - m.z) * k;
            }
            else
            {
                m.x += s.vx * dt;
                m.z += s.vz * dt;
                s.vx *= Math.exp(-dt * 4);
                s.vz *= Math.exp(-dt * 4);
            }
            m.y = 0.5 + Math.sin(ctx.time * 4 + i) * 0.12;
            s.mesh.rotation.y += dt * 3;
            s.mesh.visible = s.life > 3 || Math.sin(s.life * 20) > 0;
            if (ctx.heroAlive === true && d <= P.pickup)
            {
                ctx.gain(1, m.clone());
            }
            if ((ctx.heroAlive === true && d <= P.pickup) || s.life <= 0)
            {
                scene.remove(s.mesh);
                shards.splice(i, 1);
            }
        }
        for (let i = beams.length - 1; i >= 0; --i)
        {
            beams[i].t -= dt;
            beams[i].mesh.material.opacity = Math.max(0, beams[i].t / 0.18);
            if (beams[i].t <= 0)
            {
                scene.remove(beams[i].mesh);
                beams.splice(i, 1);
            }
        }
    }

    function reset()
    {
        [...list.map((e) => e.obj), ...list.map((e) => e.mark), ...bolts.map((b) => b.mesh), ...shards.map((s) => s.mesh), ...beams.map((b) => b.mesh)].forEach((o) => scene.remove(o));
        list.length = 0;
        bolts.length = 0;
        shards.length = 0;
        beams.length = 0;
        night.queue = [];
    }

    return {
        plan, showWarning, beam, update, updateLoose, shoot, damage, splash, nearest, reset,
        get cleared() { return night.queue.length === 0 && list.length === 0; },
        get left() { return night.queue.length + list.filter((e) => e.dead === 0).length; },
    };
}
