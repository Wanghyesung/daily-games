# 티켓 — 2026-12-08-ricochet-siege

## T-01 · ASK · balance-analyst → game-designer · done
- 무엇: "2분마다 거인"과 "한 판 약 6분"이 함께 맞지 않는다. 단계 120초 + 거인전 약 20~25초 × 3 이면 한 판 약 7분이다. 밸런스 초안은 `DATA.stageTime = 105` 로 두어 거인이 1:45 · 약 3:50 · 약 5:55 에 오고 한 판이 약 6분 10초가 되게 했다. 이대로 괜찮은가, 아니면 거인 등장 시각 2:00 · 4:00 · 6:00 을 지켜야 하는가(그러면 한 판은 약 7분)?
- 근거: design.md '진행과 난이도' · R23 · team/balance.md '기획팀에게'
- 완료 조건: 기획서에 둘 중 무엇이 우선인지 한 줄로 적힌다
- 결과: "한 판 약 6분"이 우선. `stageTime = 105` 그대로 좋다. design.md v1.1 R23 에 우선순위 한 줄을 넣고, 한 줄 · 판 단위 루프 · 진행과 난이도의 "2분마다 / 2:00 · 4:00 · 6:00"을 "약 2분(`DATA.stageTime` + 거인전)"으로 고쳤다. R번호는 그대로.

## T-02 · ASK · balance-analyst → game-designer · done
- 무엇: 기획서에 숫자 이름이 없는 곳을 밸런스가 이름을 지어 data.js 에 넣었다. 뜻이 기획과 맞는지 확인해 달라.
  - 운석(R11) "좌우 칸 돌" = 맞은 돌과 같은 줄 높이(±rowH/2)의 왼쪽 · 오른쪽 칸 돌 → `balls.meteor.splashDmg`
  - 황금돌(R13) 나오는 확률 = 새 줄마다 `goldChance` 로 하나 끼어든다(단계 상한 `goldPerStage`)
  - 첫 10초 "이미 가까이 놓인 줄" = `startRows` · `startRowsHp` · `startRowsFill` · `startRowsBottomY`
  - 돌 체력 흔들기 `hpJitter`(±25%) — R13 공식은 한 시점 모든 돌 체력이 같아서 숫자가 단조롭다. 흔들어도 되는가?
  - 단계 번호는 1 · 2 · 3 (1부터), `bossHp[stage]` 도 1부터
- 근거: data.js · team/balance.md
- 완료 조건: 기획서에 반영되거나 "그대로 좋다"는 결과
- 결과: 모두 승인, design.md v1.1 에 이름을 덧붙였다. R11 운석 `splashDmg`(좌우 칸 = 같은 줄 높이 ±rowH/2), R13 황금돌 `goldChance`(새 줄마다, 단계 상한 `goldPerStage`), R13 `hpJitter` ±25% 승인 — 일반 줄 돌에만 쓰고 쪼개진 작은 돌 · 시작 줄 · 거인에는 쓰지 않으며 황금돌은 흔든 값 × `goldHpMul`. 첫 10초 `startRows` · `startRowsHp` · `startRowsFill` · `startRowsBottomY`. 단계 번호 1부터(`bossHp[1]` = 첫 거인)를 '규칙 코어 약속'에 적었다. 그 밖 이름(`rowH` · `ballRadius` · `brickGap` · `hudTop` · `bossRows` · `bossShieldSpin` · `bossSplitEvery` · 진화 구슬 `speedMul`/`knockback`)도 그대로 좋다.

## T-03 · REQ · developer → balance-analyst · done
- 무엇: 키보드 조준(←/→ · A/D, 기획 '조작')의 회전 속도 숫자가 data.js 에 없다. `DATA.keyAimSpeed`(도/초) 를 넣어 달라. 지금 화면 코드는 `D.keyAimSpeed ?? 90` 으로 임시값 90 을 쓴다.
- 근거: src/main.js `frame()` 키보드 조준
- 완료 조건: data.js 에 `keyAimSpeed` 가 생긴다 (그러면 개발이 임시값을 지운다)
- 결과: data.js 에 `keyAimSpeed: 90`(도/초)를 넣었다(발사 구역, `minAngle` 아래). 끝에서 끝 156° 약 1.7초 · 60fps 한 프레임 1.5° 라 틈 샷을 겨눌 수 있다. 개발은 `?? 90` 임시값을 지우면 된다.

## T-04 · ASK · balance-analyst → game-designer · done
- 무엇: 이긴 판 점수에 조준 실력이 안 드러난다. 봇 60판씩: 잘하는 봇 승률 100% · 점수 중앙값 32,150 / "위쪽 아무 데나" 68% · 33,733 / "맨 아래만" 72% · 34,557. 점수(R27)가 부순 돌 체력 합이 거의 전부라 끝까지 간 판은 비슷하다. 승률 차는 숫자(`ballMaxLife` 10→3 등)로 만들었지만 점수 차는 숫자로 만들기 어렵다(시간 보너스는 15초 차 × 10 = 150점뿐). R27 에 실력 보상(예: 한 줄 쏘기 연속 부숨 · 틈 샷 · 남은 하트 비중)을 넣을지, 승률 차만으로 충분한지 정해 달라.
- 근거: team/balance.md v1 표 · `sh team/sim/par.sh 60 '{}'`
- 완료 조건: 기획서 R27 에 결정이 적힌다(그대로 / 바꿈). 바꾸면 밸런스가 숫자를 단다
- 결과: **바꿈.** design.md v1.2. R27 = 돌 점수 `round(maxHp × 아슬아슬 배율 × 연쇄 배율)` + 거인 점수 + 빠른 처치 보너스 + 승리 보너스 + 주머니. 실력 보상 2개: R35 한 발 연쇄(한 구슬이 날아간 동안 부순 돌 수로 배율 `min(1 + comboStep × (kills-1), comboMax)`, 번개 · 증기 · 운석 좌우 같은 step 포함, 불 지속 · 거인 제외) — 틈 샷 보상. R36 거인 빨리 잡기(`max(0, bossParTime[stage] - t) × bossTimeBonus`). 경험치는 안 바꿈. 숫자 → T-05, 코어 · 화면 → T-06.

## T-05 · REQ · game-designer → balance-analyst · done
- 무엇: design.md v1.2 R35 · R36 의 새 숫자를 data.js 에 넣고 봇으로 맞춰 달라. `DATA.comboStep` · `DATA.comboMax` · `DATA.comboShowFrom` · `DATA.bossParTime`(배열, 1부터) · `DATA.bossTimeBonus`. 승리 보너스 `heartBonus` · `timeBonus` 도 함께 다시 봐 달라.
- 근거: design.md R27 · R35 · R36, T-04, balance.md v1 표(이긴 판 32~35k 로 비슷)
- 완료 조건: 이긴 판 점수 중앙값이 잘하는 봇 ≥ 맨 아래 · 위쪽 아무 데나 봇의 1.3배. 연쇄 · 빠른 처치 점수가 잘하는 봇 총점의 25~50% (부순 양이 여전히 중심). 승률 · 판 길이 · 첫 레벨업은 v1 표와 같은 범위(경험치는 안 바뀜). balance.md 에 표를 단다.
- 결과: (balance-analyst) 코어(T-06)로 시뮬해 맞췄다. data.js: `comboStep` 0.5→**0.25** · `comboMax` 4→**2** · `comboShowFrom` 3 그대로 · `bossParTime` {36,34,32}→**{1:29, 2:25, 3:30}** · `bossTimeBonus` 100→**1800** · `heartBonus` 300 그대로 · `timeBonus` 10→**50** (`parTime` 420 그대로). 이긴 판 점수 중앙값(봇마다 60판, 시드 1000~ / 2000~): 잘하는 65,042 / 65,078 · 맨 아래 48,064 / 48,157 (**1.35× / 1.35×**) · 위쪽 아무 데나 48,114 / 44,894 (**1.35× / 1.45×**). 잘하는 봇 총점 중 연쇄 + 빠른 처치 **46%**(연쇄 3% · 빠른 처치 43%), 부순 돌 40%. 점수 숫자만 바꿨으므로 판 흐름은 그대로다: 길이 · 첫 레벨업 · 거인전 길이는 v1 표와 같고, 승률은 맨 아래 72→70% 하나만 다르다 — 이건 T-06 코어 변경(증기 · 운석 대상 거리 순) 탓으로, 점수 숫자를 바꾸기 전 같은 코어에서도 70% 였다(par.sh 60 재확인). 표 · 근거는 balance.md 'v1.2'. **단, 실력 차는 거의 빠른 처치(R36)가 만들고 연쇄(R35)는 실력을 못 가른다** — 봇 시뮬에서 긴 연쇄는 '맨 아래만' 봇이 더 많이 냈다(comboStep 을 키울수록 비율이 내려감). 그래서 연쇄 배율은 손맛 정도로 낮췄다. 구조 질문은 T-15 로 기획팀에. 다시 돌리기: `node team/sim/score.mjs 60 good,bottom,topAny`.

## T-06 · REQ · game-designer → developer · done
- 무엇: design.md v1.2 R27 · R35 · R36 을 코어와 화면에 넣어 달라. 코어: 구슬 `kills`(발사 때 0), 부순 돌 점수에 연쇄 배율, 같은 step 의 번개 · 뇌창 · 증기 · 운석 좌우 부숨도 그 구슬로 셈(맞은 돌부터 거리 순), 불 지속 · 거인 제외, 거인전 시간 `t`(elapsed 기준)와 빠른 처치 보너스, `state()` 에 `balls[].kills` · `bestCombo` · `bossTimes[]`. 화면: "연쇄 ×배율" 팝업(`comboShowFrom` 이상), "빠른 처치 +N" 팝업, 끝 화면 최고 연쇄 · 거인 처치 시간, 손맛 표 두 줄.
- 근거: design.md R27 · R35 · R36 · 손맛 표 · 화면 '끝'
- 완료 조건: 같은 seed 에서 한 구슬이 돌 3개를 부수면 셋째 돌 점수가 `round(maxHp × min(1 + 2×comboStep, comboMax))`. 거인 처치 때 점수가 `bossScore + round(max(0, bossParTime - t) × bossTimeBonus)` 만큼 오른다. DATA 숫자가 아직 없으면 `?? ` 임시값을 쓰고 T-05 뒤에 지운다.
- 결과: (developer) 코어 `src/core/game.js` — 구슬마다 `kills`(발사 때 0), `kill()` 이 구슬이 부순 돌이면 `kills+1` 하고 점수 `round(maxHp × 아슬아슬 × min(1 + comboStep × (kills-1), comboMax))`. 번개 · 뇌창 연쇄 · 증기 반경 · 운석 좌우는 그 구슬(src)로 넘기고 맞은 돌부터 거리 순으로 처리(증기 · 운석 대상 목록을 거리 순으로 정렬). 불 지속(src 없음) · 거인은 ×1, kills 그대로. 거인 처치 때 `bossScore + round(max(0, bossParTime[stage] - t) × bossTimeBonus)`, t = 거인 나온 뒤 elapsed(`bossTime`, 레벨업 · 멈춤 중 안 늘어남). `state()` 에 `balls[].kills` · `bestCombo` · `bossTimes`(길이 4, `bossTimes[stage]`, 못 깬 거인 null) 추가, `stats.comboScore` · `stats.fastScore`(밸런스 표용). 사건 `kill` 에 `kills · combo · pts`, 새 사건 `combo {x, y, kills, mul, ball}`, `bossKill` 에 `time · fast`. 확인: seed 1~6 자동 쏘기 2,269번 부숨에서 점수 공식 불일치 0, 거인 처치 12번 보너스 정상. 코어 API 그대로(`sh team/sim/par.sh 10 '{}'` 돈다). 화면: "연쇄 ×배율" 팝업(kills 늘수록 17→32px, 색 `#F4E9C8`→`#FFFFFF`, 같은 구슬 팝업은 하나로 갈아 끼움, popMax 안) + 오르는 화음 + 짧은 흔들림 · 히트스톱 40ms. "빠른 처치 +N · t초" 큰 알림(맨 위 층 — 거인 처치 직후 레벨업 카드 위 빈자리) + 화음 끝 "칭". 끝 화면에 "한 발 최고 연쇄 N개" · "거인 처치 a초 · b초 · —". `?? 90` 임시값 지움(T-03). 근거: 스크린샷 artifacts/2026-12-08-ricochet-siege-phone-*.png · artifacts/play/2026-12-08-ricochet-siege/{phone,pc}/.

## T-07 · REQ · playtester → game-designer · done
- 무엇: (again · depth, 재미 카드 3·3) 판의 박자에 문제가 셋 있다.
  (1) **빈 1단계:** 시작 줄은 5초 안에 다 깨진다. 그 뒤 약 20초 동안 마당이 거의 비고, 1단계 내내 무작위로 눌러도 하트를 잃지 않는다. 위협은 "첫 거인이 35초 안에 선에 닿느냐" 하나뿐이다.
  (2) **거인 즉사(R24):** 거인이 선에 닿으면 하트가 6개 · 4개 남아 있어도 그 자리에서 끝난다. 하트 · 성벽 수리 카드 · 하트 최대 7이 거인전에서는 아무 뜻이 없다. 끝 화면은 왜 졌는지(거인이 닿음) 말하지 않는다.
  (3) **후반 카드가 밋밋하다:** 칸 5개가 차면 카드가 "돌 구슬 Lv3 · 서리 Lv2 · 수리" 같은 작은 숫자 올림뿐이다. 가운데 카드만 골라도 3단계까지 간다. 3단계는 1분 만에 돌이 13→85개(체력 100 안팎)로 늘어 같은 각도를 반복해 갈아 내는 구간이 된다.
- 근거: team/scratch/play-phone/02-10s.png · 17-85s.png · timeline.json(90초 하트 5 그대로) · team/scratch/deep/08-after-pick-3.png(돌 0개) · team/scratch/evo/05-over.png(1:54, 하트 6개 남기고 짐) · team/scratch/evo2/31-over.png(5:52, 하트 4개 남기고 짐) · team/scratch/evo2 로그 레벨업 16~22 · team/scratch/deep/26~29-ff-*.png · playtest.md 라운드 1
- 완료 조건 (이렇게 되면 again · depth 4): ① 시작 줄을 깬 뒤에도 0:05~0:40 사이 마당에 늘 경계선 쪽 절반 안에 다가오는 돌이 있다(무작위 봇이 1단계에서 하트를 잃는 판이 생긴다). ② 거인이 선에 닿았을 때 하트가 의미를 갖는다(예: 하트 N개를 잃고 거인이 밀려 올라감). 즉사를 남긴다면 거인 아래에 "닿으면 끝" 표시가 보이고, 끝 화면에 패배 원인(거인 / 돌)이 나온다. ③ Lv10 이후 카드 3장 중 1장은 빌드를 바꾸는 선택(진화 · 새 성질 · 칸 바꾸기 등)이고, "가운데만 고르기" 봇의 승률이 잘하는 봇보다 분명히 낮다(밸런스 표로 확인).
- 결과: (game-designer) design.md v1.3. ① **R37 이어지는 앞 줄** — 시작 줄 위로 일반 줄 `DATA.preRows` 줄을 빈틈없이 이어 놓는다. 테스트 조건: 1단계 elapsed 5~40초 모든 step 에 아랫변 > `(hudTop + lineY)/2` 인 돌 ≥ 1(플레이어가 다 깬 순간은 예외 기록). ② **R24 바꿈(즉사 없앰)** — 닿으면 하트 −`DATA.bossHitHearts`(조건 `2 ≤ 값 < startHearts`) + 거인 `DATA.bossKnockUp` px 밀려 올라감, 위험 띠에서 경계선 위 "하트 −N" 미리 표시. **R38 끝난 이유** — 코어 `overCause` 'brick' | 'boss' | 'win', 끝 화면 "이끼돌이 성벽을 넘었다" / "<거인 이름>이 성벽을 부쉈다" / "산성을 지켰다" + 힌트 한 줄. ③ **R39 바꾸어 담기** — Lv `DATA.buildCardFrom` 부터 진화 카드가 없으면 1장 확정: 가진 칸 하나 → 없는 종류, Lv · 발 수 유지(진화 길을 틈). **R40 서릿기둥**(서리 + 무쇠, 같은 칸 세로 `columnDmg` + 서리) = 넷째 진화. R20 특별 카드 자리 seed 난수(가운데만 봇 대비). 3단계 같은 각도 갈기 → **R41 심지돌**(2단계부터, 부수면 같은 줄 다른 돌 모두 `DATA.keystoneDmg`, 연쇄에 듦). 숫자 → T-17(balance), 코어 · 화면 → T-18(developer), 모양 · 색 → T-19(art).

