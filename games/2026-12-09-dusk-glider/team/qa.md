# QA v1 — 해넘이 모래별 (2026-12-09)

기대값은 design.md v1 의 R1~R15 · '규칙 코어 약속' · '화면' 과 data.js 에서만 만들었다. 코어(`src/core/game.js`)는 불러 돌리기만 했다. seed 는 모두 고정이다.

실행: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` → **53개 중 53개 통과** (코어 51 · 브라우저 2, 약 25초)

| 규칙 | 테스트 (파일) | 결과 |
|---|---|---|
| R1 | 공중 중력 누름 gravity×heavyMul / 뗌 gravity (physics) | 통과 |
| R2 | 지면 속력 변화 = −g·sinθ·dt, 누름/뗌 비 = heavyMul (내리막 · 오르막) (physics) | 통과 |
| R2 | 오르막에서 minSpeed 아래로 안 감 · 5 seed × 90초 무작위 입력에서 속력 ≤ maxSpeed, 지면 속력 ≥ 최소 (physics) | 통과 |
| R2 | 내리막에서 누르면 더 빨라짐 (physics) | 통과 |
| R3 | 계속 누르면 한 번도 안 뜸(5 seed × 60초) · 40 m/s 로 마루를 넘을 때 떼면 takeoff, 누르면 안 뜸 · 뜬 뒤 liftEps 이상 벌어짐 (physics) | 통과 |
| R4 | 공중 vx 초당 airDrag 감소 · 누르면 더 빨리 떨어짐 (physics) | 통과 |
| R5 | 완벽(Δ≤perfectAngle): +perfectBoost · +perfectScore · streak+1 (landing) | 통과 |
| R5 | 보통: 경사 방향 성분만 · streak 0 / 쿵: ×thudMul · streak 0 · 안 죽음 · minSpeed 지킴 (landing) | 통과 |
| R5 | minAirTime 미만 착지는 사건 없음 · streak 유지 / 경계 이상이면 판정 / 0~80도 훑기에서 판정이 각에 단조 · angleDiff 가 사건에 실림 (landing) | 통과 |
| R6 | streak=feverStreak 에서 feverStart · fever=feverTime / 못 닿으면 안 켜짐 / 피버 중 완벽이면 다시 참 + 점수 ×feverMul / 쿵이면 feverEnd / 보통은 안 끔 / 시간 끝 feverEnd 1번 / feverMinSpeed / 거리 점수 ×feverMul (landing) | 통과 |
| R7 | 유예 뒤 매 스텝 해 −dt (보너스 스텝 제외) · 해 0 에 alive=false · gameOver 1번 · 죽은 뒤 step 은 [] · duskWarn 1번, 처음 내려갈 때 (world) | 통과 |
| R8 | 구간 1~8 zoneClear{zone,bonus} · 해 +timeBonus(상한) · 점수 +zoneScore · zone+1 / 상한 90 / 돌탑 x = 길이 누적 / loopFrom 루프 · ×loopTimeMul^k (zoneInfo 1~20) (world) | 통과 |
| R9 | 구간 kind 순서 · 같은 seed 같은 지형, 다른 seed 다른 지형 · ripple 높이 ≤ 2·amp·ampJitter · longslope/cliff 가 ripple 보다 큼 · ripple 골 수 ≈ length/wave (world) | 통과 |
| R10 | 구간 1~8 별가루 수 = zones[i].dust · 높이 ≈ dustHeight · 반지름 안에서 줍기(+dustScore · +dustTime · dust 사건) · 한 번만 · 반지름 밖은 안 주움 · 해 상한 (world) | 통과 |
| R11 | 수렁 수 = zones[i].mires · 길이 mireLength · 지면 통과 감속 (1−mireDrag·dt) · mireEnter 1번 · minSpeed 지킴 · 공중은 영향 없음 (world) | 통과 |
| R12 | 기류 수 = zones[i].updrafts · 폭 updraftWidth · 공중+뗌 vy += updraftAccel·dt · 누름이면 없음 · updraft 사건 1번 · 지면이면 없음 (world) | 통과 |
| R13 | 3 seed 실제 판 매 스텝: Δ점수 = Δx·distScore·배율 + 완벽 + 돌탑 + 별가루 · distance = 간 x 거리 (world) | 통과 |
| R14 | graceTime 동안 해 그대로, 뒤로 줄어듦 · ripple 에 수렁/기류 없음(10 seed) · 시작이 내리막이고 누르면 곧 가속(10 seed) · 새 판 처음 값 (world) | 통과 |
| 약속 | 같은 seed + 같은 입력열 = 같은 상태 · 사건열 (3 seed × 120초) · dt 1/30 = 1/60×2 = fixedDt×n · Math.random 0회 (world) | 통과 |
| R15 · 화면 | 폰: 고리 모양 · 탭 시작 · seed(n) · 누름/뗌 → pressing · 음소거 버튼 · 일시정지 버튼(시간 멈춤) · 계속 · 처음부터 · 탭 숨김 멈춤(돌아와도 저절로 안 흐름) · 끝 → localStorage `2026-12-09-dusk-glider:best` = 점수 · '한 번 더' 는 끝 직후엔 안 먹고 지연 뒤 먹음 · 더 낮은 점수로 최고 안 덮임 · 콘솔 에러/외부 요청 0 · touch-action none · 가로 넘침 없음 (browser) | 통과 |
| R1 · R15 · 화면 | PC: 스페이스 시작 · 스페이스/마우스 누름 · P · Esc 일시정지(시간 멈춤)와 다시 · M 음소거 · 끝 직후 스페이스 무시, 지연 뒤 스페이스로 한 번 더 · 에러 0 (browser) | 통과 |

못 잰 것: R3 의 liftEps 경계 값 자체(궤적 미리보기 방식이라 바깥에서 정확한 문턱을 만들기 어렵다 — 뜬 뒤 벌어짐만 봤다). R9 의 longslope · cliff 의 세부 모양(내리막 몫 · 절벽 혹)은 높이 폭 비교로만 봤다.
해석 메모: 피버를 켜는 그 완벽 착지는 ×1 로 점수가 들어간다(R13 테스트는 배율이 바뀌는 스텝을 빼고 본다). 기획서가 정하지 않은 부분이라 결함으로 보지 않았다.

## 브라우저 (폰 · PC)
- `node tools/smoke.mjs 2026-12-09-dusk-glider` — 폰 · PC 통과 (에러 0 · 빈 화면 없음 · 가로 넘침 없음 · 외부 요청 없음 · 고리 있음).
- `node tools/play.mjs ... --seconds 60 --view phone` / `--view pc` — 둘 다 에러 0, problems []. 점수가 꾸준히 오름(폰 15 → 694 → 구간 2 에서 1285, PC 14 → 714). 멈춤 없음. (폰 폴더는 같은 시간에 플레이테스터가 90초로 다시 찍은 것도 섞여 있다.)
- 본 스크린샷:
  - artifacts/play/2026-12-09-dusk-glider/phone/00-0s.png — 시작: 제목 · 한 줄 설명 · 맥박 원 · 최고 0 · 음소거. 잘림 없음.
  - phone/01-5s.png — 첫 언덕 ↑ 힌트 셰브론, HUD(해 막대 · 남은 초 · 구간 이름 · 점수 · 거리 · 불씨 3칸 · 일시정지 · 음소거) 안 겹침.
  - phone/09-45s.png · 12-60s.png — 돌탑 · 깃발, 해 막대 경고 빨강(2초). 겹침 없음.
  - pc/00-0s.png — 시작에 '스페이스 · 클릭을 누르고 있기' 안내. pc/10-50s.png — 플레이 HUD 정상.
  - artifacts/qa-2026-12-09-dusk-glider-phone-over.png — 끝 패널 · '새 기록' · 거리 · 도달 구간 · 최고 연속 완벽 · 최고 점수 · 다음 목표 · '한 번 더' 버튼(390×844 안에 다 들어옴). **패널 뒤 지형 선 · 식은 별이 글자 위로 비침 → T-07.**
  - artifacts/qa-2026-12-09-dusk-glider-pc-over.png — PC 끝 화면 정상.
- 확인한 done 티켓: T-02(data.js `terrain` 들어감 — 테스트가 DATA.terrain 을 씀) · T-05(smoke · play 에러 0) 확인.

## 남은 문제
- T-07 · BUG · qa → developer · open — 폰 끝 화면 패널 뒤로 지형 선 · 별이 글자에 비침 (가벼움, 읽기는 됨).
- 열린 기획 질문(T-01 · T-04 · T-06)은 QA 몫이 아니다. T-06 2번(대부분 판이 구간 5 에서 끝남)은 플레이테스트로 봐야 한다.

---

# QA v1.1 — 바뀐 규칙 (고치기 루프 1, T-14)

기대값은 design.md **v1.1**(경사 종류 정의 · R4 · R5 · R5-예고 · R10 ~ R12)과 data.js 에서만 만들었다. 새 DATA 이름(flatSlope · okMul · thudFloor · previewMax · dustArcSpeed · dustPerArc · dustGap · zones[i].dustArcs)은 helpers.mjs `V(key)` = `DATA[key] ?? src/core/pending.js 값` 으로 코어와 같은 출처에서 읽는다(지금은 밸런스팀이 data.js 에 다 넣어 data.js 값). 경사 종류는 기획서 정의대로 `atan(groundSlope)` 로 따로 계산해 코어 `slopeKind` 와 대조했다.

실행: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` → **75개 중 73 통과 · 2 실패** (코어 73 · 브라우저 2, 약 18초). 실패 2개는 모두 R10 줄 배치 → T-19 · T-20.

