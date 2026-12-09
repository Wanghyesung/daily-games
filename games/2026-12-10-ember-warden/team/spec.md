# 잿불 묘지기 — 기획서 v1
시작 05:00 · 새 게임: 조사

## 기획 요약 (조사 날)
| 게임 | Steam URL | 숫자 | 가져온 구조 | 새로 지은 것 |
|---|---|---|---|---|
| Hades II | https://store.steampowered.com/app/1145350/Hades_II/ | Steam 긍정 96% (영어 리뷰 67,013) · 2025-09-25 정식 | 방 하나를 다 치우면 셋 중 하나 강화를 골라 쌓고, 다음 방으로 · 대시로 피하고 베기로 몰아침 | 묘지 일곱 마당 · 잿불(강화) 8종 · 묘지 적 4종 · 흡혈 군주 보스 · 3타 베기 + 불덩이 던지기 |
- 피한 것: 지난 게임들의 러너 · 튕김 구슬 · 방 뽑기 퍼즐. LESSONS/혜성 QA — "버튼 하나만 누르는 게 지루" → 손 네 개(이동 · 베기 · 던지기 · 대시), "프레임 드랍" → 한 화면 적 12 이하 · 장식 40개 안팎.

## 재미 가설
- 고른 잿불 두세 개가 맞물려 베기 · 대시 · 불덩이가 한 번에 무리를 쓸어 버릴 때 재밌다.

## 핵심 반복
| 단위 | 무엇 |
|---|---|
| 초 | 빨간 원(예고)을 보고 대시로 빠짐 → 뒤돌아 3타 베기 · 멀리 있는 유령엔 불덩이 |
| 분 | 마당 하나 30~50초: 무리 2~3번 → 다 치우면 잿불 3장 중 1장 → 다음 마당 |
| 판 | 마당 6개 + 7번째 흡혈 군주. 4~7분. 잿불 조합이 판마다 달라짐(무작위 3장) |

## 조작 (PC)
- WASD 이동 · 마우스 조준 · 왼쪽 클릭 베기(3타) · 오른쪽 클릭 불덩이 · Space 대시 · 1/2/3 잿불 고르기 · Esc 일시정지 · M 소리

## 화면
- 쿼터뷰 3D, 카메라가 플레이어를 따라감. 밤 묘지(어두운 남색) · 플레이어 주변 따뜻한 등불 빛.
- HUD: 왼쪽 위 체력 · 마당 n/7 · 대시 칸, 오른쪽 위 점수, 아래 가운데 불덩이 쿨다운 · 고른 잿불 목록.
- 잿불 고르기: 가운데 카드 3장(이름 · 효과 · 단계).

## 에셋
| 쓰임 | lib/assets 경로 | 키(m) · 애니 이름 |
|---|---|---|
| 플레이어 | quaternius/ubc-male.glb + ual-animations.glb | 1.8 · Sword_Idle · Jog_Fwd_Loop · Sword_Attack · Roll · Spell_Simple_Shoot · Hit_Chest · Death01 |
| 해골 · 좀비 · 유령 · 흡혈 군주 | kenney/graveyard-kit/character-skeleton · zombie · ghost · vampire | 1.5 · 1.6 · 1.6 · 2.8 · walk · attack-melee-right · die |
| 장식 | graveyard-kit gravestone-* · pillar-large · iron-fence · fire-basket · pine-crooked | 둘레 장식, 기둥은 부딪힘 |
| 효과 · 소리 | vfx/particle-pack · audio/rpg-audio · impact-sounds · sci-fi-sounds | slash · flame · spark / knifeSlice · explosionCrunch |

## 데이터 — data.js
| 표 | 한 줄 = | 열 |
|---|---|---|
| player | 플레이어 | hp · speed · combo 피해 · dash 거리/쿨 · bolt 피해/쿨 |
| enemies | 적 한 종 | name · model · height · hp · speed · damage · range · windup · cooldown · score · ranged |
| rooms | 마당 하나 | waves(적 종 · 수) · pillars · boss |
| embers | 잿불 하나 | id · name · desc · stat · per(단계당) · max |
| boss | 보스 패턴 | name · windup · cooldown · 값 |

## 손맛
| 이벤트 | 화면 | 소리 |
|---|---|---|
| 베기 맞음 | 흰 번쩍 · 넉백 · 불꽃 튐 · 3타는 큰 흔들림 + 잠깐 멈춤 | knifeSlice · impactGeneric |
| 대시 | 잔상 연기 · 무적 동안 반투명 | cloth |
| 불덩이 터짐 | 불꽃 원 · 흔들림 | explosionCrunch |
| 맞음 | 빨간 번쩍 · 큰 흔들림 · 체력 바 흔들림 | impactMetal_heavy |
| 마당 클리어 · 잿불 얻음 | 슬로 · 금빛 파동 · 카드 | confirmation · forceField |

## 범위 — 넣지 않는 것
- 문 고르기(보상 미리 보기) · 상점 · 판 사이 영구 성장 · 무기 여러 개 · 대화 · 이야기.

## 물어볼 것
- Hades 의 '문마다 보상이 다름'은 뺐다 — 클리어 뒤 바로 카드 3장. 다음 판에 문 고르기를 넣을까?
- 혜성 에셋(user/)이 비어 있어 Kenney 묘지 캐릭터를 썼다. 주인공 · 보스 모델을 올려 주면 바꾼다.

## 본제작 그림
- Unity 판: 지역 3개(묘지 · 지하 납골당 · 종탑) × 마당 8, 무기 3종, 잿불 30종 + 조합 잿불, 판 사이 영구 성장.
- 잿불 · 적 · 마당 표는 스프레드시트로 옮겨 밸런스를 맞춘다.
