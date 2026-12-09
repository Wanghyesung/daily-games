// 기능 : 렌더러 · 장면 · 쿼터뷰 카메라 · 빛 · 그림자 · 환경광 · 블룸 — 창 크기에 맞춰 16:9 로 그린다
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const ASPECT = 16 / 9;

// opt: sky(색) · fog [가까움, 멂] · fov · offset(카메라가 대상에서 떨어진 정도 [x, y, z]) · bloom(세기, 0 이면 끔)
export function createWorld(canvas, opt = {})
{
    // 소프트웨어 GL(헤드리스 검사 · GPU 없는 PC)이면 해상도 절반 · 계단 펴기와 후처리 끔 · 그림자 지도 작게 — 진짜 GPU 에서는 다 켠다
    const software = isSoftwareGL();
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: software === false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(software === true ? 0.5 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opt.exposure ?? 1.0;

    const scene = new THREE.Scene();
    const sky = new THREE.Color(opt.sky ?? 0x8fb4cc);
    scene.background = sky;
    const [fogNear, fogFar] = opt.fog ?? [30, 70];
    scene.fog = new THREE.Fog(sky, fogNear, fogFar);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = opt.envIntensity ?? 0.35;

    const hemi = new THREE.HemisphereLight(0xe8f2ff, 0x4b3f33, 1.1);
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(software === true ? 512 : 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    const s = opt.shadowSize ?? 22;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 80 });
    scene.add(hemi, sun, sun.target);
    const sunOffset = new THREE.Vector3(14, 26, 10);

    const camera = new THREE.PerspectiveCamera(opt.fov ?? 38, ASPECT, 0.1, 300);
    const offset = new THREE.Vector3(...(opt.offset ?? [0, 15, 12]));
    const focus = new THREE.Vector3();
    let shake = 0;

    // 후처리(블룸)는 진짜 GPU 에서만. 소프트웨어 GL 은 화면에 바로 그린다
    const composer = software === true ? null : new EffectComposer(renderer);
    if (composer !== null)
    {
        composer.addPass(new RenderPass(scene, camera));
        if ((opt.bloom ?? 0.35) > 0)
        {
            composer.addPass(new UnrealBloomPass(new THREE.Vector2(1280, 720), opt.bloom ?? 0.35, 0.4, 0.85));
        }
        composer.addPass(new OutputPass());
    }

    function resize()
    {
        const w = window.innerWidth;
        const h = window.innerHeight;
        renderer.setSize(w, h, false);
        composer?.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();

    // 대상(플레이어)을 부드럽게 따라간다. snap 이면 바로 붙는다
    function follow(target, dt, snap = false)
    {
        const k = snap === true ? 1 : 1 - Math.exp(-dt * 6);
        focus.lerp(target, k);
        camera.position.copy(focus).add(offset);
        if (shake > 0)
        {
            camera.position.x += (Math.random() - 0.5) * shake;
            camera.position.y += (Math.random() - 0.5) * shake;
            shake = Math.max(0, shake - dt * 3);
        }
        camera.lookAt(focus);
        sun.position.copy(focus).add(sunOffset);
        sun.target.position.copy(focus);
    }

    return {
        renderer, scene, camera, sun, hemi, software,
        follow,
        resize,
        addShake: (amount) => { shake = Math.min(1.2, shake + amount); },
        render: () => (composer !== null ? composer.render() : renderer.render(scene, camera)),
    };
}

function isSoftwareGL()
{
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl === null)
    {
        return true;
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info !== null ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|Software/i.test(name);
}

// 화면 좌표(px) → 땅(y = 0) 위의 점. 마우스 조준에 쓴다
const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
export function groundPoint(camera, x, y, out = new THREE.Vector3())
{
    ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1), camera);
    return ray.ray.intersectPlane(plane, out) ?? out;
}

// 3D 위치 → 화면 좌표(px). 떠오르는 숫자 · 이름표에 쓴다
const tmp = new THREE.Vector3();
export function toScreen(camera, pos)
{
    tmp.copy(pos).project(camera);
    return { x: (tmp.x + 1) / 2 * window.innerWidth, y: (1 - tmp.y) / 2 * window.innerHeight, visible: tmp.z < 1 };
}
