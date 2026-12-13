// 숫자는 여기에만 둔다 — 다듬을 때 이 파일만 고친다. 표 모양(줄 = 한 항목)
export const DATA = {
    // 카피바라
    player: { hp: 100, height: 1.0, speed: 5.2, rollSpeed: 11, rollTime: 0.45, rollCooldown: 0.9, fireRate: 0.14, mag: 12, reloadTime: 1.1, damage: 10, bulletSpeed: 42, bulletLife: 1.2, hurtInvuln: 0.6 },

    // 카메라 · 마우스
    camera: { distance: 4.6, height: 1.6, shoulder: 1.0, sensitivity: 0.0032, pitchMin: -0.25, pitchMax: 0.55, pitchStart: 0.12, fov: 62 },

    // 양아치 고양이 — 한 줄 = 한 종. ranged 면 멀리서 생선을 던진다, slam 이면 뛰어올라 내려찍는다
    cats: {
        punk:   { name: '돌격 꼬맹이', height: 0.9, color: 0xf0a040, stripe: 0xb8641a, hp: 20, speed: 4.6, damage: 10, range: 1.4, windup: 0.4, cooldown: 1.1, ranged: false, slam: false, score: 10 },
        sling:  { name: '새총냥', height: 1.1, color: 0x9aa0a8, stripe: 0x4c5058, hp: 30, speed: 3.0, damage: 14, range: 12, windup: 0.6, cooldown: 2.6, ranged: true, slam: false, score: 20 },
        chonk:  { name: '뚱보', height: 1.5, color: 0x2e2a2a, stripe: 0xf2f2f2, hp: 90, speed: 2.2, damage: 22, range: 1.9, windup: 0.7, cooldown: 1.6, ranged: false, slam: false, score: 40 },
        boss:   { name: '왕초 고양이', height: 3.0, color: 0xd94a2a, stripe: 0xffd34d, hp: 900, speed: 2.4, damage: 30, range: 3.2, windup: 0.9, cooldown: 3.2, ranged: false, slam: true, score: 500 },
    },

    // 던지기 · 내려찍기
    throws: { fishSpeed: 11, fishRadius: 1.3, slamRadius: 3.4, slamAir: 1.0, slamHeight: 7 },

    // 웨이브 — mix 에서 무작위로 count 마리를 interval 초마다
    waves: [
        { mix: ['punk'], count: 8, interval: 1.0, note: '양아치 고양이가 몰려온다' },
        { mix: ['punk', 'punk', 'sling'], count: 12, interval: 0.9, note: '새총냥 등장 — 빨간 원에서 비켜라' },
        { mix: ['punk', 'sling'], count: 16, interval: 0.8, note: '사방에서 온다' },
        { mix: ['chonk', 'punk', 'punk'], count: 14, interval: 0.9, note: '뚱보 등장 — 단단하다' },
        { mix: ['punk', 'sling', 'chonk'], count: 20, interval: 0.7, note: '골목이 시끄럽다' },
        { mix: ['sling', 'sling', 'punk', 'chonk'], count: 22, interval: 0.6, note: '생선 비가 온다' },
        { mix: ['punk', 'punk', 'punk', 'chonk', 'sling'], count: 28, interval: 0.45, note: '마지막 패거리' },
        { mix: ['boss'], count: 1, interval: 1, note: '왕초 고양이 — 쓰러뜨리면 세상을 구한다', escort: 'punk', escortCount: 10, escortInterval: 2.2 },
    ],

    // 떨어지는 것
    pickups: { orange: { chance: 0.14, heal: 20, life: 10, radius: 1.0 } },

    // 무대
    arena: { radius: 20, maxCats: 30 },
};
