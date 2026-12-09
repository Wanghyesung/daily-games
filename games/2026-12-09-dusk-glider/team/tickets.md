# 티켓 — 2026-12-09-dusk-glider

## T-01 · ASK · balance-analyst → game-designer · done
- 무엇: 밸런스 목표 '계속 누르는 봇 ≤ 아무것도 안 하는 봇(가장 낮음)' 이 R2 만으로 보장되는지 의문. R2 는 경사 방향 중력만 쓰므로 계속 누르면 에너지가 보존되고(오르막 감속 = 내리막 가속), R3 에 따라 이륙도 안 해서 쿵(R5)도 받지 않는다. 반면 안 누르는 봇은 마루마다 떠서 쿵(×thudMul)을 받는다. 그래서 계속 누름 봇이 안 누름 봇보다 멀리 갈 수 있다.
- 근거: team/balance.md '다음 시뮬에서 볼 것' 4번. 규칙 코어가 나오면 시뮬로 확인한다.
- 물음: 시뮬에서 계속 누름 > 안 누름 으로 나오면 (a) 목표를 '둘 다 보통 봇의 1/3 이하' 로 바꿔도 되나, (b) 아니면 규칙을 하나 더할까(예: 지면에서 누르는 동안 마찰 `DATA.heavyFriction` 초당 비율 감속 — 내리막 누름의 이득은 남기고 계속 누름만 손해)? 밸런스팀은 (a) 를 권한다(규칙 15개 유지).
- 완료 조건: 기획서 밸런스 목표 표 또는 R2 에 답이 반영됨
- 결과: 제작팀 결정 (a) — 목표를 "계속 누름 봇 · 안 누름 봇 모두 보통 봇 점수의 1/3 이하, 판 길이 1~2분"으로 본다. 규칙 15개 그대로. 시뮬 결과(team/sim/run.mjs, seed 30): 안 누름 62초 · 구간 1 · 점수 618 = 보통의 0.07배 / 계속 누름 88초 · 구간 2 · 1702 = 0.19배 / (참고) 무작위 88초 · 0.16배. 둘 다 조건 안. 계속 누름(88초) > 안 누름(62초) 은 그대로다 — 기획서 표의 "계속 누름 ≤ 안 누름" 줄은 기획팀이 (a) 로 옮겨 적어 주면 된다. team/balance.md v1
  - 기획팀(design v1.1): '밸런스 목표' 표에 (a) 를 옮겼다 — 안 누름 · 계속 누름 모두 "1~2분 · 구간 1~2 · 기준 봇(v1.1 부터 화면 봇) 점수의 1/3 이하", 계속 누름이 안 누름보다 낮을 필요는 없다고 적었다. 규칙 추가 없음(`heavyFriction` 안 씀).

## T-02 · REQ · developer → balance-analyst · done
- 무엇: 지형 모양 비율이 지금 규칙 코어 `src/core/terrain.js` 의 `SHAPE_DEFAULT` 에 기본값으로 들어 있다(숫자 규칙 위반 — 임시). `DATA.terrain = { ampJitter:[lo,hi], waveJitter:[lo,hi], longDown, cliffDrop, cliffParts:[낙하,혹오르기,혹내리기,오르막], cliffBump, startPad, lookahead, keepBehind }` 를 data.js 에 넣어 주면 코어는 그 값을 그대로 쓴다(일부만 넣어도 된다 — 넣은 것만 덮어쓴다). 현재 기본값: ampJitter [0.75,1.1] · waveJitter [0.8,1.2] · longDown 0.62 · cliffDrop 1.2 · cliffParts [0.40,0.12,0.10,0.38] · cliffBump 0.45 · startPad 60 · lookahead 320 · keepBehind 160.
- 근거: CLAUDE.md '숫자는 data.js'. 코어 구조: 마루/골 매듭점을 코사인 곡선으로 잇는다. 매듭점 사이 최대 경사 = π·(높이차)/(2·간격).
- 완료 조건: data.js 에 `terrain` 이 들어감 (코드 수정 없이 반영된다)
- 결과: data.js 에 `DATA.terrain` 을 넣었다 — 9개 값 모두, 지금 SHAPE_DEFAULT 와 같은 값(ampJitter [0.75,1.1] · waveJitter [0.8,1.2] · longDown 0.62 · cliffDrop 1.2 · cliffParts [0.40,0.12,0.10,0.38] · cliffBump 0.45 · startPad 60 · lookahead 320 · keepBehind 160). 배열도 Object.freeze 했다(shapeOf 가 펼쳐 쓰므로 문제없음). 코어 코드는 안 바꿔도 된다. 기본값을 terrain.js 에서 지울지는 개발팀이 정한다(시뮬은 DATA.terrain 만 쓴다).

## T-03 · ASK · developer → balance-analyst · done
- 무엇: 규칙 코어 1차가 나왔다 — 시뮬에 쓸 때 알아 둘 것과 첫 관찰.
  - API: `import { createGame, step, groundY, groundSlope, zoneInfo } from '../../src/core/game.js'` · `createGame(seed, DATA)` · `step(state, dt, { press })` → events[]. dt 는 안에서 fixedDt 로 쪼개고 남은 몫은 다음 호출로 넘긴다.
  - `state.zone` 은 **1부터**(지금 달리는 구간 번호). `zoneInfo(DATA, n)` → `{ idx(zones[] 번호), loops, z }`. 사건 `zoneClear.zone` = 방금 넘은 구간 번호(1부터). 끝 화면 '도달 구간' = state.zone.
  - 집계용 필드(기획 밖 추가): `landCount{perfect,ok,thud}` · `dustCount`.
  - R3 이륙: 지면 속도로 던진 포물선을 미리 따라가서 지형보다 `liftEps` 이상 벌어지면 뜬다(한 스텝 거리로 비교하면 0.15 m 가 절대 안 나와서 이렇게 읽었다). 즉 속력² × 곡률 > 중력 일 때만 뜬다.
  - 수렁은 골 바닥 가운데, 기류 기둥은 마루 가운데, 별가루는 골 위(기류 구간은 절반이 기둥 위) 에 놓인다.
- 첫 관찰(봇 5 seed, dt 1/60): 안 누름 봇은 ripple(amp 3)에서 **한 번도 뜨지 못한다**(속력이 minSpeed 근처라 곡률을 못 이김) — 84초 · 구간 2. 계속 누름 봇은 106~128초 · 구간 3~4 로 안 누름보다 멀리 간다(T-01 의 걱정이 맞다). 막 만든 경사 봇은 210~230초 · 구간 8~9 지만 완벽이 적고 쿵이 많다(봇이 거칠다).
- 완료 조건: 시뮬로 data.js 를 맞추고 필요하면 코어 동작에 대한 요청을 티켓으로
- 결과: 코어 API 그대로 시뮬에 썼다(team/sim/bots.mjs · run.mjs · zones.mjs · first10.mjs · tune.mjs). 코어 버그는 못 찾았다 — 같은 seed 같은 결과, R3 궤적 미리보기 읽기도 그대로 둔다. 관찰 두 개는 맞았다: (1) 안 누름은 ripple 에서 한 번도 못 뜬다 — v1 에서도 그대로(R3 상 속력²×곡률 < 중력). 대신 ripple wave 40 → 30 으로 언덕을 좁혀 누름/뗌 박자 1초 입력이면 10초 안에 100% 뜬다(first10.mjs). (2) 계속 누름 > 안 누름 — T-01 (a) 로 정리. 경사 봇이 거칠던 것은 착지 각을 미리 재는 잘함 봇으로 바꿔 해결(완벽 78%). **개발팀이 알아 둘 것 — data.js 값이 크게 바뀌었다:** gravity 18→12 · maxSpeed 55→60 · perfectAngle 12→16.5 · okAngle 28→37 · perfectBoost 4→10 · thudMul 0.6→0.55 · zones 길이 700/1000/1900/1200/2450/1800 m · 보너스 26/22/38/22/50/38 · ripple wave 40→30 · loopTimeMul 0.85 · dustHeight 8→6 · dustRadius 1.5→2 · updraftAccel 30→22. 카메라가 구간 wave 로 줌을 정하면(T-04) ripple 이 좁아진 것을 다시 봐 달라. 화면의 "+2초" 등은 DATA 에서 읽고 있으니 그대로 맞는다.

## T-04 · REQ · developer → art-director · done
- 무엇: 폰 세로 카메라 두 값을 style.md 와 다르게 두었다 — 확인하고 style.md 를 맞추거나 되돌리라고 답해 달라.
  - 언덕 간격 = 화면 폭 **60% → 85%** (`src/look.js` `CAM.waveFracPhone`)
  - 별 아래 지면 = 화면 위에서 **74% → 68%** (`CAM.groundAtPhone`). 먼 언덕 2겹도 이 선에 맞춰 `지면선 − 18%` · `지면선 − 10%` 에 둔다.
  - PC 가로는 style.md 그대로(35% · 74%).
