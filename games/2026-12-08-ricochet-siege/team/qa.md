# QA v3 — 튕김 산성 (design.md v1.4 · R1~R44)

- 테스트: `node --test "games/2026-12-08-ricochet-siege/team/tests/*.test.mjs"` → **95개 중 95 통과**. 약 20초. (v2: 83 중 80)
- 기대값은 design.md v1.4 와 data.js 에서만 만든다. 숫자는 모두 `DATA` 를 import 해서 쓴다(밸런스가 바꿔도 테스트는 그대로). 구슬 · 진화 · 성질 표와 **R38 힌트 9줄 표(`HINT_TABLE`)** 는 기획서에서 옮겨 `tests/helpers.mjs` 에 둔다(코어 목록 · hint.js 를 기대값으로 쓰지 않는다).
- 파일
  - `tests/helpers.mjs` — 봇 · 기획서 표 · `keyDmg`(R41) · `inDanger`(R42 · R43) · `designHint`(R38)
  - `tests/invariants.test.mjs` — 봇 11판(seed 1~5 · 11~13 · 31~33) 매 step: 위 R들 + **v1.4 R14 · R41 · R42 · R43 · R44 · R38**
  - `tests/balls.test.mjs` — 구슬 종류 · 진화 · 돌 성질
  - `tests/scenarios.test.mjs` — 한 장면씩 + **R37-a · R37-b · R42 ④ · R42 (b) · R43 · R44 · overHint 표**
  - `tests/browser.test.mjs` — 진짜 브라우저(폰)
  - `tests/shots.mjs` · `tests/shots14.mjs` — 재현용 스크린샷 도구(테스트 아님) → `artifacts/qa/2026-12-08-ricochet-siege/`

