// 숫자는 여기에만 둔다 — 다듬을 때 이 파일만 고친다. 표 모양(줄 = 한 항목)
export const DATA = {
    // 파수꾼
    player: { hp: 100, speed: 6, shotDamage: 10, shotCooldown: 0.16, shotSpeed: 26, shotLife: 0.9, rollTime: 0.45, rollSpeed: 13, rollCooldown: 0.9, respawn: 5, magnet: 3.2, pickup: 0.9, arena: 23 },

    // 가운데 수정탑(가까운 UFO 에 빛을 쏜다) · 하루
    core: { hp: 400, income: 4, dayTime: 45, startCrystal: 8, shardLife: 14, height: 4, aimHeight: 1.7, range: 6.5, damage: 7, cooldown: 1 },

    // 건물: cost 는 [짓기, 2단계, 3단계]. 단계마다 damage · income 이 levelScale 배
    buildings: [
        { id: 'ballista', name: '석궁탑', key: 'Digit1', cost: [4, 5, 7], range: 9, damage: 9, cooldown: 0.7, splash: 0, income: 0, hp: 80, levelScale: 1.6 },
        { id: 'cannon', name: '대포탑', key: 'Digit2', cost: [6, 6, 8], range: 7, damage: 14, cooldown: 1.8, splash: 2.6, income: 0, hp: 110, levelScale: 1.6 },
        { id: 'drill', name: '채굴기', key: 'Digit3', cost: [4, 5, 6], range: 0, damage: 0, cooldown: 0, splash: 0, income: 3, hp: 50, levelScale: 1.7 },
    ],

    // UFO: targets = core(수정탑으로) · building(가까운 건물 먼저). drop = 떨구는 수정 조각
    enemies: [
        { id: 'scout', name: '정찰선', model: 'ufoA', height: 1.1, hp: 22, speed: 2.6, damage: 3, range: 2.6, cooldown: 1.2, score: 10, drop: 1, targets: 'core' },
        { id: 'dart', name: '쏜살선', model: 'ufoB', height: 0.9, hp: 12, speed: 4.6, damage: 2, range: 2.2, cooldown: 0.9, score: 12, drop: 1, targets: 'core' },
        { id: 'tank', name: '철갑선', model: 'ufoC', height: 1.6, hp: 90, speed: 1.6, damage: 8, range: 3, cooldown: 1.6, score: 30, drop: 3, targets: 'core' },
        { id: 'raider', name: '약탈선', model: 'ufoD', height: 1.3, hp: 40, speed: 2.4, damage: 7, range: 3.2, cooldown: 1.2, score: 25, drop: 2, targets: 'building' },
    ],

    // 밤: lanes = 출현문 번호(0 북 · 1 동 · 2 남 · 3 서), 나머지는 마리 수. interval 초마다 하나
    nights: [
        { lanes: 1, scout: 6, dart: 0, tank: 0, raider: 0, interval: 1.8 },
        { lanes: 2, scout: 8, dart: 4, tank: 0, raider: 0, interval: 1.4 },
        { lanes: 2, scout: 8, dart: 4, tank: 1, raider: 2, interval: 1.2 },
        { lanes: 3, scout: 10, dart: 6, tank: 2, raider: 3, interval: 1.0 },
        { lanes: 3, scout: 12, dart: 8, tank: 3, raider: 4, interval: 0.8 },
        { lanes: 4, scout: 14, dart: 10, tank: 5, raider: 5, interval: 0.65 },
    ],

    // 건설 터 (수정탑 둘레)
    pads: [
        { x: 0, z: -7 }, { x: 5, z: -5 }, { x: 7, z: 0 }, { x: 5, z: 5 },
        { x: 0, z: 7 }, { x: -5, z: 5 }, { x: -7, z: 0 }, { x: -5, z: -5 },
    ],

    // 출현문 (0 북 · 1 동 · 2 남 · 3 서)
    gates: [{ x: 0, z: -21 }, { x: 21, z: 0 }, { x: 0, z: 21 }, { x: -21, z: 0 }],

    score: { nightClear: 100, coreLeft: 1, crystalLeft: 2 },
};
