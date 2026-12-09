# Daily Games

매일 새벽 5시(한국) Claude 클라우드 작업이 PC(Steam) 게임의 **재미를 확인하는 초안**을 브라우저로 해 볼 수 있게 만들어 8시 전에 올립니다.
제작(메인 세션) 하나가 조사 · 설계 · 제작 · 고치기를 하고, 만들지 않은 비평(playtester)이 화면만 보고 재미 카드를 매깁니다.

- 플레이: https://wanghyesung.github.io/daily-games/
- 아이디어 · 그림 레퍼 보내기: [아이디어 이슈](https://github.com/Wanghyesung/daily-games/issues/new?template=idea.yml)
- 후기: 게임마다 생기는 '🎮 … — 후기' 이슈에 `승격` / `다듬기: 의견` / `버림`. 말이 없으면 다음 날 아침 재미 카드 점수로 정합니다.
- 순서 · 규칙: [CLAUDE.md](CLAUDE.md), 비평: [.claude/agents/playtester.md](.claude/agents/playtester.md)

## 흐름
1. 혜성이 이슈를 열거나 댓글을 쓰면 `inbox.yml` 이 `inbox/` 로 옮깁니다.
2. 05:00 클라우드 작업이 만들고 비평을 두 번 받아 `claude/` 브랜치에 push 합니다.
3. `merge.yml` 이 검사(check · smoke)하고 main 에 합칩니다.
4. `publish.yml` 이 Pages 에 배포하고, 후기 이슈를 만들고, 폰으로 알립니다(ntfy).

## 로컬에서 검사
```
npm ci
node tools/check.mjs
SMOKE_CHANNEL=msedge node tools/smoke.mjs <id>
SMOKE_CHANNEL=msedge node tools/play.mjs <id> --seconds 30
```