- 근거: 60% · 74% 로 그리면 ripple(amp 3 · wave 40) 언덕 높이가 폰에서 약 35px(화면 4%)이고 지면이 화면 아래 1/4 에 붙어 '지형이 작게 아래에 붙는' 문제가 그대로였다. 언덕 높이/폭 비율(≈0.15)은 지형 숫자가 정하므로 카메라로는 확대 · 위치로만 고칠 수 있다. 바꾼 뒤 스크린샷: artifacts/play/2026-12-09-dusk-glider/phone/*.png
- 완료 조건: style.md '카메라' 가 실제 값과 같거나, 다른 값을 주면 개발팀이 반영
- 결과: 방향(언덕 크게 · 땅 위로)은 받는다. 다만 85% · 68% 로도 폰 언덕 높이가 화면 약 7%(artifacts/play/2026-12-09-dusk-glider/phone/06-30s.png)라 값은 style.md v2 '카메라' 로 바꾼다 — 그림 전용 세로 과장 yExag(폰 2.0 · PC 1.4), 기본 줌 z0 = min(언덕 높이가 화면 22% 되는 줌, 언덕 폭 ≤ capW·화면폭) (폰 capW 1.45 · floorW 0.75 / PC 0.60 · 0.30), 세로 기준 = 별 앞뒤 ±0.5 wave 지면 평균을 화면 63%(폰) · 70%(PC), 별 x 폰 24%. 먼 언덕은 화면 40~58%(폰). `CAM.waveFracPhone` · `groundAtPhone` 은 이 식으로 대체. 반영은 T-16. · done

## T-05 · REQ · developer → developer · done
- 무엇: 2차 화면 · 연출 · 소리 마무리 (style.md v1 · design.md '손맛' · '첫 10초')
- 결과:
  - 파일: `src/main.js`(흐름 · 입력 · 카메라 · 사건→손맛) · `src/world.js`(하늘 3정지 · 해 · 먼 언덕 2겹+바위 · 기류 기둥 · 돌탑 빛기둥 · 앞 언덕 림/바람결 · 수렁 톱니/거품 · 돌탑 · 별가루 · 힌트 셰브론 · 모래별 · 번쩍임/불씨 테두리/경고 가장자리) · `src/ui.js`(HUD 알약 · 해 막대 · 불씨 게이지 · 시작 · 쉬는 중 · 끝 패널) · `src/fx.js`(입자 160 상한 · 고리 · 빛기둥) · `src/look.js`(팔레트 S1~S5 · NIGHT · 카메라 · 이징) · `src/audio.js`(소리 15종 · 바람 루프 · 컴프레서 · 60ms 중복 막기 · 음소거 80ms 램프).
  - 카메라: 구간 wave 기준 기본 줌(1200ms 전환) · 높이/속력 줌아웃(최소 0.45, 줌아웃 2.5/s · 줌인 1.2/s) · 첫 이륙 ×0.9 600ms · 별 x 28%/30%(+4% 빠를 때) · 지면 74%(폰 68%, T-04) · 별 22% 위로 안 감 · 만들어 둔 지형 밖은 비추지 않게 줌 하한.
  - 손맛: 누름(납작 · 색 · 모래 튐 · 웅) · 지면 가속(속도선 · 모래 꼬리 · 바람 음높이) · 이륙(늘임 · 바람 고리 · 휘익) · 완벽(번쩍 · 3px 흔들림 · 금빛 파편 14 · 고리 · '완벽 x3' · 반음 오르는 딩) · 보통(먼지 6 · 툭) · 쿵(9px 흔들림 · 각진 파편 · 먼지 구름 · 찌그러짐 · '쿵') · 불씨 시작/끝 · 별가루('+2초' 가 해 막대로 날아가 막대가 튐) · 돌탑(빛기둥 · 분수 · 배너 '구간 N / 종류 · +초' · 하늘 전환 · 해 올라감) · 수렁 · 기류 · 해 경고(막대 깜빡 · 가장자리 맥박 · 70Hz 맥박음 1초/0.6초) · 끝(밤 팔레트 · 별 20개 · 별 식음 → 패널 · 점수 세기 · 새 기록 · '한 번 더' 진행선).
  - 첫 10초: 첫 두 언덕 ↓/↑ 셰브론, 첫 완벽 또는 15초 뒤 300ms 페이드.
  - 테스트 고리에 `autopilot(on)` 추가(QA · 스크린샷용 데모 조종). state() 에 `muted` 추가.
  - 확인: smoke 통과(폰 · PC, 에러 0 · 가로 넘침 없음), play 60초 phone · pc 에러 없음. 스크린샷 artifacts/play/2026-12-09-dusk-glider/{phone,pc}/ · artifacts/2026-12-09-dusk-glider-*.png


## T-06 · ASK · balance-analyst → game-designer · done
- 무엇: v1 숫자를 맞추며 기획과 다르게 된 곳 세 가지 — 받아들일지 답해 달라.
  1. **구간 길이 순서.** 기획은 "뒤 구간일수록 길고 보너스는 적게". 실제로는 2 longslope(1000 m) · 4 updraft(1200 m) 를 짧게, 3 mire(1900 m) · 5 cliff(2450 m) 를 길게 했다. 잘함/보통 속력 차가 longslope · updraft 에서는 4~9% 뿐이고 mire · cliff 에서 20~30% 라서, 긴 구간을 그쪽에 둬야 실력이 판 길이로 갈린다. 보너스도 길이에 맞춰 26/22/38/22/50/38 초(구간 보너스는 줄지 않고 mix 루프에서만 ×0.85 씩 준다).
  2. **해는 "관문" 으로 돈다.** 해 상한 90초 때문에 "남은 해 > 이 구간을 지나는 시간" 이어야 다음 돌탑에 닿는다. 그래서 보통 봇은 거의 모두 구간 5(절벽, 보통 봇 약 67초 필요)에서 끝난다(30판 중 25판 166~176초 · 구간 5, 3판 110초 · 구간 3, 2판 300초+ · 구간 8~9). 판 길이 퍼짐이 "±25%" 를 최대값으로는 못 지키고(±90%) 83% 판만 중앙값 ±25% 안이다. 구간 5 가 보통 실력의 벽으로 느껴질 수 있다 — 괜찮은가, 아니면 끝을 부드럽게 하는 규칙(예: 돌탑 보너스 말고 거리마다 조금씩 해를 돌려줌)을 원하나?
  3. **보통 봇 피버.** 평균 1.2번/판이지만 30판 중 23판(77%)만 한 번 이상 켠다. perfectAngle 을 더 넓히면 완벽 비율이 목표 상한 35% 를 넘는다. "보통 봇도 한 판에 한 번은" 을 평균 1회로 읽어도 되나, 아니면 feverStreak 를 3 → 2 로 내려도 되나(밸런스팀이 바꿀 수 있는 숫자지만 기획 출발 의도 "3연속" 이라 묻는다)?
- 근거: team/balance.md v1 표 · team/sim/zones.mjs 구간별 속력
- 완료 조건: 세 항목에 답(그대로 / 바꿀 값) — 바꾸라면 밸런스팀이 data.js 를 고친다
- 결과: design v1.1 에 반영.
  1. **그대로 받는다.** R9 에 "3 · 5 길게, 2 · 4 짧게(실력 차가 큰 곳)"로 적었다. DATA 표 `zones[]` 출발 의도도 고쳤다. v1.1 에서 판정이 바뀌어 구간별 실력 차가 달라지면, 같은 원칙(차가 큰 구간을 길게)으로 다시 잡아도 된다.
  2. **관문 구조를 받는다. 새 규칙(거리마다 해)은 안 넣는다.** 대신 v1.1 R10 별가루 줄이 '구간 안에서 실력으로 해를 버는 길'이 된다(줄을 먹으면 dustTime × 개수). 판 길이 퍼짐 목표는 "같은 봇 80% 판 이상이 중앙값 ±25% 안"으로 바꿨다. 기준은 화면 봇(도달 구간 중앙 ≥ 4).
  3. **feverStreak 3 유지.** 읽는 법은 "화면 봇 70% 판 이상이 1회 이상"(T-08 완료 조건과 같음). v1.1 판정(내리막 + 누름)으로 이것을 못 맞추면 밸런스팀 재량으로 2 로 내려도 된다 — 그때 balance.md 에 이유를 적는다. perfectAngle 은 v1.1 에서 쓰지 않는다.

## T-07 · BUG · qa → developer · done
- 무엇: 폰 끝 화면 패널이 반투명이라 뒤의 지형 윤곽선 · 식은 별이 글자 위로 비친다. 지형 금빛 선이 '최고 점수' 줄과 '다음 목표: 완벽 3연속으로…' 줄을 가로지르고, 식은 별(회색 원)이 '최고 점수' 글자 위에 겹친다. 읽기는 되지만 '겹친 글자'로 보인다. PC(1280×800)는 패널이 하늘 위에 있어 괜찮다.
- 재현: 폰 390×844 에서 시작 → 판이 끝날 때까지(또는 `__game.fastForward(30)` 반복) → 끝 패널이 뜬 뒤 2.8초 → 화면을 본다.
- 근거: artifacts/qa-2026-12-09-dusk-glider-phone-over.png (team/tests/browser.test.mjs 폰 테스트가 찍음) · 비교 artifacts/qa-2026-12-09-dusk-glider-pc-over.png
- 완료 조건: 390×844 끝 화면에서 패널 안 글자 뒤로 지형 선 · 별이 보이지 않는다(패널 불투명도 올리기 · 패널 위치 옮기기 · 끝 화면에서 지형/별을 패널 아래로 내리기 중 하나). 다시 찍은 스크린샷에서 확인.
- (아트 참고) style.md v2 '끝 화면': 패널 `#1d1030` α 1 + 테두리 2px `#3a2550`, 패널 전에 전체 `#0b0a1c` α 0→0.35 어둠 막(300ms), 깊이 순서 세계 → 막 → 패널 → 버튼. 대비 본문 17:1 · 보조 11:1.
- 결과: 끝 패널을 불투명 `#1d1030` α 1 + 테두리 2px `#3a2550` 로 바꾸고, 패널이 뜰 때 전체에 `#0b0a1c` α 0→0.35(300ms) 어둠 막을 깐다. 깊이 순서 세계 → 막 → 패널 → 버튼(src/ui.js drawOver). 근거: artifacts/dev/phone/09-over.png · artifacts/dev/pc/09-over.png — 패널 안 글자 뒤로 지형 선 · 별이 보이지 않는다.

## T-08 · REQ · playtester → game-designer · done
- 무엇: (again 3 · clarity 3 · depth 2) 사람에게 착지 규칙이 보이지 않아 모든 사람 판이 '쿵 → 7 m/s 로 기어가기 → 약 110초 · 구간 3 에서 끝' 으로 같다.
  1. 완벽 착지 = 속도 방향과 '착지할 지점의' 경사가 16.5° 안. 그 지점과 각을 사람이 미리 볼 수 없다. 화면만 보고 쓰는 규칙 4가지(playtest.md 표)는 쿵 51~82% · 불씨 0~0.2회 · 구간 2.2~3.2 다. 무작위 봇(구간 2)과 별 차이가 없다.
  2. 안내문 "떼면 날아오른다"를 따라 공중에서 떼면 가장 나쁘다(쿵 75~82%). 가장 나은 방법은 "공중에서는 그냥 누르기"(완벽 32%)다. 직관과 정답이 반대다.
  3. 구간 새 요소가 화면에 거의 안 나온다. 수렁은 1,900 m 에 4개라 수렁 구간 스크린샷 12장에 한 번도 안 찍혔다. 별가루는 잘함 봇도 343초에 1개 주웠다. '높이 날기 vs 안전' 고르기가 생기지 않는다.
- 근거: team/playtest.md 라운드 1 표 · artifacts/play/2026-12-09-dusk-glider/playtester/human-heuristic.mjs · playtester/casual-phone/over-2.png(완벽 2 · 쿵 13) · playtester/burst/0-land-perfect.png(첫 점프 3초 만에 쿵) · playtester/casual-phone/16-96s-z3.png · auto-pc/14-83s-z3.png(수렁 구간인데 수렁 없음) · good-phone/over.png 로그(별가루 1)
- 제안(고르는 것은 기획팀): (a) Tiny Wings 처럼 판정을 "내리막에 내려앉으면 좋음" 쪽으로 읽히게 한다. 예: 착지 지점 경사가 내리막이고 각 차가 일정 안이면 완벽. (b) 공중에서 '지금 누르면 내려앉을 곳'을 보여 주는 규칙 또는 연출(착지 표식 · 내리막에 금빛 '착지 띠'). (c) 공중 안내를 "내려올 때 눌러 내리막에 붙여라"로 바꾼다. (d) 구간마다 새 요소를 10초에 한 번 이상 만나게 늘리고, 별가루를 '잘 뜨면 지나가는 궤적' 위에 둔다.
- 완료 조건(이렇게 되면 again · depth · clarity 4): 화면 정보만 쓰는 사람 흉내 봇(별 아래 · 앞 경사와 공중 안내를 따르고 반응 0.15초)이 seed 10판에서 쿵 ≤ 25% · 완벽 ≥ 25% · 불씨 ≥ 1회/판(70% 판 이상) · 도달 구간 중앙 ≥ 4. 한 판에 수렁 · 기류 · 별가루를 각 구간에서 실제로 만나고, 보통 실력 판에서 별가루 ≥ 3개.
- 결과: design v1.1 — 제안 (a) (b) (c) (d) 를 모두 규칙으로 옮겼다. 숫자 맞추기 · 구현 · 확인은 T-12 ~ T-15 로 넘긴다.
  - (a) R5 판정을 '닿은 곳 경사 종류 + 닿을 때 누름'으로 바꿨다. 완벽 = 내리막(θ ≤ −`flatSlope`) + 누름, 보통 = 떼고 내리막 · 평지 · 오르막 스침(Δ ≤ `okAngle`), 쿵 = 오르막. 숨은 각도 판정(`perfectAngle`)은 없앴다.
  - (b) R5-예고: 코어 `predictLanding(state, press)` + 화면 두 점(누르면 속 찬 점 · 떼면 빈 고리, 색 = 판정 금/흰/빨). 입력을 바꾸지 않으면 실제 판정 = 예고. 내리막 윤곽선은 금빛 띠.
  - (c) 안내를 "누르면 무겁게 · 내리막에 눌러 앉기"로, 공중 누름 = 내려꽂기(R4). 첫 세 공중에 '누르면' 점 위 ↓ 힌트.
  - (d) R10 별가루를 마루에서 던진 포물선 위 줄로(`dustArcs` · `dustPerArc` · `dustArcSpeed` · `dustGap`), R11 · R12 고르게 펼침 + '10초에 한 번 만남' 목표.
  - 쿵 벌: `thudFloor` 바닥 · `okMul` · 회복 목표 '다음 마루 전에 70%'.
  - 밸런스 목표 표에 화면 봇(행동 정의 포함)을 기준 봇으로 넣고 이 티켓의 완료 조건 숫자를 그대로 적었다.

## T-09 · REQ · playtester → balance-analyst · done
- 무엇: 시뮬 '보통 봇'이 사람을 대표하지 못한다. 보통 봇은 착지 궤적을 0.05초 간격으로 미리 계산하는 '잘함 머리 + 손 지연' 이다. 그래서 완벽 32% · 쿵 18% · 구간 5 로 나오지만, 화면만 보는 사람 규칙은 완벽 5~14% · 쿵 51~82% · 구간 3 이다. 밸런스 목표가 맞아 보여도 실제 사람 경험은 '보통 봇' 보다 한참 아래다. 별가루도 잘함 봇이 343초에 1개라 dustHeight 6 m 와 골 위 배치가 실제 궤적과 맞지 않는다.
- 근거: artifacts/play/2026-12-09-dusk-glider/playtester/human-heuristic.mjs(규칙 4개 × 반응 0/0.15초 × seed 10) · team/playtest.md 라운드 1 · good-phone 로그 dust 1
- 완료 조건(이렇게 되면 again · feel 4 쪽): bots.mjs 에 '화면 봇'(미래 계산 없이 지금 경사 · 앞 0.3초 경사 · vy 만 보는 봇, 반응 0.15초)을 넣는다. 기획 T-08 의 바뀐 규칙에서 그 봇이 쿵 ≤ 25% · 불씨 ≥ 1회/판 · 판 길이 2~3분이 되게 data.js 를 맞춘다. 쿵 뒤 회복이 언덕 하나 안(thudMul · minSpeed 검토)이 되게 하고, 화면 봇 별가루 ≥ 3개/판이 되게 맞춘다. balance.md 표에 화면 봇 줄을 더한다.
- 결과: **done** (balance-analyst, team/balance.md v1.1) — bots.mjs 에 화면 봇(design v1.1 정의 그대로: 반응 0.15초, 지면 slopeKind 'down' 이면 누름, 공중은 predictLanding 두 점으로 '누르면' 점이 금색이면 누름 → 닿을 때까지)과 사람 흉내 2종(플레이테스터 'fall' 규칙 + 0.15초 / 처음 하는 사람 1초 박자)을 넣었다. 화면 봇 seed 20(`team/sim/run.mjs --seeds 20`): 2:47 (160~171초) · 구간 5 (20판 모두) · 완벽 61% / 보통 22% / 쿵 18% · 불씨 1회+ 100% 판(평균 3.6) · 별가루 16.6개/판 · 쿵 회복 65% · 점수 13757. 잘함 5:47 · 구간 11 · 3.74배. 안 누름 62초 · 0.04배, 계속 누름 117초 · 0.20배. 예고 정확: 8 봇 6,424번 맞음 · 틀림 0. 쿵 직후 속력이 min(thudFloor, 직전) 아래인 경우 0번. 남은 문제: 화면 봇 구간 1 쿵 31%(전체 18%) → ASK T-25. 예고를 안 보는 'fall' 사람 흉내는 쿵 50% · 1:51 · 구간 3 · 0.32배 — 두 점 보이기(T-12 · T-18)가 가장 중요하다.

## T-10 · REQ · playtester → developer · done
- 무엇: (feel 3) 손맛 연출은 다 들어 있지만 사람이 실제로 가장 자주 겪는 순간이 약하거나 아프다.
  1. 쿵이 가장 흔한 사건인데 왜 쿵인지 보여 주지 않는다. 작은 '쿵' 글자와 먼지뿐이다(playtester/burst/0-land-perfect.png). 착지 순간 '들어온 각 대 지면 각'을 짧게 보여 주는 표시(두 선 · 0.4초)나 '너무 가팔라' 같은 짧은 말이 필요하다.
  2. 쿵 뒤 7 m/s 로 기어가는 2~3초 동안 화면이 조용하다. 속도선 · 바람이 꺼져 '멈춘 게임'처럼 보인다(newbie-phone/02-18s-z1.png 근처, 로그 15~22초 7.0 m/s).
  3. 폰에서 언덕 높이가 100px 안팎이라 내리꽂기 · 솟구치기 크기가 작다. '긴 비탈'이 물결과 비슷해 보인다(newbie-phone/10-60s-z2.png). 기본 줌을 더 당기거나 높이를 세로로 더 쓰는 카메라를 검토해 달라(T-04 · T-11 과 같이).
  4. T-08 에서 착지 안내(착지 표식 등)가 정해지면 공중에서 그것을 그린다.
- 근거: artifacts/play/2026-12-09-dusk-glider/playtester/burst/ · newbie-phone/ · casual-phone/
- 완료 조건(이렇게 되면 feel 4): 쿵 순간 원인이 0.5초 안에 화면에 보이고, 다음 판에서 사람 흉내 입력의 쿵 비율이 첫 판보다 줄어든다(배울 수 있음). 느린 구간에도 바람 · 모래 연출이 남아 정지처럼 보이지 않는다. 폰 390×844 에서 구간 2 · 5 의 골~마루 높이가 화면 높이의 20% 이상으로 보인다.
- 결과:
  1. 쿵 원인: 쿵 착지 순간 닿은 x ~ 다음 마루(최대 화면 폭 60%) 오르막 윤곽이 `#ff4d6a` 6px + 아래 40px 그라데이션으로 0.5초 번쩍이고(80ms 켜짐 · 420ms 페이드), '쿵' 대신 "오르막!" 22px + ↗ 가 착지점 위 56px 에 뜬다(950ms). 떼고 내리막에 닿은 보통은 "눌러!" + 금 ▼ 점(3초 안 반복 생략). 공중 내내 예고 두 점(T-12)이 판정을 미리 보여 준다. 근거 artifacts/dev/phone/02-z1-thud.png · artifacts/dev/phone/07-z5-thud.png.
  2. 느릴 때: 모래 꼬리 80ms 마다 1개는 늘(속력 0 이 아니면), 지면 속도선 2줄은 느려도 남김, 화면 바람결 6줄이 늘 흐른다(속력 따라 빨라짐), 바람 소리는 v1 그대로 늘 켜짐.
  3. 카메라 style v2: yExag(폰 2.0 · PC 1.4, 그림에만) · z0 식 · 지면 중심선 63/70% · 별 x 24%. 측정(team/scratch/measure.mjs, 폰 seed 11 자동 조종, 실시간 15초씩) 지면에 있을 때 골~마루 / 화면 높이 중앙값: 구간 1 21.5% · 2 18.2% · 3 17.2% · 5 22.1% (v1 7%). 공중 줌아웃을 넣은 전체 중앙값은 17~20%. 이것을 위해 style 값 두 개를 바꿨다 — zoneHFrac 0.22 → 0.28(ampJitter 평균 0.925 와 공중 줌아웃 보정), 속력 줌아웃은 공중에서만, 지면 줌인 속도 1.2 → 2.4/s. 구간 2 는 capW 1.45 에 먼저 걸려서 18% 근처다(20% 가 꼭 필요하면 아트가 capW 나 yExag 를 다시 정해 달라). 근거 artifacts/play/2026-12-09-dusk-glider/phone/06-30s.png · artifacts/dev/phone/03-z2-ground.png · artifacts/dev/phone/06-z5-ground.png.
  4. 착지 안내 = T-12 예고 두 점.

## T-11 · REQ · playtester → art-director · done
- 무엇: (look 3)
  1. 폰 세로 화면 아래 35~40% 가 무늬 없는 검은 땅이다. 플레이는 화면 가운데 가로 띠 하나에서만 일어나고, 위쪽 하늘도 40% 가 비어 있다(artifacts/play/2026-12-09-dusk-glider/phone/06-30s.png · playtester/newbie-phone/13-76s-z3.png).
  2. 구간 1 · 2 · 3 · 6+ 의 지형이 하늘색만 다르고 모양 · 지면 색 · 장식이 같다. 구간이 바뀐 것을 느끼기 어렵다(playtester/good-phone/27-216s-z7.png 대 newbie-phone/00-6s-z1.png).
  3. 수렁 · 기류 · 별가루가 스크린샷에서 거의 안 보인다. 기류 기둥은 희미한 세로선 몇 개다(good-phone/11-88s-z4.png). 처음 보는 사람이 '저게 뭔지' 알 만큼 크고 대비가 있어야 한다.
  4. 끝 화면 패널 너머로 지형 선이 비친다 — QA T-07 과 같으니 거기서 같이 처리.
- 근거: 위 스크린샷들
- 완료 조건(이렇게 되면 look 4): style.md 에 폰 세로 구도(지면선 · 땅 깊이 · 빈 하늘을 어떻게 쓸지)와 구간별 지면 색 · 장식 차이, 수렁 · 기류 · 별가루의 크기와 대비를 적는다. 개발 반영 뒤 폰 스크린샷에서 (1) 아래 빈 땅이 화면의 25% 아래이거나 무늬 · 깊이감이 있고, (2) 구간 1 · 3 · 5 를 색과 모양만으로 구별할 수 있고, (3) 수렁 · 기류 · 별가루가 각 구간 스크린샷에 하나 이상 또렷이 보인다.
- 결과: style.md v2 에 적었다(문서 몫 done — 화면 확인은 T-17 반영 뒤 플레이테스터가 다시 본다).
  1. 구도: '카메라' 절 — 그림 전용 세로 과장 yExag(폰 2.0), 언덕 높이 = 화면 22% 가 되게 구간별 z0(data.js amp · wave 를 읽기만, 지형 숫자는 안 건드림), 지면 중심선 63%, 별 x 24%. 폰 구도표: HUD 0~23% · 하늘/비행 23~50% · 먼 언덕 40~58% · 앞 언덕 마루~골 52~74% · 땅 속 74~100%(구간 무늬 + 구간색 `deep`, 순검정 없음). 지금 data.js 로 구간 1~5 언덕 높이 19~22%(v1 7%).
  2. 구간 구별: '시간 팔레트' 의 언덕 표면색을 색상별로(갈색 · 와인 · 이끼 초록 · 보라 · 청회색, 모두 하늘과 4.5:1 이상), '구간별 모양' 의 땅 속 무늬(물결 자국 · 기운 지층 · 기포 화석 · 세로 결 · 벽돌 지층) · 먼 소품(천막 · 바람바위 · 마른 나무 · 버섯 첨탑 · 아치 바위) · 하늘 소품(구름 캡슐 · 해무리 · 안개 띠 · 세로 실구름 · 첫 별과 초승달). 땅은 돌탑 x 에서 자리로 바뀐다.
  3. 수렁 = 14px 웅덩이 띠 + 윤기 줄 + 안개 30px + 거품 3~6px + 양 끝 갈대(뾰족, 잉크 외곽). 기류 = 채움 α 0.24 + 가장자리 흐르는 점선 + 위 꺾쇠 5개 + 분출구 타원. 별가루 = 반지름 9px(v1 6px) + 줄 이음선 + 주운 자리 고리 자국. 대비는 '대비 검사'.
  4. 끝 패널: T-07 에 불투명 값을 적었다.
  - 개발 할 일: T-17.

## T-12 · REQ · game-designer → developer · done
- 무엇: design v1.1 의 바뀐 규칙을 코어와 화면에 넣는다.
  - **코어(`src/core/`):**
    1. `slopeKind(state, x)` 추가: θ = atan(groundSlope) 도, θ ≤ −`DATA.flatSlope` → 'down', θ ≥ +`flatSlope` → 'up', 그 밖 'flat'.
    2. R5 `land()` 를 새 판정으로: 완벽 = 'down' + press(속력 sp + perfectBoost, 경사 방향) / 보통 = 'down' + 뗌 · 'flat' · ('up' 이고 Δ ≤ okAngle)(속력 sp × `okMul`, 경사 방향) / 쿵 = 그 밖(속력 max(sp × thudMul, `thudFloor`) 단 sp 넘지 않게). 모두 R2 · R6 최소/최대 속력 적용. `perfectAngle` 은 안 쓴다. `land` 사건에 `slopeKind` · `pressed` 추가. minAirTime 미만은 v1 그대로. `land()` 에 지금 press 를 넘겨야 한다.
    3. `predictLanding(state, press)` 추가(export): state 를 복사하지 말고 바꾸지도 않으면서, `sub` 의 공중 물리(R1 중력 · airDrag · R12 기류 · capSpeed)를 fixedDt 로 `DATA.previewMax` 초까지 따라가 첫 지면 접촉점의 `{ x, y, slopeKind, quality, t }` 를 준다. quality 는 R5 와 **같은 함수**로 정한다(판정 함수를 하나로 빼서 land 와 같이 쓰기). airTime + t < minAirTime 이면 'none'. 지면에 있거나 못 닿으면 null. 지형은 previewMax × maxSpeed 앞까지 만들어 두기(ensureTerrain 의 lookahead 와 맞추거나 큰 쪽).
    4. R10 별가루 줄: `zones[i].dustArcs` 개 마루를 고르게 골라, 마루 경사 방향 · 속력 `dustArcSpeed` · 중력 `gravity`(updraft 구간의 기둥 마루는 기둥 안에서 +updraftAccel) 포물선 위에 `dustGap` 초 간격으로 `dustPerArc` 개. 각 별가루에 `line` 번호. 한 줄을 다 주우면 `dustLine` 사건. `dustHeight` · `zones[i].dust` 는 안 쓴다(밸런스팀이 data.js 를 바꾸기 전에는 `dustArcs ?? 0` 처럼 없어도 안 깨지게).
    5. R11 · R12: 개수만큼 구간 골짜기/마루에 고르게 펼침(구간 첫 골부터, 한 곳 몰림 없음) — 지금 `spread` 가 이미 그렇다면 그대로 두고 결과에 적어 달라.
  - **화면:**
    1. 공중에서 예고 두 점: `predictLanding(s, true)` = 속 찬 점, `predictLanding(s, false)` = 빈 고리, 색 완벽 금 · 보통 흰 · 쿵 빨강, 별 → '떼면' 점 옅은 점선. 매 프레임 계산이 무거우면 2프레임에 한 번도 된다.
    2. 앞 언덕 윤곽선: slopeKind 'down' 구간은 금빛 띠.
    3. 공중에서 누르는 동안 별 그림이 '누르면' 점의 경사 쪽으로 기운다(R4).
    4. 쿵: 닿은 오르막 0.5초 빨강 번쩍 + '오르막!' 글자. 떼고 내리막에 닿은 보통: '눌러!' 작은 글자. (T-10 1 과 같은 것 — 이걸로 T-10 1 을 닫아도 된다)
    5. 예고 점이 금색으로 바뀌는 순간 점 톡 커짐 + 작은 '틱'(0.2초에 한 번). `dustLine` 빛 고리 + 아르페지오, 줄 안 별가루 음 오름.
    6. 시작 안내문 "누르면 무겁게 · 내리막에 눌러 앉기"(뜻이 같으면 글은 짧게 바꿔도 됨, "떼면 날아오른다" 는 빼기). 해 막대 숫자에 '초'. 첫 세 공중 '누르면' 점 위 ↓ 깜빡임(첫 완벽 또는 15초에 사라짐).
    7. 데모(autopilot · 시작 화면)도 화면 봇 규칙(design '밸런스 목표' 표)으로 바꾸면 좋다.
- 근거: design.md v1.1 R4 · R5 · R5-예고 · R10 ~ R12 · '화면' · '첫 10초' · '손맛' · '바뀐 기록', T-08
- 완료 조건: 코어에 `slopeKind` · `predictLanding` export, R5 새 판정 · R10 줄 배치 동작. 공중 스크린샷(폰 390×844)에 두 점이 색과 함께 보이고 내리막 금빛 띠가 보인다. smoke 통과 · 콘솔 에러 0.
- 결과: **코어 몫 완료** (상태 open — 화면 몫 남음, 아트 style v2 · 밸런스 시뮬 뒤):
  - `src/core/game.js` export 추가: `slopeKind(s, x)` · `predictLanding(s, press) → {x, y, slopeKind, quality, t} | null` · `judgeLanding(s, x, vx, vy, airTime, press) → {quality, slopeKind, angleDiff, th}`(R5 하나뿐인 판정 함수 — `land()` 와 `predictLanding()` 이 같이 쓴다).
  - 공중 물리를 `src/core/physics.js` `airStep(D, updrafts, b, press, dt)` 하나로 뺐다(R1 · R4 airDrag · R12 · maxSpeed). `step` · `predictLanding` · R10 줄 배치가 모두 이것을 쓴다. predictLanding 은 state 를 복사하지 않고 지역 변수로 따라가며, 지형 캐시 `_ki` 도 되돌린다 → state 그대로.
  - R5: `land` 사건 = `{ type:'land', quality, angleDiff, slopeKind, pressed, x }`(완벽이면 `streak` 도). 완벽 = down+누름(sp+perfectBoost) / 보통 = down+뗌 · flat · (up, Δ≤okAngle) (sp×okMul) / 쿵 = min(sp, max(sp×thudMul, thudFloor)) + 피버 끝. 모두 뒤에 R2 · R6 최소/최대. minAirTime 미만은 v1 그대로(경사 성분, 사건 없음). `perfectAngle` 안 씀.
  - 예고 정확 확인(제 손 시뮬): 화면 봇 단순판(지연 0) × seed 20 — 입력을 안 바꾼 착지 2082번 중 quality · x(1 m 안) 일치 2082 (100%). predictLanding 호출 전후 state 같음, 호출 유무로 판 결과 같음(결정성).
  - R10: 구간마다 `zones[i].dustArcs` 개 마루(구간 안, rec.peaks)를 고르게 골라 줄 하나씩. 던지기 = 마루 경사 방향 · `dustArcSpeed` · 뗀 공중 물리(`airStep`, 기둥 안이면 R12 포함) · fixedDt 적분, `dustGap` 초 간격 `dustPerArc` 개. **포물선이 지면 아래로 가거나 아직 안 만든 지형 너머면 거기서 줄을 끊는다**(그래서 줄 길이가 dustPerArc 보다 짧을 수 있다 — 별가루마다 `lineSize` 에 실제 개수). updraft 구간은 줄 절반(내림)을 기류 기둥 마루에. 별가루 필드 `{x, y, taken, zone, line, index, lineSize, peakX}`, line = 구간번호×100+차례. 사건 `dust{x,y,line,index,got,of}`, 줄 다 주우면 `dustLine{line,x,y,count}` 한 번. state.dustLines 수 셈. `dustHeight` · `zones[i].dust` 안 씀.
  - R11 · R12: `spread` 를 '구간 첫 후보부터 같은 칸 간격'(i×n/k)으로 바꿨다(전에는 칸 가운데부터). 후보보다 많이 달라면 후보 수만큼만 — 한 곳 몰림 없음.
  - 지형: `ensureTerrain` 이 max(terrain.lookahead, previewMax × maxSpeed) 앞까지 만든다.
  - **임시값**(data.js 에 아직 없음 — `src/core/pending.js` 에 모아 둠, `DATA.x ?? 임시값`): flatSlope 6 · okMul 0.9 · thudFloor 12 · previewMax 4 · dustArcSpeed 32 · dustPerArc 6 · dustGap 0.2 · zones[].dustArcs [0, 2, 2, 4, 3, 3]. 밸런스팀 → T-16.
  - 화면: 고친 것 없음(land 사건 quality 이름이 그대로라 지금 화면이 그대로 돈다). `node tools/smoke.mjs 2026-12-09-dusk-glider` 폰 · PC 통과, `play.mjs --seconds 30` 에러 없음(artifacts/play/2026-12-09-dusk-glider/phone/03-15s.png).
  - 깨진 QA 테스트 7개 → T-14 에 목록.
  - **화면 몫 완료**(개발, 고치기 루프 1): 1 예고 두 점 · 2 내리막 금 띠 · 3 공중 기울기 · 4 쿵 원인('오르막!') · '눌러!' · 5 금 톡 + 틱 · dustLine 고리 + 아르페지오 · 줄 안 음 오름 · 6 안내문 "누르면 무겁게 · 내리막에 눌러 앉기" · "N초" · 첫 세 공중 ↓ · 7 데모/autopilot = 화면 봇. 모양 · 크기는 T-18 결과. 근거 artifacts/dev/phone/01-z1-air.png · artifacts/dev/phone/04-z3-air.png · artifacts/dev/phone/00-title.png. smoke 폰 · PC 통과, play 60초 폰 · PC 콘솔 에러 0.

## T-13 · REQ · game-designer → balance-analyst · done
- 무엇: design v1.1 의 새 DATA 이름과 '화면 봇' 기준으로 data.js 를 다시 맞춘다(T-09 와 같이 처리해도 된다).
  - **새 이름:** `flatSlope`(도, 6 안팎 출발) · `okMul`(0.85~0.95) · `thudFloor`(minSpeed 보다 분명히 높게) · `previewMax`(초, 3~5) · `dustArcSpeed` · `dustPerArc` · `dustGap`(초) · `zones[i].dustArcs`(구간당 줄 수, 구간 2 부터).
  - **안 쓰는 이름:** `perfectAngle` · `dustHeight` · `zones[i].dust` — 지워도 된다(개발 T-12 가 없는 것을 견디게 한다).
  - **다시 볼 값:** `okAngle`(이제 오르막 스침 용서 폭), `minSpeed` · `thudMul`(쿵 뒤 기어가지 않게), `mires` · `mireLength` · `updrafts`(만남 10초에 한 번), 구간 길이 · 보너스(판정이 바뀌어 구간별 실력 차가 바뀌면).
  - **봇:** bots.mjs 에 '화면 봇' — 지면: 별 아래 경사 'down' 이면 누름 아니면 뗌 / 공중: 뗀 채 두다가 `predictLanding(s,false).quality !== 'perfect'` 이고 `predictLanding(s,true).quality === 'perfect'` 이면 누름, 닿을 때까지 누른 채 / 반응 0.15초(보는 것은 0.15초 전 상태). 잘함 봇은 별가루 줄을 노리게(떠 있을 수 있는 만큼 떼다가 '누르면' 점이 금색인 마지막 순간에 누름).
  - **목표(design '밸런스 목표' 표):** 화면 봇 seed 20판 — 쿵 ≤ 25% · 완벽 ≥ 25% · 불씨 1회 이상 70% 판 이상 · 도달 구간 중앙 ≥ 4 · 판 길이 2~3.5분 · 별가루 ≥ 3개/판 · 쿵 뒤 다음 마루 전 70% 회복이 절반 넘게 · 구간 2+ 별가루 줄 / 구간 3 · 4 수렁 · 기류 10초에 한 번 이상 만남. 잘함 ≥ 화면 봇 점수 2배. 안 누름 · 계속 누름 ≤ 1/3. 예고 정확 100%(입력 안 바꾼 착지). 판 길이 80% 판이 중앙값 ±25%. 15분 안 끝. 화면 봇이 불씨 70% 를 못 맞추면 feverStreak 2 도 된다(T-06 ③).
- 근거: design.md v1.1 'DATA 이름' · '밸런스 목표' · 바뀐 기록, T-06 · T-08 · T-09
- 완료 조건: data.js 에 새 이름이 다 들어가고, balance.md 에 화면 봇 줄이 있는 시뮬 표와 위 목표 대조가 있다. 못 맞춘 목표는 이유와 함께 적는다. 코어가 아직 v1 이면 T-12 코어 부분이 끝난 뒤 시뮬한다.
- 결과: **done** (balance-analyst) — data.js 에 flatSlope 6 · okMul 0.9 · thudFloor 12 · previewMax 4 · dustArcSpeed 40 · dustPerArc 5 · dustGap 0.13 · zones[i].dustArcs 0/3/5/3/6/4 를 넣고 perfectAngle · dustHeight · zones[i].dust 를 지웠다(grep 으로 src/core · team/sim 에서 안 읽음 확인 — QA 테스트 landing.test.mjs:29 · world.test.mjs:213~221 은 아직 읽음, T-14/T-22). 그 밖에 바꾼 값: dustTime 2 → 1, timeBonus 26/22/38/22/50/38 → 22/18/30/18/46/30, 구간 3 mires 4 → 6. 화면 봇 seed 20(`team/sim/run.mjs --seeds 20`): 2:47 (160~171초) · 구간 5 (20판 모두) · 완벽 61% / 보통 22% / 쿵 18% · 불씨 1회+ 100% 판(평균 3.6) · 별가루 16.6개/판 · 쿵 회복 65% · 점수 13757. 잘함 5:47 · 구간 11 · 3.74배. 안 누름 62초 · 0.04배, 계속 누름 117초 · 0.20배. 예고 정확: 8 봇 6,424번 맞음 · 틀림 0. 만남(폰 세로 화면 폭): 별가루 줄 8.7초 · 수렁 8.3초 · 기류 5.9초에 한 번. 목표 표 전부 맞음 — balance.md '목표 대조'. 걸리는 것: 구간 1 쿵 31% (ASK T-25), 화면 봇 반응 0.1초면 구간 5 관문을 넘어 구간 9 · 5분(balance.md '반응 시간을 바꾸면').

## T-14 · REQ · game-designer → qa · done
- 무엇: design v1.1 에서 바뀐 규칙의 테스트를 고치고 더한다.
  - R5: 같은 상태에서 (내리막 + 누름) → perfect · 속력 sp + perfectBoost / (내리막 + 뗌) → ok · 속력 sp × okMul / (평지) → ok / (오르막, Δ ≤ okAngle) → ok / (오르막, Δ > okAngle) → thud · 속력 max(sp × thudMul, thudFloor) 이고 sp 를 넘지 않음 · 피버 꺼짐. `land` 사건에 slopeKind · pressed. `slopeKind` 경계(±flatSlope).
  - R5-예고: 공중 상태에서 `predictLanding(s, p)` 뒤 입력 p 를 바꾸지 않고 step 을 돌리면 실제 land 사건의 quality · x 가 예고와 같다(x 는 fixedDt × 속력 안). predictLanding 이 state 를 바꾸지 않는다(호출 전후 깊은 비교). 지면에서는 null.
  - R10: 별가루가 줄로 놓이고(`line` 번호, 줄당 dustPerArc 개), 그 포물선 위에 있다(마루 · dustArcSpeed · gravity 로 다시 계산해 dustRadius 안). 한 줄을 다 주우면 `dustLine` 한 번.
  - R11 · R12: 구간 3 · 4 에 개수만큼 펼쳐져 있고 서로 겹치지 않는다.
  - v1 테스트 중 `perfectAngle` · `dustHeight` 를 쓰는 것은 고치거나 지운다.
- 근거: design.md v1.1 R5 · R5-예고 · R10 ~ R12 · '규칙 코어 약속'
- 완료 조건: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` 가 v1.1 코어(T-12 뒤)에서 통과하고 qa.md 에 R번호 대조가 있다.
- 결과: **done** (QA v1.1, team/qa.md 'v1.1' 절). `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` → **75개 중 73 통과 · 2 실패** — 둘 다 R10 줄 배치 결함(→ T-19, 줄당 개수는 T-20 답에 따라).
  - 깨진 7개 다시 씀(landing #3 · #5 · #9 · #10 · #12 · #13 → 완벽은 '내리막 + 누름', 쿵은 '오르막 Δ > okAngle', 속력 sp × okMul / min(sp, max(sp × thudMul, thudFloor)) · world #37 → R10 줄 테스트 5개). v1 의 '보통 = 경사 성분' 테스트(#2, 우연히 통과하던 것)도 okMul 로 바꿨다. `perfectAngle` · `dustHeight` 안 씀.
  - 새 테스트: 경사 종류 정의(3 seed 훑기 + ±flatSlope 이분 탐색 경계) · R5 세 갈래 · 완벽은 각과 무관(Δ 2/30/60°) · 평지 누름도 보통 · 스친 오르막 · okAngle ±3° 경계 한 번만 바뀜 · 세 경사 × 누름/뗌 × Δ 1~80° 표 대조 · thudFloor 바닥 / sp 넘지 않음 / minSpeed · maxSpeed 상한 · 피버 중 보통은 feverMinSpeed (landing.test.mjs 22개). R5-예고(preview.test.mjs 8개): seed 12 × 220초 착지 706번 예고와 판정 · x · 걸린 시간 100% 일치(완벽 120 · 보통 154 · 쿵 344 · none 88, 기류 지난 비행 6) · 깊은 비교로 state 안 바뀜 · 매 스텝 불러도 판 결과 같음 · 지면 null · 못 닿으면 null · minAirTime 전 'none' = 실제 사건 없음 · 기류 위 예고 = 실제. R10(world): 포물선 대조(따로 적분, 최대 어긋남 0.058 m) · 서로 다른 마루에 고르게 · updraft 구간 절반은 기둥 마루 · dustLine 한 번(보너스 없음, 덜 주우면 없음). R11 · R12: 골/마루 가운데 · 구간 첫 골부터 · 고르게 · 겹침 없음 · 수렁 가운데는 평지.
  - 새 DATA 값은 helpers.mjs `V(key)` = `DATA[key] ?? pending.js 값`(pending.js 가 지워져도 안 깨짐). 지금 data.js 에 다 들어와 있어 data.js 값을 쓴다.
- 개발 메모(T-12 코어 몫 뒤, 고치지 않음): 지금 `node --test` 46 통과 · 7 실패. 실패 = landing.test #3 'Δ ≤ perfectAngle → 완벽' · #5 'Δ > okAngle → 쿵 속력 × thudMul'(이제 max(·, thudFloor)) · #9 '판정 순서가 각도에 단조롭다' · #10 · #12 · #13 R6 피버(완벽을 각도로 만들던 것 — 이제 내리막+누름) / world.test #37 'zones[i].dust 개 · dustHeight 높이'(이제 줄). 참고: 줄은 포물선이 땅에 닿으면 끊겨 `dustPerArc` 보다 짧을 수 있다 — 줄당 개수는 별가루의 `lineSize` 로 보면 된다. 포물선 다시 계산은 `airStep`(src/core/physics.js, fixedDt 적분 · airDrag 포함)과 같게 하면 오차 0. 판정 함수 `judgeLanding` 도 export 했다.

## T-15 · REQ · game-designer → art-director · done
- 무엇: design v1.1 에 새로 생긴 그림 요소의 모양 · 색을 style.md 에 정해 달라(T-11 과 같이 처리해도 된다).
  - 착지 예고 두 점: 누르면 = 속 찬 점, 떼면 = 빈 고리, 별 → 떼면 점 옅은 점선. 색 세 가지(완벽 금 · 보통 흰 · 쿵 빨강)가 노을 S1~S5 · 밤 팔레트 모두에서 지형 · 하늘과 구별되게. 색약 대비로 모양 차이도(예: 금 = 아래 화살촉 · 빨강 = X).
  - 내리막 윤곽선 금빛 띠(지금 금빛 림과 겹치지 않게 — 림을 오르막 색으로 바꿀지 등).
  - 쿵 때 오르막 빨강 번쩍 · '오르막!' / '눌러!' 글자 모양.
  - 별가루 '줄'(포물선) 모양 — 줄이 하나로 읽히게(옅은 이음선 등), dustLine 빛 고리.
- 근거: design.md v1.1 '화면' · '손맛' · R5-예고 · R10
- 완료 조건: style.md 에 위 항목이 크기(px, 폰 390×844 기준) · 색 값과 함께 있다.
- 결과: style.md v2 에 적었다.
  - 예고 두 점('착지 예고' 절): 누르면 = 속 찬 원 r 8px + 잉크 2px, 떼면 = 빈 고리 r 10px 선 3px + 안팎 잉크 1.5px. 판정색 금 `#ffd27a` · 흰 `#fff8ec` · 빨강 `#ff4d6a`, 색약용 안 무늬 ▼ · ─ · X(잉크). 'none' 은 흰 α 0.4. 겹치면 고리 +4px. 궤적 점선 r 1.5px · 10px 간격 · `#fff8ec` α 0.45→0.2. 금 전환 톡 160ms + 금 고리 250ms. 화면 밖이면 오른쪽 가장자리 16px 안 + → 꺾쇠. 밤 팔레트에서는 그리지 않음(끝난 뒤). 대비: 언덕과 4.9~14:1, 하늘과는 잉크 외곽 13:1.
  - 경사 띠: v1 금빛 림을 없애고 slopeKind 로 — 내리막 = 금 두 줄(4px + 틈 3 + 1.5px, 빛무리 8px), 평지 = `#d9c4d6` 한 줄 2.5px, 오르막 = `#8a6a78` 한 줄 2.5px. 금 = 내리막뿐.
  - 별 기울기: 화면 경사 atan(yExag·slope) 로 150ms, ±60°.
  - 쿵: 착지~다음 마루 오르막에 `#ff4d6a` 6px 띠 + 아래 40px α 0.35 그라데이션 500ms, '쿵' 대신 "오르막!" 22px + ↗ 기호, 950ms. '눌러!' 18px + 작은 금 ▼ 점 기호, 700ms, 3초에 한 번.
  - 별가루 줄: 점선 이음선 `#7ff0ff` α 0.4 흐름, 주운 자리 빈 고리 자국 + 마디 밝아짐, 놓치면 흐려짐. 줄 완성 = 고리 0→70px 450ms + 이음선 번쩍 + "줄 완성" 18px + 소리.
  - 개발 할 일: T-18.

## T-16 · REQ · developer → balance-analyst · done
- 무엇: T-12 코어 몫이 data.js 에 없는 v1.1 이름을 임시값으로 읽는다(`src/core/pending.js`). data.js 에 옮겨 맞춰 달라. 넣으면 코어가 코드 수정 없이 data.js 값을 쓴다.
  - flatSlope 6 · okMul 0.9 · thudFloor 12 · previewMax 4 · dustArcSpeed 32 · dustPerArc 6 · dustGap 0.2 · zones[i].dustArcs [0, 2, 2, 4, 3, 3](배열 번호 순).
  - 주의: 별가루 줄은 마루에서 수평(마루 경사 0)으로 던진다. 포물선 곡률 gravity/dustArcSpeed² 가 마루 곡률보다 크면 첫 점부터 땅속이라 줄이 0개가 된다 — longslope(amp 9 · wave 120) 에서 dustArcSpeed 약 27 이하면 그렇다. 줄은 땅에 닿는 곳에서 끊긴다(lineSize).
  - 안 쓰는 이름: perfectAngle · dustHeight · zones[i].dust (지워도 코어는 괜찮다).
- 근거: T-12 결과, design.md v1.1 'DATA 이름'
- 완료 조건: data.js 에 위 이름이 다 있고, 다 옮겨지면 개발이 pending.js 를 지운다.
- 결과: **done** (balance-analyst) — pending.js 의 8개 이름이 모두 data.js 에 있다(flatSlope 6 · okMul 0.9 · thudFloor 12 · previewMax 4 그대로, dustArcSpeed 32 → 40 · dustPerArc 6 → 5 · dustGap 0.2 → 0.13 · dustArcs 0/2/2/4/3/3 → 0/3/5/3/6/4). 줄 바꾼 까닭: 32 · 0.2 · 6 에선 구간 2 줄의 42% 가 0알, 구간 3 줄 100% 가 끊겼다 → 지금 값은 지금 코어로 seed 1000+37i 60개 · 구간 1~9 의 1980줄 모두 5알(team/sim/lines.mjs). 개발이 pending.js 를 지워도 된다(v1.2 R10 이름 4개도 data.js 에 있음 — T-21).

## T-17 · REQ · art-director → developer · done
- 무엇: style.md v2 의 구도 · 구간 모양 · 수렁/기류/별가루 크기를 화면에 넣는다(T-04 · T-11 · T-10 ③ 해결 몫).
  1. 카메라('카메라' 절): 그림 전용 `yExag`(폰 2.0 · PC 1.4 — 위치에만 곱하고 원 · 글자 · 입자 크기에는 안 곱함, 기울기 그림은 화면 경사 atan(yExag·slope)). 기본 줌 z0 = clamp(min(0.22H/(hv·yExag), capW·W/wave), floorW·W/wave) — hv = 2·amp, cliff 는 amp·(1+terrain.cliffDrop). 폰 capW 1.45 · floorW 0.75, PC 0.60 · 0.30. 세로 기준 = 별 x ±0.5 wave 지면 평균(16 샘플)을 폰 63% · PC 70% 에 두고 k=5/s 로 따라감. 별 x 폰 24%. 공중 줌아웃은 높이를 화면 px(yExag 포함)로. `CAM.waveFracPhone` · `groundAtPhone` 대체.
  2. 시간 팔레트: `SKY[].dune` 새 값 5개, `deep = mix(dune, #0e0a12, 0.6)` 을 몸통 그라데이션 끝으로. 앞 언덕 색 · 무늬는 돌탑 x 경계로 자리 전환(24px 이음).
  3. '구간별 모양': 땅 속 무늬 5종(표면 아래 12px ~ 화면 맨 아래, α 0.55→0.25), 먼 소품 5종(far2 위, 화면 폭마다 1~2개), 하늘 소품 5종. mix 는 S3~S5 것을 돌려 씀.
  4. 수렁(웅덩이 14px · 윤기 줄 · 안개 30px · 거품 3~6px · 양 끝 갈대 3개씩, 돌 2개는 뺌), 기류(채움 α 0.24 · 가장자리 흐르는 점선 · 위 꺾쇠 5개 · 분출구 타원 · 기둥 안 별 빛무리 맥박), 별가루(반지름 폰 9 · PC 13px, 빛무리 2.4배).
  5. 해 y 가 폰 23% 위로 가지 않게. 쿵 뒤 느린 달리기에도 모래 꼬리 80ms 마다(T-10 ② 보조).
- 근거: style.md v2 '카메라' · '시간 팔레트' · '구간별 모양' · '오브젝트별'. 지금 화면: artifacts/play/2026-12-09-dusk-glider/phone/06-30s.png(언덕 높이 화면 7%, 아래 30% 무늬 없는 검정) · playtester/newbie-phone/13-76s-z3.png 대 playtester/good-phone/27-216s-z7.png(구간 3 · 7 이 같은 땅) · playtester/good-phone/11-88s-z4.png(기류가 희미한 선).
- 완료 조건: 폰 390×844 play 스크린샷에서 (1) 구간 1 · 2 · 5 골~마루가 화면 높이 18% 이상, 무늬 없는 땅이 없음 (2) 구간 1 · 3 · 5 스크린샷을 땅 색 · 무늬 · 먼 소품만으로 구별 (3) 구간 3 수렁 · 구간 4 기류 · 구간 2+ 별가루가 각 구간 스크린샷에 하나 이상 또렷함. smoke 통과 · 콘솔 에러 0. 아트가 스크린샷 리뷰로 다시 본다.
- 결과: src/main.js 카메라(yExag · z0 · 중심선 16점 평균 k=5/s · 별 x 24% · 별 22% 위로 안 가게 기준선 80% 까지 → 그다음 줌아웃 · 공중 줌아웃은 화면 px 높이), src/look.js SKY v2 dune 5색 · deep = mix(dune, #0e0a12, 0.6), src/world.js 앞 언덕은 돌탑 x 에서 자리로 색 · 무늬 전환(24px 이음), 땅 속 무늬 5종(표면 아래 12px ~ 맨 아래, α 0.55→0.25), 먼 소품 5종(처음 보인 자리의 구간으로), 하늘 소품 5종(단계 전환 때 시간으로 섞음), 수렁(T-24 로 다시 그림) · 기류(채움 α 0.24 · 흐르는 점선 가장자리 · 꺾쇠 5개 · 분출구 타원 · 별 빛무리 #bff4ff 맥박) · 별가루(폰 9 · PC 13px, 빛무리 2.4배), 해 y 폰 23% 아래, 느린 모래 꼬리 80ms. 파티클도 세로 배율(yExag) 따로(fx.js burst k={x,y}). 측정 · 바꾼 값은 T-10 ③ 결과. 근거 artifacts/dev/phone/01-z1-air.png · artifacts/dev/phone/04-z3-ground.png · artifacts/dev/phone/05-z4-air.png · artifacts/dev/phone/06-z5-ground.png (1 · 3 · 5 가 땅 색 · 무늬 · 소품으로 갈린다: 물결 자국 · 갈색 / 기포 화석 · 이끼 초록 · 마른 나무 / 벽돌 지층 · 청회색 · 아치 바위), PC artifacts/dev/pc/.

## T-18 · REQ · art-director → developer · done
- 무엇: style.md v2 의 v1.1 새 그림(T-15)을 T-12 화면 몫과 함께 넣는다. T-12 화면 1~6 의 '모양 · 색 · 크기' 는 이 표를 따른다.
  1. 착지 예고 두 점('착지 예고' 절): 누르면 = 속 찬 원 r 8px(PC 11) + 잉크 2px, 떼면 = 빈 고리 r 10px(PC 14) 선 3px + 안팎 잉크 1.5px, 중심은 윤곽선 위 3px. 판정색 `QUALITY` = 금 `#ffd27a` · 흰 `#fff8ec` · 빨강 `#ff4d6a`, 안 무늬 ▼ · ─ · X (잉크), none = 흰 α 0.4 무늬 없음. 겹치면 고리 +4px. 궤적 점선(예고 계산 중 0.1초마다 모은 위치, r 1.5px · 10px 간격 · α 0.45→0.2). 금 전환 톡(160ms easeOutBack 1→1.45→1 + 금 고리 250ms) + '틱'. 화면 밖이면 오른쪽 가장자리 16px 안 + → 꺾쇠. 시작 화면 데모도 그림.
  2. 경사 띠: v1 금빛 림을 없애고 `SLOPE_RIM` — 내리막 금 두 줄(4px + 틈 3px + 1.5px, 하늘 쪽 빛무리 8px α 0.35), 평지 `#d9c4d6` 2.5px, 오르막 `#8a6a78` 2.5px, 종류 경계 8px 섞기. 수렁 칸은 띠 대신 수렁.
  3. 공중 누름 기울기: '누르면' 점 화면 경사각으로 150ms easeOutQuad, ±60°, 떼면 200ms 복귀, 누르는 동안 꼬리 처짐.
  4. 쿵: 착지 x ~ 다음 마루(최대 화면 폭 60%) 오르막 윤곽에 `#ff4d6a` 6px + 아래 40px α 0.35 그라데이션, 80ms 켜짐 · 420ms 페이드. '쿵' 글자 대신 "오르막!" 22px 굵게 `#ff4d6a` + 잉크 4px + 왼쪽 ↗ 기호, 착지점 위 56px, 0.7→1.15→1(200ms) · 유지 500 · 페이드 250. 내리막+뗌 보통은 "눌러!" 18px `#fff8ec` + 잉크 4px + 왼쪽 작은 금 ▼ 점(r 6px), 위 44px, 700ms, 3초 안 반복 생략.
  5. 별가루 줄: 같은 `line` 중심끼리 점선 이음선(`#7ff0ff` α 0.4, 2px, 4·6, 30px/s 흐름), 주운 자리 빈 고리 자국(r 9px α 0.35) + 앞 마디 `#e8fbff` α 0.85, 놓치면 남은 것 α 0.5. `dustLine` = 고리 `#7ff0ff` 4px 0→70px 450ms + 이음선 번쩍 400ms + 자국 40ms 간격 반짝 사라짐 + "줄 완성" 18px `#7ff0ff` + 잉크 4px + 아르페지오(E6 · G6 · B6 · E7), 줄 안 '찡' 반음 2개씩 오름.
  6. 시작 안내 "누르면 무겁게 · 내리막에 눌러 앉기" 16px 잉크 알약(맥박 원 아래 16px, 폰 · PC), 해 막대 숫자 "38초", 첫 세 공중 ↓ 셰브론(22px, '누르면' 점 위 18px, 400ms 깜빡).
  7. 끝 패널은 T-07 (불투명 `#1d1030` + 어둠 막) 그대로.
- 근거: style.md v2 '착지 예고 두 점' · '앞 언덕 경사 띠' · '이펙트' · '소리 느낌' · '시작 화면' · '끝 화면', design.md v1.1 R4 · R5-예고 · R10 · '화면' · '손맛', T-15.
- 완료 조건: 폰 390×844 공중 스크린샷에 두 점이 모양(속 찬/빈) · 색 · 안 무늬와 함께 보이고, 내리막만 금 두 줄이다. 쿵 순간 스크린샷에 빨간 오르막 + '오르막!' 이 보인다. 별가루 줄이 이음선으로 한 줄로 읽힌다. smoke 통과 · 콘솔 에러 0.
- 결과: ① 예고 두 점 = 코어 `predictLanding(s, true/false)` 결과를 그대로 그림(화면 계산 없음, 매 프레임). 누르면 속 찬 원 r 8/11 + 잉크 2, 떼면 고리 r 10/14 선 3/4 + 안팎 잉크, 안 무늬 ▼ · ─ · X, none 은 흰 α 0.4, 겹치면 고리 +4, 중심 윤곽 위 3px. 궤적 점선은 코어 `airStep` 으로 0.1초마다 모은 위치(10px 간격, α 0.45→0.2). 금 전환 = 160ms 톡 + 금 고리 250ms + 2400Hz 틱(200ms 안 한 번). 화면 밖이면 오른쪽 16px 안 + → 꺾쇠. 시작 데모 · autopilot 은 화면 봇 규칙으로 바꿨고 두 점도 그린다. ② 경사 띠 SLOPE_RIM(내리막 금 두 줄 + 하늘 쪽 빛무리 8px, 평지 · 오르막 한 줄), 화면 법선 방향으로 띠를 그려 가파른 곳에서도 두께 같음(8px 섞기는 이음 점 겹침으로 대신). 수렁 부분은 T-24. ③ 공중 누름 기울기 150ms / 풀림 200ms · ±60° · 꼬리 처짐 4px/개. ④ 오르막 번쩍 + "오르막!" · "눌러!"(T-10 ①). ⑤ 별가루 줄 이음선(흐르는 점선 · 주운 자리 빈 고리 · 앞 마디 밝게 · 놓치면 α 0.5), dustLine 고리 0→70px + 줄 번쩍 + 자국 40ms 반짝 + "줄 완성" + 아르페지오, 줄 안 '찡' 반음 2개씩. ⑥ 시작 안내 "누르면 무겁게 · 내리막에 눌러 앉기"(알약 32, 맥박 원 아래 16px), "38초", 첫 세 공중 ↓ 셰브론. ⑦ T-07. 근거 artifacts/dev/phone/00-title.png · artifacts/dev/phone/01-z1-air.png(두 점 · 궤적) · artifacts/dev/phone/04-z3-air.png(금 ▼ 점) · artifacts/dev/phone/06-z5-ground.png(흰 ─ 점 · 빨강 X 고리) · artifacts/dev/phone/02-z1-thud.png · artifacts/dev/phone/04-z3-mire-b.png(줄 완성).

## T-19 · BUG · qa → developer · done
- 무엇: R10 — 구간마다 별가루 줄이 `zones[i].dustArcs` 개가 아니다. 포물선 첫 점이 땅속이면 줄이 통째로 사라진다. 구간 2(longslope, R9 '첫 별가루 줄')에서 특히 심하다: seed 1~20 중 줄 2개 9판 · 1개 9판 · **0개 2판**(seed 101 · 2 는 0개 — 첫 줄을 아예 못 본다).
- 재현: `createGame(101, DATA)` → 내리막 누름 봇으로 해 고정, x 3600 까지 달리며 `s.dust` 를 모은다 → line 200번대(구간 2)가 하나도 없다. seed 81 · 3 은 1개.
- 근거: 테스트 `R10: 구간마다 별가루 줄이 dustArcs 개 (구간 1~8, seed 101)` (world.test.mjs) — "구간 2 (longslope) 줄 수 0 !== 2". design R10 "dustArcs 개의 마루를 고르게 골라 줄 하나씩 놓는다".
- 완료 조건: seed 1~20 모두 구간 1~8 의 줄 수 = dustArcs, 위 테스트 통과. (고치는 길은 개발이 고른다 — 줄이 땅에 안 묻히는 마루만 후보로 고르기 등. 숫자로 풀 일이면 balance-analyst 에 T 를 넘겨 dustArcSpeed 를 맞춘다. T-16 메모의 '27 이하면 0개' 는 32 에서도 일어난다.)
- 기획 덧붙임(design v1.2 R10, T-20 답): 고치는 길을 규칙으로 정했다. `src/core/terrain.js` `dustLine` · 마루 고르기를 이렇게 바꿔 달라.
  1. 던지는 점 y = `groundY(마루 x) + DATA.dustLaunchLift`, 각 = atan(마루 경사) + `DATA.dustLaunchTilt`(도 → 라디안), 속력 `dustArcSpeed`. 물리는 지금처럼 `airStep`(뗌).
  2. 점 i(i·dustGap 초)는 `y − groundY(x) ≥ DATA.dustClear` 일 때만 놓는다. 처음 아닌 점 또는 `x ≥ 만든 지형 끝` 에서 끊는다(뒤는 놓지 않음).
  3. 놓은 수 < `DATA.dustMinPerLine` 이면 그 마루를 버리고, 안 쓴 후보 중 바로 다음(없으면 바로 앞) 마루로 다시 던진다. 후보가 다 떨어질 때만 줄 수가 모자란다. updraft 구간의 기둥 마루도 기둥 마루끼리 같은 방식.
  4. 새 이름은 data.js 에 들어오기 전까지 `pending.js` 임시값으로(제안: dustLaunchLift 1 · dustLaunchTilt 5 · dustClear 2 · dustMinPerLine 3) — 밸런스 T-21.
  5. R11 확인: 칸 안에 **착지**해 지면이 되는 경우에도 `mireEnter` 가 한 번 나는지 본다(안 나면 고친다). 수렁 안 판정은 지금처럼 경사 종류대로 그대로 둔다.
- 결과: src/core/terrain.js — `throwLine` (던지는 점 = 마루 지면 + dustLaunchLift, 각 = 마루 경사 + dustLaunchTilt, airStep 뗌, 지면 위 dustClear 미만인 첫 점 · 만든 지형 끝에서 끊음) + `pickLines` (고르게 고른 마루가 dustMinPerLine 보다 짧으면 버리고 안 쓴 후보 중 바로 다음 → 없으면 바로 앞). updraft 구간은 기둥 마루끼리 따로 같은 규칙. src/core/pending.js 를 지우고 game.js · terrain.js 가 DATA 만 읽는다. 확인(team/scratch/r10check.mjs): seed 1~20 · 구간 1~8 에서 줄 수 ≠ dustArcs 0건, 줄 660개 중 dustMinPerLine 미만 0. R11: 칸 안 착지 79번 모두 mireEnter 가 났다(착지 다음 걸음의 지면 분기에서 나기 때문 — 고칠 것 없음). `node --test` 75개 중 74 통과, 실패 1개 = 'R10: 별가루는 마루에서 dustArcSpeed · 마루 경사 방향 · gravity 로 던진 포물선 위…'(v1.1 기대값 — QA T-22 몫).

## T-20 · ASK · qa → game-designer · done
- 무엇: 두 가지 규칙 문장이 지금 구현 · 데이터와 맞지 않는다. 어느 쪽이 맞나?
  1. R10 "포물선 위에 dustPerArc 개를 놓는다" — 코어는 포물선이 땅에 닿으면 줄을 끊는다(data.js 주석도 그렇게 적음). seed 101 구간 1~8 줄 18개 중 4개가 4~5개짜리, seed 1~20 구간 1~5 에서 약 35%가 짧다. (a) 짧아도 된다면 R10 에 '땅에 닿으면 거기서 끊긴다'를 적어 달라 — QA 는 테스트를 '≤ dustPerArc · 끊긴 자리 다음 점은 땅속'으로 바꾼다. (b) 아니면 늘 dustPerArc 개가 되게 마루 고르기를 바꾸라(→ T-19 와 같이 개발).
  2. R11 "수렁은 골 바닥(평지)이라 그 위 착지 예고는 '보통'으로 보인다" — mireLength 30 m 가 골(wave 50) 폭의 대부분을 덮어서, seed 101 수렁 4칸 폭 중 평지는 약 14% 뿐(내리막 44% · 오르막 42%). 수렁 내리막에 눌러 닿으면 '완벽', 오르막이면 '쿵' 이 된다. 테스트는 '수렁 가운데가 평지' 만 본다. 문장을 고칠지, mireLength 를 줄일지(밸런스) 정해 달라.
- 근거: world.test.mjs `R10: 줄마다 별가루 dustPerArc 개 …` 실패(4/18), 손 측정(수렁 칸을 0.5 m 간격 경사 종류 셈). design.md v1.1 R10 · R11.
- 완료 조건: design.md R10 · R11 문장이 구현과 같아지거나, 바뀌어야 할 팀에 티켓이 넘어감.
- 결과: **done** — design v1.2 R10 · R11 을 고쳤다.
  1. **(a) 짧은 줄 허용 + 줄이 없어지지 않게.** 줄은 지면 위 `DATA.dustClear` m 이상인 점만 놓고, 처음 아닌 점(또는 만들지 않은 지형 너머)에서 끊는다 → `lineSize` 는 `DATA.dustMinPerLine` ~ `dustPerArc`. 다 주우면 `dustLine`(짧아도 같음). 던지는 점 = 마루 위 `DATA.dustLaunchLift` m, 방향 = 마루 경사 + `DATA.dustLaunchTilt`°. `dustMinPerLine` 보다 짧은 마루는 버리고 안 쓴 다음(없으면 앞) 후보 마루로 바꿔 구간 줄 수 = `dustArcs` 를 지킨다. 개발 → T-19 덧붙임, 숫자 → T-21, 테스트 → T-22.
  2. **문장을 구현에 맞춘다(지형은 안 깎음).** '골 바닥(평지)이라 보통' 을 뺐다. 수렁은 지형 경사를 바꾸지 않는 늪이고, 칸 안 착지 · 예고는 경사 종류대로(내리막+누름 완벽, 오르막 쿵), 수렁은 속력만 깎는다(판정 뒤 지면으로 칸 안이면 감속). `mireEnter` 는 칸 안 착지 포함 첫 진입 한 번. 지금 코어 동작 그대로라 코어 수정은 없다(mireEnter 가 칸 안 착지에도 나는지만 확인 — T-19 덧붙임). mireLength 는 그대로 둬도 된다. 수렁 위 경사 띠 → 아트 T-23. 테스트 → T-22.

## T-21 · REQ · game-designer → balance-analyst · done
- 무엇: design v1.2 R10 의 새 DATA 이름 4개를 data.js 에 넣고 맞춘다(T-16 과 같이 처리해도 된다).
  - `dustLaunchLift`(m, 1 안팎, `dustRadius` 보다 작게 — 마루에서 실제로 뜬 별이 첫 점을 지나가게) · `dustLaunchTilt`(도, 3~8) · `dustClear`(m, `dustRadius` 이상 — 굴러가며 줍지 못하게) · `dustMinPerLine`(개, 3 안팎).
  - data.js 주석 '땅에 닿는 곳에서 줄이 끊긴다' 를 v1.2 문장(지면 위 dustClear 미만에서 끊김, 최소 dustMinPerLine)으로 맞춘다.
- 근거: design v1.2 R10 · 'DATA 이름' · 바뀐 기록, T-19 · T-20
- 완료 조건: seed 1~20 · 구간 1~8 에서 줄 수 = `dustArcs`(후보 부족 0번), 줄 길이 분포(min · 중앙 · dustPerArc 인 비율)를 balance.md 에 적는다. 화면 봇 별가루 ≥ 3개/판 · 잘함 봇 줄 완성(dustLine) 1회 이상/판 을 다시 확인한다.
- 결과: (balance-analyst, 일부) data.js 에 dustLaunchLift 1.5 · dustLaunchTilt 6 · dustClear 2 · dustMinPerLine 3 을 넣고 주석을 v1.2 문장으로 고쳤다. 코어(T-19)가 아직 안 읽어서 design v1.2 R10 놓기 규칙을 team/sim/lines12.mjs 모형(코어 airStep · groundY)으로 골랐다: 기획 제안 1 · 5 는 seed 1~20 · 구간 1~8 에서 줄 수 모자란 구간 22개(seed 마다 한 곳), lift 1.5 · tilt 6 은 0개 · 여유 마루 최소 5 · 줄 길이 최소 3 · 중앙 5 · 다 찬 비율 83% (seed 1~60 · 구간 1~9 도 0). **열어 둠:** T-19 코어가 들어오면 실제 코어로 줄 수 · 길이 분포 · 화면 봇 별가루 ≥ 3 · 잘함 dustLine ≥ 1 을 다시 재고(dustClear 2 로 땅을 기며 줍던 별가루가 없어져 판 길이가 바뀔 수 있다) dustTime · timeBonus 를 다시 맞춘다. (지금 코어 기준: 잘함 dustLine 1.6/판 · 화면 별가루 16.6/판.)
- 결과 (balance-analyst, 다시 잼 — T-31 과 같이): **done(한 가지 못 맞춤).** 실제 코어(T-19)로 `team/sim/lines.mjs` — seed 20 · 구간 1~8 줄 500/500 · 줄 수 < dustArcs 0곳 · 줄 길이 최소 5 · 중앙 5 · 다 찬 비율 100% (seed 60 · 구간 1~9 도 1740/1740 · 0곳). 화면 봇 별가루 48.3개/판(≥ 3 맞음). **잘함(계산) 봇 줄 완성 0.2/판 — ≥ 1 못 맞춤**: diveMul 3.5 에서는 1.25/판이었고 v1.3 diveMul 10 에서 떨어졌다(balance.md 'v1.3 시뮬' · 기획팀에게 3, ASK T-34). dustTime 1 · timeBonus 는 T-31 에서 다시 맞췄다. dustLaunchLift 1.5 · dustLaunchTilt 6 · dustClear 2 · dustMinPerLine 3 그대로.

## T-22 · REQ · game-designer → qa · done
- 무엇: design v1.2 R10 · R11 에 맞춰 테스트를 고친다(T-19 코어 수정 뒤).
  - R10: (1) 구간 1~8 · seed 1~20 줄 수 = `dustArcs`. (2) 줄마다 `dustMinPerLine ≤ lineSize ≤ dustPerArc`, 모든 별가루 `y − groundY(x) ≥ dustClear`. (3) 포물선 대조: (peakX, groundY(peakX) + dustLaunchLift) 에서 atan(경사)+dustLaunchTilt 각 · dustArcSpeed 로 `airStep`(뗌) 을 따라가 i·dustGap 초 점과 dustRadius 안. (4) `lineSize < dustPerArc` 인 줄은 다음 점(lineSize+1 번째)이 dustClear 미만이거나 만든 지형 너머. (5) 짧은 줄도 lineSize 개를 다 주우면 `dustLine` 한 번.
  - R11: '수렁 가운데는 평지' 테스트를 '수렁 칸 안 착지 판정 = 그 x 의 경사 종류 판정(R5)과 같다'(칸 안 내리막+누름 → perfect, 오르막 Δ > okAngle → thud) 로 바꾼다. 칸 안 착지에도 `mireEnter` 한 번, 착지 뒤 지면이면 mireDrag 감속.
- 근거: design v1.2 R10 · R11, T-20 답
- 완료 조건: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` 통과, qa.md 에 v1.2 R10 · R11 대조.
- 결과: **done** (QA 라운드 2). 새 파일 `team/tests/r10r11-v12.test.mjs` 11개 + world.test.mjs 정리. 기대값은 design v1.2 R10 · R11 문장 + data.js 에서만, 포물선은 테스트가 따로 적분.
  - R10 (1) seed 1~20 · 구간 1~8 줄 수 = dustArcs (580줄, 마루 x 로 구간 가름) · 줄 마루 = 지형 극대 · 한 마루 한 줄 · 구간 경계 아님. (2) `dustMinPerLine ≤ lineSize ≤ dustPerArc` · 별가루 수 = lineSize · index 0..n−1 · 모든 별가루 `y − groundY(x) ≥ dustClear`(최저 2.066 m). (3) (peakX, groundY+dustLaunchLift) 에서 atan(마루 경사)+dustLaunchTilt · dustArcSpeed 로 뗀 공중 물리(R1 · R4 · R12 · maxSpeed) 적분 → i 번째 = (i+1)·dustGap 초 자리와 dustRadius 안(최대 0.27 m). (4) 짧은 줄은 lineSize+1 번째 점이 dustClear 미만이거나 만든 지형 너머. (5) 짧은 줄 3~11개짜리 6줄을 다 주우면 마지막에만 dustLine · 보너스 없음, 하나 빼면 없음. updraft 구간 기둥 마루 = 줄 수의 절반(내림) 정확히.
  - **주의:** 지금 data.js 값으로는 seed 1~20 의 580줄이 **모두 5개(다 참)** 라 끊김 · 짧은 줄이 실제로 안 생긴다. 그래서 (4) · (5) · 마루 바꾸기는 `{...DATA, dustPerArc: 12}` 판(seed 1~6, 174줄 중 59줄이 6~11개로 끊김)으로도 돌린다 — 이 판에서도 줄 수 = dustArcs, dustMinPerLine 미만 0.
  - R11: world 의 '수렁 가운데는 평지' 줄을 뺐다(골 바닥 가운데 · 첫 골부터 고르게는 남김). 새 테스트: 수렁 칸 안 착지 6경우(내리막 누름 → perfect · 내리막 뗌 → ok · 오르막 Δ okAngle+15 누름/뗌 → thud · 오르막 Δ okAngle−15 → ok · 평지 → ok) 판정 = R5 표, 사건 slopeKind = 닿은 x 종류, 같은 자리에서 수렁을 지운 판과 판정 · angleDiff 같음. 칸 안 착지에 mireEnter 한 번(착지 스텝 또는 다음 지면 스텝), 착지 스텝 속력 비 ∈ [1−mireDrag·dt, 1], 그 뒤 매 스텝 (sp − g·sinθ·dt)(1 − mireDrag·dt) — 완벽 가속 뒤에도, 다시 안 남.
  - helpers.mjs 의 pending.js 읽기를 지웠다 — `V(key)` · `dustArcsOf` 는 data.js 만 읽고 없으면 실패.
  - `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` → 84개 중 84 통과.

## T-23 · REQ · game-designer → art-director · done
- 무엇: design v1.2 R11 — 수렁은 지형 경사를 바꾸지 않고, 칸 안 착지도 경사 종류대로 판정된다(내리막+누름 완벽 · 오르막 쿵). 그런데 style.md v2(T-18 ②)는 '수렁 칸은 띠 대신 수렁' 이라 수렁 위에서 경사 띠가 사라져 판정이 안 읽힌다. 수렁 그림 위(또는 웅덩이 윤곽)에 경사 종류(내리막 금 · 평지 · 오르막)가 보이게 정해 달라 — 예: 웅덩이 표면선을 경사 띠 색으로, 금 두 줄은 수렁 위에서도 유지하고 α 만 낮추기.
- 근거: design v1.2 R11 · R5, T-20 ②(수렁 칸의 86% 가 내리막 · 오르막)
- 완료 조건: style.md 수렁 절에 수렁 위 경사 띠 규칙(색 · 두께 · α)이 있고, 개발 티켓으로 넘어간다.
- 결과: **done** — style.md v2.1. 수렁 칸에서도 경사 띠를 같은 모양 · 색으로 그린다(금 α 0.95, 평지 · 오르막 α 1). 수렁은 띠 아래 웅덩이(폰 20 · PC 24px로 키움, 윤기 줄은 표면 아래 13 · 16px)와 띠 위 톱니(표면 위로 5 · 6px) · 거품(표면 위 4px 출발) · 갈대 · 안개로 읽힌다. 오르막 `#8a6a78` ↔ 수렁 `#9a5a88` 이 1.05:1 이라 수렁 칸만 띠 아래 잉크 받침 1.5 · 2px(→ 오르막 3.8:1). 층 순서 10단은 style.md '수렁' 절. 개발 → T-24.

## T-24 · REQ · art-director → developer · done
- 무엇: style.md v2.1 '수렁' 층 순서대로 수렁 칸을 다시 그린다(T-18 ② 의 '수렁 칸은 띠 대신 수렁' 을 대신함).
  1. 수렁 칸에서도 경사 띠(`SLOPE_RIM`, 두께 · 8px 섞기 그대로)를 그린다. 내리막 금 α 0.95, 빛무리 8px α 0.35 그대로.
  2. 그리기 순서: 웅덩이 띠(표면→몸 쪽 폰 20 · PC 24px, `#9a5a88`→`#5a2e4a`) → 윤기 줄(표면 아래 13 · 16px) → 안개 → 톱니(표면 **위로** 5 · 6px, 간격 12) → 잉크 윤곽 2 · 3px → 잉크 받침(띠 바로 아래 1.5 · 2px, 내리막은 두 줄 사이 틈 3px 도 잉크) → 경사 띠 → 거품(표면 위 4px 출발) → 갈대.
  3. 칸 경계에서 웅덩이 · 잉크 받침만 8px 에 걸쳐 α 로 사라지고, 경사 띠는 끊기지 않는다.
- 근거: style.md v2.1 '수렁' · '대비 검사', design v1.2 R11, T-23.
- 완료 조건: 폰 390×844 구간 3 스크린샷에서 수렁 칸 안 내리막은 금 두 줄, 오르막은 자두 회색 한 줄이 잉크에 감싸여 보이고, 그 아래 보라 웅덩이 · 위 톱니로 수렁임이 함께 읽힌다. smoke 통과 · 콘솔 에러 0. 아트가 스크린샷 리뷰로 다시 본다.
- 결과: src/world.js 수렁을 앞 언덕 그리기 안으로 옮겼다. 순서: 웅덩이(표면 → 몸 쪽 20/24px, #9a5a88→#5a2e4a) → 윤기 줄(13/16px) → 안개 → 톱니(표면 위 5/6px, 간격 12) → 잉크 받침(경사 띠 폭 + 1.5/2px, 내리막은 두 줄 사이 틈도 잉크) → 경사 띠(칸 안에서도 끊기지 않음) → 잉크 윤곽(폰 2 · PC 3px) → (언덕 뒤) 거품(표면 위 4px 출발) → 갈대. 웅덩이 · 잉크 받침은 칸 양끝 8px 에서 α 로 사라진다. 근거 artifacts/dev/phone/04-z3-mire-a.png · artifacts/dev/phone/04-z3-mire-b.png(수렁 안 내리막 금 두 줄 · 오르막 한 줄 + 보라 웅덩이 · 톱니 · 갈대), PC artifacts/dev/pc/04-z3-air.png.

## T-25 · ASK · balance-analyst → game-designer · done
- 무엇: 구간 1(ripple, 배우기)이 화면 봇에게 가장 쿵이 많은 구간이다. 화면 봇 구간 1 쿵 31%(전체 18%), 예고를 안 보는 사람 흉내('fall') 64%. 30 m/s 에서 ripple 언덕 하나가 1초라 반응 0.15초가 크다. 숫자로는 두 목표가 엇갈린다: ripple wave 30 → 34 면 구간 1 쿵 31 → 24% 지만 첫 10초 이륙(1초 박자)이 100 → 83%. okAngle 37 → 45 는 효과 없음(스침이 아니라 가파른 오르막에 닿는 쿵).
- 물음: (a) 첫 10초 이륙을 지키고 구간 1 쿵 31% 를 받아들인다(지금 data.js), (b) wave 34 로 구간 1 쿵을 줄이고 첫 10초 이륙 83% 를 받아들인다, (c) 규칙으로 푼다 — 예: R14 에 '구간 1 에서는 쿵을 보통으로 친다'(배우는 동안 벌 없음). 밸런스팀은 (a) 를 권한다 — 첫 세 공중 ↓ 힌트가 이 구간에서 일을 한다.
- 근거: team/balance.md v1.1 '구간별 속력' · '첫 10초' · '기획팀에게' 1, `node team/sim/zones.mjs '{"zones":{"0":{"wave":34}}}' 10 screen,human 1`
- 완료 조건: 기획서 '진행과 난이도' 또는 R14 에 답이 반영되거나 (a) 로 닫힘
- 결과: (제작팀 결정) 밸런스팀 권고대로 지금 값을 유지한다 — 첫 10초 이륙 100% 가 구간 1 쿵 31% 보다 중요하다(오늘 목표 1 "5초 안에 이해"). 구간 1 쿵은 첫 세 공중 ↓ 힌트 · 예고 점(T-12 · T-18)으로 줄이는지 플레이테스트에서 다시 본다.

## T-26 · BUG · qa → developer · done
- 무엇: 폰에서 쿵 뒤 '오르막!' 글자가 별을 덮는다. 글자는 착지점 위 56px 에 세계 자리로 붙어 있고, 쿵은 오르막에서 나므로 별이 비탈을 오르며 화면에서 위로 올라가 글자 밑으로 들어간다. 쿵 뒤 0.12초 · 0.47초 두 장 모두 별이 '오르막!' 글자 뒤에 반쯤 가려진다(직전 '완벽' 글자 잔상도 같이 겹침). PC 1280×800 은 별이 글자 오른쪽으로 비켜 있어 괜찮다.
- 재현: 폰 390×844, `__game.seed(21)` → 시작 → autopilot 으로 구간 1~2 를 달리다 `fastForward(1/60,false)` 로 쿵이 날 때까지 → 0.1~0.5초 뒤 화면. 스크립트 `node games/2026-12-09-dusk-glider/team/tests/qa-shots.mjs phone`.
- 근거: artifacts/qa/phone/03-thud.png · artifacts/qa/phone/03b-thud-later.png (비교 artifacts/qa/pc/03b-thud-later.png)
- 완료 조건: 폰 390×844 쿵 뒤 0~0.95초 동안 '오르막!'(와 ↗) 글자 상자가 별 원(빛무리 빼고)과 겹치지 않는다 — 예: 글자를 별 기준으로 위에 두거나, 별 x 보다 앞(오른쪽)으로 비키기. 다시 찍은 03 · 03b 에서 확인.
- 결과: **done** (T-30 ③ 으로 닫음) — 사건 글자를 세계 착지점이 아니라 생길 때의 별 화면 자리 기준 화면 좌표에 둔다(src/main.js `eventText` · src/ui.js `drawEventText`): 상자 가운데 x = 별x + 36px(PC +0), 아래끝 = 별y − r − 30px, 화면 24% 위로 안 감. 매 프레임 별 원 + 10px 과 겹치면 위로 끌어올리고(내리지 않음), 24% 에 막히면 별 오른쪽(왼끝 = 별x + r + 16)으로. 새 글자가 뜨면 앞 글자는 120ms 에 위로 12px 빠지며 사라진다(한 번에 하나 — '완벽' 잔상과 겹치지 않음). 근거: artifacts/qa/phone/03-thud.png · 03b-thud-later.png (이번 seed 21 의 쿵은 막힌 쿵이라 '↓ 마루에서 꾹!' — 별과 안 겹침), 막히지 않은 쿵 '↗ 오르막!' 은 artifacts/dev/phone/02-thud.png · 02b-thud-later.png. 덧붙임: QA 의 `fastForward` 가 이제 화면 글자 · 셰브론 시간도 같이 흘린다(빨리 돌린 뒤 지난 글자가 쌓여 보이던 것).

## T-27 · REQ · playtester → game-designer · done
- 무엇: (feel 3 · again) 매 판 첫 20초(구간 1 잔물결)가 '정해진 쿵' 이다.
  1. 브라우저 실제 입력 10판 모두 첫 20초에 쿵 2~4번(착지 5~9번 중). 코어 seed 10판: 예고 점 보는 사람(반응 0.2초 · 10% 늦게 봄) 구간 1 쿵 37%, 기획 '화면 봇'(0.15초) 36%, 처음 하는 사람 52%. 다른 구간은 구간 2 6% · 3 27% · 4 23%.
  2. 쿵 194번 중 97번(50%)은 공중 내내 '누르면' 점이 한 번도 금이 되지 않았다. 구간 1 쿵 51번은 금 창이 모두 0.25초 미만이다. 30 m/s 에서 잔물결 하나(wave 30)가 1초라, 마루에서 떼고 뜨는 순간 이미 다음 오르막에 떨어진다. 두 점이 다 빨강이라 공중에서는 할 일이 없다.
  3. 피하는 방법(마루에서 계속 눌러 지면에 붙어 있기, R3)을 화면이 가르치지 않는다. 지면 규칙 '금빛 띠에서 누르고 오르막에서 떼기'를 따르면 이 쿵에 들어간다. '↗ 오르막!' 은 어디서 났는지만 말한다.
  - T-25 에서 '첫 10초 이륙 100% 를 지키고 구간 1 쿵 31% 를 받아들인다'로 정했지만, 예고 점과 ↓ 힌트로 구간 1 쿵은 줄지 않았다(31% → 실제 사람 37~52%).
- 근거: artifacts/play/2026-12-09-dusk-glider/playtester/r2-newbie-phone-s7/02-3s-z1-thud.png · r2-dots-pc-s42/02-3s-z1-thud.png · r2-good-pc-s42/log.json(3 · 10 · 15초 쿵) · r2-*/log.json · team/scratch/pt-r2-core.mjs · team/scratch/pt-r2-thud.mjs · playtest.md 라운드 2
- 제안(고르는 것은 기획팀): (a) 구간 1 을 '떼면 다음 내리막에 닿는' 모양으로 — 예: 잔물결 두세 개마다 긴 내리막 하나, 또는 첫 300 m 만 wave 를 길게 해서 첫 이륙이 곧 첫 완벽이 되게. (b) R14 에 '구간 1 에서 두 점이 다 빨강으로 뜬 착지는 보통으로 친다'. (c) 두 점이 다 빨강인 공중 뒤 쿵이면 '↗ 오르막!' 대신 '마루에서 눌러 붙어!' 를, 다음 마루 앞에 ↓ 를 한 번 더(개발 티켓으로). (d) 셋을 섞기.
- 완료 조건(이렇게 되면 feel 4): 예고 점 사람(반응 0.2초 · 10% 늦게 봄, `team/scratch/pt-r2-core.mjs` 의 dots 0.2) seed 10판에서 구간 1 쿵 ≤ 20% · 처음 하는 사람(newbie) 구간 1 쿵 ≤ 35%, 쿵 가운데 '두 점이 다 빨강이던 쿵' ≤ 25%. 브라우저 실제 입력(`pt-r2-human.mjs dots phone <seed>`) 3판에서 첫 20초 쿵 ≤ 1번. 첫 10초 이륙(T-25 조건)은 지킨다.
- 결과: **done** — design v1.3 (제안 (a)+(c) 를 규칙으로, (b) '쿵을 보통으로 친다'는 안 함 — 판정이 화면과 어긋나서).
  - **R1 · R4 내리꽂기:** 공중 누름 중력 = `gravity × DATA.diveMul`(≥ heavyMul, 지면 누름과 따로). 뜬 직후 눌러도 '누르면' 점이 바로 앞 내리막에 닿을 여지를 규칙으로 준다. 값은 밸런스(T-31) — 구간 1 막힌 이륙 ≤ 10%, 구간 5 에서 '늘 바로 누르면 끝'이 되지 않게. 지형 쪽 손잡이(zones[0] amp · wave)도 밸런스 재량(R14), 첫 10초 이륙 100% 는 지킨다.
  - **R3 막힌 이륙:** `takeoff.pressQuality` = 뜬 직후 `predictLanding(s, true).quality`. 'thud' 면 막힌 이륙, 그 공중의 `land.blocked = true`, `state.blockedTakeoffs` 셈. 판정 · 물리는 그대로.
  - **화면 가르침('첫 10초'):** `blocked` 쿵이면 '↗ 오르막!' 대신 "마루에서 꾹!"(↓ 기호) + 다음 마루 꼭대기 ↓ 셰브론(한 판 처음 3번). 개발 T-32.
  - **밸런스 목표:** 이 티켓 완료 조건 숫자(구간 1 쿵 ≤ 20% · 처음 ≤ 35% · 막힌 쿵 ≤ 25%)를 표에 옮김. 테스트 T-33.

