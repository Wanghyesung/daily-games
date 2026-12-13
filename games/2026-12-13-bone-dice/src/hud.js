// 기능 : 화면 글(HTML) — 테이블 · 목표 막대 · 족보 미리 보기 · 부적 줄 · 상점 · 큰 글
const $ = (id) => document.getElementById(id);

export function createHud(data)
{
    const shopHandlers = { buy: () => {}, refresh: () => {}, next: () => {} };
    // 버튼이 포커스를 가져가면 Enter 가 버튼 클릭과 게임 키로 두 번 먹는다 — 마우스로 눌러도 포커스를 주지 않는다
    for (const id of ['refresh', 'next'])
    {
        $(id).addEventListener('mousedown', (e) => e.preventDefault());
    }
    $('refresh').addEventListener('click', () => shopHandlers.refresh());
    $('next').addEventListener('click', () => shopHandlers.next());

    return {
        shopHandlers,
        table(index, name, twist)
        {
            $('wave').textContent = `${name} ${index + 1}/${data.tables.length}`;
            $('twist').textContent = twist.id === 'none' ? '규칙 없음' : `${twist.name} — ${twist.desc}`;
        },
        goal(score, target)
        {
            $('goal').style.width = `${Math.min(1, score / target) * 100}%`;
            $('goaltext').textContent = `${score} / ${target}`;
        },
        coins(n)
        {
            $('coins').textContent = String(n);
            $('shopcoins').textContent = String(n);
        },
        counts(throwsLeft, rerollsLeft)
        {
            $('counts').textContent = `남은 잔 ${throwsLeft} · 다시 굴림 ${rerollsLeft}`;
        },
        preview(ev)
        {
            if (ev === null)
            {
                $('preview').textContent = '굴리는 중…';
                return;
            }
            const times = ev.times > 1 ? ` × ${ev.times}` : '';
            $('preview').innerHTML = `<em>${ev.name}</em> &nbsp;${ev.points} × ${ev.mult}${times} = <em>${ev.total}</em>`;
        },
        charms(list)
        {
            $('charms').innerHTML = list.map((c) => `<div class="chip"><b>${c.name}</b><span>${c.desc}</span></div>`).join('');
        },
        banner(text, sub = '')
        {
            const el = $('banner');
            el.classList.toggle('hidden', text === null);
            if (text !== null)
            {
                el.innerHTML = `${text}${sub !== '' ? `<small>${sub}</small>` : ''}`;
            }
        },
        shop(offers, coins, full)
        {
            $('shop').classList.toggle('hidden', offers === null);
            if (offers === null) { return; }
            $('offers').innerHTML = '';
            offers.forEach((o, i) =>
            {
                const b = document.createElement('button');
                b.type = 'button';
                const kind = o.type === 'charm' ? '부적' : '면 새김';
                b.className = `offer${o.sold === true ? ' sold' : ''}${o.row.price > coins || (o.type === 'charm' && full) ? ' poor' : ''}`;
                b.innerHTML = `<i>${kind} · ${i + 1}</i><b>${o.row.name}</b><span>${o.row.desc}</span><b>동전 ${o.row.price}</b>`;
                b.addEventListener('mousedown', (e) => e.preventDefault());
                b.addEventListener('click', () => shopHandlers.buy(i));
                $('offers').appendChild(b);
            });
            $('refresh').firstChild.textContent = `새로 고침 (동전 ${data.rules.shopRefresh}) `;
        },
    };
}
