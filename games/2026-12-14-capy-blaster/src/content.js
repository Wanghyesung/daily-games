// 기능 : 제목 · 조작 글 · 불러올 모델 · 소리 목록 (lib/assets/INDEX.md · LIST.md 의 이름)

export const INFO = {
    title: '귤총 카피바라',
    sub: '머리에 총을 묶은 카피바라가 양아치 고양이 패거리에게서 세상을 구한다',
    help: 'WASD 이동 · 마우스 시점 · 왼쪽 클릭 쏘기 · R 장전 · Space 통굴리기 · Esc 일시정지 · M 소리',
    world: { sky: 0xa8d4f0, fog: [40, 95], fov: 62, shadowSize: 26, exposure: 1.05 },
};

// lib/assets 기준 경로
export const MODELS = {
    gun: 'kenney/blaster-kit/blaster-d.glb',
    houseA: 'kenney/city-kit-suburban/building-type-a.glb',
    houseB: 'kenney/city-kit-suburban/building-type-b.glb',
    houseC: 'kenney/city-kit-suburban/building-type-c.glb',
    houseD: 'kenney/city-kit-suburban/building-type-d.glb',
    houseE: 'kenney/city-kit-suburban/building-type-e.glb',
    houseF: 'kenney/city-kit-suburban/building-type-f.glb',
    houseG: 'kenney/city-kit-suburban/building-type-g.glb',
    houseH: 'kenney/city-kit-suburban/building-type-h.glb',
    treeL: 'kenney/city-kit-suburban/tree-large.glb',
    treeS: 'kenney/city-kit-suburban/tree-small.glb',
};

export const SOUNDS = {
    shoot: ['audio/sci-fi-sounds/laserSmall_000.ogg', 'audio/sci-fi-sounds/laserSmall_001.ogg', 'audio/sci-fi-sounds/laserSmall_002.ogg'],
    hit: ['audio/impact-sounds/impactSoft_medium_000.ogg', 'audio/impact-sounds/impactSoft_medium_001.ogg', 'audio/impact-sounds/impactSoft_medium_002.ogg'],
    pop: ['audio/impact-sounds/impactPunch_heavy_000.ogg', 'audio/impact-sounds/impactPunch_heavy_001.ogg'],
    hurt: 'audio/impact-sounds/impactPlate_heavy_000.ogg',
    swipe: 'audio/rpg-audio/knifeSlice.ogg',
    throw: 'audio/rpg-audio/cloth1.ogg',
    splat: 'audio/sci-fi-sounds/slime_000.ogg',
    slam: 'audio/sci-fi-sounds/lowFrequency_explosion_000.ogg',
    reload: 'audio/interface-sounds/switch_002.ogg',
    empty: 'audio/interface-sounds/error_004.ogg',
    roll: 'audio/impact-sounds/footstep_grass_000.ogg',
    pickup: 'audio/interface-sounds/confirmation_002.ogg',
    wave: 'audio/interface-sounds/confirmation_001.ogg',
};
