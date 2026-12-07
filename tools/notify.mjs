// 기능 : 폰 알림(ntfy). Actions 가 부른다 — 주제 이름은 저장소 비밀값 NTFY_TOPIC (없으면 아무것도 안 한다)
//   node tools/notify.mjs new                  BEFORE(배포 전 main) 이후 games.json 에 새로 생긴 게임마다 알림
//   node tools/notify.mjs fail "<글>" "<링크>"   검사 실패 알림
//   env: NTFY_TOPIC, BEFORE, PAGE_URL(끝 / 포함)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOPIC = (process.env.NTFY_TOPIC ?? '').trim();
const PAGE_URL = (process.env.PAGE_URL || 'https://wanghyesung.github.io/daily-games/').replace(/\/?$/, '/');

async function send(body)
{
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

if (TOPIC === '')
{
    console.log('NTFY_TOPIC 이 없다 — 알림 생략');
    process.exit(0);
}

const [mode, text, link] = process.argv.slice(2);
if (mode === 'fail')
{
    await send({ title: '오늘 게임 검사 실패', message: text ?? '검사 실패', click: link, tags: ['warning'], priority: 4 });
    console.log('실패 알림 보냄');
    process.exit(0);
}

const before = (process.env.BEFORE ?? '').trim();
if (before === '')
{
    console.log('BEFORE 가 없다 — 무엇이 새것인지 몰라 알림 생략');
    process.exit(0);
}
const old = /^0+$/.test(before) === true ? [] : gamesAt(before);
const oldIds = new Set(old.map((g) => g.id));
const now = JSON.parse(fs.readFileSync(path.join(ROOT, 'games.json'), 'utf8'));
const fresh = now.filter((g) => oldIds.has(g.id) === false);

for (const g of fresh)
{
    const refs = (g.inspiredBy ?? []).map((s) => `${s.name} (${s.score})`).join(', ');
    await send({
        title: `새 게임: ${g.title}`,
        message: `${g.summary}\n${g.genre}${refs !== '' ? ` · 참고: ${refs}` : ''}`,
        click: `${PAGE_URL}games/${g.id}/`,
        tags: ['video_game'],
        actions: [{ action: 'view', label: '플레이', url: `${PAGE_URL}games/${g.id}/` }, { action: 'view', label: '목록', url: PAGE_URL }],
    });
    console.log(`알림 보냄: ${g.id}`);
}
if (fresh.length === 0)
{
    console.log('새 게임 없음 — 알림 생략');
}
