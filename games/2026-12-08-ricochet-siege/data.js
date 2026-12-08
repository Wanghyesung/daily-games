// 기능 : 튕김 산성 의 모든 숫자 — 밸런스팀 소유. 이유는 team/balance.md
// 단위: 길이 = 논리 픽셀(fieldW × fieldH 기준, 위가 y=0), 시간 = 초, 속도 = 논리 픽셀/초, 각도 = 도.
// 단계(stage)는 1 · 2 · 3 (1부터). 단계별 표는 { 1: .., 2: .., 3: .. } 이고 함수는 stage 를 그대로 받는다.
// 구슬 레벨 배열은 [Lv1, Lv2, Lv3, Lv4, Lv5] — 코드는 arr[lv - 1] 로 읽는다.
// v1 (2026-12-08): 규칙 코어 봇 시뮬레이션(team/sim/run.mjs)으로 맞춘 값. v1.3 (T-17 · T-21) 은 team/sim/v13.mjs, v1.4 (T-30 · T-34) 는 team/sim/v14.mjs 로 맞춤. 바꾼 기록은 team/balance.md

const byStage = (t) => (stage) => t[Math.min(3, Math.max(1, stage | 0))];

export const DATA = Object.freeze({
  // ── 마당 (R1 · R2) ──────────────────────────────
  fieldW: 360,            // 논리 너비 (px)
  fieldH: 640,            // 논리 높이 (px). 화면 크기와 상관없이 이 크기로 계산하고 늘려 그린다
  launcherY: 604,         // 투석대 y (px). 투석대 x = fieldW/2
  lineY: 566,             // 경계선 y (px). 돌 아랫변이 여기 닿으면 하트 -1 (R14)
  hudTop: 0,              // 돌이 생기는 줄의 위쪽 y (px). 새 줄은 y = hudTop - rowH 에서 생겨 내려온다

  // ── 발사 (R3~R8) ───────────────────────────────
  minAngle: 12,           // 수평에서 위로 최소 각도 (도)
  aimNearR: 60,           // (T-21) 투석대 둘레 이 반지름(논리 px) 안을 누르면 각도를 바꾸지 않는다. 투석대(604)에서 경계선(566)까지 38px 보다 넉넉히 — 엄지 끝 흔들림을 먹는다
  aimDragDegPerPx: 0.3,   // (T-21) 상대 끌기: 화면 px 당 도. 100px = 30도, 끝에서 끝 156도 ≈ 520px(폰 세로 한 번 반) — 1도 맞춤은 약 3px 손 움직임
  keyAimSpeed: 90,        // 키보드 조준(←/→ · A/D) 회전 속도 (도/초). 끝에서 끝(156도) 약 1.7초 — 틈 샷을 맞출 만큼 느리게 (T-03)
  volleyGap: 0.07,        // 줄 쏘기 발 사이 간격 (초)
  ballSpeed: 620,         // 구슬 기본 속력 (px/초). 종류의 speedMul 을 곱한다
  ballRadius: 6,          // 구슬 반지름 (px)
  returnDelay: 0.15,      // 회수 뒤 ready 가 되기까지 (초)
  ballMaxLife: 3,         // 한 번 날아간 구슬의 최대 수명 (초). 넘으면 회수. 10 이면 돌 더미 위에 갇힌 구슬이 오래 갈아서 '위쪽 아무 데나' 샷이 조준보다 셌다
  maxBallsOnScreen: 40,   // 마당 위 구슬 상한 (발)
  minVyRatio: 0.18,       // 튕긴 뒤 |vy| 하한 = ballSpeed × 이 값
  hitCooldown: 0.08,      // 같은 구슬 → 같은 돌 재피해 금지 시간 (초)

  // ── 칸과 구슬 (R9 · R10 · R11) ─────────────────
  maxSlots: 5,            // 칸 최대 수
  startSlots: 2,          // 시작 때 돌 구슬이 든 칸 수
  ballsPerSlot: 3,        // 칸 하나의 기본 발 수
  maxVolleyUps: 3,        // "발 수 +1" 카드 판당 최대 횟수
  ballMaxLevel: 5,        // 구슬 최대 Lv
  mergeLevel: 3,          // 진화 재료 두 구슬이 모두 이 Lv 이상이면 진화 카드 확정

  balls: Object.freeze({
    // 돌 구슬: 성질 없음
    stone: Object.freeze({ speedMul: 1, dmg: [2, 3, 4, 5, 7] }),
    // 불씨: 맞은 돌에 burnTime 초 동안 초당 burnDps (껍질 무시, 겹치지 않고 시간만 새로)
    ember: Object.freeze({ speedMul: 1, dmg: [1, 2, 2, 3, 4], burnTime: [2.5, 3, 3, 3.5, 4], burnDps: [2, 3, 4, 5, 7] }),
    // 서리: frostTime 초 동안 내려오는 속도 × frostSlow
    frost: Object.freeze({ speedMul: 1, dmg: [2, 2, 3, 4, 5], frostTime: [2, 2.5, 3, 3.5, 4], frostSlow: [0.6, 0.55, 0.5, 0.45, 0.4] }),
    // 번개: 가장 가까운 다른 돌 chainCount 개(거리 chainRange px 안, 돌 중심 기준)에 chainDmg (껍질 무시)
    spark: Object.freeze({ speedMul: 1, dmg: [1, 2, 2, 3, 4], chainCount: [2, 2, 3, 3, 4], chainRange: 110, chainDmg: [1, 2, 2, 3, 4] }),
    // 가시: 한 번 날 때 pierceCount 개까지 뚫는다
    thorn: Object.freeze({ speedMul: 1, dmg: [2, 2, 3, 4, 5], pierceCount: [2, 3, 3, 4, 5] }),
    // 무쇠: 느리고 세다. 맞은 돌을 knockback px 위로 (거인 제외)
    iron: Object.freeze({ speedMul: 0.75, dmg: [5, 7, 9, 11, 14], knockback: [6, 8, 10, 12, 14] }),

    // 진화 구슬 — Lv 없음(강화 카드 없음). 값은 하나.
    // 증기 = 불씨 + 서리: 맞으면 반경 steamRadius 안 모든 돌에 steamDmg + 서리
    steam: Object.freeze({ speedMul: 1, from: ['ember', 'frost'], dmg: 8, steamRadius: 72, steamDmg: 8, frostTime: 3, frostSlow: 0.5 }),
    // 뇌창 = 번개 + 가시: 뚫는 돌마다 연쇄 번개
    lance: Object.freeze({ speedMul: 1, from: ['spark', 'thorn'], dmg: 8, pierceCount: 6, chainCount: 3, chainRange: 120, chainDmg: 6 }),
    // 운석 = 무쇠 + 불씨: 맞은 돌 + 좌우 칸 돌(같은 줄 높이 ±rowH/2)에 splashDmg, 모두 불
    meteor: Object.freeze({ speedMul: 0.85, from: ['iron', 'ember'], dmg: 20, splashDmg: 12, burnTime: 3, burnDps: 8, knockback: 8 }),
    // 서릿기둥 = 서리 + 무쇠 (R40, v1.3 1차 손계산): 맞은 돌 dmg, 같은 칸(세로) 다른 돌 모두 columnDmg + 서리. 밀기 없음.
    // 기둥에 돌 약 5개(채움 0.6 · 8줄) × 6 ≈ 30 + 14 → 증기(8 + 반경 돌 약 4 × 8 ≈ 40) · 운석(20 + 2 × 12 + 불) 과 비슷하게
    pillar: Object.freeze({ speedMul: 0.85, from: ['frost', 'iron'], dmg: 14, columnDmg: 6, frostTime: 3, frostSlow: 0.5 }),
  }),

  // ── 이끼돌 줄 (R12 · R13) ──────────────────────
  cols: 7,                // 칸 수. 칸 너비 = fieldW / cols ≈ 51.4 px
  rowH: 40,               // 돌 높이 = 줄 높이 (px)
  brickGap: 3,            // 돌 사이 그리기 여백 (px, 충돌 판정은 칸 전체)
  rowInterval: byStage({ 1: 2.8, 2: 2.6, 3: 2.4 }),     // 새 줄 간격 (초). ≈ rowH / descendSpeed → 줄이 빈틈없이 이어진다
  fillChance: byStage({ 1: 0.5, 2: 0.55, 3: 0.62 }),    // 칸마다 돌이 찰 확률 (한 줄 최소 1 · 최대 cols-1)
  descendSpeed: byStage({ 1: 14, 2: 15.5, 3: 17 }),       // 내려오는 속도 (px/초)

  hpBase: 12,             // 체력 = round(hpBase × hpGrowth^(elapsed/60)), 최소 1
  hpGrowth: 1.45,         // 1분마다 체력 배율 → 0분 12 · 2분 25 · 4분 53 · 6분 112. (v1.4 T-30) 1.55 → 1.45: 대충 봇은 3단계 돌 체력에 막혀 졌다(이김 0~3%). 잘하는 · 맨 아래 봇은 1.4~1.9 어디서도 승률이 같아(돌이 아니라 거인에 짐) 이 숫자는 약한 쪽만 움직인다
  hpJitter: 0.25,         // 돌마다 체력 ±25% 흔들기 (seed 난수). 0이면 한 줄 숫자가 모두 같다

  traitChance: Object.freeze({   // 돌 하나가 그 성질일 확률 (stage → 확률). 나머지는 이끼돌(plain)
    armored:  byStage({ 1: 0.15, 2: 0.18, 3: 0.22 }),
    splitter: byStage({ 1: 0,    2: 0.12, 3: 0.14 }),
    slider:   byStage({ 1: 0,    2: 0.08, 3: 0.10 }),
    shielded: byStage({ 1: 0,    2: 0,    3: 0.12 }),
  }),
  armorReduce: 1,         // 껍질돌: 구슬 피해 -1 (최소 1)
  splitHpRatio: 0.4,      // 쪼개짐돌 조각 체력 = ceil(maxHp × 이 값)
  slideSpeed: 30,         // 미끄럼돌 좌우 속도 (px/초)

  // 심지돌 (R41, v1.3 1차 손계산): 새 줄마다 이 확률로 돌 하나가 심지돌. 1단계 0
  keystoneChance: byStage({ 1: 0, 2: 0.18, 3: 0.28 }),
  keystoneDmg: 50,        // 심지돌이 부서지면 같은 줄 높이 다른 돌 모두에 이 피해(껍질 · 방패 무시, 거인 제외). 2단계 체력 24~69 는 대부분 깨고 3단계 48~96 은 절반쯤. 70 · 90 도 재 봄 — '가운데만' 봇 승률이 올라 ③ 이 빠듯해져 50 유지 (balance.md v1.3)
  keystoneRatio: 0.6,     // (R41 v1.4, T-30 1차 손계산) 금 피해 = max(keystoneDmg, ceil(maxHp × 0.6)). 3단계 4분 69 → 50(바닥) · 5분 ~107 → 65 · 6분 166 → 100: 두 번 맞으면 깨지는 정도. < 1 이라 한 방에 줄 통째는 아님

  goldChance: 0.08,       // 새 줄마다 황금돌이 하나 끼어들 확률 (단계 상한 goldPerStage)
  goldHpMul: 4,           // 황금돌 체력 배율
  goldXpMul: 5,           // 황금돌 경험치 배율
  goldEscapeTime: 12,     // 생긴 뒤 이 초 안에 못 부수면 날아가 사라진다
  goldPerStage: 2,        // 단계마다 황금돌 최대 수

  // ── 하트 (R14 · R15) ───────────────────────────
  startHearts: 5,
  maxHearts: 7,

  // ── 경험치 · 레벨업 (R16~R22) ───────────────────
  xpPerKill: 1,           // 경험치 = round(xpPerKill × maxHp^xpHpPow), 최소 1
  xpHpPow: 0.6,
  dangerZone: 80,         // 위험 띠 높이 (px): 돌 아랫변 > lineY - dangerZone 이면 아슬아슬
  shockPush: 80,          // (R42 v1.4, T-30 시뮬 확인 — 120 · 160 · 200 도 승률 차 없음) 성벽 충격파로 위험 띠 돌을 이만큼 위로. = dangerZone(2줄): 아랫변 ≤ lineY 인 돌이 lineY - 80 이하로 → 띠 안 0개. 더 크면 위 줄이 화면 위로 넘칠 수 있어 최소값
  dangerWarnCount: 3,     // (R43 v1.4, T-30 시뮬: 판당 경고 중앙값 잘하는 0 · 맨 아래 4~5 · 대충 4 · 무작위 3) 위험 띠(2줄 × 7칸 = 14자리) 안 일반 돌이 이 수 이상이면 경고. 기획 의도 3: 한 줄 fillChance 0.5~0.62 ≈ 3.5~4.3개라 한 줄이 띠에 들면 거의 늘 울림
  dangerMul: 2,           // 아슬아슬 경험치 · 점수 배율
  xpNext: (level) => Math.round(20 + 10 * (level - 1) + (level - 1) ** 2), // Lv1→2: 20, 2→3: 31, 5→6: 76, 10→11: 191 (첫 레벨업 30초 안 — 무작위 봇 p90 포함)
  firstLevelUpTarget: 30, // 첫 레벨업은 판 시작 뒤 이 초 안 (R19 · QA 확인 기준)
  firstCardsHaveNewBall: true, // 첫 레벨업 카드 3장 중 1장 이상은 새 구슬
  pouchScore: 100,        // 점수 주머니 카드 점수
  cardLock: 0.45,         // 카드 뜬 뒤 입력 잠금 (초, 실제 시간)
  cardAreaRatio: 0.66,    // 카드 3장이 덮는 화면 높이 비율 (0.6 이상)
  cardTimeout: 20,        // 레벨업이 실제 시간 이 초 넘게 열리면 가운데 카드 자동 선택
  buildCardFrom: 8,       // (R39 v1.3) 이 플레이어 Lv 부터 진화 카드가 없으면 '바꾸어 담기' 1장 확정. 시뮬: 잘하는 · 맨 아래 봇 Lv8 = 약 1:07(1단계 중간), Lv10 = 약 2:00(2단계 시작), 판 끝 Lv 21~22. 10 도 ③ 을 채움 — 기획팀에 물음 (T-24)

  // ── 단계 · 거인 (R23~R26) ──────────────────────
  stageTime: 95,          // 한 단계 길이 (초, elapsed 기준). 잘하는 봇 거인전 ≈ 20~27초 → 거인 사이 약 2분, 한 판 약 6분
  bossCols: 3,            // 거인 너비 (칸)
  bossRows: 2,            // 거인 높이 (줄) = 80 px
  bossHp: Object.freeze({ 1: 650, 2: 800, 3: 1500 }),    // 단계별 거인 체력. (v1.4 T-30) 3: 1000 → 1500 — 3단계 긴장은 셋째 거인이 맡는다: 잘하는 봇 약 35초(내려오는 시간 안팎), 맨 아래 44초(절반이 한 번 닿음 → 하트 −3)
  bossDescend: 16,        // 거인 내려오는 속도 (px/초). 위에서 경계선까지 약 35초 = 시간 제한. 첫 거인이 '대충 · 무작위'의 벽
  bossSummonEvery: 8,     // 1 바위 거인: 이 초마다 좌우에 껍질돌 1줄
  bossSlide: 40,          // 2 안개 뱀: 좌우 속도 (px/초)
  bossHitPush: 0.6,       // 2 안개 뱀: 맞을 때마다 위로 밀림 (px)
  bossShieldArc: 120,     // 3 우물 귀신: 방패가 막는 호 (도)
  bossShieldSpin: 90,     // 3 우물 귀신: 방패 회전 속도 (도/초)
  bossSplitEvery: 7,      // 3 우물 귀신: 체력 반 아래일 때 쪼개짐돌 부르는 간격 (초)
  bossHitHearts: 3,       // (R24 v1.3) 거인이 경계선에 닿으면 하트 -3 (즉사 없앰). 하트 가득 5 → 2 로 산다, 두 번째는 수리 없으면 끝
  bossKnockUp: 160,       // (R24) 닿은 뒤 거인이 밀려 올라가는 거리 (px). bossDescend 16 으로 약 10초 다시 벌어 준다
  bossScore: Object.freeze({ 1: 500, 2: 1200, 3: 2500 }),
  // ── 실력 점수 (R27 · R35 · R36) — T-05 시뮬로 맞춤 (team/sim/score.mjs, 봇마다 60판 × 시드 두 묶음). 판 흐름(승패 · 길이 · 경험치)은 안 바뀐다 ──
  comboStep: 0.25,        // 한 발 연쇄: 같은 구슬 k번째 부숨 배율 = min(1 + comboStep × (k-1), comboMax). 2번째 ×1.25 · 3번째 ×1.5 · 5번째부터 ×2
  comboMax: 2,            // 연쇄 배율 상한. 봇 시뮬에서 긴 연쇄는 '맨 아래만' 봇이 더 많이 냈다 → 크게 두면 실력 차가 줄어든다
  comboShowFrom: 3,       // kills 가 이 수 이상이면 "연쇄 ×배율" 팝업
  bossParTime: Object.freeze({ 1: 28, 2: 24, 3: 40 }),  // (v1.4 T-30) 3: 30 → 40 — bossHp 3 이 1.5배라 잘하는 봇 35초 바로 위로  // 거인전 기준 시간 (초). v1.3 시뮬: 잘하는 봇 24 · 21 · 21초, 맨 아래 27.5 · 23 · 32, 위쪽 아무 데나 32 · 31 · 28
  bossTimeBonus: 2000,    // (bossParTime - t) 1초당 점수. 잘하는 봇 이긴 판 총점의 약 45%. 이긴 판 점수 차는 거의 이것이 만든다
  heartBonus: 800,        // 승리 시 남은 하트 하나당 점수. v1.3 R24(거인 닿으면 하트 -3)로 하트를 아낀 판이 점수로도 보이게 300 → 800
  parTime: 420,           // 승리 시간 보너스 기준 (초)
  timeBonus: 80,          // (parTime - elapsed) 1초당 점수. 잘하는 봇 이긴 판 약 68초 남김 → 약 5,400

  // ── 첫 10초 ────────────────────────────────────
  tutorialTime: 12,       // 처음 이 초 동안 돌 속도 × tutorialDescendMul
  tutorialDescendMul: 0.4,
  startRows: 3,           // 판 시작 때 이미 놓인 줄 수
  startRowsHp: Object.freeze([1, 3]), // 그 줄 돌 체력 범위 (정수, 양끝 포함)
  startRowsFill: 0.6,     // 시작 줄 칸마다 돌이 찰 확률 (한 줄 최소 1 · 최대 cols-1)
  startRowsBottomY: 330,  // 시작 줄 중 가장 아래 줄의 아랫변 y (px)
  preRows: 6,             // (R37 v1.3) 시작 줄 위로 이어 놓는 일반 줄 수. 시작 줄 윗변 330 - 3×40 = 210, 6줄 → 맨 위 윗변 -30 ≥ hudTop - rowH(-40). 7줄이면 -70 으로 넘친다
  hintDelay: 4,           // 한 번도 안 쏘면 이 초 뒤 끌기 힌트

  // ── 끝 (R29) ───────────────────────────────────
  overLock: 0.8,          // 끝 화면 입력 잠금 (초)

  // ── 가독성 (R32 · R34) ─────────────────────────
  fxMaxTime: 0.6,         // 효과 하나 최대 시간 (초)
  fxMax: 40,              // 동시 효과 수
  popMax: 12,             // 동시 피해 숫자 팝업 수
  trailLen: 6,            // 구슬 꼬리 점 수
});