| 규칙 | 테스트 (파일) | 결과 |
|---|---|---|
| 경사 종류 | slopeKind = 기획 정의 (3 seed × 600 m 훑기, 세 종류 다 나옴) · ±flatSlope 문턱을 이분 탐색해 양쪽 (landing) | 통과 |
| R5 완벽 | 내리막 + 누름 → perfect · 속력 sp + perfectBoost · 경사 방향 · +perfectScore · streak+1 · 사건 slopeKind 'down' · pressed true / Δ 2 · 30 · 60° 모두 완벽(각과 무관) / maxSpeed 상한 (landing) | 통과 |
| R5 보통 | 내리막 + 뗌 → ok · sp × okMul · 경사 방향 · streak 0 / 평지 누름 · 뗌 Δ 5 · 50° → ok / 오르막 Δ ≤ okAngle(누름도) → ok (landing) | 통과 |
| R5 쿵 | 오르막 Δ > okAngle → thud · max(sp × thudMul, thudFloor) · 안 죽음 / 바닥: sp × thudMul < thudFloor < sp 면 thudFloor · sp < thudFloor 면 sp 그대로(안 올림) · sp < minSpeed 면 minSpeed (landing) | 통과 |
| R5 경계 · 표 | okAngle −3° … +3° 를 0.25° 씩: 보통 → 쿵 딱 한 번 / 세 경사 × 누름 · 뗌 × Δ 1~80° 156판: 판정 = design 표, 사건 slopeKind = 닿은 x 의 경사 종류, angleDiff = 들어간 각 − 닿은 x 경사각(±1°) / minAirTime 미만은 세 경사 모두 사건 없음 · streak 유지 (landing) | 통과 |
| R6 | 완벽(내리막 + 누름)으로 feverStart · 다시 참 · ×feverMul / 쿵으로 feverEnd / 피버 중 보통(세 갈래)은 안 끔 + 최소 속력 feverMinSpeed / 시간 끝 · 지면 최소 · 거리 배율 (landing) | 통과 |
| R5-예고 일치 | seed 1~12 × 220초(구간 4 기류 포함): 공중에서 press 를 정한 순간의 예고와, press 를 안 바꾼 실제 착지 비교 — **706번 중 706번** quality · x(fixedDt × 속력 안) · 걸린 시간(±fixedDt) 일치. 완벽 120 · 보통 154 · 쿵 344 · none 88, 기류 지난 비행 6, 못 닿음 null 30(비교 제외) (preview) | 통과 |
| R5-예고 state | 공중 장면 40개: 호출 전후 `structuredClone` 깊은 비교 같음 · 같은 질문 같은 답 / seed 3 × 150초 매 스텝 두 번씩 불러도 위치 · 점수 · 사건열 · dust · mires 같음 (preview) | 통과 |
| R5-예고 모양 | 지면 null · {x,y,slopeKind,quality,t} · y = groundY(x) · slopeKind = 닿은 x 종류 · 0 < t ≤ previewMax / 누르면 더 빨리 · 가까이 / previewMax 안에 못 닿으면 null / minAirTime 전이면 'none' 이고 실제도 land 없음 / 기류 기둥 위 뗌 예고 = 실제 (preview) | 통과 |
| R10 줄 수 | 구간 1~8 줄 수 = dustArcs (seed 101) (world) | **실패** — 구간 2 줄 0개 (T-19) |
| R10 줄당 개수 | 줄마다 dustPerArc 개 (world) | **실패** — 18줄 중 4줄이 4~5개 (T-20 1번 답 대기) |
| R10 포물선 | 각 별가루가 '첫 별가루 앞 마루(직접 찾은 극대)에서 수평 dustArcSpeed · gravity · R4 airDrag · 기둥 안 R12 · maxSpeed' 로 따로 적분한 (i+1)·dustGap 초 자리에서 dustRadius 안 — 102개 최대 어긋남 0.058 m, 모두 땅 위 (world) | 통과 |
| R10 펼침 · 기류 | 줄은 서로 다른 마루에, 구간 2 · 3 의 마루 사이에 고르게 / updraft 구간은 줄 절반이 기둥 마루 (world) | 통과 |
| R10 dustLine | 줄 하나를 차례로 다 주우면 마지막에만 dustLine 한 번, 점수 · 해는 별가루 몫만(보너스 없음) · 다시 지나가도 없음 · 하나 빼고 주우면 없음 (world) | 통과 |
| R10 줍기 | 반지름 안 · 밖 · 한 번만 · 해 상한 (v1 테스트 그대로) (world) | 통과 |
| R11 | 수렁 가운데 = 골 바닥 · 가운데 경사 종류 평지 · 구간 3 에서 구간 첫 골부터 고르게 · 겹침 없음 (+ v1 개수 · 감속 · 공중 무시) (world) | 통과 |
| R12 | 기둥 가운데 = 마루 · 구간 4 에서 고르게 · 겹침 없음 (+ v1 개수 · 가속 · 누름/지면 무시) (world) | 통과 |
| R1 ~ R4 · R7 ~ R9 · R13 · R14 · 결정성 | v1 테스트 그대로 (physics · world) | 통과 |
| R15 · 화면 | 브라우저 테스트 v1 그대로 — 화면 작업(T-12 화면 몫) 뒤 다시 본다 (browser) | 통과 |

