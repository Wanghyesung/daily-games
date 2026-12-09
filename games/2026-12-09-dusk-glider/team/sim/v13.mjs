// 기능 : design v1.3 '밸런스 목표' 대조 — 플레이테스터의 사람 봇(bots.mjs HUMANS) + 참고 봇을 돌려 사람 표 · 목표 대조를 찍는다
// 쓰기: node team/sim/v13.mjs ['{"diveMul":5}'] [seeds=30]   (data.js 를 안 고치고 바꿔 보기 — tune.mjs 의 patch 모양)
//       seed = 1000 + 37·i (run.mjs 와 같다). balance.md 'v1.3 시뮬' 표는 이 출력이다.
import { DATA } from '../../data.js';
import { playOne } from './bots.mjs';
import { patch } from './tune.mjs';
import { createGame, step } from '../../src/core/game.js';

const q = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * (a.length - 1) + 0.5))]; };
const sum = (a) => a.reduce((x, y) => x + y, 0);
const mean = (a) => sum(a) / Math.max(1, a.length);
const pc = (x) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '-');
const mm = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

export const V13_BOTS = ['dots', 'dotsSlow', 'goodHuman', 'newbieHuman', 'holdair', 'newbie', 'screen', 'good', 'idle', 'hold'];
const LABEL = { dots: '예고 점 사람 0.2초 · 10% (기준)', dotsSlow: '예고 점 느림 0.3초 · 15%', goodHuman: '잘하는 사람 0.12초 · 3%', newbieHuman: '처음 하는 사람 0.25초 · 15%', holdair: '공중 늘 누름 0.2초', newbie: '1초 박자', screen: '화면 봇 0.15초 (v1.1 기준)', good: '잘함 (계산, 지연 없음)', idle: '안 누름', hold: '계속 누름' };

export function summarize(games)
{
    const T = games.map((g) => g.time);
    const lands = sum(games.map((g) => g.lands)) || 1;
    const thuds = sum(games.map((g) => g.thud));
    const zones = games.map((g) => g.zone);
    return {
        n: games.length, timeMed: q(T, 0.5), timeP10: q(T, 0.1), timeP90: q(T, 0.9), under1: games.filter((g) => g.time < 60).length / games.length,
        zoneMed: q(zones, 0.5), zoneMin: Math.min(...zones), zoneMax: Math.max(...zones), end3: zones.filter((z) => z <= 3).length / zones.length,
        zoneHist: Object.entries(zones.reduce((h, z) => ((h[z] = (h[z] ?? 0) + 1), h), {})).map(([z, c]) => `${z}:${c}`).join(' '),
        score: mean(games.map((g) => g.score)), scoreMed: q(games.map((g) => g.score), 0.5),
        perfect: sum(games.map((g) => g.perfect)) / lands, thud: thuds / lands,
        z1Thud: sum(games.map((g) => g.z1Thud)) / Math.max(1, sum(games.map((g) => g.z1Land))),
        blockedOfThud: sum(games.map((g) => g.blockedThud)) / Math.max(1, thuds),
        z1Blocked: sum(games.map((g) => g.z1Blocked)) / Math.max(1, sum(games.map((g) => g.z1Take))),
        z5Perf: sum(games.map((g) => g.z5Perf)) / Math.max(1, sum(games.map((g) => g.z5Land))), z5Land: sum(games.map((g) => g.z5Land)),
        feverAny: games.filter((g) => g.fever > 0).length / games.length, fever: mean(games.map((g) => g.fever)),
        dust: mean(games.map((g) => g.dust)), lines: mean(games.map((g) => g.dustLines)),
        earnMed: q(games.map((g) => g.fevTime + g.lineTime), 0.5), fevTime: mean(games.map((g) => g.fevTime)), lineTime: mean(games.map((g) => g.lineTime)),
        timedOut: games.filter((g) => g.timedOut).length,
    };
}

export function runV13(D, n = 30, bots = V13_BOTS)
{
    const out = {};
    for (const b of bots)
    {
        const games = [];
        for (let i = 0; i < n; ++i) games.push(playOne(D, 1000 + i * 37, b));
        out[b] = summarize(games);
    }
    return out;
}

// 첫 10초: 1초 박자가 10초 안에 뜨는 판 비율
export function first10(D, n = 30)
{
    let ok = 0;
    for (let i = 0; i < n; ++i)
    {
        const s = createGame(1000 + i * 37, D);
        let up = false;
        while (s.t < 10 && !up) for (const e of step(s, 1 / 60, { press: (s.t % 2) < 1 })) if (e.type === 'takeoff') up = true;
        if (up) ok++;
    }
    return ok / n;
}