| 규칙 | 테스트 | 결과 |
|---|---|---|
| R1 | 벽 반사(vx 부호만) · 모든 step 구슬이 마당 안 · 속력 = ballSpeed × speedMul (11판) | 통과 (T-11 고쳐짐) |
| R2 | 투석대 위치 · 모든 발사 위치 · lineY < launcherY | 통과 |
| R3 | 조준 각 = 투석대 → 점, minAngle 고정, 아래 점은 위로 · 탭 발사 방향 | 통과 |
| R4 | released / tap 발사 · ready 전부 · volleyGap · 칸 순서 · 쏘는 중 탭 무시 · **(v1.3) 끊긴 줄도 구슬을 안 잃음 — 다 돌아오면 ready = 발 수 합** | 통과 |
| R5 · R6 · R7 · R8 · R9 | 회수 · returnDelay · 구슬 상한 · \|vy\| 하한 · 아래 맞힘 반사 · hitCooldown · 시작 칸 · 칸 상한 | 통과 |
| R10 | 불씨 · 서리 · 번개 · 가시 · 무쇠 · 꽉 찬 칸은 돌 구슬부터 | 통과 |
| R11 · R40 | 진화 넷 = 기획서 재료(data.js `from` 확인) · 조건이 맞으면 카드 중 진화 정확히 1장 · 고르면 재료 두 칸 → 진화 한 칸 · 진화 구슬 강화 없음 | 통과 (이미 가진 진화를 또 주는 것은 ASK T-26 ②) |
| R12 | 줄 간격 · 한 줄 1~cols-1 · 칸 너비 · 더 빨리 안 내려옴 | 통과 |
| R12 (v1.3) | 어느 step 에도 두 돌 겹침 0 (brickGap 3px 넘는 것) | 통과 (T-27 고쳐짐 확인) |
| R12 · R42 ③ | 내려오기 검사에서 `shock` step 은 뺌 (봇 11판 45 step) | 통과 |
| R13 | 새 돌 체력 ± hpJitter · 황금 · 성질은 열린 단계에만(keystone 2단계) · 껍질 · 쪼개짐 · 미끄럼 · 황금 탈출 | 통과 |
| R13 | 방패돌 아랫면 막음 = 피해 0 (옆 피해 pillar · keystone 은 뺌) | 통과 (T-28 고쳐짐 확인) |
| R14 (v1.4) | 돌 하트 사건 step 당 ≤ 1 · 닿은 돌 모두 사라짐 · `heart.touched` = 닿은 돌 수 · 둘 이상 닿아도 하트 −1 (봇 11판 + 쏘지 않는 판 4) | 통과 |
| R14 · R15 | 쏘지 않으면 닿은 step 마다 하트 -1 · 0 이면 over | 통과 |
| R16 · R17 · R18 · R19 | 경험치 · 아슬아슬 · 레벨업 누적 · 첫 레벨업 ≤ 30초(11판 2.9~7.2초) | 통과 |
| R20 | 레벨업 중 정지 · 3장 · 겹침 없음(주머니만 예외, 바꾸어 담기는 from→to 로 구별) · 카드 조건 · **특별 카드 자리 위 39 · 가운데 36 · 아래 40** | 통과 |
| R21 · R22 | cardLock · 카드 탭 · 카드 밖 탭 · cardTimeout 가운데 | 통과 |
| R23 | 거인 = 단계 시작 + stageTime · 거인 동안 일반 줄 없음 | 통과 |
| R24 (v1.3) | 닿으면 하트 -bossHitHearts · y -bossKnockUp · 체력 그대로 · 하트 남으면 play(seed 6: 5 → 2) · `boss.danger` = 위험 띠 · 들어올 때 bossWarn · 2 ≤ bossHitHearts < startHearts · 바위 거인 부르기 · 안개 뱀 · 우물 귀신 | 통과 |
| R25 · R26 | 거인 처치 → 하트 +1 · 레벨업 · 다음 단계 · 승리 처리(이긴 판 5) | 통과 |
| R27 · R35 | 점수 = 돌 round(maxHp × 아슬아슬 × 연쇄) + 거인 + 빠른 처치 + 승리 + 주머니 · 연쇄 배율 · **심지 금으로 부서진 돌도 그 구슬 연쇄(거리 순)** | 통과 |
| R36 | 거인전 t · 빠른 처치 · bossTimes · **밀려 올라가도 t 이어 셈**(seed 6: 닿은 뒤 48.8초에 처치) | 통과 |
| R37 | 시작 줄 위 preRows 줄 · 빈틈 없음 · 맨 위 ≥ hudTop - rowH · 1단계 성질 · 체력 hpBase ± hpJitter · 흔들림 | 통과 |
| R37-a | 쏘지 않는 판 seed 1~8 · 1단계 5~40초 모든 step 에 중간선 아래 돌 (0/16800 어긋남) | 통과 |
| R37-b | 무작위 탭 판 seed 1~8: 보이는 돌 없는 step 0 · 중간선 아래 돌 있는 step 48.4% ≥ 40% | 통과 |
| R37 (기록) | 가장 아래 봇 — 기준 아님, 100% step 중간선 아래 빔 | 기록 |
| R38 | 진행 중 null · 끝 = 마지막 하트를 앗은 쪽 · win (11판 + 거인 방치 3판 모두 'boss' + 손 놓음 'brick') | 통과 |
| R39 | Lv ≥ buildCardFrom 에 진화 없으면 바꾸어 담기(확정 92번 모두) · Lv 미만엔 없음 · 대상 = 비진화 칸 → 없는 종류 · kind = to · 고르면 그 칸만 종류 바뀜 · Lv · 발 수 그대로(20번) · 열리는 진화면 evoOpen | 통과 (돌 구슬로 바꾸기는 ASK T-26 ①) |
| R40 | 서릿기둥 직접 dmg · 같은 세로 띠 다른 돌 columnDmg + 서리 · 밀림 없음 (678번) | 통과 |
| R41 (v1.4) | 1단계 0 · 줄에 최대 1개 · 줄 비율 2단계 69/396 · 3단계 134/429 ≈ keystoneChance · 같은 줄 높이 다른 돌 금 피해 = max(keystoneDmg, ceil(maxHp × keystoneRatio)) (껍질 무시) · 다른 줄 · 거인 없음 · 연쇄 | 통과 |
| R42 | 트리거(돌 하트 · 거인 닿음 · 처치) step 끝에 충격파 한 번 · cause 맞음 · 끝난 step 없음 · 뒤 위험 띠 돌 0 · 띠 안 돌 ≥ shockPush 위로(정확히 153, 막혀 덜 내려왔던 돌 68) · 처치 충격파는 levelup 전 같은 step · shockPush ≥ dangerZone (봇: brick 45 · bossKill 22) | 통과 |
| R42 ④ | 쏘지 않는 판 seed 1 · 2 · 3 · 7: 하트 5개 = 서로 다른 5 step (그중 4~5 step 은 돌 둘 이상 닿음) | 통과 |
| R42 (b) | seed 6 거인 닿음 step 에 충격파 · 뒤 위험 띠 0 · bossCrashes +1 | 통과 |
| R43 | 매 step dangerCount = 위험 띠 일반 돌 수 · 문턱을 아래→위로 넘을 때만 dangerWarn{count} (봇 94번 · 쏘지 않는 판) | 통과 |
| R44 | 성질마다 판에 traitNew 한 번(6성질 × 11판) · id 돌 성질 맞음 · 보이는데 알림 없음 0 · seenTraits 같음 · 1단계 껍질 · 황금은 tutorialTime 뒤 | 통과 |
| R38 (v1.4) | bossCrashes(새 거인마다 0) · overTrait = x 가장 작은 닿은 돌 · overDuringBoss · overHint = 기획서 9줄 표(`helpers.HINT_TABLE`) 17가지 · hint.js · game.js 둘 다 · 끝난 판(bottom · brickBoss · bossTwice) | 통과 |
| T-12 crush | 깔린 돌은 kill 사건 · 점수 · 경험치 · 하트 없음 (205번) | 통과 |
| R28 · R29 · R30 · R31 | best · overLock · 새 판 초기화 · 시작 탭 · 일시정지 (코어 · 브라우저) | 통과 |
| R32 · R33 · R34 | 화면으로 봄 — 마당 안 글자 0, 돌 숫자 맨 위, 성질 모양(심지 빛줄 포함) · 얼음 · 불 표시가 몸통색을 안 덮음 | 통과 |
| 코어 약속 | 같은 seed = 같은 판 · state() 칸(overCause · v1.4 overTrait · overDuringBoss · bossCrashes · dangerCount · seenTraits) · 카드 `type`(T-26 ③ 대로) | 통과 |
| 게임 규칙 | 테스트 고리 · 가로 넘침 없음 · 콘솔 에러 0 · 없는 파일 요청 0 | 통과 |

