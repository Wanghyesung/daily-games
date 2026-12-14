# 삐에로 병동 — 기획서 v1
시작 05:01 · 새 게임: 기획 #8

## 기획 요약 — 혜성 기획 #8
| 항목 | 내용 |
|---|---|
| 재밌게 한 게임 | 맡김 |
| 이렇게 만들자 | 폐쇄병동에서 삐에로를 피해 도망가는 게임. 플레이어에게는 손전등 하나만 준다 |
| 시점 | 맡김 → 쿼터뷰 3D (벽 너머가 안 보이고 손전등 원뿔만 보이는 높이) |
| 꼭 넣을 것 | 전체적으로 어두운 분위기 · 손에 드는 것은 손전등 하나뿐 (무기 없음) |
| 뺄 것 | 없음 |

## 재미 가설
- 손전등을 켜야 길과 열쇠가 보이지만 켜면 삐에로도 나를 본다 — 켤까 끌까 고르는 순간이 무섭고 재밌다

## 핵심 반복
| 단위 | 하는 일 |
|---|---|
| 초 | 마우스로 손전등을 비추며 걷기 · 삐에로 웃음이 가까우면 끄고 숨을 죽인다 · 달리기(소리 남) |
| 10초 | 열쇠 · 건전지를 찾아 줍기(E) · 쫓기면 집중광(왼쪽 클릭 꾹)으로 삐에로를 잠깐 얼리거나 사물함(E)에 숨기 |
| 층 | 열쇠를 다 모으면 비상구가 열린다 → 다음 층(3층). 층마다 미로 · 열쇠 · 사물함 자리가 다르고 삐에로가 빨라진다 |
| 판 | 3층을 빠져나가면 탈출. 목숨 3개(잡히면 하나 잃고 삐에로는 멀리 사라졌다 돌아온다). 한 판 4~7분 |

## 조작 (PC)
- WASD 걷기 · Shift 달리기(소리) · 마우스 비추기 · 왼쪽 클릭 꾹 집중광 · F 손전등 켜기/끄기 · E 줍기/숨기 · Esc 일시정지 · M 소리

## 화면
- 쿼터뷰(카메라 위 15m · 뒤 7m), 거의 검은 바닥 · 벽. 빛은 손전등 원뿔(그림자 있음 — 벽 너머로 새지 않는다)과 비상구 빨간 등뿐
- 플레이어 발밑에 아주 작은 빛 — 손전등을 꺼도 자기 몸만 보인다
- HUD: 왼쪽 위 건전지 막대 · 목숨 · 층 / 오른쪽 위 열쇠 n/m · 점수 / 아래 조작 한 줄
- 공포 읽힘: 삐에로가 가까울수록 화면 가장자리가 붉게 맥박친다(심장 소리), 쫓길 때 '!' 대신 화면 위 "들켰다" 글

## 에셋
| 쓰임 | lib/assets 경로 | 키(m) · 애니 이름 |
|---|---|---|
| 환자(플레이어) | kenney/mini-characters/character-male-b.glb | 1.3 · idle · walk · sprint · pick-up · die |
| 삐에로 | quaternius/ubc-male.glb + ual-animations.glb | 2.1 · Walk_Loop · Sprint_Loop · Hit_Head · Punch_Cross · Dance_Loop · 흰색으로 물들이고 빨간 코 · 원뿔 모자(도형) |
| 침대 · 사물함 | kenney/space-station-kit/bed-single.glb · container-tall.glb | 0.8 · 2.0 |
| 휠체어 · 제세동기 | kenney/mini-characters/wheelchair.glb · aid-defibrillator-red.glb | 1.0 · 0.6 |
| 열쇠 | kenney/mini-dungeon/key.glb | 0.5 (금빛으로 빛나게) |
| 비상구 | kenney/space-station-kit/door-single.glb | 2.2 |
| 벽 · 바닥 | 도형(InstancedMesh 상자) | 벽 높이 2.0 |
| 소리 | impact-sounds footstep_concrete · rpg-audio doorOpen · handleCoins · sci-fi forceField · interface switch · impactPunch_heavy · impactSoft_heavy(심장) | |

## 데이터 — data.js 표
| 표 | 한 줄 = | 열 |
|---|---|---|
| player | 하나 | hp(목숨) · walk · run · radius · reach |
| light | 하나 | battery · drain · focusDrain · range · angle · focusAngle · stunAfter · flicker |
| floors | 층 하나 | cols · rows · keys · batteries · lockers · clownWalk · clownRun · hearRun · seeLit · seeDark |
| clown | 하나 | height · catchRange · stunTime · forgetTime · respawnDist · lockerCatch |
| score | 하나 | key · floor · stun · lifeLeft |

## 손맛
| 이벤트 | 화면 | 소리 |
|---|---|---|
| 열쇠 줍기 | 금빛 반짝 파티클 · 떠오르는 "열쇠" · 오른쪽 위 숫자 튐 | handleCoins |
| 집중광 얼림 | 삐에로 하얗게 번쩍 · 머리 감싸는 애니 · 별 파티클 | forceField |
| 들킴 | 화면 위 "들켰다" · 짧은 흔들림 · 가장자리 빨강 | glitch |
| 잡힘 | 큰 흔들림 · 화면 빨갛게 번쩍 · 목숨 하나 깨짐 | impactPunch_heavy |
| 비상구 열림 · 층 넘김 | 비상구 초록 불 · 큰 글 "2층" | doorOpen |

## 범위 — 이번 판에 넣지 않는 것
- 손전등 말고 손에 드는 것(무기 · 도구) · 문 여닫기 · 여러 삐에로 · 이야기 · 컷신 · 저장

## 물어볼 것
- 시점을 맡겨 주셔서 쿼터뷰로 골랐다. 1인칭 손전등이 더 무서우면 다음 판에 바꾼다
- 손전등만 든다는 말을 "무기 없음, 대신 손전등으로 삐에로를 잠깐 얼릴 수 있다" 로 풀었다. 얼리기도 빼야 하면 말해 달라
- 삐에로 모델이 없어 사람 모델을 흰색으로 물들이고 빨간 코 · 모자를 붙였다. 삐에로 .glb 를 user/ 에 올려 주면 바꾼다

## 본제작 그림
- Unity: 여러 층 병동(손으로 짠 레벨) · 문 · 환풍구 · 삐에로 AI(소리 · 빛 감지) · 진짜 볼륨 조명과 소리 방향
- 삐에로 종류(장난감을 던지는 놈 · 풍선으로 위치를 알리는 놈) · 환자 기록 수집 이야기
