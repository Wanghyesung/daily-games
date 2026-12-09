// 기능 : 쇼룸 공용 — 머리 · 바닥 · 타자 효과 · 작은 도구. 페이지마다 <body data-page="games|resources">
export const OWNER_REPO = 'Wanghyesung/daily-games';
export const REPO = `https://github.com/${OWNER_REPO}/`;
export const LINKS = {
    brief: `${REPO}issues/new?template=brief.yml`,
    asset: `${REPO}issues/new?template=asset.yml`,
    upload: `${REPO}upload/main/lib/assets/user`,
    qa: `${REPO}issues?q=${encodeURIComponent('label:후기')}`,
    index: `${REPO}blob/main/lib/assets/INDEX.md`,
    rules: `${REPO}blob/main/CLAUDE.md`,
    lessons: `${REPO}blob/main/LESSONS.md`,
};

export function el(tag, props, children)
{
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props ?? {}))
    {
        if (value === null || value === undefined || value === false)
        {
            continue;
        }
        if (key === 'class')
        {
            node.className = value;
        }
        else if (key === 'text')
        {
            node.textContent = value;
        }
        else if (key === 'html')
        {
            node.innerHTML = value;
        }
        else if (key.startsWith('on') === true)
        {
            node.addEventListener(key.slice(2), value);
        }
        else if (key in node && typeof value !== 'string')
        {
            node[key] = value;
        }
        else
        {
            node.setAttribute(key, value === true ? '' : value);
        }
    }
    for (const child of [].concat(children ?? []))
    {
        if (child !== null && child !== undefined && child !== false)
        {
            node.append(child);
        }
    }
    return node;
}

export const chev = () => el('i', { class: 'chev', 'aria-hidden': 'true' });
export const pad2 = (n) => String(n).padStart(2, '0');
export const fmt = (n) => Number(n).toLocaleString('ko-KR');

export function bytes(n)
{
    if (n >= 1048576)
    {
        return `${(n / 1048576).toFixed(1)}MB`;
    }
    return `${Math.max(1, Math.round(n / 1024))}KB`;
}

const LOGO = '<span class="mark"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><g class="sun"><path d="M6.5 17a5.5 5.5 0 0 1 11 0z" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5.5v2.2"/><path d="M5.3 8.6l1.6 1.5"/><path d="M18.7 8.6l-1.6 1.5"/></g></g><path d="M3 18.5h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>';
const NAME = '왕혜성 게임 스튜디오';
const outside = (href) => href.startsWith('http') === true;

function header(page)
{
    const nav = [['games', '게임', 'index.html'], ['resources', '리소스', 'resources.html'], ['flow', '작업 흐름', 'index.html#flow'], ['qa', 'QA', LINKS.qa]];
    return el('header', { class: 'site-head' }, el('div', { class: 'head-in' }, [
        el('a', { class: 'logo', href: 'index.html', html: `${LOGO}<span>${NAME}</span>`, 'aria-label': `${NAME} 처음으로` }),
        el('nav', { class: 'nav', 'aria-label': '주 메뉴' }, nav.map(([key, label, href]) => el('a', {
            href,
            text: label,
            'aria-current': key === page ? 'page' : null,
            target: outside(href) ? '_blank' : null,
            rel: outside(href) ? 'noopener' : null,
        }))),
        el('div', { class: 'head-end' }, [
            el('a', { class: 'head-link', href: REPO, target: '_blank', rel: 'noopener', text: 'GitHub' }),
            el('a', { class: 'btn btn-accent btn-sm pill', href: LINKS.brief, target: '_blank', rel: 'noopener' }, ['기획 보내기', chev()]),
        ]),
    ]));
}

function footer()
{
    const col = (title, items) => el('div', null, [
        el('h4', { text: title }),
        el('ul', null, items.map(([label, href]) => el('li', null, el('a', { href, text: label, target: outside(href) ? '_blank' : null, rel: 'noopener' })))),
    ]);
    return el('footer', { class: 'site-foot' }, el('div', { class: 'wrap' }, [
        el('div', null, [
            el('a', { class: 'logo', href: 'index.html', html: `${LOGO}<span>${NAME}</span>` }),
            el('small', { text: '매일 새벽 5시 PC 게임 초안을 만들어 8시 전에 올립니다. 재미 · 손맛 · 승격은 혜성씨 QA 로 정합니다.' }),
        ]),
        col('게임', [['모든 게임', 'index.html#all'], ['QA 목록', LINKS.qa], ['기획 보내기', LINKS.brief]]),
        col('리소스', [['리소스 라이브러리', 'resources.html'], ['내 리소스 넣기', 'resources.html#upload'], ['에셋 목록 (INDEX.md)', LINKS.index]]),
        col('저장소', [['GitHub', REPO], ['제작 규칙', LINKS.rules], ['QA 교훈', LINKS.lessons]]),
    ]));
}

// 다음 새벽 제작(한국 05:00)까지 남은 시간
export function countdown(timeNode, dayNode)
{
    const tick = () =>
    {
        const now = Date.now();
        const kst = new Date(now + 9 * 3600 * 1000);
        const next = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + (kst.getUTCHours() >= 5 ? 1 : 0), 5) - 9 * 3600 * 1000;
        const left = Math.max(0, Math.floor((next - now) / 1000));
        timeNode.textContent = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map(pad2).join(':');
        const day = new Date(next + 9 * 3600 * 1000);
        dayNode.textContent = `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일(${'일월화수목금토'[day.getUTCDay()]}) 05:00 시작 · 08:00 전 공개`;
    };
    tick();
    setInterval(tick, 1000);
}

export function frame(page)
{
    document.body.prepend(header(page));
    document.body.append(footer());
    for (const node of document.querySelectorAll('[data-link]'))
    {
        node.href = LINKS[node.dataset.link];
    }
    const time = document.getElementById('next');
    if (time !== null)
    {
        countdown(time, document.getElementById('nextday'));
    }
}
