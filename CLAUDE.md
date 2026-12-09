# daily-games — 매일 새벽 만드는 PC 게임 초안 (혜성 기획 먼저, 없으면 조사)

매일 새벽 5시(한국) 클라우드 예약 작업이 이 저장소에서 돈다. **너(메인 세션)는 제작 담당이다:** 기획서 → 데이터 → 3D 구현 → 자체 검사 → QA 넘김.
무엇을 만들지는 **혜성 기획이 있으면 그 기획, 없으면 Steam 인기 PC 게임 조사**로 정한다.
**재미 · 손맛 · 승격은 혜성(사람)이 QA 로 판단한다.** 너는 재미 점수를 매기지 않고, 게임 상태(status)를 혜성 댓글 없이 바꾸지 않는다. 사람에게 묻지 않고 혼자 끝까지 간다.

- 목록: https://wanghyesung.github.io/daily-games/
- 게임: https://wanghyesung.github.io/daily-games/games/<id>/

## 역할
| 누구 | 하는 일 |
|---|---|
| 혜성 | 기획 이슈(재밌게 한 게임 + 합칠 재미) · 에셋 올리기 · QA(테스트 체크 · `버그:` · `다듬기:` · `승격` · `버림`) |
| 너 (제작) | `team/spec.md`(기획서) · `data.js` · `index.html` · `src/**` · `QA.md`(QA 넘김) · `cover.jpg` · `games.json` · `LESSONS.md` |
| Actions | 이슈 → `inbox/` · `lib/assets/user/` 옮기기 · 검사 · main 합치기 · 배포 · QA 이슈(체크리스트) · 폰 알림 |

- 초안은 **Steam 에 낼 PC 게임**의 핵심 반복 한 조각이다. 브라우저에서 바로 해 볼 수 있게 웹으로 만들 뿐, 장르 · 조작 · 화면은 PC 게임 기준이다.
- 승격되면 GameStudio 가 Unity 로 본제작한다. 게임 데이터는 그때 스프레드시트로 옮긴다. 초안의 숫자는 `data.js` 에 표 모양으로 둔다.

## 시간 · 토큰
- **8시(한국) 전에 push 한다.** 시작 시각을 `team/spec.md` 둘째 줄에 적고, 단계마다 `TZ=Asia/Seoul date +%H:%M` 으로 본다. 7시 30분이 넘으면 7. 마무리로 간다.
- 문서는 `team/spec.md`(빈 줄 빼고 **80줄 이하**)와 `QA.md` 둘이다. 표 · 목록으로 쓴다.
- 코드는 `src/` 를 합쳐 **2,500줄 이하**(시작 틀 엔진 포함), 파일 하나 **400줄 이하**다. `check.mjs` 가 본다.
- 있는 파일은 Edit 로 고친다. Write 로 통째로 다시 쓰지 않는다.
- 검색은 기획 날 3번, 조사 날 5번까지. 페이지는 2개까지. 스크린샷은 한 번 확인할 때 2장까지 연다.
- 임시 파일은 `games/<id>/team/scratch/` 에만 둔다. 화면은 `tools/smoke.mjs` · `tools/play.mjs` 로만 본다.

## 아침 순서

### 0. 준비
- `TZ=Asia/Seoul date +%F` 가 오늘 날짜다.
- 읽는다: `LESSONS.md` · `games.json` · `inbox/feedback/*.md`(혜성 QA) · `inbox/briefs/*.md`(혜성 기획) · `lib/assets/INDEX.md`(에셋 목록).

### 1. QA 반영 — 지난 게임
대상: status 가 `new`/`refining` 이고 `inbox/feedback/<id>.md` 의 `updated` 가 games.json 항목의 `feedbackSeen` 과 다른 게임.