## T-08 · REQ · playtester → developer · done
- 무엇: (feel 3) 틈 샷(R35 연쇄)이 이 게임 실력의 중심인데 조준이 돕지 않는다. (1) 조준 점선이 돌을 뚫고 첫 벽까지 그려져, 실제로는 앞 돌에 맞을 샷이 틈으로 들어갈 것처럼 보인다. (2) 조준점이 손가락 위치 그대로라, 위쪽 틈을 정확히 겨누면 엄지가 그 돌들을 가린다. 투석대 근처를 누르면 1~2px 에 각도가 크게 튄다. (3) 카드를 고른 뒤 글 없는 빈 카드 테두리가 마당 위를 날아가 버그처럼 보이고, 잠깐 투석대를 덮는다.
- 근거: team/scratch/deep/02-drag-aim.png(점선이 "2" · "3" 돌을 지나 벽까지) · team/scratch/deep/08-after-pick-3.png(빈 카드 테두리) · team/scratch/evo2/25-t300.png(투석대를 덮은 반투명 사각)
- 완료 조건 (이렇게 되면 feel 4): 점선이 첫 돌(또는 첫 벽)에서 멈추고 그 지점에 맞음 표시가 보인다(벽이 먼저면 지금처럼 튕긴 뒤 짧게). 투석대에서 가까운 곳(예: 반지름 60px 안)을 눌러도 각도가 튀지 않는다(최소 거리 보정 또는 상대 끌기 중 하나, design.md 의 '조작'과 맞게). 카드 고름 연출은 카드 내용(아이콘)이 칸 아이콘 쪽으로 줄어들며 날아가고, 빈 테두리만 남는 프레임이 없다.
- 결과: (developer) ① 조준 점선 `src/render.js` `drawAim` — 구슬 반지름만큼 넓힌 돌 · 거인 사각과 벽에 반직선을 쏴서 **첫 돌에서 멈추고 맞음 표시(빈 고리 + 점)**, 그 뒤 첫 튕김을 40px 짧게(알파 0.35, 그 사이 돌이 있으면 거기서 멈춤). 벽이 먼저면 지금처럼 튕긴 뒤 짧게. 시작 화면 점선도 같은 계산(돌에서 멈춤). ② 조준 = **누른 점으로 바로 겨누고, 그다음은 상대 끌기** (`src/main.js` onDown/onMove/onUp): 마당(경계선 위)에서 투석대 둘레 `aimNearR`(60) 밖을 누르면 그 점을 향하고, 끌기는 손가락 **가로 이동만큼 각도가 돈다**(`aimDragDegPerPx` 0.3도/px, 세로 이동은 무시) — 엄지를 아래로 내려 목표를 가리지 않은 채 0.3도 단위로 다듬는다. 투석대 60px 안 · 경계선 아래(아래 띠 포함)를 누르면 각도를 바꾸지 않고 상대 끌기만 하므로 1~2px 에 튀지 않는다. 짧은 탭(8px · 250ms 안)은 R3 대로 그 점으로 발사. 두 숫자는 지금 `D.aimNearR ?? 60` · `D.aimDragDegPerPx ?? 0.3` 임시값 → T-21(balance). ③ 카드 고름: `drawPickFly` 가 카드 테두리 대신 **카드 아이콘(원 + 구슬 그림)만** 1.08배 → 그 칸 아이콘 자리로 줄어들며 날아간다(바꾸어 담기는 그 칸, 강화는 그 종류 칸). 빈 테두리 프레임 없음. 근거: artifacts/dev/phone-2-01-drag.png(점선이 돌 "1" 아래에서 멈추고 고리 표시 · 손가락은 아래로 끌어 내림) · artifacts/dev/phone-2-03-boss1-in.png(아래 칸 쪽으로 나는 아이콘만) · artifacts/play/2026-12-08-ricochet-siege/{phone,pc}/.
- QA 확인 (2라운드): 통과. ① 시작 화면 점선이 첫 돌 "5" 아래에서 멈추고 고리 표시(artifacts/play/2026-12-08-ricochet-siege/phone/00-0s.png). ② PC 브라우저에서 투석대 12px 옆을 눌러도 aimAngle 90 그대로, 2px 끌기 0.6도 · 30px 9도(상대 끌기 0.3도/px). ③ 카드 고른 뒤 빈 테두리 프레임은 play 폰 · PC 스크린샷에서 못 봄.

## T-09 · REQ · playtester → art-director · done
- 무엇: (look 3) 싸움이 커지면 화면을 읽을 수 없다. (1) 팝업이 돌 체력 숫자 위에 겹친다 — "×2" 가 "20" · "11" 위에 겹치고, "연쇄 ×2" 와 "×2" 가 겹쳐 "연×2×2", "4개4개" 처럼 두 번 찍힌다. R33(체력 숫자가 맨 위 층)이 실제로는 지켜지지 않는다. "4개" 팝업은 무엇을 세는지 알 수 없다. (2) 얼거나 불붙은 돌이 거의 흰색이 되어 성질 색(껍질 · 쪼개짐 · 방패)이 사라진다. 3단계에 흰 돌이 10개 넘는다. (3) "거인" 등장 글자가 돌 · 구슬 한가운데에 겹친다.
- 근거: team/scratch/deep/28-ff-11.png · team/scratch/evo2/25-t300.png · team/scratch/deep/23-ff-6.png
- 완료 조건 (이렇게 되면 look 4): style.md 에 팝업 규칙(같은 자리 팝업은 합치거나 위로 밀기, 돌 숫자 위에는 반투명 이하, 동시 팝업 상한)과 상태 효과 표시 규칙(얼음 · 불은 몸통 색을 덮지 않는 테 · 입자로만 하고 성질 색 · 모양은 남김)이 적힌다. 같은 장면(3단계, 돌 50개 넘고 연쇄 중)의 스크린샷에서 모든 돌 숫자와 성질을 읽을 수 있다. 개발 반영은 art-director 가 developer 에게 티켓을 단다.
- 결과: (art-director) style.md **v2**. ① 새 절 "팝업 · 알림 배치": 마당(돌 · 거인 영역) 안에는 글자를 하나도 띄우지 않는다. 큰 알림(거인 등장 · 빠른 처치 · 거인 처치 · 단계)은 **자리 A = 위 HUD 2줄 자리를 1.5초 빌린 알림 띠**(어두운 판 알파 0.95, 20px, 동시 1개 · 줄 최대 2). 연쇄 · 아슬아슬은 **자리 B = 성벽 위 투석대 양옆 알약 2개**(왼 "한 발 N개 · ×배율" / 오 "아슬아슬 ×2 · n개", 판 알파 0.9, 16~18px). 알약은 각각 오브젝트 하나 — 값이 바뀌면 글만 바꾸고 튕김(같은 글 두 장 겹침 "연×2×2" · "4개4개" 원천 차단). 화면 전체 글자 알림 최대 3개. "N개" 단독 팝업은 없애고 연쇄 알약 글에 "한 발 N개"로 넣어 무엇을 세는지 밝혔다. 마당 안 피드백은 글자 대신 금 고리 · 금색 꼬리 · 흔들림. ② 상태 효과 원칙: 몸통 색 · 성질 표시는 절대 덮지 않는다. 얼음 = 바깥 2px `#6EC8FF` 테 + 왼쪽 위 서리 모서리(넓이 20% 이하, 숫자 상자 밖) + 오른쪽 위 원 표식, 불 = 윗변 바깥 불꽃 + 윗변 안쪽 2px 선 + 오른쪽 위 원 표식. 흰 번쩍은 구슬 직접 맞음만 · 알파 0.45 · 돌마다 120ms 에 1번(불 지속 · 연쇄 · 범위 피해는 번쩍이지 않음) — 흰 돌의 원인으로 보이는 '덮개가 계속 켜짐'을 막는다. ③ "거인" 마당 가운데 글자 삭제 → 알림 띠 "거인이 온다 · <이름>" + 마당 위 가장자리 붉은 띠 맥박. 이펙트 표 · 층 순서 · 대비 표도 고쳤다. 개발 반영 → T-16 (T-13 도 T-16 규칙으로 함께 닫힌다). 근거: team/scratch/deep/28-ff-11.png · team/scratch/evo2/25-t300.png · team/scratch/deep/23-ff-6.png · artifacts/qa/2026-12-08-ricochet-siege/phone-stage3-crowded.png · artifacts/qa/2026-12-08-ricochet-siege/phone-boss1.png

## T-10 · REQ · playtester → developer · done
- 무엇: (look · clarity) 첫 거인(바위 거인)이 이미 있는 돌 위에 겹쳐 나온다. 거인 몸 안에 돌 숫자 "18" · "28" 이 떠 있어 거인 체력과 헷갈리고, 그 돌을 어떻게 맞히는지도 알 수 없다.
- 근거: team/scratch/deep/13-boss1-1.5s.png · team/scratch/deep/14-boss1-fight.png (seed 7, fastForward 로 첫 거인 등장)
- 완료 조건: 거인이 나올 때 그 자리의 돌이 밀려나거나 정리되어, 어떤 장면에서도 거인 사각 안에 일반 돌이 보이지 않는다. seed 7 첫 거인 등장 스크린샷으로 확인한다.
- 결과: (developer) T-12 와 함께 고침 — 거인 사각과 겹친 일반 돌은 거인이 **깔아 뭉갠다**(사건 `crush`, 점수 · 경험치 · 하트 없음, 작은 조각 + 둔한 소리). 거인이 나올 때(`spawnBoss`)와 매 step 끝(`crushUnderBoss`)에 정리하므로 어떤 장면에서도 거인 사각 안에 돌이 남지 않는다. 근거: artifacts/dev/phone-2-03-boss1-in.png · artifacts/dev/phone-2-11-boss-plate.png(거인 "650" 안에 돌 숫자 없음) · 테스트 T-10 · T-12 통과.
- QA 확인 (2라운드): 통과. artifacts/qa/2026-12-08-ricochet-siege/phone-boss1.png · pc-boss1.png(seed 6, 거인 "646" 안에 돌 숫자 없음). 테스트 `T-10 · T-12` 통과.

## T-11 · BUG · qa → developer · done
- 무엇: (R1) 구슬이 마당 밖으로 나가 몇 프레임 동안 벽 바깥쪽으로 계속 간다. 벽 가 칸의 돌과 부딪힌 뒤 돌 충돌 처리가 구슬을 벽 밖으로 밀고 vx 를 바깥쪽으로 돌리는 것으로 보인다(벽 처리 뒤에 돌 처리가 와서 다시 벽 검사를 안 함).
- 재현: `createGame(DATA, 3, { skipTitle: true })` 에 QA 봇(`team/tests/helpers.mjs` `botInput`, 진화 > 새 구슬 > 강화)으로 돌리면 elapsed 318.45~318.48 에 뇌창 구슬 2647 이 x = -6.0 (r = 6), vx = -524 로 3 step 머문다. seed 1 t=191.93 가시 구슬 x = 355.5 > fieldW - r = 354, vx +126. seed 2 t=223.57 무쇠 구슬 x = 5.3.
- 근거: 테스트 `invariants.test.mjs` › "R1: 구슬은 마당 안에 있고(왼 · 오 · 위 벽 반사) …" 실패 (8 seed 중 3 seed)
- 완료 조건: 위 테스트가 통과한다 — 모든 step 에서 모든 구슬이 `r ≤ x ≤ fieldW - r`, `y ≥ r` 이고, 벽에 닿은 뒤 vx 가 마당 안쪽을 향한다.
- 결과: (developer) `src/core/game.js` `moveBalls` — 서브스텝마다 돌 충돌(`collide`) **뒤에 벽 검사를 한 번 더** 한다: x < r 이면 x = r · vx = |vx|, x > fieldW - r 이면 x = fieldW - r · vx = -|vx|, y < r 이면 y = r · vy = |vy|. 테스트 `R1: 구슬은 마당 안에 있고…` 통과(seed 1~5 · 11~13).
- QA 확인 (2라운드): 통과. invariants `R1` 11판(seed 1~5 · 11~13 · 31~33) 모든 step 구슬이 마당 안.

## T-12 · BUG · qa → developer · done
- 무엇: (R23 · R24) 거인 사각 안에 일반 돌이 겹친다 — T-10(첫 거인 등장 때)보다 넓다. ① 거인이 맨 위 줄 돌 위에 나오고 ② 거인(bossDescend 16)과 돌(descendSpeed 14~17)이 속도가 달라 겹친 채 같이 내려오며 ③ 안개 뱀은 좌우로 미끄러지며 돌을 뚫고 지나가고 ④ 우물 귀신이 부른 쪼개짐돌 · 거인 1 이 부른 껍질돌도 거인 안에 생긴다. 화면에서 돌 숫자가 거인 체력 숫자 위에 찍힌다.
- 재현: seed 1~3 봇 판, 거인이 있는 step 중 돌이 거인과 겹친 (돌 × step) — seed 1: 4,106 / seed 3: 17,052 (거인 3 에서 shielded · armored · plain · splitter 다 겹침). 브라우저: `node games/2026-12-08-ricochet-siege/team/tests/shots.mjs` → `artifacts/qa/2026-12-08-ricochet-siege/phone-boss1.png` (거인 "650" 위에 돌 "24" · "21" · "4").
- 근거: 테스트 `scenarios.test.mjs` › "T-10 · T-12 (R23 · R24): 거인 사각 안에 일반 돌이 겹치지 않는다" 실패 · 위 스크린샷
- 완료 조건: 위 테스트가 통과한다(seed 1~3, 어느 step 에도 거인 사각과 겹친 돌 0). 방법(거인이 나올 때 겹친 돌 정리 · 돌을 밀어냄 · 안개 뱀이 돌에 막혀 방향을 바꿈 · 부를 때 빈자리만)은 개발이 정하고, 기획 판단이 필요하면 game-designer 에게 ASK.
- 결과: (developer) 방법 = 거인이 깔아 뭉갬. `crushUnderBoss()` 가 거인 사각(±0.5px)과 겹친 돌을 없애고 `crush` 사건을 낸다 — 등장(`spawnBoss` 직후) · 속도 차 · 안개 뱀 미끄럼 · 밀려 올라감(R24) · 부른 돌을 step 끝에서 한꺼번에 정리. 쪼개짐돌 작은 돌은 처음부터 거인 사각 · 다른 돌과 겹치지 않는 빈자리(좌우 → 같은 칸 위로 첫 빈자리)에 놓아 바로 깔리지 않게 했다. 부르는 돌(바위 거인 · 우물 귀신)은 원래대로 거인 밖 칸. 테스트 `T-10 · T-12 (R23 · R24): 거인 사각 안에 일반 돌이 겹치지 않는다` 통과. 덤: 안개 뱀 밀림(R24-2)을 `deal` 로 옮겨 번개 · 증기 등 불 지속을 뺀 모든 맞음에 든다(테스트 R24-2 가 그렇게 셈).
- QA 확인 (2라운드): 통과. scenarios `T-10 · T-12` seed 1~3 겹침 0, invariants `crush` 205번 모두 점수 · 경험치 · 하트 없음.

