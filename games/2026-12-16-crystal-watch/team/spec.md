# 수정 언덕 파수꾼 — 기획서 v1
시작 05:01 · 새 게임: 조사

## 기획 요약 — 조사 날
| 게임 | Steam URL | 숫자 | 가져온 구조 | 새로 지은 것 |
|---|---|---|---|---|
| Thronefall | https://store.steampowered.com/app/2239150/Thronefall/ | Steam 긍정 96% (19,819, 상점 페이지 캡처) | 낮에 자리를 골라 짓고 → 밤에 영웅이 직접 싸우며 막는 하루 반복, 밤마다 오는 방향 예고 | 적이 떨군 수정 조각을 밤에 직접 주워야 돈이 됨 · 약탈선이 건물을 부숨 · 채굴기 경제 · 하늘에서 오는 UFO · 마법사 사격 |
- 최근 7개(주사위 · 원버튼 · 웨이브 액션 · 손전등 공포 · 3인칭 슈터 · 방 뽑기 · 튕김 구슬)와 다른 '낮 건설 + 밤 방어' 전략 액션. 원작의 왕 · 성 · 금화 · 화면 모양은 쓰지 않는다

## 재미 가설
- 밤에 날아오는 UFO 를 쏘다가, 떨어진 수정 조각을 주우러 위험한 쪽으로 뛰어들까 말까 고를 때 재밌다

## 핵심 반복
| 단위 | 하는 일 |
|---|---|
| 초 | WASD 로 뛰며 마우스로 조준해 마력탄 연사 · Space 구르기로 빔 피하기 · 떨어진 수정 조각 줍기 |
| 낮 (최대 45초) | 빨간 화살표로 오늘 밤 올 방향을 본다 → 빈 터에 서서 1 석궁탑 · 2 대포탑 · 3 채굴기, 지은 터에서 E 강화 → Enter 로 밤 |
| 밤 (40~80초) | UFO 가 방향마다 몰려와 가운데 수정탑을 빔으로 깎는다. 약탈선은 가까운 건물을 먼저 부순다. 다 잡으면 새벽 |
| 새벽 | 수정탑 기본 수입 + 채굴기 수입, 부서진 건물은 터만 남는다(다시 지어야 함) |
| 판 | 6밤을 버티면 승리, 수정탑 체력 0 이면 패배. 한 판 4~7분 |
- 매 판 다른 선택: 밤마다 오는 방향(seed)이 달라 어느 터에 무엇을 지을지 · 채굴기(나중 돈)냐 탑(지금 방어)이냐

## 조작 (PC)
- WASD 이동 · 마우스 조준 · 왼쪽 클릭(꾹) 마력탄 · Space 구르기 · 1/2/3 짓기 · E 강화 · Enter 밤 부르기 · Esc 일시정지 · M 소리

## 화면
- 쿼터뷰 3D(위 25m · 뒤 18m). 가운데 수정탑, 둘레 8개 건설 터(빈 터는 점선 고리), 바깥 4방향 출현문
- 낮은 밝은 하늘, 밤은 남색 하늘 + 수정탑 · 건물 불빛. 적은 빨강 빛, 수정 조각은 하늘색 반짝임
- HUD: 왼쪽 위 파수꾼 체력 · 수정탑 체력 · '3번째 밤' / 오른쪽 위 수정 · 점수 / 가운데 아래 터 안내(무엇을 얼마에) / 아래 조작 한 줄

## 에셋
| 쓰임 | lib/assets 경로 | 키(m) · 애니 이름 |
|---|---|---|
| 파수꾼 | quaternius/ubc-female.glb + ual-animations.glb | 1.8 · Spell_Simple_Idle_Loop · Jog_Fwd_Loop · Spell_Simple_Shoot · Roll · Death01 · Hit_Chest |
| 수정탑 | kenney/tower-defense-kit/tower-round-crystals.glb | 4 |
| 석궁탑 · 대포탑 | tower-defense-kit/tower-square-bottom-a + weapon-ballista / tower-round-bottom-a + weapon-cannon | 2.6 |
| 채굴기 | tower-defense-kit/detail-crystal-large.glb + wood-structure.glb | 1.8 |
| UFO 4종 | tower-defense-kit/enemy-ufo-a · b · c · d | 1~1.6 |
| 출현문 · 장식 | tower-defense-kit/spawn-round · detail-tree · detail-rocks · tile-tree | — |
| 소리 | audio/sci-fi-sounds(laserSmall · explosionCrunch · forceField) · interface(confirmation · error) · rpg(handleCoins) | — |

## 데이터 — data.js 표
| 표 | 한 줄 = | 열 |
|---|---|---|
| player | 파수꾼 | hp · speed · shotDamage · shotCooldown · shotSpeed · rollTime · respawn · magnet |
| core | 수정탑 | hp · income · dayTime · startCrystal |
| buildings | 건물 종류 | name · key · cost[3] · range · damage · cooldown · splash · income · hp |
| enemies | UFO 종류 | name · model · hp · speed · damage · range · score · drop · targets |
| nights | 밤 | lanes · scout · dart · tank · raider · interval |
| pads | 건설 터 | x · z |

## 손맛
| 이벤트 | 화면 | 소리 |
|---|---|---|
| 마력탄 맞음 | 흰 번쩍 · 불꽃 · 숫자 | laserSmall |
| UFO 터짐 | 연기 + 하늘색 조각 튐 · 흔들림 | explosionCrunch |
| 조각 줍기 | 파수꾼 쪽으로 빨려옴 · +1 | handleCoins |
| 짓기 · 강화 | 별 파티클 · 건물이 솟음 | confirmation |
| 수정탑 맞음 · 밤 시작 | 화면 흔들림 · 빨간 가장자리 · 큰 글 | forceField · impactBell |

## 범위 — 이번 판에 넣지 않는 것
- 병사 · 성벽 · 지형 높이 · 영웅 무기 고르기 · 저장 · 난이도 선택 · 보스

## 물어볼 것
- 낮 시간을 45초로 끊었다(원작은 무제한) — 생각할 시간이 모자라면 늘린다
- 짓기를 숫자키 1/2/3 으로 했다 — 마우스 클릭 메뉴가 나은지
- 판타지 UFO 대신 다른 적 에셋(예: 박쥐 · 정령)을 올려 주면 바꾼다

## 본제작 그림
- Unity 판은 섬 지도 여러 장 · 건물 가지 강화(같은 탑도 갈래) · 영웅 3종 · 지도마다 목표(밤 수 · 보너스)를 둔다
- 수정 조각 줍기 경제는 유지하고, 병사 · 함정 건물을 더해 밤의 동선 선택을 넓힌다