고친 테스트: v1 의 landing #1 · #3 · #7 · #8 · #10 · #11(각도 완벽 · ×thudMul · 각도 단조 · 피버 3개)와 #2(보통 = 경사 성분 — 우연히 통과하던 것), world 'R10 dust 개 · dustHeight' 를 v1.1 규칙으로 다시 썼다. `perfectAngle` · `dustHeight` · `zones[i].dust` 는 더 쓰지 않는다.

'고르게' 판정: 고른 자리(구간 안 마루/골 순번)들 사이 간격(끝 → 처음 도는 간격 포함)의 최대 − 최소 ≤ 2. 구간 경계 바로 옆 마루를 후보로 치느냐에 따라 한 칸 흔들릴 수 있어 1 이 아니라 2 로 뒀다(구간 3 줄: 마루 38개 중 1 · 19번, 간격 18 · 20). 한 곳 몰림은 이보다 훨씬 크게 나온다.

## 브라우저 (v1.1)
- 이번에는 돌리지 않았다(제작팀 지시 — 화면 작업 뒤 다시 부른다). 확인할 것: 공중 예고 두 점(속 찬 / 빈 고리, 금 · 흰 · 빨강), 내리막 금빛 띠, '오르막!' · '눌러!' 글자, 해 숫자 '초', 안내문, 별가루 줄 · dustLine 빛 고리.

## 남은 문제 (v1.1)
- **T-19 · BUG · qa → developer · open** — R10 줄 수가 dustArcs 보다 적음. 구간 2 는 seed 20개 중 2판이 0줄 · 9판이 1줄.
- **T-20 · ASK · qa → game-designer · open** — (1) 줄이 땅에 닿아 끊기는 것을 R10 이 허용하나(지금 약 35% 줄이 짧음) (2) R11 '수렁은 평지라 보통' 문장 vs 수렁 폭의 14% 만 평지.
- T-07 (끝 화면 비침)은 화면 작업 뒤 다시 확인한다.
- 참고(결함 아님): 예고 일치 테스트의 무작위 봇은 쿵이 많다(344/706) — 판정 일치만 보는 봇이라 밸런스 수치로 쓰면 안 된다.

---

# QA v1.2 (라운드 2) — 고치기 루프 1 뒤

기대값은 design.md **v1.2** R10 · R11 과 data.js 에서만 만들었다(별가루 포물선은 테스트가 기획서 문장대로 따로 적분). `src/core/pending.js` 가 지워졌으므로 helpers.mjs 의 pending 읽기를 지웠다 — `V(key)` · `dustArcsOf` 는 data.js 만 읽고, 없으면 바로 실패한다.

