// 기능 : 공용 에셋(lib/assets) 불러오기 · 복제 · 크기 맞추기 · 애니 재생
//   목록과 이름은 lib/assets/INDEX.md · 묶음의 LIST.md 를 본다
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const LIB = '../../lib/assets/';
const loader = new GLTFLoader();
const models = new Map();   // key → gltf

// list: { key: 'kenney/nature-kit/tree_oak.glb', ... } (lib/assets 기준 경로). onProgress(0~1)
export async function loadModels(list, onProgress = () => {})
{
    const entries = Object.entries(list);
    let done = 0;
    await Promise.all(entries.map(async ([key, file]) =>
    {
        models.set(key, await loader.loadAsync(LIB + file));
        onProgress(++done / entries.length);
    }));
}

// 장면에 놓을 새 사본. height(m) 를 주면 그 키로 맞추고 발을 y = 0 에 둔다
export function spawn(key, { height, shadow = true } = {})
{
    const gltf = models.get(key);
    if (gltf === undefined)
    {
        throw new Error(`에셋 '${key}' 를 불러오지 않았다`);
    }
    const skinned = gltf.scene.getObjectByProperty('type', 'SkinnedMesh') !== undefined;
    const obj = skinned === true ? cloneSkinned(gltf.scene) : gltf.scene.clone(true);
    obj.traverse((o) =>
    {
        if (o.isMesh === true)
        {
            o.castShadow = shadow;
            o.receiveShadow = true;
            o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        }
    });
    const root = new THREE.Group();
    root.add(obj);
    if (height !== undefined)
    {
        fitHeight(obj, height);
    }
    return root;
}

export function fitHeight(obj, height)
{
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const h = box.max.y - box.min.y;
    if (h > 0)
    {
        obj.scale.multiplyScalar(height / h);
        obj.updateMatrixWorld(true);
        obj.position.y -= new THREE.Box3().setFromObject(obj).min.y;
    }
}

export function clipsOf(key)
{
    return models.get(key)?.animations ?? [];
}

// 애니 재생기. clips 는 그 모델 것이나 같은 뼈 이름을 쓰는 다른 파일 것(예: quaternius ual-animations → ubc-*)
//   play('Jog_Fwd_Loop') · play('Sword_Attack', { once: true, then: 'Idle_Loop' })
export function animator(obj, clips)
{
    const mixer = new THREE.AnimationMixer(obj);
    const byName = new Map(clips.map((c) => [c.name, c]));
    let current = null;
    let currentName = '';
    let after = null;

    mixer.addEventListener('finished', () =>
    {
        if (after !== null)
        {
            const next = after;
            after = null;
            play(next);
        }
    });

    function play(name, { once = false, fade = 0.15, speed = 1, then = null } = {})
    {
        const clip = byName.get(name);
        if (clip === undefined || (name === currentName && once === false))
        {
            return;
        }
        const action = mixer.clipAction(clip);
        action.reset();
        action.setLoop(once === true ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = once;
        action.timeScale = speed;
        action.play();
        if (current !== null && current !== action)
        {
            current.crossFadeTo(action, fade, false);
        }
        current = action;
        currentName = name;
        after = then;
    }

    return {
        play,
        has: (name) => byName.has(name),
        get name() { return currentName; },
        update: (dt) => mixer.update(dt),
        names: [...byName.keys()],
    };
}

// 맞은 것 번쩍임: 잠깐 emissive 를 올린다
export function flash(obj, color = 0xffffff, seconds = 0.08)
{
    const mats = [];
    obj.traverse((o) =>
    {
        if (o.isMesh === true)
        {
            (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.emissive !== undefined && mats.push(m));
        }
    });
    mats.forEach((m) => { m.emissive.set(color); m.emissiveIntensity = 1.5; });
    setTimeout(() => mats.forEach((m) => { m.emissive.set(0x000000); m.emissiveIntensity = 1; }), seconds * 1000);
}
