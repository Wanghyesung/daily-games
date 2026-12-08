// 기능 : R38 (v1.4) 끝 화면 상황별 힌트 — 끝난 판의 코어 state 를 받아 힌트 id 를 돌려주는 순수 함수 (DOM 없음)
//   표를 위에서부터 보고 처음 맞는 줄. 이겼거나 진행 중이면 null. 글은 화면(src/text.js)이 id 로 바꾼다.
export const HINT_IDS = ['bossTwice', 'boss', 'brickBoss', 'shielded', 'splitter', 'slider', 'armored', 'keystone', 'bottom'];

export function overHint(st)
{
    if (st === null || st === undefined) return null;
    const cause = st.overCause;
    if (cause === 'boss')
    {
        return (st.bossCrashes ?? 0) >= 2 ? 'bossTwice' : 'boss';
    }
    if (cause !== 'brick') return null;
    if (st.overDuringBoss === true) return 'brickBoss';
    switch (st.overTrait)
    {
    case 'shielded': return 'shielded';
    case 'splitter': return 'splitter';
    case 'slider': return 'slider';
    case 'armored': return 'armored';
    default: break;
    }
    if ((st.stage ?? 1) >= 2) return 'keystone';
    return 'bottom';
}
