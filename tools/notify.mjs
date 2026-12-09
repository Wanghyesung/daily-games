// 기능 : 배포 뒤 알림 — 새 게임 · 개선판마다 QA 이슈('후기' 라벨)를 만들고(또는 고치고) 폰으로 알린다(ntfy).
//        QA 이슈 본문에는 그 게임 QA.md 의 테스트 체크리스트가 들어간다. 혜성이 해 보며 체크하고 댓글로 판단한다.
//        쓴 기획 이슈는 게임 링크를 달고 닫고, 승격 · 보관된 게임의 QA 이슈도 닫는다.
//   node tools/notify.mjs new                  BEFORE(배포 전 main) 이후 바뀐 게임
//   node tools/notify.mjs fail "<글>" "<링크>"   실패 알림
//   env: NTFY_TOPIC(저장소 비밀값, 없으면 폰 알림 생략), GH_TOKEN · REPO(없으면 이슈 생략), BEFORE, PAGE_URL
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { qaTests } from './lib/qa.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOPIC = (process.env.NTFY_TOPIC ?? '').trim();
const TOKEN = (process.env.GH_TOKEN ?? '').trim();
const REPO = process.env.REPO ?? 'Wanghyesung/daily-games';
const API = `https://api.github.com/repos/${REPO}`;
const PAGE_URL = (process.env.PAGE_URL || 'https://wanghyesung.github.io/daily-games/').replace(/\/?$/, '/');
const BRIEF_URL = `https://github.com/${REPO}/issues/new?template=brief.yml`;
const STATUS_TEXT = { new: 'QA 대기', refining: '다듬는 중', promoted: '승격', archived: '보관' };

async function ntfy(body)
{
    if (TOPIC === '')
    {
        console.log(`(NTFY_TOPIC 없음 — 폰 알림 생략: ${body.title})`);
        return;
    }
    const res = await fetch('https://ntfy.sh/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: TOPIC, ...body }),
    });
    if (res.ok === false)
    {
        throw new Error(`ntfy ${res.status}: ${await res.text()}`);
    }
}

