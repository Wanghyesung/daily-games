// 기능 : 혜성의 GitHub 이슈(아이디어 · 후기)를 inbox/ 파일로 옮긴다 — 클라우드 작업은 네트워크 없이 이 폴더만 읽는다
//   Actions(inbox.yml)가 이슈 · 댓글이 바뀔 때마다 부른다. env: GH_TOKEN, REPO(owner/name), OWNER(혜성 로그인)
//   보안: 공개 저장소라 누구나 이슈를 열 수 있다 → OWNER 가 쓴 글 · 댓글만 옮긴다
//   inbox/ideas/<번호>.md (+ <번호>/ref-N.<ext>)   열린 '아이디어' 이슈
//   inbox/feedback/<게임 id>.md (+ <id>/img-N.<ext>)  '후기' 이슈의 혜성 댓글, 맨 마지막 판단(승격 · 다듬기 · 버림)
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
const DECISION_RE = /^\s*(승격|다듬기|버림)/;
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

fs.rmSync(path.join(INBOX, 'ideas'), { recursive: true, force: true });
fs.rmSync(path.join(INBOX, 'feedback'), { recursive: true, force: true });
for (const sub of ['ideas', 'feedback'])
{
    fs.mkdirSync(path.join(INBOX, sub), { recursive: true });
    fs.writeFileSync(path.join(INBOX, sub, '.gitkeep'), '');
}

const issues = (await listAll(`${API}/issues?state=open`)).filter((i) => i.pull_request === undefined);
let ideaCount = 0;
let feedbackCount = 0;

for (const issue of issues)
{
    if (hasLabel(issue, '아이디어') === true && byOwner(issue) === true)
    {
        const dir = path.join(INBOX, 'ideas', String(issue.number));
        const body = await localizeImages(issue.body ?? '', dir, 'ref');
        const comments = (await listAll(issue.comments_url)).filter(byOwner);
        const lines = [];
        const images = [...body.images];
        for (const c of comments)
        {
            const cb = await localizeImages(c.body ?? '', dir, `c${c.id}`);
            images.push(...cb.images);
            lines.push(`- ${stamp(c.created_at)} — ${cb.text.trim()}`);
        }
        fs.writeFileSync(path.join(INBOX, 'ideas', `${issue.number}.md`),
            `---\nissue: ${issue.number}\ntitle: ${JSON.stringify(issue.title)}\ncreated: ${issue.created_at}\nurl: ${issue.html_url}\nimages: ${JSON.stringify(images)}\n---\n\n` +
            `${body.text.trim()}\n${lines.length > 0 ? `\n## 혜성 댓글\n${lines.join('\n')}\n` : ''}`);
        ++ideaCount;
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
        if (comments.length === 0)
        {
            continue;
        }
        const dir = path.join(INBOX, 'feedback', id);
        const lines = [];
        const images = [];
        for (const c of comments)
        {
            const cb = await localizeImages(c.body ?? '', dir, `img${c.id}`);
            images.push(...cb.images);
            lines.push(`- ${stamp(c.created_at)} — ${cb.text.trim()}`);
        }
        const last = comments[comments.length - 1].body ?? '';
        const decision = DECISION_RE.exec(last)?.[1] ?? '의견';
        fs.writeFileSync(path.join(INBOX, 'feedback', `${id}.md`),
            `---\ngame: ${id}\nissue: ${issue.number}\ndecision: ${decision}\nupdated: ${comments[comments.length - 1].updated_at}\nurl: ${issue.html_url}\nimages: ${JSON.stringify(images)}\n---\n\n` +
            `## 혜성 댓글 (오래된 순)\n${lines.join('\n')}\n`);
        ++feedbackCount;
    }
}

console.log(`inbox: 아이디어 ${ideaCount}개 · 후기 ${feedbackCount}개`);
