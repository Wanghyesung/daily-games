// 기능 : 혜성의 '에셋' 이슈(첨부 zip · 그림)를 lib/assets/user/<묶음>/ 으로 옮긴다 — 아침 제작이 혜성 에셋을 먼저 쓴다
//   node tools/assets-import.mjs         열린 에셋 이슈를 받아 넣는다 (Actions inbox.yml, 그 뒤 assets-index.mjs)
//   node tools/assets-import.mjs close   받아 넣은 이슈에 결과를 달고 닫는다 — 커밋 · push 뒤에 부른다
//   env: GH_TOKEN, REPO(owner/name), OWNER(혜성 로그인)
//   보안: 공개 저장소라 누구나 이슈를 열 수 있다 → OWNER 가 연 이슈만 받는다. 압축은 쓸 수 있는 확장자만 꺼내고 경로를 막는다
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USER_DIR = path.join(ROOT, 'lib', 'assets', 'user');
const TOKEN = process.env.GH_TOKEN ?? '';
const REPO = process.env.REPO ?? 'Wanghyesung/daily-games';
const OWNER = (process.env.OWNER ?? REPO.split('/')[0]).toLowerCase();
const API = `https://api.github.com/repos/${REPO}`;
const LABEL = '에셋';
const USABLE = new Set(['.glb', '.gltf', '.bin', '.png', '.jpg', '.jpeg', '.webp', '.ogg', '.mp3', '.wav', '.txt', '.md']);
const IMAGE_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
const MAX_PACK_BYTES = 60 * 1024 * 1024;
const FILE_RE = /https:\/\/github\.com\/(?:user-attachments\/files\/\d+|[\w.-]+\/[\w.-]+\/files\/\d+)\/[^\s)"'<>\]]+/g;
const IMAGE_RE = /https:\/\/github\.com\/user-attachments\/assets\/[0-9a-f-]+|https:\/\/(?:user-images|private-user-images)\.githubusercontent\.com\/[^\s)"'<>\]]+/g;

async function api(method, url, body)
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

async function openAssetIssues()
{
    const items = await api('GET', `/issues?state=open&labels=${encodeURIComponent(LABEL)}&per_page=100`);
    return items.filter((i) => i.pull_request === undefined && (i.user?.login ?? '').toLowerCase() === OWNER);
}

// 이슈 양식 본문: '### 칸 이름' 다음 줄들이 값. 비운 칸은 '_No response_'
function formFields(body)
{
    const out = {};
    let key = null;
    for (const line of (body ?? '').split(/\r?\n/))
    {
        const head = /^###\s+(.+)$/.exec(line);
        if (head !== null)
        {
            key = head[1].trim();
            out[key] = '';
            continue;
        }
        if (key !== null)
        {
            out[key] += `${line}\n`;
        }
    }
    for (const k of Object.keys(out))
    {
        out[k] = out[k].trim() === '_No response_' ? '' : out[k].trim();
    }
    return out;
}

const field = (fields, word) => Object.entries(fields).find(([k]) => k.includes(word))?.[1] ?? '';
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

async function download(url)
{
    let res = await fetch(url, { redirect: 'follow' });
    if (res.ok === false)
    {
        res = await fetch(url, { redirect: 'follow', headers: { Authorization: `Bearer ${TOKEN}` } });
    }
    if (res.ok === false)
    {
        throw new Error(`${res.status} ${url}`);
    }
    return { type: (res.headers.get('content-type') ?? '').split(';')[0], data: Buffer.from(await res.arrayBuffer()) };
}