| decision (마지막 혜성 댓글의 첫 단어) | 할 일 |
|---|---|
| `승격` | status → `promoted` |
| `버림` | status → `archived` |
| `버그` | 고치기 줄에 넣는다 (버그 댓글 + 체크 안 된 테스트) |
| `다듬기` | 다듬기 줄에 넣는다 (혜성 의견) |
| `의견` | **아무것도 하지 않는다.** 다듬기 줄에 넣지 않는다 — 고칠 점이 보여도 혜성이 `다듬기:` 로 부를 때까지 둔다 |

- 처리한 `updated` 를 그 항목의 `feedbackSeen` 에 적는다. 같은 QA 를 두 번 처리하지 않는다.
- **지난 게임은 혜성이 `버그:` · `다듬기:` 로 부른 것만 손댄다.** 부르지 않은 게임은 QA 가 있든 없든 그대로 둔다. 상태는 혜성 댓글로만 바뀐다.

### 2. 오늘 할 일 — 하나만 고른다
1. **안 쓴 기획이 있으면 그것이 먼저다:** `inbox/briefs/<n>.md` 중 어느 게임의 `fromBrief` 도 아닌 것, 번호가 가장 작은 것 → 새 게임 (기획 이슈에 단 '제작 예정' 날짜를 지킨다)
2. 고치기 줄 — 혜성이 `버그:` 로 부른 것 (오래된 것부터)
3. 다듬기 줄 — 혜성이 `다듬기:` 로 부른 것 (오래된 것부터)
4. 셋 다 없으면 **조사로 다음 새 게임을 만든다** (3. 의 '조사 날'). 지난 게임을 스스로 다듬는 날은 없다.

### 3. 기획서 — `games/<id>/team/spec.md` (05:25 까지)
- 새 게임이면 id 를 `<오늘>-<영문 slug>` 로 정한다.
- **기획 날 — 혜성 기획이 기준이다.** 기획에 없는 큰 기능을 더하지 않는다. 모호하면 가장 단순한 해석을 고르고 '물어볼 것' 에 적는다(혜성이 QA 때 답한다).
  - 혜성이 적은 게임을 잘 모르면 검색 3번 안에서 그 게임의 핵심 반복만 확인한다.
- **조사 날 — 평 좋은 Steam PC 게임에서 재미의 구조를 가져온다.**
  - Steam(출시 3년 이내 인디 · 태그 · 인기 신작) · SteamDB · Metacritic(PC) · OpenCritic 에서 찾는다. 폰이 먼저인 게임 · 브라우저 게임 · 하이퍼캐주얼 · 게임잼 작품은 고르지 않는다.
  - 최근 7개 게임(games.json)의 장르 · 참고 게임은 피한다. `LESSONS.md` 의 혜성 QA 교훈(예: 버튼 하나만 누르는 반복은 지루하다)을 지킨다.
  - 참고 게임은 아래 중 하나를 **숫자로** 확인한다. 못 찾으면 뺀다: Steam 긍정 85% 이상 + 리뷰 1,000개 이상, 또는 Metacritic(PC) · OpenCritic 80점 이상.
  - 출처 URL 은 그 게임의 Steam 상점 페이지(`store.steampowered.com/app/…`)다. 페이지가 안 열리면 검색 결과의 숫자를 쓰고, 막힌 사이트는 QA.md '알려진 문제' 에 적는다.
  - 시점은 기본 쿼터뷰 3D 다. 그 게임의 재미가 다른 시점에서만 산다면 바꾼다.
