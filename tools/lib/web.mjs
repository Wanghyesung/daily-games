// 기능 : smoke · play 가 같이 쓰는 것 — 정적 서버, 브라우저 띄우기(설치된 브라우저로 대신하기), 화면 색 세기, 문제 모으기
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// 대상은 PC 가로 하나 — 게임은 1280×720 을 기준으로 그린다
export const VIEWS = {
    pc: { viewport: { width: 1280, height: 720 } },
};
const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
    '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.md': 'text/markdown; charset=utf-8',
    '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.csv': 'text/csv; charset=utf-8',
};
// 헤드리스에서도 WebGL(three.js)이 돌게 소프트웨어 GL(SwiftShader)을 쓴다 — 로컬 · 클라우드 · Actions 가 같은 그림을 낸다
const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export function readGames()
{
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'games.json'), 'utf8'));
}

export function serve()
{
    const server = http.createServer((req, res) =>
    {
        const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let file = path.normalize(path.join(ROOT, urlPath));
        if (file.startsWith(ROOT) === false)
        {
            res.writeHead(403).end();
            return;
        }
        if (fs.existsSync(file) === true && fs.statSync(file).isDirectory() === true)
        {
            file = path.join(file, 'index.html');
        }
        if (fs.existsSync(file) === false)
        {
            res.writeHead(404).end('not found');
            return;
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// playwright 버전과 설치된 브라우저 버전이 다를 때(클라우드 등) 이미 깔린 chromium 중 가장 새것을 쓴다
function findInstalledChromium()
{
    const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, '/opt/pw-browsers', path.join(os.homedir(), '.cache', 'ms-playwright')].filter(Boolean);
    const found = [];
    for (const root of roots)
    {
        if (fs.existsSync(root) === false)
        {
            continue;
        }
        for (const name of fs.readdirSync(root))
        {
            const m = /^(chromium_headless_shell|chromium)-(\d+)$/.exec(name);
            if (m === null)
            {
                continue;
            }
            const exes = m[1] === 'chromium'
                ? ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-win/chrome.exe', 'chrome-win64/chrome.exe']
                : ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell', 'chrome-headless-shell-win64/chrome-headless-shell.exe'];
            for (const exe of exes)
            {
                const full = path.join(root, name, exe);
                if (fs.existsSync(full) === true)
                {
                    found.push({ rev: Number(m[2]), full });
                }
            }
        }
    }
    for (const sys of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'])
    {
        if (fs.existsSync(sys) === true)
        {
            found.push({ rev: 0, full: sys });
        }
    }
    found.sort((a, b) => b.rev - a.rev);
    return found[0]?.full;
}

export async function launchBrowser()
{
    const channel = process.env.SMOKE_CHANNEL || undefined;
    try
    {
        return await chromium.launch({ channel, args: GL_ARGS });
    }
    catch (e)
    {
        const exe = channel === undefined ? findInstalledChromium() : undefined;
        if (exe === undefined)
        {
            throw e;
        }
        console.log(`(playwright 기본 브라우저가 없어 설치된 ${exe} 로 돈다)`);
        return chromium.launch({ executablePath: exe, args: GL_ARGS });
    }
}

// 스크린샷의 색 가짓수(대략, 64 까지). 1~2 면 빈 화면. WebGL · Canvas · DOM 모두 같은 기준
export function screenColors(page, png)
{
    return page.evaluate(async (b64) =>
    {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = 160;
        c.height = Math.max(1, Math.round((img.height * 160) / img.width));
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const set = new Set();
        for (let i = 0; i < d.length && set.size < 64; i += 4)
        {
            set.add(((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3));
        }
        return set.size;
    }, png.toString('base64'));
}

// 페이지에서 생기는 문제(에러 · 외부 요청 · 404)를 모은다
export function watchProblems(page, base)
{
    const problems = [];
    page.on('pageerror', (e) => problems.push(`JS 에러: ${e.message}`));
    page.on('console', (m) =>
    {
        // 'Failed to load resource' 는 아래 response 가 주소와 함께 잡는다
        if (m.type() === 'error' && m.text().startsWith('Failed to load resource') === false)
        {
            problems.push(`콘솔 에러: ${m.text()}`);
        }
    });
    page.on('request', (r) =>
    {
        const url = r.url();
        if (url.startsWith(base) === false && url.startsWith('data:') === false && url.startsWith('blob:') === false)
        {
            problems.push(`외부 요청: ${url}`);
        }
    });
    page.on('response', (r) =>
    {
        if (r.status() >= 400 && r.url().endsWith('/favicon.ico') === false)
        {
            problems.push(`${r.status()}: ${r.url().replace(base, '')}`);
        }
    });
    return problems;
}

// window.__game.state() — 없으면 null
export function gameState(page)
{
    return page.evaluate(() =>
    {
        try
        {
            return typeof window.__game?.state === 'function' ? window.__game.state() : null;
        }
        catch (e)
        {
            return { error: String(e) };
        }
    });
}

// 2026-12-08 부터 만든 게임은 팀 체계(테스트 고리 · 팀 파일)를 지켜야 한다
export const TEAM_SINCE = '2026-12-08';
