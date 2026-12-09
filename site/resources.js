// 기능 : 리소스 페이지 — lib/assets/catalog.json 을 찾고(종류 · 묶음 · 낱말) 격자로 보이고, 고른 것을 돌려 보고(3D) 듣고 경로 · 크레딧을 준다
//   내 리소스 넣기: 끌어 놓은 파일을 먼저 열어 검사하고, 내용을 채운 GitHub 이슈(asset.yml) 또는 저장소 업로드 화면을 연다
//   주소 #a=<lib/assets 기준 경로> 로 그 리소스를 연다
import { el, frame, bytes, fmt, REPO, LINKS } from './common.js';
import { Viewer, thumbnail, localManager } from './viewer.js';

frame('resources');

const $ = (id) => document.getElementById(id);
const PAGE = 60;
const KINDS = [
    ['all', '전체', () => true],
    ['model', '3D 모델', (it) => it.k === 'model' && isChar(it) === false],
    ['char', '캐릭터 · 애니', (it) => it.k === 'model' && isChar(it) === true],
    ['sound', '효과음', (it) => it.k === 'sound'],
    ['fx', '파티클', (it) => it.k === 'image' && it.pack.key.startsWith('vfx/') === true],
    ['ui', 'UI 그림', (it) => it.k === 'image' && it.pack.key.startsWith('ui/') === true],
    ['user', '내 리소스', (it) => it.pack.source === '혜성씨'],
];
// 한글로 찾으면 파일 이름의 영어 낱말로 바꿔 본다
const KO = {
    나무: ['tree'], 소나무: ['pine'], 야자: ['palm'], 바위: ['rock', 'cliff'], 돌: ['stone', 'rock'], 풀: ['grass', 'plant'], 꽃: ['flower'], 버섯: ['mushroom'], 덤불: ['bush'],
    집: ['house', 'building', 'home'], 건물: ['building', 'house'], 벽: ['wall'], 문: ['door', 'gate'], 탑: ['tower'], 성: ['castle', 'tower', 'wall'], 다리: ['bridge'], 지붕: ['roof'], 계단: ['stairs', 'steps'],
    길: ['road', 'path'], 도로: ['road'], 차: ['car', 'truck', 'vehicle'], 자동차: ['car'], 트럭: ['truck'], 바퀴: ['wheel'],
    캐릭터: ['character'], 사람: ['character', 'human'], 좀비: ['zombie'], 해골: ['skeleton', 'skull'], 유령: ['ghost'], 기사: ['knight'], 적: ['enemy'],
    총: ['blaster', 'gun', 'rifle', 'pistol'], 칼: ['sword', 'knife', 'blade'], 검: ['sword'], 도끼: ['axe'], 방패: ['shield'], 무기: ['weapon', 'blaster', 'sword', 'axe'], 탄: ['bullet', 'ammo'],
    상자: ['crate', 'box', 'chest'], 보물: ['chest', 'treasure', 'coin'], 울타리: ['fence'], 비석: ['grave', 'tomb'], 묘지: ['grave', 'crypt'], 텐트: ['tent'], 모닥불: ['campfire'], 횃불: ['torch'],
    불: ['fire', 'flame'], 연기: ['smoke'], 빛: ['light', 'spark', 'flare'], 별: ['star'], 마법: ['magic', 'spell'], 흔적: ['trace', 'trail'], 원: ['circle'],
    폭발: ['explosion', 'explode'], 레이저: ['laser'], 발소리: ['footstep'], 타격: ['impact', 'hit'], 클릭: ['click'], 확인: ['confirmation', 'confirm'], 오류: ['error'], 동전: ['coin', 'coins'], 책: ['book'], 엔진: ['engine'],
    버튼: ['button'], 패널: ['panel'], 화살표: ['arrow'], 슬라이더: ['slider'], 체크: ['check'],
    우주: ['space'], 던전: ['dungeon'], 타일: ['tile', 'hex'], 육각: ['hex'], 땅: ['ground', 'tile'], 물: ['water', 'river'],
    걷기: ['walk'], 달리기: ['run', 'sprint', 'jog'], 공격: ['attack', 'punch', 'slash', 'shoot'], 죽음: ['death', 'die'], 점프: ['jump'], 대기: ['idle'], 춤: ['dance'],
};
const SND_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
const CHAR_PACKS = ['quaternius', 'kenney/mini-characters', 'kenney/blocky-characters'];