- 숫자 · 사실을 지어내지 않는다.
- 원작의 이름 · 캐릭터 · 고유 용어 · 그림 · 음악 · 레벨 · 화면 모양은 가져오지 않는다. 원작을 아는 사람이 봐도 다른 게임이어야 한다.
- 틀 (빈 줄 빼고 80줄 이하):
  ```markdown
  # <제목> — 기획서 v<n>
  시작 <HH:MM> · <새 게임: 기획 #n | 새 게임: 조사 | 고치기 v<n> | 다듬기 v<n>>

  ## 기획 요약 — 기획 날: 혜성 기획에서 온 것(재밌게 한 게임 · 합칠 재미 · 시점 · 꼭 넣을 것 · 뺄 것)
  ##             조사 날: 참고 표 | 게임 | Steam URL | 숫자 | 가져온 구조 | 새로 지은 것 |
  ## 재미 가설 — "~할 때 재밌다" 한 줄 (혜성이 QA 에서 확인한다)
  ## 핵심 반복 — 초 / 분 / 판 (한 판 3~8분, 매 판 다른 선택이 생기는 곳)
  ## 조작 (PC) — 화면에 적을 한 줄
  ## 화면 — 시점 · 카메라 · HUD
  ## 에셋 — | 쓰임 | lib/assets 경로 | 키(m) · 애니 이름 | (혜성 에셋 먼저)
  ## 데이터 — data.js 표 | 표 | 한 줄 = | 열 |
  ## 손맛 — | 이벤트 | 화면 | 소리 | (5줄 안팎)
  ## 범위 — 이번 판에 넣지 않는 것
  ## 물어볼 것 — 기획이 모호해서 고른 해석
  ## 본제작 그림 — 승격되면 Unity 판은 어떻게 커지나 (2줄)
  ```

### 4. 만들기 (06:30 까지)
- 새 게임은 시작 틀에서 연다: `cp -r templates/three games/<id>` → `game.js` · `data.js` 를 오늘 게임으로 바꾸고 `index.html` 의 제목 · HUD 칸을 고친다.
  - 기획 시점이 2D(옆 · 위에서 보는 2D)면 Phaser 3.90(`../../lib/phaser.min.js`)으로 만든다. 그 밖은 시작 틀(three.js)이다.
- 순서: 핵심 반복이 도는 판 → 읽힘 → 손맛 → 시작 · 끝 화면.
- 확인:
  ```bash
  node tools/smoke.mjs <id> --cover     # 에러 · 빈 화면 · 넘침 + 목록 카드 그림 games/<id>/cover.jpg
  node tools/play.mjs <id> --seconds 60  # artifacts/play/<id>/pc/timeline.json 으로 점수 · 판이 움직이는지
  ```
- **중간 저장:** 단계(기획서 · 만들기 · 자체 검사)가 끝날 때마다 `[WIP] <id> <단계>` 로 커밋해 `claude/` 브랜치에 push 한다. Actions 는 `[Add]` · `[Update]` 커밋에서만 합친다.

### 5. 자체 검사 — 깨짐만 본다 (06:50 까지)
재미 판정은 하지 않는다(혜성 몫). 아래만 보고 고친다. 못 고치면 `QA.md` '알려진 문제' 에 적는다.
- 콘솔 에러 0 · 30초 안에 불러오기 · 1280×720 에 넘침 없음 (smoke)
- 시작 → 플레이 → 끝 → 한 번 더 가 돈다. 점수 · 단계가 움직인다 (play 의 timeline)
- 스크린샷 2장(시작 · 플레이 중)에서 플레이어 · 적 · 위험 · 보상이 구분된다
- 기획서의 핵심 반복 · 조작이 실제로 다 들어갔다

### 6. QA 넘김 — `games/<id>/QA.md` (07:15 까지)
혜성이 이 문서로 QA 한다. '## 테스트' 의 체크 항목은 QA 이슈 본문의 체크리스트가 된다.
```markdown
# <제목> v<n> — QA
<날짜> · [플레이](./) · <기획 #n | 조사: 참고 게임> · 시작 <HH:MM> → push <HH:MM>

## 확인할 재미 — 혜성이 판단할 질문 2~3개
- 무리 한가운데로 파고들어 한 번에 벨 때 시원한가?
## 테스트 — 해 볼 것 → 기대 결과 (6~15개)
- [ ] WASD 로 움직이면 달리는 애니로 움직이고, 손을 떼면 바로 선다
## 예상 버그 · 위험 — 깨지기 쉬운 곳과 이유
## 알려진 문제 — 알지만 못 고친 것
## 조정 손잡이 — data.js 에서 바꿔 볼 숫자 | 표.열 | 지금 | 올리면 |
## 디버그 — 주소 ?seed=<n> · 그 밖의 디버그 키
## 바뀐 기록 — 고치기 · 다듬기만: 혜성 QA 의 무엇을 어떻게 고쳤나
```
- 테스트는 혜성이 5분 안에 다 해 볼 수 있게 쓴다. 조작 · 화면 흐름 · 핵심 반복 · 끝 조건 · 예상 버그가 나는 상황을 넣는다.
- 예상 버그는 만들면서 불안했던 곳을 쓴다(충돌 · 경계 · 동시에 여러 개 · 빠른 연타 · 창 크기 · 탭 전환 등).