봇 11판 요약(invariants): 이긴 판 5 (seed 1 · 2 · 4 · 13 · 31, 34,388~64,869), 진 판 6 (모두 3단계 'brick'). 봇 판에서 거인이 닿은 적은 없음 — R24 닿음은 scenarios 로 본다.

## 브라우저 (폰 · PC)
- `node tools/smoke.mjs 2026-12-08-ricochet-siege` — 폰 ✓ · PC ✓
- `node tools/play.mjs … --seconds 60 --view phone` — title → levelup → play, 점수 0 → 838 (5초마다 오름: 34 · 50 · 64 · 110 · 220 · 340 · 451 · 535 · 637 · 764 · 838), Lv 6, 에러 0, 멈춤 없음.
- `node tools/play.mjs … --seconds 60 --view pc` — title → play → levelup, 점수 0 → 590, Lv 5, 레벨업 3번(20 · 35 · 45초), 에러 0, 멈춤 없음(50 → 55초 점수 그대로는 구슬 비행 중).
- 본 스크린샷
  - 새 돌 알림(phone 03-15s · `qa/…/v14-phone-traitNew.png`): "껍질돌 — 구슬 피해가 줄어든다 · 불 · 번개는 그대로" 한 줄 + 그 돌에 고리 · 꺾쇠. 잘림 없음.
  - **알림이 걷힐 때(`v14-phone-traitNew-2300.png` · play phone 06-30s)**: 단계 "1/3" · 막대 밑에 흐린 알림 글이 겹침 → **BUG T-35**. PC(`v14-pc-traitNew-2300.png`)도 알림 왼쪽에 "1/3" 이 비침.
  - 위험 띠 경고(`v14-phone-dangerWarn.png`): 띠 붉은 맥박 + 왼쪽 경계선 배지 "5", 돌 숫자 · 투석대 안 가림.
  - 충격파(`v14-phone-shock.png` · pc): 하트 5 → 4, 띠 돌이 위로 밀림, dangerCount 0.
  - 끝(`v14-phone-over-brick.png` · pc): "이끼돌이 성벽을 넘었다" + 힌트 "아래쪽 돌을 먼저"(1단계 · plain → bottom, 표대로). 겹침 · 잘림 없음.
  - 1단계 30초(phone 06-30s · pc 06-30s): 아래 절반은 이번에도 비는 편 — R37-b 기준(48.4%)은 맞음. 플레이테스터 T-34 가 따로 다룬다.
  - 레벨업(pc 09-45s): 카드 3장 · 글 잘림 없음.
- 기록: shots14 실행 중 `Failed to load resource 404` 3건 — 로컬 서버 `/favicon.ico`(v2 와 같음, 셈 밖). browser.test '없는 파일 요청 0' 통과.

## 남은 문제
- **T-35 BUG** → developer: 새 돌 알림이 걷힐 때 단계 표시 · 막대와 글이 겹침(폰 뚜렷, PC 약함).
- T-27 · T-28 · T-31 done 확인(그대로 done). T-33 done.
- 기록만: 봇 11판 중 10판 승리(이번 data.js) — 난이도는 밸런스 T-30 · 플레이테스터 T-34 소관.
- **T-40 done (QA):** seed 33 t=307.48 재현 — 무쇠(4 = 5−1) knockback 6 으로 껍질돌 2278 이 먼저 올라가고 위 미끄럼돌 2353 이 R12 대로 함께 −5.86. T-39 rejected 맞음. R40 '밀기 없음' 에 "아래 맞닿은 돌이 같은 step 무쇠 · 운석 직접 맞음으로 올라간 거리까지만" 예외 추가(서릿기둥만 맞으면 여전히 0). tests 95/95.
