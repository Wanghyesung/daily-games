// 기능 : 카피바라 · 양아치 고양이를 도형으로 짓고, 엉뚱한 몸짓(뒤뚱 · 찌그러짐 · 부르르 · 날아가기)을 코드로 움직인다
//   lib/assets 에 동물 모델이 없어 상자 · 공 · 원통으로 짓는다 (spec '물어볼 것')
import * as THREE from 'three';
import { spawn } from './engine/assets.js';

const mats = new Map();
function mat(color, opt = {})
{
    const key = `${color}:${JSON.stringify(opt)}`;
    if (mats.has(key) === false)
    {
        mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opt }));
    }
    // 번쩍임(flash)이 개체마다 따로 먹도록 복제
    return mats.get(key).clone();
}

function part(geo, material, x, y, z, parent)
{
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
}

// 용수철: o[key] 가 target 으로 출렁이며 돌아간다 (엉뚱한 몸짓의 바탕)
export function spring(o, key, target, dt, k = 120, damp = 9)
{
    // 느린 프레임에도 터지지 않게 잘게 나눠 푼다
    const v = `${key}V`;
    const n = Math.ceil(dt / 0.008);
    const h = dt / Math.max(1, n);
    for (let i = 0; i < n; ++i)
    {
        const vel = o[v] ?? 0;
        o[v] = vel + ((target - o[key]) * k - vel * damp) * h;
        o[key] += o[v] * h;
    }
}

// 카피바라: 뭉툭한 통 몸 + 네모 머리 + 짧은 다리 + 머리 위에 묶은 총
export function buildCapybara(height)
{
    const root = new THREE.Group();
    const body = new THREE.Group();          // 찌그러짐 · 구르기는 여기에 (몸 가운데가 중심)
    body.position.y = 0.5;
    root.add(body);
    const inner = new THREE.Group();
    inner.position.y = -0.5;
    body.add(inner);
    const fur = mat(0x9a6a43);
    const dark = mat(0x5b3a22);
    const torso = part(new THREE.SphereGeometry(0.5, 20, 14), fur, 0, 0.5, 0, inner);
    torso.scale.set(0.95, 0.72, 1.35);
    const head = new THREE.Group();
    head.position.set(0, 0.68, 0.62);
    inner.add(head);
    part(new THREE.BoxGeometry(0.52, 0.46, 0.62), fur, 0, 0, 0.12, head);
    part(new THREE.BoxGeometry(0.46, 0.3, 0.12), dark, 0, -0.07, 0.46, head);   // 코
    part(new THREE.SphereGeometry(0.06, 8, 6), mat(0x111111), -0.2, 0.1, 0.3, head);
    part(new THREE.SphereGeometry(0.06, 8, 6), mat(0x111111), 0.2, 0.1, 0.3, head);
    part(new THREE.BoxGeometry(0.1, 0.12, 0.06), dark, -0.22, 0.27, -0.1, head);
    part(new THREE.BoxGeometry(0.1, 0.12, 0.06), dark, 0.22, 0.27, -0.1, head);
    const legs = [];
    for (const [x, z] of [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.42], [0.3, -0.42]])
    {
        const leg = new THREE.Group();
        leg.position.set(x, 0.28, z);
        inner.add(leg);
        part(new THREE.CylinderGeometry(0.1, 0.09, 0.3, 8), dark, 0, -0.14, 0, leg);
        legs.push(leg);
    }
    // 머리 위 총 (blaster-kit) + 그 위 귤 하나
    const gun = spawn('gun', { height: 0.32 });
    gun.rotation.y = Math.PI;
    const gunMount = new THREE.Group();
    gunMount.position.set(0, 0.3, 0.05);
    gunMount.add(gun);
    head.add(gunMount);
    part(new THREE.SphereGeometry(0.1, 12, 8), mat(0xff9a1f, { emissive: 0x552200 }), 0, 0.45, -0.1, gunMount);

    const scale = height / 1.0;
    root.scale.setScalar(scale);
    // pose: 코드가 매 프레임 채우는 몸짓 값
    const pose = { squash: 0, tilt: 0, lean: 0, roll: 0, shake: 0, stand: 0, gunSpin: 0, headTurn: 0, t: 0 };
    const muzzleLocal = new THREE.Vector3(0, 0.38, 0.55);

    function apply(dt, moving, dead)
    {
        pose.t += dt;
        const t = pose.t;
        const walk = moving === true ? 1 : 0;
        const s = 1 + pose.squash;
        body.scale.set(1 / Math.sqrt(Math.max(0.3, s)), s, 1 / Math.sqrt(Math.max(0.3, s)));
        // 뒤뚱: 걸을 때 몸이 크게 좌우로 기울고 통통 튄다
        body.rotation.z = pose.tilt + walk * Math.sin(t * 14) * 0.22 + Math.sin(t * 60) * pose.shake * 0.25;
        body.rotation.x = -pose.roll - pose.stand * 1.15 + pose.lean;
        body.position.y = 0.5 + walk * Math.abs(Math.sin(t * 14)) * 0.12 + pose.stand * 0.35 + (dead === true ? 0.2 : 0);
        legs.forEach((leg, i) =>
        {
            const front = i < 2;
            const swing = walk * Math.sin(t * 14 + (i % 2 === 0 ? 0 : Math.PI) + (front ? 0 : Math.PI)) * 0.9;
            leg.rotation.x = swing + (front ? -pose.stand * 2.6 : 0) + (dead === true ? Math.sin(t * 25 + i) * 0.5 : 0);
            leg.scale.y = pose.roll !== 0 ? 0.4 : 1;
        });
        head.rotation.y = pose.headTurn + Math.sin(t * 60) * pose.shake * 0.3;
        head.rotation.x = Math.sin(t * 2.3) * 0.05;
        gunMount.rotation.y = pose.gunSpin;
    }

    return {
        root, pose, apply,
        muzzle: (out) => gunMount.localToWorld(out.copy(muzzleLocal)),
    };
}