### 고치기 · 다듬기
- **고치기:** `inbox/feedback/<id>.md` 의 버그 댓글과 체크 안 된 테스트를 재현해 고친다. 새 기능은 더하지 않는다.
- **다듬기:** 혜성 의견과 '물어볼 것' 의 답을 기획서에 반영(v+1)하고 만든다.
- 둘 다 version +1. `QA.md` 의 테스트를 새 판 기준으로 다시 쓰고 '바뀐 기록' 을 이번 판 것으로 바꾼다. 3 ~ 6 단계는 새 게임과 같다.
- 옛 게임(`QA.md` 가 없는 Phaser 게임)은 지금 코드에서 고친다. `team/spec.md` · `QA.md` 를 새로 쓰고 옛 팀 문서는 그대로 둔다. 혜성이 요청하지 않으면 3D 로 옮기지 않는다.

### 7. 마무리
1. `node tools/check.mjs` · `node tools/smoke.mjs <id> --cover` 를 통과시킨다.
2. `LESSONS.md` 에 1~3줄 더한다 — **혜성 QA 에서 나온 것**과 만들면서 알게 된 기술 교훈만. 네가 추측한 재미는 쓰지 않는다.
   ```markdown
   - 2026-12-12 · 쿼터뷰 액션 · <게임 id>: 혜성 QA — 적이 화면 밖에서 붙으면 억울하다 → 생성 위치를 화면 안 가장자리로
   ```
3. `games.json` 을 고친다: 새 게임은 **맨 앞**에(status `new`, version 1). 고치기 · 다듬기는 version +1, status `refining`, `updated` 에 오늘 날짜. 1단계에서 정한 status · feedbackSeen 도.
4. `claude/` 로 시작하는 브랜치에 커밋하고 push 한다. **main 에 직접 push 하지 않고, PR 도 열지 않는다.**
   - 메시지: `[Add] <제목> — <장르>, 기획 #n` · `[Add] <제목> — <장르>, 참고 <원작>`(조사 날) 또는 `[Update] <제목> v<n> — <바뀐 점>`. push 하는 마지막 커밋이 이것이어야 합쳐진다.
   - 그 뒤는 Actions 가 한다: 검사 → main 합치기 → Pages 배포 → QA 이슈(테스트 체크리스트) · 폰 알림. 쓴 기획 이슈는 닫히고, 승격 · 보관된 게임의 QA 이슈도 닫힌다.

### 8. 마지막 답 (한국어)
제목(버전) · 한 줄 소개 · 링크 · 기획 #n 또는 참고 게임(숫자) · 재미 가설 · QA 에서 봐 줄 것 3개 · 오늘 반영한 QA(승격 / 보관 / 고치기 / 다듬기) · 시작과 push 시각. 못 한 것이 있으면 한 줄 더 쓴다.

