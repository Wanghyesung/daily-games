// 기능 : 무대 — 펠트 탁자 · 나무 테두리 · 바닥 · 촛불 · 소품 · 주인장(해골) · 동전 더미 자리
import * as THREE from 'three';
import { spawn, clipsOf, animator } from './engine/assets.js';

export function buildStage(scene)
{
    // ── 무대: 펠트 탁자 · 나무 테두리 · 바닥 · 촛불 · 소품 · 주인장
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(10, 6.6), new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 1 }));
    felt.rotation.x = -Math.PI / 2;
    felt.position.z = 0.2;
    felt.receiveShadow = true;
    scene.add(felt);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.8 });
    for (const [w, d, x, z] of [[10.8, 0.4, 0, -3.3], [10.8, 0.4, 0, 3.7], [0.4, 7.4, -5.2, 0.2], [0.4, 7.4, 5.2, 0.2]])
{
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), wood);
        rim.position.set(x, 0.1, z);
        rim.castShadow = true;
        rim.receiveShadow = true;
        scene.add(rim);
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.2;
floor.receiveShadow = true;
scene.add(floor);
const keepRow = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshStandardMaterial({ color: 0x173f2a, roughness: 1 }));
keepRow.rotation.x = -Math.PI / 2;
keepRow.position.set(0, 0.01, 2.65);
scene.add(keepRow);
for (const [key, h, x, y, z, ry] of [['candles', 0.7, -4.4, 0, -2.6, 0], ['candles', 0.7, 4.4, 0, -2.6, 1],
    ['barrel', 1.6, -7.5, -2.2, -4, 0], ['barrel', 1.6, -8.6, -2.2, -2.6, 1], ['chest', 1.0, 7.6, -2.2, -3.6, -0.6], ['chair', 2.0, 7.2, -2.2, -1.6, -1.4],
    ['column', 6, -9, -2.2, -6, 0], ['column', 6, 9, -2.2, -6, 0]])
{
        const o = spawn(key, { height: h });
        o.position.set(x, y, z);
        o.rotation.y = ry;
        scene.add(o);
}
for (const x of [-4.4, 4.4])
{
        const light = new THREE.PointLight(0xffa64d, 6, 9, 1.6);
        light.position.set(x, 1.2, -2.6);
        scene.add(light);
}
const keeper = spawn('keeper', { height: 2.3 });
keeper.position.set(0, -1.3, -4.6);
scene.add(keeper);
const keeperAnim = animator(keeper, clipsOf('keeper'));
keeperAnim.play('idle');
const coinPile = new THREE.Group();
coinPile.position.set(-4.4, 0, 3.0);
scene.add(coinPile);

    // 동전 더미 — 가진 동전 수만큼(최대 24) 쌓는다
    function pile(n)
    {
        const want = Math.min(24, n);
        while (coinPile.children.length < want)
        {
            const c = spawn('coin', { height: 0.14, shadow: false });
            const k = coinPile.children.length;
            c.position.set((k % 3) * 0.32 - 0.3, Math.floor(k / 3) * 0.1, (k % 2) * 0.2);
            coinPile.add(c);
        }
        while (coinPile.children.length > want)
        {
            coinPile.remove(coinPile.children[coinPile.children.length - 1]);
        }
    }
    return { keeperAnim, pile };
}