function walk(dir)
{
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() === true ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

function unzip(zipFile, outDir)
{
    try
    {
        execFileSync('unzip', ['-qq', '-o', zipFile, '-d', outDir], { stdio: 'pipe' });
    }
    catch
    {
        execFileSync('tar', ['-xf', zipFile, '-C', outDir], { stdio: 'pipe' });   // unzip 이 없는 곳(Windows)
    }
}

// 압축을 푼 파일들 → 묶음 폴더. 모두 한 폴더 아래면 그 폴더를 벗긴다. 쓸 수 없는 파일은 이름만 남긴다
function copyUsable(fromDir, packDir, report)
{
    const files = walk(fromDir).map((f) => path.relative(fromDir, f).split(path.sep).join('/'))
        .filter((rel) => rel.startsWith('__MACOSX/') === false && path.basename(rel).startsWith('.') === false);
    const tops = new Set(files.map((rel) => rel.split('/')[0]));
    const strip = tops.size === 1 && files.every((rel) => rel.includes('/')) ? `${[...tops][0]}/` : '';
    for (const rel of files)
    {
        const target = rel.slice(strip.length);
        if (target.split('/').some((seg) => seg === '..' || seg === '') || path.isAbsolute(target) === true)
        {
            report.skipped.push(rel);
            continue;
        }
        if (USABLE.has(path.extname(target).toLowerCase()) === false)
        {
            report.skipped.push(rel);
            continue;
        }
        const dest = path.join(packDir, ...target.split('/'));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(path.join(fromDir, ...rel.split('/')), dest);
        report.files.push(target);
    }
}

function packFor(issue, fields)
{
    const base = slugify(field(fields, '묶음')) || `issue-${issue.number}`;
    for (let n = 1; n < 50; ++n)
    {
        const slug = n === 1 ? base : `${base}-${n}`;
        const info = path.join(USER_DIR, slug, 'info.md');
        if (fs.existsSync(info) === false || fs.readFileSync(info, 'utf8').includes(`이슈: #${issue.number} `) === true)
        {
            return slug;
        }
    }
    return `issue-${issue.number}`;
}

async function importIssue(issue)
{
    const fields = formFields(issue.body);
    const slug = packFor(issue, fields);
    const packDir = path.join(USER_DIR, slug);
    const stampFile = path.join(packDir, 'info.md');
    if (fs.existsSync(stampFile) === true && fs.readFileSync(stampFile, 'utf8').includes(`수정: ${issue.updated_at}`) === true)
    {
        console.log(`#${issue.number} → user/${slug} 그대로`);
        return;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'asset-'));
    const report = { files: [], skipped: [], failed: [] };
    const body = issue.body ?? '';
    let imageNo = 0;
    for (const url of [...new Set(body.match(FILE_RE) ?? [])])
    {
        const name = decodeURIComponent(url.split('/').pop());
        try
        {
            const { data } = await download(url);
            if (name.toLowerCase().endsWith('.zip') === true)
            {
                const zip = path.join(tmp, `in-${report.files.length}.zip`);
                const out = fs.mkdtempSync(path.join(tmp, 'x-'));
                fs.writeFileSync(zip, data);
                unzip(zip, out);
                copyUsable(out, packDir, report);
            }
            else if (USABLE.has(path.extname(name).toLowerCase()) === true)
            {
                fs.mkdirSync(packDir, { recursive: true });
                fs.writeFileSync(path.join(packDir, path.basename(name)), data);
                report.files.push(path.basename(name));
            }
            else
            {
                report.skipped.push(name);
            }
        }
        catch (e)
        {
            report.failed.push(`${name} (${e.message.split('\n')[0]})`);
        }
    }
    for (const url of [...new Set(body.match(IMAGE_RE) ?? [])])
    {
        try
        {
            const { type, data } = await download(url);
            if (IMAGE_EXT[type] === undefined)
            {
                report.skipped.push(`${url} (${type})`);
                continue;
            }
            fs.mkdirSync(packDir, { recursive: true });
            const name = `img-${++imageNo}${IMAGE_EXT[type]}`;
            fs.writeFileSync(path.join(packDir, name), data);
            report.files.push(name);
        }
        catch (e)
        {
            report.failed.push(`그림 (${e.message.split('\n')[0]})`);
        }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    if (report.files.length === 0)
    {
        console.log(`#${issue.number}: 쓸 수 있는 파일이 없다 — 못 씀 ${report.skipped.length} · 실패 ${report.failed.length}`);
        return;
    }
    const bytes = walk(packDir).reduce((sum, f) => sum + fs.statSync(f).size, 0);
    if (bytes > MAX_PACK_BYTES)
    {
        fs.rmSync(packDir, { recursive: true, force: true });
        console.log(`#${issue.number}: ${(bytes / 1048576).toFixed(1)}MB — 묶음 하나 ${MAX_PACK_BYTES / 1048576}MB 를 넘어 받지 않았다`);
        return;
    }
    const what = field(fields, '무엇') || issue.title.replace(/^에셋:\s*/, '');
    fs.writeFileSync(stampFile, [
        `# ${slug}`,
        what.split('\n')[0],
        '',
        `- 출처 · 라이선스: ${field(fields, '출처') || '혜성씨 제공'}`,
        `- 쓰는 법: ${field(fields, '쓰는') || '-'}`,
        `- 이슈: #${issue.number} (${issue.html_url})`,
        `- 수정: ${issue.updated_at}`,
        `- 파일 ${report.files.length}개 · ${(bytes / 1048576).toFixed(2)}MB`,
        report.skipped.length > 0 ? `- 못 쓴 파일(확장자): ${report.skipped.join(', ')}` : '',
        report.failed.length > 0 ? `- 못 받은 파일: ${report.failed.join(', ')}` : '',
    ].filter((line) => line !== '').join('\n') + '\n');
    console.log(`#${issue.number} → user/${slug}: ${report.files.length}개 (못 씀 ${report.skipped.length} · 실패 ${report.failed.length})`);
}

async function closeImported(issue)
{
    for (const ent of fs.existsSync(USER_DIR) === true ? fs.readdirSync(USER_DIR, { withFileTypes: true }) : [])
    {
        const info = path.join(USER_DIR, ent.name, 'info.md');
        if (ent.isDirectory() === false || fs.existsSync(info) === false)
        {
            continue;
        }
        const text = fs.readFileSync(info, 'utf8');
        if (text.includes(`이슈: #${issue.number} `) === false)
        {
            continue;
        }
        const notes = text.split('\n').filter((line) => /^- (파일|못 쓴|못 받은)/.test(line)).join('\n');
        await api('POST', `/issues/${issue.number}/comments`, { body: `\`lib/assets/user/${ent.name}/\` 에 넣었습니다. 다음 아침 제작부터 씁니다.\n${notes}\n\n목록: https://github.com/${REPO}/blob/main/lib/assets/user/${ent.name}/LIST.md
리소스 페이지: https://wanghyesung.github.io/daily-games/resources.html (배포 뒤 1~2분)\n파일을 바꾸려면 이 이슈를 다시 열고 본문을 고치세요.` });
        await api('PATCH', `/issues/${issue.number}`, { state: 'closed', state_reason: 'completed' });
        console.log(`#${issue.number} 닫음 → user/${ent.name}`);
        return;
    }
}

const issues = await openAssetIssues();
for (const issue of issues)
{
    if (process.argv[2] === 'close')
    {
        await closeImported(issue);
    }
    else
    {
        await importIssue(issue);
    }
}
console.log(`에셋 이슈 ${issues.length}개 ${process.argv[2] === 'close' ? '닫기 확인' : '받기'} 끝`);