- 플레이테스터 확인 (라운드 3): **done 유지.** 브라우저 실제 입력 13판 모두 첫 20초 쿵 0 · 구간 1 쿵 0(예고 점 4판 · 처음 3판 · 잘함 3판 · 1초 박자). 코어 seed 10판(`team/scratch/pt-r3-core.mjs`): 예고 점(0.2 · 10%) 구간 1 쿵 0% · 처음 하는 사람 7% · 막힌 쿵/쿵 11%. '↓ 마루에서 꾹!' + 다음 마루 ↓ 셰브론이 뜬다(artifacts/play/2026-12-09-dusk-glider/playtester/r3b-dots-phone-s7/08-139s-z5-blockthud.png · 09-…-later.png). 완료 조건 모두 맞음. 다만 구간 1 이 이제 '실패가 없는 38초'가 됐다 → T-43.

## T-28 · REQ · playtester → game-designer · done
- 무엇: (depth 3 · again) 실력이 판 길이와 고르기에 돌아오지 않는다.
  1. 브라우저에서 잘하는 사람(쿵 18~20% · 불씨 3~4회 · 최고 연속 6)과 예고 점 사람(쿵 31~34% · 불씨 2~3회)이 **둘 다 166~175초 · 구간 5** 에서 끝났다. 잘하는 사람은 구간 5(2,450 m)를 62초 달리다 해가 졌다(r2-good-pc-s42 log: 구간 5 진입 108.9초 → 끝 170.8초). 점수만 1.3~1.6배. 기획 '한 판 2~5분, 잘하면 더 길다' · CLAUDE.md '5~15분 즐길 거리' 가 사람 손에서는 3분에 멈춘다(밸런스 잘함 봇 5:47 은 착지를 미리 계산하는 봇).
  2. 위험과 보상 1 '별가루 줄 vs 안전 착지': 떠서 줄을 노리는 잘하는 사람의 별가루(17 · 21)가 금빛에 바로 앉는 사람(16 · 25)보다 많지 않다. `dustLine`(줄 완성) 보상은 손맛뿐이라 고를 이유가 없다.
  3. 판이 둘로 갈린다: 예고 점 사람 반응 0.2초면 9/10 판 구간 5, 0.3초면 10/10 판 구간 3 · 107초. 구간 3 끝 문턱이 날카로워, 조금 느린 사람은 라운드 1 과 같은 '110초 · 구간 3' 벽을 본다.
  4. 수렁은 속력만 깎는 띠라 '넘을까 버틸까' 가 결정으로 느껴지지 않는다(수렁 안 착지도 경사 판정 그대로).
