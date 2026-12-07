# 차오르는 회랑
2026-12-07 · 방 뽑기 길찾기 퍼즐 · [플레이](./)

## 한 줄
옆 칸을 눌러 방 세 장 중 하나를 골라 놓고, 차오르는 물을 피해 꼭대기 줄까지 올라가는 한 판 퍼즐.

## 조사
검색어: Steam very positive roguelike deckbuilder, Metacritic best indie puzzle 2025, itch.io top rated puzzle, Blue Prince Metacritic, Balatro, Vampire Survivors, Dorfromantik
| 게임 | 출처 | 숫자 | 핵심 재미 |
|---|---|---|---|
| Blue Prince | https://legacy.prod.metacritic.com/game/pc/blue-prince/critic-reviews | Metacritic 92 (비평가 57명) | 문 앞에서 방 3장 중 1장을 뽑아 놓으며 길을 만든다 |
| Balatro | https://legacy.prod.metacritic.com/game/pc/balatro/critic-reviews | Metacritic 90 (32명), Steam 리뷰 약 15만 개 | 손패 조합으로 점수 굴리기 |
| Vampire Survivors | https://legacy.prod.metacritic.com/game/pc/vampire-survivors/critic-reviews | Metacritic 86 (23명), OpenCritic 88 | 자동 공격 + 성장 선택 |
| Dorfromantik | https://store.steampowered.com/app/1455840/Dorfromantik/ | Steam '압도적으로 긍정적' (리뷰 약 2.7만 개, 정확한 % 는 못 찾음) | 타일을 뽑아 이어 붙이기 |

검색 도구 외의 사이트(opencritic.com 등)는 이 환경에서 직접 열 수 없어, 검색 결과에 나온 숫자만 썼다.

## 고른 것
- 참고: Blue Prince (Metacritic 92, 비평가 57명)
- 가져온 것: 문 앞에서 방 후보 3장 중 1장을 골라 놓는 뽑기, 걸음 수 한정, 문이 이어져야 지나가는 규칙
- 새로 지은 것: 제목 · 세계관(물이 차오르는 저택) · 모든 그림(코드로 그린 도형) · 바꾼 규칙: 차오르는 물(몇 걸음마다 한 줄씩 잠김), 층 반복 + 점점 빨라지는 물, 식량 · 보석 · 진흙 · 배수 방
- 왜: 한 번의 선택이 짧고(탭 한 번), 위험과 보상이 눈에 보여 2~5분 한 판에 맞는다.

## 조작
- 폰: 갈 수 있는 옆 칸(깜빡이는 테두리)을 누르고, 아래 방 카드 세 장 중 하나를 누른다.
- PC: 방향키 · WASD 로 방향, 1·2·3 으로 방 고르기, Esc 취소, Enter 시작.

## 검사
- `node tools/check.mjs` 통과, `node tools/smoke.mjs 2026-12-07-rising-halls` 폰 · PC 모두 통과 (콘솔 에러 0, 외부 요청 0).
- 스크린샷을 보고 고친 것: 폰에서 시작 버튼이 화면 중앙보다 아래라 첫 터치가 빗나가 위로 올렸다. 방 고르기 카드, 물, 층 완료 글자도 직접 확인했다.
- 직접 짠 스크립트로 키보드 무작위 400번 조작 · 게임 오버 · 다시 하기를 돌려 에러가 없는 것을 확인했다.
- 환경의 Playwright 브라우저 버전이 달라 chromium 폴더 링크를 하나 걸어서 돌렸다 (저장소 밖).

## 못 한 것 · 다음에
- 방 회전, 잠긴 문 같은 요소는 넣지 않았다.