실행: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` → **84개 중 84 통과** (코어 82 · 브라우저 2, 약 26초)

| 규칙 | 테스트 (파일) | 결과 |
|---|---|---|
| R10 줄 수 | 구간 1~8 줄 수 = dustArcs — **seed 1~20** 모두 (580줄, 줄 구간 = peakX 구간) + seed 101 (r10r11-v12 · world) | 통과 |
| R10 마루 | peakX 가 지형 극대 · 한 마루 한 줄 · 구간 경계 아님 / 구간 2 · 3 에서 고르게(간격 차 ≤ 2) (r10r11-v12 · world) | 통과 |
| R10 줄 길이 | dustMinPerLine ≤ lineSize ≤ dustPerArc · 별가루 수 = lineSize · index 0..n−1 · x 가 index 순 (r10r11-v12) | 통과 |
| R10 dustClear | 모든 별가루 y − groundY(x) ≥ dustClear (최저 2.066 m / 2) (r10r11-v12) | 통과 |
| R10 새 포물선 | (peakX, groundY + dustLaunchLift) 에서 atan(마루 경사) + dustLaunchTilt · dustArcSpeed, 뗀 공중 물리(R1 · R4 · 기둥 안 R12 · maxSpeed) — i 번째 = (i+1)·dustGap 초 자리, dustRadius 안 (최대 0.27 m, 2900개) (r10r11-v12) | 통과 |
| R10 끊긴 자리 | 짧은 줄은 lineSize+1 번째 점이 dustClear 미만이거나 만든 지형 너머 · 놓인 점은 모두 dustClear 위 (r10r11-v12) | 통과 |
| R10 마루 바꾸기 | dustPerArc 12 판(seed 1~6): 174줄 중 59줄이 6~11개로 끊기는데도 줄 수 = dustArcs, dustMinPerLine 미만 0 (r10r11-v12) | 통과 |
| R10 짧은 줄 dustLine | 6 · 7 · 8 · 9 · 10 · 11개짜리 짧은 줄을 다 주우면 마지막에만 dustLine · 점수/해는 별가루 몫만 · 하나 빼면 없음 (r10r11-v12) + 다 찬 줄 (world) | 통과 |
| R10 기류 | updraft 구간 기둥 마루 줄 = 줄 수의 절반(내림) 정확히 — 두 판 모두 (r10r11-v12) | 통과 |
| R11 칸 안 판정 | 수렁 칸 안 착지 6경우: 내리막 누름 → perfect · 내리막 뗌 → ok · 오르막 Δ okAngle+15 (누름/뗌) → thud · 오르막 Δ okAngle−15 → ok · 평지 → ok = R5 표, 사건 slopeKind = 닿은 x 종류, 같은 자리 수렁 없앤 판과 판정 · angleDiff 같음 (r10r11-v12) | 통과 |
| R11 mireEnter · 감속 | 칸 안 착지에 mireEnter 한 번(착지 스텝 또는 바로 다음 지면 스텝) · 착지 스텝 속력 비 ∈ [1−mireDrag·dt, 1] · 그 뒤 (sp − g·sinθ·dt)(1−mireDrag·dt) — 완벽 가속 뒤에도 · 다시 안 남 (r10r11-v12) | 통과 |
| R11 자리 | 골 바닥 가운데 · 구간 첫 골부터 고르게 · 겹침 없음 ('가운데는 평지' 줄은 v1.2 에서 뺌) (world) | 통과 |
| 그 밖 | 경사 종류 · R1~R9 · R5-예고(691번 일치) · R12~R14 · 결정성 · 브라우저 폰/PC — 라운드 1 그대로 | 통과 |

바꾼 테스트: world `R10: 줄마다 dustPerArc 개` · `R10: … 포물선 위`(v1.1 수평 던지기) 를 지우고 r10r11-v12 로 옮겼다. world `R11 … 가운데는 평지` 에서 평지 검사를 뺐다.

해석 메모:
- **지금 data.js(dustPerArc 5 · dustArcSpeed 40 · lift 1.5 · tilt 6)로는 seed 1~20 의 580줄이 모두 다 찬 5개** 다. 짧은 줄 · 끊김 · 마루 바꾸기가 지금 값에선 실제로 안 일어나서, 그 규칙은 `{...DATA, dustPerArc: 12}` 판으로 확인했다(규칙 문장은 같고 상한만 다름). 결함 아님 — 밸런스 T-21 의 '다 찬 비율 83%'(모형)와 실제 코어(100%)가 다르다는 참고.
- 칸 안 착지의 mireEnter 는 착지 스텝이 아니라 그다음 지면 스텝(1/120초 뒤)에 난다. R11 '지면으로 처음 칸 안에 있게 될 때' 로 보고 통과로 쳤다.
- 테스트의 별가루 포물선(잘게 적분)과 코어(fixedDt) 차는 최대 0.27 m (dustPerArc 12 판 0.31 m). 끊김 판정은 ±0.3 m 여유, 경계에 걸린 줄 5/59.

## 브라우저 v1.2 (폰 390×844 · PC 1280×800)
- `node tools/smoke.mjs 2026-12-09-dusk-glider` — 폰 · PC 통과.
- `node tools/play.mjs … --seconds 60 --view phone` — 에러 0 · problems []. 점수 22 → 1097, 50초에 구간 2(해 +22초). 멈춤 없음.
- `--view pc` — 에러 0 · problems []. 점수 13 → 644, 60초 안에 구간 1 끝(자동 조종이 느림 — 사람 판은 플레이테스터 몫). 점수 꾸준히 오름.
- 직접 장면: `node games/2026-12-09-dusk-glider/team/tests/qa-shots.mjs phone|pc` → artifacts/qa/<view>/ (콘솔 에러 0)
  - 00-title — 안내 알약 "누르면 무겁게 · 내리막에 눌러 앉기", 최고 0, 음소거. 잘림 없음.
  - 02-air-gold — 공중: '누르면' 금 ▼ 속 찬 점 + '떼면' 흰 ─ 빈 고리(화면 밖이라 오른쪽 가장자리 + → 꺾쇠), 궤적 점선, 내리막만 금 두 줄 띠. 해 "40 초".
  - 03-thud · 03b-thud-later — 빨간 오르막 번쩍 + "↗ 오르막!". **폰은 글자가 별을 덮는다 → T-26.** PC(pc/03b) 는 비켜 있음.
  - 04-mire(폰) · pc/05-mire-air — 수렁 칸 안에서도 내리막 금 두 줄 · 오르막 한 줄 띠가 이어지고, 아래 보라 웅덩이 · 위 톱니 · 갈대. PC 는 수렁 안 오르막에 빨강 X 예고 점, '줄 완성' 글자 · 고리.
  - 06-paused — "쉬는 중" · 계속 · 처음부터 · 음소거, 시간 멈춤(0.6초 동안 elapsed +0.03 = 누르기 전 프레임). 계속 → play.
  - 07-muted — 음소거 아이콘 X 로 바뀜, state().muted = true.
  - 09-over — 끝 패널 불투명(#1d1030) + 테두리 + 어둠 막. 패널 안 글자 뒤로 지형 선 · 별 안 비침. '한 번 더' 전체 보임. 10-again — 탭(PC 스페이스) → 새 판(t 0.5).
  - 참고(결함 아님): 04 · 06 등 몇 장에 '완벽 x4' 같은 글자가 기둥처럼 쌓여 보이는 것은 `fastForward` 가 몇 초 분량 사건을 한 프레임에 쏟아서 생긴 것. 실시간 play 스크린샷에는 없다.

## done 티켓 다시 확인 (라운드 2)
| 티켓 | 확인 | 결과 |
|---|---|---|
| T-07 끝 화면 비침 | qa/phone/09-over · pc/09-over: 불투명 패널 + 어둠 막, 글자 뒤 지형 선 · 별 없음 | 확인 — done 유지 |
| T-10 손맛 | ① 쿵 원인(빨간 오르막 + '오르막!') 보임(qa/phone/03) ③ 폰 구간 1 골~마루 약 26%(play/phone/03-16s). ② 느린 구간 연출 · '배울 수 있음' 은 플레이테스터가 본다 | 화면 몫 확인 — done 유지 (오르막! 겹침은 T-26 따로) |
| T-12 v1.1 화면 · 코어 | slopeKind · predictLanding export 테스트 통과, 두 점 · 금 띠 · 안내문 · "N 초" 보임 | 확인 |
| T-17 구도 · 구간 모양 | 구간 1(물결 무늬 · 갈색) · 2(사선 지층 · 자주) · 3(기포 · 마른 나무) 땅이 갈림, 수렁 또렷, 해가 폰 23% 아래 | 확인 |
| T-18 새 그림 | 두 점 모양(속 찬/빈) · 색 · 안 무늬 ▼ ─ X, 화면 밖 꺾쇠, 금 두 줄 띠, '오르막!', '줄 완성' 보임. 첫 세 공중 ↓ 는 이번 장면에 안 잡힘(라운드 1 개발 스크린샷 dev/phone/01 에 있음) | 확인 |
| T-19 R10 줄 수 | seed 1~20 · 구간 1~8 줄 수 = dustArcs, 짧은 줄 없음 — 테스트 통과 | 확인 |
| T-24 수렁 위 띠 | qa/phone/04-mire · pc/05-mire-air: 수렁 안 내리막 금 두 줄 · 오르막 한 줄 + 웅덩이 · 톱니 · 갈대 | 확인 |

## 남은 문제 (v1.2)
- **T-26 · BUG · qa → developer · open** — 폰에서 쿵 뒤 '오르막!' 글자가 별을 덮는다(가벼움, 0.95초).
- T-21(밸런스, 열림)은 QA 몫 아님. 참고: 지금 값으론 줄이 늘 다 차서(100%) 짧은 줄이 안 나온다.
- `node tools/check.mjs` 는 NOTES.md 가 없어서만 실패(제작팀이 마무리에 쓴다).

---

# QA v1.3 — 고치기 루프 2 (T-33)

기대값은 design.md **v1.3**(R1 diveMul · R3 막힌 이륙 · R5-예고 · R6 불씨 완벽 해 · R10 줄 완성 보너스 · R13)과 data.js 에서만 만들었다. 새 값은 helpers `V()` 로 data.js 에서 읽고(없으면 실패), 값이 0 일 때와 아닐 때는 `{...DATA, key: 값}` 판을 같이 돌렸다. 판정 · 속력 기대값은 design 식(R1 · R4 · R5)으로 테스트 안에서 따로 계산했다. 코어는 불러 돌리기만 했다. seed 고정.

실행: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` → **94개 중 94 통과** (코어 92 · 브라우저 2, 약 19초). data.js v1.3: diveMul 10 · feverPerfectTime 0.5 · dustLineTime 5 · dustLineScore 150 · 구간 5 cliff 를 둘로(zones 7개, loopFrom 6).
약하게 하지 않았는지: 코어를 일부러 틀리게 바꾼 복사본 5개(불씨를 켜는 완벽에도 해 · 줄 점수 배율 빠짐 · 짧은 착지에 막힘 표시 안 지움 · 지면 누름에도 diveMul · pressQuality 를 뗌 예고로)가 모두 1개 이상 실패로 걸렸다.