- 근거: artifacts/play/2026-12-09-dusk-glider/playtester/r2-good-pc-s42/(log.json · over.png) · r2-good-phone-s7/ · r2-dots-phone-s33/ · r2-dots-phone-s21/(111초 · 구간 3) · team/scratch/pt-r2-core.mjs 표 · playtest.md 라운드 2
- 제안(기획이 고르고 숫자는 밸런스로): (a) 줄 완성(`dustLine`)에 시간 보너스(예 +3초) 또는 불씨 연장 — 떠 있는 위험에 값을 준다. (b) 불씨 중 완벽 착지에 작은 해 보너스 — 정확도가 판 길이로 돌아오게. (c) 구간 5 를 둘로 나누거나 timeBonus 를 앞당겨 '잘하면 구간 6 · 7 을 본다'. (d) 구간 3 해 보너스 문턱을 덜 날카롭게(예: 수렁 구간 길이 · timeBonus 조정). (e) 수렁에 '넘으면 얻는 것'(예: 수렁 건너편 마루 별가루 줄).
- 완료 조건(이렇게 되면 depth 4): 브라우저 또는 코어(지연 그대로)에서 잘하는 사람(0.12초 · 3%) 판 길이 ≥ 예고 점 사람(0.2초 · 10%)의 1.4배 · 도달 구간 +2 이상, 예고 점 사람 2.5~3.5분. 잘하는 사람 별가루 ≥ 예고 점 사람의 1.4배이거나 줄 완성이 판 길이에 보인다. 예고 점 사람 반응 0.3초 · 15% 도 중앙 구간 ≥ 4(판이 3/5 로 갈리지 않음). 밸런스 표(balance.md)에 이 세 사람 줄을 더한다.
- 결과: **done** — design v1.3 (제안 (a) (b) 를 규칙으로, (c) (d) 는 밸런스 숫자로, (e) 는 안 함). 규칙 15개 그대로.
  - (a) **R10 줄 완성 보너스:** `dustLine` 때 `daylight += DATA.dustLineTime`(상한 daylightMax) · 점수 + `DATA.dustLineScore` × 배율, 사건 `dustLine.time`. 위험과 보상 1 에 값이 생긴다.
  - (b) **R6 불씨 완벽의 해:** 피버 중 완벽 착지마다 `daylight += DATA.feverPerfectTime`(피버를 켜는 착지는 제외), 사건 `land.time`. 정확도 → 판 길이. 위험과 보상 2 는 '불씨 지키며 작은 해 꾸준히 vs 줄 노려 큰 해 한 번'.
  - (c) (d) **숫자:** 구간 3 · 5 length · timeBonus 는 밸런스 재량(구간 5 를 둘로 나눠도 됨, kind 순서는 R9 그대로) — 'DATA 이름' zones 줄에 적음.
  - **밸런스 목표:** 기준을 플레이테스터의 예고 점 사람(0.2초 · 10%)으로 옮기고 이 티켓 완료 조건(잘하는 사람 판 길이 ≥ 1.4배 · 구간 +2 · 별가루 1.4배 또는 번 해 2배 / 예고 점 2.5~3.5분 / 느림 0.3초 구간 중앙 ≥ 4 · 구간 3 끝 ≤ 50%)을 표로. 숫자 T-31 · 코어/화면 T-32 · 테스트 T-33.
  - (e) 수렁 '넘으면 얻는 것'은 이번에 안 넣는다 — 시간 보상 두 개로 깊이를 먼저 보고, 라운드 3 에서도 수렁이 결정으로 안 느껴지면 다음에 본다(바뀐 기록에 적음).

