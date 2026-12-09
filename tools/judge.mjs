// 기능 : 판정 규칙 — 게임의 team/sim/judge.mjs 대로 봇마다 seed 1..N 판을 돌려 본다
//   통과 = 규칙을 이기는 봇(min > 0)이 이긴다 · 다른 봇은 게임이 정한 승률 범위 안 · 같은 seed 는 같은 결과 · 예외 0
//   node tools/judge.mjs <id> [--runs 200]
//   결과: games/<id>/team/sim/judge-result.json (실패면 종료 코드 1)
//
//   judge.mjs 모양 (밸런스팀이 게임마다 쓴다 — 무엇이 '이긴 것'인지는 규칙마다 다르다)
//   export const judge = {
//     dt: 1 / 60, maxSteps: 72000, runs: 200,
//     outcome: (state) => (state.cleared === true ? 'win' : state.alive === false ? 'lose' : null),
//     win: ['win'],
//     bots: {
//       solver: { min: 0.9, max: 1, play: (state, rng) => ({ ... }) },   // 규칙을 이기는 봇: 상태를 다 보고 정답대로
//       idle:   { min: 0, max: 0, play: () => ({}) },
//       random: { min: 0, max: 0.3, play: (state, rng) => ({ ... }) },
//     },
//   };
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib/web.mjs';

const DETERMINISM_SEEDS = 10;
const DEFAULTS = { dt: 1 / 60, maxSteps: 72000, runs: 200, win: ['win'] };

function option(argv, name, fallback)
{
    const at = argv.indexOf(name);
    return at >= 0 && argv[at + 1] !== undefined ? argv[at + 1] : fallback;
}