## 시작 틀 — `templates/three/` (three.js r187)
| 파일 | 무엇 |
|---|---|
| `index.html` · `style.css` | import map(`three` · `three/addons/` → `../../lib/three/`) · HUD · 시작 / 일시정지 / 끝 화면 |
| `src/main.js` | 부팅 · 화면 흐름 · 프레임 · 일시정지(Esc · 창 포커스) · M 음소거 · 최고 점수 · `window.__game` · `?seed=` — 거의 고치지 않는다 |
| `src/game.js` | 게임 내용(예시: 쿼터뷰 좀비 웨이브). `INFO` · `MODELS` · `SOUNDS` · `createGame()` 을 내보낸다. 커지면 여러 파일로 나눈다 |
| `data.js` | `export const DATA` — 숫자 표 |
| `src/engine/world.js` | 렌더러 · 빛 · 그림자 · 안개 · 블룸 · 따라가는 카메라(`follow` · `addShake`) · `groundPoint`(마우스 → 땅) · `toScreen` |
| `src/engine/assets.js` | `loadModels` · `spawn(key, { height })` · `animator(obj, clips).play(name, { once, then, speed })` · `flash` |
| `src/engine/input.js` · `sfx.js` · `fx.js` · `rng.js` | 키 · 마우스 / 효과음 / 파티클 · 떠오르는 글 · 바닥 원 / seed 무작위 |

- `createGame({ world, input, data, rng, ui })` 는 `{ score, level, alive, reset(), update(dt), view(dt) }` 를 돌려준다. `update` 는 끝나면 `{ over: true, score, title, note }` 를 돌려준다.
- 시점은 `INFO.world.offset`(카메라가 대상에서 떨어진 거리)으로 바꾼다. 3인칭 · 1인칭은 `view(dt)` 에서 `world.camera` 를 직접 움직인다.

## 게임 규칙
- **기술:** HTML · CSS · JS(ES module). 빌드는 없다. 3D 는 `lib/three/`(three.js r187), 2D 는 `lib/phaser.min.js`. 그 밖의 라이브러리와 외부 요청(CDN · 웹폰트 · API)은 쓰지 않는다.
- **에셋:** `lib/assets/` 것만 쓴다. 이름은 `INDEX.md` · 묶음의 `LIST.md` 에서 확인한다(지어내지 않는다). **혜성 에셋(`user/`)을 먼저 쓴다.**
  - 크기는 `spawn(key, { height })` 로 맞춘다. 캐릭터 애니: `kenney/mini-characters` · `blocky-characters` 는 자기 파일의 애니, `quaternius/ubc-*` 는 `quaternius/ual-animations.glb` 의 클립을 쓴다(뼈 이름이 같다).
  - 에셋 파일을 게임 폴더에 복사하지 않는다. 경로로 불러온다. 인터넷에서 에셋을 받지 않는다.
  - 기획에 맞는 에셋이 없으면 가장 가까운 것을 쓰고 spec '물어볼 것' 에 "이런 에셋을 올려 주면 바꾼다" 고 적는다.
- **구조:**
  - 숫자는 `data.js` 에 모은다. 표 모양으로 둔다(줄 하나 = 항목 하나, 같은 열 이름). 코드에 숫자를 박지 않는다.
  - 무작위는 seed 로 고정할 수 있게 한다(`?seed=<n>`).
  - 테스트 고리 `window.__game = { state(), seed(n) }`. `state()` 는 `{ scene, score, level, alive, elapsed }` 이고, 불러오는 동안 scene 은 `'loading'` 이다.
- **PC (가로):** 1280×720 기준 16:9, 창 크기에 맞춘다. 스크롤바 · 넘침이 없어야 한다. 키보드 · 마우스만으로 끝까지 할 수 있다. 조작은 화면에 한 줄로 적는다. 버튼은 클릭과 Enter 가 둘 다 먹는다. 모든 입력에 100ms 안에 반응한다. 탭이 숨거나 창이 포커스를 잃으면 멈춘다.
- **한 판:** 시작 → 플레이 → 끝(점수 · 최고 · 한 번 더). 최고 점수는 localStorage `<id>:best`. 30초 안에 이해되고 한 판이 3~8분이다.
- **보기 · 소리 — PC 게임처럼 보이게:** 3D 모델 · 빛 · 그림자 · 파티클 · 소리(`lib/assets/audio`)를 쓴다.
  - 읽힘이 먼저다: 플레이어 · 적 · 위험 · 보상이 크기 · 색 · 빛으로 한눈에 구분된다.
  - 손맛: 맞음 · 얻음 · 죽음 · 단계 바뀜마다 번쩍임 · 흔들림 · 파티클 · 소리를 준다.
  - 이모지는 쓰지 않는다. 글은 한국어. 소리는 첫 입력 뒤에 켜고 M 으로 끈다.