- 플레이테스터 확인 (라운드 3): **done 유지.** 코어 seed 10판: 잘하는 사람 334초 · 구간 9 vs 예고 점 201초 · 구간 6 (1.66배 · +3), 별가루 62.7 vs 23.0 (2.7배), 번 해 41 vs 18초, 줄 완성 1.9 vs 1.1/판. 느림(0.3 · 15%) 구간 중앙 5 · 10판 모두 구간 5~6(3 에서 끝 0). 브라우저: 예고 점 4판 195~244초 · 구간 6~7(2.5~3.5분 안), 잘하는 사람 혼자 돌린 3판 200 · 287 · 344초 · 구간 6 · 8 · 10. 같은 seed 33 폰에서는 잘함 200초 = 예고 점 195초로 차이가 없었다(판마다 흔들림). 수렁 '넘을 값'(e)은 이번에도 없음 — T-43 에 적음.

## T-29 · REQ · playtester → art-director · done
- 무엇: (look 4 — 지키기용 작은 것) 
  1. 기류 기둥의 채움(α 0.24)이 폰에서 거의 안 보여, 기둥 폭이 화면 절반을 넘으면 왼쪽 가장자리 점선 하나만 하늘에 떠 있는 선으로 보인다(z4-06 · z4-02, 꺾쇠 · 분출구가 같이 보이는 z4-09 는 좋다). 기둥 안에 들어왔는지 별 주변에서 알 수 없다.
  2. 구간 3 수렁이 골 바닥 좁은 보라 띠라 이끼 초록 땅 위에서 놓치기 쉽다(z3-06 오른쪽 끝에만, 16장 중 또렷한 것 1장). 구간 7 은 잘 보인다(z7-11).
  3. 불씨 시작 '불씨 달리기 x2' 글자가 주황 테두리 위에서 갈색으로 흐리다(r2-dots-phone-s7/03-8s-z1-fever.png), '완벽 x3' 이 불꽃 꼬리에 묻힌다(r2-dots-pc-s42/16-93s-z3-fever.png).
