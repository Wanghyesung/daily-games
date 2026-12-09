# Daily Games

매일 새벽 5시(한국) Claude 클라우드 작업이 **3D PC(Steam) 게임 초안**을 만들어 8시 전에 올립니다. 혜성 기획이 있으면 그 기획을, 없으면 평 좋은 Steam PC 게임을 조사해 만듭니다.
재미 · 손맛 · 버그는 혜성이 직접 해 보고 QA 이슈로 판단합니다. 승격되면 GameStudio 가 Unity 로 본제작합니다.

- 쇼룸: https://wanghyesung.github.io/daily-games/ (게임 — 바로 플레이 · QA 체크리스트) · [리소스](https://wanghyesung.github.io/daily-games/resources.html) (에셋 찾기 · 3D 미리보기 · 내 리소스 넣기)
- 기획 보내기: [기획 이슈](https://github.com/Wanghyesung/daily-games/issues/new?template=brief.yml) — 재밌게 한 게임 · 합칠 재미 · 시점 · 쓸 에셋. 올리면 제작 날짜가 댓글로 달립니다
- 리소스 넣기: 리소스 페이지 '내 리소스 넣기' 에서 파일을 먼저 열어 보고 → [에셋 이슈](https://github.com/Wanghyesung/daily-games/issues/new?template=asset.yml) (zip) 또는 `lib/assets/user/<묶음>/` 에 직접 — 목록: [lib/assets/INDEX.md](lib/assets/INDEX.md)
- QA: 게임마다 생기는 '🎮 … — 후기' 이슈의 테스트를 체크하고 댓글로 `버그: …` / `다듬기: …` / `승격` / `버림`. 게임은 `버그:` · `다듬기:` 로 부를 때만 손대고, 그 밖의 글은 의견으로 남겨 둡니다.
- 순서 · 규칙: [CLAUDE.md](CLAUDE.md), 시작 틀: [templates/three/](templates/three/)

## 흐름
1. 혜성이 이슈를 열거나 댓글을 쓰면 `inbox.yml` 이 기획 · QA 는 `inbox/` 로, 에셋은 `lib/assets/user/` 로 옮기고 에셋 목록을 다시 만듭니다.
2. 05:00 클라우드 작업이 QA 를 반영하고, 하나를 만들어 `claude/` 브랜치에 push 합니다: 기획 → 부른 버그 고치기 → 부른 다듬기 → (셋 다 없으면) Steam 인기작 조사로 다음 새 게임.
3. `merge.yml` 이 검사(check · smoke)하고 main 에 합칩니다.
4. `publish.yml` 이 리소스 목록(`catalog.json`)을 다시 만들어 Pages 에 배포하고, QA 이슈(테스트 체크리스트)를 만들고, 폰으로 알립니다(ntfy).

## 쇼룸
- `index.html` — 게임: 고른 게임을 쇼룸 안에서 바로 플레이 · 개요 / 참고한 재미 / QA 체크리스트(`games/<id>/QA.md`) · 전체 목록. 주소 `#<게임 id>`
- `resources.html` — 리소스: `lib/assets/catalog.json` 을 종류 · 묶음 · 낱말(한글 → 영어 파일 이름)로 찾고, 3D 는 돌려 보고 애니를 틀고, 소리는 파형 · 재생, 경로 · 크레딧 복사. 주소 `#a=<경로>`
- `site/` — 공용 스타일 · 머리 · 바닥(`site.css` · `common.js`), 페이지 스크립트, three.js 미리보기(`viewer.js`). 색은 `site.css` 맨 위 변수

## 에셋
- `lib/three/` — three.js r187 (MIT)
- `lib/assets/` — Kenney · Quaternius (CC0) 3D 모델 · 애니 · 소리 · 파티클 · UI, 혜성 에셋 `user/`
- 공개 저장소라 재배포가 허락된 에셋만 둡니다. Unity Asset Store 에셋은 GameStudio 에서만 씁니다.

## 로컬에서 검사
```
npm ci
node tools/check.mjs
SMOKE_CHANNEL=msedge node tools/smoke.mjs <id> --cover
SMOKE_CHANNEL=msedge node tools/play.mjs <id> --seconds 30
node tools/assets-index.mjs
```
