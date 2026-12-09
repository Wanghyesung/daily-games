// 기능 : 게임 페이지 — games.json 으로 쇼케이스(선택한 게임 · 바로 플레이 · 탭) · 오른쪽 목록 · 전체 격자를 그린다
//   주소 #<게임 id> 로 그 게임을 연다. QA 체크리스트는 games/<id>/QA.md 에서 읽는다
import { el, frame, pad2, REPO, OWNER_REPO } from './common.js';

frame('games');

const STATUS = {
    new: ['QA 대기', '#2e5bff'],
    refining: ['고친 판 QA 대기', '#8b5cf6'],
    promoted: ['승격', '#18a058'],
    archived: ['보관', '#7b8190'],
};
const FILTERS = ['all', 'new', 'refining', 'promoted', 'archived'];
const $ = (id) => document.getElementById(id);
const reviews = new Map();
const qaFiles = new Map();
let games = [];
let current = 0;
let tab = 'about';
let filter = 'all';

const statusOf = (g) => STATUS[g.status ?? 'new'] ?? [g.status, '#7b8190'];
const briefOf = (g) => (Number.isInteger(g.fromBrief) === true ? g.fromBrief : Number.isInteger(g.fromIdea) === true ? g.fromIdea : null);
const dotDate = (d) => (d ?? '').replaceAll('-', '.');
const statOf = (g) => (g.stat?.value !== undefined ? { value: String(g.stat.value), label: g.stat.label ?? '' } : { value: dotDate(g.date).slice(5), label: '공개' });

// 표지: 그라데이션 + 제목을 깔고, cover.jpg 가 열리면 덮는다
function paintCover(node, g, big)
{
    let h = 0;
    for (const ch of g.id)
    {
        h = (h * 31 + ch.charCodeAt(0)) % 360;
    }
    node.style.background = `linear-gradient(135deg, hsl(${h} 55% 32%), hsl(${(h + 50) % 360} 60% 14%))`;
    const ph = el('div', { class: 'ph', text: g.title, style: big === true ? 'font-size:40px' : null });
    node.querySelector(':scope > .ph')?.remove();
    node.prepend(ph);
    const src = g.media?.[0] !== undefined ? `games/${g.id}/${g.media[0]}` : `games/${g.id}/cover.jpg`;
    const img = new Image();
    img.onload = () =>
    {
        node.style.background = `#222 url("${src}") center / cover`;
        ph.remove();
    };
    img.src = src;
}

// ── 쇼케이스 ─────────────────────────────────────
function fitBig()
{
    const node = $('s-big');
    node.style.fontSize = '100px';
    const ratio = node.clientWidth / Math.max(1, node.scrollWidth);
    node.style.fontSize = `${Math.round(Math.min(150, Math.max(44, 100 * ratio * 0.97)))}px`;
}

function stopPlay()
{
    const media = $('s-media');
    media.classList.remove('playing');
    media.querySelector('iframe')?.remove();
    $('s-stop').hidden = true;
}

function startPlay()
{
    const g = games[current];
    const media = $('s-media');
    stopPlay();
    const frameNode = el('iframe', { src: `games/${g.id}/`, title: g.title, allow: 'fullscreen; autoplay; gamepad' });
    frameNode.addEventListener('load', () => frameNode.focus());
    media.append(frameNode);
    media.classList.add('playing');
    $('s-stop').hidden = false;
}

function showMedia(g, src)
{
    const media = $('s-media');
    stopPlay();
    media.querySelector('img')?.remove();
    media.querySelector('.ph')?.remove();
    const img = el('img', { alt: `${g.title} 화면`, src });
    img.addEventListener('error', () =>
    {
        img.remove();
        media.prepend(el('div', { class: 'ph', text: g.title }));
        paintCover(media, g, true);
    });
    media.style.background = '#14171c';
    media.prepend(img);
}

