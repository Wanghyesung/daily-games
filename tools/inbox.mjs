// 기능 : 혜성의 GitHub 이슈(기획 · QA)를 inbox/ 파일로 옮긴다 — 클라우드 작업은 네트워크 없이 이 폴더만 읽는다
//   Actions(inbox.yml)가 이슈 · 댓글이 바뀔 때마다 부른다. env: GH_TOKEN, REPO(owner/name), OWNER(혜성 로그인)
//   보안: 공개 저장소라 누구나 이슈를 열 수 있다 → OWNER 가 쓴 글 · 댓글만 옮긴다
//   inbox/briefs/<번호>.md (+ <번호>/ref-N.<ext>)   열린 '기획' 이슈 (옛 '아이디어' 라벨도)
//   inbox/feedback/<게임 id>.md (+ <id>/img-N.<ext>)  QA('후기' 라벨) 이슈: 혜성이 체크한 테스트 · 댓글 · 맨 마지막 판단(버그 · 다듬기 · 승격 · 버림)
//   에셋 이슈는 assets-import.mjs 가 lib/assets/user/ 로 옮긴다
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INBOX = path.join(ROOT, 'inbox');
const TOKEN = process.env.GH_TOKEN ?? '';
const REPO = process.env.REPO ?? 'Wanghyesung/daily-games';
const OWNER = (process.env.OWNER ?? REPO.split('/')[0]).toLowerCase();
const API = `https://api.github.com/repos/${REPO}`;
const IMG_RE = /!\[[^\]]*\]\((https:\/\/[^)\s]+)\)|<img[^>]+src="(https:\/\/[^"]+)"/g;
const DECISION_RE = /^\s*(승격|다듬기|버림|버그)/;
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

async function api(url)
{
    const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json' } });
    if (res.ok === false)
    {
        throw new Error(`GitHub ${res.status} ${url}: ${await res.text()}`);
    }
    return res.json();
}

async function post(url, body)
{
    const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok === false)
    {
        throw new Error(`GitHub ${res.status} POST ${url}: ${await res.text()}`);
    }
    return res.json();
}

// 기획은 하루에 하나, 들어온 순서대로 만든다 — k 번째(0부터) 기획의 제작 날짜(한국 시각 새벽 5시 예약 작업)
const RESERVE_MARK = '제작 예정:';
function runDay(k)
{
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const day = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()));
    day.setUTCDate(day.getUTCDate() + (kst.getUTCHours() >= 5 ? 1 : 0) + k);
    return `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일(${'일월화수목금토'[day.getUTCDay()]})`;
}