- **크기 · 에러:** 게임 폴더 하나 5MB 이하(에셋은 `lib/` 에 있어 안 센다). 콘솔 에러 0개.

## 검사 도구
| 명령 | 무엇 |
|---|---|
| `node tools/check.mjs` | 목록 · 폴더 · 기획서 · QA 체크 항목 수 · 표지 · 코드 줄 수 · 외부 주소 · 크기 |
| `node tools/smoke.mjs <id> [--cover]` | PC(1280×720)에서 열고 눌러 본다: 에러 · 빈 화면 · 넘침 · 외부 요청 · 테스트 고리. 스크린샷 `artifacts/`. `--cover` 면 `games/<id>/cover.jpg` |
| `node tools/play.mjs <id> --seconds 60` | 자동 플레이 녹화. 몇 초마다 스크린샷 + `state()` → `artifacts/play/<id>/pc/` |
| `node tools/assets-index.mjs` | `lib/assets/INDEX.md` · 묶음마다 `LIST.md`(모델 · 애니 · 소리 이름) · 쇼룸 리소스 페이지의 `catalog.json` 을 다시 만든다 |

- 브라우저가 안 뜨면 `npm ci` 를 먼저 한다. WebGL 은 소프트웨어 GL(SwiftShader)로 돌아서 헤드리스에서는 느리다(초당 5~10장). 판정은 state · 스크린샷으로 한다.

## games.json 항목
```json
{
  "id": "2026-12-10-dash-reaper",
  "title": "대시 사신",
  "date": "2026-12-10",
  "genre": "쿼터뷰 웨이브 액션",
  "summary": "대시로 무리 한가운데 파고들어 한 번에 베고 빠져나와라",
  "inspiredBy": [{ "name": "Hades", "why": "대시로 파고들어 베고 빠지는 손맛" }],
  "fromBrief": 12,
  "stat": { "value": "10", "label": "웨이브" },
  "status": "new",
  "version": 1
}
```
- 기획 날: `fromBrief` 는 기획 이슈 번호, `inspiredBy` 는 혜성 기획에 적힌 게임과 혜성이 말한 재미(`why`)다.
- 조사 날: `"fromBrief": null`, `inspiredBy` 는 `{ "name", "url": "<Steam 상점 URL>", "score": "Steam 긍정 94% (12,345)" }` 이다.
- status: `new`(QA 대기) · `refining`(고치기 · 다듬기 판이 QA 대기) · `promoted` · `archived`.
- 고치기 · 다듬기는 `"updated": "<날짜>"`, QA 를 처리하면 `"feedbackSeen": "<inbox 의 updated 값>"` 을 넣는다.
- `stat`: 쇼룸 카드에 크게 나오는 숫자 하나 — 게임의 규모를 `data.js` 의 실제 값으로 (예: 웨이브 10 · 보스 3 · 방 24). 없으면 공개 날짜가 나온다.

## 건드리지 않는 것
- `tools/` · `.github/` · `.claude/` · `lib/` · `templates/` · `index.html` · `resources.html` · `site/` · `inbox/` · 지난 게임 폴더는 건드리지 않는다. 고치기 · 다듬기 날의 그 게임 폴더는 예외다.
- 도구가 고장 나서 오늘 게임을 올릴 수 없을 때만 최소로 고친다. 그때는 이유를 `QA.md` 와 마지막 답에 적는다.
- 검사를 약하게 고쳐서 통과시키지 않는다.
