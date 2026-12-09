// 기능 : 해넘이 모래별 의 모든 숫자 — 밸런스팀 소유. 이유는 team/balance.md
// 단위: 길이 = 세계 단위 m (화면 px 아님 — 그리는 쪽이 화면에 맞춰 배율을 정한다), 시간 = 초,
//       속력 = m/초, 가속도 = m/초², 각도 = 도(R5 의 Δ 가 도 단위). 좌표는 x 오른쪽 +, y 위쪽 +.
// 구간 번호: zones[] 는 0부터 세는 배열이다. zones[0] = 구간 1(ripple). loopFrom 도 배열 번호다.
// v1 (2026-12-09): 규칙 코어 + team/sim/run.mjs 봇 5종 × seed 30 으로 맞춘 값.
// v1.1 (2026-12-09): design v1.1 (R5 경사 종류 판정 · R10 별가루 줄) + 화면 봇 기준으로 다시 맞춤. 바꾼 기록은 team/balance.md
// v1.3 (2026-12-09): design v1.3 (R1 공중 누름 diveMul · R6 불씨 완벽 해 · R10 줄 완성 해) + 플레이테스터 '사람' 봇 기준 (team/sim/v13.mjs). 구간 5 절벽을 둘로 나눔
// v1.4 (2026-12-09): design v1.4 (R2 구간 속력 상한 zones[0].maxSpeed · R10 줄 던지기를 실제 비행에) — team/sim/v14.mjs (T-37)