| 규칙 | 테스트 (파일) | 결과 |
|---|---|---|
| v1.3 DATA | diveMul · feverPerfectTime · dustLineTime · dustLineScore 가 data.js 에 있고 숫자 ≥ 0, diveMul ≥ heavyMul (v13) | 통과 |
| R1 | 공중 한 스텝 vy 변화: 누름 −g·diveMul·dt · 뗌 −g·dt — data.js · diveMul=heavyMul · ×2 · ×3 판 × vy0 3가지 (v13) / 공중 누름 = gravity×diveMul (physics) | 통과 |
| R1 · R2 | 지면 누름 경사 가속은 heavyMul 그대로 — diveMul ×3 판에서도 Δ속력 = −g·heavyMul·sinθ·dt (v13) | 통과 |
| R4 | 공중 vx 초당 airDrag · 누름 낙하 > 뗌 × (diveMul − 0.1), maxSpeed 아래 0.25초 장면 (physics) | 통과 |
| R12 | 기둥 안 누름 vy = −g·diveMul·dt (기류 안 받음) (world) | 통과 |
| R3 | takeoff.pressQuality = 그 스텝 뒤 predictLanding(s,true).quality(못 닿으면 null) · land.blocked = (그 공중의 pressQuality === 'thud') · blockedTakeoffs = thud 이륙 수 · 모든 착지의 판정 · 닿은 x · 결과 속력 = design 식(blocked 와 무관) — data.js · diveMul=heavyMul · ×2 판 × seed 6 × 120초, 이륙 205~284 · 막힌 착지 1 · 7 · 2 (v13) | 통과 |
| R3 | 막힌 이륙 → minAirTime 미만 착지(사건 없음) → 다음 공중의 blocked 는 제 이륙으로만 (v13) | 통과 |
| R5-예고 | 입력을 안 바꾸면 판정 · x · 시간 = 예고: data.js(diveMul 10) seed 12 × 220초 773 착지 (preview) + data.js · diveMul=heavyMul · ×2 판 각 seed 6 × 150초 (preview) | 통과 |
| R5 | 평지 보통 속력 = 닿기 직전 속력 × okMul · 훑기 angleDiff = 닿기 직전 속도 방향 − 닿은 x 경사 (v1.3 누름 한 걸음을 design 식으로 계산, 허용 오차 1e-6 으로 좁힘) (landing) | 통과 |
| R6 | 불씨 중 완벽: 해 + feverPerfectTime, 상한 daylightMax, land.time = 실제 더한 값 — data.js · 0 · 1.5 판, 해 30 · 상한 근처 (v13) | 통과 |
| R6 | 불씨를 켜는 완벽(feverStart) · 피버 밖 완벽 · 불씨 중 보통(내리막 뗌 · 스친 오르막) · 불씨 중 쿵(feverEnd) = land.time 0 · 해 그대로 (v13) | 통과 |
| R7 | 유예 뒤 매 스텝 해 −dt (돌탑 · 별가루 · 불씨 중 완벽 스텝 제외) (world) | 통과 |
| R10 | 줄 완성: 해 + dustLineTime(상한) · 점수 + dustLineScore × 배율 · dustLine.time — data.js · 0/0 · 4/100 판 × 피버 밖 · 피버 중(×feverMul) · 상한; 하나 덜 주우면 dustLine · 보너스 없음 (v13 · world) / dustPerArc 12 판 짧은 줄 6길이도 같음 (r10r11) | 통과 |
| R13 | 점수 = 거리 + 완벽 + 돌탑 + 별가루 + 줄 완성 × 배율 (world 3 seed × 400초) / 보너스 판에서 매 스텝 점수 · 해 = design 합, 불씨 중 완벽 569 · 줄 완성 3 (v13) | 통과 |
| R9 | 구간 kind 순서 — 이어진 같은 kind 는 하나로 보고 ripple → longslope → mire → updraft → cliff → mix, cliff 만 둘까지, loopFrom = mix (world) | 통과 |
| 그 밖 | v1.2 이전 테스트 (R2 · R5 표 · R8 · R10 줄 배치 · R11 · R14 · 결정성 · 브라우저) | 통과 |

