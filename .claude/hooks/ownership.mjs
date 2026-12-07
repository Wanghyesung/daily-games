// 기능 : 파일 하나에 주인 하나 — 팀(서브에이전트)이 자기 것이 아닌 파일을 Write/Edit 하면 막고 티켓을 달라고 알린다
//   PreToolUse(Edit|Write|MultiEdit) 훅. 소유표: team/ownership.json
//   메인 세션(제작팀, agent_type 없음)과 소유표에 없는 에이전트는 통과
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function readStdin()
{
    try
    {
        return JSON.parse(fs.readFileSync(0, 'utf8'));
    }
    catch
    {
        return {};
    }
}

// glob → 정규식: ** 는 / 를 넘고, * 는 넘지 않는다
function globToRegExp(glob)
{
    let re = '';
    for (let i = 0; i < glob.length; ++i)
    {
        const ch = glob[i];
        if (ch === '*' && glob[i + 1] === '*')
        {
            re += '.*';
            ++i;
            if (glob[i + 1] === '/')
            {
                ++i;
                re += '(?:/)?';
            }
        }
        else if (ch === '*')
        {
            re += '[^/]*';
        }
        else if (ch === '?')
        {
            re += '[^/]';
        }
        else
        {
            re += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
        }
    }
    return new RegExp(`^${re}$`, 'i');
}

const input = readStdin();
const agent = input.agent_type ?? '';
const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? '';
if (agent === '' || file === '')
{
    process.exit(0);
}

const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'team', 'ownership.json'), 'utf8'));
if (Object.hasOwn(map.agents, agent) === false)
{
    process.exit(0);
}

const rel = path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep).join('/');
const owns = (name) => [...(map.common ?? []), ...(map.agents[name] ?? [])].some((g) => globToRegExp(g).test(rel));

if (owns(agent) === true)
{
    process.exit(0);
}

const owner = Object.keys(map.agents).find((name) => name !== agent && (map.agents[name] ?? []).some((g) => globToRegExp(g).test(rel))) ?? '제작팀(메인 세션)';
process.stderr.write(
    `'${agent}' 는 '${rel}' 의 주인이 아니다 (주인: ${owner}).\n` +
    `고치지 말고 games/<id>/team/tickets.md 에 티켓을 단다: '## T-NN · REQ · ${agent} → ${owner} · open' (형식: CLAUDE.md '티켓').\n` +
    `네가 쓸 수 있는 곳: ${[...(map.common ?? []), ...map.agents[agent]].join(', ')}\n`,
);
process.exit(2);