let items = [];
let packs = [];
let kind = 'all';
let shown = [];
let drawn = 0;
let selected = null;
const viewer = new Viewer($('pv3d'));
const upViewer = new Viewer($('up3d'));

function isChar(it)
{
    return it.s === 1 || (it.a?.length ?? 0) > 0 || (CHAR_PACKS.includes(it.pack.key) === true && /character|ubc|ual/i.test(it.name) === true);
}

const short = (pack) => pack.key.split('/').pop();
const url = (it) => `lib/assets/${it.f}`;
const metric = (it) => (it.k === 'model' && it.t > 0 ? `${fmt(it.t)}△` : bytes(it.b));
const words = (name) => name.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s_\-.]+/).map((w) => w.toLowerCase()).filter((w) => w.length > 1 && /^\d+$/.test(w) === false);

// ── 찾기 ─────────────────────────────────────────
function matches(it, terms)
{
    return terms.every((term) =>
    {
        const alts = [term, ...(KO[term] ?? [])];
        return alts.some((a) => it.hay.includes(a));
    });
}

function filterItems()
{
    const terms = $('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const test = KINDS.find(([k]) => k === kind)[2];
    const pack = $('pack').value;
    const animOnly = $('anim').checked;
    shown = items.filter((it) => test(it) === true && (pack === '' || it.pack.key === pack) && (animOnly === false || (it.a?.length ?? 0) > 0) && matches(it, terms));
    const sort = $('sort').value;
    const weight = (it) => (it.k === 'model' ? it.t : it.b / 100);
    if (sort === 'name')
    {
        shown.sort((a, b) => a.name.localeCompare(b.name));
    }
    else if (sort === 'light')
    {
        shown.sort((a, b) => weight(a) - weight(b));
    }
    else if (sort === 'heavy')
    {
        shown.sort((a, b) => weight(b) - weight(a));
    }
    $('count').textContent = `${fmt(shown.length)}개`;
    drawn = 0;
    $('grid').replaceChildren();
    $('grid').scrollTop = 0;
    if (shown.length === 0)
    {
        $('grid').append(el('p', { class: 'empty', text: '찾는 리소스가 없습니다. 낱말을 바꾸거나 종류를 전체로 두세요.' }));
        return;
    }
    drawMore();
}

// ── 격자 ─────────────────────────────────────────
const seen = new IntersectionObserver((entries) =>
{
    for (const e of entries)
    {
        if (e.isIntersecting === true)
        {
            seen.unobserve(e.target);
            const img = e.target.querySelector('img[data-model]');
            if (img !== null)
            {
                thumbnail(img.dataset.model, img, e.target.item.b);
            }
        }
    }
}, { root: $('grid'), rootMargin: '200px' });

const moreObserver = new IntersectionObserver((entries) =>
{
    if (entries.some((e) => e.isIntersecting === true) === true)
    {
        drawMore();
    }
}, { root: $('grid'), rootMargin: '300px' });

function card(it)
{
    let thumb;
    if (it.k === 'model')
    {
        thumb = el('div', { class: 'athumb' }, [el('img', { alt: '', 'data-model': url(it) }), el('span', { class: 'spin' })]);
        if ((it.a?.length ?? 0) > 0)
        {
            thumb.append(el('span', { class: 'anim', text: `애니 ${it.a.length}` }));
        }
    }
    else if (it.k === 'image')
    {
        thumb = el('div', { class: 'athumb dark' }, el('img', { alt: '', class: 'pic', loading: 'lazy', src: url(it) }));
    }
    else
    {
        thumb = el('div', { class: 'athumb' }, el('span', { class: 'snd', html: SND_ICON }));
    }
    const node = el('button', { class: 'acard', type: 'button', title: it.f, 'aria-current': String(selected === it), onclick: () => select(it, true) }, [
        thumb,
        el('div', { class: 'ab' }, [
            el('div', { class: 'aname', text: it.name }),
            el('div', { class: 'ameta' }, [el('span', { class: 'pk', text: short(it.pack) }), el('span', { class: 'mt num', text: metric(it) })]),
        ]),
    ]);
    node.item = it;
    if (it.k === 'model')
    {
        seen.observe(node);
    }
    return node;
}

function drawMore()
{
    const grid = $('grid');
    grid.querySelector('.more')?.remove();
    const next = shown.slice(drawn, drawn + PAGE);
    drawn += next.length;
    grid.append(...next.map(card));
    if (drawn < shown.length)
    {
        const sentinel = el('div', { class: 'more' });
        grid.append(sentinel);
        moreObserver.observe(sentinel);
    }
}

// ── 상세 ─────────────────────────────────────────
let audio = null;
let audioUrl = '';

function layer(which)
{
    $('pv3d').hidden = which !== '3d';
    $('pvimg').hidden = which !== 'img';
    $('pvsnd').hidden = which !== 'snd';
    $('pvhint').hidden = which !== '3d';
}

function facts(target, rows)
{
    target.replaceChildren(...rows.filter(Boolean).flatMap(([k, v]) => [el('dt', { text: k }), el('dd', null, v)]));
}

function licenseNode(pack)
{
    if (pack.license === 'CC0')
    {
        return el('span', null, ['CC0 1.0 ', el('span', { class: 'badge ok', text: '출처 표기 의무 없음' })]);
    }
    const [cls, label] = /^직접 제작/.test(pack.license) === true ? ['ok', '혜성씨 제작'] : /CC0/.test(pack.license) === true ? ['ok', '출처 표기 의무 없음'] : /CC-BY/i.test(pack.license) === true ? ['warn', '크레딧 필요'] : ['warn', '확인'];
    return el('span', null, [pack.license, ' ', el('span', { class: `badge ${cls}`, text: label })]);
}

function sourceNode(pack)
{
    return pack.url !== null && pack.url !== undefined ? el('a', { href: pack.url, target: '_blank', rel: 'noopener', text: pack.source === '혜성씨' ? '혜성씨 (에셋 이슈)' : pack.source }) : pack.source;
}

async function drawWave(src)
{
    const canvas = $('wave');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    try
    {
        const data = await (await fetch(src)).arrayBuffer();
        const AC = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
        const buf = await new AC(1, 44100, 44100).decodeAudioData(data);
        if (audioUrl !== src)
        {
            return;
        }
        const ch = buf.getChannelData(0);
        const bars = 120;
        const step = Math.floor(ch.length / bars) || 1;
        const w = canvas.width / bars;
        ctx.fillStyle = '#7f9bff';
        for (let i = 0; i < bars; ++i)
        {
            let peak = 0;
            for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); ++j)
            {
                peak = Math.max(peak, Math.abs(ch[j]));
            }
            const h = Math.max(2, peak * canvas.height * 0.9);
            ctx.fillRect(i * w + 1, (canvas.height - h) / 2, Math.max(1, w - 2), h);
        }
        $('sndinfo').textContent = `${buf.duration.toFixed(2)}초 · ${bytes(data.byteLength)}`;
    }
    catch
    {
        $('sndinfo').textContent = '파형을 그리지 못했습니다';
    }
}