## T-13 · BUG · qa → developer · done
- 무엇: (R33) "빠른 처치 +N · t초" 큰 알림과 "거인" 글자가 바탕 없이 돌 위에 그려져 돌 체력 숫자를 가린다. 알림 글자와 돌 숫자가 섞여 "113빠른 처치 +1015·1·223.9초77" 처럼 읽힌다. R33 은 돌 체력 숫자가 효과 위 층이어야 한다.
- 재현: 폰 390×844, seed 2, `window.__game.fastForward(…, true)` 로 두 번째 거인을 깬 직후(3단계 시작, 돌이 마당에 가득할 때).
- 근거: `artifacts/qa/2026-12-08-ricochet-siege/phone-stage3-crowded.png` (seed 2, fastForward 10초씩, 두 번째 거인 처치 직후) — 알림 줄이 y≈500(css 250) 돌 줄과 겹침, "8개" 팝업도 돌 "36" 위. 돌이 없는 판(`artifacts/qa/2026-12-08-ricochet-siege/phone-stage3.png`)에선 괜찮다.
- 완료 조건: 돌이 가득한 3단계 시작 화면에서 알림 글자 뒤에 어두운 바탕 판이 있거나(돌 숫자를 덮어도 알림은 읽히고 1.5초 안에 사라짐), 알림이 돌 숫자를 덮지 않는 자리(HUD 아래 띠 등)에 뜬다. 같은 장면 스크린샷에서 알림과 모든 돌 숫자를 읽을 수 있다. (팝업 일반 규칙은 T-09 에서 art-director 가 정한다 — 그 규칙을 따르면 된다.)
- 결과: (developer) T-16 규칙으로 닫음 — "빠른 처치 +N · t초" · "거인" · "N개" · "×2" · "연쇄" 를 마당에 그리지 않는다. 큰 알림은 위 HUD 2줄 자리의 **알림 띠**(바탕 판 `#141B2D` 0.95)로만, 거인 처치 뒤 "거인 처치 · 27.9초"/"빠른 처치 +1,015 · 23.9초" → "3단계" 차례로. 근거: artifacts/dev/phone-2-07-boss2-kill-levelup.png · phone-2-08-stage3-start.png(seed 2 두 번째 거인 처치 직후, 알림은 HUD 띠에만) · phone-3-09-grid.png(3단계 돌 50개 넘음, 마당 안 글자 0).
- QA 확인 (2라운드): 통과. artifacts/qa/2026-12-08-ricochet-siege/phone-stage3-crowded.png(3단계 돌 50개 넘음) — 마당 안 글자 0, 모든 돌 숫자 읽힘. 알림은 HUD 띠에만.

## T-14 · ASK · qa → game-designer · done
- 무엇: 기획서와 코어가 다르게 읽히는 곳 셋. 지금 코어 동작이 의도인지 정해 달라(테스트 기대값을 그에 맞춘다).
  (1) R12 "모든 돌은 초당 descendSpeed 만큼": 코어는 같은 칸에서 돌끼리 막는다 — 서리 걸린 돌 위 돌도 같이 느려지고(frostSlow 비율로), 무쇠에 맞은 돌 위 돌도 같이 밀려 올라가며, 새 줄은 생기자마자 0.8px 위로 밀린다(rowInterval × descendSpeed = 39.2 < rowH 40). 봇 8판에서 돌 step 의 약 10% 가 규칙 속도와 다르다. "칸 안에서 돌은 서로 겹치지 않고 아래 돌에 막힌다"를 규칙에 넣을까?
  (2) R20 "같은 카드는 겹치지 않는다" vs "3장이 안 되면 점수 주머니로 채운다": 코어는 주머니 2장(예: 발 수 +1 · 주머니 · 주머니)을 낸다. 주머니는 겹쳐도 되는가?
  (3) R4 줄 쏘기 도중 레벨업이 열리고 그 카드로 칸이 바뀌면(새 구슬이 돌 칸을 바꿈 등), 남은 발이 안 나가고 ready 에 남는다(seed 13 t=324). 잃는 구슬은 없다. 이대로 좋은가?
- 근거: `invariants.test.mjs` 기록 "R12 내려오기: 정확 3,024,028 · 느리거나 위로 325,354", R20 · R4 테스트에서 이 셋은 지금 허용으로 둠
- 완료 조건: design.md 에 셋 각각 "그대로" 또는 "바꿈"이 적힌다. 바꾸면 developer 에게 티켓.
- 결과: (game-designer) design.md v1.3, 셋 다 **그대로**(코어 동작을 규칙으로 확정, 개발 티켓 없음). ① R12 — 같은 칸에서 돌은 겹치지 않고 아래 돌에 막힌다(서리 돌 위 돌도 같이 느려짐, 무쇠로 밀린 돌은 위 돌도 밀어 올림, 새 줄은 겹치지 않는 자리까지 위로). `descendSpeed` = 막히지 않은 돌의 최대 속도. 테스트: 같은 칸 두 돌 세로 겹침 0, 내려온 거리 ≤ `descendSpeed × 배율 × dt`. ② R20 — 점수 주머니만 여러 장 겹쳐도 된다. 다른 카드는 같은 종류 + 같은 대상이 두 장 나오지 않는다. ③ R4 — 줄 쏘기 중 레벨업으로 칸이 바뀌면(새 구슬 · 진화 · 바꾸어 담기) 그 줄 쏘기는 끝나고 남은 발은 `ready` 에 남는다. 잃는 구슬 없음.

## T-15 · ASK · balance-analyst → game-designer · done
- 무엇: R35 한 발 연쇄가 조준 실력을 못 가른다. 지금 숫자는 T-05 조건(이긴 판 1.3배)을 빠른 처치(R36) 하나로 채웠다 — 잘하는 봇 총점의 43% 가 빠른 처치, 연쇄는 3%. 그대로 둘지, R35 를 바꿀지 정해 달라.
  - 근거 숫자(v1 점수 숫자 comboStep 0.5 · comboMax 4, 이긴 판, 60판): 연쇄 몫 — 잘하는 9% · **맨 아래만 15%** · 위쪽 아무 데나 9% · 틈 기둥 봇(`gapcol`, 돌이 가장 적은 기둥 너머 위로 넣기) 15%. 한 판 최고 연쇄 중앙값 잘하는 6 · 맨 아래 7 · gapcol 8. 구슬의 2번째 이상 부숨이 부순 돌 점수에서 차지하는 몫 잘하는 18% · 맨 아래 25% · 위쪽 17%.
  - 왜(추정 — 시간별로 나눠 재지는 않았다): 긴 연쇄는 틈 샷보다 돌이 빽빽할 때 구슬이 더미 사이에 갇혀 튕기면서 많이 나오는 것으로 보인다. 확실한 것: 느린 판이 부순 돌 점수가 많다(체력이 시간에 따라 커져서, 이긴 판 평균 부순 돌 점수 맨 아래 29,389 · 잘하는 25,407 = +16%, 판 길이 373초 · 356초).
  - 숫자로 안 되는 이유: 연쇄 배율을 키울수록 맨 아래 봇 대비 비율이 내려간다(지금 빠른 처치 숫자 그대로, 시드 1000~: comboStep 0.25 · comboMax 2 → 1.35× / 0.5 · 2 → 1.32× / 0.5 · 4 → 1.25×). 연쇄를 실력 보상으로 만들려면 규칙이 필요하다. 예: (a) 연쇄를 '위 벽 · 돌 뒤로 돌아 들어간 뒤' 부순 돌만 세기(틈 샷 판정), (b) 연쇄를 kills 대신 '발사 뒤 짧은 시간(예 0.6초) 안의 부숨'으로 세어 갇힘 연쇄를 빼기, (c) 그대로 두고 연쇄는 손맛 · 팝업용으로만(지금 상태).
- 근거: team/balance.md 'v1.2 (T-05)' · `node team/sim/score.mjs 60 good,bottom,topAny,gapcol '[{"comboStep":0.5,"comboMax":4}]'`
- 완료 조건: design.md R35 에 (a)/(b)/(c) 중 결정이 적힌다. 바꾸면 developer 에 코어 티켓, 밸런스가 다시 맞춘다
- 결과: (game-designer) **(c) 로 결정**, design.md v1.3 R35 · R27. 연쇄는 손맛 · 작은 덤, 실력 점수의 중심은 R36 빠른 처치. 규칙 코어는 안 바뀐다(틈 샷 판정 · 시간 창 없음 — 범위 '안 함'에 적음). 밸런스 조건: `comboMax ≤ 2`, 이긴 판 총점에서 연쇄 몫 10% 이하(지금 0.25 · 2, 3% 면 그대로 좋다). 표시는 style.md v2 · T-16 을 따른다(마당 안 연쇄 팝업 없음, 금색 꼬리 + 성벽 알약). 참고: v1.3 의 심지돌(R41)이 "노린 한 발로 줄을 통째로" 깨는 실력 보상을 연쇄와 별개로 준다.

## T-16 · REQ · art-director → developer · done
- 무엇: style.md v2 의 팝업 · 상태 표시 규칙을 화면에 넣어 달라 (T-09 결정 · T-13 해결책).
  1. **마당 안 글자 팝업 전부 없애기:** 아슬아슬 "×2", "연쇄 ×N", "N개", 거인 등장 "거인", "빠른 처치 +N · t초" 를 마당(y 84~경계선)에 그리지 않는다. 대신 아슬아슬로 부순 돌에 금 고리(`#F2B63C` 2px, 1→1.25배, 200ms), 연쇄 중인 구슬 꼬리 금색 · 길이 ×1.3(kills ≥ `comboShowFrom`).
  2. **알림 띠(자리 A):** 위 HUD 2줄(y 56~82) 자리에 둥근 판(x 12~378, 높이 26, 반지름 13, `#141B2D` 알파 0.95, 테 1px 알림 색 0.6, 왼쪽 세로 막대 4×14) + 20px 굵게 글. 떠 있는 동안 단계 · 시간(거인 체력) 막대 숨김. 150ms 나타남 · 1100ms 유지 · 250ms 사라짐. 동시 1개, 줄 최대 2(거인 등장 맨 앞). 글: "거인이 온다 · <거인 이름>" `#FF5A5A` / "빠른 처치 +1,015 · 23.9초" `#F2B63C` / 보너스 0 이면 "거인 처치 · 31.2초" `#F4E9C8` / "2단계" `#F4E9C8`. 레벨업 · 멈춤 중 유지 시간 멈춤. 거인 등장 마당 연출은 마당 위 가장자리 붉은 띠(24px, `#FF5A5A` 0.35→0) 맥박 2번 + 기존 안개 · 흔들림.
  3. **성벽 알약(자리 B):** 투석대 중심과 같은 높이. 왼쪽 "한 발 <kills>개 · ×<배율>"(이번 줄 쏘기에서 가장 큰 kills, `#F4E9C8`, 최대 배율이면 `#F2B63C`), 오른쪽(ready 수 오른쪽 +10px) "아슬아슬 ×2 · <n>개" `#F2B63C`. 알약 = 높이 30 · 반지름 15 · `#141B2D` 0.9 · 테 1.5px. 16px(숫자 18px). **알약마다 오브젝트 하나** — 값이 바뀌면 setText + 1→1.12→1 120ms, 새로 만들지 않는다. 마지막 갱신 뒤 900ms 유지 → 250ms 사라짐. 레벨업 덮개가 뜨면 100ms 에 사라짐. 연쇄 글 크기 17→32px 키우기는 뺀다(화음 · 히트스톱은 그대로).
  4. **상태 표시가 몸통 색을 덮지 않게:** 얼음 · 불 상태에서 돌 몸통 fill · 성질 표시를 그대로 둔다. 얼음 = 바깥 2px `#6EC8FF` 테 + 왼쪽 위 서리 모서리 삼각(C×0.28 × 높이×0.45, `#E6F7FF` 0.35, 사선 2줄) + 오른쪽 위 원 표식(지름 12, `#141B2D`, 테 `#6EC8FF`, 6갈래 별). 불 = 윗변 바깥 불꽃 3개 + 윗변 안쪽 2px `#FF8A3D` 0.7 선 + 오른쪽 위 원 표식(테 `#FF8A3D`, 불꽃 삼각 `#FFE08A`). 둘 다면 표식 2개 나란히.
  5. **흰 번쩍 제한:** 구슬이 직접 맞힐 때만, `#FFFFFF` 알파 0.45, 50ms, 같은 돌 120ms 에 1번. 불 지속 · 번개 · 증기 · 운석 범위 피해는 번쩍이지 않는다. 번쩍 끝나면 덮개 알파가 반드시 0 으로 돌아오는지 확인(지금 흰 돌이 상태 동안 계속 하얗다).
- 근거: team/scratch/evo2/25-t300.png (불 · 얼음 돌 10개 넘게 흰색, "연×2×2" · "4개4개") · team/scratch/deep/28-ff-11.png ("×2" 가 "20" · "11" · "53" 위) · team/scratch/deep/23-ff-6.png ("거인" 이 마당 가운데) · artifacts/qa/2026-12-08-ricochet-siege/phone-stage3-crowded.png ("빠른 처치" 가 돌 줄 위 · "8개" 가 돌 위) · artifacts/qa/2026-12-08-ricochet-siege/phone-boss1.png ("거인" 이 마당 가운데 · "4개" 가 무엇인지 모름) · style.md v2 "팝업 · 알림 배치" · "상태 효과" 절
- 완료 조건: 폰 390×844, 3단계 돌 50개 넘고 연쇄 · 아슬아슬이 일어나는 장면(seed 2 두 번째 거인 처치 직후 = phone-stage3-crowded 장면 포함) 스크린샷에서 ① 마당 안에 돌 숫자를 가리는 글자가 0개 ② 모든 돌 숫자를 읽을 수 있고 ③ 얼음 · 불 돌의 몸통 색과 성질 표시(이끼 점 · 두 줄 테 · 금 · 화살 · 방패 막대)가 보이며 ④ 알림 띠 · 성벽 알약에 같은 글이 두 번 찍히지 않는다. 거인 등장 스크린샷에서 "거인이 온다 · <이름>" 이 HUD 2줄 자리에 보인다. 이걸로 T-13 도 닫는다.
- 결과: (developer) style.md v2 대로. 1. 마당 안 글자 팝업 전부 없앰(`addPop`/`view.pops` 삭제). 아슬아슬 부숨 = 금 고리 fx(2px `#F2B63C`, 1→1.25배 200ms) + 위험 띠 번쩍, 연쇄 = 구슬 꼬리 금색 · 길이 ×1.3(점 수는 trailLen 그대로, 간격만 늘림). 2. 알림 띠(`drawAlert`, y 56~82, 판 · 테 · 왼 막대 · 20px, 150/1100/250ms, 동시 1 · 줄 최대 2 · 거인 등장 맨 앞 · 넘치면 '단계'부터 버림, 레벨업 · 멈춤 중 시간 멈춤, 떠 있는 동안 단계 · 막대 숨김). 레벨업 덮개는 HUD 아래만 덮어 띠가 보인다. 거인 등장 마당 연출 = 위 가장자리 붉은 띠 맥박 2번 + 안개 + 세로 흔들림. 3. 성벽 알약(`drawPills`, 투석대 높이, 왼 "한 발 N개 · ×배율"(이번 줄 쏘기 최대 kills, comboMax 면 금색) · 오 "아슬아슬 ×2 · n개"). 알약마다 오브젝트 하나 — 값이 바뀌면 글만 바꾸고 1→1.12→1 튕김, 900ms 유지 → 250ms 사라짐, 레벨업 덮개면 100ms 에 사라짐. 폰 390 폭에서 오른쪽 알약은 자리가 모자라 14~13px 로 줄인다(왼 16px). 4. 상태 표시(`drawBrick`): 몸통 · 성질 표시 그대로, 얼음 = 바깥 2px 테(걸릴 때 1.3→1배, 위험 띠 빨강 테면 안쪽) + 왼쪽 위 서리 모서리 + 오른쪽 위 원 표식, 불 = 윗변 바깥 불꽃 3개 + 윗변 안쪽 2px 선 + 원 표식, 둘 다면 표식 2개. 5. 흰 덮개 버그 원인 = 코어가 불 지속 피해 틱마다 `flash = 1` 을 다시 켰다 → 코어 `deal(…, direct)` 로 **구슬 직접 맞힘만** 번쩍(사건 `hit.direct`), 화면은 돌마다 시각 기록(`view.flashAt`)으로 50ms · 알파 0.45 · 같은 돌 120ms 에 1번, 그 밖엔 0. 테스트 고리 `fastForward` 도 알림 · 알약 시계를 같이 흘린다. 근거: artifacts/dev/phone-3-09-grid.png · crop-pill.png(불 · 얼음 돌의 몸통색 · 성질 그대로, 알약 "아슬아슬 ×2 · 1개") · phone-2-08-stage3-start.png · phone-2-03-boss1-in.png("거인이 온다 · 바위 거인" 이 HUD 2줄 자리).
- QA 확인 (2라운드): 통과. phone-stage3-crowded.png 에서 불 · 얼음 돌의 몸통색 · 성질 표시(테 두 줄 · 금 · 화살 · 방패 막대 · 심지 빛줄)가 보이고 흰 돌 없음, 마당 안 팝업 없음. 성벽 알약 · 알림 띠 같은 글 두 번 찍힘 못 봄.