function qaOf(g)
{
    if (qaFiles.has(g.id) === false)
    {
        qaFiles.set(g.id, fetch(`games/${g.id}/QA.md`, { cache: 'no-store' })
            .then((res) => (res.ok === true ? res.text() : null))
            .then((text) =>
            {
                if (text === null || text.includes('## 테스트') === false)
                {
                    return null;
                }
                const section = (title) =>
                {
                    const out = [];
                    let inside = false;
                    for (const line of text.split(/\r?\n/))
                    {
                        if (line.startsWith('## ') === true)
                        {
                            inside = line.startsWith(`## ${title}`);
                            continue;
                        }
                        if (inside === true && /^\s*- /.test(line) === true)
                        {
                            out.push(line.replace(/^\s*- (\[[ xX]\] )?/, '').trim());
                        }
                    }
                    return out;
                };
                return { tests: section('테스트'), bugs: section('예상 버그') };
            })
            .catch(() => null));
    }
    return qaFiles.get(g.id);
}

function factsList(rows)
{
    return el('dl', { class: 'facts' }, rows.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', null, v)]));
}

function link(text, href, cls)
{
    return el('a', { class: cls ?? 'btn btn-line btn-sm', href, text, target: '_blank', rel: 'noopener' });
}

function qaLink(g)
{
    return reviews.get(g.id) ?? `${REPO}issues?q=${encodeURIComponent(`label:후기 ${g.id}`)}`;
}

function renderPanel()
{
    const g = games[current];
    const panel = $('s-panel');
    for (const btn of $('s-tabs').querySelectorAll('[role="tab"]'))
    {
        btn.setAttribute('aria-selected', String(btn.dataset.tab === tab));
    }
    const brief = briefOf(g);
    const newRules = g.fromBrief !== undefined;
    if (tab === 'about')
    {
        const origin = brief !== null ? el('a', { href: `${REPO}issues/${brief}`, target: '_blank', rel: 'noopener', text: `혜성씨 기획 #${brief}` }) : newRules === true ? 'Steam 인기작 조사' : '조사 (옛 규칙)';
        const tags = g.tags ?? [...g.genre.split(/\s+/).filter((w) => w.length > 1).slice(0, 4), ...(g.inspiredBy ?? []).map((r) => r.name)];
        panel.replaceChildren(
            el('div', null, [
                el('p', { class: 'lead', text: g.summary }),
                el('div', { class: 'tags' }, tags.map((t) => el('span', { class: 'tag', text: t }))),
            ]),
            factsList([
                ['상태', statusOf(g)[0]],
                ['장르', g.genre],
                ['플랫폼', '웹 (PC · 키보드와 마우스)'],
                ['공개', dotDate(g.date)],
                ['버전', `v${g.version ?? 1}${g.updated !== undefined ? ` · ${dotDate(g.updated)} 고침` : ''}`],
                ['출발', origin],
            ]),
        );
        return;
    }
    if (tab === 'refs')
    {
        panel.replaceChildren(
            el('div', null, [
                el('h4', { text: brief !== null ? '혜성씨 기획에 적힌 게임과 재미' : '참고한 게임 (평가 숫자)' }),
                el('ul', { class: 'refs' }, (g.inspiredBy ?? []).map((r) => el('li', null, [
                    el('b', null, r.url !== undefined ? el('a', { href: r.url, target: '_blank', rel: 'noopener', text: r.name }) : r.name),
                    el('span', { text: r.why ?? r.score ?? '' }),
                ]))),
            ]),
            el('div', null, [
                el('h4', { text: '문서' }),
                el('div', { class: 'acts' }, [
                    newRules === true ? link('기획서', `${REPO}blob/main/games/${g.id}/team/spec.md`) : link('만든 과정', `${REPO}tree/main/games/${g.id}`),
                    brief !== null ? link(`기획 이슈 #${brief}`, `${REPO}issues/${brief}`) : null,
                    link('소스', `${REPO}tree/main/games/${g.id}`),
                ]),
            ]),
        );
        return;
    }
    panel.replaceChildren(el('p', { class: 'lead', text: 'QA 체크리스트를 읽는 중…' }));
    qaOf(g).then((qa) =>
    {
        if (games[current] !== g || tab !== 'qa')
        {
            return;
        }
        const acts = el('div', { class: 'acts' }, [
            link('QA 하기 (이슈)', qaLink(g), 'btn btn-accent btn-sm'),
            qa !== null ? link('QA 문서', `${REPO}blob/main/games/${g.id}/QA.md`) : link('만든 과정', `${REPO}blob/main/games/${g.id}/NOTES.md`),
        ]);
        if (qa === null)
        {
            panel.replaceChildren(el('div', null, [el('p', { class: 'lead', text: 'QA 체크리스트 규칙 전에 만든 게임입니다. 해 보고 QA 이슈에 느낀 점을 남겨 주세요.' }), acts]));
            return;
        }
        panel.replaceChildren(
            el('div', null, [el('h4', { text: `해 볼 것 ${qa.tests.length}개` }), el('ul', { class: 'checks' }, qa.tests.map((t) => el('li', { text: t }))), acts]),
            el('div', null, [el('h4', { text: '예상 버그 · 위험' }), qa.bugs.length > 0 ? el('ul', { class: 'bugs' }, qa.bugs.map((t) => el('li', { text: t }))) : el('p', { class: 'lead', text: '-' })]),
        );
    });
}

function select(i, push)
{
    if (games.length === 0)
    {
        return;
    }
    current = (i + games.length) % games.length;
    const g = games[current];
    const [label] = statusOf(g);
    $('s-status').textContent = label;
    $('s-title').textContent = g.title;
    $('s-genre').textContent = g.genre;
    const stat = statOf(g);
    $('s-stats').replaceChildren(
        el('div', { class: 'stat' }, [el('b', { class: 'num', text: stat.value }), el('span', { text: stat.label })]),
        el('div', { class: 'stat' }, [el('b', { class: 'num', text: `v${g.version ?? 1}` }), el('span', { text: '버전' })]),
    );
    $('s-big').textContent = g.title;
    fitBig();
    const media = g.media?.length > 0 ? g.media.map((m) => `games/${g.id}/${m}`) : [`games/${g.id}/cover.jpg`];
    showMedia(g, media[0]);
    $('s-thumbs').replaceChildren(...(media.length > 1 ? media.map((src, k) =>
    {
        const b = el('button', { type: 'button', 'aria-label': `화면 ${k + 1}`, 'aria-current': String(k === 0), style: `background-image:url("${src}")` });
        b.addEventListener('click', () =>
        {
            showMedia(g, src);
            for (const other of $('s-thumbs').children)
            {
                other.setAttribute('aria-current', String(other === b));
            }
        });
        return b;
    }) : []));
    $('s-newtab').href = `games/${g.id}/`;
    $('s-playlink').href = `games/${g.id}/`;
    renderPanel();

    for (const [k, b] of [...$('nums').children].map((li) => li.firstChild).entries())
    {
        b.setAttribute('aria-current', String(k === current));
    }
    const rows = $('rows');
    for (const [k, r] of [...rows.children].entries())
    {
        r.setAttribute('aria-current', String(k === current));
        if (k === current)
        {
            rows.scrollTo({ top: r.offsetTop - rows.offsetTop - 8, behavior: 'smooth' });
        }
    }
    $('pos').textContent = `${pad2(current + 1)} / ${pad2(games.length)}`;
    const dots = Math.min(games.length, 12);
    $('dots').replaceChildren(...Array.from({ length: dots }, (_, k) => el('i', { class: k === Math.floor(current * dots / games.length) ? 'on' : null })));
    if (push === true)
    {
        history.replaceState(null, '', `#${g.id}`);
    }
}

function buildShowcase()
{
    $('nums').replaceChildren(...games.map((g, k) => el('li', null, el('button', { type: 'button', text: pad2(k + 1), 'aria-label': g.title, onclick: () => select(k, true) }))));
    $('rows').replaceChildren(...games.map((g, k) =>
    {
        const th = el('div', { class: 'th' });
        paintCover(th, g, false);
        th.querySelector('.ph')?.remove();
        const stat = statOf(g);
        return el('button', { class: 'row', type: 'button', onclick: () => select(k, true) }, [
            th,
            el('div', null, [
                el('div', { class: 'row-t', text: g.title }),
                el('div', { class: 'row-g', text: `${statusOf(g)[0]} · ${g.genre}` }),
                el('div', { class: 'row-s' }, [el('b', { class: 'num', text: stat.value }), el('span', { text: stat.label })]),
            ]),
        ]);
    }));
}

// ── 전체 격자 ─────────────────────────────────────
function renderGrid()
{
    $('chips').replaceChildren(...FILTERS.map((key) =>
    {
        const n = key === 'all' ? games.length : games.filter((g) => (g.status ?? 'new') === key).length;
        if (key !== 'all' && n === 0)
        {
            return null;
        }
        return el('button', { class: 'chip', type: 'button', 'aria-pressed': String(filter === key), onclick: () => { filter = key; renderGrid(); } }, [key === 'all' ? '전체' : STATUS[key][0], el('b', { class: 'num', text: String(n) })]);
    }).filter(Boolean));
    const shown = games.filter((g) => filter === 'all' || (g.status ?? 'new') === filter);
    $('cards').replaceChildren(...(shown.length > 0 ? shown.map((g) =>
    {
        const cv = el('div', { class: 'cv' });
        paintCover(cv, g, false);
        const [label, color] = statusOf(g);
        cv.append(el('span', { class: 'st', text: label, style: `--c:${color}` }));
        const stat = statOf(g);
        return el('article', { class: 'gcard' }, [
            cv,
            el('div', { class: 'bd' }, [
                el('h3', { text: g.title }),
                el('div', { class: 'g', text: g.genre }),
                el('div', { class: 's' }, [el('b', { class: 'num', text: stat.value }), el('span', { text: stat.label })]),
                el('div', { class: 'acts' }, [
                    el('a', { class: 'btn btn-accent pill', href: `games/${g.id}/`, text: '플레이' }),
                    el('button', { class: 'btn btn-ghost pill', type: 'button', text: '쇼룸에서 보기', onclick: () => { select(games.indexOf(g), true); $('show').scrollIntoView({ behavior: 'smooth' }); } }),
                ]),
            ]),
        ]);
    }) : [el('p', { class: 'empty', text: games.length === 0 ? '아직 게임이 없습니다. 기획을 보내면 다음 새벽에 올라옵니다.' : '이 상태의 게임이 없습니다.' })]));
}

// QA 이슈는 배포 뒤에 생겨서 games.json 은 번호를 모른다 — 공개 API 로 찾는다. 실패하면 검색 링크가 남는다
function findReviews()
{
    fetch(`https://api.github.com/repos/${OWNER_REPO}/issues?labels=${encodeURIComponent('후기')}&state=all&per_page=100`)
        .then((res) => (res.ok === true ? res.json() : []))
        .then((issues) =>
        {
            for (const g of games)
            {
                const found = issues.find((issue) => issue.title.includes(g.id) === true || issue.body?.includes(`games/${g.id}/`) === true);
                if (found !== undefined)
                {
                    reviews.set(g.id, found.html_url);
                }
            }
        })
        .catch(() => {});
}

$('prev').addEventListener('click', () => select(current - 1, true));
$('lprev').addEventListener('click', () => select(current - 1, true));
$('lnext').addEventListener('click', () => select(current + 1, true));
$('s-play').addEventListener('click', startPlay);
$('s-stop').addEventListener('click', stopPlay);
$('s-full').addEventListener('click', () =>
{
    const media = $('s-media');
    if (media.classList.contains('playing') === false)
    {
        startPlay();
    }
    media.requestFullscreen?.();
});
for (const btn of $('s-tabs').querySelectorAll('[role="tab"]'))
{
    btn.addEventListener('click', () => { tab = btn.dataset.tab; renderPanel(); });
}
addEventListener('resize', () => { if (games.length > 0) { fitBig(); } });
document.fonts?.ready.then(() => { if (games.length > 0) { fitBig(); } });

fetch('games.json', { cache: 'no-store' })
    .then((res) => res.json())
    .then((list) =>
    {
        games = list;
        $('count').textContent = String(games.length);
        if (games.length === 0)
        {
            $('s-title').textContent = '아직 게임이 없습니다';
            renderGrid();
            return;
        }
        buildShowcase();
        renderGrid();
        const id = decodeURIComponent(location.hash.slice(1));
        const k = games.findIndex((g) => g.id === id);
        select(Math.max(0, k), false);
        if (k >= 0)
        {
            $('show').scrollIntoView();
        }
        findReviews();
    })
    .catch(() =>
    {
        $('s-title').textContent = '목록을 불러오지 못했습니다';
    });