function playSound(src)
{
    audio?.pause();
    audio = new Audio(src);
    $('play').innerHTML = PAUSE_ICON;
    audio.addEventListener('ended', () => { $('play').innerHTML = PLAY_ICON; });
    audio.play().catch(() => { $('play').innerHTML = PLAY_ICON; });
}

async function select(it, push)
{
    selected = it;
    for (const node of $('grid').querySelectorAll('.acard'))
    {
        node.setAttribute('aria-current', String(node.item === it));
    }
    if (push === true)
    {
        history.replaceState(null, '', `#a=${encodeURIComponent(it.f)}`);
    }
    audio?.pause();
    $('pvmsg').textContent = '';
    $('dname').textContent = it.name;
    $('dpath').textContent = `assets/${it.f}`;
    $('dopen').href = url(it);
    $('dgh').href = `${REPO}blob/main/lib/${encodeURI(`assets/${it.f}`)}`;
    $('danim').hidden = true;
    $('dtags').replaceChildren(...[...new Set(words(it.name))].slice(0, 8).map((w) => el('span', { class: 'tag', text: w })));
    $('dcredit').textContent = it.pack.credit !== null ? `"${it.name}" — ${it.pack.credit}` : '출처 · 라이선스가 적혀 있지 않습니다. 에셋 이슈나 info.md 에 적어 주세요.';
    const key = it.name.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ?? '').toUpperCase()).replace(/^[A-Z]/, (c) => c.toLowerCase()).replace(/^\d/, '_$&');
    const common = [
        ['묶음', `${it.pack.title} (${it.pack.key})`],
        ['출처', sourceNode(it.pack)],
        ['라이선스', licenseNode(it.pack)],
        ['용량', bytes(it.b)],
    ];
    if (it.k === 'model')
    {
        layer('3d');
        $('dcode').textContent = `// src/game.js — MODELS\n${key}: '${it.f}',`;
        facts($('dfacts'), [['종류', it.s === 1 ? '3D 모델 (뼈)' : '3D 모델'], ...common, ['삼각형', `${fmt(it.t)}개`]]);
        $('pvmsg').textContent = '불러오는 중…';
        try
        {
            const extra = /^quaternius\/ubc-/.test(it.f) === true ? 'lib/assets/quaternius/ual-animations.glb' : undefined;
            const info = await viewer.show(url(it), { extraAnims: extra });
            if (info === null || selected !== it)
            {
                return;
            }
            $('pvmsg').textContent = '';
            const s = info.size;
            facts($('dfacts'), [
                ['종류', info.skinned === true ? '3D 모델 (뼈)' : '3D 모델'],
                ...common,
                ['삼각형', `${fmt(info.tris)}개`],
                ['크기', `${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)} m (가로 × 높이 × 깊이)`],
                info.clips.length > 0 ? ['애니', `${info.clips.length}종${extra !== undefined ? ' (ual-animations 를 입혀 봄)' : ''}`] : null,
            ]);
            if (info.clips.length > 0)
            {
                $('clip').replaceChildren(...info.clips.map((name) => el('option', { value: name, text: name, selected: name === info.current })));
                $('danim').hidden = false;
            }
        }
        catch
        {
            $('pvmsg').textContent = '이 모델을 열지 못했습니다 (텍스처 경로 · 형식 확인)';
        }
        return;
    }
    viewer.clear();
    if (it.k === 'image')
    {
        layer('img');
        $('pvimgtag').src = url(it);
        $('dcode').textContent = `// three.js 텍스처\nnew THREE.TextureLoader().load('../../lib/assets/${it.f}')`;
        facts($('dfacts'), [['종류', it.pack.key.startsWith('vfx/') === true ? '파티클 그림 (투명 PNG)' : '그림'], ...common, ['픽셀', '…']]);
        $('pvimgtag').onload = () =>
        {
            if (selected === it)
            {
                facts($('dfacts'), [['종류', it.pack.key.startsWith('vfx/') === true ? '파티클 그림 (투명 PNG)' : '그림'], ...common, ['픽셀', `${$('pvimgtag').naturalWidth} × ${$('pvimgtag').naturalHeight}`]]);
            }
        };
        return;
    }
    layer('snd');
    audioUrl = url(it);
    $('play').innerHTML = PLAY_ICON;
    $('sndinfo').textContent = '';
    $('dcode').textContent = `// src/game.js — SOUNDS\n${key}: '${it.f}',`;
    facts($('dfacts'), [['종류', '효과음'], ...common]);
    drawWave(audioUrl);
    if (push === true)
    {
        playSound(audioUrl);
    }
}