- 근거: artifacts/play/2026-12-09-dusk-glider/playtester/r2-zones-phone/z4-06-upd-dust.png · z4-02-upd.png · z4-09-upd.png · z3-06-mire.png · z7-11-mire-upd-dust.png · 위 두 장
- 완료 조건: style.md 에 기류 기둥 몸통(별 높이 근처에서 보이는 채움 · 결)과 수렁 최소 화면 크기, 불씨 · 완벽 글자 대비를 적고 개발 티켓으로 넘긴다. 반영 뒤 폰 390×844 구간 4 스크린샷 어느 장에서나 기둥 양쪽 경계와 몸통이 보이고, 구간 3 에서 수렁이 화면에 들어온 장면의 절반 이상에서 수렁임이 한눈에 읽힌다.
- 결과: **done** — style.md v2.2. ① 기류: 평평한 채움 `#e8fbff` α 0.20 + 가장자리 띠 14px(α 0.40→0) + 실선 3px α 0.55 + 흐르는 흰 대시 α 0.9 + 세로 결(26px 간격, α 0.32) + 꺾쇠 줄을 **화면에 보이는 기둥 폭** 110px 마다 1줄. 별이 기둥 안이면 별 둘레에 위로 흐르는 줄 3개. ② 수렁: 웅덩이 20→28px · 위 색 `#bc72a6`(이끼 초록과 4.8:1) · 윤기 줄 2개 · 톱니 8px + 잉크 1px · 안개 48px α 0.3 · 거품 24px 상승 · 갈대 26~34px 4개씩. 줌아웃 · 좁은 칸(<72px)에서도 줄이지 않는다. ③ 글자: '완벽 xN' 24px 금 + 'xN' `#ffb347` + 잉크 5px(12.6 · 10.1:1). 불씨 배너는 화면 고정 잉크 알약 α 0.85(8.6 · 6.9:1), 그리는 순서 세계 → 불씨 테두리 막 → 글자 → HUD. 덧붙여 T-26 을 위해 '사건 글자 자리'(별 기준 화면 슬롯, 별과 안 겹침, 한 번에 하나)를 정했다. 개발 → T-30. (수렁이 화면에 '자주' 들어오느냐는 data.js 수렁 빈도 몫이라 이 티켓 밖이다.)

- 플레이테스터 확인 (라운드 3): **done 유지.** 기류 기둥 경계 실선 · 몸통 결 · 꺾쇠 · 분출구가 폰에서 또렷하다(artifacts/play/2026-12-09-dusk-glider/playtester/r3-zones-phone/z4-02-upd.png · z4-05-upd.png). 수렁은 보라 웅덩이 · 톱니 · 갈대 · 거품으로 한눈에 읽힌다(z3-03-mire.png · z7-10-mire-upd.png). '불씨 달리기 x2' 잉크 알약 · '완벽 x3' 금 글자가 또렷하다(r3-dots-phone-s7/03-6s-z1-fever.png). 남은 작은 것('+1초' 겹침)은 T-44.

## T-30 · REQ · art-director → developer · done
- 무엇: style.md v2.2 대로 세 가지를 다시 그린다(T-29 · T-26 함께 닫기).
  1. **기류 기둥**('상승기류' 층 표 6단): 평평한 채움 `#e8fbff` α 0.20(위 60px 만 페이드) → 가장자리 띠 폰 14 · PC 18px(α 0.40→0) → 경계 실선 3 · 4px α 0.55 + 흐르는 흰 대시(14 · 10, 80px/s, α 0.9) → 세로 결(간격 26 · 32, 대시 36 · 28, 2px, α 0.32, 120px/s) → 꺾쇠 줄(**보이는 기둥 폭** `[max(sx0,0), min(sx1,W)]` 110px 마다 1줄, 1~4줄) → 분출구 타원(최대 160px, 높이 8). 별이 기둥 안이면 별 x −20 · +2 · +22 에 16px 세로 줄이 아래 30px → 위 40px 로 200px/s, 300ms 마다.
  2. **수렁**('수렁' 층 표): 웅덩이 폰 28 · PC 32px, 위 색 `#bc72a6`, 윤기 줄 2개(13 · 21px / 16 · 25px), 안개 48px α 0.30, 톱니 8 · 9px + 잉크 1px, 거품 24px 상승 `#e9b6dc`(화면 40px 마다 1개, 4~10개), 갈대 양 끝 4개씩 26~34px(칸 120px 넘으면 가운데 3개 더). 이 크기는 화면 px — 줌아웃 · 좁은 칸(<72px)에서도 줄이지 않는다. 판정 영역은 그대로.
  3. **사건 글자 자리**('UI 배치 · 사건 글자 자리'): '완벽' · '완벽 xN' · '↗ 오르막!' · '눌러!' · '줄 완성' 을 세계 착지점이 아니라 **생길 때 별 화면 자리 기준 화면 좌표**에 둔다 — 상자 가운데 x = 별x + 36px(PC +0), 상자 아래끝 = 별y − r − 30px, 화면 24% 위로 안 감. 매 프레임 별 원 + 10px 과 겹치면 위로 끌어올리고, 24% 에 막히면 별 오른쪽(왼끝 = 별x + r + 16)으로 옮긴다. 새 글자가 뜨면 앞 글자는 120ms 에 빠진다(한 번에 하나). 글자 크기 · 색 · 외곽선은 같은 절 표('완벽 xN' 24 · 28px, 'xN' `#ffb347`, 잉크 5px). **불씨 배너**는 화면 고정 잉크 알약 α 0.85(높이 36 · 40), 글자 20 · 22px `#ffd27a`/'x2' `#ffb347`, 폰 y 226 · PC y 176 가운데. 그리는 순서: 세계 → 불씨 테두리 막 → 글자 · 배너 → HUD(불꽃 꼬리 · 입자 · 테두리 막이 글자를 덮지 않게).
- 근거: style.md v2.2 '상승기류' · '수렁' · '사건 글자 자리' · '대비 검사'. 스크린샷 artifacts/play/2026-12-09-dusk-glider/playtester/r2-zones-phone/z4-06-upd-dust.png · z3-06-mire.png · r2-dots-phone-s7/03-8s-z1-fever.png · r2-dots-pc-s42/16-93s-z3-fever.png · artifacts/qa/phone/03-thud.png · 03b-thud-later.png. T-26 · T-29.
- 완료 조건: 폰 390×844 에서 (a) 구간 4 기둥 안 장면에서 기둥 양쪽 경계(또는 화면 끝까지 이어진 몸통 결)와 꺾쇠가 보이고 별 둘레 상승 줄이 보인다. (b) 구간 3 수렁 장면에서 보라 웅덩이 · 갈대 덤불 · 거품이 칸이 좁아도 보인다. (c) qa-shots 03 · 03b 에서 '↗ 오르막!' 상자가 별 원과 안 겹치고 '완벽' 잔상과도 안 겹친다(T-26 완료 조건). (d) 불씨 시작 장면에서 '불씨 달리기 x2' 가 알약 위 금색으로, '완벽 x3' 이 꼬리 위에 24px 로 또렷하다. smoke 통과 · 콘솔 에러 0. 근거 스크린샷 경로를 결과에 적어 주면 아트가 다시 본다.
- 결과: **done** — ① 기류(src/world.js `drawUpdraft`): 보이는 구간 [max(sx0,0), min(sx1,W)] 기준 6단 — 평평한 채움 #e8fbff α 0.20(위 60px 페이드) · 가장자리 띠 14/18px α 0.40→0 · 세로 결(26/32px, 대시 36·28, α 0.32, 120px/s) · 경계 실선 3/4px α 0.55 + 흰 대시 14·10 α 0.9 80px/s · 꺾쇠 줄 110px 마다 1~4줄(위로 140px/s, 위 30% 페이드) · 분출구 타원(보이는 폭 × 0.6, 최대 160, 높이 8). 바닥은 보이는 구간 앞 언덕 표면(앞 언덕이 덮음). 별이 기둥 안이면(공중 · 지면) 별 x −20 · +2 · +22 에 16px 줄이 아래 30 → 위 40px, 200px/s, 300ms 마다(`V.inColumn`). ② 수렁(`drawMireUnder` · `drawMire`): 웅덩이 28/32px · 위 색 #bc72a6(look.js C.mireTop, 튐 입자는 #9a5a88 = C.mireSplash) · 윤기 줄 2개(13·21 / 16·25px, 반대로 미끄러짐, α 0.75) · 안개 48px α 0.30(마디마다 그 표면에서 페이드 — 비탈에서 판처럼 보이지 않게) · 톱니 8/9px 밑변 8 + 잉크 1px · 거품 화면 40px 마다 1개(4~10) 24px 상승 #e9b6dc α 0.9 · 갈대 양 끝 4개씩 26~34px(칸 120px 넘으면 가운데 3개). 모두 화면 px. ③ 사건 글자 자리(T-26 결과 참고): '완벽' 24/28px #ffd27a + 'xN' 같은 크기 #ffb347 · 잉크 5px, '↗ 오르막!' · '↓ 마루에서 꾹!' 22/26px 잉크 5px, '눌러!' · '줄 완성' 18/22px 잉크 4px('눌러!' 는 다른 글자가 떠 있으면 생략). 불씨 배너는 화면 고정 잉크 알약 α 0.85(높이 36/40) 위 '불씨 달리기' #ffd27a + 'x2' #ffb347(20/22px), 폰 y 27% · PC 22%, 구간 배너가 떠 있으면 그 아래 12px. 그리는 순서 세계 → 불씨 테두리 막 → 사건 글자 · 배너 → HUD → 날아가는 '+N초'(src/main.js `draw`). 근거: (a) artifacts/dev/phone/07-updraft.png · 07b-updraft-ahead.png (b) artifacts/dev/phone/06-mire.png · 06b-mire-in.png (c) artifacts/qa/phone/03-thud.png · 03b-thud-later.png (d) artifacts/dev/phone/03-fever-start.png · artifacts/dev/pc/03-fever-start.png. PC 같은 이름 artifacts/dev/pc/*. smoke 통과 · 콘솔 에러 0.

## T-31 · REQ · game-designer → balance-analyst · done
- 무엇: design v1.3 의 새 DATA 이름 4개를 넣고, 기준을 플레이테스터의 '사람' 셋으로 옮겨 다시 맞춘다(T-21 의 남은 재기와 같이 해도 된다).
  - **새 이름:** `diveMul`(공중 누름 중력 배수, ≥ heavyMul) · `feverPerfectTime`(초, 1 안팎) · `dustLineTime`(초) · `dustLineScore`(점).
  - **봇:** `team/scratch/pt-r2-core.mjs` 의 dots(0.2초 · 10% / 0.3초 · 15%) · good(0.12초 · 3%) · newbie(0.25초 · 15%) 규칙을 bots.mjs 로 옮긴다. '막힌 쿵' 은 코어 `land.blocked`(T-32 뒤) 또는 같은 정의(뜬 직후 predictLanding(true) = thud)로 센다.
  - **다시 볼 값:** `diveMul` · `zones[0]` amp · wave (구간 1 막힘), 구간 3 · 5 의 length · timeBonus(문턱 완화 — 구간 5 를 둘로 나눠도 됨, kind 순서는 R9 그대로), `dustTime` · `daylightMax`(새 해 보상과 같이), `loopTimeMul`(15분 안 끝).
- 근거: design v1.3 R1 · R3 · R6 · R10 · R14 · 'DATA 이름' · '밸런스 목표' v1.3 표, T-27 · T-28, playtest.md 라운드 2
- 완료 조건: data.js 에 새 이름 4개. balance.md 에 사람 셋 줄이 있는 표와 design v1.3 목표 대조: 예고 점(0.2) 2.5~3.5분 · 구간 중앙 ≥ 5 · 쿵 ≤ 25% · 구간 1 쿵 ≤ 20% / 느림(0.3) 구간 중앙 ≥ 4 · 구간 3 끝 ≤ 50% / 잘하는 사람 판 길이 ≥ 1.4배 · 구간 +2 · (별가루 1.4배 또는 번 해 2배) / 처음 구간 1 쿵 ≤ 35% / 막힌 쿵 ≤ 25% · 구간 1 막힌 이륙 ≤ 10% / 첫 10초 이륙 100% / 구간 5 공중 선택이 남음 · 공중 늘 누름 < 예고 점 / 계산 봇 15분 안 끝. 못 맞춘 것은 이유와 함께.
- 결과: **done (못 맞춘 것 3개 — 아래 · ASK T-34).** data.js: `diveMul` 10 · `feverPerfectTime` 0.5 · `dustLineTime` 5 · `dustLineScore` 150. 절벽을 1225 m 둘로 나눔(zones[4] · zones[5] cliff, timeBonus 18 · 18, dustArcs 3 · 3), `loopFrom` 5 → 6, `loopTimeMul` 0.85 → 0.65, longslope timeBonus 18 → 15, mire 30 → 27. zones[0] amp 3 · wave 30 그대로. 봇: pt-r2-core.mjs 규칙을 `team/sim/bots.mjs` 의 dots · dotsSlow · goodHuman · newbieHuman · holdair 로 옮김. 막힌 쿵 = 코어 `land.blocked`, 막힌 이륙 = `takeoff.pressQuality === 'thud'`. 표: `team/sim/v13.mjs '{}' 30` (balance.md 'v1.3 시뮬').
  - 맞음: 예고 점 3:21 · 구간 중앙 7 · 쿵 21% · 완벽 53% · 불씨 100% 판 · 별가루 23.8 · 막힌 쿵 14% / 느림 3:03 · 구간 6 · 구간 3 이하 끝 0% / 잘하는 사람 5:21 = 1.59배 · 구간 10 (+3) · 별가루 1.94배 · 번 해 34s vs 4s / 처음 막힌 쿵 9% / 공중 늘 누름 점수 12862 < 15067 · 구간 5 완벽 12% < 42% / 첫 10초 1초 박자 100% / 계산 봇 6:51 · 15분 넘김 0.
  - **못 맞춤:** ① 예고 점 구간 1 쿵 38%(≤ 20%) ② 처음 하는 사람 구간 1 쿵 50%(≤ 35%) ③ 예고 점 구간 1 막힌 이륙 21%(≤ 10%). diveMul 3.5~12 · amp 2.5~4 · wave 26~36 (1초 박자 100% 를 지키며) 중 구간 1 쿵 최저 35%. 원인은 완벽 +10 m/s 가 ripple 언덕(wave 30)에서 30~40 m/s 를 곧 넘게 해 0.2초 반응이 모자라는 것(속력별 표). ③ 은 diveMul 5 면 7% 지만 전체 쿵이 30% 가 되어 전체 쿵을 골랐다. 또 T-21 의 '잘함 줄 완성 ≥ 1/판' 이 0.2 로 떨어졌다(diveMul 3.5 에서는 1.25).
  - 참고: 계산 봇은 v1.1 표 '4~6분' 을 넘는다(6:51). 사람 봇 기준(잘하는 사람 5:21)을 앞에 두었다.

## T-32 · REQ · game-designer → developer · done
- 무엇: design v1.3 을 코어와 화면에 넣는다.
  - **코어:**
    1. R1: `physics.js` 의 공중 중력 — 누르면 `gravity × diveMul`(지면 누름은 `heavyMul` 그대로). `airStep` 하나를 고치면 step · predictLanding · 별가루 줄 던지기(뗌이라 영향 없음)가 같이 맞는다. `DATA.diveMul` 이 없을 때는 heavyMul 로(밸런스가 넣기 전 안 깨지게).
    2. R3: `takeoff` 사건에 `pressQuality` = 뜬 그 스텝 뒤 `predictLanding(s, true)?.quality ?? null`. 'thud' 면 그 공중을 막힘으로 표시, `s.blockedTakeoffs += 1`. 그 공중의 `land` 사건에 `blocked`(boolean). minAirTime 미만 착지(사건 없음)면 표시만 지운다.
    3. R6: 피버 중(착지 전에 이미 fever > 0) 완벽 착지면 `daylight = min(daylightMax, daylight + feverPerfectTime)`, `land.time` 에 실제 더한 값(아니면 0). 피버를 켜는 착지는 받지 않는다.
    4. R10: `dustLine` 때 `daylight += dustLineTime`(상한), 점수 + `dustLineScore` × 배율, `dustLine.time`.
    5. 새 이름이 없으면 `feverPerfectTime` · `dustLineTime` · `dustLineScore` 는 0 으로(`?? 0`).
  - **화면:**
    1. `land.quality === 'thud' && land.blocked` 면 '↗ 오르막!' 대신 "마루에서 꾹!"(같은 크기 · 색, 왼쪽 기호 ↓). 자리는 아트 T-30 ③ '사건 글자 자리' 그대로. 빨간 오르막 번쩍은 그대로.
    2. 그때 별 앞 다음 마루 꼭대기에 ↓ 셰브론(첫 두 언덕 힌트 모양) 깜빡임, 별이 그 마루 x 를 지나면 사라짐. 한 판 처음 3번만.
    3. `land.time > 0` 이면 작은 '+N초' 가 해 막대로 날아감(별가루와 같은 연출, 작게). `dustLine.time > 0` 이면 '줄 완성' 글자를 "줄 완성 +N초" 로 바꾸고 해 막대가 튐.
- 근거: design v1.3 R1 · R3 · R4 · R6 · R10 · '첫 10초' · '손맛', T-27 · T-28
- 완료 조건: 코어 — diveMul 이 공중 누름에만 쓰이고 예고 정확 100% 유지, takeoff.pressQuality · land.blocked · blockedTakeoffs · land.time · dustLine.time 이 나옴. 화면 — 폰 390×844 에서 막힌 쿵 스크린샷에 "마루에서 꾹!" + 다음 마루 ↓, 줄 완성 스크린샷에 "줄 완성 +N초". smoke 통과 · 콘솔 에러 0.
- 결과: **done** — 코어: (1) src/core/physics.js `gravOf(D, press, air)` — 공중 누름 = gravity × (diveMul ?? heavyMul), 지면 누름 = heavyMul 그대로; `airStep` 이 air=true 로 부르므로 step · predictLanding · 별가루 줄이 같은 물리. (2) src/core/game.js: `takeoff.pressQuality` = 뜬 그 스텝(공중 걸음까지) 뒤 `predictLanding(s, true)?.quality ?? null`. 'thud' 면 `s.airBlocked = true` · `s.blockedTakeoffs += 1`. 모든 착지(minAirTime 미만 포함)에서 `airBlocked` 를 지우고, `land` 사건에 `blocked` (boolean) · `time`. (3) 착지 전에 이미 fever > 0 인 완벽만 `daylight = min(daylightMax, daylight + feverPerfectTime)`, `land.time` = 실제 더한 값(그 밖 0, 불씨를 켜는 착지 제외). (4) `dustLine` 때 해 + dustLineTime(상한) · 점수 + dustLineScore × 배율, `dustLine.time`. (5) 새 이름은 `?? 0`. 시험(가짜 값 diveMul 5 · feverPerfectTime 1 · dustLineTime 4): 막힌 이륙 수 = blocked 착지 수, 판정 · 속력은 그대로. 화면: 쿵 && blocked 면 '↓ 마루에서 꾹!'(같은 크기 · 색 · 자리, ↓ 기호) + 다음 마루 꼭대기 ↓ 셰브론(첫 두 언덕 힌트 모양, 400ms 깜빡, 별이 그 마루 x 를 지나면 사라짐, 한 판 처음 3번). '다음 마루' 는 별에서 화면 폭 30% 넘게 앞의 첫 마루다 — 쿵 자리 바로 앞 마루는 0.1초 안에 지나가 보이지 않아서(main.js `PEAK_AHEAD`, 그림 자리). `land.time > 0` 이면 작은 '+N초'(14px) 가 해 막대로 + 종소리 뒤 반짝임(audio.js `sfx.timeBack`). `dustLine.time > 0` 이면 "줄 완성 +N초" + 0.4초 뒤 큰 '+N초'(24px 청록)가 해 막대로, 막대가 크게 튐(×1.16). 근거(폰 390×844, 새 DATA 이름은 스크린샷 스크립트가 상태에만 임시로 넣음): artifacts/dev/phone/01-blocked-thud.png · 01b-blocked-thud-later.png(다음 마루 ↓) · 01c-blocked-thud-2.png · 05-dust-line.png · 05b-dust-line-later.png · 04-fever-perfect-time.png. smoke 통과 · play 폰/PC 60초 에러 0. 지금 data.js 에는 새 이름이 없어 실제 게임에서는 diveMul = heavyMul · 보너스 0 이다(T-31 뒤 자동으로 켜짐).

