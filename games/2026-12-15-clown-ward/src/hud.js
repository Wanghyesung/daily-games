// 기능 : 화면 글 · 표시 — 손전등 막대 · 목숨 · 층 · 열쇠 · 줍기 안내 · '들켰다' · 큰 글 · 공포 붉음 · 잡힘 번쩍
const $ = (id) => document.getElementById(id);

export function createHud(ui)
{
    let alertTimer = 0;
    let bannerTimer = 0;
    let lastPrompt = null;

    function show(el, ms)
    {
        el.classList.remove('hidden');
        el.classList.remove('fade');
        void el.offsetWidth;
        el.classList.add('fade');
        return setTimeout(() => el.classList.add('hidden'), ms);
    }

    return {
        score: (n) => ui.score(n),
        battery: (k) =>
        {
            ui.hp(k);
            $('hp').classList.toggle('low', k < 0.2);
        },
        floor: (name) => ui.wave(name),
        keys: (n, need) =>
        {
            $('keys').textContent = `${n} / ${need}`;
            $('keys').classList.toggle('done', n >= need);
        },
        lives: (n) =>
        {
            $('lives').innerHTML = '';
            for (let i = 0; i < 3; ++i)
            {
                const b = document.createElement('i');
                b.className = i < n ? 'life' : 'life lost';
                $('lives').appendChild(b);
            }
        },
        prompt: (text) =>
        {
            if (text !== lastPrompt)
            {
                lastPrompt = text;
                $('prompt').textContent = text;
                $('prompt').classList.toggle('hidden', text === '');
            }
        },
        alert: (text) =>
        {
            clearTimeout(alertTimer);
            $('alert').textContent = text;
            alertTimer = show($('alert'), 1200);
        },
        banner: (title, sub) =>
        {
            clearTimeout(bannerTimer);
            $('bannerTitle').textContent = title;
            $('bannerSub').textContent = sub;
            bannerTimer = show($('banner'), 2200);
        },
        fear: (k) => { $('fear').style.opacity = String(k); },
        hit: () => show($('hitflash'), 500),
    };
}