## T-17 · REQ · game-designer → balance-analyst · done
- 무엇: design.md v1.3 의 새 숫자를 data.js 에 넣고 봇으로 맞춰 달라.
  - R37: `DATA.preRows`(시작 줄 위로 이어 놓는 일반 줄 수, 맨 위 줄 윗변 ≥ hudTop - rowH 까지 빈틈없이).
  - R24: `DATA.bossHitHearts`(조건 `2 ≤ 값 < startHearts`) · `DATA.bossKnockUp`(px).
  - R39: `DATA.buildCardFrom`(플레이어 레벨, 기획 의도 Lv8 안팎).
  - R40: `DATA.balls.pillar` = `{ dmg, columnDmg, speedMul }`(서리 + 무쇠 진화, 다른 진화 3종과 비슷한 세기).
  - R41: `DATA.keystoneChance(stage)`(2단계부터, 1단계 0) · `DATA.keystoneDmg`.
  - R35: 지금 `comboStep 0.25 · comboMax 2` 유지 확인(T-15 = (c), 조건 `comboMax ≤ 2`, 이긴 판 연쇄 몫 ≤ 10%).
  - 봇에 "가운데만 고르기"(cardTimeout 처럼 늘 pick 1) 와 "같은 각도 반복" 봇을 더해 달라.
- 근거: design.md v1.3 R24 · R37~R41, T-07 완료 조건
- 완료 조건: balance.md 'v1.3' 표에 — ① 아무 데나 쏘는 봇이 1단계(첫 거인 전)에 하트를 잃는 판 비율 ≥ 50%, 잘하는 봇은 ≤ 10%. 첫 레벨업(R19) 30초 안 유지. ② 하트 가득(startHearts)일 때 거인 한 번 닿아도 산다, 거인에게 지는 판의 끝 이유가 'boss' 로 기록됨. ③ "가운데만 고르기" 봇 승률이 잘하는 봇보다 20%p 이상 낮다. ④ 3단계 생존 시간: 심지돌 노리는 봇 > 같은 각도 반복 봇. ⑤ 판 길이 약 6분 · 이긴 판 점수 1.3배(T-05) 유지. 코어가 아직 없으면 `??` 임시값으로 developer 가 먼저 넣고(T-18) 그 뒤 맞춘다.
- 결과: (balance-analyst) **1차 값**(손계산, 코어 T-18 전 — 시뮬 미확인이라 open 유지). data.js: `preRows 6`(맨 위 윗변 −30 ≥ −40) · `bossHitHearts 3` · `bossKnockUp 160` · `buildCardFrom 8` · `balls.pillar { speedMul 0.85, dmg 14, columnDmg 6, frostTime 3, frostSlow 0.5 }` · `keystoneChance {1: 0, 2: 0.18, 3: 0.28}` · `keystoneDmg 50`. R35: comboMax 2 ≤ 2, 이긴 판 연쇄 몫 3~8% ≤ 10% (balance.md v1.2 표) — 맞음. 새 봇 `center`(가운데만) · `same`(같은 각도) · `keystone`(심지돌 노리기) 을 team/sim/bots.mjs 에 넣음. 근거 balance.md 'v1.3 (T-17)'. T-18 뒤 봇 시뮬로 ①~⑤ 를 맞춘다.
  - (balance-analyst, 2차 — 코어 T-18 뒤 봇 시뮬, 봇마다 60판 × 시드 1000~ · 2000~, `team/sim/v13.mjs`) **①~⑤ 모두 맞음.** ① 무작위 봇 1단계 하트 잃은 판 72% · 62%(≥ 50%), 잘하는 0% · 0%, 첫 레벨업 p90 최대 13.8초. ② 하트 5 이상에서 거인에 처음 닿은 판(무작위 14 · 12판 등) 모두 그 닿음에서 살았고, 거인에게 진 판은 `overCause 'boss'`. ③ 가운데만 72% · 58% vs 잘하는 98% · 100% (−26 · −42%p). ④ 3단계 생존 심지돌 봇 119.4 · 118.1초 vs 같은 각도 봇 42.9 · 42.9초(`same` 은 1 · 2단계 잘하는 봇처럼, 3단계부터 한 점 — 처음부터 한 점은 1단계 30초에 져서 비교 불가). ⑤ 잘하는 봇 길이 5.86 · 5.85분, 이긴 판 점수 잘하는/맨 아래 1.36× · 1.32×, 잘하는/위쪽 1.52× · 1.55×, 이긴 판 연쇄 몫 ≤ 7%, comboMax 2. ⑤ 를 위해 점수 숫자만 바꿈: `bossParTime (29, 25, 30) → (28, 24, 30)` · `bossTimeBonus 1800 → 2000` · `heartBonus 300 → 800` · `timeBonus 50 → 80` (v1.2 값 그대로면 1.29× · 1.28× 로 깨졌다). 1차 값(preRows · bossHitHearts · bossKnockUp · buildCardFrom · pillar · keystoneChance · keystoneDmg)은 그대로. keystoneDmg 70 · 90, buildCardFrom 10 도 재 봄. 남은 것 둘은 기획팀 티켓 T-23(심지돌이 실력을 못 가름) · T-24(바꾸어 담기 Lv8 = 1:07). 표: balance.md 'v1.3 시뮬'.

## T-18 · REQ · game-designer → developer · done
- 무엇: design.md v1.3 을 코어와 화면에 넣어 달라.
  - 코어: R37 판 시작 때 시작 줄 위로 일반 줄 `preRows` 줄(1단계 일반 줄 규칙, elapsed 0 체력, hpJitter). R24 거인이 경계선에 닿으면 즉사 대신 하트 −`bossHitHearts` · 거인 y −`bossKnockUp`(체력 그대로, R36 `t` 는 이어 셈). R38 `state().overCause` = null | 'brick' | 'boss' | 'win'(마지막 하트를 앗은 쪽). R39 `buildCardFrom` 레벨부터 진화 카드가 없으면 "바꾸어 담기" 카드 1장 확정(가진 비진화 칸 → 없는 종류, seed 난수, Lv · 발 수 유지, 카드 `kind: 'reforge'` 와 `from` · `to` 노출). R20 진화 · 바꾸어 담기 카드 자리를 seed 난수로. R40 서릿기둥(pillar) = 서리 + 무쇠 진화(맞은 돌 dmg, 같은 칸 다른 돌 모두 columnDmg + 서리, 밀기 없음). R41 심지돌(keystone) — 2단계부터 새 줄마다 keystoneChance(stage), 황금돌과 안 겹침, 줄에 최대 1개, 부서지면 같은 줄 높이(±rowH/2) 다른 돌에 keystoneDmg(껍질 · 방패 무시, 거인 제외). 서릿기둥 · 심지 피해로 같은 step 에 부서진 돌은 그 구슬 연쇄에 든다(R35, 거리 순). DATA 숫자가 없으면 `??` 임시값 → T-17 뒤 지운다.
  - 화면: R24 거인이 위험 띠에 들어오면 경계선 위 "하트 −N" 깜빡임 + 닿을 때 큰 흔들림 · 하트 N개 깨짐 · 튕겨 오름. R38 끝 화면 큰 글(이끼돌이 성벽을 넘었다 / <거인 이름>이 성벽을 부쉈다 / 산성을 지켰다) + 힌트 한 줄. R39 카드 "<원래> Lv<n> → <새> Lv<n>" + 꼬리표 "바꿈", 진화가 열리면 "→ 진화 가능", 두 구슬 그림. 고르면 칸 아이콘이 돌며 바뀜. 서릿기둥 구슬 · 심지돌 그림 · 손맛 표 줄(모양 · 색은 T-19 의 style.md 를 따름). R35 연쇄 표시는 T-16(style.md v2)대로 — 마당 안 연쇄 팝업 없음.
- 근거: design.md v1.3 R20 · R24 · R35 · R37~R41 · 손맛 표 · 화면 '끝' · '레벨업'
- 완료 조건: seed 고정으로 ① 시작 직후 state().enemies 에 시작 줄 + preRows 줄이 있고 elapsed 5~40 에 아랫변 > (hudTop + lineY)/2 돌이 있다 ② 거인이 선에 닿으면 hearts 가 bossHitHearts 줄고 scene 은 'play'(하트가 남으면), 거인 y 가 올라간다 ③ 지면 overCause 가 'brick' 또는 'boss', 이기면 'win', 끝 화면에 이유 글이 보인다 ④ Lv ≥ buildCardFrom 레벨업에서 진화가 없으면 cards 에 kind 'reforge' 가 있고 고르면 그 칸 Lv 가 그대로 ⑤ 심지돌이 부서지면 같은 줄 돌 체력이 keystoneDmg 만큼 준다. 콘솔 에러 0, smoke 통과.
- 결과: (developer) 코어 `src/core/game.js`: R37 `spawnStartRows` 뒤 시작 줄 윗변 위로 `preRows` 줄(`spawnRow(y)` — 1단계 일반 줄 규칙, 황금 · 성질 · hpJitter, elapsed 0). R24 거인 닿음 = 하트 −`bossHitHearts` · y −`bossKnockUp`(체력 · bossTime 그대로), 사건 `bossCrash` + `heart{n}`, 위험 띠 진입 사건 `bossWarn`, `state().boss.danger`. R38 `state().overCause` = null | 'brick' | 'boss' | 'win'(마지막 하트를 앗은 쪽). R39 `buildCardFrom` 이상에서 진화 카드가 없으면 바꾸어 담기 1장(가진 비진화 칸 → 없는 기본 종류, seed 난수), 고르면 그 칸 uid · count · ready · Lv 그대로 종류만 바뀜. R20 특별 카드(진화 · 바꾸어 담기) 자리 seed 난수. R4 v1.3: 새 구슬 · 진화 · 바꾸어 담기를 고르면 줄 쏘기 끝, 남은 발은 ready. R40 `pillar`(EVOLVED_KINDS 넷째, from frost+iron): 맞은 돌 dmg + 서리, 같은 칸 다른 돌 거리 순 columnDmg + 서리, 밀기 없음, 사건 `pillar`. R41 2단계부터 줄마다 `keystoneChance(stage)`, 황금돌과 다른 돌, 줄에 1개, 부서지면 같은 줄 높이(±rowH/2) 다른 돌에 `keystoneDmg`(껍질 · 방패 무시, 거인 제외, 거리 순, 그 구슬 연쇄에 듦), 사건 `keystone`. 덤: 구슬 피해 Lv 는 맞는 순간의 칸 Lv(나는 중 강화가 바로 듦). **카드 필드: 기존 `type` 을 유지한다** — `type: 'reforge'`, `kind` = 새 종류(=to), 그리고 `from` · `to` · `lv` · `slot` · `evoOpen`(열리는 진화 종류 또는 null). 진화는 계속 `type: 'evolve'`. 심지돌은 `trait === 'keystone'`. 화면: 거인 위험 띠 "하트 −N" 판(경계선에 걸침, 문장 아이콘 N개, 250ms 깜빡, 등장 0.8→1 + 경고 북, 닿으면 흰 번쩍 + 가장 큰 흔들림 + 하트 N개 동시 깨짐 + "쿠웅"), 끝 화면 이유 아이콘 · 큰 글 28px · 힌트 알약(style.md v3 ⑤ 배치), 바꾸어 담기 카드(점선 테두리, 두 원 + 같은 Lv 점, "바꿈" · "→ 진화 가능" 꼬리표), 고르면 칸 아이콘 Y축 한 바퀴, 서릿기둥 캡슐 구슬 · 세로 기둥 빛, 심지돌 빛줄 · 쐐기 · 부서짐 가로 빛줄, 소리 6개(keystone · pillar · warn · crash · reforge · crush). 확인: 코어 봇 8판 — 바꾸어 담기 56번 고름, 모두 Lv · 발 수 그대로 · 심지돌 부서짐 88번 · 끝 이유 win 2 / brick 6. 하트를 크게 준 판에서 거인 닿음 → 하트 −3 · y 485.9→326.1 · scene play 확인. 콘솔 에러 0, smoke 통과. 근거: artifacts/dev/phone-2-11-boss-plate.png · phone-2-13-over-boss.png("바위 거인이 성벽을 부쉈다" + "거인에게 구슬을 모아라") · phone-2-10-over.png("이끼돌이 성벽을 넘었다") · phone-2-06-reforge-card.png · phone-2-07-boss2-kill-levelup.png · parts.png(서릿기둥). **남은 것:** R37 테스트 조건(5~40초 모든 step 에 중간선 아래 돌)은 가장 아래 돌만 쏘는 봇에서는 그 봇이 늘 먼저 깨서 맞지 않는다(아무것도 안 쏘면 0번 어긋남, 무작위 탭은 약 30~45% step 어긋남) — 숫자 · 봇 기준은 T-17 · T-20.
- QA 확인 (2라운드): 코어 ①~⑤ 테스트 통과(R24 · R37 첫 줄 · R38 · R39 · R40 · R41 · crush). 화면: phone/pc-boss-warn.png("하트 −3" 판), phone/pc-boss-crash.png(하트 5 → 1 · 6 → 2, 거인 튕겨 오름, scene play), phone/pc-reforge-card.png("가시 Lv2 → 불씨 Lv2" · "바꿈" · 두 구슬 그림), phone-over.png("이끼돌이 성벽을 넘었다" + "아래쪽 돌을 먼저"), 'boss' 끝 화면은 artifacts/dev/phone-2-13-over-boss.png 로 봄. done 유지. 다만 R37 첫 10초 조건은 숫자 · 기획 문제로 T-25, 새 BUG 2개(T-27 · T-28)는 v1.3 전부터 있던 것으로 보인다.

## T-19 · REQ · game-designer → art-director · done
- 무엇: design.md v1.3 의 새 것의 모양 · 색을 style.md 에 정해 달라. ① 심지돌(R41, R33 "좌우로 뻗은 빛줄 무늬", 다른 성질 · 얼음 · 불 표시와 겹쳐도 읽힘) ② 서릿기둥 구슬(R40, 색 + 안쪽 무늬, 다른 9종과 회색으로도 구별) · 세로 기둥 빛 연출 ③ 바꾸어 담기 카드(R39, "바꿈" 꼬리표 색, 두 구슬 그림 배치) ④ 거인 위험 띠 "하트 −N" 표시(R24, 경계선 위, 돌 숫자를 가리지 않게) ⑤ 끝 화면 끝난 이유 글 · 힌트(R38). 개발 반영은 developer 에 티켓(T-18 과 함께 해도 된다).
- 근거: design.md v1.3 R24 · R33 · R38~R41 · 손맛 표
- 완료 조건: style.md 에 다섯 항목이 숫자(색 · 크기 · 시간)로 적힌다.
- 결과: style.md v3 의 새 절 "v3 새 것" ①~⑤ 에 적었다. ① 심지돌 몸통 `#5E3340` + 아래 20% 높이 가로 빛줄 `#FFD6B0`(양옆 바깥 6px · 끝 마름모) + 윗변 가운데 쐐기, 부서짐 줄 빛줄 200ms. ② 서릿기둥 = 늘 세로로 선 캡슐(1.6r×2.8r) 파랑→회색 + 가로 띠 3줄, 칸 세로 기둥 빛 200ms. ③ 바꾸어 담기 카드 = 점선 테두리 + 두 원(원래 알파 0.55 → 새, 같은 Lv 점) + "바꿈" `#9FE3F0` · "→ 진화 가능" `#F2B63C`. ④ "하트 −N" 판 = 경계선에 걸친 20px 판(거인 폭, 숫자 층 아래) 250ms 깜빡. ⑤ 끝 화면 이유 아이콘 y132 · 이유 글 28px y184 · 힌트 알약 y224, 아래 항목 20px 내림. 대비 · 이펙트 표 갱신. 화면 반영은 T-18 에 포함(따로 developer 티켓 안 닮).