$('play').addEventListener('click', () =>
{
    if (audio !== null && audio.paused === false)
    {
        audio.pause();
        $('play').innerHTML = PLAY_ICON;
        return;
    }
    playSound(audioUrl);
});
$('wave').addEventListener('click', () => playSound(audioUrl));
$('clip').addEventListener('change', () => viewer.play($('clip').value));
$('copy').addEventListener('click', async () =>
{
    try
    {
        await navigator.clipboard.writeText($('dpath').textContent);
        $('copy').textContent = '복사함';
        setTimeout(() => { $('copy').textContent = '경로 복사'; }, 1200);
    }
    catch
    {
        $('copy').textContent = '복사 못함';
    }
});

// ── 종류 · 묶음 · 막대 ────────────────────────────────
function renderKinds()
{
    $('kinds').replaceChildren(...KINDS.map(([k, label, test]) =>
    {
        const n = items.filter(test).length;
        if (k === 'user' && n === 0)
        {
            return null;
        }
        return el('button', { class: 'chip', type: 'button', 'aria-pressed': String(kind === k), onclick: () => { kind = k; renderKinds(); filterItems(); } }, [label, el('b', { class: 'num', text: fmt(n) })]);
    }).filter(Boolean));
}

function renderBars()
{
    const rows = KINDS.slice(1).map(([k, label, test]) => [k, label, items.filter(test).length]).filter(([k, , n]) => k !== 'user' || n > 0);
    const max = Math.max(...rows.map(([, , n]) => n), 1);
    $('bars').replaceChildren(...rows.map(([k, label, n]) =>
    {
        const fill = el('div', { class: 'fill', style: 'width:0' });
        requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${Math.max(1.5, (n / max) * 100)}%`; }));
        return el('button', { class: 'bar-row', type: 'button', onclick: () => { kind = k; renderKinds(); filterItems(); $('library').scrollIntoView({ behavior: 'smooth' }); } }, [
            el('span', { text: label }), el('span', { class: 'track' }, fill), el('b', { class: 'num', text: fmt(n) }),
        ]);
    }));
}

function renderMine()
{
    const mine = packs.filter((p) => p.source === '혜성씨');
    $('mine').replaceChildren(...(mine.length > 0 ? mine.map((p) =>
    {
        const n = items.filter((it) => it.pack === p).length;
        return el('button', { class: 'mine-card', type: 'button', onclick: () => { kind = 'user'; $('pack').value = p.key; renderKinds(); filterItems(); $('library').scrollIntoView({ behavior: 'smooth' }); } }, [
            el('b', { text: p.title }),
            el('span', { text: p.about }),
            el('span', { text: `${n}개 · ${bytes(p.bytes)} · ${p.license}${p.updated ? ` · ${p.updated.slice(0, 10)}` : ''}` }),
        ]);
    }) : [el('p', { class: 'empty', text: '아직 올린 리소스가 없습니다. 위에서 올리면 1~2분 뒤 여기와 라이브러리 \'내 리소스\' 에 나옵니다.' })]));
}

// ── 내 리소스 넣기 ─────────────────────────────────
const USABLE = /\.(glb|gltf|bin|png|jpe?g|webp|ogg|mp3|wav|zip)$/i;
const LIMIT = 25 * 1048576;
let dropped = [];

function slug(text)
{
    return text.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

function issueUrl()
{
    const name = slug($('f-name').value);
    const lic = $('f-lic').value;
    const src = $('f-src').value.trim();
    const params = new URLSearchParams({
        template: 'asset.yml',
        title: `에셋: ${name || '이름'}`,
        name,
        what: $('f-what').value.trim(),
        source: src !== '' ? `${lic} — ${src}` : lic,
        usage: $('f-usage').value.trim(),
    });
    return `${REPO}issues/new?${params.toString().replaceAll('+', '%20')}`;
}

function refreshLinks()
{
    $('go-issue').href = issueUrl();
    $('go-repo').href = LINKS.upload;
}

function note(html)
{
    $('upnote').innerHTML = html;
    $('upnote').hidden = false;
}

function warn(list)
{
    $('upwarns').replaceChildren(...list.map(([cls, text]) => el('li', { class: cls, text })));
}

async function inspect(file)
{
    for (const li of $('uplist').children)
    {
        li.setAttribute('aria-current', String(li.file === file));
    }
    $('upname').textContent = file.name;
    $('upimg').hidden = true;
    $('up3d').hidden = true;
    $('upmsg').textContent = '';
    const ext = file.name.split('.').pop().toLowerCase();
    const base = [['파일', file.name], ['용량', bytes(file.size)]];
    const notes = [];
    if (file.size > LIMIT)
    {
        notes.push(['bad', '25MB 를 넘습니다 — 이슈 · 웹 업로드로는 안 올라갑니다. GitHub Desktop 으로 lib/assets/user/ 에 넣어 push 하세요.']);
    }
    if (['fbx', 'blend', 'obj'].includes(ext) === true)
    {
        upViewer.clear();
        $('upmsg').textContent = `.${ext} 는 브라우저 게임에서 못 씁니다`;
        facts($('upfacts'), base);
        warn([...notes, ['bad', 'Blender 에서 glTF 2.0 (.glb) 로 내보내 주세요 — File › Export › glTF 2.0, 형식 glb, Apply Modifiers · +Y Up.']]);
        return;
    }
    if (ext === 'glb' || ext === 'gltf')
    {
        $('up3d').hidden = false;
        $('upmsg').textContent = '여는 중…';
        const { manager, urls, missing } = localManager(dropped);
        try
        {
            const info = await upViewer.show(urls.get(file.name), { manager });
            $('upmsg').textContent = '';
            const s = info.size;
            facts($('upfacts'), [
                ...base,
                ['삼각형', `${fmt(info.tris)}개`],
                ['크기', `${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)} m`],
                ['뼈', info.skinned === true ? '있음' : '없음'],
                ['애니', info.clips.length > 0 ? info.clips.join(', ') : '없음'],
            ]);
            if (missing.length > 0)
            {
                notes.push(['bad', `빠진 파일: ${[...new Set(missing)].join(', ')} — 같이 끌어 놓거나 glb 로 묶어 내보내세요.`]);
            }
            if (s.y > 30 || Math.max(s.x, s.z) > 60)
            {
                notes.push(['', `높이가 ${s.y.toFixed(1)}m 입니다 — 단위가 cm 로 나온 것 같습니다. 내보낼 때 Apply Scale 을 켜거나 크기를 0.01 로.`]);
            }
            else if (s.y < 0.05 && s.y > 0)
            {
                notes.push(['', `높이가 ${s.y.toFixed(3)}m 로 아주 작습니다. 게임에서 키워 쓰거나 내보낼 때 크기를 확인하세요.`]);
            }
            if (info.tris > 60000)
            {
                notes.push(['', `삼각형이 ${fmt(info.tris)}개로 많습니다. 여러 개 띄우면 느릴 수 있습니다 (캐릭터는 2만 개 아래 권장).`]);
            }
            if (notes.length === 0)
            {
                notes.push(['ok', '문제없이 열립니다. 게임에서 그대로 쓸 수 있습니다.']);
            }
            warn(notes);
        }
        catch
        {
            $('upmsg').textContent = '이 파일을 열지 못했습니다';
            facts($('upfacts'), base);
            warn([...notes, ['bad', `glTF 로 읽지 못했습니다${missing.length > 0 ? ` (빠진 파일: ${[...new Set(missing)].join(', ')})` : ''}. Blender 에서 glb 로 다시 내보내 보세요.`]]);
        }
        return;
    }
    upViewer.clear();
    if (/^(png|jpe?g|webp)$/.test(ext) === true)
    {
        $('upimg').hidden = false;
        const img = $('upimgtag');
        img.onload = () =>
        {
            const w = img.naturalWidth;
            const h = img.naturalHeight;
            const pow2 = (n) => (n & (n - 1)) === 0;
            facts($('upfacts'), [...base, ['픽셀', `${w} × ${h}`]]);
            warn([...notes, pow2(w) === true && pow2(h) === true ? ['ok', '그림으로 바로 쓸 수 있습니다.'] : ['', '텍스처로 쓸 거면 가로 · 세로를 2의 거듭제곱(256 · 512 · 1024)으로 맞추면 좋습니다. UI 그림은 그대로 괜찮습니다.']]);
        };
        img.src = URL.createObjectURL(file);
        return;
    }
    if (/^(ogg|mp3|wav)$/.test(ext) === true)
    {
        $('upmsg').textContent = '▶ 재생 중';
        audio?.pause();
        audio = new Audio(URL.createObjectURL(file));
        audio.play().catch(() => { $('upmsg').textContent = '눌러서 재생'; });
        audio.addEventListener('loadedmetadata', () => facts($('upfacts'), [...base, ['길이', `${audio.duration.toFixed(2)}초`]]));
        facts($('upfacts'), base);
        const bigWav = ext === 'wav' && file.size > 2 * 1048576;
        warn([...notes, bigWav === true ? ['', 'wav 가 큽니다. ogg 로 바꾸면 10분의 1 정도로 줄어듭니다.'] : ['ok', '효과음으로 바로 쓸 수 있습니다.']]);
        return;
    }
    $('upmsg').textContent = ext === 'zip' ? 'zip 은 올린 뒤 풀어서 검사합니다' : '';
    facts($('upfacts'), base);
    warn([...notes, ext === 'zip' ? ['', '안의 .glb · .gltf(+.bin · 텍스처) · 그림 · 소리만 씁니다. 미리 보려면 zip 을 풀어 파일을 끌어 놓으세요.'] : ext === 'bin' ? ['', '.gltf 와 같이 끌어 놓아야 열립니다.'] : ['bad', '쓰지 않는 형식입니다.']]);
}

function addFiles(list)
{
    dropped = [...dropped, ...list].filter((f, i, all) => all.findIndex((g) => g.name === f.name) === i);
    $('uplist').replaceChildren(...dropped.map((f) =>
    {
        const ok = USABLE.test(f.name) === true && f.size <= LIMIT;
        const li = el('li', { onclick: () => inspect(f) }, [
            el('span', { class: 'nm', text: f.name }),
            el('span', { class: 'sz num', text: bytes(f.size) }),
            el('span', { class: `badge ${ok === true ? 'ok' : 'warn'}`, text: ok === true ? '쓸 수 있음' : f.size > LIMIT ? '25MB 넘음' : '형식 확인' }),
        ]);
        li.file = f;
        return li;
    }));
    if ($('f-name').value.trim() === '' && dropped.length > 0)
    {
        $('f-name').value = slug(dropped[0].name);
    }
    refreshLinks();
    const first = dropped.find((f) => /\.(glb|gltf)$/i.test(f.name) === true) ?? dropped[0];
    if (first !== undefined)
    {
        inspect(first);
    }
}

const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) =>
{
    e.preventDefault();
    drop.classList.remove('over');
    addFiles([...e.dataTransfer.files]);
});
$('files').addEventListener('change', () => addFiles([...$('files').files]));
for (const id of ['f-name', 'f-what', 'f-lic', 'f-src', 'f-usage'])
{
    $(id).addEventListener('input', refreshLinks);
}
$('f-name').addEventListener('blur', () => { $('f-name').value = slug($('f-name').value); refreshLinks(); });
$('go-issue').addEventListener('click', (e) =>
{
    if (slug($('f-name').value) === '' || $('f-what').value.trim() === '')
    {
        e.preventDefault();
        note('<b>묶음 이름</b>과 <b>무엇인가</b>를 먼저 적어 주세요.');
        ($('f-name').value.trim() === '' ? $('f-name') : $('f-what')).focus();
        return;
    }
    note(`새 탭의 GitHub 이슈에서 <b>'파일' 칸에 ${dropped.length > 1 ? '같은 파일들(여러 개면 zip 하나로)' : '같은 파일'}</b>을 끌어 놓고 <b>Submit new issue</b> 를 누르세요. 1~2분 뒤 이 페이지 '내 리소스' 에 나오고 이슈는 저절로 닫힙니다.`);
});
$('go-repo').addEventListener('click', () =>
{
    note(`새 탭의 GitHub 업로드 화면에 <b>폴더째(${slug($('f-name').value) || '묶음-이름'}/)</b> 끌어 놓고 <b>Commit changes</b> 를 누르세요. 설명 · 라이선스를 붙이려면 'info.md 받기' 로 받은 파일을 그 폴더에 같이 넣으세요. 목록은 저절로 다시 만들어집니다.`);
});
$('go-info').addEventListener('click', () =>
{
    const lic = $('f-lic').value;
    const src = $('f-src').value.trim();
    const text = [
        `# ${slug($('f-name').value) || '묶음-이름'}`,
        '',
        $('f-what').value.trim() || '(무엇인가 — 한 줄 설명)',
        '',
        `- 출처 · 라이선스: ${src !== '' ? `${lic} — ${src}` : lic}`,
        $('f-usage').value.trim() !== '' ? `- 쓰는 법: ${$('f-usage').value.trim().replace(/\s*\n\s*/g, ' · ')}` : null,
        `- 수정: ${new Date().toISOString()}`,
        '',
    ].filter((l) => l !== null).join('\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/markdown' })), download: 'info.md' });
    a.click();
});