해석 메모: design 'DATA 이름' 의 "구간 5 를 둘로 나눠도 된다 — kind 순서는 R9 그대로" 를 '이어진 cliff 둘' 로 읽었다. R9 "이후는 mix" 라서 loopFrom 이 mix 를 가리키는지도 봤다.

## 브라우저 v1.3 (폰 390×844 · PC 1280×800)
- `node tools/smoke.mjs 2026-12-09-dusk-glider` — 폰 · PC 통과.
- `node tools/play.mjs … --seconds 60 --view phone` — 에러 0 · problems []. 점수 13 → 998, 55초에 구간 2. `--view pc` — 에러 0 · problems [], 점수 14 → 721(구간 1, 자동 조종이 느림). 점수 꾸준히 오름, 멈춤 없음. 본 것: play/phone/06-31s(HUD · 금 띠, 겹침 없음).
- 직접 장면 `node games/2026-12-09-dusk-glider/team/tests/qa-shots.mjs phone|pc` (seed 21, 콘솔 에러 0) — 새 장면을 더했다. 보너스 값은 data.js 값 그대로(log.bonusData.fromData 3개). 막힌 이륙만 data.js diveMul 10 으로는 240초 안에 안 나와서 그 장면만 diveMul = heavyMul 로 찾고 되돌렸다.
  - 03c · 03d · 03e-thud-up — 막히지 않은 쿵: '↗ 오르막!' 이 별 위에 있고 0.12 · 0.47초 모두 별 원과 안 겹침, 0.9초엔 사라짐(폰 · PC). 글자가 지나가는 별가루 점 위에 놓이는 것은 있음(가벼움, 읽힘).
  - 03f · 03g-thud-blocked — '↓ 마루에서 꾹!' (같은 크기 · 빨강) + 다음 마루 위 ↓ 셰브론(흰 두 겹). 별과 안 겹침. 폰 · PC.
  - 03g2-fever-start — '불씨 달리기 x2' 잉크 알약(금 + 'x2' 주황) 화면 위쪽 가운데, '완벽 x3' 꼬리 위, 테두리 불빛 막이 글자를 안 덮음.
  - 03h · 03h2-fever-perfect-time — 불씨 중 완벽, 해 +0.48(0.5 − 2 스텝). 0.3초 뒤 작은 '+0.5초' 가 해 막대 쪽으로 날아감(날아가는 길에 구간 이름 알약 위를 잠깐 지나간다 — 움직이는 글자라 결함으로 보지 않음).
  - 03i · 03j-dust-line — "줄 완성 +5초"(청록) → 0.4초 뒤 큰 '+5초' 가 해 막대로. **폰에서 '구간 6' 배너 둘째 줄과 겹침 → T-36.**
  - 04-mire — 보라 웅덩이 · 윤기 줄 · 갈대 덤불 · 거품, 수렁 안 금 띠 이어짐(T-30 b). 05b-updraft — 기둥 양쪽 경계 실선 + 흰 대시 · 세로 결 · 꺾쇠 줄 · 별 둘레 상승 줄(T-30 a).
  - 06 일시정지(시간 멈춤) · 07 음소거(muted true) · 09 끝 화면 · 10 한 번 더 — 그대로 정상.

