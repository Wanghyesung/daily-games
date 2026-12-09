// 숫자는 여기에만 둔다 — 다듬을 때 이 파일만 고친다. 표 모양(줄 = 한 항목)으로 두면 승격 뒤 스프레드시트로 옮기기 쉽다
export const DATA = {
    player: { hp: 100, speed: 6, radius: 0.5, comboWindow: 0.45, dashDist: 5.2, dashTime: 0.18, dashCooldown: 0.75, dashCharges: 1, iframeExtra: 0.12, boltDamage: 32, boltRadius: 2.6, boltSpeed: 18, boltRange: 15, boltCooldown: 2.4, hurtIframe: 0.6 },

    // 3타 베기: 한 줄 = 한 타
    combo: [
        { name: '1타', damage: 12, range: 2.5, arc: 110, delay: 0.1, recover: 0.26, knock: 5, shake: 0.08, hitstop: 0 },
        { name: '2타', damage: 14, range: 2.5, arc: 110, delay: 0.1, recover: 0.26, knock: 5, shake: 0.1, hitstop: 0 },
        { name: '3타', damage: 26, range: 3.1, arc: 170, delay: 0.16, recover: 0.46, knock: 12, shake: 0.3, hitstop: 0.06 },
    ],

    // model 은 game.js 의 MODELS 키. ranged 면 keep 거리를 두고 구슬(orb*)을 쏜다
    enemies: {
        skeleton: { name: '해골', model: 'skeleton', height: 1.5, hp: 34, speed: 3.2, damage: 10, range: 1.5, windup: 0.45, cooldown: 1.2, knockTake: 1, score: 10, ranged: false, keep: 0, orbSpeed: 0, radius: 0.45 },
        zombie: { name: '묘지 송장', model: 'zombie', height: 1.7, hp: 72, speed: 1.9, damage: 16, range: 1.7, windup: 0.7, cooldown: 1.6, knockTake: 0.45, score: 15, ranged: false, keep: 0, orbSpeed: 0, radius: 0.55 },
        ghost: { name: '떠도는 혼', model: 'ghost', height: 1.6, hp: 26, speed: 2.6, damage: 10, range: 13, windup: 0.6, cooldown: 2.4, knockTake: 1.2, score: 15, ranged: true, keep: 7, orbSpeed: 7, radius: 0.45 },
        vampire: { name: '흡혈 군주', model: 'vampire', height: 2.8, hp: 900, speed: 2.4, damage: 18, range: 2.4, windup: 0.6, cooldown: 1.4, knockTake: 0.08, score: 1000, ranged: false, keep: 0, orbSpeed: 6, radius: 0.9 },
    },

    // 흡혈 군주 패턴: 한 줄 = 한 패턴. weight 로 뽑고, phase2(체력 절반 아래)면 windup · cooldown 에 phase2Speed 를 곱한다
    boss: {
        phase2At: 0.5, phase2Speed: 0.75,
        patterns: [
            { id: 'lunge', name: '돌진', weight: 3, windup: 0.85, cooldown: 1.6, damage: 22, dist: 11, width: 1.6 },
            { id: 'ring', name: '피 구슬 고리', weight: 2, windup: 0.7, cooldown: 2.0, damage: 12, count: 14, speed: 6 },
            { id: 'summon', name: '해골 부르기', weight: 1, windup: 1.0, cooldown: 2.4, damage: 0, count: 3, speed: 0 },
        ],
    },

    // 마당: waves 는 [[적, 수], ...] 묶음. 남은 적이 nextAt 이하가 되면 다음 묶음. pillars = 부딪히는 기둥 수
    arena: { halfX: 11, halfZ: 8, spawnMinDist: 5, spawnWarn: 0.8, nextAt: 1, maxAlive: 12, clearSlow: 0.7 },
    rooms: [
        { name: '첫 마당', pillars: 0, waves: [[['skeleton', 4]], [['skeleton', 3]]] },
        { name: '무너진 울타리', pillars: 2, waves: [[['skeleton', 4], ['ghost', 1]], [['skeleton', 3], ['zombie', 1]]] },
        { name: '비석 숲', pillars: 3, waves: [[['zombie', 2], ['skeleton', 3]], [['ghost', 2], ['skeleton', 3]]] },
        { name: '등불 길', pillars: 2, waves: [[['skeleton', 5], ['ghost', 2]], [['zombie', 3], ['ghost', 1]], [['skeleton', 4]]] },
        { name: '납골당 앞', pillars: 3, waves: [[['zombie', 3], ['skeleton', 4]], [['ghost', 3], ['skeleton', 3]], [['zombie', 2], ['ghost', 2]]] },
        { name: '종탑 그늘', pillars: 2, waves: [[['skeleton', 6], ['ghost', 2]], [['zombie', 3], ['ghost', 3]], [['skeleton', 5], ['zombie', 2]]] },
        { name: '군주의 정원', pillars: 4, waves: [[['vampire', 1]]], boss: true },
    ],

    // 잿불(강화): 한 줄 = 한 장. stat 에 per 만큼 더한다(단계 max 까지). heal 은 바로 회복
    embers: [
        { id: 'sharp', name: '날 선 잿불', desc: '베기 피해 +30%', stat: 'slash', per: 0.3, max: 3 },
        { id: 'wake', name: '잿바람 걸음', desc: '대시가 지나간 자리가 터져 18 피해', stat: 'dashBlast', per: 18, max: 3 },
        { id: 'third', name: '세 번째 불꽃', desc: '3타 범위 · 피해 +35%', stat: 'finisher', per: 0.35, max: 3 },
        { id: 'twin', name: '마른 장작', desc: '불덩이 쿨다운 -25% · 피해 +20%', stat: 'bolt', per: 0.25, max: 2 },
        { id: 'leech', name: '피의 잔불', desc: '적을 쓰러뜨리면 체력 +3', stat: 'leech', per: 3, max: 3 },
        { id: 'burn', name: '그을음', desc: '베인 적이 3초 동안 초당 5 불탄다', stat: 'burn', per: 5, max: 3 },
        { id: 'step', name: '두 번 딛기', desc: '대시를 두 번 이어서', stat: 'dashCharges', per: 1, max: 1 },
        { id: 'armor', name: '재 갑옷', desc: '받는 피해 -15%', stat: 'armor', per: 0.15, max: 2 },
        { id: 'oil', name: '등불 기름', desc: '체력 40 회복', stat: 'heal', per: 40, max: 99 },
    ],

    // 점수: 적 score + 마당 클리어 roomClear × 마당 번호 + 이기면 남은 체력 × hpBonus
    score: { roomClear: 100, hpBonus: 5 },
    fx: { burnTick: 0.5, burnTime: 3, bolt: 'flame_03.png', slash: 'slash_02.png' },
};