async function listAll(url)
{
    const out = [];
    for (let page = 1; page < 20; ++page)
    {
        const items = await api(`${url}${url.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
        out.push(...items);
        if (items.length < 100)
        {
            break;
        }
    }
    return out;
}

// 그림을 받아 로컬 경로로 바꾼다. 공개 저장소 첨부는 토큰 없이 받히고, 안 되면 토큰을 붙여 본다
async function localizeImages(text, dir, prefix)
{
    let out = text;
    let n = 0;
    const saved = [];
    for (const m of [...text.matchAll(IMG_RE)])
    {
        const url = m[1] ?? m[2];
        let res = await fetch(url, { redirect: 'follow' });
        if (res.ok === false)
        {
            res = await fetch(url, { redirect: 'follow', headers: { Authorization: `Bearer ${TOKEN}` } });
        }
        const type = (res.headers.get('content-type') ?? '').split(';')[0];
        if (res.ok === false || EXT[type] === undefined)
        {
            console.log(`  그림을 못 받았다: ${url} (${res.status} ${type})`);
            continue;
        }
        ++n;
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `${prefix}-${n}.${EXT[type]}`);
        fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
        const rel = path.relative(ROOT, file).split(path.sep).join('/');
        saved.push(rel);
        out = out.split(m[0]).join(`![${prefix}-${n}](/${rel})`);
    }
    return { text: out, images: saved };
}

const byOwner = (item) => (item.user?.login ?? '').toLowerCase() === OWNER;
const hasLabel = (issue, name) => (issue.labels ?? []).some((l) => l.name === name);
const stamp = (iso) => iso.replace('T', ' ').slice(0, 16);

for (const sub of ['ideas', 'briefs', 'feedback'])
{
    fs.rmSync(path.join(INBOX, sub), { recursive: true, force: true });
}
for (const sub of ['briefs', 'feedback'])
{
    fs.mkdirSync(path.join(INBOX, sub), { recursive: true });
    fs.writeFileSync(path.join(INBOX, sub, '.gitkeep'), '');
}

const issues = (await listAll(`${API}/issues?state=open`)).filter((i) => i.pull_request === undefined);
let briefCount = 0;
let feedbackCount = 0;
const briefs = [];

for (const issue of issues)
{
    if ((hasLabel(issue, '기획') === true || hasLabel(issue, '아이디어') === true) && byOwner(issue) === true)
    {
        const dir = path.join(INBOX, 'briefs', String(issue.number));
        const body = await localizeImages(issue.body ?? '', dir, 'ref');
        const all = await listAll(issue.comments_url);
        const comments = all.filter(byOwner);
        briefs.push({ issue, reserved: all.some((c) => byOwner(c) === false && (c.body ?? '').includes(RESERVE_MARK)) });
        const lines = [];
        const images = [...body.images];
        for (const c of comments)
        {
            const cb = await localizeImages(c.body ?? '', dir, `c${c.id}`);
            images.push(...cb.images);
            lines.push(`- ${stamp(c.created_at)} — ${cb.text.trim()}`);
        }
        fs.writeFileSync(path.join(INBOX, 'briefs', `${issue.number}.md`),
            `---\nissue: ${issue.number}\ntitle: ${JSON.stringify(issue.title)}\ncreated: ${issue.created_at}\nurl: ${issue.html_url}\nimages: ${JSON.stringify(images)}\n---\n\n` +
            `${body.text.trim()}\n${lines.length > 0 ? `\n## 혜성 댓글\n${lines.join('\n')}\n` : ''}`);
        ++briefCount;
        continue;
    }

    if (hasLabel(issue, '후기') === true)
    {
        const id = /\d{4}-\d{2}-\d{2}-[a-z0-9-]+/.exec(issue.title)?.[0];
        if (id === undefined)
        {
            continue;
        }
        const comments = (await listAll(issue.comments_url)).filter(byOwner);
        // 판단은 혜성 댓글로만 한다 — 체크만 하고 댓글이 없으면 아직 QA 중이다
        if (comments.length === 0)
        {
            continue;
        }
        // 본문의 테스트 체크리스트: 혜성이 체크한 것 = 해 봤고 됐다
        const checks = (issue.body ?? '').split(/\r?\n/).filter((line) => /^\s*- \[[ xX]\] /.test(line)).map((line) => line.trim());
        const checked = checks.filter((line) => /^- \[[xX]\]/.test(line));
        const dir = path.join(INBOX, 'feedback', id);
        const lines = [];
        const images = [];
        for (const c of comments)
        {
            const cb = await localizeImages(c.body ?? '', dir, `img${c.id}`);
            images.push(...cb.images);
            lines.push(`- ${stamp(c.created_at)} — ${cb.text.trim()}`);
        }
        // updated 는 혜성 댓글 시각만 본다 — 봇 댓글 · 라벨 · 닫기로 이슈 시각이 바뀌어도 같은 QA 를 다시 처리하지 않게
        const last = comments[comments.length - 1];
        const decision = DECISION_RE.exec(last.body ?? '')?.[1] ?? '의견';
        fs.writeFileSync(path.join(INBOX, 'feedback', `${id}.md`),
            `---\ngame: ${id}\nissue: ${issue.number}\ndecision: ${decision}\nupdated: ${last.updated_at}\nurl: ${issue.html_url}\nimages: ${JSON.stringify(images)}\n---\n\n` +
            (checks.length > 0 ? `## 테스트 체크 (${checked.length}/${checks.length} — 체크 = 해 봤고 됐다, 빈 칸 = 안 해 봤거나 안 됐다)\n${checks.join('\n')}\n\n` : '') +
            `## 혜성 댓글 (오래된 순)\n${lines.join('\n')}\n`);
        ++feedbackCount;
    }
}

// 새 기획 이슈에 제작 날짜를 한 번 단다 (앞에 기다리는 기획 수만큼 뒤로). 기획이 오늘 할 일 중 맨 앞이라 날짜가 정해진다
briefs.sort((a, b) => a.issue.number - b.issue.number);
for (const [k, { issue, reserved }] of briefs.entries())
{
    if (reserved === true || process.env.GITHUB_ACTIONS !== 'true')
    {
        continue;
    }
    await post(`${API}/issues/${issue.number}/comments`, {
        body: `📅 **${RESERVE_MARK} ${runDay(k)} 새벽 5시** — 아침 8시 전에 [쇼룸](https://wanghyesung.github.io/daily-games/)에 올라옵니다.\n` +
            `${k === 0 ? '바로 다음 차례입니다.' : `앞에 기다리는 기획이 ${k}개 있습니다.`} 그 전에 본문을 고치면 고친 내용으로 만듭니다.`,
    });
    console.log(`기획 #${issue.number} 예약: ${runDay(k)}`);
}

console.log(`inbox: 기획 ${briefCount}개 · QA ${feedbackCount}개`);
