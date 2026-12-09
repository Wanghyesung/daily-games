// 기능 : 게임 목록(games.json)과 게임 폴더가 규칙에 맞는지 본다 — 의존성 없음, 브라우저 없음
//   node tools/check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { qaTests } from './lib/qa.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMES_DIR = path.join(ROOT, 'games');
const MAX_BYTES = 5 * 1024 * 1024;
const TEAM_SINCE = '2026-12-08';   // 이날부터 RULES_SINCE 전까지 만든 게임: 여러 팀 체계의 팀 파일
const TEAM_FILES = ['plan.md', 'research.md', 'design.md', 'style.md', 'balance.md', 'qa.md', 'playtest.md', 'playtest.json', 'tickets.md'];
const RULES_SINCE = '2026-12-10';  // 이날부터 만든 게임: 혜성 기획 → 기획서 · 데이터 · 3D 제작 → 혜성 QA
const SPEC_FILES = ['team/spec.md', 'QA.md', 'data.js', 'cover.jpg'];
const SPEC_MAX_LINES = 80;         // team/spec.md, 빈 줄 빼고
const QA_MIN_TESTS = 6;            // QA.md '## 테스트' 의 체크 항목(- [ ]) 수
const SRC_FILE_MAX_LINES = 400;    // src/ 의 .js 하나
const SRC_TOTAL_MAX_LINES = 2500;  // src/ 의 .js 합 (시작 틀 엔진 포함)
const STATUSES = ['new', 'refining', 'promoted', 'archived'];
const SCORE_KEYS = ['again', 'clarity', 'feel', 'depth', 'look'];
const ID_RE = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const URL_RE = /https?:\/\/[^\s'"`)<>]+/g;
const ALLOWED_URL = /^http:\/\/www\.w3\.org\//;
const CODE_EXT = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.svg', '.json']);

const errors = [];
const fail = (msg) => errors.push(msg);

function readGames()
{
    const file = path.join(ROOT, 'games.json');
    try
    {
        const list = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (Array.isArray(list) === false)
        {
            fail('games.json 이 배열이 아니다');
            return [];
        }
        return list;
    }
    catch (e)
    {
        fail(`games.json 을 읽지 못했다 — ${e.message}`);
        return [];
    }
}

function walk(dir, skip = new Set())
{
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true }))
    {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory() === true)
        {
            if (skip.has(ent.name) === false)
            {
                out.push(...walk(full, skip));
            }
        }
        else
        {
            out.push(full);
        }
    }
    return out;
}

function countLines(file, { skipBlank = false } = {})
{
    const lines = fs.readFileSync(file, 'utf8').trimEnd().split('\n');
    return skipBlank === true ? lines.filter((line) => line.trim() !== '').length : lines.length;
}

// 기획 → 제작 → QA 넘김 체계의 게임: 기획서 · QA 넘김 · 숫자는 data.js · 표지 · 코드 줄 수 상한
function checkSpecGame(game, dir)
{
    for (const need of SPEC_FILES)
    {
        if (fs.existsSync(path.join(dir, need)) === false)
        {
            fail(`games/${game.id}/${need} 가 없다 — 아침 순서(CLAUDE.md)를 건너뛰었다${need === 'cover.jpg' ? ' (node tools/smoke.mjs <id> --cover)' : ''}`);
        }
    }
    const qa = path.join(dir, 'QA.md');
    if (fs.existsSync(qa) === true)
    {
        const items = qaTests(fs.readFileSync(qa, 'utf8')).length;
        if (items < QA_MIN_TESTS)
        {
            fail(`games/${game.id}/QA.md '## 테스트' 의 체크 항목(- [ ] …)이 ${items}개다 — ${QA_MIN_TESTS}개 이상 적는다 (후기 이슈의 체크리스트가 된다)`);
        }
    }
    const spec = path.join(dir, 'team', 'spec.md');
    if (fs.existsSync(spec) === true)
    {
        const lines = countLines(spec, { skipBlank: true });
        if (lines > SPEC_MAX_LINES)
        {
            fail(`games/${game.id}/team/spec.md 가 빈 줄 빼고 ${lines}줄이다 — ${SPEC_MAX_LINES}줄 이하로 줄인다`);
        }
    }
    const src = path.join(dir, 'src');
    if (fs.existsSync(src) === false)
    {
        return;
    }
    let total = 0;
    for (const file of walk(src).filter((f) => f.endsWith('.js')))
    {
        const lines = countLines(file);
        total += lines;
        if (lines > SRC_FILE_MAX_LINES)
        {
            fail(`${path.relative(ROOT, file).split(path.sep).join('/')} 가 ${lines}줄이다 — 파일 하나 ${SRC_FILE_MAX_LINES}줄 이하로 역할별로 나눈다`);
        }
    }
    if (total > SRC_TOTAL_MAX_LINES)
    {
        fail(`games/${game.id}/src/ 의 .js 가 합쳐 ${total}줄이다 — ${SRC_TOTAL_MAX_LINES}줄 이하로 줄인다(재미 가설에 닿지 않는 것 · 장식부터 뺀다)`);
    }
}

