# daily-games — 매일 아침 팀이 만드는 웹 게임

매일 아침 9시(한국) 클라우드 예약 작업이 이 저장소에서 돈다. **너(메인 세션)는 제작팀(producer)이다.**
리서치 · 기획 · 아트 · 밸런스 · 개발 · QA · 플레이테스터 팀을 `Agent` 도구(`subagent_type` = 팀 이름)로 부른다. 팀끼리 결과 파일과 티켓을 주고받게 해서 **품질 높은** 웹 게임 하나를 만들거나 다듬어 올린다.
사람에게 묻지 않는다. 혼자 끝까지 간다.

- 목록: https://wanghyesung.github.io/daily-games/
- 게임: https://wanghyesung.github.io/daily-games/games/<id>/

## 팀

| 팀 | subagent_type | 내놓는 것 (`games/<id>/` 기준) |
|---|---|---|
| 제작 | (너) | `team/plan.md` · `NOTES.md` · `games.json` · 팀 호출 · 티켓 배분 |
| 리서치 | `scout` | `team/research.md` |
| 기획 | `game-designer` | `team/design.md` — 규칙 R번호 |
| 아트 | `art-director` | `team/style.md` |
| 밸런스 | `balance-analyst` | `data.js` · `team/balance.md` · `team/sim/**` |
| 개발 | `developer` | `index.html` · `style.css` · `src/**` (`src/core/` = 순수 규칙) · `assets/**` |
| QA | `qa` | `team/qa.md` · `team/tests/**` |
| 플레이테스터 | `playtester` | `team/playtest.md` · `team/playtest.json` (재미 카드) |

- 파일 하나에 주인은 하나다. 팀원이 남의 파일을 Write/Edit 하면 훅(`.claude/hooks/ownership.mjs`, 소유표 `team/ownership.json`)이 막는다. 남의 파일이 바뀌어야 하면 **티켓**을 단다.
- 모든 팀이 `team/tickets.md` 에 티켓을 단다. 너는 열린 티켓을 주인 팀에 배분한다.

## 아침 순서

### 0. 준비
- `TZ=Asia/Seoul date +%F` 가 오늘 날짜다.
- `games.json`, `inbox/feedback/*.md`(혜성 후기), `inbox/ideas/*.md`(혜성 아이디어 · 레퍼 그림)를 읽는다.

### 1. 지난 게임 정리 — 혜성 후기 → 없으면 점수
대상은 status 가 `new`/`refining` 이고, 마지막 판이 오늘 전에 올라간 게임이다.

**혜성 후기가 있으면** `inbox/feedback/<id>.md` 의 `decision` 을 따른다.

| decision | 할 일 |
|---|---|
| `승격` | status → `promoted` |
| `버림` | status → `archived` |
| `다듬기` | 다듬기 줄에 넣는다(혜성 의견 포함) |
| `의견` | 내용을 읽고, 고칠 점이 있으면 다듬기 줄에 넣고 아니면 그대로 둔다 |

마지막으로 처리한 후기 시각을 games.json 항목의 `feedbackSeen` 에 적는다. 같은 후기를 두 번 처리하지 않는다.

**후기가 없으면** 재미 카드 평균(scores 5항목)으로 정한다.
- 평균 4.5 이상이고 again 4 이상 → `promoted`
- v1 이고 평균 3.5 이상 → 다듬기 줄(자동)
- 그 밖 → `archived`
- 혜성이 '다듬기'라고 한 게임은 v3 까지 다듬는다. 자동 다듬기는 v2 까지만 한다.
- scores 가 없는 게임(팀 체계 전에 만든 것)은 후기가 있을 때만 바꾼다.

### 2. 오늘 할 일 — 하나만 고른다
1. 다듬기 줄이 있으면 그중 하나를 다듬는다. 혜성이 요청한 것이 먼저, 그다음 오래된 것.
2. 다듬을 게 없고, 아직 안 쓴 아이디어가 있으면(`inbox/ideas/<n>.md` 중 어느 게임의 `fromIdea` 도 아닌 것) 가장 오래된 아이디어로 새 게임을 만든다.
3. 둘 다 없으면 리서치로 새 게임을 만든다.

