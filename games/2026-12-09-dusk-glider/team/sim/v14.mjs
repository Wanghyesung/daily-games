// 기능 : design v1.4 '밸런스 목표' 대조 — v13.mjs 표(같은 열) + 구간 1 더 보기(머문 시간 · 착지 수 · 뜬 속력) + 줄 완성 · 잘하는 사람 이륙 속력 · 각도
// 쓰기: node team/sim/v14.mjs ['{"zones":{"0":{"maxSpeed":24}}}'] [seeds=30]   (BOTS=dots,goodHuman 로 골라 돌리기)
//       seed = 1000 + 37·i (v13 · run.mjs 와 같다). balance.md 'v1.4 시뮬' 표는 이 출력이다.
//       --takeoff : 잘하는 사람이 줄 놓인 마루(±6 m)에서 뜬 속력 · 각도(뜬 방향 − 마루 경사) 분포만 찍는다 (R10 v1.4 손잡이 근거)
import { DATA } from '../../data.js';
import { playOne } from './bots.mjs';
import { patch } from './tune.mjs';
import { summarize, report, first10 } from './v13.mjs';
import { groundSlope } from '../../src/core/game.js';

const q = (arr, p) => { if (!arr.length) return NaN; const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * (a.length - 1) + 0.5))]; };
const sum = (a) => a.reduce((x, y) => x + y, 0);
const pc = (x) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '-');

export const V14_BOTS = ['dots', 'dotsSlow', 'goodHuman', 'newbieHuman', 'holdair', 'newbie', 'screen', 'good', 'idle', 'hold'];

// 한 판 + 더 세기 (onStep 은 읽기만 — 판은 playOne 그대로)
export function playOne14(D, seed, bot)
{
    const x = { z1End: null, z1TakeSp: [], z1LandSp: [], lineGot: new Map(), take: [] };
    const g = playOne(D, seed, bot, {
        onStep(s, ev)
        {
            if (x.z1End === null && s.zone >= 2) x.z1End = s.t;
            for (const e of ev)
            {
                if (e.type === 'takeoff')
                {
                    if (s.zone === 1) x.z1TakeSp.push(e.speed);
                    // 가까운 줄 마루(±6 m)에서 뜬 것: 속력 · 각도(뜬 방향 − 마루 경사, 도)
                    const near = s.dust.find((d) => Math.abs(d.peakX - s.x) <= 6);
                    if (near) x.take.push({ zone: s.zone, sp: e.speed, rel: (Math.atan2(s.vy, s.vx) - Math.atan(groundSlope(s, near.peakX))) * 180 / Math.PI, dx: s.x - near.peakX });
                }
                if (e.type === 'dust') x.lineGot.set(e.line, Math.max(x.lineGot.get(e.line) ?? 0, e.got) + 0 * e.of);
            }
        },
    });
    if (x.z1End === null) x.z1End = g.time;
    return { ...g, z1Time: x.z1End, z1TakeSp: x.z1TakeSp, linesTouched: x.lineGot.size, take: x.take };
}

export function runV14(D, n = 30, bots = V14_BOTS)
{
    const out = {}, extra = {};
    for (const b of bots)
    {
        const games = [];
        for (let i = 0; i < n; ++i) games.push(playOne14(D, 1000 + i * 37, b));
        out[b] = summarize(games);
        const sp = games.flatMap((g) => g.z1TakeSp);
        extra[b] = {
            z1Time: q(games.map((g) => g.z1Time), 0.5), z1Lands: sum(games.map((g) => g.z1Land)) / n,
            z1Sp: [q(sp, 0.1), q(sp, 0.5), q(sp, 0.9)], z1Take: sum(games.map((g) => g.z1Take)) / n,
            touched: sum(games.map((g) => g.linesTouched)) / n, take: games.flatMap((g) => g.take),
        };
    }
    return { out, extra };
}