async function gh(method, url, body)
{
    const res = await fetch(url.startsWith('http') === true ? url : `${API}${url}`, {
        method,
        headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.ok === false)
    {
        throw new Error(`GitHub ${res.status} ${method} ${url}: ${await res.text()}`);
    }
    return res.json();
}

function gamesAt(ref)
{
    try
    {
        return JSON.parse(execFileSync('git', ['show', `${ref}:games.json`], { cwd: ROOT, encoding: 'utf8' }));
    }
    catch
    {
        return [];
    }
}

const playUrl = (g) => `${PAGE_URL}games/${g.id}/`;
const blob = (g, file) => `https://github.com/${REPO}/blob/main/games/${g.id}/${file}`;
// 새 체계(QA.md) — 없으면 옛 게임: 다듬기 '바뀐 기록' 은 spec.md 또는 design.md
const hasQa = (g) => fs.existsSync(path.join(ROOT, 'games', g.id, 'QA.md'));
const qaText = (g) => (hasQa(g) === true ? fs.readFileSync(path.join(ROOT, 'games', g.id, 'QA.md'), 'utf8') : '');
const changesLink = (g) => (hasQa(g) === true ? blob(g, 'QA.md') : blob(g, `team/${fs.existsSync(path.join(ROOT, 'games', g.id, 'team', 'spec.md')) === true ? 'spec.md' : 'design.md'}`));
const refLine = (g) => (g.inspiredBy ?? []).map((s) => (s.why !== undefined ? `${s.name} — ${s.why}` : `${s.name} (${s.score})`)).join(', ');
const briefNo = (g) => (Number.isInteger(g.fromBrief) === true ? g.fromBrief : g.fromIdea);

async function feedbackIssues()
{
    if (TOKEN === '')
    {
        return [];
    }
    const out = [];
    for (let page = 1; page < 10; ++page)
    {
        const items = await gh('GET', `/issues?state=all&labels=${encodeURIComponent('후기')}&per_page=100&page=${page}`);
        out.push(...items);
        if (items.length < 100)
        {
            break;
        }
    }
    return out;
}

// QA.md 의 '## 확인할 재미' 절(있으면)
function funQuestions(g)
{
    const m = /^## 확인할 재미[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(qaText(g));
    return m === null ? [] : m[1].split('\n').filter((line) => /^\s*[-*\d]/.test(line)).map((line) => line.trim());
}

function feedbackBody(g)
{
    const tests = qaTests(qaText(g));
    const fun = funQuestions(g);
    return [
        `## [${g.title}](${playUrl(g)}) v${g.version ?? 1}`,
        g.summary,
        '',
        `- 장르: ${g.genre}`,
        `- 참고: ${refLine(g) || '-'}`,
        Number.isInteger(briefNo(g)) === true ? `- 기획: #${briefNo(g)}` : null,
        hasQa(g) === true ? `- QA 문서(예상 버그 · 조정 숫자 · 디버그): ${blob(g, 'QA.md')}` : `- 만든 과정: https://github.com/${REPO}/tree/main/games/${g.id}`,
        '',
        ...(fun.length > 0 ? ['### 확인할 재미', ...fun, ''] : []),
        ...(tests.length > 0 ? ['### 테스트 — 해 보고 된 것은 체크', ...tests, ''] : []),
        '---',
        '**해 보고 댓글로** (첫 단어로 판단합니다. 그림 · 영상을 붙여도 됩니다)',
        '- `버그: <무엇을 했더니 어떻게 됐다>` — 다음 새벽 고친 판을 올림 (기다리는 기획이 있으면 그다음)',
        '- `다듬기: <재미 · 손맛 의견>` — 개선판을 만듦 (기획 · 버그 고치기 다음)',
        '- `승격` — GameStudio 본 제작으로 넘김 (데이터는 그때 스프레드시트로)',
        '- `버림` — 보관',
        '- 그 밖의 글은 의견으로 남겨 둡니다 (고치거나 다듬지 않습니다)',
        '',
        '게임은 `버그:` · `다듬기:` 로 부를 때만 손댑니다. 말이 없으면 QA 대기로 그대로 둡니다.',
    ].filter((line) => line !== null).join('\n');
}

async function ensureFeedbackIssue(g, existing, isRefine)
{
    if (TOKEN === '')
    {
        console.log(`(GH_TOKEN 없음 — QA 이슈 생략. 본문:)\n${feedbackBody(g)}\n`);
        return null;
    }
    const found = existing.find((i) => i.title.includes(g.id) === true);
    if (found === undefined)
    {
        const created = await gh('POST', '/issues', { title: `🎮 ${g.id} · ${g.title} — 후기`, body: feedbackBody(g), labels: ['후기'] });
        console.log(`후기 이슈 #${created.number}: ${g.id}`);
        existing.push(created);
        return created;
    }
    if (isRefine === true)
    {
        await gh('PATCH', `/issues/${found.number}`, { state: 'open', body: feedbackBody(g) });
        await gh('POST', `/issues/${found.number}/comments`, { body: `v${g.version} 개선판이 올라왔습니다: ${playUrl(g)}\n\n본문의 테스트 체크리스트를 새 판 것으로 바꿨습니다. 바뀐 점은 [QA 문서](${changesLink(g)}) 의 '바뀐 기록'에 있습니다.` });
        found.state = 'open';
    }
    return found;
}

async function closeIfFinal(g, existing)
{
    if (TOKEN === '' || (g.status !== 'promoted' && g.status !== 'archived'))
    {
        return;
    }
    const found = existing.find((i) => i.title.includes(g.id) === true && i.state === 'open');
    if (found === undefined)
    {
        return;
    }
    const text = g.status === 'promoted' ? '승격했습니다 — GameStudio 본 제작으로 넘어갑니다.' : '보관했습니다.';
    await gh('POST', `/issues/${found.number}/comments`, { body: text });
    await gh('PATCH', `/issues/${found.number}`, { state: 'closed', state_reason: g.status === 'promoted' ? 'completed' : 'not_planned' });
    found.state = 'closed';
    console.log(`후기 이슈 #${found.number} 닫음: ${g.id} (${g.status})`);
}

async function closeUsedBrief(g)
{
    const no = briefNo(g);
    if (TOKEN === '' || Number.isInteger(no) === false)
    {
        return;
    }
    const issue = await gh('GET', `/issues/${no}`);
    if (issue.state === 'closed')
    {
        return;
    }
    await gh('POST', `/issues/${no}/comments`, { body: `이 기획으로 만들었습니다: **[${g.title}](${playUrl(g)})**\nQA 는 '🎮 ${g.id}' 이슈에서 해 주세요.` });
    await gh('PATCH', `/issues/${no}`, { state: 'closed', state_reason: 'completed' });
    console.log(`기획 이슈 #${no} 닫음 → ${g.id}`);
}

const [mode, text, link] = process.argv.slice(2);
if (mode === 'fail')
{
    await ntfy({ title: '오늘 게임 실패', message: text ?? '실패', click: link, tags: ['warning'], priority: 4 });
    process.exit(0);
}

const before = (process.env.BEFORE ?? '').trim();
if (before === '')
{
    console.log('BEFORE 가 없다 — 무엇이 바뀌었는지 몰라 알림 생략');
    process.exit(0);
}
const old = /^0+$/.test(before) === true ? [] : gamesAt(before);
const oldById = new Map(old.map((g) => [g.id, g]));
const now = JSON.parse(fs.readFileSync(path.join(ROOT, 'games.json'), 'utf8'));
const existing = await feedbackIssues();

let sent = 0;
for (const g of now)
{
    const prev = oldById.get(g.id);
    const isNew = prev === undefined;
    const isRefine = prev !== undefined && (g.version ?? 1) > (prev.version ?? 1);
    if (isNew === true || isRefine === true)
    {
        const issue = await ensureFeedbackIssue(g, existing, isRefine);
        await closeUsedBrief(g);
        const actions = [{ action: 'view', label: '플레이', url: playUrl(g) }];
        if (issue !== null)
        {
            actions.push({ action: 'view', label: 'QA', url: issue.html_url });
        }
        actions.push({ action: 'view', label: '기획', url: BRIEF_URL });
        await ntfy({
            title: `${isNew === true ? '새 게임' : `개선판 v${g.version}`}: ${g.title}`,
            message: `${g.summary}\n${g.genre}${refLine(g) !== '' ? ` · 참고: ${refLine(g)}` : ''}\nQA 체크리스트가 이슈에 있습니다`,
            click: playUrl(g),
            tags: ['video_game'],
            actions,
        });
        console.log(`알림 보냄: ${g.id} (${isNew === true ? '새 게임' : `v${g.version}`})`);
        ++sent;
    }
    else if (prev !== undefined && prev.status !== g.status && (g.status === 'promoted' || g.status === 'archived'))
    {
        await ntfy({ title: `${STATUS_TEXT[g.status]}: ${g.title}`, message: g.status === 'promoted' ? 'GameStudio 본 제작으로 넘깁니다' : '보관했습니다', click: playUrl(g), tags: [g.status === 'promoted' ? 'trophy' : 'package'] });
        ++sent;
    }
    await closeIfFinal(g, existing);
}
if (sent === 0)
{
    console.log('바뀐 게임 없음 — 알림 생략');
}