function checkEntry(game, index, seen)
{
    const where = `games.json[${index}]`;
    for (const key of ['id', 'title', 'date', 'genre', 'summary'])
    {
        if (typeof game[key] !== 'string' || game[key].trim() === '')
        {
            fail(`${where}: '${key}' 가 비었다`);
        }
    }
    if (typeof game.id !== 'string')
    {
        return;
    }
    if (ID_RE.test(game.id) === false)
    {
        fail(`${where}: id '${game.id}' 는 YYYY-MM-DD-영문소문자-slug 여야 한다`);
    }
    if (DATE_RE.test(game.date ?? '') === false || game.id.startsWith(game.date) === false)
    {
        fail(`${where}: date '${game.date}' 가 YYYY-MM-DD 가 아니거나 id 앞부분과 다르다`);
    }
    if (seen.has(game.id) === true)
    {
        fail(`${where}: id '${game.id}' 가 두 번 있다`);
    }
    seen.add(game.id);

    if (Array.isArray(game.inspiredBy) === false || game.inspiredBy.length === 0)
    {
        fail(`${where}: inspiredBy 에 참고한 게임이 하나도 없다`);
    }
    else
    {
        // 기획 날: 혜성 기획의 게임 — 이름 · 혜성이 재밌다고 한 부분(why). 조사 날 · 옛 게임: 이름 · 출처 · 평 숫자
        const fromBrief = (game.date ?? '') >= RULES_SINCE && Number.isInteger(game.fromBrief) === true;
        const keys = fromBrief === true ? ['name', 'why'] : ['name', 'url', 'score'];
        game.inspiredBy.forEach((src, i) =>
        {
            for (const key of keys)
            {
                if (typeof src[key] !== 'string' || src[key].trim() === '')
                {
                    fail(`${where}.inspiredBy[${i}]: '${key}' 가 비었다 (${fromBrief === true ? '혜성이 말한 재미' : '평이 좋다는 숫자와 출처'}가 있어야 한다)`);
                }
            }
        });
        const steam = /^https:\/\/store\.steampowered\.com\/app\/\d+/;
        if ((game.date ?? '') >= RULES_SINCE && fromBrief === false && game.inspiredBy.some((src) => steam.test(src.url ?? '')) === false)
        {
            fail(`${where}: 조사로 만든 게임인데 inspiredBy 에 Steam 상점 페이지(store.steampowered.com/app/…)가 없다`);
        }
    }

    if (game.status !== undefined && STATUSES.includes(game.status) === false)
    {
        fail(`${where}: status '${game.status}' 는 ${STATUSES.join(' · ')} 중 하나`);
    }
    if (game.version !== undefined && (Number.isInteger(game.version) === false || game.version < 1))
    {
        fail(`${where}: version 은 1 이상 정수`);
    }
    if (game.fromIdea !== undefined && game.fromIdea !== null && Number.isInteger(game.fromIdea) === false)
    {
        fail(`${where}: fromIdea 는 옛 아이디어 이슈 번호(정수)`);
    }
    if ((game.date ?? '') >= RULES_SINCE && game.fromBrief !== null && Number.isInteger(game.fromBrief) === false)
    {
        fail(`${where}: fromBrief 는 기획 이슈 번호(정수), 조사로 만들었으면 null`);
    }
    if (game.scores !== undefined)
    {
        for (const key of SCORE_KEYS)
        {
            const v = game.scores[key];
            if (Number.isInteger(v) === false || v < 1 || v > 5)
            {
                fail(`${where}: scores.${key} 는 1~5 정수 (team/playtest.json 에서 옮긴다)`);
            }
        }
    }

    const dir = path.join(GAMES_DIR, game.id);
    if (fs.existsSync(dir) === false)
    {
        fail(`${where}: 폴더 games/${game.id}/ 가 없다`);
        return;
    }
    for (const need of (game.date ?? '') >= RULES_SINCE ? ['index.html'] : ['index.html', 'NOTES.md'])
    {
        if (fs.existsSync(path.join(dir, need)) === false)
        {
            fail(`games/${game.id}/${need} 가 없다`);
        }
    }

    if ((game.date ?? '') >= RULES_SINCE)
    {
        checkSpecGame(game, dir);
    }
    else if ((game.date ?? '') >= TEAM_SINCE)
    {
        for (const need of TEAM_FILES)
        {
            if (fs.existsSync(path.join(dir, 'team', need)) === false)
            {
                fail(`games/${game.id}/team/${need} 가 없다 — 팀 순서(CLAUDE.md)를 건너뛰었다`);
            }
        }
        for (const need of ['data.js', 'src/core'])
        {
            if (fs.existsSync(path.join(dir, need)) === false)
            {
                fail(`games/${game.id}/${need} 가 없다 — 숫자는 data.js, 규칙은 src/core`);
            }
        }
    }
    if ((game.date ?? '') >= TEAM_SINCE && (game.date ?? '') < RULES_SINCE)
    {
        if (game.scores === undefined)
        {
            fail(`${where}: scores 가 없다 — team/playtest.json 의 점수를 옮긴다`);
        }
    }

    let bytes = 0;
    for (const file of walk(dir))
    {
        bytes += fs.statSync(file).size;
    }
    // 팀 문서(team/)는 플레이어에게 안 가므로 외부 주소 검사에서 뺀다
    for (const file of walk(dir, new Set(['team'])))
    {
        const ext = path.extname(file).toLowerCase();
        if (CODE_EXT.has(ext) === false)
        {
            continue;
        }
        const text = fs.readFileSync(file, 'utf8');
        for (const url of text.match(URL_RE) ?? [])
        {
            if (ALLOWED_URL.test(url) === false)
            {
                fail(`${path.relative(ROOT, file)}: 외부 주소 ${url} — 게임은 폴더 하나로 돌아가야 한다 (출처 링크는 NOTES.md 에)`);
            }
        }
    }
    if (bytes > MAX_BYTES)
    {
        fail(`games/${game.id}/ 가 ${(bytes / 1024 / 1024).toFixed(2)}MB — 5MB 를 넘는다`);
    }
}

const games = readGames();
const seen = new Set();
games.forEach((game, i) => checkEntry(game, i, seen));

for (let i = 1; i < games.length; ++i)
{
    if ((games[i - 1].date ?? '') < (games[i].date ?? ''))
    {
        fail(`games.json: 최신이 위여야 한다 — '${games[i - 1].id}' 가 '${games[i].id}' 보다 앞에 있다`);
    }
}

if (fs.existsSync(GAMES_DIR) === true)
{
    for (const ent of fs.readdirSync(GAMES_DIR, { withFileTypes: true }))
    {
        if (ent.isDirectory() === true && seen.has(ent.name) === false)
        {
            fail(`games/${ent.name}/ 가 games.json 에 없다`);
        }
    }
}

if (errors.length > 0)
{
    console.error(`검사 실패 ${errors.length}개`);
    for (const e of errors)
    {
        console.error(`  - ${e}`);
    }
    process.exit(1);
}
console.log(`검사 통과 — 게임 ${games.length}개`);
