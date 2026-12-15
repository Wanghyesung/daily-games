// 기능 : 건설 터 · 건물(석궁탑 · 대포탑 · 채굴기) — 짓기 · 강화 · 쏘기 · 부서짐 · 새벽 수입
import * as THREE from 'three';
import { spawn, flash } from './engine/assets.js';
import { play } from './engine/sfx.js';
import { groundRing, floatText } from './engine/fx.js';

const PAD_REACH = 1.7;

export function createBase(ctx)
{
    const { scene, data, fx, camera } = ctx;
    const defs = Object.fromEntries(data.buildings.map((b) => [b.id, b]));
    const pads = data.pads.map((p, i) =>
    {
        const pos = new THREE.Vector3(p.x, 0, p.z);
        const ring = groundRing(scene, { radius: 1.4, color: 0xfff1c2, opacity: 0.45 });
        ring.position.set(p.x, 0.04, p.z);
        const plate = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 1 }));
        plate.rotation.x = -Math.PI / 2;
        plate.position.set(p.x, 0.02, p.z);
        plate.receiveShadow = true;
        scene.add(plate);
        return { index: i, pos, ring, b: null };
    });
    const shots = [];

    function makeModel(def)
    {
        const g = new THREE.Group();
        let head = null;
        if (def.id === 'ballista')
        {
            g.add(spawn('towerSq', { height: 1.6 }));
            head = spawn('ballista', { height: 0.9 });
        }
        else if (def.id === 'cannon')
        {
            g.add(spawn('towerRound', { height: 1.6 }));
            head = spawn('cannon', { height: 0.9 });
        }
        else
        {
            g.add(spawn('frame', { height: 1.3 }));
            const c = spawn('crystal', { height: 1.4 });
            c.position.y = 0.2;
            g.add(c);
        }
        if (head !== null)
        {
            head.position.y = 1.55;
            g.add(head);
        }
        return { g, head };
    }

    function stat(b, key)
    {
        return b.def[key] * Math.pow(b.def.levelScale, b.level - 1);
    }

    function place(pad, def)
    {
        const { g, head } = makeModel(def);
        g.position.copy(pad.pos);
        g.scale.setScalar(0.01);
        scene.add(g);
        pad.b = { def, level: 1, obj: g, head, hp: def.hp, cool: 0, grow: 0, pips: [] };
        pad.ring.material.color.set(0x7fe3ff);
        addPip(pad);
    }

    function addPip(pad)
    {
        const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: 0x7fe3ff, emissive: 0x2a9fd6, emissiveIntensity: 1.4 }));
        pip.position.set(-0.4 + pad.b.pips.length * 0.4, 2.9, 0);
        pad.b.obj.add(pip);
        pad.b.pips.push(pip);
    }

    function celebrate(pad, text)
    {
        const at = pad.pos.clone().setY(1.6);
        fx.burst(at, { tex: 'star_06.png', color: 0x9fe8ff, count: 18, speed: 4, size: 0.7, life: 0.7, up: 3 });
        floatText(camera, at, text, { color: '#9fe8ff' });
        play('build', { volume: 0.7 });
        ctx.world.addShake(0.15);
    }

    // 손잡이: 파수꾼이 서 있는 터 / 짓기 / 강화. 돌려주는 값은 안내 글
    function padAt(pos)
    {
        return pads.find((p) => p.pos.distanceTo(new THREE.Vector3(pos.x, 0, pos.z)) <= PAD_REACH) ?? null;
    }

    function tip(pad)
    {
        if (pad === null)
        {
            return '';
        }
        if (pad.b === null)
        {
            return data.buildings.map((d, i) => `${i + 1} ${d.name} ${d.cost[0]}`).join(' · ') + ' (수정)';
        }
        const b = pad.b;
        const next = b.def.cost[b.level];
        return next === undefined ? `${b.def.name} ${b.level}단계 (최고)` : `E ${b.def.name} ${b.level + 1}단계로 강화 · 수정 ${next}`;
    }

    function tryBuild(pad, def)
    {
        if (pad.b !== null || ctx.spend(def.cost[0]) === false)
        {
            return false;
        }
        place(pad, def);
        celebrate(pad, def.name);
        return true;
    }

    function tryUpgrade(pad)
    {
        const b = pad.b;
        if (b === null || b.level >= b.def.cost.length || ctx.spend(b.def.cost[b.level]) === false)
        {
            return false;
        }
        b.level += 1;
        b.hp = stat(b, 'hp');
        b.grow = 0;
        addPip(pad);
        celebrate(pad, `${b.level}단계`);
        return true;
    }

    function destroy(pad)
    {
        const at = pad.pos.clone().setY(1);
        fx.burst(at, { tex: 'smoke_04.png', color: 0x8b8b8b, count: 14, speed: 3, size: 1.6, life: 0.9, up: 2, gravity: 0 });
        fx.burst(at, { tex: 'flame_03.png', color: 0xff8a3d, count: 10, speed: 5 });
        floatText(camera, at, `${pad.b.def.name} 부서짐`, { color: '#ff7a7a' });
        play('boom');
        ctx.world.addShake(0.4);
        scene.remove(pad.b.obj);
        pad.b = null;
        pad.ring.material.color.set(0xfff1c2);
    }

    function hit(pad, amount)
    {
        if (pad.b === null)
        {
            return;
        }
        pad.b.hp -= amount;
        flash(pad.b.obj, 0xff3b3b, 0.1);
        if (pad.b.hp <= 0)
        {
            destroy(pad);
        }
    }

    function fire(pad, target)
    {
        const b = pad.b;
        const from = pad.pos.clone().setY(2);
        const to = target.obj.position.clone();
        const cannon = b.def.splash > 0;
        const mesh = new THREE.Mesh(
            cannon ? new THREE.SphereGeometry(0.22, 10, 8) : new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6),
            new THREE.MeshStandardMaterial({ color: cannon ? 0x2b2b2b : 0xffe6a0, emissive: cannon ? 0x000000 : 0xffc04d, emissiveIntensity: 1 }),
        );
        mesh.position.copy(from);
        scene.add(mesh);
        const time = cannon ? 0.7 : from.distanceTo(to) / 30;
        shots.push({ mesh, from, to, t: 0, time, cannon, target, damage: stat(b, 'damage'), splash: b.def.splash });
        play(cannon ? 'cannon' : 'bow', { volume: 0.4 });
        if (b.head !== null)
        {
            b.head.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
        }
    }

    function update(dt, foes)
    {
        for (const pad of pads)
        {
            const b = pad.b;
            if (b === null)
            {
                pad.ring.material.opacity = 0.3 + Math.sin(ctx.time * 3 + pad.index) * 0.15;
                continue;
            }
            b.grow = Math.min(1, b.grow + dt * 3);
            const pop = b.grow < 1 ? 1 + Math.sin(b.grow * Math.PI) * 0.25 : 1;
            b.obj.scale.setScalar(Math.max(0.01, b.grow) * pop);
            b.pips.forEach((p, i) => { p.rotation.y += dt * 2; p.position.y = 2.9 + Math.sin(ctx.time * 3 + i) * 0.08; });
            if (b.def.range <= 0)
            {
                continue;
            }
            b.cool -= dt;
            if (b.cool <= 0)
            {
                const target = foes.nearest(pad.pos, b.def.range);
                if (target !== null)
                {
                    b.cool = b.def.cooldown;
                    fire(pad, target);
                }
            }
        }
        for (let i = shots.length - 1; i >= 0; --i)
        {
            const s = shots[i];
            s.t += dt;
            const k = Math.min(1, s.t / s.time);
            if (s.cannon === false && s.target.dead === 0)
            {
                s.to.copy(s.target.obj.position);
            }
            s.mesh.position.lerpVectors(s.from, s.to, k);
            if (s.cannon === true)
            {
                s.mesh.position.y += Math.sin(k * Math.PI) * 3;
            }
            else
            {
                s.mesh.lookAt(s.to);
                s.mesh.rotateX(Math.PI / 2);
            }
            if (k >= 1)
            {
                scene.remove(s.mesh);
                shots.splice(i, 1);
                if (s.cannon === true)
                {
                    fx.burst(s.to.clone(), { tex: 'flame_03.png', color: 0xffa24d, count: 12, speed: 4, size: 0.9 });
                    play('boom', { volume: 0.35 });
                    foes.splash(s.to, s.splash, s.damage);
                }
                else if (s.target.dead === 0)
                {
                    foes.damage(s.target, s.damage, s.from);
                }
            }
        }
    }

    // 새벽: 수입을 세고 건물을 고친다
    function dawn()
    {
        let income = 0;
        for (const pad of pads)
        {
            if (pad.b !== null)
            {
                pad.b.hp = stat(pad.b, 'hp');
                const gain = Math.round(stat(pad.b, 'income'));
                if (gain > 0)
                {
                    income += gain;
                    floatText(camera, pad.pos.clone().setY(2.4), `+${gain}`, { color: '#7fe3ff' });
                    fx.burst(pad.pos.clone().setY(1.5), { tex: 'star_06.png', color: 0x7fe3ff, count: 8, speed: 2 });
                }
            }
        }
        return income;
    }

    function reset()
    {
        pads.forEach((p) => { if (p.b !== null) { scene.remove(p.b.obj); } p.b = null; p.ring.material.color.set(0xfff1c2); });
        shots.forEach((s) => scene.remove(s.mesh));
        shots.length = 0;
    }

    function nearestBuilding(pos)
    {
        let best = null;
        let bestD = Infinity;
        for (const pad of pads)
        {
            const d = pad.b === null ? Infinity : pad.pos.distanceTo(new THREE.Vector3(pos.x, 0, pos.z));
            if (d < bestD)
            {
                best = pad;
                bestD = d;
            }
        }
        return best;
    }

    return {
        pads, defs, padAt, tip, tryBuild, tryUpgrade, hit, update, dawn, reset, nearestBuilding,
        get count() { return pads.filter((p) => p.b !== null).length; },
    };
}
