// 기능 : 손맛 효과 — 파티클(lib/assets/vfx/particle-pack 텍스처), 떠오르는 숫자, 바닥 표시
import * as THREE from 'three';
import { toScreen } from './world.js';

const LIB = '../../lib/assets/vfx/particle-pack/';
const textures = new Map();
const texLoader = new THREE.TextureLoader();

function tex(name)
{
    if (textures.has(name) === false)
    {
        const t = texLoader.load(LIB + name);
        t.colorSpace = THREE.SRGBColorSpace;
        textures.set(name, t);
    }
    return textures.get(name);
}

// 파티클 풀: burst(위치, { tex, color, count, speed, size, life, up }) 로 터뜨린다
export function createParticles(scene, max = 400)
{
    const live = [];
    const pool = [];

    function make()
    {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        scene.add(s);
        return s;
    }

    function burst(pos, { tex: name = 'spark_01.png', color = 0xffd27a, count = 12, speed = 4, size = 0.5, life = 0.45, up = 1.5, gravity = -6 } = {})
    {
        for (let i = 0; i < count && live.length < max; ++i)
        {
            const s = pool.pop() ?? make();
            s.visible = true;
            s.material.map = tex(name);
            s.material.color.set(color);
            s.material.opacity = 1;
            s.material.rotation = Math.random() * Math.PI * 2;
            s.position.copy(pos);
            const a = Math.random() * Math.PI * 2;
            const v = speed * (0.4 + Math.random() * 0.6);
            live.push({ s, vx: Math.cos(a) * v, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * v, t: 0, life: life * (0.7 + Math.random() * 0.6), size, gravity });
        }
    }

    function update(dt)
    {
        for (let i = live.length - 1; i >= 0; --i)
        {
            const p = live[i];
            p.t += dt;
            const k = p.t / p.life;
            if (k >= 1)
            {
                p.s.visible = false;
                pool.push(p.s);
                live.splice(i, 1);
                continue;
            }
            p.vy += p.gravity * dt;
            p.s.position.x += p.vx * dt;
            p.s.position.y += p.vy * dt;
            p.s.position.z += p.vz * dt;
            p.s.material.opacity = 1 - k;
            p.s.scale.setScalar(p.size * (1 - k * 0.5));
        }
    }

    return { burst, update };
}

// 떠오르는 숫자 · 글 (HTML) — 데미지 · 점수 · 획득
export function floatText(camera, pos, text, { color = '#ffe08a', size = 1 } = {})
{
    const p = toScreen(camera, pos);
    if (p.visible === false)
    {
        return;
    }
    const el = document.createElement('div');
    el.className = 'float';
    el.textContent = text;
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    el.style.color = color;
    el.style.fontSize = `${2.2 * size}vh`;
    document.body.appendChild(el);
    requestAnimationFrame(() =>
    {
        el.style.transform = 'translate(-50%, -160%)';
        el.style.opacity = '0';
    });
    setTimeout(() => el.remove(), 650);
}

// 바닥에 까는 원 (조준점 · 공격 범위 · 위험 표시)
export function groundRing(scene, { radius = 1, color = 0xffffff, opacity = 0.5 } = {})
{
    const mesh = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.86, radius, 48),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.03;
    scene.add(mesh);
    return mesh;
}