## T-20 · REQ · developer → qa · done
- 무엇: design.md v1.3(T-18)이 들어가서 v1.2 기대값으로 짠 테스트 5개가 실패한다. 코어는 기획서 v1.3 대로 바뀌었으니 테스트를 v1.3 에 맞춰 달라.
  - `scenarios` › R24 "하트가 모두 사라진다" — v1.3 R24 는 닿으면 하트 −`bossHitHearts` + `bossKnockUp` 밀림(사건 `bossCrash`, `heart{n}`), 0 이하면 `overCause 'boss'`. invariants R24 내려오기 검사도 `bossCrash` step 은 빼야 한다(그 step 은 y −bossKnockUp).
  - `scenarios` › 첫 10초 "줄 수 3" — R37 로 시작 줄 위에 `preRows` 줄이 더 있다(일반 줄 규칙 · hpJitter · 성질).
  - `invariants` › R13 성질 표 — `keystone` 은 2단계부터(TRAIT_FROM 에 없음).
  - `invariants` › R11 — 진화 목록에 `pillar`(frost + iron) 넷째가 빠져 있어 "조건 없이 진화 카드"로 잡힌다(seed 13).
  - `balls` › 방패돌 "막혔는데 같은 step 피해" — 같은 step 의 서릿기둥 세로 피해(`pillar` 사건) · 심지돌 금 피해(`keystone` 사건)는 방패를 무시하는 게 규칙이다. `side` 에 두 사건을 넣어 달라. (R17 · 껍질돌 검사도 무쇠 · 운석 밀림 뒤 같은 step 의 다른 구슬 부숨, 나는 중 강화 같은 경우에 흔들릴 수 있다 — 지금은 통과.)
  - 새로 볼 것: `state().overCause`, 카드 `type: 'reforge'`(from · to · lv · slot · evoOpen), 특별 카드 자리 난수, 심지돌 `trait 'keystone'` 금 피해 = keystoneDmg, 서릿기둥 columnDmg, 사건 `crush`(거인이 깔아 뭉갠 돌 — 점수 · 경험치 · 하트 없음).
  - R37 테스트 조건은 `botInput`(가장 아래 돌 쏘기)로 재면 늘 어긋난다(봇이 중간선 아래로 오는 돌을 먼저 깸). 쏘지 않는 판 · 무작위 탭 판으로 재야 뜻이 맞다.
- 근거: `node --test "games/2026-12-08-ricochet-siege/team/tests/*.test.mjs"` → 67 중 62 통과 · 5 실패(위 다섯). T-11 · T-12 테스트는 통과.
- 완료 조건: 테스트가 design.md v1.3 기대값으로 바뀌고 모두 통과한다(코어가 어긋나면 developer 에 BUG).
- 결과: (qa) 테스트를 design.md v1.3 · data.js 기대값으로 고쳤다 — 67개 → **83개, 80 통과 · 3 실패**(셋 다 새로 찾은 것: T-25 · T-27 · T-28, 아래). 고친 다섯: R24 즉사 → `bossHitHearts` · `bossKnockUp` 테스트(scenarios, seed 6: 하트 5 → 2 · scene play · y −160 · 체력 그대로 · bossWarn · 뒤에 잡은 거인의 t 는 이어 셈), invariants R24 내려오기에서 `bossCrash` step 뺌 / 첫 10초 = startRows + preRows 줄 · 빈틈 없음 · 맨 위 윗변 ≥ hudTop − rowH · 앞 줄은 1단계 성질 · elapsed 0 체력 ± hpJitter / TRAIT_FROM 에 keystone 2 / 진화 넷(pillar = frost + iron, data.js 재료도 확인) / 방패 검사 `side` 에 pillar · keystone. 새로 더한 것: R4 구슬 안 잃음(다 돌아오면 ready = 발 수 합) · R12 겹침 0 · R20 특별 카드 자리(위 39 · 가운데 36 · 아래 40) · R24 위험 띠 `boss.danger` · `bossWarn` · R37 3개 · R38(진행 중 null, 끝 = 마지막 하트를 앗은 쪽 · win, 거인 방치 3판 모두 'boss', 손 놓음 'brick') · R39(Lv ≥ buildCardFrom 에 진화 없으면 바꾸어 담기 — 확정 92번 모두 나옴, 대상 · Lv · 발 수 · evoOpen, 고름 20번 그대로) · R40(직접 dmg · 같은 세로 띠 columnDmg + 서리 · 밀림 없음, 678번) · R41(1단계 0 · 줄에 1개 · 줄 비율 2단계 77/396 · 3단계 114/388 ≈ keystoneChance · 같은 줄 keystoneDmg 껍질 무시 · 다른 줄 · 거인 없음 · 연쇄 kills 거리 순) · crush(kill 사건 · 점수 · 하트 없음, 205번). 봇에 서릿기둥 길(seed 31~33) 추가. R37 은 개발 메모대로 봇을 셋으로 나눠 쟀다: 쏘지 않음 0% 어긋남(뜻 없음) · **무작위 탭 51.5%** · 가장 아래 100% → 기획서 조건 그대로는 무작위 탭에서도 안 맞는다 → ASK T-25. 근거: qa.md v2 표.

## T-21 · REQ · developer → balance-analyst · done
- 무엇: T-08 조준 손맛 숫자 두 개를 data.js 에 넣어 달라. `DATA.aimNearR`(논리 px — 투석대 둘레 이 안을 누르면 각도를 바꾸지 않는다, 임시 60) · `DATA.aimDragDegPerPx`(상대 끌기 화면 px 당 도, 임시 0.3 — 100px 끌면 30도, 끝에서 끝 156도 ≈ 520px). 지금 화면 코드는 `D.aimNearR ?? 60` · `D.aimDragDegPerPx ?? 0.3`.
- 근거: src/main.js 입력 절 · T-08
- 완료 조건: data.js 에 두 이름이 생긴다(그러면 개발이 `??` 임시값을 지운다).
- 결과: (balance-analyst) data.js 에 `aimNearR: 60` · `aimDragDegPerPx: 0.3` 을 넣었다(임시값과 같은 값, 발사 절 `keyAimSpeed` 위). **developer: src/main.js 의 `D.aimNearR ?? 60` · `D.aimDragDegPerPx ?? 0.3` 에서 `??` 임시값을 지워 달라.** 근거: 투석대 604 → 경계선 566 이 38px 라 60 이면 엄지 흔들림을 먹는다. 0.3 = 100px 30도, 1도 ≈ 3.3px. 봇은 tap 으로 쏘아 이 두 숫자는 시뮬로 못 잰다 — 플레이테스트 손맛으로 확인(balance.md v1.3-a · b).

## T-22 · REQ · playtester → game-designer · done
- 무엇: (again 3, 라운드 2) 판의 끝이 늘 같은 곳, 같은 모양이다. (1) **3단계 벽.** 본 9판(실제 입력 3 · 빨리 감기 6)이 모두 2~3단계 4:50~5:41 에서 졌고 승리는 0이다. 체력 60~160 돌이 위험 띠까지 차면 하트 6~7개가 10~20초 만에 한꺼번에 사라진다(full7: 5:03 하트 6 → 5:22 하트 0, pillar11: 5:32 하트 7 → 5:41 하트 0). 하트 · 수리 카드로 쌓은 여유가 의미 없어지고, 플레이어가 고칠 수 있는 실수로 보이지 않는다. (2) **거인전 뒤 쏟아짐.** 거인에 구슬을 모으는 동안 옆 돌이 위험 띠에 쌓였다가, 거인을 잡고 1초 뒤 하트 5 → 0(center3)이 된다. 위험 띠 안 돌 수가 화면에서 미리 읽히지 않는다. (3) **설명 없는 새 성질.** 쪼개짐 · 미끄럼 · 방패 · 심지돌이 단계 알림("2단계") 말고는 아무 설명 없이 나온다. 심지돌은 빛줄 무늬만 보고 "줄 전체 피해"를 알 수 없다. 끝 화면 힌트도 이유가 'brick' 이면 늘 "아래쪽 돌을 먼저"다.
- 근거: /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/playtest2/ 아래 — `full7/28-stage3-crowded.png` · `full7/30-t303.png` · `full7/32-over-1.5s.png` · `pillar11/35-boss-crash-h4.png` · `pillar11/38-over-1.5s.png` · `center3/17-boss-crash-400ms.png` → `center3/22-over-1.5s.png` · `win/over-seed{1,2,4,5,6,8}-brick.png` · `full7/13-stage2-start.png` · playtest.md 라운드 2
- 완료 조건 (이렇게 되면 again 4): ① 하트가 3단계에서도 버팀목이 된다. 한 번 무너지기 시작해도 하트 5개 이상이 10초 안에 다 사라지는 일이 드물다(예: 같은 step 에 여러 개 닿아도 하트 손실 상한, 하트를 잃으면 잠깐 내려옴 멈춤 · 맨 아래 줄 정리, 또는 3단계 체력 곡선 완화 — 기획이 정하고 숫자는 밸런스). ② 잘 고르고 잘 쏘는 사람(잘하는 봇)은 셋째 거인을 이기는 판이 분명히 있고(T-17 ⑤ 과 함께 balance.md 에 승률), 지는 판은 대개 셋째 거인전에서 진다. ③ 단계가 바뀔 때 새 성질 한 줄 알림(예: "2단계 · 심지돌 — 깨면 같은 줄 돌 모두 −50")이 HUD 띠에 뜬다. 끝 화면 힌트는 지게 만든 돌 성질이나 상황에 따라 다르다. ④ 거인전 중 위험 띠 안 돌이 많으면(예: 3개 이상) 그것이 화면에서 경고로 보인다.
- 결과: (game-designer) design.md **v1.4**. ① **R14 바꿈** — 돌 때문에 잃는 하트는 step 당 1개(닿은 돌은 모두 사라짐). **R42 성벽 충격파 새로** — 하트를 잃은 step · 거인이 닿은 step · 거인이 부서진 step 끝에 위험 띠 안(아랫변 > lineY − dangerZone) 일반 돌을 모두 `DATA.shockPush` 위로 밀어 올림(R12 대로 위 돌 함께, 피해 없음, 거인 제외, 사건 `shock{cause,pushed}`). 조건 `shockPush ≥ dangerZone` 이라 충격파 직후 위험 띠 돌 0개 → 하트 7개가 한 번에 녹지 않는다. 밸런스 조건: 하트 5+ → 0 이 10초 안인 판 ≤ 10%. ② 거인 처치 순간 충격파(R42 (c), R25). '진행과 난이도'에 3단계 "이길 수 있지만 긴장" 조건(잘하는 85~98% · 맨 아래 55~80% · 대충 10~35% · 진 판 절반 이상 3단계 · 이긴 판 남은 하트 중앙값 < 7). ③ **R44 새 돌 알림** — 성질마다 판에서 처음 보일 때 알림 띠 한 줄 + 그 돌에 고리(사건 `traitNew`, `state().seenTraits`, 글 6줄 표), 단계 알림에 새 성질 이름("2단계 · 쪼개짐 · 미끄럼 · 심지"). **R38 바꿈** — 끝 힌트 9줄 표, `overHint(state)` 순수 함수(src/core)가 `overCause` · `bossCrashes` · `overDuringBoss` · `overTrait` · `stage` 로 고름. ④ **R43 위험 띠 경고** — `state().dangerCount ≥ DATA.dangerWarnCount` 면 사건 `dangerWarn` + 띠 붉은 맥박 + 돌 수 배지(거인전 포함). 숫자 → T-30, 코어 · 화면 → T-31, 모양 → T-32.

## T-23 · ASK · balance-analyst → game-designer · done
- 무엇: R41 심지돌의 밸런스 조건(④ "심지돌 노리는 봇 > 같은 각도 반복 봇")은 글자 그대로 맞지만, 심지돌을 노리는 것 자체는 이득이 없다. 3단계에서 위험 돌 · 거인만 막고 나머지를 한 점으로 가는 봇(`sameSafe`)이 심지돌 봇과 같다(3단계 생존 118.4 vs 119.4초, 97% 이김). 이긴 판 점수도 심지돌 봇 68.5k · 71.8k < 잘하는 봇 72.3k · 74.8k. keystoneDmg 50 → 70 → 90 도 바꾸지 못했다(가운데만 봇 승률만 올라 ③ 여유가 준다). 심지돌을 "노릴 이유"로 만들 규칙을 둘지, 지금처럼 '보이면 덤' 으로 둘지 정해 달라. 숫자로만 고칠 길은 못 찾았다.
- 근거: team/balance.md 'v1.3 시뮬' ④ 주의 · keystoneDmg 비교 표, team/sim/bots.mjs `aimKeystone` · `aimSame3Safe`
- 완료 조건: design.md 에 (a) 지금 그대로(조건 ④ 는 글자대로 맞음) 또는 (b) 새 규칙(예: 심지 금 피해를 maxHp 비율로 · 심지돌 경험치 배율 · 금 맞은 줄 밀어 올리기) 중 하나가 적힌다. (b) 면 숫자 이름을 주면 밸런스가 맞춘다.
- 결과: (game-designer) **(b) 바꿈**, design.md v1.4 R41. 금 피해 = 맞는 돌마다 `max(DATA.keystoneDmg, ceil(그 돌 maxHp × DATA.keystoneRatio))`(껍질 · 방패 무시 그대로, `keystoneRatio < 1`). 3단계 두꺼운 돌 줄일수록 값이 커진다. 밸런스 조건 더함: `keystone` 봇이 `sameSafe` 보다 3단계 잃은 하트 중앙값이 적거나 승률 +5%p, 가운데만 봇 −20%p 유지. 못 맞추면 표로 보고 → 기획이 다시 본다. 숫자 → T-30.

## T-24 · ASK · balance-analyst → game-designer · done
- 무엇: R39 `buildCardFrom 8` 은 기획의 "Lv8 안팎"과 맞지만 "2단계 초 / 2~4분"과는 안 맞는다. 시뮬에서 잘하는 · 맨 아래 봇 모두 Lv8 = 약 1:07(1단계 중간), Lv10 = 약 2:00(2단계 시작과 같은 때). 10 으로 하면 ③ 도 맞지만(가운데만 −30 · −25%p), 잘하는 봇은 진화 카드가 먼저 떠서 바꾸어 담기를 Lv16~17 에야 처음 본다(8 이면 Lv8). 어느 쪽이 의도인가? 지금 data.js 는 8.
- 근거: team/balance.md 'v1.3 시뮬' buildCardFrom 표, team/sim/lvtime.mjs 출력(잘하는 봇 Lv8 67초 · Lv10 119초 · 2단계 시작 119초)
- 완료 조건: design.md 에 "Lv 기준"과 "시각 기준" 중 무엇이 우선인지 한 줄. 시각이면 밸런스가 10 으로 바꾸고 ③ 을 다시 잰다.
- 결과: (game-designer) **Lv 기준 우선, `buildCardFrom 8` 그대로.** design.md v1.4 R39 에 한 줄("시점은 플레이어 레벨로, 대개 1단계 중간 약 1분부터 — 시각은 목표 아님"), '진행과 난이도'에서 바꾸어 담기를 2~4분 칸에서 1~2분 칸으로 옮겼다. data.js 변경 없음.

## T-25 · ASK · qa → game-designer · done
- 무엇: R37 테스트 조건("1단계 elapsed 5~40초의 모든 step 에 아랫변이 (hudTop + lineY)/2 아래인 돌이 1개 이상")이 **쏘는 봇이면 누구에게도** 맞지 않는다. 봇 선택 문제가 아니라 뜻(마당 아래 절반이 비지 않음)이 안 이루어진 것으로 본다. seed 1~8, 1단계 5~40초 step 기준:
  - 쏘지 않음: 0% 어긋남 — 늘 맞지만 하트를 잃으며 판이 망가지는 것이라 뜻이 없다.
  - 무작위 탭(구슬이 다 돌아오면 step 마다 5% 확률로 마당 아무 데나): **51.5%** 어긋남, 처음 어긋나는 때 5.6~25.8초. 40초까지 하트 손실 0.
  - 가장 아래 돌 쏘기(QA 기본 봇, 끝 화면 힌트 "아래쪽 돌을 먼저" 그대로): **100%** 어긋남 — 5초에 이미 시작 줄을 다 깨고, 앞 줄(preRows)도 중간선에 닿기 전에 깬다.
  - 위쪽 아무 데나(scratch): 76% 어긋남.
  - 화면으로도 보인다: artifacts/play/2026-12-08-ricochet-siege/phone/06-30s.png — 30초, 가장 아래 돌 아랫변이 마당 중간 위, 아래 절반이 비어 있다.
