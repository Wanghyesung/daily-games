// 기능 : 리소스 페이지의 3D — 카드 썸네일(렌더러 하나를 돌려 쓰고 차례로 그린다) · 상세 미리보기(돌려 보기 · 애니 재생)
//   로컬 파일(올리기 전 검사)도 같은 미리보기로 본다: loadLocal(files)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

THREE.Cache.enabled = true;
const loader = new GLTFLoader();

function litScene(renderer)
{
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(3, 6, 4);
    scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x8a8f99, 0.5));
    return scene;
}

function setupRenderer(renderer)
{
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
}

// 물체가 화면에 꽉 차게 카메라를 비스듬히 놓는다
function frameObject(camera, object, dir)
{
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty() === true)
    {
        return { center: new THREE.Vector3(), radius: 1, size: new THREE.Vector3() };
    }
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(size.length() / 2, 0.01);
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.92;
    camera.position.copy(center).addScaledVector((dir ?? new THREE.Vector3(1, 0.7, 1.25)).clone().normalize(), dist);
    camera.near = dist / 100;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    camera.lookAt(center);
    return { center, radius, size, dist, minY: box.min.y };
}

function dispose(object)
{
    object.traverse((node) =>
    {
        if (node.isMesh === true)
        {
            node.geometry?.dispose();
            for (const mat of [].concat(node.material))
            {
                for (const value of Object.values(mat))
                {
                    if (value?.isTexture === true)
                    {
                        value.dispose();
                    }
                }
                mat.dispose();
            }
        }
    });
}

export function countTriangles(object)
{
    let tris = 0;
    object.traverse((node) =>
    {
        if (node.isMesh === true)
        {
            const g = node.geometry;
            tris += Math.floor((g.index !== null ? g.index.count : g.attributes.position.count) / 3);
        }
    });
    return tris;
}

// ── 썸네일 ─────────────────────────────────────────
let kit = null;
const shots = new Map();
const queue = [];
let busy = false;

function thumbKit()
{
    if (kit === null)
    {
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(1);
        renderer.setSize(240, 240, false);
        setupRenderer(renderer);
        kit = { renderer, scene: litScene(renderer), camera: new THREE.PerspectiveCamera(28, 1, 0.01, 100) };
    }
    return kit;
}

async function renderThumb(url)
{
    const { renderer, scene, camera } = thumbKit();
    const gltf = await loader.loadAsync(url);
    const object = gltf.scene;
    scene.add(object);
    frameObject(camera, object);
    renderer.render(scene, camera);
    const data = renderer.domElement.toDataURL('image/webp', 0.85);
    scene.remove(object);
    dispose(object);
    return data;
}

// img 가 아직 화면에 있을 때만 그린다 (목록이 바뀌면 건너뜀). 가벼운 파일부터
export function thumbnail(url, img, size = 0)
{
    if (shots.has(url) === true)
    {
        img.src = shots.get(url);
        img.classList.add('ready');
        return;
    }
    queue.push({ url, img, size });
    pump();
}

async function pump()
{
    if (busy === true)
    {
        return;
    }
    busy = true;
    while (queue.length > 0)
    {
        let pick = 0;
        for (let i = 1; i < queue.length; ++i)
        {
            if (queue[i].size < queue[pick].size)
            {
                pick = i;
            }
        }
        const job = queue.splice(pick, 1)[0];
        if (job.img.isConnected === false)
        {
            continue;
        }
        try
        {
            if (shots.has(job.url) === false)
            {
                shots.set(job.url, await renderThumb(job.url));
            }
            job.img.src = shots.get(job.url);
            job.img.classList.add('ready');
        }
        catch
        {
            job.img.classList.add('fail');
        }
    }
    busy = false;
}

// ── 상세 미리보기 ───────────────────────────────────
export class Viewer
{
    constructor(host)
    {
        this.host = host;
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        setupRenderer(this.renderer);
        this.renderer.setClearColor(0xeceef2);
        host.append(this.renderer.domElement);
        this.scene = litScene(this.renderer);
        this.camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
        this.grid = new THREE.GridHelper(1, 10, 0xb9bec8, 0xd5d8de);
        this.scene.add(this.grid);
        this.clock = new THREE.Clock();
        this.object = null;
        this.mixer = null;
        this.clips = [];
        this.orbit = { theta: 0.75, phi: 1.1, dist: 3, target: new THREE.Vector3(), spin: true };
        this.token = 0;
        this.bindInput();
        new ResizeObserver(() => this.resize()).observe(host);
        new IntersectionObserver(([e]) => this.renderer.setAnimationLoop(e.isIntersecting === true ? () => this.tick() : null)).observe(host);
        this.resize();
    }