// ── 시작 ─────────────────────────────────────────
for (const id of ['pack', 'sort', 'anim'])
{
    $(id).addEventListener('change', filterItems);
}
let typing = 0;
$('q').addEventListener('input', () =>
{
    clearTimeout(typing);
    typing = setTimeout(filterItems, 150);
});
addEventListener('keydown', (e) =>
{
    if (e.key === '/' && document.activeElement?.matches('input, textarea, select') !== true)
    {
        e.preventDefault();
        $('q').focus();
    }
});
refreshLinks();
layer('3d');
$('pvmsg').textContent = '왼쪽에서 리소스를 고르세요';

fetch('lib/assets/catalog.json', { cache: 'no-store' })
    .then((res) => res.json())
    .then((catalog) =>
    {
        packs = catalog.packs;
        items = catalog.items.map((it) =>
        {
            const pack = packs[it.p];
            const name = it.f.split('/').pop().replace(/\.[a-z0-9]+$/i, '');
            const hay = [it.f.toLowerCase(), words(name).join(' '), pack.key, pack.title.toLowerCase(), (it.a ?? []).join(' ').toLowerCase()].join(' ');
            return { ...it, pack, name, hay };
        });
        $('total').textContent = fmt(items.length);
        $('str').textContent = `묶음 ${packs.length} · 파일 ${fmt(items.length)} · ${bytes(catalog.bytes ?? 0)}`;
        $('pack').replaceChildren(el('option', { value: '', text: '모든 묶음' }), ...packs.map((p) => el('option', { value: p.key, text: `${p.key} (${items.filter((it) => it.pack === p).length})` })));
        renderKinds();
        renderBars();
        renderMine();
        filterItems();
        const want = new URLSearchParams(location.hash.slice(1)).get('a');
        const start = items.find((it) => it.f === want) ?? items.find((it) => it.f === 'kenney/nature-kit/tree_oak.glb') ?? shown[0];
        if (start !== undefined)
        {
            select(start, false);
        }
        if (want !== null)
        {
            $('library').scrollIntoView();
        }
    })
    .catch(() =>
    {
        $('grid').replaceChildren(el('p', { class: 'empty', text: '리소스 목록(lib/assets/catalog.json)을 불러오지 못했습니다.' }));
    });