- 물을 것: ① 조건이 어느 플레이어 기준인가(무작위 탭 · 가장 아래 · 둘 다)? 가장 아래 봇은 "잘하는 사람"이라 아래 절반을 늘 비우는 게 정상일 수도 있다. ② 무작위 탭에서도 안 맞으니 숫자(preRows · fillChance(1) · hpBase · descendSpeed(1) · tutorialTime)를 밸런스가 다시 맞출지(T-17 과 함께), 아니면 조건을 바꿀지(예: "step 의 90% 이상", "중간선 대신 위에서 2/3", "마당 돌 수 ≥ N")? 정하면 테스트를 그대로 맞춘다.
- 근거: 테스트 `scenarios` › "R37: 무작위 탭 판 — 5~40초 모든 step 에 중간선 아래 돌이 있다 (기획서 조건 그대로)" 실패 · "R37: (기록) 가장 아래 돌을 쏘는 봇" 100% · artifacts/play/2026-12-08-ricochet-siege/phone/06-30s.png
- 완료 조건: design.md R37 테스트 조건에 기준 봇(또는 비율)이 적힌다. 숫자로 맞추기로 하면 balance-analyst 티켓이 열린다.
- 결과: (game-designer) **조건을 바꿈**(숫자는 그대로), design.md v1.4 R37. 1단계 elapsed 5~40초 · seed 1~8. **R37-a** 쏘지 않는 판: 모든 step 에 중간선 아래 돌 ≥ 1. **R37-b** 무작위 탭 판(QA 지금 봇 그대로): (1) 모든 step 에 보이는 돌(아랫변 > hudTop) ≥ 1, (2) 중간선 아래 돌이 있는 step ≥ 40%(지금 48.5%). 가장 아래 · 잘하는 봇은 기준 아님(아래를 비우는 게 잘하는 플레이) — 기록만. 위협 여부는 밸런스 조건(무작위 봇 1단계 하트 손실 판 ≥ 50%)으로 잰다. 제작팀 제안의 80% 는 숫자 후보 최선(9.7% 어긋남)도 hpBase 를 판 전체에서 바꿔야 해서 버렸다. QA 는 'R37 무작위 탭' 테스트를 R37-a · R37-b 로 바꾼다.

## T-26 · ASK · qa → game-designer · done
- 무엇: 기획서가 말하지 않아 테스트 기대값을 못 정한 곳 셋. 지금 코어 동작을 적는다 — 의도인지 정해 달라.
  (1) R39 "아직 없는 구슬 종류"에 **돌 구슬(stone)** 이 드는가? 코어는 돌 구슬로 바꾸는 카드를 내지 않는다. 그래서 칸이 불씨 · 서리 · 번개 · 가시 · 무쇠 다섯이면 Lv ≥ 8 · 진화 없음이어도 바꾸어 담기가 안 나온다(seed 1 Lv8 · Lv9: 카드 up · up · up). R10 은 돌 구슬을 구슬 종류 6개 중 하나로 센다. 테스트는 지금 돌 구슬을 빼고 본다.
  (2) R11 진화 구슬을 **이미 가진 채로** 재료 두 개가 다시 mergeLevel 에 닿으면? 코어는 같은 진화 카드를 또 내고, 고르면 같은 진화 칸이 둘이 된다(seed 31 t≈355: ember2 · frost3 · pillar1 · iron3 · thorn1 → ember2 · pillar1 · pillar1 · thorn1). R11 글은 "두 재료가 mergeLevel 이상이면 진화 카드 확정"이라 테스트는 지금 이것을 허용으로 본다.
  (3) '규칙 코어 약속'은 카드 종류를 `cards[].kind`('new' · 'up' · **'evo'** · …)로 적었는데, 코어는 `cards[].type`('evolve' · 'reforge' …)이고 `kind` 는 구슬 종류다(T-18 에서 개발이 `type` 을 지킴). 테스트는 코어 쪽 이름을 쓴다. 기획서 문장만 맞추면 된다.
- 근거: invariants `R39` · `R11` 기록, design.md '규칙 코어 약속' · R10 · R11 · R39
- 완료 조건: design.md 에 셋 각각 "그대로" 또는 "바꿈"이 적힌다. 바꾸면 developer 티켓.
- 결과: (game-designer) design.md v1.4, 셋 다 **코어 그대로**(개발 티켓 없음). ① R39 — 바꿀 새 종류는 기본 5종(불씨 · 서리 · 번개 · 가시 · 무쇠) 중 없는 것, 돌 구슬로는 바꾸지 않는다(돌 구슬 칸은 원래 칸으로는 될 수 있음). 칸이 기본 5종으로 다 차면 바꾸어 담기 안 나옴. ② R11 — 같은 진화를 이미 가져도 재료 둘이 다시 mergeLevel 이면 같은 진화 카드 확정, 같은 진화 칸 둘 허용. ③ '규칙 코어 약속' — 카드 종류는 `cards[].type`(진화 `'evolve'` · 바꾸어 담기 `'reforge'`, 나머지도 코어 값이 정답), `cards[].kind` = 구슬 종류, 바꾸어 담기는 `from` · `to` · `lv` · `slot` · `evoOpen`.

## T-27 · BUG · qa → developer · done
- 무엇: (R12, v1.3 T-14 ① "어느 step 에도 같은 칸 두 돌의 세로 겹침 0") 두 돌이 한 step 동안 겹친 채로 남는다(다음 step 에 풀림). ① 새 줄이 y = hudTop − rowH 에 생기면서 바로 아래 줄과 겹친다 — 겹침 3~39px, 마당 위(안 보이는 곳). seed 1: t=24.00 3.5px · t=66.00 28.6px · t=68.80 29.4px. 판마다 100~120번. ② 쪼개짐돌의 작은 돌 두 개가 **같은 자리**(40px 다 겹침)에 생기거나 다른 돌 자리에 생긴다 — 마당 안에서 보인다. seed 1 t=287.95 (51.4, 377.1) 작은 돌 둘 · seed 2 t=310.45 (308.6, 225.9) · seed 3 t=284.18 (51.4, 258.4) 작은 돌이 방패돌과 겹침. (brickGap 3px 이하 겹침은 기록만 한다.)
- 재현: `node --test "games/2026-12-08-ricochet-siege/team/tests/invariants.test.mjs"` (seed 1~5 진화 > 새 구슬 > 강화 봇). 쪼개짐 자리는 `team/tests/helpers.mjs` botInput 으로 seed 1 을 t=287.95 까지 돌리면 같은 step 에 새로 생긴 small 돌 둘의 x · y 가 같다.
- 근거: 테스트 `invariants` › "R12 (v1.3): 어느 step 에도 두 돌이 겹치지 않는다 (brickGap 넘는 겹침 0)" 실패
- 완료 조건: 위 테스트 통과 — seed 1~5 · 11~13 · 31~33 모든 step 끝에서 두 돌의 겹침이 가로 · 세로 모두 brickGap 을 넘지 않는다(새 줄 · 작은 돌은 생기는 step 안에 겹치지 않는 자리로).
- 결과: (developer) src/core/game.js ① `freeSpawnY(cols, y)` — 새 줄(spawnRow) · 바위 거인이 부른 줄 · 우물 귀신 쪼개짐돌이 생길 때 그 칸들의 돌과 겹치면 한 y 로 위에 놓는다(줄 안 y 는 같게). ② 쪼개짐 작은 돌: 옆칸이 막히고 위 8칸도 다 차면 '바로 위' 대신 그 칸 돌 더미 맨 위(`freeSpawnY`)에 놓는다 — 두 작은 돌이 한 자리에 나던 원인. ③ `settle()` — step 끝(새 줄 · 쪼개짐 · 충격파 뒤)에 같은 칸에서 겹친 돌(1px 넘게)의 위 돌을 위로 민다, 바뀌지 않을 때까지 되풀이(미끄럼돌이 두 칸에 걸쳐 밀린 돌이 다른 돌을 지나가는 경우). ④ moveEnemies: 미끄럼돌이 1px 안쪽으로 스쳐 들어온 경우 위 돌을 밀어 올리지 않고 멈추기만 한다(서릿기둥 R40 '밀림 없음' 검사가 흔들리던 것). 근거: `node --test …invariants.test.mjs` → 'R12 (v1.3) 겹침 0' 통과, brickGap 이하 기록 최대 1.00px(전 3.00px). R40 · R12 내려오기도 통과.
- QA 확인 (3라운드): done 맞음. invariants 'R12 (v1.3) 겹침 0' 통과(11판 모든 step, brickGap 이하 기록만).

## T-28 · BUG · qa → developer · done
- 무엇: (R13 방패돌 · R8) 가시 구슬이 방패돌을 위에서 뚫고 **아래로 빠져나가는 중**(vy > 0)인데 아랫면 방패가 막아 위로 튕겨 다시 돌 안으로 들여보내고, 다음 step 에 그 구슬이 같은 돌에 피해를 준다. 아랫면 막음은 아래에서 올라와 닿은 구슬(vy < 0)에만 써야 한다고 본다.
- 재현: `createGame(DATA, 21, { skipTitle: true })` + `botInput`(defaultPick), t=315.867: 가시 구슬 3202 (30.5, 210.0) vx 441 · **vy +436** → shieldBlock #2941(방패돌, y 164.2~204.2) → (37.8, 198.2) vy −436 (돌 안). t=315.883: 다시 shieldBlock #2941 + hit #2941 dmg 2 (direct).
- 근거: 테스트 `balls` › "R13 방패돌: 아랫면 막음은 방패돌에서만, 막힌 맞힘은 피해 0" 실패 — `seed 21 t=315.88 방패에 막혔는데 같은 step 피해 — 사건 hit#3010:2! shieldBlock#2941 hit#2941:2!`
- 완료 조건: 위 테스트 통과(seed 1~5 · 21 · 22). 방패돌을 뚫고 아래로 나가는 가시 · 뇌창 구슬은 방패에 막히지 않고 그대로 나간다. 막힌 step 에 같은 구슬이 그 돌에 피해를 주지 않는다.
- 결과: (developer) src/core/game.js `collide()` — '아랫면에서 옴(fromBelow)'을 `axis y · below · **b.vy < 0**` 로 좁혔다. 아래로 빠져나가는(vy > 0) 구슬은 방패에 막히지 않아 가시 · 뇌창은 그대로 뚫고 나가고, 보통 구슬은 아래로 밀려나며 반사(아래로 계속)된다. 아래에서 올라오는 구슬만 막힘(피해 0). 근거: balls.test 'R13 방패돌: 아랫면 막음은 방패돌에서만, 막힌 맞힘은 피해 0' 통과(seed 21 t=315.87 사례 없어짐).
- QA 확인 (3라운드): done 맞음. balls 'R13 방패돌: 아랫면 막음은 방패돌에서만, 막힌 맞힘은 피해 0' 통과(seed 1~5 · 21 · 22).

## T-29 · ASK · balance-analyst → game-designer · done
- 무엇: (QA T-25 와 같은 문제 — 밸런스 쪽 숫자를 덧붙인다. T-25 와 함께 닫아도 된다) R37 테스트 조건("1단계 5~40초 모든 step 에 중간선 아래 돌 ≥ 1")을 **무작위 탭** 판에서는 숫자로 못 맞춘다. QA 테스트(scenarios.test.mjs 'R37 무작위 탭')와 같은 봇 · seed 1~8 로 재면 지금 51.5% step 이 어긋난다(쏘지 않는 판은 0%). 무작위 탭도 아래쪽 돌을 가장 많이 맞혀 중간선 아래 줄을 여러 줄 한꺼번에 비우고, 위 줄이 중간선까지 오는 데 몇 초가 걸리기 때문이다. 숫자 후보(`team/sim/r37.mjs`): `startRowsBottomY 380 · preRows 7` 31%, `410 · 8` 35%, `440 · 8` 24%, `tutorialDescendMul 1` 27%, `hpBase 20` 28%, `440 · 8 · hpBase 20` 9.7% — 어느 것도 0 이 아니고, hpBase 는 판 전체 곡선을 바꾼다. 그래서 data.js 는 그대로 두었다(T-17 ① 의 "무작위 봇 1단계 하트 잃음 ≥ 50%"는 72% · 62% 로 맞음).
- 근거: team/sim/r37.mjs 출력, team/balance.md 'v1.3 시뮬', T-07 ① 결과의 테스트 조건
- 완료 조건: design.md R37 테스트 조건을 (a) 쏘지 않는 판 · 잘하는 봇 기준으로 좁히거나 비율(예: 무작위 탭 어긋남 ≤ N%)로 바꾸거나, (b) 규칙을 더한다(예: 중간선 아래가 비면 다음 줄이 빨리 내려옴 — 숫자 이름을 주면 밸런스가 맞춘다). QA 테스트가 바뀐 조건을 따른다.
- 결과: (game-designer) **(a) 조건을 바꿈**, T-25 와 함께 닫음(결과는 T-25). data.js R37 숫자는 그대로. 밸런스 조건은 "무작위 봇 1단계 하트 손실 판 ≥ 50% · 잘하는 봇 ≤ 10% · 첫 레벨업 30초 안" 그대로(지금 72% · 62% 로 맞음).

## T-30 · REQ · game-designer → balance-analyst · done
- 무엇: design.md v1.4 의 새 숫자를 data.js 에 넣고 봇으로 맞춰 달라.
  - R42: `DATA.shockPush`(px, 조건 `≥ dangerZone`).
  - R43: `DATA.dangerWarnCount`(위험 띠 안 일반 돌 수, 기획 의도 3 안팎).
  - R41: `DATA.keystoneRatio`(0 < 값 < 1). `keystoneDmg` 는 바닥값으로 남김.
  - 3단계 곡선(`hpGrowth` · `fillChance(3)` · `descendSpeed(3)` · `rowInterval(3)`)은 필요하면 손본다.
- 근거: design.md v1.4 R14 · R41 · R42 · R43 · '진행과 난이도' 3단계 목표, T-22 · T-23
- 완료 조건: balance.md 'v1.4' 표에 (봇마다 60판 × 시드 두 묶음) ① 잘하는 승률 85~98% · 이긴 판 남은 하트 중앙값 < 7 ② 맨 아래 55~80% · 대충 10~35% ③ 대충 · 맨 아래 진 판의 절반 이상이 3단계(셋째 거인전 포함) ④ 돌 때문에 진 판 중 "하트 5+ → 0 이 10초 안" ≤ 10%(무작위 · 대충 · 맨 아래 각각) ⑤ `keystone` 봇이 `sameSafe` 보다 3단계 잃은 하트 중앙값이 적거나 승률 +5%p ⑥ 유지: 한 판 약 6분 · 첫 레벨업 30초 안 · 이긴 판 점수 1.3배 · 가운데만 −20%p · R37 무작위 봇 1단계 하트 손실 ≥ 50%. 코어가 아직 없으면 developer 가 `??` 임시값으로 먼저 넣고(T-31) 그 뒤 맞춘다. 못 맞춘 항목은 표에 적고 기획팀에 ASK.
- 결과: (balance-analyst) **1차 값**(손계산, 코어 T-31 전): data.js `shockPush: 80`(= dangerZone) · `dangerWarnCount: 3` · `keystoneRatio: 0.6`. 기존 숫자 그대로. 이유 balance.md 'v1.4 (T-30)'. T-31 뒤 시뮬로 ①~⑥ 맞춘다
  **2차 (시뮬, 코어 T-31 뒤, `team/sim/v14.mjs` 봇 8종 × 60판 × 시드 1000~ · 2000~)**: data.js `hpGrowth 1.55 → 1.45` · `bossHp[3] 1000 → 1500` · `bossParTime[3] 30 → 40`. `shockPush 80` · `dangerWarnCount 3` · `keystoneRatio 0.6` 그대로(120~200 · 다른 값도 차이 없음). 맞음: ③ 진 판 중 3단계 대충 70 · 77% · 맨 아래 100 · 100% ④ 하트 5+→0 10초 안 0%(무작위 · 대충 · 맨 아래 모두) ⑥ 판 6.09 · 6.10분 · 첫 레벨업 p90 ≤ 13.8초 · 이긴 판 1.43 · 1.49× · 가운데만 −28 · −22%p · R37 무작위 72 · 65%. 경계: ② 맨 아래 82 · 78% · 대충 10 · 7%(각 한 묶음이 2~3%p 넘침, 한 숫자가 둘을 같이 움직임). **못 맞춤: ① 잘하는 100 · 100% · 남은 하트 7, ⑤ keystone · sameSafe 3단계 잃은 하트 0 = 0** — 잘하는 계열 봇은 hpGrowth 1.9 · 3단계 내려옴 26 · 채움 0.72 · 셋째 거인 2000 에서도 하트를 안 잃고, 같은 숫자에서 대충 봇이 0% 로 무너짐. 규칙이 필요해 → T-38. 표 balance.md 'v1.4 시뮬'.

