// 기능 : 화면 글 (한국어) — 구슬 이름 · 카드 한 줄 설명 · 끝 힌트 · 새 돌 알림. 숫자는 DATA 에서 읽는다
import { overHint } from './core/hint.js';
export const BALL_NAME = {
    stone: '돌 구슬', ember: '불씨 구슬', frost: '서리 구슬', spark: '번개 구슬', thorn: '가시 구슬', iron: '무쇠 구슬',
    steam: '증기 구슬', lance: '뇌창 구슬', meteor: '운석 구슬', pillar: '서릿기둥 구슬',
};

export const BOSS_NAME = { 1: '바위 거인', 2: '안개 뱀', 3: '우물 귀신' };

// R38 끝난 이유 글 · 상황별 힌트 (v1.4: 힌트 id 는 코어 순수 함수 overHint 가 고른다)
export const HINT_TEXT = {
    bossTwice: '거인이 위험 띠에 오면 다른 돌은 잠깐 두고 거인을',
    boss: '거인에게 구슬을 모아라 — 빨리 잡으면 점수도 크다',
    brickBoss: '거인전에도 위험 띠 돌은 먼저 치워라',
    shielded: '방패돌은 벽에 튕겨 옆 · 위를 맞혀라',
    splitter: '쪼개짐돌은 선에서 멀 때 깨라',
    slider: '미끄럼돌은 가는 길 앞을 노려라',
    armored: '껍질돌엔 불 · 번개가 잘 든다',
    keystone: '심지돌을 깨면 줄 전체가 깎인다',
    bottom: '아래쪽 돌을 먼저',
};

export function overText(st)
{
    if (st.overCause === 'win' || st.won === true) return { title: '산성을 지켰다', hint: '' };
    const hint = HINT_TEXT[overHint(st)] ?? '';
    if (st.overCause === 'boss') return { title: `${BOSS_NAME[st.stage] ?? '거인'}${josaI(BOSS_NAME[st.stage] ?? '거인')} 성벽을 부쉈다`, hint };
    return { title: '이끼돌이 성벽을 넘었다', hint };
}

// R44 새 돌 알림 글: 이름(" — " 앞) · 설명
export const TRAIT_NOTE = {
    armored: ['껍질돌', '구슬 피해가 줄어든다 · 불 · 번개는 그대로'],
    gold: ['황금돌', '경험치가 많다 · 곧 날아간다'],
    splitter: ['쪼개짐돌', '깨지면 작은 돌 2개'],
    slider: ['미끄럼돌', '옆으로 움직인다'],
    shielded: ['방패돌', '아랫면이 막혔다 · 벽에 튕겨 옆 · 위를'],
    keystone: ['심지돌', '깨면 같은 줄 돌이 모두 크게 깎인다'],
};
// 단계 알림에 붙는 짧은 성질 이름
export const TRAIT_SHORT = { armored: '껍질', splitter: '쪼개짐', slider: '미끄럼', shielded: '방패', gold: '황금', keystone: '심지' };

// 그 단계에 새로 열리는 성질 (DATA 의 확률이 앞 단계 0 → 이 단계 > 0)
export function traitsOpening(D, stage)
{
    const out = [];
    const chance = (t, st) => (t === 'keystone' ? (D.keystoneChance?.(st) ?? 0) : (D.traitChance[t]?.(st) ?? 0));
    for (const t of ['splitter', 'slider', 'keystone', 'shielded', 'armored'])
    {
        if (chance(t, stage) > 0 && chance(t, stage - 1) <= 0) out.push(TRAIT_SHORT[t]);
    }
    return out;
}

// 받침 있으면 '이', 없으면 '가'
function josaI(word)
{
    const c = word.charCodeAt(word.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return '이';
    return (c - 0xAC00) % 28 === 0 ? '가' : '이';
}

export const short = (kind) => BALL_NAME[kind].split(' ')[0];

const at = (v, lv) => (Array.isArray(v) ? v[lv - 1] : v);

export function ballDesc(D, kind, lv)
{
    const b = D.balls[kind];
    switch (kind)
    {
    case 'stone': return `피해 ${at(b.dmg, lv)} — 단단한 기본 구슬`;
    case 'ember': return `피해 ${at(b.dmg, lv)} · 불 ${at(b.burnTime, lv)}초 동안 초당 ${at(b.burnDps, lv)}`;
    case 'frost': return `피해 ${at(b.dmg, lv)} · ${at(b.frostTime, lv)}초 동안 느리게`;
    case 'spark': return `피해 ${at(b.dmg, lv)} · 가까운 돌 ${at(b.chainCount, lv)}개에 번개`;
    case 'thorn': return `피해 ${at(b.dmg, lv)} · 돌 ${at(b.pierceCount, lv)}개를 뚫는다`;
    case 'iron': return `피해 ${at(b.dmg, lv)} · 느리고 돌을 밀어 올린다`;
    case 'steam': return `둘레 돌 모두에 ${b.steamDmg} + 서리`;
    case 'lance': return `돌 ${b.pierceCount}개를 뚫으며 번개`;
    case 'meteor': return `피해 ${b.dmg} · 좌우 돌까지 불태운다`;
    case 'pillar': return `피해 ${b.dmg} · 같은 칸 돌 모두 ${b.columnDmg} + 서리`;
    default: return '';
    }
}

export function cardText(D, card)
{
    switch (card.type)
    {
    case 'new': return { name: BALL_NAME[card.kind], desc: ballDesc(D, card.kind, 1), tag: '새로' };
    case 'up': return { name: `${BALL_NAME[card.kind]} Lv${card.lv}`, desc: ballDesc(D, card.kind, card.lv), tag: `Lv${card.lv}` };
    case 'evolve':
    {
        const [a, b] = D.balls[card.kind].from;
        return { name: BALL_NAME[card.kind], desc: `${BALL_NAME[a].split(' ')[0]} + ${BALL_NAME[b].split(' ')[0]} → ${ballDesc(D, card.kind, 1)}`, tag: '진화' };
    }
    case 'reforge':
        return {
            name: `${short(card.from)} Lv${card.lv} → ${short(card.to)} Lv${card.lv}`,
            desc: ballDesc(D, card.to, card.lv),
            tag: '바꿈',
            tag2: card.evoOpen ? '→ 진화 가능' : '',
        };
    case 'repair': return { name: '성벽 수리', desc: '하트 하나를 되찾는다', tag: '' };
    case 'volley': return { name: '발 수 늘리기', desc: '모든 칸의 구슬이 한 발씩 는다', tag: '' };
    case 'pouch': return { name: '점수 주머니', desc: `점수 +${D.pouchScore}`, tag: '' };
    default: return { name: '', desc: '', tag: '' };
    }
}
