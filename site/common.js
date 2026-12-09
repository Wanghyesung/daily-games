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

const LOGO = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><g class="sun"><path d="M6.5 17a5.5 5.5 0 0 1 11 0z" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5.5v2.2"/><path d="M5.3 8.6l1.6 1.5"/><path d="M18.7 8.6l-1.6 1.5"/></g></g><path d="M3 18.5h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function header(page)
{
    const nav = [['games', '게임', 'index.html'], ['resources', '리소스', 'resources.html'], ['flow', '작업 흐름', 'index.html#flow'], ['qa', 'QA', LINKS.qa]];
    return el('header', { class: 'site-head' }, [
        el('a', { class: 'logo', href: 'index.html', html: `${LOGO}<span>왕혜성 게임 스튜디오</span>`, 'aria-label': '왕혜성 게임 스튜디오 처음으로' }),
        el('nav', { class: 'nav', 'aria-label': '주 메뉴' }, nav.map(([key, label, href]) => el('a', {
            href,
            text: label,
            'aria-current': key === page ? 'page' : null,
            target: href.startsWith('http') === true ? '_blank' : null,
            rel: href.startsWith('http') === true ? 'noopener' : null,
        }))),
        el('div', { class: 'head-end' }, [
            el('a', { class: 'head-link', href: REPO, target: '_blank', rel: 'noopener', text: 'GitHub' }),
            el('a', { class: 'head-cta', href: LINKS.brief, target: '_blank', rel: 'noopener' }, ['기획 보내기', chev()]),
        ]),
    ]);
}

function footer()
{
    const col = (title, items) => el('div', null, [
        el('h4', { text: title }),
        el('ul', null, items.map(([label, href]) => el('li', null, el('a', { href, text: label, target: href.startsWith('http') === true ? '_blank' : null, rel: 'noopener' })))),
    ]);
    return el('footer', { class: 'site-foot' }, el('div', { class: 'wrap' }, [
        el('div', null, [
            el('a', { class: 'logo', href: 'index.html', html: `${LOGO}<span>왕혜성 게임 스튜디오</span>` }),
            el('small', { text: '매일 새벽 5시 PC 게임 초안을 만들어 8시 전에 올립니다. 재미 · 손맛 · 승격은 혜성씨 QA 로 정합니다.' }),
        ]),
        col('게임', [['전체 게임', 'index.html#all'], ['QA 목록', LINKS.qa], ['기획 보내기', LINKS.brief]]),
        col('리소스', [['리소스 라이브러리', 'resources.html'], ['내 리소스 넣기', 'resources.html#upload'], ['에셋 목록 (INDEX.md)', LINKS.index]]),
        col('저장소', [['GitHub', REPO], ['제작 규칙', LINKS.rules], ['QA 교훈', LINKS.lessons]]),
    ]));
}

// "왕혜성 게임 스튜디오 / 기획_" — 단어를 한 글자씩 쓰고 지운다
export function typeLoop(node, words)
{
    if (matchMedia('(prefers-reduced-motion: reduce)').matches === true)
    {
        node.textContent = words[0];
        return;
    }
    let w = 0;
    let i = 0;
    let back = false;
    const tick = () =>
    {
        const word = words[w];
        i += back === true ? -1 : 1;
        node.textContent = word.slice(0, i);
        let wait = back === true ? 70 : 140;
        if (back === false && i === word.length)
        {
            back = true;
            wait = 1600;
        }
        else if (back === true && i === 0)
        {
            back = false;
            w = (w + 1) % words.length;
            wait = 400;
        }
        setTimeout(tick, wait);
    };
    tick();
}

export function frame(page)
{
    document.body.prepend(header(page));
    document.body.append(footer());
    for (const node of document.querySelectorAll('[data-link]'))
    {
        node.href = LINKS[node.dataset.link];
    }
    const typed = document.querySelector('.crumb .typed');
    if (typed !== null)
    {
        typeLoop(typed, typed.dataset.words.split(','));
    }
}
