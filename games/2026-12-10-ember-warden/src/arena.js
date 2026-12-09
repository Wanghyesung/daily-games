// 기능 : 마당(방) 짓기 — 바닥 · 둘레 울타리 · 비석 장식 · 부딪히는 기둥. 마당이 바뀌면 지우고 다시 짓는다
import * as THREE from 'three';
import { spawn } from './engine/assets.js';

export function createArena(scene, data)
{
    const A = data.arena;
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(A.halfX * 2 + 30, A.halfZ * 2 + 30),
        new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    // 싸우는 마당은 한 톤 밝게 — 경계가 바로 읽히게
    const yard = new THREE.Mesh(
        new THREE.PlaneGeometry(A.halfX * 2, A.halfZ * 2),
        new THREE.MeshStandardMaterial({ color: 0x46505c, roughness: 0.95 }),
    );
    yard.rotation.x = -Math.PI / 2;
    yard.position.y = 0.01;
    yard.receiveShadow = true;
    scene.add(yard);

    const group = new THREE.Group();
    scene.add(group);
    const pillars = [];   // { x, z, r }
    const lights = [];

    function put(key, x, z, height, rotY = 0, shadow = true)
    {
        const o = spawn(key, { height, shadow });
        o.position.set(x, 0, z);
        o.rotation.y = rotY;
        group.add(o);
        return o;
    }

    function clear()
    {
        group.clear();
        pillars.length = 0;
        lights.length = 0;
    }

    // 둘레: 쇠울타리 · 비석 · 소나무. 앞쪽(카메라 쪽)은 낮은 것만 두어 가리지 않게
    function build(room, rng)
    {
        clear();
        const step = 3;
        for (let x = -A.halfX; x <= A.halfX; x += step)
        {
            put('fence', x, -A.halfZ - 0.6, 1.2);
            put('gravestone', x + 1, A.halfZ + 1.2 + rng() * 0.8, 0.7, rng() * 0.4 - 0.2, false);
        }
        for (let z = -A.halfZ; z <= A.halfZ; z += step)
        {
            put('fence', -A.halfX - 0.6, z, 1.2, Math.PI / 2);
            put('fence', A.halfX + 0.6, z, 1.2, Math.PI / 2);
        }
        for (let i = 0; i < 10; ++i)
        {
            const side = i % 2 === 0 ? -1 : 1;
            put('pine', side * (A.halfX + 2.5 + rng() * 3), -A.halfZ + rng() * A.halfZ * 2, 4 + rng() * 2, rng() * 6);
            put('tomb', -A.halfX + rng() * A.halfX * 2, -A.halfZ - 2.5 - rng() * 3, 1.2 + rng() * 0.6, rng() * 0.6 - 0.3);
        }
        // 네 귀퉁이 불바구니: 따뜻한 빛
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
        {
            const x = sx * (A.halfX - 0.6);
            const z = sz * (A.halfZ - 0.6);
            put('brazier', x, z, 2.6);
            const l = new THREE.PointLight(0xff9a3c, 18, 9, 1.6);
            l.position.set(x, 1.8, z);
            group.add(l);
            lights.push(l);
            pillars.push({ x, z, r: 0.6 });
        }
        // 안쪽 기둥: 가운데 · 플레이어 시작점은 비운다
        let tries = 0;
        while (pillars.length < 4 + room.pillars && tries < 60)
        {
            tries += 1;
            const x = (rng() * 2 - 1) * (A.halfX - 3);
            const z = (rng() * 2 - 1) * (A.halfZ - 3);
            const nearStart = Math.hypot(x, z - (A.halfZ - 2)) < 4;
            const crowded = pillars.some((p) => Math.hypot(p.x - x, p.z - z) < 5);
            if (nearStart === true || crowded === true || Math.hypot(x, z) < 2.5)
            {
                continue;
            }
            put('pillar', x, z, 2.6, rng() * 6);
            pillars.push({ x, z, r: 0.8 });
        }
    }

    // 원(x, z, r)을 마당 · 기둥 밖으로 밀어낸다
    function resolve(pos, r)
    {
        pos.x = Math.max(-A.halfX + r, Math.min(A.halfX - r, pos.x));
        pos.z = Math.max(-A.halfZ + r, Math.min(A.halfZ - r, pos.z));
        for (const p of pillars)
        {
            const dx = pos.x - p.x;
            const dz = pos.z - p.z;
            const d = Math.hypot(dx, dz);
            const min = p.r + r;
            if (d < min && d > 0.0001)
            {
                pos.x = p.x + (dx / d) * min;
                pos.z = p.z + (dz / d) * min;
            }
        }
    }

    function blocked(x, z, r)
    {
        return pillars.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r);
    }

    return { build, resolve, blocked, pillars, lights };
}
