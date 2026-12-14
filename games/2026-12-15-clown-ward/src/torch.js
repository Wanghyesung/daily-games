// 기능 : 빛 — 병동의 어둠(하늘빛 · 해 끄기), 손전등(그림자 있는 스포트라이트 · 손에 든 통), 발밑 작은 빛
import * as THREE from 'three';

export function createTorch(world, hero, L, K)
{
    const { scene } = world;
    world.hemi.intensity = K.ambient;
    world.hemi.color.set(0x8090b0);
    world.hemi.groundColor.set(0x101010);
    world.sun.intensity = 0;
    world.sun.castShadow = false;
    scene.environmentIntensity = K.env;

    const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x30343a, emissive: 0xfff2c0, emissiveIntensity: 0.4 }));
    torch.rotation.x = Math.PI / 2;
    torch.position.set(0.18, 0.62, 0.3);
    hero.add(torch);
    const self = new THREE.PointLight(0xc8d4ff, K.self, K.selfRange, 2);
    self.position.set(0, 2.6, 0.6);
    hero.add(self);

    // 손전등: 그림자 있는 스포트라이트 (벽 너머로 새지 않는다)
    const spot = new THREE.SpotLight(0xfff1cf, L.intensity, L.range, THREE.MathUtils.degToRad(L.angle / 2), 0.45, 1.3);
    spot.castShadow = true;
    spot.shadow.mapSize.setScalar(world.software === true ? 256 : 1024);
    spot.shadow.camera.near = 0.2;
    spot.shadow.bias = -0.002;
    scene.add(spot, spot.target);

    return {
        // s: 게임 상태(lightOn · battery · hidden · alive · focus), aimPoint: 마우스가 가리키는 바닥
        update(s, aimPoint)
        {
            // 손전등 빛: 꺼짐 · 깜빡임(배터리 적음) · 집중광(좁고 밝음)
            const lit = s.lightOn === true && s.battery > 0 && s.hidden === null && s.alive === true;
            const flicker = lit === true && s.battery < L.flickerBelow && Math.random() < 0.12 ? 0.15 : 1;
            spot.intensity = lit === true ? (s.focus === true ? L.focusIntensity : L.intensity) * flicker : 0;
            spot.angle = THREE.MathUtils.degToRad((s.focus === true ? L.focusAngle : L.angle) / 2);
            spot.distance = s.focus === true ? L.focusRange : L.range;
            const from = hero.position.clone().setY(1.0);
            spot.position.copy(from);
            const dir = aimPoint.clone().sub(hero.position).setY(0);
            if (dir.lengthSq() < 1)
            {
                dir.set(Math.sin(hero.rotation.y), 0, Math.cos(hero.rotation.y));
            }
            dir.normalize();
            spot.target.position.copy(hero.position).addScaledVector(dir, spot.distance * 0.7).setY(0);
            self.intensity = s.hidden === null ? K.self : 0;
        },
    };
}
