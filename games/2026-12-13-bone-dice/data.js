// 숫자는 여기에만 둔다 — 다듬을 때 이 파일만 고친다. 표 모양(줄 = 한 항목)으로 두면 승격 뒤 스프레드시트로 옮기기 쉽다
export const DATA = {
    // 기본 규칙 — 주사위 수 · 테이블마다 잔 · 잔마다 다시 굴림 · 부적 칸 · 시작 동전 · 상점 새로 고침 값 · 남은 잔 하나당 동전
    rules: { dice: 5, throws: 4, rerolls: 2, charmSlots: 4, startCoins: 4, shopRefresh: 2, coinPerThrowLeft: 1, shopSlots: 3 },

    // 연출 시간(초) · 크기(m)
    feel: { rollTime: 0.9, rollStagger: 0.07, countStep: 0.16, dieSize: 0.9, bounces: 3, throwHeight: 1.6 },

    // 족보 — 점수 = (base + 족보에 든 주사위 눈 합 + 부적 점) × (mult + 부적 배수)
    patterns: [
        { id: 'high', name: '높은 눈', base: 5, mult: 1 },
        { id: 'pair', name: '한 쌍', base: 10, mult: 2 },
        { id: 'twopair', name: '두 쌍', base: 20, mult: 2 },
        { id: 'triple', name: '세 쌍둥이', base: 30, mult: 3 },
        { id: 'smallrun', name: '짧은 계단', base: 30, mult: 4 },
        { id: 'house', name: '한 지붕', base: 40, mult: 4 },
        { id: 'longrun', name: '긴 계단', base: 40, mult: 5 },
        { id: 'four', name: '네 쌍둥이', base: 60, mult: 7 },
        { id: 'five', name: '다섯 쌍둥이', base: 100, mult: 12 },
    ],

    // 테이블 7개 — target 을 잔 안에 넘기면 reward 동전. 마지막 줄은 주인장(twist 고정)
    tables: [
        { name: '문가 탁자', target: 100, reward: 3, twist: 'none' },
        { name: '난롯가 탁자', target: 180, reward: 4, twist: 'random' },
        { name: '술통 옆 탁자', target: 300, reward: 4, twist: 'random' },
        { name: '창가 탁자', target: 450, reward: 5, twist: 'random' },
        { name: '구석 탁자', target: 650, reward: 5, twist: 'random' },
        { name: '계단 밑 탁자', target: 900, reward: 6, twist: 'random' },
        { name: '주인장의 탁자', target: 1250, reward: 0, twist: 'boss' },
    ],

    // 테이블 규칙 — random 테이블은 이 중 boss 를 뺀 것에서 겹치지 않게 뽑는다
    twists: [
        { id: 'none', name: '평범한 판', desc: '규칙 없음' },
        { id: 'oddZero', name: '짝수 손님', desc: '홀수 눈은 눈 합에 들지 않는다' },
        { id: 'oneReroll', name: '바쁜 주인', desc: '다시 굴림이 잔마다 1번 줄어든다' },
        { id: 'threeThrows', name: '마감 시간', desc: '잔이 1번 줄어든다' },
        { id: 'pairDull', name: '쌍 싫어', desc: '한 쌍 · 두 쌍은 배수가 1' },
        { id: 'sixBan', name: '여섯 금지', desc: '6 이 나온 주사위는 눈 합에 들지 않는다' },
        { id: 'boss', name: '주인장', desc: '잔 1번 · 다시 굴림 1번이 줄어든다' },
    ],

    // 부적 — kind 가 효과 종류, value 가 세기. patterns 는 patternMult 가 먹히는 족보
    charms: [
        { id: 'even', name: '짝수 반지', desc: '짝수 눈마다 점 +6', price: 4, kind: 'evenPoints', value: 6 },
        { id: 'odd', name: '홀수 반지', desc: '홀수 눈마다 점 +6', price: 4, kind: 'oddPoints', value: 6 },
        { id: 'six', name: '여섯 송곳니', desc: '6 하나마다 배수 +1', price: 5, kind: 'sixMult', value: 1 },
        { id: 'low', name: '작은 손 장갑', desc: '1 · 2 하나마다 점 +12', price: 4, kind: 'lowPoints', value: 12 },
        { id: 'twins', name: '쌍둥이 잔', desc: '한 쌍 · 두 쌍 · 한 지붕 배수 +3', price: 5, kind: 'patternMult', value: 3, patterns: ['pair', 'twopair', 'house'] },
        { id: 'stairs', name: '계단 술꾼', desc: '짧은 · 긴 계단 배수 +4', price: 5, kind: 'patternMult', value: 4, patterns: ['smallrun', 'longrun'] },
        { id: 'crowd', name: '세 쌍둥이 모자', desc: '세 · 네 · 다섯 쌍둥이 배수 +4', price: 6, kind: 'patternMult', value: 4, patterns: ['triple', 'four', 'five'] },
        { id: 'calm', name: '참는 손', desc: '다시 굴리지 않고 적으면 배수 +4', price: 5, kind: 'noRerollMult', value: 4 },
        { id: 'last', name: '마지막 잔', desc: '마지막 잔은 점수 ×2', price: 6, kind: 'lastTimes', value: 2 },
        { id: 'hand', name: '세 번째 손', desc: '다시 굴림 +1', price: 6, kind: 'extraReroll', value: 1 },
        { id: 'purse', name: '두툼한 주머니', desc: '남은 잔 하나당 동전 +2 더', price: 4, kind: 'throwCoins', value: 2 },
        { id: 'whole', name: '빈틈없는 손', desc: '족보 밖 주사위 눈도 점에 든다', price: 6, kind: 'allDice', value: 1 },
    ],

    // 면 새김 — 가장 낮은 눈의 새기지 않은 면에 새긴다. raise 만큼 눈을 올리고(6 넘지 않게) 표식을 단다
    faces: [
        { id: 'gold', name: '금 면', desc: '가장 낮은 면 +2 · 적을 때 나오면 동전 +2', price: 3, raise: 2, coins: 2, mult: 0, wild: false, color: '#f2c14e' },
        { id: 'fire', name: '불 면', desc: '가장 낮은 면 +2 · 적을 때 나오면 배수 +2', price: 4, raise: 2, coins: 0, mult: 2, wild: false, color: '#e8553e' },
        { id: 'star', name: '별 면', desc: '가장 낮은 면을 별로 — 아무 눈으로나 친다', price: 5, raise: 0, coins: 0, mult: 0, wild: true, color: '#7fd3ff' },
    ],
};