// 양아치 고양이: 네모 몸 + 세모 귀 + 선글라스 + 금목걸이 + 흔드는 꼬리
export function buildCat(def)
{
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const fur = mat(def.color);
    const stripe = mat(def.stripe);
    part(new THREE.BoxGeometry(0.5, 0.45, 0.8), fur, 0, 0.45, 0, body);
    part(new THREE.BoxGeometry(0.52, 0.1, 0.2), stripe, 0, 0.6, -0.1, body);
    const head = new THREE.Group();
    head.position.set(0, 0.85, 0.32);
    body.add(head);
    part(new THREE.BoxGeometry(0.5, 0.42, 0.42), fur, 0, 0, 0, head);
    for (const x of [-0.16, 0.16])
    {
        const ear = part(new THREE.ConeGeometry(0.1, 0.22, 4), fur, x, 0.28, -0.02, head);
        ear.rotation.y = Math.PI / 4;
    }
    part(new THREE.BoxGeometry(0.46, 0.1, 0.04), mat(0x0a0a0a, { roughness: 0.2, metalness: 0.6 }), 0, 0.06, 0.22, head);   // 선글라스
    const chain = part(new THREE.TorusGeometry(0.2, 0.035, 6, 16), mat(0xffd34d, { metalness: 0.9, roughness: 0.3, emissive: 0x332200 }), 0, -0.22, 0.12, head);
    chain.rotation.x = Math.PI / 2.4;
    const legs = [];
    for (const [x, z] of [[-0.16, 0.28], [0.16, 0.28], [-0.16, -0.28], [0.16, -0.28]])
    {
        const leg = new THREE.Group();
        leg.position.set(x, 0.25, z);
        body.add(leg);
        part(new THREE.BoxGeometry(0.12, 0.28, 0.12), stripe, 0, -0.12, 0, leg);
        legs.push(leg);
    }
    const tail = new THREE.Group();
    tail.position.set(0, 0.6, -0.4);
    body.add(tail);
    part(new THREE.CylinderGeometry(0.05, 0.04, 0.6, 6), fur, 0, 0.3, 0, tail);
    tail.rotation.x = -0.5;
    if (def.ranged === true)
    {
        // 새총냥: 들고 있는 생선
        const fish = part(new THREE.ConeGeometry(0.08, 0.4, 6), mat(0x8fb8d8, { metalness: 0.4 }), 0.32, 0.7, 0.2, body);
        fish.rotation.z = Math.PI / 2;
    }
    root.scale.setScalar(def.height / 1.1);
    const pose = { squash: 0, lean: 0, spin: 0, t: Math.random() * 5 };

    function apply(dt, speed, windup)
    {
        pose.t += dt;
        const t = pose.t;
        const k = Math.min(1, speed);
        const s = 1 + pose.squash;
        body.scale.set(1 / Math.sqrt(Math.max(0.3, s)), s, 1 / Math.sqrt(Math.max(0.3, s)));
        // 건들건들: 깡충 뛰며 어깨를 좌우로 흔든다
        body.position.y = k * Math.abs(Math.sin(t * 11)) * 0.25;
        body.rotation.z = k * Math.sin(t * 5.5) * 0.3;
        body.rotation.x = pose.lean - windup * 0.6;
        head.rotation.y = Math.sin(t * 3) * 0.35;
        tail.rotation.z = Math.sin(t * 9) * 0.8;
        legs.forEach((leg, i) => { leg.rotation.x = k * Math.sin(t * 11 + (i % 3 === 0 ? 0 : Math.PI)) * 0.8; });
    }

    return { root, pose, apply, radius: def.height * 0.45 };
}

// 생선 (던지는 것) · 귤 (줍는 것)
export function buildFish()
{
    const g = new THREE.Group();
    const m = part(new THREE.ConeGeometry(0.14, 0.6, 6), mat(0x8fb8d8, { metalness: 0.4, emissive: 0x112233 }), 0, 0, 0, g);
    m.rotation.z = Math.PI / 2;
    const tail = part(new THREE.ConeGeometry(0.12, 0.2, 3), mat(0x6f98b8), -0.36, 0, 0, g);
    tail.rotation.z = -Math.PI / 2;
    return g;
}

export function buildOrange()
{
    const g = new THREE.Group();
    part(new THREE.SphereGeometry(0.28, 16, 12), mat(0xff9a1f, { emissive: 0xff6a00, emissiveIntensity: 0.5 }), 0, 0, 0, g);
    part(new THREE.BoxGeometry(0.16, 0.04, 0.08), mat(0x3f9a3a), 0.05, 0.28, 0, g);
    return g;
}
