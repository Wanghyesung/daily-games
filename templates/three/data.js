// 숫자는 여기에만 둔다 — 다듬을 때 이 파일만 고친다. 표 모양(줄 = 한 항목)으로 두면 승격 뒤 스프레드시트로 옮기기 쉽다
export const DATA = {
    player: { hp: 100, speed: 5.5, attackRange: 2.6, attackArc: 120, attackDamage: 20, attackCooldown: 0.45, attackDelay: 0.18 },

    // model 은 game.js 의 MODELS 키
    enemies: {
        zombie: { name: '좀비', model: 'zombie', height: 1.6, hp: 30, speed: 2.2, damage: 8, attackRange: 1.3, attackCooldown: 1.1, score: 10 },
        runner: { name: '날쌘 좀비', model: 'runner', height: 1.5, hp: 18, speed: 3.6, damage: 6, attackRange: 1.2, attackCooldown: 0.9, score: 15 },
    },

    // count 마리를 interval 초마다 하나씩. 마지막 줄 뒤에는 hpScale 을 올리며 되풀이
    waves: [
        { enemy: 'zombie', count: 8, interval: 1.2, hpScale: 1 },
        { enemy: 'zombie', count: 12, interval: 0.9, hpScale: 1.1 },
        { enemy: 'runner', count: 10, interval: 0.8, hpScale: 1 },
        { enemy: 'zombie', count: 18, interval: 0.6, hpScale: 1.3 },
        { enemy: 'runner', count: 16, interval: 0.5, hpScale: 1.3 },
    ],
};
