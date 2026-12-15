// 기능 : 무대 — 둥근 언덕 · 둘레 숲 · 가운데 수정탑 (적은 빨강 빛, 수정은 하늘색, 땅은 한 색)
import * as THREE from 'three';
import { spawn } from './engine/assets.js';

const DAY = { sky: new THREE.Color(0x9cc3d8), hemi: 1.1, sun: 2.6, env: 0.35 };
const NIGHT = { sky: new THREE.Color(0x10152b), hemi: 0.18, sun: 0.35, env: 0.05 };

export function buildStage(scene, arena, coreHeight)
{
    // 무대: 둥근 언덕 + 둘레 숲 (적은 빨강 빛, 수정은 하늘색, 땅은 한 색)
    const ground = new THREE.Mesh(new THREE.CircleGeometry(arena + 16, 64), new THREE.MeshStandardMaterial({ color: 0x6b9a52, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: 0x8fa06a, roughness: 1 }));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);
    const deco = () => Math.random();
    for (let i = 0; i < 64; ++i)
    {
        const key = ['tree', 'pine', 'rocks', 'tree'][i % 4];
        const a = (i / 64) * Math.PI * 2 + deco() * 0.08;
        if (Math.abs(Math.sin(a * 2)) < 0.12)
        {
            continue;   // 출현문 쪽 길은 비운다
        }
        const obj = spawn(key, { height: { tree: 3.5, pine: 5, rocks: 1.2 }[key] * (0.8 + deco() * 0.5) });
        const r = arena + 1 + deco() * 8;
        obj.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        obj.rotation.y = deco() * 6.28;
        scene.add(obj);
    }
    for (let i = 0; i < 60; ++i)
    {
        const g = spawn('grass', { height: 0.4, shadow: false });
        const a = deco() * 6.28;
        const r = 10 + deco() * (arena - 10);
        g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        scene.add(g);
    }

    const core = spawn('core', { height: coreHeight });
    scene.add(core);
    const coreLight = new THREE.PointLight(0x6fdcff, 25, 16, 1.4);
    coreLight.position.set(0, 3.5, 0);
    scene.add(coreLight);

    return { core, coreLight };
}

// 낮(0) ↔ 밤(1): 하늘 · 안개 · 빛 세기
export function applySky(world, k)
{
    const scene = world.scene;
    const c = DAY.sky.clone().lerp(NIGHT.sky, k);
    scene.background = c;
    scene.fog.color.copy(c);
    world.hemi.intensity = DAY.hemi + (NIGHT.hemi - DAY.hemi) * k;
    world.sun.intensity = DAY.sun + (NIGHT.sun - DAY.sun) * k;
    scene.environmentIntensity = DAY.env + (NIGHT.env - DAY.env) * k;
}

// 화면 가운데 큰 글 · 가장자리 번쩍임 (HUD)
export function banner(text)
{
    const el = document.getElementById('banner');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
}

export function pulse(cls)
{
    document.getElementById('edge').className = '';
    void document.getElementById('edge').offsetWidth;
    document.getElementById('edge').className = cls;
}