## T-33 · REQ · game-designer → qa · done
- 무엇: design v1.3 에서 바뀐 규칙의 테스트를 더한다(T-32 코어 뒤).
  - R1: 같은 공중 상태(기류 밖)에서 누르면 한 스텝 vy 변화 = −gravity × diveMul × dt, 떼면 −gravity × dt. 지면 누름 경사 가속은 heavyMul 그대로.
  - R3: `takeoff.pressQuality` = 그 순간 상태로 다시 부른 `predictLanding(s, true).quality`. 막힌 이륙의 착지 `land.blocked === true`, 아니면 false. `blockedTakeoffs` = 'thud' 인 takeoff 사건 수. 판정 · 속력은 blocked 와 무관(R5 표 대조 그대로 통과).
  - R5-예고: 새 diveMul 로도 입력 안 바꾼 착지 판정 = 예고 100%(기존 preview 테스트를 새 data.js 로 다시).
  - R6: 피버 중 완벽 → daylight + feverPerfectTime(상한 daylightMax), land.time 같음. 피버를 켜는 완벽 · 피버 밖 완벽 · 보통 · 쿵은 time 0.
  - R10: 줄 완성 → daylight + dustLineTime(상한) · 점수 + dustLineScore × 배율 · dustLine.time. 하나 덜 주우면 없음(v1.2 '보너스 없음' 테스트를 고친다).
- 근거: design v1.3 R1 · R3 · R5 · R6 · R10, T-27 · T-28
- 완료 조건: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` 통과, qa.md 에 v1.3 R번호 대조.
- (개발 덧붙임, T-32 뒤) 지금 data.js(새 이름 없음)로는 84개 모두 통과. 새 이름을 넣은 data.js(diveMul 5 · feverPerfectTime 1 · dustLineTime 4 · dustLineScore 100, 복사본)로 돌리면 규칙이 바뀌어 깨지는 테스트: core `R1: 공중에서 누르면 중력 gravity×heavyMul, 떼면 gravity` · `R12: 기둥 안 · 공중 · 뗌이면 vy += updraftAccel·dt, 누르면 받지 않는다…`(공중 누름 중력이 diveMul) · world `R7: daylight … 매초 1씩 준다 (보너스 없는 스텝)`(불씨 완벽 해) · world `R10: 한 줄을 다 주우면 dustLine 한 번 (점수 · 시간 보너스 없음)…` · r10r11-v12 `R10 (v1.2): 짧은 줄도 … 보너스 없음; 하나 빼면 없음` · `R13: 점수 = 거리 × distScore × 배율 + 완벽 + 돌탑 + 별가루`(줄 완성 점수). 고치지 않았다.
- 결과: **done** — 새 data.js(diveMul 10 · feverPerfectTime 0.5 · dustLineTime 5 · dustLineScore 150, 구간 5 cliff 둘)로 `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` **94개 모두 통과**. 값은 모두 data.js 에서 읽고(helpers `V()` — 없으면 실패), 0 일 때와 아닐 때는 `{...DATA, key: 값}` 판으로 같이 본다.
  - 새 파일 `team/tests/v13.test.mjs`(9개): DATA 이름 4개 · diveMul ≥ heavyMul / R1 공중 한 스텝 vy = −g·diveMul·dt(data.js · =heavyMul · ×2 · ×3, vy0 3가지) · 지면 누름은 heavyMul 그대로(diveMul ×3 판) / R3 pressQuality = 그 스텝 뒤 predictLanding(s,true).quality · land.blocked · blockedTakeoffs = thud 이륙 수 · 모든 착지의 판정 · 위치 · 결과 속력을 design 식(R1 · R4 · R5)으로 따로 계산해 대조(blocked 와 무관) — 3판 × seed 6 × 120초 / minAirTime 미만 착지 뒤 다음 공중은 제 이륙으로만 blocked / R6 불씨 중 완벽 해 + 상한 · land.time(data.js · 0 · 1.5) / 불씨를 켜는 완벽 · 피버 밖 완벽 · 불씨 중 보통 2종 · 쿵 = time 0 / R10 줄 완성 해 · 점수 × 배율 · dustLine.time(피버 밖 · 피버 중 · 상한 × data.js · 0/0 · 4/100), 덜 주우면 보너스 없음 / R13 · R6 · R10 보너스 판 매 스텝 점수 · 해 합.
  - 고친 것(개발 목록 6개 + 새 data.js 로 드러난 4개): physics `R1 (v1.3)` · `R4`(0.25초 — diveMul 10 이면 0.5초에 maxSpeed 에 닿아 vx 도 깎임, R2 상한) · world `R7`(불씨 중 완벽 스텝 뺌) · `R10 (v1.3)` · `R12`(누름 vy = −g·diveMul·dt) · `R13 (v1.3)`(+ dustLineScore × 배율) · `R9`(구간 5 cliff 를 둘로 나눔 — 이어진 같은 kind 는 하나로 보고 순서 대조, design 'DATA 이름' zones 줄) · r10r11 `R10 (v1.2 · v1.3)` 짧은 줄 · landing `R5 평지` · `R5 훑기`(닿기 직전 속도를 design 식 한 걸음으로 계산 — 허용 오차를 0.6 · 1° 에서 1e-6 으로 좁힘). preview `R5-예고 (v1.3)` diveMul 판 3개는 새로.
  - 약하게 하지 않았는지: 코어를 일부러 틀리게 바꾼 복사본 5개(불씨 켜는 완벽에도 해 · 줄 점수 배율 빠짐 · 짧은 착지에 표시 안 지움 · 지면 누름에도 diveMul · pressQuality 를 뗌 예고로)가 모두 걸린다.
  - 참고: data.js diveMul 10 에서 막힌 이륙은 드물다(R3 테스트 data.js 판 6 seed × 120초 착지 262 중 1). 화면 장면은 그 장면만 diveMul = heavyMul 로 찾았다(qa-shots log.thudBlocked.tempDiveMul).

## T-34 · ASK · balance-analyst → game-designer · done
- 무엇: v1.3 목표 중 숫자로 못 맞춘 셋을 어떻게 할지.
  1. 구간 1 쿵(예고 점 ≤ 20% · 처음 ≤ 35%) — 지금 38% · 50%. 넘긴 손잡이(diveMul · zones[0] amp · wave)와 넘기지 않은 값(perfectBoost · maxSpeed · okAngle · flatSlope)을 다 봐도 1초 박자 100% 를 지키며 35% 아래로 안 간다. 원인: 완벽마다 +10 m/s 라 ripple 짧은 언덕에서 곧 30~40 m/s 가 되고, 그 속력에서 0.2초 반응으로는 '누르면' 점이 오르막으로 넘어간다(뜬 속력별 쿵: 10~20 m/s 0% · 30~40 m/s 52% · 50~60 m/s 70%, diveMul 10). 선택지: (a) 구간 1 만 perfectBoost 를 줄이거나 속력 상한을 낮추는 규칙(R 번호, 구간별 DATA 이름이 필요) (b) 목표를 30~40% 로 바꿈.
  2. 구간 1 막힌 이륙 ≤ 10% 와 전체 쿵 ≤ 25% 가 diveMul 에서 엇갈린다(5: 7% · 30% / 10: 22% · 22%). 지금은 전체 쿵을 골랐다. 어느 쪽이 먼저인가?
  3. v1.2 줄(dustClear 2) + diveMul 10 에서 줄 완성이 거의 없다 — 계산 봇 0.2/판 · 잘하는 사람 0 · 화면 봇 0 (diveMul 3.5 에서는 계산 1.25 · 잘하는 사람 1.67). dustLineTime · dustLineScore 가 거의 안 나온다. 줄 던지는 속력을 그 마루를 지나는 별 속력에 맞추는 규칙, 또는 완성 조건 완화가 필요한가?
- 근거: balance.md 'v1.3 시뮬' · '손잡이별로 본 것' · '기획팀에게' v1.3, T-31 결과
- 완료 조건: 셋 각각 규칙 변경(R 번호 · DATA 이름) 또는 목표 변경을 design.md 에 적는다.
- 결과: **done — design v1.4** (규칙 수 15 그대로, 새 이름 `zones[i].maxSpeed` 하나).
  1. **규칙 변경 — R2 구간 속력 상한(선택지 a).** 속력 상한 = `zones[i].maxSpeed ?? DATA.maxSpeed`(지금 구간, 돌탑 지나는 스텝부터 다음 구간 값, 상한이 내려가면 그 스텝에 바로 깎음). 구간 1 만 낮게(뜬 속력이 20 m/s 대). R5 결과 속력 · R5-예고(돌탑 넘는 예고는 넘은 뒤 다음 구간 상한) · R10 던지기도 같은 상한. 구간 1 화면 이름 '배우는 언덕' + 시작 배너(R9 · 화면 · 첫 10초). 목표 구간 1 쿵 ≤ 20% · ≤ 35% 는 그대로, 상한으로도 못 가면 ≤ 25% · ≤ 40% 까지 받아들임(이유 적기). → T-37(밸런스) · T-38(개발) · T-39(QA).
  2. **우선순위:** ① 전체 쿵 ≤ 25% ② 구간 1 쿵 ③ 구간 1 막힌 이륙. 막힌 이륙은 빠를 때 생기므로 상한으로 같이 내려갈 것으로 본다. 목표 ≤ 10% 그대로, 못 맞추면 ≤ 15% 까지 받아들임. diveMul 10 은 그대로 둬도 된다.
  3. **목표 변경 + 숫자 재량.** 줄 완성 규칙(다 주움)은 그대로. `dustArcSpeed` · `dustLaunchTilt` · `dustLaunchLift` 를 잘하는 사람이 실제로 마루를 떼고 지나는 속력 · 각도에 맞추는 것을 밸런스 재량으로(R10 v1.4). 목표 '계산 봇 줄 완성 ≥ 1/판' → **'잘하는 사람 ≥ 0.5회/판'**(계산 봇 참고). 완성 조건 완화(n−1)와 '던지는 속력 = 지나는 별 속력' 규칙은 안 함(테스트 흔듦 · 지형과 함께 미리 놓는 줄의 결정성). 못 맞추면 수치를 적고 받아들임.

## T-35 · REQ · balance-analyst → developer · done
- 무엇: data.js 구간이 7개가 됐다(zones[4] · zones[5] 둘 다 cliff, loopFrom 6 = mix). `src/look.js` `stageOf(zone)` 은 구간 5개를 가정해 구간 6(절벽 둘째 반)을 mix 처럼 노을 단계 `[2,3,4][0]` = 2 로 칠한다(하늘이 뒤로 감). `src/ui.js:706` '구간 4 까지' 힌트 문구도 한 번 확인해 달라. 숫자(구간 수 · loopFrom)는 코드에 박지 말고 DATA.zones · DATA.loopFrom 에서 읽어 주면 좋겠다.
- 근거: data.js v1.3 (절벽 둘로 나눔 — design v1.3 '구간 5 를 둘로 나눠도 됨'), balance.md 숫자 바꾼 기록 v1.3
- 완료 조건: 구간 6(cliff) 하늘 단계가 구간 5 와 같거나 다음 단계, 구간 7(mix) 부터 바퀴. smoke 통과.
- 결과: (developer) `src/look.js` `stageOf(zone)` 을 DATA 에서 읽게 바꿨다 — 바퀴 전(`zone−1 < DATA.loopFrom`)은 지형 성격 단계(ripple 0 · longslope 1 · mire 2 · updraft 3 · cliff 4), 바퀴 구간은 `loopFrom` 부터 [2,3,4] 를 돈다. 지금 data 로 구간 1~10 = 0 1 2 3 4 **4** 2 3 4 2 — 구간 6(절벽 둘째 반)은 구간 5 와 같은 벼랑 하늘, 구간 7(섞임)부터 바퀴. 구간 수 · loopFrom 숫자는 코드에 없다. `src/ui.js` 끝 화면 목표 문구 '구간 4 까지' 조건 `zone < 4` → `zone < DATA.zones.length`(구간 7 까지 '구간 N+1 까지 가기'). 구간 이름도 `zoneName(zone)` 한 곳(look.js)에서 DATA 로 접어 읽는다. 근거: artifacts/dev/phone-zone6-sky.png · artifacts/qa/phone/03i-dust-line.png (구간 6 청회색 벼랑 하늘), smoke 통과.
- QA 확인 (루프 3): artifacts/qa/phone/05c-zone5-sky · 05c-zone6-sky 같은 벼랑 하늘, 05c-zone7-sky 섞임부터 바퀴 — done 유지.

## T-36 · BUG · qa → developer · done
- 무엇: 폰에서 구간 배너('구간 6' + '벼랑 · +18초')가 떠 있는 동안 사건 글자('줄 완성 +5초')가 배너 둘째 줄과 겹쳐 둘 다 읽히지 않는다. 사건 글자 자리 규칙(별 위 · 화면 24% 아래)이 구간 배너(화면 30% 언저리, 1.5초)를 피하지 않는다. 돌탑 바로 뒤 첫 마루의 줄을 먹거나 높이 떠서 '완벽' 을 낼 때 날 수 있다(가벼움 — 1.5초 안).
- 재현: `node games/2026-12-09-dusk-glider/team/tests/qa-shots.mjs phone` (seed 21) → 장면 3i(돌탑을 넘고 곧 앞 줄을 다 주움).
- 근거: artifacts/qa/phone/03i-dust-line.png ('벼랑 · +18초' 와 '줄 완성 +5초' 가 같은 자리). 비교: artifacts/qa/phone/04-mire.png 는 배너 아래 '완벽 x5' 가 비켜 있어 괜찮다. (같은 그림의 '+1초' 셋 겹침은 스크립트가 별을 한 프레임마다 옮겨 줍게 해서 생긴 것 — 결함으로 보지 않는다.)
- 완료 조건: 폰 390×844 에서 구간 배너가 떠 있는 동안 생긴 사건 글자 상자가 배너(제목 + 둘째 줄) 상자와 겹치지 않는다(예: 배너 아래로 내리거나 별 오른쪽으로 비킴 — 별 원과 안 겹치는 T-26 조건은 그대로). qa-shots 03i 를 다시 찍어 확인.
- 결과: (developer) `src/ui.js` `drawEventText` 에 배너 비킴을 더했다: 구간 배너가 떠 있으면(`bannerBox` — 제목 40px + 둘째 줄 18px 실제 글자 폭 · 외곽 · 여백 포함 상자) 사건 글자 상자가 그와 겹칠 때 매 프레임 다른 자리로 옮긴다. 차례 ① 배너 둘째 줄 아래 6px ② 별 오른쪽(왼끝 = bx + r + 16, 세로 = 별 y) ③ 별 아래 — 각 후보는 '별 원 + 10px' 과도 안 겹쳐야 한다(T-26 조건 유지). 시작 배너 '구간 1 · 배우는 언덕'(T-38)도 같은 상자로 피한다. 근거: qa-shots phone 다시 찍은 artifacts/qa/phone/03i-dust-line.png — '줄 완성 +5초' 가 '벼랑 · +18초' 아래로 내려가 둘 다 읽힘('+1초' 셋 겹침은 티켓대로 스크립트 탓).
- QA 확인 (루프 3): artifacts/qa/phone/03i-dust-line '줄 완성 +5초' 가 '벼랑 · +12초' 아래로 비킴 — done 유지.

## T-37 · REQ · game-designer → balance-analyst · done
- 무엇: design v1.4 (T-34 답)로 다시 맞춘다.
  1. **`zones[0].maxSpeed` 를 넣는다**(R2 구간 상한 — 다른 구간은 넣지 않음 = `maxSpeed`). 출발 의도: 구간 1 에서 뜬 속력이 20 m/s 대(T-34 속력별 표 20~30 m/s 쿵 6%). 너무 낮아 마루에서 안 뜨지 않게 첫 10초 이륙(1초 박자 100%)을 지킨다. 구간 1 이 느려지니 `zones[0]` length · timeBonus · `daylightStart` 도 같이 본다(예고 점 판 길이 2.5~3.5분 · 느림 구간 중앙 ≥ 4 유지).
  2. **줄 완성:** `dustArcSpeed` · `dustLaunchTilt` · `dustLaunchLift` 를 잘하는 사람(goodHuman)이 실제로 마루를 떼고 지나는 속력 · 각도에 맞춘다(R10 v1.4). 목표 **잘하는 사람 줄 완성 ≥ 0.5회/판**(계산 봇 참고). T-21 조건(seed 1~20 · 구간 1~8 줄 수 = dustArcs) · 별가루 ≥ 3개/판 유지.
  3. 엇갈리면 ① 전체 쿵 ≤ 25% ② 구간 1 쿵 ③ 구간 1 막힌 이륙 순(design '밸런스 목표' v1.4).
  - 개발 코어(T-38)가 오기 전이면 sim 에서 상한을 흉내 내도 되지만, 표는 T-38 뒤 실제 코어로 다시 낸다.
- 근거: design v1.4 R2 · R5-예고 · R10 · R14 · 'DATA 이름' · '밸런스 목표' v1.4, T-34 결과
- 완료 조건: data.js 에 `zones[0].maxSpeed`. balance.md 표에 예고 점 구간 1 쿵 ≤ 20%(못 가면 ≤ 25% + 이유) · 처음 구간 1 쿵 ≤ 35%(못 가면 ≤ 40% + 이유) · 구간 1 막힌 이륙 ≤ 10%(못 가면 ≤ 15% + 이유) · 잘하는 사람 줄 완성 ≥ 0.5/판(못 가면 수치) · 나머지 v1.3 목표 그대로 맞음 · 첫 10초 1초 박자 100% · 예고 정확 100%.
- 결과: (balance-analyst) data.js v1.4 — **`zones[0].maxSpeed: 22`**, `daylightStart` 60 → 68, `zones[3]` updraft · `zones[4]` · `zones[5]` cliff timeBonus 18 → 12, `dustArcSpeed` 40 → 32, `dustLaunchLift` 1.5 → 1.8 (`dustLaunchTilt` 6 그대로). T-38 코어(capOf)로 `team/sim/v14.mjs '{}' 30` 실제 출력(balance.md 'v1.4 시뮬' — v13 열 그대로): ① 예고 점 전체 쿵 **15%** (≤ 25%) ② 예고 점 구간 1 쿵 **0%** (≤ 20%) · 처음 하는 사람 구간 1 쿵 **7%** (≤ 35%) ③ 구간 1 막힌 이륙 **0%** (≤ 10%) — 받아들임 값 안 씀. 잘하는 사람 줄 완성 **1.37/판** (≥ 0.5, 계산 봇 0.8). T-21 줄 수 seed 20 · 구간 1~8 500/500 · seed 60 · 구간 1~9 1740/1740(모자람 0). 첫 10초 1초 박자 100%. 예고 정확: seed 20 × 9 봇 맞음 20,689 · 틀림 0. v1.3 목표: 예고 점 3:23 · 구간 6 · 완벽 61% · 불씨 100% · 별가루 26 / 느림 3:09 · 구간 5 · 구간 3 이하 끝 0% / 잘하는 사람 5:13(1.54배) · 구간 9(+3) · 별가루 2.12배 / 공중 늘 누름 15287 < 16961 · 구간 5 완벽 12% < 42% / 계산 봇 7:12 · 15분 넘김 0 — 모두 맞음. 상한 고른 까닭: 20~32 어디서나 예고 점은 구간 1 쿵 0~1%, 처음 하는 사람이 22 → 7% · 23 → 20% · 24 → 30% · 25 → 42% 로 갈려서 '20 m/s 대' 아래 끝(뜬 속력 17~19 m/s), 20 은 1초 박자 87%. 상한으로 구간 1 이 19 → 38초가 돼 해를 daylightStart 로 돌려주고 뒤 보너스를 깎았다(처음 하는 사람 구간 3 끝 12/20 → 7/30). 기획에 남긴 것(balance.md '기획팀에게 v1.4'): 구간 1 쿵 0% · 공중 늘 누름이 구간 1 에서 예고 점과 같음(배우는 것은 구간 2 부터), 줄 완성이 예고 점에게도 1.17/판. QA 테스트 105/105 통과(이 data.js). 시뮬 쪽 고침: bots.mjs 계산 봇 ghost 에 zone · zoneList(v1.4 predictLanding 이 읽음) — 게임 코어 결함 아님.

## T-38 · REQ · game-designer → developer · done
- 무엇: design v1.4 를 코어와 화면에 넣는다.
  - **코어:** 속력 상한을 한곳(예: `capOf(state 또는 zone, D)` = `D.zones[zi].maxSpeed ?? D.maxSpeed`, zi 는 R8 지금 구간 — 바퀴 구간은 loopFrom 으로 접은 배열 번호)에서 읽어 지면 · 공중 · 착지 결과(R5) 모두에 쓴다. 돌탑 x 를 지나는 그 스텝부터 다음 구간 값이고, 상한이 내려가면 그 스텝에 방향 그대로 크기만 깎는다. **`predictLanding` 도 같은 상한**을 쓰고, 따라가다 돌탑 x 를 넘으면 그 뒤는 다음 구간 상한(예고 정확 100%). 별가루 줄 던지기는 그 마루 구간 상한. 최소 속력이 상한보다 크면 상한을 따른다. `zones[i].maxSpeed` 가 없으면 지금과 똑같이 동작해야 한다.
  - **화면:** 시작(다시 시작 포함) 직후 구간 배너와 같은 모양 · 자리로 '구간 1' + '배우는 언덕' 1.5초(T-36 겹침 조건 그대로). 구간 1 의 이름 표기가 다른 곳(끝 화면 도달 구간 등)에 있으면 '배우는 언덕'. 첫 돌탑을 넘을 때 별 속도선이 한 번 길게 뻗는 연출(그리기만, 있으면 좋음).
- 근거: design v1.4 R2 · R5-예고 · R9 · R10 · '화면' · '첫 10초', T-34
- 완료 조건: 코어 — data.js 에 `zones[0].maxSpeed` 가 있을 때 구간 1 에서 속력이 그 값을 넘지 않고 구간 2 부터 `maxSpeed` 까지 오른다, 없을 때 결과가 지금과 같다, 예고 정확 100%. 화면 — 폰 390×844 시작 직후 스크린샷에 '구간 1 · 배우는 언덕' 배너. smoke 통과 · 콘솔 에러 0.
- 결과: (developer) **코어:** `src/core/terrain.js` `capOf(DATA, n)` = `zoneInfo(DATA, n).z.maxSpeed ?? DATA.maxSpeed` 한 곳(바퀴 구간은 loopFrom 으로 접은 번호, game.js 에서 다시 내보냄). `physics.airStep(D, ups, b, press, dt, cap = D.maxSpeed)` · `clampSpeed(b, cap)`(방향 그대로 크기만). `sub()` 는 지면 `min(cap, max(minS, sp))`(minS > cap 이면 상한) · 공중 airStep(cap) · `land()` 결과도 `capOf(D, s.zone)`. R8 돌탑을 넘는 그 스텝에 `s.zone += 1` 뒤 곧바로 `clampSpeed(s, capOf(새 구간))`. `predictLanding` 은 `zoneTracker(s)`(내보냄)로 구간 · 상한을 step 과 같은 자리(착지 판정 뒤)에서 넘기고 깎는다 — R3 이륙 판정처럼 스텝 안에서 불리면 시작에 한 번 맞춘다. 별가루 줄 `throwLine` 은 그 구간 `capOf`. 궤적 점선(main.js)도 같은 tracker. **확인:** `node --test` 94/94 그대로. data.js 그대로(상한 없음) seed 1~10 × 300초 코어 결과(점수 · x · 구간 · 줄 · 막힌 이륙)가 HEAD 코어와 문자 그대로 같음. 임시 복사본 `{...DATA}` 구간 1 상한 25: 매 스텝 속력 ≤ 상한 위반 0, 구간 1 최대 25.00 · 구간 2 최대 60.00, 예고 = 실제 3848/3848(돌탑 넘는 공중 46/46). 구간 2 만 18(내려감): 넘는 스텝 속력 = 새 상한 위반 0, 예고 198/198(넘는 것 5/5). 구간 1=22 · 3=30: 1031/1031. **화면:** 시작 · 다시 시작 직후 구간 배너와 같은 모양 · 자리 · 1.5초로 '구간 1' + '배우는 언덕'(newGame). HUD 알약 · 돌탑 배너 이름은 `zoneName()` — 구간 1 은 '배우는 언덕'(끝 화면은 번호만이라 그대로). 첫 돌탑을 넘으면 별 뒤로 하늘색 속도선 7줄이 길게 뻗었다 0.8초에 줄어든다(world.js, 지면 · 공중). 근거: artifacts/dev/phone-start-banner.png · pc-start-banner.png · phone-restart-banner.png · phone-zone2-burst.png, smoke 폰 · PC 통과, play.mjs 폰 · PC 60초 에러 0.
- QA 확인 (루프 3): artifacts/qa/phone/00b-start-banner · pc/00b-start-banner · phone/10b-again-banner 에 '구간 1' + '배우는 언덕', 코어는 v14 테스트 통과 — done 유지.

## T-39 · REQ · game-designer → qa · done
- 무엇: design v1.4 R2 구간 상한 테스트를 더한다(T-38 코어 뒤).
  - R2: data.js 로 구간 1 에서 늘 누름 · 완벽 착지를 거듭해도 매 스텝 속력 ≤ `zones[0].maxSpeed`(+ 부동소수 오차), 구간 2 에서는 `zones[0].maxSpeed` 를 넘고 ≤ `maxSpeed` 일 수 있다. 상한에 닿은 채 완벽 착지 → 결과 속력 = 상한.
  - 경계: 상한이 높은 구간에서 낮은 구간으로 들어가는 판(`{...DATA, zones: …}` 로 만든 복사본)에서 돌탑 x 를 지나는 그 스텝에 속력 = 새 상한, 방향 그대로.
  - 없음: `zones[i].maxSpeed` 를 뺀 복사본은 v1.3 결과와 같다(같은 seed · 입력열).
  - R5-예고: 구간 1 → 2 돌탑을 넘는 공중을 포함해 입력 안 바꾼 착지 판정 = 예고 100%.
- 근거: design v1.4 R2 · R5-예고, T-34
- 완료 조건: `node --test "games/2026-12-09-dusk-glider/team/tests/*.test.mjs"` 통과, qa.md 에 v1.4 R번호 대조. 코어를 일부러 틀린 복사본(상한을 전체 maxSpeed 로 · 예고에 상한 안 씀)이 걸린다.
- 결과: (qa) **done** — `team/tests/v14.test.mjs` 11개 더함, 전체 105/105 통과(data.js `zones[0].maxSpeed` 22). R2: 구간 1 늘 누름 · 완벽 봇(완벽 138) 매 스텝 ≤ 22, 구간 2 는 60 까지 · 여러 상한 판(바퀴 mix 포함) 매 스텝 ≤ 지금 구간 zoneMax · 최소 속력 > 상한이면 상한. R2 · R5: 상한에 닿은 완벽 결과 = 22(점수 · streak 그대로), 보통 = 22 × okMul. 경계: 60 → 18 복사본 24 장면에서 넘는 그 스텝 속력 = 18 · 방향 그대로 · 그 전엔 안 깎음. 없음: 상한 뺀 판 = v1.3 코어(`team/tests/ref-v13-core/`, git 68913e7) 매 스텝 상태 · 사건 · 예고 · 별가루(숫자 1e-9 안 — 돌탑 넘는 스텝 재깎기로 끝자리 1e-14 차이만, 사건 · 점수 같음). R5-예고: 자연 277 + 돌탑 넘기 144(넘는 것 84) 100% 일치. R10: 구간 2 상한 판 별가루 = 상한 넣은 design 포물선. **틀린 코어 7개**(상한 전체 maxSpeed · 예고 상한 빠짐 · 예고 돌탑 안 넘김 · 경계 안 깎음 · 착지/지면/줄 상한 빠짐) 모두 걸림. 옛 테스트 중 구간 1 안 30~40 m/s 장면(landing · physics R3/R4)은 상한 뺀 복사본 `DATA_NOCAP` 으로, v13 R3 대조 · physics R2 는 zoneMax 로 기대값을 맞췄다. 자세히는 qa.md 'QA v1.4'.

## T-40 · REQ · art-director → developer · done
- 무엇: 폰에서 사건 글자 '완벽 x3' 이 불씨 배너 '불씨 달리기 x2' 알약과 그대로 겹친다. '완벽 x3' 의 '벽 x3' 이 알약 밑에 깔려 둘 다 못 읽는다. PC 는 배너(y 176)와 글자(y 250)가 떨어져 있어 괜찮다.
- 근거: artifacts/qa/phone/03g2-fever-start.png (비교 artifacts/qa/pc/03g2-fever-start.png) · style.md v2.2 '사건 글자 자리'(글자는 다른 글자와 겹치지 않는다)
- 고칠 것(style.md v2.2 '사건 글자 자리' 끝에 적은 규칙): 사건 글자 상자(외곽 포함)가 불씨 배너 · 구간 배너 알약 상자(+8px)와 겹치면, 글자 상자 위끝을 **배너 아래끝 + 10px** 로 내린다. 내린 자리가 별 원 + 10px 과 겹치면 기존 '별 오른쪽' 자리(상자 왼쪽 = bx + r + 16px, 세로 가운데 = 별 y)를 쓴다. 매 프레임 검사(배너가 들어오는 260ms 동안도).
- 완료 조건: 390×844 불씨 시작 순간 스크린샷에서 '완벽 xN' 과 '불씨 달리기 x2' 가 한 픽셀도 겹치지 않고 둘 다 읽힌다. PC 는 지금 그대로.
- 결과: src/ui.js — 불씨 배너 알약 자리 · 크기를 `feverGeom()` 으로 빼고, `feverBox()`(다 들어온 크기 기준 상자 +8px, 들어오는 260ms 동안도 같은 상자)를 만들었다. `drawEventText` 가 매 프레임 구간 배너 · 불씨 배너 상자와 겹침을 보고, 겹치면 차례로 ① 상자 위끝 = 배너 아래끝 + 10px ② (두 배너 다 떠 있으면) 가장 아래 배너 + 10px ③ 별 오른쪽(왼쪽 = bx + r + 16, 세로 가운데 = 별 y) ④ 별 아래 중 별 원 + 10px · 배너와 안 겹치는 첫 자리. 구간 배너 상자에도 +8px 을 더했다. 근거: artifacts/qa/phone/03g2-fever-start.png('완벽 x3' 이 알약 아래로 떨어져 둘 다 읽힘) · pc/03g2-fever-start.png(그대로).

## T-41 · REQ · art-director → developer · done
- 무엇: 끝 화면(밤)에서 상승기류 기둥(흰 실선 · 세로 결 · 꺾쇠)과 별가루 빛무리가 밤하늘 위에서 가장 밝게 남아, 점수 패널보다 눈이 먼저 간다. 폰은 기둥이 패널 위쪽 화면 절반을 차지한다. 해가 진 장면인데 '빛나는 놀이 물건'이 그대로라 끝 화면이 어수선하다.
- 근거: artifacts/qa/phone/09-over.png · artifacts/qa/pc/09-over.png · style.md v2.2 '끝 화면'(세계는 어둠 막 아래로 한 번 눌러 준다)
- 고칠 것: 식음 연출(1000ms)이 시작될 때 기류 기둥 전체 · 별가루(몸 · 빛무리 · 빛살 · 이음선) · 수렁 거품 · 예고 점을 같은 1000ms `easeInQuad` 로 α 1 → 0.15 로 내린다(밤에는 '하늘 재료'가 식는다). 수렁 띠 · 갈대 · 지형은 그대로. 어둠 막 α 0.35 는 그대로.
- 완료 조건: 390×844 · 1280×800 끝 화면 스크린샷에서 패널 · '한 번 더' 버튼보다 밝은 큰 덩어리가 화면에 없다(기둥의 흰 세로선이 눈에 띄지 않는다).
- 결과: src/world.js — `V.skyFade = 1 − 0.85·easeInQuad(coolT)`(식음 1000ms 동안 1 → 0.15). 기류 기둥 전체 · 별가루(몸 · 빛무리 · 빛살 · 이음선 · 자국) · 예고 점을 이 α 로 그리고, 수렁 거품 α 에도 곱한다. 수렁 띠 · 갈대 · 지형 · 어둠 막은 그대로. (drawChevron 은 globalAlpha 를 곱하도록 바꿈.) 근거: artifacts/qa/phone/09-over.png · pc/09-over.png — 기둥은 흐린 회색 결만 남고 패널 · '한 번 더' 가 가장 밝다.

## T-42 · REQ · art-director → developer · done
- 무엇: 시작 화면 가운데 맥박 원이 회녹색(약 `#9a9e86`) 반투명 원판이라 뒤 언덕 윤곽선이 원판 안으로 비친다(PC 에서 특히 — 오르막 선이 원판을 가로지른다). 팔레트에 없는 흐린 색이라 첫 화면이 탁해 보인다. PC 제목 '해넘이 모래별' 도 약 30px 로 1280×800 에서 작다(폰은 약 32px, 괜찮다).
- 근거: artifacts/qa/phone/00-title.png · artifacts/qa/pc/00-title.png · style.md '팔레트'(잉크 · 주인공 빛 · 금빛만)
- 고칠 것: 맥박 원판 채움을 잉크 `#1d1030` α 0.72(불투명에 가깝게 — 뒤 선이 비치지 않게), 테두리 `#fff8ec` 3px(PC 4px) 그대로, 가운데 점 `#ffd27a`(주 행동 = 금빛) + 잉크 2px. 바깥 맥박 고리는 `#fff8ec` α 0.35 → 0 그대로. PC 제목 44px 굵게 `#fff8ec` + 잉크 외곽 6px, 폰은 지금 크기 그대로.
- 완료 조건: 두 화면 시작 스크린샷에서 원판 안에 언덕 선이 보이지 않고, 원판 · 제목 색이 팔레트 색이다.
- 결과: src/ui.js drawTitle — 원판 = 잉크 `#1d1030` α 0.72(밑에 하늘 mid 색 불투명 받침을 먼저 깔아 언덕 선이 비치지 않게, 보이는 색은 하늘 위 잉크 α 0.72 그대로), 테두리 `#fff8ec` 3px(PC 4px) + 잉크 받침, 가운데 점 `#ffd27a` + 잉크 2px, 바깥 고리 `#fff8ec` α 0.35 → 0. PC 제목 44px 굵게 + 잉크 외곽 6px, 폰 32px 그대로. 근거: artifacts/qa/phone/00-title.png · pc/00-title.png.