## T-31 · REQ · game-designer → developer · done
- 무엇: design.md v1.4 를 코어와 화면에 넣어 달라.
  - 코어: R14 돌로 잃는 하트 step 당 1개(닿은 돌 모두 사라짐). R42 성벽 충격파 — 트리거(돌로 하트 잃음 · 거인 닿음 · 거인 부서짐, 판이 안 끝났을 때, step 끝에 한 번) 때 아랫변 > lineY − dangerZone 인 일반 돌(거인 제외)을 `shockPush` 위로, 같은 칸 위 돌은 R12 대로 함께. 사건 `shock{cause:'brick'|'boss'|'bossKill', pushed}`. 거인 처치는 레벨업 열기 전에. R43 `state().dangerCount` · 사건 `dangerWarn{count}`(문턱을 아래→위로 넘을 때만). R44 성질 첫 등장(아랫변 > hudTop, 1단계 껍질 · 황금은 elapsed ≥ tutorialTime 뒤) 사건 `traitNew{trait,id}` · `state().seenTraits`. R38 `state().overTrait` · `overDuringBoss` · `bossCrashes`(새 거인마다 0), 순수 함수 `overHint(state)`(src/core, 9줄 표 id). R41 금 피해 = `max(keystoneDmg, ceil(maxHp × keystoneRatio))`. DATA 가 없으면 `??` 임시값(`shockPush ?? 60` · `dangerWarnCount ?? 3` · `keystoneRatio ?? 0.5`) → T-30 뒤 지운다.
  - 화면: 충격파 연출 · 소리, 위험 띠 경고(맥박 + 돌 수 배지) · 소리, 새 돌 알림 띠 한 줄(R44 글 표) + 그 돌 고리 + 소리, 단계 알림에 새 성질 이름, 끝 힌트를 `overHint` id → R38 표 글. 모양 · 색 · 알림 차례는 T-32(style.md)를 따른다.
- 근거: design.md v1.4 R14 · R38 · R41~R44 · 손맛 표 · 화면
- 완료 조건: seed 고정으로 ① 한 step 에 돌 둘이 선에 닿아도 하트 −1 ② 트리거 step 끝에 위험 띠 안 일반 돌 0 · `shock` 사건 ③ 거인 처치 step 에 `shock{cause:'bossKill'}` 뒤 scene 'levelup' ④ `dangerCount` 가 문턱을 넘을 때 `dangerWarn` 한 번 ⑤ 성질마다 `traitNew` 판에 한 번 ⑥ 끝난 판에서 `overHint` 가 표대로(예: 거인전 중 돌로 지면 'brickBoss') ⑦ 심지 금 피해 = 공식. 화면에서 충격파 · 경고 배지 · 새 돌 알림 · 상황별 힌트가 보인다. 콘솔 에러 0, smoke 통과.
- 결과: (developer) **코어** src/core/game.js · 새 src/core/hint.js. R14 — 닿은 돌을 모아 step 당 `loseHeart` 한 번(사건 `heart{n:1, touched, trait}`, x 가 가장 작은 돌이 `overTrait`). R42 — 트리거(돌 하트 · `bossCrash` · 거인 처치(승리 아닐 때))가 `shockCause` 를 세우고 step 끝 `shockwave()` 가 위험 띠 안 일반 돌을 `DATA.shockPush` 위로 + `settle()`(같은 칸 위 돌 함께), 사건 `shock{cause, pushed, ids:[{id,dy}]}`(ids = 같이 밀린 돌 포함, 화면 오프셋용). 판이 끝난 step 은 없음. 거인 처치는 같은 step 끝에 충격파 → 그 뒤 `openLevelUp`. R43 — `state().dangerCount`, 문턱을 아래→위로 넘을 때만 `dangerWarn{count}`. R44 — `traitNew{trait,id,x,y}` · `state().seenTraits`(아랫변 > hudTop, 1단계 껍질 · 황금은 elapsed ≥ tutorialTime). R38 — `state().overTrait`(brick 일 때만) · `overDuringBoss` · `bossCrashes`(새 거인마다 0), `overHint(state)` 순수 함수(9줄 표, game.js 에서도 다시 내보냄). R41 — 금 피해 `max(keystoneDmg, ceil(maxHp × keystoneRatio))`. `??` 임시값 없이 DATA 그대로 씀(T-30 값이 이미 있음). seed 1~8(봇 · 쏘지 않음 · 무작위 탭) 확인: 같은 step 하트 −2 이상 0번 · 충격파 51번(brick 35 · boss 2 · bossKill 14) 뒤 위험 띠 돌 0 · bossKill 14번 모두 같은 step 끝 scene levelup · dangerWarn 36번 중복 0 · traitNew 성질마다 판에 1번 · 힌트 bottom/slider/splitter · 금 피해 공식 40/40. **화면** src/main.js · render.js · text.js · audio.js: ① 충격파(style v4 ①) — 위쪽 반타원 고리 2개 300ms(bossKill 금색) · 띠 비움 빛 200ms · 성벽 줄눈 빛 300ms · 경계선 흰 겹침 80ms · 밀린 돌 오프셋 180ms Back.Out · 먼지 삼각 3개(최대 8돌) · 세로 흔들림 3px · 소리 `shock`. ② 경고 — 띠 심장 맥박 두 번(900ms, 0.10~0.34) · 위 가장자리 실선 2px · 끝나면 200ms · 왼쪽 경계선에 걸친 돌 수 배지(15px, 등장 0.7→1 Back.Out, 숫자 바뀌면 1.15 튕김) · "하트 −N" 판은 배지 오른쪽 +6 부터 · 소리 `heartbeat`. ③ 새 돌 — 알림 띠 이름 `#9FE3F0` + 설명 `#F7F4EC`, 16→15→14px, 넘치면 마지막 " · " 덩어리 뺌, 유지 2.4s(새 돌이 또 기다리면 1.8 · 4개 넘으면 1.2) · 그 돌에 고리 + 꺾쇠(1.6→1 220ms, 1↔1.08 맥박) · 소리 `traitNew`. 단계 알림 "2단계 · 쪼개짐 · 미끄럼 · 심지"(DATA 확률로 새로 열리는 성질을 셈). ④ 알림 차례 거인 > 처치 > 단계 > 새 돌, 기다림 4, 단계부터 버림, 새 돌은 안 버림, 거인 등장은 단계 · 새 돌을 100ms 에 걷고 끼어듦(걷힌 것은 거인 다음, 유지 처음부터), 사이 120ms 빈틈 동안 단계 표시 · 막대 숨김. ⑤ 끝 힌트 = `HINT_TEXT[overHint(st)]`, 알약 최대 358 · 316px 넘으면 두 줄 15px(" — " 뒤 또는 가운데 띄어쓰기), 위끝 y 208, 점수 296 · 최고 334 · 단계 366 · 칸 416 · 연쇄 480 · 거인 518. 끝 화면 이유 아이콘 돌도 `overTrait` 성질로. ⑥ 성벽 알약 16 → 15 → 14 → 짧은 글 16(아슬아슬은 위험 띠 아이콘) → 짧은 글 14, 단계는 판 · 화면 크기 동안 유지. T-21: `aimNearR ?? 60` · `aimDragDegPerPx ?? 0.3` 임시값 지움. 테스트 고리 `fastForward(sec, auto, dt, stopOn)` — 사건 이름에서 멈춤(연출 장면 찍기). 근거 스크린샷(폰 390×844): /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/shots/1-traitNew.png · 2-dangerWarn.png · 3-shock-60ms.png · 3-shock-180ms.png · 4-over.png('bottom') · 6-stage2-alert.png · 7-trait2.png · 8-over2.png('shielded') · 9-all.png(두 줄 힌트 bossTwice · boss, brickBoss) · s2-all.png(처치 → 단계 → 새 돌 알림 차례). check(games.json 없음 하나) · smoke 폰/PC 통과 · play 폰/PC 60초 에러 없음 · par13.sh 4판(good · random · keystone) 돈다. QA 테스트 R14 · R41 이 v1.3 기대값이라 실패 → T-33.
- QA 확인 (3라운드): 완료 조건 ①~⑦ 테스트로 확인 — invariants R14 (v1.4) · R42 · R43 · R44 · R38 (v1.4) · R41 (v1.4), scenarios R14 · R42 ④ · R42 (b) · R43 · R44 · R38 overHint 표 17가지 · 코어 약속 (v1.4) 모두 통과. 화면: artifacts/qa/2026-12-08-ricochet-siege/v14-*-traitNew · dangerWarn · shock · over-brick 에서 알림 띠 · 고리 · 배지 · 힌트 봄. 알림이 걷힐 때 단계 막대와 겹치는 것은 따로 T-35.

## T-32 · REQ · game-designer → art-director · done
- 무엇: design.md v1.4 의 새 그림을 style.md 에 정해 달라. ① 성벽 충격파(R42) — 경계선에서 위로 퍼지는 물결 · 밀린 돌 연출 · 시간 ② 위험 띠 경고(R43) — 띠 맥박 색 · 주기, 돌 수 배지 자리(돌 숫자 · "하트 −N" 판 · 투석대를 가리지 않게) ③ 새 돌 알림(R44) — 알림 띠 글 색 · 그 돌 고리 모양, 알림 차례(거인 등장 > 빠른 처치 · 거인 처치 > 단계 > 새 돌)와 줄 최대 수(새 돌 알림이 2단계 시작 때 셋 겹칠 수 있음) ④ 끝 화면 힌트 글이 길어짐(최대 약 26자) — 알약 폭 · 줄 바꿈. 개발 반영은 T-31 에 포함(따로 티켓 안 달아도 된다).
- 근거: design.md v1.4 R38 · R42~R44 · 손맛 표, playtest.md 라운드 2
- 완료 조건: style.md 에 네 항목이 숫자(색 · 크기 · 시간 · 자리)로 적힌다.
- 결과: style.md **v4**, 절 "v4 새 것" ①~⑥. ① 충격파 = (W/2, lineY) 위쪽 반타원 고리 2개 300ms(`#F4E9C8`, bossKill `#F2B63C`) + 띠 비움 빛 + 밀린 돌 오프셋 shockPush→0 180ms Back.Out + 줄눈 빛 · 흔들림 세로 3px. ② 경고 = 띠 `#FF5A5A` 심장 맥박 두 번(900ms 주기, 알파 0.10~0.34) + 경계선에 걸친 왼쪽 배지(x 12~, 높이 22, `#FF5A5A` 판 · `#141B2D` 15px 숫자); "하트 −N" 판은 배지 오른쪽 +6 부터. ③ 새 돌 = 알림 색 `#9FE3F0`(이름) + `#F7F4EC`(설명) 16→14px 한 줄, 유지 2400ms, 돌 고리 2px `#9FE3F0` + 꺾쇠(알림 떠 있는 동안만). ④ 차례 거인 등장 > 처치 > 단계 > 새 돌, 화면 1 + 기다림 최대 4, 새 돌 알림은 버리지 않음, 거인 등장은 끼어듦. ⑤ 힌트 알약 최대 358px, 글 316px 넘으면 두 줄 15px(높이 54), 위끝 y 208 고정, 아래 내용 y 재배치(점수 296 …). ⑥ (개발 메모) 성벽 알약 글자 최소 14px — 16→15→14px → 짧은 글("×2 · n개" + 위험 띠 아이콘) 순서; 폰 390 오른쪽 알약은 짧은 글 16px 이 정상. 대비 검사 4줄 추가. 화면 반영은 T-31.

## T-33 · REQ · developer → qa · done
- 무엇: design.md v1.4 가 코어에 들어가서 v1.3 기대값 테스트 2개가 실패한다(코어는 v1.4 대로). 테스트를 v1.4 에 맞춰 달라. 그리고 R42~R44 · R38 표 테스트를 더해 달라.
  - invariants › 'R14: 경계선에 닿은 돌은 사라지고 하나마다 하트 -1' — v1.4 R14 는 **step 당 하트 1개**(닿은 돌은 모두 사라짐). 지금 실패 `seed 32 하트 -1 인데 경계선 돌 2` 가 바로 그 경우. `heart` 사건에 `touched`(닿은 돌 수) · `trait` 를 넣었다.
  - invariants › 'R41 … keystoneDmg' — v1.4 금 피해 = `max(keystoneDmg, ceil(maxHp × keystoneRatio))`. 지금 실패는 `금 피해 50 를 안 받음 (51 · 59 · 65 · 71 …)` = 공식 값.
  - 새로 볼 것: 사건 `shock{cause:'brick'|'boss'|'bossKill', pushed, ids:[{id,dy}]}`(step 끝, 판이 끝난 step 은 없음, ids 는 같이 밀린 위 돌 포함) · `dangerWarn{count}` · `traitNew{trait,id,x,y}`, state `dangerCount` · `seenTraits` · `overTrait` · `overDuringBoss` · `bossCrashes`, 순수 함수 `overHint(state)`(src/core/hint.js, game.js 에서도 export). R12 '내려오기'에서 `shock` step 은 빼야 한다(위로 밀림 — 지금 검사는 '더 빨리 내려옴'만 봐서 통과).
  - R37 무작위 탭은 T-25 대로 R37-a · R37-b 로.
- 근거: `node --test "games/2026-12-08-ricochet-siege/team/tests/*.test.mjs"` → 83 중 80 통과 · 실패 3(R14 · R41 · R37 무작위 탭). R12 (T-27) · R13 방패(T-28) 통과.
- 완료 조건: 테스트가 design.md v1.4 기대값으로 바뀌고 통과한다(코어가 어긋나면 developer 에 BUG).
- 결과: (qa) 기대값은 design.md v1.4 · data.js 로만. **95 개 중 95 통과**(전 83). invariants — R14 (v1.4) 돌 하트 step 당 1 · heart.touched · 닿은 돌 모두 사라짐(둘 이상 닿은 step 도 봄) / R41 금 피해 = max(keystoneDmg, ceil(maxHp × keystoneRatio)) / R12 내려오기에서 shock step 뺌(45 step) / 새 R42(트리거 step 끝 한 번 · cause · 끝난 step 없음 · 뒤 위험 띠 0 · 띠 안 돌 ≥ shockPush 위로, 정확히 153 · 막혀 덜 내려왔던 돌 68 · 처치 충격파는 levelup 전) · R43(dangerCount = 띠 안 돌 수 · 문턱 넘을 때만 dangerWarn, 94번) · R44(성질마다 판에 한 번 · seenTraits · 1단계 껍질 · 황금 tutorialTime 뒤) · R38 (v1.4)(bossCrashes · overTrait = x 가장 작은 닿은 돌 · overDuringBoss · overHint = 표). scenarios — R37-a(0/16800) · R37-b(보이는 돌 없는 step 0 · 중간선 아래 48.4%) · 가장 아래 봇 기록 · R14 · R42 ④(쏘지 않는 판 4 seed: 하트 5개 = 5 step) · R42 (b) 거인 닿음 충격파 · R43 · R44 · overHint 표 17가지(hint.js · game.js 다시 내보내기 둘 다) · 끝난 판 힌트(bottom · bossTwice) · state() v1.4 칸. 기획서 표는 tests/helpers.mjs `HINT_TABLE` 로 옮김(코어 hint.js 를 보지 않음). 코어 어긋남 없음.