## done 티켓 다시 확인 (루프 2)
| 티켓 | 확인 | 결과 |
|---|---|---|
| T-26 폰 '오르막!' 이 별을 덮음 | qa/phone/03c(0.12초) · 03d(0.47초) · 03e(0.9초): 글자 상자가 별 원 위에 떨어져 있음, '완벽' 잔상 없음. PC qa/pc/03d 도 같음 | 확인 — done 유지 |
| T-30 기류 · 수렁 · 글자 자리 · 불씨 배너 | (a) qa/phone/05b-updraft (b) qa/phone/04-mire (c) = T-26 (d) qa/phone/03g2-fever-start. smoke 통과 · 에러 0 | 확인 — done 유지 (배너와 사건 글자 겹침은 T-36 따로) |
| T-32 v1.3 코어 · 화면 | 코어: v13 · physics · preview 테스트 통과. 화면: 막힌 쿵 '↓ 마루에서 꾹!' + 다음 마루 ↓(03f · 03g), '+N초'(03h2), "줄 완성 +5초" + 큰 '+5초'(03i · 03j) | 확인 — done 유지 |

## 남은 문제 (v1.3)
- **T-36 · BUG · qa → developer · open** — 폰에서 구간 배너가 떠 있는 1.5초 동안 사건 글자가 배너 둘째 줄과 겹칠 수 있다(가벼움).
- 참고(밸런스 · 기획 몫, T-34): data.js diveMul 10 에서 막힌 이륙이 아주 드물고(R3 테스트 262 착지 중 1), 경사 봇 · 예고 봇으로 줄 완성이 거의 안 난다(v13 보너스 판에서 봇만으로는 0 — 별을 옮겨 줍게 해서 봤다).

---

# QA v1.4 — 고치기 루프 3 (T-39)

기대값은 design.md **v1.4**(R2 구간 속력 상한 · R5 결과 속력 · R5-예고 돌탑 넘기 · R10 줄 던지기 상한)와 data.js 에서만 만들었다. 상한 zoneMax 는 테스트 안에서 design 문장(`zones[i].maxSpeed ?? maxSpeed`, i = R8 바퀴를 접은 번호)으로 따로 계산했고 코어 `capOf` 로 기대값을 만들지 않았다. 상한이 있는 판 · 없는 판 · 내려가는 판은 `{...DATA, zones: …}` 복사본으로 만들었다. seed 고정.