export function report(res, f10)
{
    const L = [
        '| 봇 | 판 | 길이 중앙 | p10 / p90 | 구간 중앙 (최소~최대) · 분포 | 점수 평균 | 완벽 / 쿵 | 구간 1 쿵 | 막힌 쿵 / 쿵 | 구간 1 막힌 이륙 | 구간 5 완벽 | 불씨 1회+ 판 | 별가루 · 줄 완성 /판 | 번 해 중앙 (불씨 완벽 + 줄) | 15분 넘김 |',
        '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
    ];
    for (const [b, r] of Object.entries(res))
    {
        L.push(`| ${LABEL[b] ?? b} | ${r.n} | ${mm(r.timeMed)} (${Math.round(r.timeMed)}s) | ${Math.round(r.timeP10)} / ${Math.round(r.timeP90)}s | ${r.zoneMed} (${r.zoneMin}~${r.zoneMax}) · ${r.zoneHist} | ${Math.round(r.score)} | ${pc(r.perfect)} / ${pc(r.thud)} | ${pc(r.z1Thud)} | ${pc(r.blockedOfThud)} | ${pc(r.z1Blocked)} | ${r.z5Land ? pc(r.z5Perf) : '-'} | ${pc(r.feverAny)} | ${r.dust.toFixed(1)} · ${r.lines.toFixed(1)} | ${r.earnMed.toFixed(0)}s (${r.fevTime.toFixed(0)} + ${r.lineTime.toFixed(0)}) | ${r.timedOut} |`);
    }
    const d = res.dots, sl = res.dotsSlow, g = res.goodHuman, nb = res.newbieHuman, ha = res.holdair, gd = res.good;
    const C = [];
    const chk = (name, val, ok) => C.push(`| ${name} | ${val} | ${ok ? '맞음' : '**못 맞춤**'} |`);
    if (d)
    {
        chk('예고 점: 판 길이 2.5~3.5분', mm(d.timeMed), d.timeMed >= 150 && d.timeMed <= 210);
        chk('예고 점: 구간 중앙 ≥ 5', d.zoneMed, d.zoneMed >= 5);
        chk('예고 점: 쿵 ≤ 25%', pc(d.thud), d.thud <= 0.25);
        chk('예고 점: 완벽 ≥ 25%', pc(d.perfect), d.perfect >= 0.25);
        chk('예고 점: 불씨 1회+ 판 ≥ 70%', pc(d.feverAny), d.feverAny >= 0.7);
        chk('예고 점: 별가루 ≥ 3개/판', d.dust.toFixed(1), d.dust >= 3);
        chk('예고 점: 구간 1 쿵 ≤ 20%', pc(d.z1Thud), d.z1Thud <= 0.2);
        chk('예고 점: 막힌 쿵 ≤ 25% (쿵 대비)', pc(d.blockedOfThud), d.blockedOfThud <= 0.25);
        chk('예고 점: 구간 1 막힌 이륙 ≤ 10% (이륙 대비)', pc(d.z1Blocked), d.z1Blocked <= 0.1);
    }
    if (sl) { chk('느림: 2분 이상', mm(sl.timeMed), sl.timeMed >= 120); chk('느림: 구간 중앙 ≥ 4', sl.zoneMed, sl.zoneMed >= 4); chk('느림: 구간 3 이하에서 끝 ≤ 50%', pc(sl.end3), sl.end3 <= 0.5); }
    if (g && d)
    {
        chk('잘하는 사람: 판 길이 ≥ 예고 점 × 1.4', `${(g.timeMed / d.timeMed).toFixed(2)}배`, g.timeMed >= 1.4 * d.timeMed);
        chk('잘하는 사람: 구간 ≥ 예고 점 + 2', `${g.zoneMed} vs ${d.zoneMed}`, g.zoneMed >= d.zoneMed + 2);
        chk('잘하는 사람: 별가루 ≥ 1.4배 또는 번 해 ≥ 2배', `별가루 ${(g.dust / d.dust).toFixed(2)}배 · 번 해 ${(g.earnMed / Math.max(1e-9, d.earnMed)).toFixed(2)}배`, g.dust >= 1.4 * d.dust || g.earnMed >= 2 * d.earnMed);
    }
    if (nb) { chk('처음: 구간 1 쿵 ≤ 35%', pc(nb.z1Thud), nb.z1Thud <= 0.35); chk('처음: 막힌 쿵 ≤ 25%', pc(nb.blockedOfThud), nb.blockedOfThud <= 0.25); }
    if (ha && d) { chk('공중 늘 누름 점수 < 예고 점', `${Math.round(ha.score)} vs ${Math.round(d.score)}`, ha.score < d.score); chk('구간 5: 늘 누름 완벽 < 예고 점 완벽', `${pc(ha.z5Perf)} vs ${pc(d.z5Perf)}`, ha.z5Perf < d.z5Perf); }
    if (f10 !== undefined) chk('첫 10초 1초 박자 이륙 100%', pc(f10), f10 >= 1);
    if (gd) chk('잘함(계산) 15분 안 끝', `넘김 ${gd.timedOut} · p90 ${mm(gd.timeP90)}`, gd.timedOut === 0);
    return L.join('\n') + '\n\n| 목표 (design v1.3) | 결과 | |\n|---|---|---|\n' + C.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`)
{
    const D = patch(DATA, JSON.parse(process.argv[2] ?? '{}'));
    const n = Number(process.argv[3] ?? 30);
    const bots = process.env.BOTS ? process.env.BOTS.split(',') : V13_BOTS;
    const t0 = Date.now();
    console.log(report(runV13(D, n, bots), first10(D, 30)));
    console.log(`\n(seed ${n}개, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
}
