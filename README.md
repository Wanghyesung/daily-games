# Daily Games

매일 아침 9시(한국) Claude 클라우드 예약 작업이 평 좋은 게임(Steam · itch.io · Metacritic · YouTube …)을 조사해서, 그 재미의 구조로 새 웹 게임을 하나 만들어 올립니다.

- 플레이: https://wanghyesung.github.io/daily-games/
- 규칙과 순서: [CLAUDE.md](CLAUDE.md)
- 흐름: 클라우드 작업 → `claude/` 브랜치 push → `merge.yml`(검사 · main 합치기) → `publish.yml`(Pages 배포 · ntfy 폰 알림)

## 로컬에서 검사

```
npm ci
node tools/check.mjs
SMOKE_CHANNEL=msedge node tools/smoke.mjs <id>
```
