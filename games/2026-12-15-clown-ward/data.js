// 숫자는 여기에만 둔다 — 다듬을 때 이 파일만 고친다. 표 모양(줄 = 한 항목)으로 두면 승격 뒤 스프레드시트로 옮기기 쉽다
export const DATA = {
    // hp = 목숨 수. walk · run 은 m/초, reach 는 E 로 줍기 · 숨기 거리(m)
    player: { hp: 3, walk: 3.4, run: 5.6, radius: 0.35, reach: 1.5, height: 1.3, hurtSafe: 2.5 },

    // battery 100 이 가득. drain · focusDrain 은 초당 닳는 양. range(m) · angle(도) 는 손전등 원뿔. stunAfter 초 동안 집중광을 비추면 삐에로가 언다
    light: { battery: 100, drain: 1.1, focusDrain: 12, range: 11, angle: 34, focusRange: 13, focusAngle: 16, intensity: 90, focusIntensity: 220, stunAfter: 0.6, flickerBelow: 15, pickup: 35 },

    // 층 하나 = 한 줄. cols × rows 칸(한 칸 cell m) 미로. clownWalk · clownRun 은 삐에로 걸음(m/초).
    //   hearRun: 달리는 소리가 들리는 거리 · seeLit / seeDark: 손전등을 켰을 때 / 껐을 때 삐에로가 나를 보는 거리
    floors: [
        { name: '1층 일반 병동', cols: 4, rows: 4, cell: 6, keys: 3, batteries: 3, lockers: 3, props: 8, loops: 3, clownWalk: 2.0, clownRun: 4.4, hearRun: 10, seeLit: 13, seeDark: 4 },
        { name: '2층 격리 병동', cols: 5, rows: 4, cell: 6, keys: 4, batteries: 3, lockers: 4, props: 10, loops: 4, clownWalk: 2.3, clownRun: 4.9, hearRun: 11, seeLit: 14, seeDark: 4.5 },
        { name: '3층 폐쇄 병동', cols: 5, rows: 5, cell: 6, keys: 5, batteries: 4, lockers: 4, props: 12, loops: 5, clownWalk: 2.6, clownRun: 5.3, hearRun: 12, seeLit: 15, seeDark: 5 },
    ],

    // catchRange(m) 안이면 잡힌다. stunTime 초 언다. forgetTime 초 못 보면 놓친다. respawnDist 칸 이상 떨어진 곳에서 다시 나온다
    //   lockerCatch: 이 거리(m) 안에서 사물함에 들어가는 걸 보면 끌어낸다. startDelay: 층 시작 뒤 삐에로가 움직이기까지(초)
    clown: { height: 2.1, catchRange: 0.95, stunTime: 3.0, stunCooldown: 2.0, forgetTime: 4.0, respawnDist: 3, respawnDelay: 4, lockerCatch: 4, startDelay: 5, glow: 0.7, glowRange: 2.2 },

    // 빛 · 분위기: ambient 는 하늘빛 세기(0 이면 깜깜), self 는 플레이어 발밑 빛, exit 은 비상구 등, fearRange(m) 안에 삐에로가 있으면 화면이 붉어진다
    look: { ambient: 0.035, env: 0.01, self: 1.6, selfRange: 3.2, exit: 10, exitRange: 7, fearRange: 12 },

    // 점수
    score: { key: 100, battery: 20, floor: 500, stun: 50, lifeLeft: 300 },
};
