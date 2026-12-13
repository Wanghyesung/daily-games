// 기능 : 무대 — 교외 주택가 광장. 가운데는 비우고(싸우는 곳) 둘레에 집 · 나무
import * as THREE from 'three';
import { spawn } from './engine/assets.js';

export function buildArena(scene, radius)
{
    const grass = new THREE.Mesh(new THREE.CircleGeometry(radius + 30, 64), new THREE.MeshStandardMaterial({ color: 0x6da552, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    scene.add(grass);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(radius + 0.5, 64), new THREE.MeshStandardMaterial({ color: 0xcfc3ad, roughness: 0.95 }));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);
    // 바닥 무늬: 움직임이 보이게 타일 줄
    const tiles = new THREE.Mesh(new THREE.RingGeometry(4, 4.3, 48), new THREE.MeshStandardMaterial({ color: 0xa89c86 }));
    tiles.rotation.x = -Math.PI / 2;
    tiles.position.y = 0.015;
    scene.add(tiles);
    for (let r = 9; r < radius; r += 5)
    {
        const ring = tiles.clone();
        ring.geometry = new THREE.RingGeometry(r, r + 0.3, 64);
        scene.add(ring);
    }
    const curb = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.5, 0.25, 6, 96), new THREE.MeshStandardMaterial({ color: 0xe8e2d6 }));
    curb.rotation.x = -Math.PI / 2;
    curb.receiveShadow = true;
    scene.add(curb);

    const houses = ['houseA', 'houseB', 'houseC', 'houseD', 'houseE', 'houseF', 'houseG', 'houseH'];
    const count = 14;
    for (let i = 0; i < count; ++i)
    {
        const a = (i / count) * Math.PI * 2;
        const r = radius + 9;
        const house = spawn(houses[i % houses.length], { height: 6.5 });
        house.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        house.rotation.y = Math.atan2(-house.position.x, -house.position.z);
        scene.add(house);
        const tree = spawn(i % 2 === 0 ? 'treeL' : 'treeS', { height: i % 2 === 0 ? 5.5 : 3.5 });
        const b = a + Math.PI / count;
        tree.position.set(Math.cos(b) * (radius + 3.5), 0, Math.sin(b) * (radius + 3.5));
        scene.add(tree);
    }
}