실행: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` → **105개 중 105 통과** (v14 새 11개 포함, 약 19초). data.js v1.4: `zones[0].maxSpeed` 22 · dustArcSpeed 32 · dustLaunchLift 1.8 · daylightStart 68 · 구간 4~6 timeBonus 12.

약하게 하지 않았는지: v14 마지막 테스트가 **코어를 일부러 틀린 복사본 7개**(임시 폴더에 src/core 를 복사해 한 줄씩 바꿈)를 같은 검사로 돌린다. 모두 걸렸다.

| 틀린 복사본 | 걸린 검사 |
|---|---|
| 상한을 늘 전체 maxSpeed 로 (`capOf` → maxSpeed) | 구간 1 상한(늘 누름 · 완벽 봇) · 착지 결과 · 돌탑 경계 · 줄 던지기 |
| 예고에 상한 안 씀 (predictLanding airStep cap 빠짐) | 예고 자연 · 예고 돌탑 넘기 |
| 예고가 돌탑을 넘어도 구간 · 상한을 안 바꿈 | 예고 돌탑 넘기 |
| 돌탑 넘는 스텝에 안 깎음 (다음 스텝에야 깎임) | 돌탑 경계 · 예고 돌탑 넘기 |
| 착지 결과에 구간 상한 안 씀 | 구간 1 상한(완벽 봇) · 착지 결과 · 돌탑 경계 |
| 지면 속력에 구간 상한 안 씀 | 구간 1 상한(늘 누름 · 완벽 봇) · 돌탑 경계 |
| 줄 던지기에 구간 상한 안 씀 | 줄 던지기 |

| 규칙 | 테스트 (v14.test.mjs) | 결과 |
|---|---|---|
| v1.4 DATA | data.js `zones[0].maxSpeed` 가 숫자, ≥ minSpeed · feverMinSpeed, < maxSpeed, 다른 구간엔 없음 | 통과 (22) |
| R2 | data.js 판 seed 1~6: 늘 누름 · 완벽 봇(완벽 138회)이 구간 1 에서 매 스텝 속력 ≤ 22 (최대 22.000), 구간 2 에서 60 까지 오르고 ≤ maxSpeed | 통과 |
| R2 | 여러 상한 판(구간 1 22 · 3 35 · 5 45 · mix 22): 구간 9 까지 매 스텝 ≤ 지금 구간 zoneMax, 바퀴 구간 8 · 9 = mix 값 22, 상한 없는 구간은 60 | 통과 |
| R2 | 최소 속력 > zoneMax 면 zoneMax: 구간 1 상한 5(< minSpeed 7) · 상한 10 + 불씨(< feverMinSpeed 14) → 지면 속력 = 상한 | 통과 |
| R2 · R5 | 상한 22 에 닿은 채 내리막 착지: 완벽 → 결과 = 22, 점수 +perfectScore · streak +1 그대로 / 뗌(보통) → 22 × okMul. 상한 없는 판은 같은 장면에서 22 + perfectBoost 근처 | 통과 |
| R2 경계 | 구간 1 (60) → 구간 2 (18) 복사본: 지면 누름/뗌 · 공중 뗌/누름 × 30 · 45 m/s × seed 3 = 24 장면. 돌탑 전에는 상한 없는 참고판과 같은 속력(미리 안 깎음), **넘는 그 스텝에 속력 = 18 · 방향 = 참고판 방향(1e-9)**, 그 뒤 ≤ 18 | 통과 |
| R2 경계 | 올라가는 쪽(data.js 22 → 60): 넘는 스텝에 속력을 안 바꿈 | 통과 |
| R2 없음 | `zones[i].maxSpeed` 를 뺀 판 = **v1.3 코어**(`team/tests/ref-v13-core/` = git 68913e7 의 src/core 복사) — seed 1~4 × 150초, 같은 입력열, 매 스텝 상태 15칸 · 사건 · 예고 두 점(17,638번) · 별가루 | 통과 (숫자 1e-9 안 — 아래 메모) |
| R5-예고 | data.js 판 seed 1~12 자연 판(구간 2 + 600 m 까지) 277 착지 + 돌탑 앞 3 · 12 · 30 m 띄우기 72 착지(돌탑 넘는 것 36) + 60→18 판 72 착지(넘는 것 48): 입력 안 바꾸면 판정 · 닿은 x · 시간 = 예고 **100%** | 통과 |
| R10 | 구간 2 상한 = dustArcSpeed × 0.85 복사본: 별가루 60개(줄 12) = 상한을 넣은 design 포물선(최대 어긋남 0.18 m), 상한 없는 포물선과 1 m 넘게 다른 점 48 / data.js 판(구간 2 상한 없음)도 포물선 그대로 | 통과 |
| T-39 | 틀린 코어 7개가 모두 걸리고 진짜 코어는 다 통과 (위 표) | 통과 |

옛 테스트를 v1.4 에 맞춘 것 (기대값 출처만 바뀜, 약하게 하지 않음):
- `landing.test.mjs`(R5 표 · R6) · `physics.test.mjs` R3 liftEps · R4 장면은 구간 1 안에서 30~40 m/s 로 만든 장면이라 구간 1 상한 22 에 깎여 R5 표가 안 보였다 → 구간 상한을 뺀 data.js 복사본 `DATA_NOCAP`(helpers, design R2 '없으면 maxSpeed' = v1.3 규칙)으로 본다. 상한 자체는 v14 가 본다.
- `physics.test.mjs` R2 '전체 속력 ≤ maxSpeed' → '≤ 지금 구간 zoneMax'(더 좁힘).
- `v13.test.mjs` R3 판정 대조의 design 공중 한 걸음 · 결과 속력 상한 → 그 스텝 구간의 zoneMax(넘는 스텝이면 새 구간 값과 작은 쪽).

메모(결함 아님): 상한이 없을 때 v1.3 과 비트까지 같지는 않다. 속력이 이미 maxSpeed 에 붙은 채 돌탑을 넘는 스텝에 v1.4 가 '상한으로 깎기'를 한 번 더 해서 vx 끝자리(1e-14)만 달라지는 경우가 seed 1~8 × 300초에 4번 있었다. 사건 · 판정 · 점수 · 도달 구간은 모두 같고, 차이가 커지지 않는다(다음 스텝에 같은 값으로 돌아옴). 그래서 '같다' 를 숫자 1e-9 안으로 본다.

## 브라우저 v1.4 (폰 390×844 · PC 1280×800)
- `node tools/smoke.mjs 2026-12-09-dusk-glider` — 폰 · PC 통과 (data.js v1.4 반영 뒤 다시 돌림).
- `node tools/play.mjs … --seconds 60 --view phone` — 에러 0 · problems []. 점수 14 → 1612, 55초에 구간 2(구간 1 상한 22 라 v1.3 의 40초보다 늦음 — 의도대로). `--view pc` — 에러 0 · problems [], 15 → 1013, 55초에 구간 2. 점수 꾸준히 오름, 멈춤 없음. 본 것: play/phone/08-40s(구간 2 줄 · HUD 알약, 겹침 없음), play/pc/11-55s('구간 2' 배너 + '긴 비탈 · +22초' 와 '↗ 오르막!' 이 떨어져 있음).
- 직접 장면 `node games/2026-12-09-dusk-glider/team/tests/qa-shots.mjs phone|pc` (seed 21, 콘솔 에러 0). 새 장면: 00b-start-banner(시작 직후) · 10b-again-banner(다시 시작 직후) · 05c-zone5/6/7-sky(다시 시작한 판으로 구간 5 · 6 · 7 에 들어서고 1.9초 뒤).

## done 티켓 다시 확인 (루프 3)
| 티켓 | 확인 | 결과 |
|---|---|---|
| T-35 구간 6 하늘 | qa/phone/05c-zone5-sky · 05c-zone6-sky: 둘 다 같은 청보라 벼랑 하늘(달 · 별), 구간 6 이 뒤(노을)로 안 감. 05c-zone7-sky: 섞임 구간은 분홍보라(바퀴 첫 단계)로 바뀜. HUD 알약 '구간 6 · 벼랑' · '구간 7 · 섞임' | 확인 — done 유지 |
| T-36 폰 구간 배너 + 사건 글자 | qa/phone/03i-dust-line: '줄 완성 +5초' 가 '구간 6' + '벼랑 · +12초' 아래로 비켜 둘 다 읽힘(겹친 '+1초' 셋은 스크립트가 별을 한 프레임씩 옮겨서 — 티켓대로 결함 아님) | 확인 — done 유지 |
| T-38 시작 배너 '구간 1 · 배우는 언덕' | qa/phone/00b-start-banner · qa/pc/00b-start-banner: 화면 가운데 위 '구간 1' + '배우는 언덕'(구간 배너와 같은 모양 · 자리), HUD 알약 '구간 1 · 배우는 언덕'. qa/phone/10b-again-banner: 다시 시작 직후에도 같음. 코어 부분은 v14 테스트가 봄 | 확인 — done 유지 |

## 남은 문제 (v1.4)
- 열린 BUG 없음.
- 참고(밸런스 · 기획 몫): 자동 조종(play.mjs)이 구간 1 을 55초쯤 걸려 넘는다 — 상한 22 의 의도(느린 배우는 언덕)와 맞고, 해 68초 안이다. 판 길이는 밸런스 T-37 표가 본다.