## T-43 · REQ · playtester → game-designer · open
- 무엇: (again · depth 4 지키기 — 다음 판 첫째) 구간 1 이 '피할 수 없는 쿵' 에서 '실패가 없는 38초' 로 뒤집혔고, 어려움이 구간 3 에 몰렸다.
  1. 구간 1(700 m · 상한 22 m/s)을 모든 사람이 38~45초 달린다(코어 중앙 38 · 41 · 45 · 47초, 브라우저 38~45초). 판 길이 3~4분의 약 20% 다.
  2. 그 동안 실패가 없다: 브라우저 13판 구간 1 쿵 0 · 예고 점 사람 완벽 100%(21~24착지), 아무것도 모르는 1초 박자도 완벽 94% · 불씨 2번. 구간 2 도 예고 점 사람 쿵 0 · 완벽 57~100%. 첫 실패가 판 시작 60초 뒤에 온다. 화면이 가르친 것('금빛에 눌러 앉기', '마루에서 꾹')이 시험받지 않는다.
  3. 구간 1 착지 속력이 늘 22 m/s 다(r3-dots-phone-s7 log: 21착지 모두 sp 22). 완벽 +10 m/s 가 38초 동안 몸으로 안 느껴진다 — 이 게임 손맛의 핵심 보상이 첫 구간에서 비어 있다.
  4. 그 뒤 구간 3(수렁)에서 쿵이 한꺼번에 온다: 예고 점 22~33% · 처음 하는 사람 30~52% · 잘하는 사람 15~16% (브라우저 구간별). 코어 처음 하는 사람은 10판 중 4판이 구간 3 · 115~122초에서 끝난다(3 아니면 5 로 갈림이 처음 하는 사람에게 남음).
  5. 구간 1 · 2 의 공짜 연속 때문에 '최고 연속 완벽' 이 31~32 로 부풀고, 끝 화면 '다음 목표: 완벽 32연속'(r3-dots-phone-s7/over.png)은 이룰 수 없는 목표가 된다.
  6. (T-28 e 남은 것) 수렁은 여전히 속력만 깎는 띠라 '넘을까 버틸까' 가 결정으로 느껴지지 않는다.
- 근거: artifacts/play/2026-12-09-dusk-glider/playtester/r3-*/log.json (구간별 쿵 · 완벽) · r3-dots-phone-s7/04-20s-z1.png · 05-27s-z1-air.png · 06-39s-z2-zone.png('완벽 x22') · over.png · r3-rhythm-phone-s7/log.json · r3-newbie-phone-s33/log.json(구간 3 쿵 52%) · team/scratch/pt-r3-core.mjs 출력(playtest.md 라운드 3)
- 제안(고르는 것은 기획팀): (a) 구간 1 을 짧게(350~450 m — 첫 이륙 · 첫 완벽 · 첫 불씨까지면 충분) 또는 구간 1 안에서 상한을 22 → 30 으로 올려 완벽 보상이 보이게. (b) 구간 2 끝 · 구간 3 앞에 '작은 수렁 하나' 같은 다리를 두어 구간 3 첫 쿵 몰림을 줄이기. (c) '다음 목표' 연속 완벽은 구간 1 을 빼고 세거나 '이번 판 최고 + 3' 처럼 이룰 수 있는 값으로. (d) 수렁 건너편 마루에 별가루 줄(T-28 e) — 넘기에 값을 준다.
- 완료 조건(이렇게 되면 again · depth 가 4 에서 안 내려가고 5 를 볼 수 있음): 예고 점 사람(0.2초 · 10%) 구간 1 머문 시간 중앙 ≤ 25초 · 구간 1 쿵 ≤ 10% 유지 · 첫 20초 쿵 ≤ 1번(브라우저 3판) · 첫 10초 이륙 100%. 구간 3 쿵 — 예고 점 ≤ 25% · 처음 하는 사람 ≤ 35%, 처음 하는 사람 구간 3 에서 끝 ≤ 20%. 끝 화면 '다음 목표' 가 그 판 최고 연속 +5 이하. 예고 점 판 길이 2.5~3.5분 · 잘하는 사람 1.4배는 지킨다.
- 결과: (받은 팀이 채운다)

## T-44 · REQ · playtester → developer · done
- 무엇: (look 4 지키기 — 작은 것) 별가루를 잇달아 주우면 '+1초' 가 같은 자리에 겹쳐 '++1초초' 처럼 깨진다. 실제 사람 입력 판에서도 난다(T-36 때 QA 는 스크립트 탓으로 봤다).
- 근거: artifacts/play/2026-12-09-dusk-glider/playtester/r3-dots-phone-s7/14-70s-z3-dust.png (별 오른쪽 '+1초' 두 개 겹침) · r3-good-pc-s42/45-317s-z10-air.png (별 위 '+1초' 겹침)
- 완료 조건: 0.3초 안에 잇달아 생긴 '+N초' 가 서로 겹치지 않는다(앞 것을 위로 밀거나 하나로 합쳐 '+2초'). 폰 390×844 에서 줄을 주우며 찍은 장면에 '+N초' 글자가 모두 읽힌다. smoke 통과 · 콘솔 에러 0.
- 결과: src/main.js `flyTime` — 0.3초(FLY_MERGE, 그림 연출 상수) 안에 잇단 '+N초' 는 새로 띄우지 않고 앞 글자에 **합쳐 숫자만 올린다**('+1초' → '+1.5초' → '+2초'). 작은 글자(별가루 16 · 불씨 완벽 14)끼리, 큰 글자(줄 완성 24)끼리 합치고, 합친 글자는 그 자리에서 다시 날아가며 0.18초 동안 1.35 → 1 로 튄다(src/ui.js drawTexts 'hud'). 크기가 달라 못 합치는 글자는 출발 자리가 겹치면 위로 쌓는다. src/core/ 는 안 바꿨다. 근거: 실시간 autopilot(seed 7) 별가루 줍는 장면 artifacts/play/2026-12-09-dusk-glider/developer/t44/grid-dust-s7.png · d0-1.png · d1-1.png · d2-1.png ('+1.5초' 하나로, 겹침 없음) · artifacts/qa/phone/03i-dust-line.png · 03j-dust-line-later.png(줄 완성 '+5초' 하나). smoke 폰 · PC 통과 · 콘솔 에러 0 · tests 105/105 · check 통과.