    bindInput()
    {
        const el = this.renderer.domElement;
        let drag = null;
        el.addEventListener('pointerdown', (e) =>
        {
            drag = { x: e.clientX, y: e.clientY };
            this.orbit.spin = false;
            el.setPointerCapture(e.pointerId);
        });
        el.addEventListener('pointermove', (e) =>
        {
            if (drag === null)
            {
                return;
            }
            this.orbit.theta -= (e.clientX - drag.x) * 0.01;
            this.orbit.phi = THREE.MathUtils.clamp(this.orbit.phi - (e.clientY - drag.y) * 0.01, 0.15, Math.PI - 0.15);
            drag = { x: e.clientX, y: e.clientY };
        });
        el.addEventListener('pointerup', () => { drag = null; });
        el.addEventListener('wheel', (e) =>
        {
            e.preventDefault();
            this.orbit.dist = THREE.MathUtils.clamp(this.orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9), this.orbit.min ?? 0.05, this.orbit.max ?? 100);
        }, { passive: false });
    }

    resize()
    {
        const w = this.host.clientWidth;
        const h = this.host.clientHeight;
        if (w === 0 || h === 0)
        {
            return;
        }
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    tick()
    {
        const dt = Math.min(this.clock.getDelta(), 0.1);
        if (this.orbit.spin === true)
        {
            this.orbit.theta += dt * 0.5;
        }
        this.mixer?.update(dt);
        const o = this.orbit;
        this.camera.position.set(
            o.target.x + o.dist * Math.sin(o.phi) * Math.sin(o.theta),
            o.target.y + o.dist * Math.cos(o.phi),
            o.target.z + o.dist * Math.sin(o.phi) * Math.cos(o.theta),
        );
        this.camera.lookAt(o.target);
        this.renderer.render(this.scene, this.camera);
    }

    clear()
    {
        if (this.object !== null)
        {
            this.scene.remove(this.object);
            dispose(this.object);
            this.object = null;
        }
        this.mixer?.stopAllAction();
        this.mixer = null;
        this.clips = [];
    }

    // url 하나(또는 로컬 파일 묶음의 대표 url)를 띄우고 정보를 돌려준다. extraAnims: 같은 뼈의 애니 파일
    async show(url, { manager, extraAnims } = {})
    {
        const token = ++this.token;
        const use = manager !== undefined ? new GLTFLoader(manager) : loader;
        const gltf = await use.loadAsync(url);
        let clips = gltf.animations;
        if (extraAnims !== undefined)
        {
            clips = clips.concat((await loader.loadAsync(extraAnims)).animations);
        }
        if (token !== this.token)
        {
            dispose(gltf.scene);
            return null;
        }
        this.clear();
        this.object = gltf.scene;
        this.scene.add(this.object);
        const fit = frameObject(this.camera, this.object);
        const o = this.orbit;
        o.target.copy(fit.center);
        o.dist = fit.dist * 1.3;
        o.min = fit.radius * 0.3;
        o.max = fit.radius * 12;
        o.theta = 0.75;
        o.phi = 1.15;
        o.spin = true;
        const span = Math.max(fit.size.x, fit.size.z, 0.5) * 2.4;
        this.grid.scale.setScalar(span);
        this.grid.position.set(fit.center.x, fit.minY, fit.center.z);
        this.clips = clips;
        if (clips.length > 0)
        {
            this.mixer = new THREE.AnimationMixer(this.object);
            const idle = clips.find((c) => /idle/i.test(c.name) === true && /pose/i.test(c.name) === false) ?? clips[0];
            this.play(idle.name);
        }
        let skinned = false;
        this.object.traverse((n) => { skinned ||= n.isSkinnedMesh === true; });
        return { tris: countTriangles(this.object), size: fit.size, clips: clips.map((c) => c.name), skinned, current: this.current };
    }

    play(name)
    {
        const clip = this.clips.find((c) => c.name === name);
        if (this.mixer === null || clip === undefined)
        {
            return;
        }
        this.mixer.stopAllAction();
        this.mixer.clipAction(clip).reset().play();
        this.current = name;
    }

    showImage()
    {
        this.clear();
    }
}

// 끌어 놓은 파일들: .gltf 가 부르는 .bin · 텍스처를 같은 묶음에서 찾아 준다. 못 찾은 파일은 missing 에
export function localManager(files)
{
    const urls = new Map();
    for (const f of files)
    {
        urls.set(f.name, URL.createObjectURL(f));
    }
    const missing = [];
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) =>
    {
        if (url.startsWith('data:') === true)
        {
            return url;
        }
        const name = decodeURIComponent(url.split(/[\\/]/).pop().split('?')[0]);
        if (urls.has(name) === true)
        {
            return urls.get(name);
        }
        // 끌어 놓은 파일 그 자체(blob:…/<uuid>)는 그대로, .gltf 가 부르는 다른 파일은 묶음 안에서만 찾는다
        if (url.startsWith('blob:') === true && /^[0-9a-f-]{36}$/i.test(name) === true)
        {
            return url;
        }
        missing.push(name);
        return url;
    });
    return { manager, urls, missing };
}
