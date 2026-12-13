// 기능 : 양아치 고양이 무리 — 쫓기 · 할퀴기 예고 · 생선 던지기 · 왕초 내려찍기 · 맞으면 출렁 · 죽으면 빙글빙글 하늘로
import * as THREE from 'three';
import { buildCat, buildFish, spring } from './critters.js';
import { flash } from './engine/assets.js';
import { play } from './engine/sfx.js';
import { groundRing, floatText } from './engine/fx.js';

export function createCats({ scene, camera, data, rng, fx, hero, hurtHero, onKill, shake })
{
    const T = data.throws;
    const list = [];
    const fishes = [];
    const tmp = new THREE.Vector3();

    function spawnCat(type, pos)
    {
        const def = data.cats[type];
        const body = buildCat(def);
        body.root.position.copy(pos);
        scene.add(body.root);
        const cat = { type, def, body, hp: def.hp, state: 'move', timer: 0, cooldown: def.cooldown * rng(), knock: new THREE.Vector3(), vel: new THREE.Vector3(), dead: 0, spinV: 0, ring: null, from: new THREE.Vector3(), to: new THREE.Vector3() };
        body.pose.squash = -0.5;   // 땅에서 퐁 튀어나온다
        list.push(cat);
        return cat;
    }

    function center(cat, out)
    {
        return out.copy(cat.body.root.position).setY(cat.body.root.position.y + cat.def.height * 0.5);
    }

    function removeRing(cat)
    {
        if (cat.ring !== null)
        {
            scene.remove(cat.ring);
            cat.ring = null;
        }
    }

    function hit(cat, amount, dir)
    {
        if (cat.dead > 0)
        {
            return;
        }
        cat.hp -= amount;
        flash(cat.body.root, 0xffffff, 0.06);
        cat.body.pose.squashV = (cat.body.pose.squashV ?? 0) + 6;   // 쭉 늘어났다 출렁
        cat.knock.addScaledVector(dir, cat.type === 'boss' ? 0.6 : 3.5);
        const at = center(cat, new THREE.Vector3());
        fx.burst(at, { tex: 'spark_01.png', color: 0xffc070, count: 6, speed: 4 });
        floatText(camera, at, String(amount), { size: 0.8 });
        play('hit', { volume: 0.5 });
        if (cat.hp <= 0)
        {
            die(cat, dir);
        }
    }

    function die(cat, dir)
    {
        cat.dead = 1.8;
        cat.state = 'dead';
        removeRing(cat);
        // 빙글빙글 하늘로 날아간다
        cat.vel.set(dir.x * 6 + (rng() - 0.5) * 4, 9 + rng() * 4, dir.z * 6 + (rng() - 0.5) * 4);
        cat.spinV = 14 + rng() * 10;
        const at = center(cat, new THREE.Vector3());
        fx.burst(at, { tex: 'star_06.png', color: 0xfff2a0, count: 10, speed: 6, size: 0.7, life: 0.6 });
        floatText(camera, at, `+${cat.def.score}`, { color: '#9fffb0', size: 1.2 });
        play('pop', { volume: 0.8 });
        shake(cat.type === 'boss' ? 1.0 : 0.15);
        onKill(cat);
    }

    function throwFish(cat)
    {
        const from = center(cat, new THREE.Vector3());
        const to = hero.position.clone().setY(0);
        const dist = from.distanceTo(to);
        const obj = buildFish();
        obj.position.copy(from);
        scene.add(obj);
        const ring = groundRing(scene, { radius: T.fishRadius, color: 0xff3030, opacity: 0.7 });
        ring.position.set(to.x, 0.04, to.z);
        fishes.push({ obj, ring, from, to, t: 0, time: Math.max(0.5, dist / T.fishSpeed), damage: cat.def.damage });
        play('throw', { volume: 0.5 });
    }

    function startSlam(cat)
    {
        cat.state = 'air';
        cat.timer = 0;
        cat.from.copy(cat.body.root.position);
        cat.to.copy(hero.position).setY(0);
        cat.ring = groundRing(scene, { radius: T.slamRadius, color: 0xff2020, opacity: 0.75 });
        cat.ring.position.set(cat.to.x, 0.05, cat.to.z);
        play('throw', { volume: 0.8, pitch: 0.6 });
    }

    function landSlam(cat)
    {
        removeRing(cat);
        cat.state = 'cool';
        cat.timer = cat.def.cooldown * 0.5;
        cat.body.pose.squashV = -9;
        fx.burst(cat.to.clone().setY(0.3), { tex: 'smoke_02.png', color: 0xd8c8a8, count: 18, speed: 7, size: 1.6, life: 0.7, up: 0.5, gravity: 0 });
        shake(0.9);
        play('slam');
        if (hero.position.distanceTo(cat.to) <= T.slamRadius)
        {
            hurtHero(cat.def.damage, cat.to);
        }
    }

    function updateCat(cat, dt, others)
    {
        const root = cat.body.root;
        const def = cat.def;
        if (cat.state === 'dead')
        {
            cat.dead -= dt;
            cat.vel.y += 6 * dt;   // 중력 반대로 — 하늘로 빨려 올라간다
            root.position.addScaledVector(cat.vel, dt);
            root.rotation.y += cat.spinV * dt;
            root.rotation.z += cat.spinV * 0.4 * dt;
            spring(cat.body.pose, 'squash', Math.sin(cat.dead * 20) * 0.3, dt);
            cat.body.apply(dt, 1, 0);
            if (cat.dead <= 0)
            {
                fx.burst(root.position.clone(), { tex: 'star_06.png', color: 0xffffff, count: 4, speed: 1, size: 1.4, life: 0.4, gravity: 0 });
                scene.remove(root);
                return false;
            }
            return true;
        }
        const to = tmp.copy(hero.position).sub(root.position).setY(0);
        const dist = to.length();
        to.normalize();
        cat.cooldown -= dt;
        let speed = 0;
        if (cat.state === 'air')
        {
            cat.timer += dt;
            const k = Math.min(1, cat.timer / T.slamAir);
            root.position.lerpVectors(cat.from, cat.to, k);
            root.position.y = Math.sin(k * Math.PI) * T.slamHeight;
            root.rotation.x = -k * Math.PI * 2;   // 공중제비
            if (k >= 1)
            {
                root.rotation.x = 0;
                root.position.y = 0;
                landSlam(cat);
            }
        }
        else if (cat.state === 'windup')
        {
            cat.timer -= dt;
            root.rotation.y = Math.atan2(to.x, to.z);
            if (cat.timer <= 0)
            {
                cat.state = 'cool';
                cat.timer = def.cooldown * 0.5;
                cat.cooldown = def.cooldown;
                if (def.ranged === true)
                {
                    throwFish(cat);
                }
                else
                {
                    cat.body.pose.lean = 0.9;   // 앞으로 확 덮친다
                    cat.body.pose.leanV = 0;
                    if (dist <= def.range + 0.7)
                    {
                        hurtHero(def.damage, root.position);
                    }
                    play('swipe', { volume: 0.6 });
                }
            }
        }
        else
        {
            if (cat.state === 'cool')
            {
                cat.timer -= dt;
                if (cat.timer <= 0)
                {
                    cat.state = 'move';
                }
            }
            root.rotation.y = Math.atan2(to.x, to.z);
            let want = 0;
            if (def.ranged === true)
            {
                want = dist > def.range ? 1 : dist < def.range * 0.55 ? -0.7 : 0;
            }
            else
            {
                want = dist > def.range * 0.8 ? 1 : 0;
            }
            speed = def.speed * want * (cat.state === 'cool' ? 0.4 : 1);
            root.position.addScaledVector(to, speed * dt);
            if (cat.state === 'move' && cat.cooldown <= 0)
            {
                if (def.slam === true && dist > def.range && dist < 16)
                {
                    cat.cooldown = def.cooldown;
                    startSlam(cat);
                }
                else if (dist <= def.range || (def.ranged === true && dist < def.range + 5))
                {
                    cat.state = 'windup';
                    cat.timer = def.windup;
                    flash(root, 0xff2020, def.windup);   // 빨갛게 = 곧 때린다
                }
            }
        }
        // 밀려남 · 서로 밀어내기 · 광장 안
        root.position.addScaledVector(cat.knock, dt);
        cat.knock.multiplyScalar(Math.exp(-dt * 7));
        if (cat.state !== 'air')
        {
            for (const o of others)
            {
                if (o === cat || o.dead > 0 || o.state === 'air')
                {
                    continue;
                }
                const dx = root.position.x - o.body.root.position.x;
                const dz = root.position.z - o.body.root.position.z;
                const min = cat.body.radius + o.body.radius;
                const d2 = dx * dx + dz * dz;
                if (d2 < min * min && d2 > 1e-6)
                {
                    const d = Math.sqrt(d2);
                    root.position.x += (dx / d) * (min - d) * 0.5;
                    root.position.z += (dz / d) * (min - d) * 0.5;
                }
            }
            // 카피바라 몸을 뚫고 들어오지 않게
            const hx = root.position.x - hero.position.x;
            const hz = root.position.z - hero.position.z;
            const hd = Math.hypot(hx, hz);
            const hmin = cat.body.radius + 0.5;
            if (hd < hmin && hd > 1e-4)
            {
                root.position.x = hero.position.x + (hx / hd) * hmin;
                root.position.z = hero.position.z + (hz / hd) * hmin;
            }
            const r = Math.hypot(root.position.x, root.position.z);
            if (r > data.arena.radius)
            {
                root.position.x *= data.arena.radius / r;
                root.position.z *= data.arena.radius / r;
            }
        }
        spring(cat.body.pose, 'squash', 0, dt);
        spring(cat.body.pose, 'lean', 0, dt, 60, 8);
        cat.body.apply(dt, Math.abs(speed) / 3, cat.state === 'windup' ? 1 : 0);
        return true;
    }

    function updateFish(dt)
    {
        for (let i = fishes.length - 1; i >= 0; --i)
        {
            const f = fishes[i];
            f.t += dt;
            const k = Math.min(1, f.t / f.time);
            f.obj.position.lerpVectors(f.from, f.to, k);
            f.obj.position.y += Math.sin(k * Math.PI) * 4;
            f.obj.rotation.z += dt * 18;
            f.ring.material.opacity = 0.4 + 0.4 * Math.sin(f.t * 20) ** 2;
            if (k >= 1)
            {
                fx.burst(f.to.clone().setY(0.3), { tex: 'circle_05.png', color: 0x8fd0ff, count: 10, speed: 4 });
                play('splat', { volume: 0.6 });
                if (hero.position.distanceTo(f.to) <= data.throws.fishRadius)
                {
                    hurtHero(f.damage, f.to);
                }
                scene.remove(f.obj, f.ring);
                fishes.splice(i, 1);
            }
        }
    }

    return {
        list,
        spawn: spawnCat,
        hit,
        center,
        update(dt)
        {
            for (let i = list.length - 1; i >= 0; --i)
            {
                if (updateCat(list[i], dt, list) === false)
                {
                    list.splice(i, 1);
                }
            }
            updateFish(dt);
        },
        // 웨이브가 끝났나: 살아 있는 고양이가 없으면
        get living() { return list.filter((c) => c.dead === 0).length; },
        clear()
        {
            list.forEach((c) => { removeRing(c); scene.remove(c.body.root); });
            fishes.forEach((f) => scene.remove(f.obj, f.ring));
            list.length = 0;
            fishes.length = 0;
        },
        // 일시정지에도 그리기만 (몸짓 갱신은 update 에서)
    };
}