// seed 로 고정되는 난수 (봇이 쓴다 — Math.random 을 쓰면 결정성이 깨진다)
function mulberry32(seed)
{
    let a = seed >>> 0;
    return () =>
    {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function percentile(sorted, p)
{
    return sorted.length === 0 ? 0 : sorted[Math.floor((sorted.length - 1) * p)];
}

async function findCore(dir)
{
    if (fs.existsSync(dir) === false)
    {
        return null;
    }
    for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.js')).sort())
    {
        const mod = await import(pathToFileURL(path.join(dir, name)).href);
        if (typeof mod.createGame === 'function')
        {
            return mod.createGame;
        }
    }
    return null;
}

function playOne(createGame, DATA, rules, bot, botIndex, seed)
{
    const game = createGame(DATA, seed);
    const rng = mulberry32(seed * 7919 + botIndex * 104729 + 1);
    let steps = 0;
    let outcome = rules.outcome(game.state());
    while ((outcome === null || outcome === undefined) && steps < rules.maxSteps)
    {
        game.step(rules.dt, bot.play(game.state(), rng) ?? {});
        ++steps;
        outcome = rules.outcome(game.state());
    }
    const state = game.state();
    return { outcome: outcome ?? 'timeout', steps, score: typeof state?.score === 'number' ? state.score : null, print: JSON.stringify(state) };
}

function safePlay(createGame, DATA, rules, bot, botIndex, seed)
{
    try
    {
        return { play: playOne(createGame, DATA, rules, bot, botIndex, seed), error: null };
    }
    catch (err)
    {
        return { play: { outcome: 'error', steps: 0, score: null, print: `error:${err?.name}` }, error: err };
    }
}

// 규칙 파일 자체의 문제 (봇 이름 · 범위 · 함수)
function validate(rules)
{
    const issues = [];
    if (typeof rules.outcome !== 'function')
    {
        issues.push('judge.outcome(state) 가 없다 — 이긴 것 · 진 것 · 아직(null)을 돌려주는 함수');
    }
    const names = Object.keys(rules.bots ?? {});
    if (names.length === 0)
    {
        issues.push('judge.bots 가 비었다');
    }
    for (const name of names)
    {
        const bot = rules.bots[name];
        if (typeof bot?.play !== 'function')
        {
            issues.push(`${name}: play(state, rng) 가 없다`);
        }
        if (typeof bot?.min !== 'number' || typeof bot?.max !== 'number' || bot.min < 0 || bot.max > 1 || bot.min > bot.max)
        {
            issues.push(`${name}: min · max 는 0~1 숫자이고 min ≤ max 여야 한다`);
        }
    }
    if (names.some((name) => (rules.bots[name]?.min ?? 0) > 0) === false && names.length > 0)
    {
        issues.push('규칙을 이기는 봇이 없다 — min > 0 인 봇(기준 풀이)을 하나 이상 둔다');
    }
    return issues;
}

async function main()
{
    const argv = process.argv.slice(2);
    const id = argv.find((a) => a.startsWith('--') === false);
    if (id === undefined)
    {
        console.error('사용법: node tools/judge.mjs <id> [--runs 200]');
        process.exit(2);
    }
    const dir = path.join(ROOT, 'games', id);
    const outFile = path.join(dir, 'team', 'sim', 'judge-result.json');
    const judgeFile = path.join(dir, 'team', 'sim', 'judge.mjs');
    const result = { pass: false, summary: '', game: id, runs: 0, win: [], checks: [], bots: [], determinism: { seeds: 0, pass: true, mismatches: [] }, issues: [], errors: 0, firstError: '' };

    const finish = () =>
    {
        fs.mkdirSync(path.dirname(outFile), { recursive: true });
        fs.writeFileSync(outFile, `${JSON.stringify(result, null, 2)}\n`);
        console.log(`judge ${id}: ${result.pass === true ? 'PASS' : 'FAIL'} — ${result.summary}`);
        for (const issue of result.issues)
        {
            console.log(`  · ${issue}`);
        }
        process.exit(result.pass === true ? 0 : 1);
    };

    if (fs.existsSync(judgeFile) === false)
    {
        result.issues.push('판정 규칙 없음 — 밸런스팀이 team/sim/judge.mjs 를 쓴다 (이긴 결과 · 규칙을 이기는 봇 · 봇마다 승률 범위)');
        result.summary = result.issues[0];
        finish();
    }
    const createGame = await findCore(path.join(dir, 'src', 'core'));
    if (createGame === null)
    {
        result.issues.push('src/core 에서 createGame 을 export 하는 파일을 못 찾았다 — 개발팀 REQ');
        result.summary = result.issues[0];
        finish();
    }
    const { DATA } = fs.existsSync(path.join(dir, 'data.js')) === true ? await import(pathToFileURL(path.join(dir, 'data.js')).href) : { DATA: {} };
    const { judge } = await import(pathToFileURL(judgeFile).href);
    const rules = { ...DEFAULTS, ...(judge ?? {}) };
    rules.runs = Number(option(argv, '--runs', rules.runs));
    result.runs = rules.runs;
    result.win = rules.win;
    result.issues.push(...validate(rules));
    if (result.issues.length > 0)
    {
        result.summary = result.issues[0];
        finish();
    }

    const names = Object.keys(rules.bots);
    const checkSeeds = Math.min(rules.runs, DETERMINISM_SEEDS);
    result.determinism.seeds = checkSeeds;
    for (let b = 0; b < names.length; ++b)
    {
        const bot = rules.bots[names[b]];
        const outcomes = {};
        const seconds = [];
        const scores = [];
        const prints = [];
        for (let seed = 1; seed <= rules.runs; ++seed)
        {
            const { play, error } = safePlay(createGame, DATA, rules, bot, b, seed);
            if (error !== null)
            {
                ++result.errors;
                if (result.firstError === '')
                {
                    result.firstError = `${names[b]} seed ${seed}: ${error?.stack ?? error}`;
                }
            }
            outcomes[play.outcome] = (outcomes[play.outcome] ?? 0) + 1;
            seconds.push(play.steps * rules.dt);
            if (play.score !== null)
            {
                scores.push(play.score);
            }
            if (seed <= checkSeeds)
            {
                prints.push(`${play.outcome}|${play.steps}|${play.print}`);
            }
        }
        // 결정성: 같은 seed · 같은 봇을 다시 돌려 결과가 같아야 버그를 재현할 수 있다
        for (let seed = 1; seed <= checkSeeds; ++seed)
        {
            const { play } = safePlay(createGame, DATA, rules, bot, b, seed);
            const again = `${play.outcome}|${play.steps}|${play.print}`;
            if (again !== prints[seed - 1])
            {
                result.determinism.pass = false;
                result.determinism.mismatches.push({ bot: names[b], seed, first: prints[seed - 1].slice(0, 300), second: again.slice(0, 300) });
            }
        }
        const wins = rules.win.reduce((sum, name) => sum + (outcomes[name] ?? 0), 0);
        const winRate = wins / rules.runs;
        seconds.sort((x, y) => x - y);
        scores.sort((x, y) => x - y);
        result.bots.push({
            bot: names[b],
            runs: rules.runs,
            outcomes,
            winRate,
            seconds: { p10: percentile(seconds, 0.1), p50: percentile(seconds, 0.5), p90: percentile(seconds, 0.9) },
            score: scores.length === 0 ? null : { mean: scores.reduce((s, v) => s + v, 0) / scores.length, p50: percentile(scores, 0.5) },
        });
        result.checks.push({ bot: names[b], min: bot.min, max: bot.max, winRate, pass: winRate >= bot.min - 1e-9 && winRate <= bot.max + 1e-9 });
    }

    const parts = result.checks.map((c) => `${c.bot} 승률 ${(c.winRate * 100).toFixed(1)}% (${Math.round(c.min * 100)}~${Math.round(c.max * 100)}%${c.pass === true ? '' : ' 벗어남'})`);
    if (result.determinism.pass === false)
    {
        parts.push(`결정성 어긋남 ${result.determinism.mismatches.length}건 (같은 seed 다른 결과 — Math.random · Date 를 쓰는 곳)`);
    }
    if (result.errors > 0)
    {
        parts.push(`예외 ${result.errors}회`);
    }
    result.pass = result.checks.every((c) => c.pass === true) && result.determinism.pass === true && result.errors === 0;
    result.summary = `${rules.runs}판 × 봇 ${names.length} · ${parts.join(' · ')}`;
    finish();
}

await main();