## T-34 · REQ · playtester → game-designer · rejected
- 무엇: (again 3, 라운드 3) 3단계 무너짐은 풀렸다(T-22 done). 이제 다시 할 마음을 깎는 것은 **판 첫머리의 빈 마당**이다. 맨 아래 돌을 실제 터치로 겨눠 쏘면 25초쯤부터 첫 거인(95초)까지 마당에 돌이 2~5개뿐이다(deep7 log: 23.9초 4개 · 29.3초 3개 · 41.1초 4개 · 53.5초 3개 · 59.3초 2개 · 71.3초 5개). 새 줄은 맨 위에서 나오자마자 깨지고, 위험 띠는 늘 비어 있다. 잘 쏠수록 1분 넘게 아무 위협도 고민도 없다. 매 판 이 1분을 다시 지나야 하니 "한 판 더"가 무겁다. 무작위 입력 play.mjs(seed 1)도 1:00 뒤 마당이 거의 빈다. 같은 줄기로, 잘하는 봇은 지금 숫자에서 30판 30승이고 이긴 판 남은 하트 중앙값이 7(가득)이다. 잘하는 사람에게는 3단계도 긴장이 없다(숫자는 T-30 이 맞추는 중).
- 근거: /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/playtest3/deep7/07-real-26s.png · 09-real-38s.png · 14-real-63s.png · deep7/log.json, /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/playtest3/play-phone/12-60s.png, /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/playtest3/sim.mjs 결과(good 30/30 · 남은 하트 중앙값 7 · bottom 28/30)
- 완료 조건 (이렇게 되면 again 4): ① 잘 쏘는 사람도 1단계 20~90초 동안 마당에 돌이 늘 8개 이상 있고, 위험 띠까지 내려오는 돌이 30초에 한 번은 생긴다(예: 마당이 비면 새 줄 주기가 짧아짐 · 마당 돌 수 하한 · 1단계 체력 곡선이 더 가파름 — 기획이 정하고 숫자는 밸런스). ② 잘하는 봇이 이긴 판 남은 하트 중앙값 < 7(T-30 ① 과 같은 조건)이 밸런스 표에 있다. ③ 첫 레벨업 30초 안 · 3단계 무너짐 조건(하트 5+ → 0 이 10초 안 ≤ 10%)은 그대로 지킨다.
- 결과: (balance-analyst, 제작팀 요청으로 숫자 몫을 대신 적음) **숫자로는 못 맞춤 → 규칙 T-38.** ① 1단계 20~90초(60판 × 두 묶음): 잘하는 봇 마당 돌 최소 중앙값 5 · 늘 8개 이상 판 10 · 12%, 위험 띠에 닿은 판 0%(빈 사이 70초 = 한 번도 안 닿음). 후보 hpBase 20 · 24, 1단계 채움 0.58~0.62 · 줄 간격 2.2~2.5 · 내려옴 16.5~18 은 잘하는 봇 8개 이상 판을 60~100% 로 올리지만 위험 띠는 여전히 0%, 그 대신 대충 · 무작위 봇이 1~3분에 끝남(1분 안 최대 33 · 50%) → 넣지 않음. ② 표에 있음: 잘하는 봇 이긴 판 남은 하트 중앙값 7 · 7(못 맞춤, T-30 ① 과 같음). ③ 첫 레벨업 p90 ≤ 13.8초 · 하트 5+→0 10초 안 0% 지킴. 표 balance.md 'v1.4 시뮬 · 1단계 빈 마당'.

## T-35 · BUG · qa → developer · done
- 무엇: (R44 · style v4 ④ 알림 차례, 화면) 새 돌 알림 띠가 걷히는 동안(유지 2.4초 끝 무렵) 단계 표시 "1/3" 과 단계 막대가 이미 다시 그려져, 흐려지는 알림 글("껍질돌 — 구슬 피해가 줄어든다 · …" · "황금돌 — 경험치가 많다 · …")이 막대 밑에 겹쳐 보인다. 폰에서 뚜렷하고 PC 도 알림 띠 왼쪽 끝에 "1/3" 이 비친다. style v4 ④ 는 알림 사이 120ms 빈틈 동안 단계 표시 · 막대를 숨긴다고 했다 — 알림이 다 사라진 뒤에 막대가 나와야 한다.
- 재현: `node games/2026-12-08-ricochet-siege/team/tests/shots14.mjs` (seed 7, 쏘지 않음, `fastForward(60, false, 1/30, 'traitNew')` 로 껍질돌 알림 뒤 실제 시간 약 2.3초). 자동 플레이에서도 보인다.
- 근거: artifacts/qa/2026-12-08-ricochet-siege/v14-phone-traitNew-2300.png (막대 밑에 흐린 껍질돌 글) · artifacts/play/2026-12-08-ricochet-siege/phone/06-30s.png (막대 밑에 흐린 황금돌 글) · v14-pc-traitNew-2300.png (알림 왼쪽에 "1/3")
- 완료 조건: 390×844 · 1280×800 에서 알림이 걷히는 어느 순간에도 알림 글과 단계 표시 · 막대가 한 화면에 함께 보이지 않는다(알림 알파가 0 이 된 뒤 막대가 나타남). 콘솔 에러 0.
- 결과: src/render.js 위 띠 2줄 — 알림이 있는 동안(나타남 · 유지 · 걷힘 · 120ms 빈틈 · 거인 끼어들기 모두, `view.alert !== null`) 단계 표시 · 막대를 아예 그리지 않게 바꿨다(전에는 걷힘 동안 알파 1−al 로 겹쳐 그림). src/main.js 에 `view.barIn` 을 두어 알림이 완전히 사라진(null) 뒤 0 부터 150ms 에 돌아온다(style v4 · 자리 A "끝나면 150ms 에 돌려놓는다"). 코어 · data.js 안 건드림. 확인: shots14 와 같은 장면(seed 7, traitNew)을 2300~3100ms 9장씩 찍음 — scratchpad shots/v14-phone-traitNew-2450.png · v14-pc-traitNew-2450.png 는 흐린 껍질돌 글만 있고 "1/3" · 막대 없음, 2550 부터는 알림 없이 막대만. 콘솔 에러 0(smoke), tests 95/95, smoke 폰 · PC 통과.

## T-36 · REQ · art-director → developer · done
- 무엇: (style v4 '체력 숫자 가독성' · 거인 3) 거인이 아직 위 HUD 밑에 숨어 들어오는 동안, 거인 체력 숫자(32px)가 거인 몸 밖 — 마당 맨 위 돌 줄 — 으로 끌려 내려와 돌 숫자 위에 겹친다("648" 이 돌 "22" 를 덮음). 마당 안에서 체력 숫자끼리 겹치면 안 된다.
- 근거: /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/playtest3/deep7/17-ff-boss.png (거인 등장 직후, "648" 과 "22") · 18-ff-boss-250ms.png (같은 겹침, 레벨업 덮개 아래)
- 고칠 방법(하나 고르면 된다): 거인 체력 숫자 세로 자리를 **거인 몸의 보이는 부분 안**으로 묶는다 — y = clamp(거인 가운데, hudTop + 18, 거인 아랫변 − 18). 보이는 몸 높이가 36px 보다 작으면 숫자를 그리지 않는다(HUD 2줄의 거인 체력 막대가 대신 말한다).
- 완료 조건: 390×844 · 1280×800 에서 거인 등장 첫 2초 동안 거인 체력 숫자가 다른 돌의 몸통 · 숫자와 겹치지 않는다. 다 내려온 뒤 자리(phone-boss-warn.png 의 "615")는 그대로.
- 결과: src/render.js 거인 체력 숫자 — 보이는 몸 위끝 = max(거인 윗변, hudTop) (hudTop = 마당 좌표의 HUD 아래끝), 보이는 높이가 화면 36px 미만이면 숫자를 안 그리고, 그 밖에는 y = clamp(원래 자리, hudTop+18px, 거인 아랫변−18px). 다 내려온 뒤에는 원래 자리 그대로. 확인(seed 7, 자동 플레이로 거인 등장): /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/shots2/phone-boss-0~2200.png = 보이는 몸 36px 미만이라 숫자 없음(HUD 체력 막대만), /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/shots3/phone-boss-3000.png · pc-boss-2500.png = "650" 이 거인 몸 안, 돌 숫자와 안 겹침, shots2/phone-boss-settled.png = 전과 같은 자리.


## T-37 · REQ · art-director → developer · done
- 무엇: (style v4 UI '레벨업') 카드 잠금(cardLock) 동안 카드 **전체**에 알파 0.5 를 걸어서, 카드 바탕 뒤 돌 숫자("27" · "10" · "2" · "26" 등)가 카드 이름 · 효과 글 사이로 비쳐 읽힌다. 또 카드 높이가 약 178px 이라 셋째 카드 아래끝이 y 약 752 로 경험치 막대(y 750)를 덮는다.
- 근거: /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/shots/5-bosskill.png (잠금 중 카드 위로 돌 숫자가 비침) · /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/playtest3/deep7/18-ff-boss-250ms.png · deep7/10-card-L6.png (셋째 카드 아래끝)
- 고칠 방법: 잠금 중에는 카드 바탕(`#2B3A55`)은 **알파 1** 그대로 두고 안쪽(그림 칸 · 글 · 꼬리표 · 테두리)만 알파 0.5 + 크기 0.94. 카드 높이 160 · 간격 12 · y 196~700 (style 표 그대로) — 폰 390×844 에서 셋째 카드 아래끝 ≤ 740.
- 완료 조건: 390×844 에서 잠금 중 · 잠금 뒤 어느 프레임에도 카드 위로 돌 숫자가 비치지 않고, 셋째 카드가 경험치 막대와 겹치지 않는다. 키보드 1·2·3 · 탭은 그대로.
- 결과: src/render.js drawCards — 카드 바탕(`#2B3A55`)은 나타나는 중 · 잠금 중에도 알파 1, 테두리 · 그림 칸 · 글 · 꼬리표만 알파 0.5(잠금) · 크기 0.94 그대로. 나타남 미끄러짐을 아래 +24 → 위 −12 로 바꿔 나타나는 중에도 아래로 넘치지 않게. 배치(makeLayout): 카드 아래끝 = 아래 띠 윗변 − 4(폰 740, 경험치 막대 750 위), 덮는 높이는 R21 그대로 화면 × cardAreaRatio(0.66) — 그래서 높이 160 · y 196~700 이 아니라 폰에서 높이 약 178 · y 183~740 이다(160 이면 504/844 = 0.597 로 R21 의 0.6 · data 0.66 을 못 지킴. 160 으로 바꾸려면 밸런스팀이 cardAreaRatio 를 낮춰야 함). 탭 · 키보드 1·2·3 은 같은 L.cards 를 써서 그대로. 확인: /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/shots4/phone-card-locked-0.png(잠금 · 나타나는 중, 돌 숫자 안 비침) · phone-card-open.png(셋째 카드 아래끝 약 740) · /tmp/claude-0/-home-user-daily-games/6b3c00f9-4a06-5224-a113-1425470fb9ee/scratchpad/shots2/pc-card-locked-150.png.


## T-38 · ASK · balance-analyst → game-designer · open
- 무엇: 잘 쏘는 사람에게만 붙는 압력 규칙이 필요하다. T-30 ① · ⑤ 와 T-34 ① 은 숫자로 못 맞춘다 — 잘하는 봇(위험 돌 먼저 · 0.25초마다)은 돌 숫자를 어디까지 올려도(hpGrowth 1.9 · hpBase 24 · 1단계 채움 0.62 · 3단계 내려옴 26 · 줄 간격 1.6 · 셋째 거인 2000) 하트를 안 잃고 1단계 위험 띠에 한 번도 닿지 않는다. 같은 숫자에서 대충 봇은 0% · 1분 안 33% 로 무너진다. 예: (a) 마당 돌 수가 `DATA.fieldMinBricks` 아래면 새 줄 간격 × `DATA.sparseRowMul`(< 1) — 빈 마당에서만 빨라짐 (b) 마당이 비면 다음 줄 체력 × 배율 (c) 그대로 두고 조건 ① · ⑤ · T-34 ① 을 내림. 규칙을 정해 주면 숫자는 밸런스가 맞춘다(같은 v14.mjs 로).
- 근거: team/balance.md 'v1.4 시뮬'(봇 표 · 1단계 빈 마당 · 후보 훑기), team/sim/v14.mjs · sweep14.mjs, T-30 · T-34
- 완료 조건: design.md 에 (a)/(b) 같은 새 규칙과 DATA 이름, 또는 (c) 바뀐 조건이 적힌다.
- 결과: (받은 팀이 채운다)

## T-39 · BUG · producer → developer · rejected
- 무엇: R40 서릿기둥에 맞은 미끄럼돌(slider)이 위로 밀린다(5.86px). 기둥에 맞은 돌은 밀리면 안 된다.
- 근거: `node --test "games/2026-12-08-ricochet-siege/team/tests/*.test.mjs"` › invariants.test.mjs R40 '밀기 없음' 실패 — seed 33, t=307.48. 밸런스 v1.4 숫자(hpGrowth 1.45 · bossHp[3] 1500)에서 드러남. 화면 코드 변경과 무관(개발팀 확인).
- 완료 조건: 테스트 95/95 통과, 코어 동작이 R12 · R40 대로.
- 결과: (rejected — 코어가 R12 대로 맞게 움직인 것이고, 테스트의 예외가 모자람) seed 33 의 그 step 을 다시 돌려 사건을 풀어 봄: 같은 step 에 **무쇠 구슬(2896, Lv1)** 이 먼저 껍질돌 2278 을 맞혀(피해 5−1=4) R11 `knockback` 6px 위로 밀었고, 바로 뒤 서릿기둥 구슬(2898)이 같은 돌을 맞혀 기둥을 냈다(사건 `hit#2278(4) hit#2278(13) pillar ...`). 미끄럼돌 2353(x 75.4~126.8, 아랫변 342.74)은 2278(x 51.4~102.9) 바로 위에서 가로로 겹쳐 있어, 2278 이 336.74 로 올라오자 6px 겹쳤고 step 끝 settle 이 R12 "무쇠에 밀려 올라간 돌은 위 돌도 같이 밀어 올린다" 대로 위로 밀었다(−6 + 내려옴 0.14 = −5.86). 서릿기둥 코드(game.js `case 'pillar'`)는 y 를 바꾸지 않는다 — 밀림의 원인은 기둥이 아니라 같은 step 의 무쇠 밀림이다. R12 를 어기지 않고 코어에서 이 밀림을 없앨 길이 없다(무쇠 밀림을 막거나 위 돌을 겹치게 두면 R11 · R12 위반). 테스트(invariants.test.mjs R40 '밀기 없음')는 쪼개진 돌(splitNow)만 예외로 두고 "같은 step 에 아래 돌이 무쇠 · 운석에 밀려 올라간 경우"를 빼지 않아 생긴 거짓 실패다 → T-40 으로 QA 에 넘김. 코어 · data.js · 테스트 안 바꿈.

## T-40 · REQ · developer → qa · done
- 무엇: invariants.test.mjs R40 '밀기 없음' 검사가 같은 step 의 무쇠(또는 운석) 밀림 → R12 위 돌 함께 밀림을 서릿기둥 밀림으로 잘못 센다(T-39).
- 근거: seed 33 t=307.48 — 무쇠 2896 이 껍질돌 2278 을 `knockback` 6px 밀고, 같은 step 에 서릿기둥이 같은 돌을 맞힘. 위 미끄럼돌 2353 이 R12 대로 함께 밀려 −5.86. design.md R12 "무쇠에 밀려 올라간 돌은 위 돌도 같이 밀어 올린다".
- 완료 조건: '밀기 없음' 검사에서, 그 step 에 그 돌 아래에서 가로로 겹치는 돌이 위로 올라갔으면(무쇠 · 운석 맞음 밀림, 쪼개짐과 같은 취급) 빼고 본다. 서릿기둥만 맞은 기둥이면 여전히 밀림 0 을 본다. tests 95/95.
- 결과: (done · QA) seed 33 t=307.483 step 을 직접 재현해 개발팀 분석이 맞음을 확인: 사건 순서 `hit#2278(4, y 362.74)` → `hit#2278(13, y 356.74)` → `pillar col 1` — 첫 맞힘 4 = 무쇠 Lv1 dmg 5 − armorReduce 1, y 가 knockback 6 만큼 올라감(R10 무쇠). 서릿기둥 맞힘 뒤로는 y 변화 없음(R40 대로). 위 미끄럼돌 2353(x 75.36~126.79)은 2278(51.43~102.86) 위에 맞닿아 가로로 겹치고 똑같이 −5.86 → R12 "무쇠에 밀려 올라간 돌은 위 돌도 같이 밀어 올린다". T-39 rejected 는 맞다. invariants.test.mjs R40 '밀기 없음' 에 예외 추가: 그 돌 바로 아래에 맞닿아 가로로 겹친 돌(이어진 줄 포함)이 이 step 에 **무쇠 · 운석 직접 맞음**(피해 값이 data.js 무쇠 dmg[] · 운석 dmg, 껍질이면 −armorReduce)으로 올라갔으면, **그 뿌리 돌이 올라간 거리까지만** 봐준다. 서릿기둥 dmg · columnDmg 만 맞은 경우는 뿌리가 아니라 여전히 밀림 0. `node --test "games/2026-12-08-ricochet-siege/team/tests/*.test.mjs"` 95/95 통과.