export const DATA = Object.freeze({
  // ── 시뮬레이션 ─────────────────────────────────
  fixedDt: 1 / 120,        // 고정 스텝 (초). step(dt) 가 큰 dt 를 이 크기로 쪼갠다

  // ── 무게 · 움직임 (R1 · R2 · R3 · R4) ──────────────
  gravity: 12,             // 가벼울 때(뗌) 중력 (m/초²). 18 → 12: 누를 때 0.1초 어긋남이 착지 각을 덜 흔들게
  heavyMul: 3.5,           // 지면에서 누를 때 중력 배수. 누름 중력 = 42 m/초²
  diveMul: 10,             // (v1.3 R1) 공중에서 누를 때 중력 배수 = 120 m/초². 3.5 면 예고 점 사람 쿵 28% · 10 이면 22%. 공중 늘 누름 봇은 구간 5 절벽 완벽 12% 라 '언제 누르나' 는 남는다
  minSpeed: 7,             // 지면 최소 속력 (m/초). 오르막에서 멈춰 갇히지 않게
  maxSpeed: 60,            // 전체 최대 속력 (m/초). (v1.4 R2) 구간마다 zones[i].maxSpeed 가 있으면 그 값 — 지금은 구간 1 만 22
  liftEps: 0.15,           // 이륙 판정 여유 (m). 다음 지형이 궤적보다 이만큼 이상 낮아야 뜬다
  airDrag: 0.02,           // 공중 수평 속도 감소 (초당 비율). 1초 날면 2% 감소

  // ── 착지 (R5 v1.1: 닿은 곳 경사 종류 + 누름) ─────────────
  flatSlope: 6,            // 평지로 칠 경사 폭 (도). |θ| < 이 값이면 평지
  okAngle: 37,             // 오르막에 스치듯 닿을 때 용서 폭 (도). 넘으면 쿵
  okMul: 0.9,              // 보통 착지 속력 배수
  perfectBoost: 10,        // 완벽 착지 속력 보너스 (m/초). 잘함과 화면 봇의 속력 차를 만드는 주된 값
  perfectScore: 50,        // 완벽 착지 점수 (× 배율)
  thudMul: 0.55,           // 쿵 착지 속력 배수
  thudFloor: 12,           // 쿵 착지 속력 바닥 (m/초) — 단 닿기 직전 속력보다 올리지는 않는다
  previewMax: 4,           // 착지 예고(R5-예고)가 따라가는 최대 시간 (초)
  minAirTime: 0.25,        // 이보다 짧게 뜬 착지는 판정하지 않는다 (초)

  // ── 불씨 달리기 = 피버 (R6) ─────────────────────────
  feverStreak: 3,          // 완벽 연속 몇 번에 켜지나 (회)
  feverTime: 6,            // 피버 지속 (초). 피버 중 완벽 착지면 다시 이 값으로 찬다
  feverMul: 2,             // 피버 중 점수 배율
  feverMinSpeed: 14,       // 피버 중 지면 최소 속력 (m/초)
  feverPerfectTime: 0.5,   // (v1.3 R6) 피버 중 완벽 착지마다 돌려주는 해 (초, 상한 daylightMax). 1 이면 계산 봇이 11분까지 간다

  // ── 해 = 시간 (R7 · R14) ─────────────────────────
  daylightStart: 68,       // 처음 해 (초). v1.4 60 → 68: 구간 1 상한 22 로 구간 1 이 19초 → 38초(예고 점). 60 이면 처음 하는 사람이 구간 3 에서 끝
  daylightMax: 90,         // 해 상한 (초). 돌탑 · 별가루로 이 위로 못 쌓는다 — 한 구간을 이 시간 안에 못 지나면 끝
  duskWarn: 10,            // 이 아래로 처음 내려가면 duskWarn 사건 (초)
  graceTime: 1.8,          // 시작 뒤 해가 줄지 않는 시간 (초). 끝 화면 '한 번 더' 활성 지연도 이 값

  // ── 구간 (R8 · R9) ──────────────────────────────
  // kind: 지형 성격 / length: 구간 길이 (m) / amp: 언덕 높이 = 골~마루 차의 절반 (m)
  // wave: 언덕 하나(골→골) 길이 (m) / timeBonus: 돌탑 통과 때 돌아오는 해 (초)
  // dustArcs: 별가루 줄 수 (줄) / mires: 수렁 칸 개수 (개) / updrafts: 기류 기둥 개수 (개)
  // 해는 '관문' 처럼 돈다: 구간에 들어설 때 남은 해가 그 구간을 지나는 시간보다 적으면 거기서 끝.
  //   v1.3: 절벽 2450 m 한 구간이 반응 0.15초 / 0.2초 사이를 칼같이 갈라서(0.2~0.3초 사람 모두 구간 5 에서 끝) 절벽을 1225 m 둘(구간 5 · 6)로 나눴다.
  //   이제 예고 점 사람(0.2초) 구간 6~7, 느린 사람(0.3초) 5~6, 잘하는 사람 8~11 로 고르게 퍼진다. 2 · 4 는 짧게 쉬어 간다.
  zones: Object.freeze([
    Object.freeze({ kind: 'ripple',    length: 700,  amp: 3,  wave: 30,  timeBonus: 22, dustArcs: 0, mires: 0, updrafts: 0, maxSpeed: 22 }),  // (v1.4 R2) '배우는 언덕' 상한 22 m/s → 뜬 속력 17~19. 23 이면 처음 하는 사람 구간 1 쿵 7 → 20%
    Object.freeze({ kind: 'longslope', length: 1000, amp: 9,  wave: 120, timeBonus: 15, dustArcs: 3, mires: 0, updrafts: 0 }),
    Object.freeze({ kind: 'mire',      length: 1900, amp: 4,  wave: 50,  timeBonus: 27, dustArcs: 5, mires: 6, updrafts: 0 }),
    Object.freeze({ kind: 'updraft',   length: 1200, amp: 5,  wave: 70,  timeBonus: 12, dustArcs: 3, mires: 0, updrafts: 4 }),  // (v1.4) 18 → 12: daylightStart 를 올린 만큼 뒤에서 덜 줘 예고 점 판 길이 ≤ 3.5분
    Object.freeze({ kind: 'cliff',     length: 1225, amp: 12, wave: 90,  timeBonus: 12, dustArcs: 3, mires: 0, updrafts: 0 }),  // (v1.4) 18 → 12 (위와 같다)
    Object.freeze({ kind: 'cliff',     length: 1225, amp: 12, wave: 90,  timeBonus: 12, dustArcs: 3, mires: 0, updrafts: 0 }),  // (v1.3) 절벽 둘째 반. (v1.4) 18 → 12
    Object.freeze({ kind: 'mix',       length: 1800, amp: 8,  wave: 80,  timeBonus: 30, dustArcs: 4, mires: 2, updrafts: 2 }),
  ]),
  loopFrom: 6,             // 마지막 구간을 넘으면 zones[loopFrom] 부터 다시 돈다 (배열 번호 — 6 = mix. v1.3 절벽을 둘로 나눠 5 → 6)
  loopTimeMul: 0.65,       // 한 바퀴 돌 때마다 timeBonus 에 곱한다 (k 바퀴째 = timeBonus × 0.65^k). v1.3 해 보상이 늘어 0.85 → 0.65 (계산 봇 15분 안)

  // ── 지형 모양 비율 (R9) — 규칙 코어 terrain.js 가 읽는다 (T-02). 길이가 아니라 amp · wave 에 곱하는 비율
  terrain: Object.freeze({
    ampJitter: Object.freeze([0.75, 1.1]),   // 언덕 높이 흔들림 (× amp)
    waveJitter: Object.freeze([0.8, 1.2]),   // 언덕 길이 흔들림 (× wave)
    longDown: 0.62,                          // longslope: 언덕 하나 중 내리막 몫 (나머지 = 짧고 가파른 발사대)
    cliffDrop: 1.2,                          // cliff: 골 깊이 (× amp)
    cliffParts: Object.freeze([0.40, 0.12, 0.10, 0.38]), // cliff: 낙하 · 혹 오르기 · 혹 내리기 · 마루까지 오르기 (× wave)
    cliffBump: 0.45,                         // cliff: 혹 높이 (× amp, 골 바닥 기준)
    startPad: 60,                            // 시작점 뒤 평평한 길이 (m) — 그리기용
    lookahead: 320,                          // 지금 x 앞으로 늘 만들어 두는 길이 (m)
    keepBehind: 160,                         // 지금 x 뒤로 이보다 먼 지형은 버린다 (m)
  }),

  // ── 점수 (R13 · R8) ─────────────────────────────
  distScore: 1,            // 이동 거리 1 m 당 점수 (× 배율)
  zoneScore: 200,          // 돌탑 통과 점수 (× 배율)

  // ── 별가루 (R10) ────────────────────────────────
  dustArcSpeed: 32,        // 줄 포물선을 마루에서 던지는 속력 (m/초). (v1.4) 40 → 32: 잘하는 사람이 줄 마루에서 뜨는 속력 중앙 26~45. 40 이면 줄 완성 0.05/판 · 32 면 1.4
  dustPerArc: 5,           // 줄 하나의 최대 별가루 수 (개). v1.2 R10: 지면 위 dustClear 미만인 첫 점에서 끊긴다 → 줄 길이 dustMinPerLine ~ 이 값
  dustGap: 0.13,           // 줄 안 별가루 시간 간격 (초). 다 찬 줄 하나 = 0.65초 · 약 26 m
  dustLaunchLift: 1.8,     // (v1.2) 던지는 점 = 마루 지면 위 이 높이 (m). (v1.4) 1.5 → 1.8: 속력 32 · lift 1.5 면 구간 2 줄 28/60 만 놓였다(lines.mjs seed 20). 1.8 이면 60/60. dustRadius 2 보다 작게
  dustLaunchTilt: 6,       // (v1.2) 던지는 방향 = 마루 경사 + 이 각 (도, 위로). (v1.4) 그대로 — 잘하는 사람이 줄 마루에서 뜨는 각(마루 경사 기준) 중앙 −6 ~ +6
  dustClear: 2,            // (v1.2) 별가루는 지면 위 이 높이 (m) 이상에만 놓는다 = dustRadius — 굴러가며 줍지 못하게
  dustMinPerLine: 3,       // (v1.2) 줄 하나의 최소 별가루 수 (개). 이보다 짧은 마루는 다음 후보 마루로
  dustRadius: 2,           // 줍는 반지름 (m). 별 중심과의 거리
  dustScore: 30,           // 별가루 점수 (× 배율)
  dustTime: 1,             // 별가루 하나가 돌려주는 해 (초). 2 → 1: 줄이 생겨 화면 봇도 한 판 15~30개를 줍는다
  dustLineTime: 5,         // (v1.3 R10) 줄 하나를 다 주우면 더 돌려주는 해 (초, 상한 daylightMax) = 다 찬 줄 낱개 합(5 × dustTime) 과 같게
  dustLineScore: 150,      // (v1.3 R10) 줄 완성 점수 (× 배율) = 다 찬 줄 낱개 점수 합(5 × dustScore)

  // ── 수렁 (R11) ──────────────────────────────────
  mireLength: 30,          // 수렁 칸 하나의 x 길이 (m). 골짜기 바닥에 둔다
  mireDrag: 0.8,           // 지면으로 지나는 동안 초당 속력 감소 비율. 20 m/초로 30 m 지나면 약 1.5초 → 속력 약 30% 남음

  // ── 상승기류 (R12) ──────────────────────────────
  updraftWidth: 40,        // 기류 기둥 하나의 x 폭 (m)
  updraftAccel: 22,        // 기둥 안 · 공중 · 뗌일 때 위로 가속 (m/초²). 중력 12 를 이겨 순 +10 위로
});