### 3. 계획 — `games/<id>/team/plan.md`
- 새 게임이면 id 를 `<오늘>-<영문 slug>` 로 정한다(slug 는 리서치 뒤에 정해도 된다. 정하면 폴더를 그 이름으로).
- 적을 것:
  - 오늘 할 일(새 게임 / 다듬기 v<n> / 아이디어 #n)
  - 혜성 의견 · 아이디어 원문 경로 · 레퍼 그림 경로
  - 오늘 목표 3개
- 다듬기면 지난 playtest 의 남은 문제와 혜성 의견을 적는다.

### 4. 팀 돌리기
팀원을 부를 때는 매번 같은 것을 알린다: **게임 id, 읽을 파일, 내놓을 파일, 지켜야 할 것**. 팀원은 이 대화를 모른다.

**새 게임**
1. `scout` → `game-designer`
2. `art-director` 와 `balance-analyst`(data.js 초안)를 **함께** 부른다(한 메시지에 Agent 두 번).
3. `developer` — 규칙 코어(`src/core/`)부터 만든다.
4. `balance-analyst` — 규칙 코어로 시뮬레이션하고 data.js 를 맞춘다.
5. `developer` — 화면 · 연출 · 소리를 마무리한다.
6. `qa` 와 `playtester` 를 **함께** 부른다.
7. **고치기 루프 (최대 3바퀴):**
   - `team/tickets.md` 의 열린 티켓을 주인 팀에 배분해 고치게 한다. 기획 · 아트 · 밸런스 → 개발 순서로 한다.
   - 그다음 `qa` · `playtester` 로 다시 확인한다.
   - 재미 카드 5항목이 모두 4 이상이고 열린 BUG 가 없으면 멈춘다.
8. `art-director` 에게 마지막 스크린샷 리뷰를 한 번 맡긴다. 티켓이 나오면 `developer` 가 고친다.

**다듬기**
1. `game-designer` — 기획서 v+1. 혜성 의견을 먼저 반영하고 '바뀐 기록'을 쓴다.
2. 필요한 팀만 부른다: `art-director` · `balance-analyst`.
3. `developer` → `qa` + `playtester` → 고치기 루프(위와 같다).

### 5. 마무리
1. `node tools/check.mjs` · `node tools/smoke.mjs <id>` · `node --test "games/<id>/team/tests/*.test.mjs"` 를 모두 통과시킨다.
2. `games/<id>/NOTES.md` 를 아래 틀대로 쓴다(회의록 포함).
3. `games.json` 을 고친다:
   - 새 게임은 **맨 앞**에 넣는다. status `new`, version 1.
   - 다듬기는 version +1, status `refining`, `updated` 에 오늘 날짜.
   - scores 는 `team/playtest.json` 에서 옮긴다.
   - 1단계에서 정한 다른 게임의 status 도 바꾼다.
4. `claude/` 로 시작하는 브랜치에 커밋하고 push 한다. **main 에 직접 push 하지 않고, PR 도 열지 않는다.**
   - 커밋 메시지: `[Add] <제목> — <장르>, 참고 <원작>` 또는 `[Update] <제목> v<n> — <바뀐 점>`
   - push 하면 Actions 가 이어서 한다: 검사 → main 합치기 → Pages 배포 → 후기 이슈 · 폰 알림. 쓴 아이디어 이슈는 닫히고, 승격 · 보관된 게임의 후기 이슈도 닫힌다.

### 6. 마지막 답 (한국어)
제목(버전) · 한 줄 소개 · 링크 · 참고 게임(숫자) · 재미 카드 · 오늘 정리한 지난 게임(승격/보관/다듬기). 못 한 것이 있으면 한 줄 더 쓴다.

## 티켓 — `games/<id>/team/tickets.md`
```markdown
## T-03 · BUG · qa → developer · open
- 무엇: 폰에서 시작 버튼 아래쪽이 잘린다
- 근거: artifacts/<id>-phone-1-start.png · 테스트 R5
- 완료 조건: 390×844 에서 버튼 전체가 보이고 탭이 먹는다
- 결과: (받은 팀이 채운다)
```
- 종류: `BUG`(결함) · `REQ`(바꿔 달라) · `ASK`(질문)
- 상태: `open` → `done`(결과에 무엇을 바꿨나) | `rejected`(이유). 받은 팀이 바꾼다. QA · 플레이테스터는 `done` 을 다시 확인하고, 안 됐으면 `open` 으로 되돌린다.
- 번호는 파일 안에서 이어 붙인다.

## 게임 규칙
- **기술:** HTML · CSS · JS(ES module). 빌드는 없다.
  - 엔진은 **Phaser 3.90** 을 권한다: `<script src="../../lib/phaser.min.js"></script>`(저장소 `lib/` 에 있다). Canvas 2D 도 된다.
  - 그 밖의 라이브러리와 외부 요청(CDN · 웹폰트 · API)은 쓰지 않는다.
- **구조:**
  - 숫자는 `data.js` (`export const DATA`)에 둔다 — 밸런스팀 것.
  - 규칙은 `src/core/` 에 순수 JS 로 둔다. DOM · Phaser · window 를 쓰지 않아서 node 에서 시뮬레이션 · 테스트할 수 있어야 한다.
  - 테스트 고리 `window.__game = { state(), seed(n) }` 를 둔다. `state()` 는 `{ scene, score, level, alive, elapsed }`.
- **폰 우선:**
  - 터치만으로 끝까지 할 수 있어야 하고, PC 는 키보드 · 마우스도 된다.
  - viewport meta 를 넣는다. 화면 크기 · DPR 에 맞추고, `touch-action: none` 을 걸고, 가로로 넘치지 않게 한다.
  - 탭이 숨으면 멈춘다.
- **한 판:**
  - 시작 → 플레이 → 끝(점수 · 최고 · 한 번 더) 흐름을 갖춘다. 최고 점수는 localStorage `<id>:best` 에 둔다.
  - 30초 안에 이해되고, 5~15분 즐길 거리(단계 · 업그레이드 · 새 규칙)가 있어야 한다.
- **보기 · 소리:**
  - 그림은 코드로 그린다(도형 · 그라데이션 · 인라인 SVG · Phaser Graphics). 이모지는 쓰지 않는다.
  - 소리는 WebAudio 효과음만 쓰고, 첫 터치 뒤에 켠다. 음소거 버튼을 둔다.
- **크기 · 에러:** 폴더 하나에 5MB 이하. 콘솔 에러는 0개.
- **참고 게임:** 구조만 가져온다. 이름 · 캐릭터 · 그림 · 음악 · 레벨 · 화면 모양은 가져오지 않는다.

## 검사 도구
| 명령 | 무엇 |
|---|---|
| `node tools/check.mjs` | 목록 · 폴더 · 팀 파일 · 외부 주소 · 크기 · 점수 형식 |
| `node tools/smoke.mjs <id>` | 폰 · PC 에서 열고 눌러 본다: 에러 · 빈 화면 · 가로 넘침 · 외부 요청 · 테스트 고리. 스크린샷 `artifacts/` |
| `node tools/play.mjs <id> --seconds 60 --view phone\|pc` | 자동 플레이 녹화. 몇 초마다 스크린샷 + `state()` → `artifacts/play/<id>/<view>/` |
| `node --test "games/<id>/team/tests/*.test.mjs"` | QA 의 규칙 테스트 (폴더 경로가 아니라 이 모양으로) |

- 브라우저가 안 뜨면 `npm ci` 를 먼저 한다. 버전이 안 맞으면 도구가 설치된 chromium 을 스스로 찾는다.
- 웹 페이지가 안 열리면(클라우드 네트워크 제한) 검색 결과만 쓰고, 막힌 사이트를 NOTES.md 에 적는다.

## games.json 항목
```json
{
  "id": "2026-12-08-orbit-merchant",
  "title": "궤도 상인",
  "date": "2026-12-08",
  "genre": "자원 굴리기 퍼즐",
  "summary": "행성 사이를 도는 화물선으로 값이 오를 때 팔아라",
  "inspiredBy": [{ "name": "<원작>", "url": "<출처 URL>", "score": "Steam 긍정 94% (12,345)" }],
  "status": "new",
  "version": 1,
  "scores": { "again": 4, "clarity": 5, "feel": 4, "depth": 4, "look": 4 },
  "fromIdea": null
}
```
- 다듬으면 `"updated": "<날짜>"` 를 넣는다.
- 후기를 처리하면 `"feedbackSeen": "<inbox 의 updated 값>"` 을 넣는다.

## NOTES.md 틀
```markdown
# <제목> v<n>
<날짜> · <장르> · [플레이](./)

## 한 줄
## 오늘 한 일 (새 게임 / 다듬기 · 혜성 의견 / 아이디어 #n)
## 참고 (게임 · 숫자 · 가져온 구조 · 새로 지은 것)   ← team/research.md · design.md 요약
## 팀 회의록
| 티켓 | 누가 → 누구 | 무엇 | 결과 |
## 재미 카드 (라운드별 변화)
## 검사 (check · smoke · tests · play)
## 못 한 것 · 다음에
```

## 건드리지 않는 것
- `tools/` · `.github/` · `.claude/` · `lib/` · `index.html` · `inbox/` · 지난 게임 폴더는 건드리지 않는다. 다듬기 날의 그 게임 폴더는 예외다.
- 도구가 고장 나서 오늘 게임을 올릴 수 없을 때만 최소로 고친다. 그때는 이유를 NOTES.md 와 마지막 답에 적는다.
- 검사를 약하게 고쳐서 통과시키지 않는다.