export function report14(D, out, extra, f10)
{
    const L = ['| 봇 | 구간 1 머문 시간 중앙 | 구간 1 이륙 · 착지 /판 | 구간 1 뜬 속력 p10 · 중앙 · p90 (m/s) | 건드린 줄 · 줄 완성 /판 |', '|---|---|---|---|---|'];
    for (const [b, e] of Object.entries(extra)) L.push(`| ${b} | ${Math.round(e.z1Time)}s | ${e.z1Take.toFixed(1)} · ${e.z1Lands.toFixed(1)} | ${e.z1Sp.map((v) => (Number.isFinite(v) ? v.toFixed(1) : '-')).join(' · ')} | ${e.touched.toFixed(1)} · ${out[b].lines.toFixed(2)} |`);
    const d = out.dots, nb = out.newbieHuman, g = out.goodHuman;
    const C = [];
    const chk = (name, val, ok) => C.push(`| ${name} | ${val} | ${ok} |`);
    if (d) chk('① 예고 점: 쿵 ≤ 25%', pc(d.thud), d.thud <= 0.25 ? '맞음' : '**못 맞춤**');
    if (d) chk('② 예고 점: 구간 1 쿵 ≤ 20% (받아들임 ≤ 25%)', pc(d.z1Thud), d.z1Thud <= 0.2 ? '맞음' : d.z1Thud <= 0.25 ? '받아들임' : '**못 맞춤**');
    if (nb) chk('② 처음: 구간 1 쿵 ≤ 35% (받아들임 ≤ 40%)', pc(nb.z1Thud), nb.z1Thud <= 0.35 ? '맞음' : nb.z1Thud <= 0.4 ? '받아들임' : '**못 맞춤**');
    if (d) chk('③ 예고 점: 구간 1 막힌 이륙 ≤ 10% (받아들임 ≤ 15%)', pc(d.z1Blocked), d.z1Blocked <= 0.1 ? '맞음' : d.z1Blocked <= 0.15 ? '받아들임' : '**못 맞춤**');
    if (g) chk('잘하는 사람: 줄 완성 ≥ 0.5회/판', g.lines.toFixed(2), g.lines >= 0.5 ? '맞음' : '**못 맞춤**');
    if (extra.dots) chk('(참고) 예고 점: 구간 1 이륙 · 착지 /판', `${extra.dots.z1Take.toFixed(1)} · ${extra.dots.z1Lands.toFixed(1)}`, '-');
    const base = report(out, f10).replace('| 목표 (design v1.3) | 결과 | |\n|---|---|---|\n', `| 목표 (design v1.3 그대로 + v1.4) | 결과 | |\n|---|---|---|\n${C.join('\n')}\n`);
    return base + '\n\n' + L.join('\n');
}

export function takeoffTable(D, extra)
{
    const L = ['| 봇 · 구간 | 줄 마루에서 뜬 수 | 속력 p25 · 중앙 · p75 (m/s) | 각도(뜬 방향 − 마루 경사) p25 · 중앙 · p75 (도) | 마루에서 뗀 자리 dx 중앙 (m) |', '|---|---|---|---|---|'];
    for (const [b, e] of Object.entries(extra))
    {
        const groups = { '2': [], '3': [], '4': [], '5-6': [], '7+': [] };
        for (const t of e.take) { const k = t.zone <= 4 ? String(t.zone) : t.zone <= 6 ? '5-6' : '7+'; if (groups[k]) groups[k].push(t); }
        for (const [k, a] of Object.entries(groups))
        {
            if (!a.length) continue;
            const sp = a.map((t) => t.sp), rel = a.map((t) => t.rel), dx = a.map((t) => t.dx);
            L.push(`| ${b} · ${k} | ${a.length} | ${[0.25, 0.5, 0.75].map((p) => q(sp, p).toFixed(1)).join(' · ')} | ${[0.25, 0.5, 0.75].map((p) => q(rel, p).toFixed(1)).join(' · ')} | ${q(dx, 0.5).toFixed(1)} |`);
        }
    }
    return L.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const args = process.argv.slice(2);
    const ti = args.indexOf('--takeoff');
    if (ti >= 0) args.splice(ti, 1);
    const D = patch(DATA, JSON.parse(args[0] ?? '{}'));
    const n = Number(args[1] ?? 30);
    const bots = process.env.BOTS ? process.env.BOTS.split(',') : (ti >= 0 ? ['goodHuman', 'dots'] : V14_BOTS);
    const t0 = Date.now();
    const { out, extra } = runV14(D, n, bots);
    if (ti >= 0) console.log(takeoffTable(D, extra));
    else console.log(report14(D, out, extra, first10(D, 30)));
    console.log(`\n(seed ${n}개, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
}
