// 기능 : 게임 흐름 — 선술집 탁자 · 던짐 → 붙잡기 · 다시 굴리기 → 적기(점수 세기) → 목표 넘김 → 상점 → 다음 탁자
//   점수 규칙은 rules.js, 주사위 그림 · 굴림은 dice.js, 화면 글은 hud.js
import * as THREE from 'three';
import { spawn, clipsOf, animator, flash } from './engine/assets.js';
import { play } from './engine/sfx.js';
import { createParticles, floatText, groundRing } from './engine/fx.js';
import { newDie, evaluate, carve, shopOffers, planTwists } from './rules.js';
import { createDieMesh, refreshDie, startRoll, startSlide, stepDie, isMoving } from './dice.js';
import { createHud } from './hud.js';

export const INFO = {
    title: '뼈주사위 선술집',
    sub: '주사위 다섯 개를 붙잡고 다시 굴려 족보를 맞추고, 부적과 새긴 면으로 일곱 탁자의 목표를 넘겨라',
    help: '클릭 · 1~5 붙잡기 · Space 다시 굴리기 · Enter 적기 · 상점: 1~3 사기 · R 새로 고침 · Enter 다음 · Esc · M 소리',
    world: { sky: 0x1a120c, fog: [16, 34], offset: [0, 10.5, 7.2], bloom: 0.35, shadowSize: 10 },
};

export const MODELS = {
    keeper: 'kenney/graveyard-kit/character-skeleton.glb',
    candles: 'kenney/graveyard-kit/candle-multiple.glb',
    barrel: 'kenney/mini-dungeon/barrel.glb',
    chest: 'kenney/mini-dungeon/chest.glb',
    chair: 'kenney/mini-dungeon/chair.glb',
    coin: 'kenney/mini-dungeon/coin.glb',
    column: 'kenney/mini-dungeon/column.glb',
};

export const SOUNDS = {
    clack: ['audio/impact-sounds/impactWood_light_000.ogg', 'audio/impact-sounds/impactWood_light_001.ogg', 'audio/impact-sounds/impactWood_light_002.ogg', 'audio/impact-sounds/impactWood_light_003.ogg'],
    shake: ['audio/rpg-audio/cloth1.ogg', 'audio/rpg-audio/cloth3.ogg'],
    hold: 'audio/interface-sounds/select_002.ogg',
    release: 'audio/interface-sounds/select_005.ogg',
    tick: ['audio/interface-sounds/tick_001.ogg', 'audio/interface-sounds/tick_002.ogg'],
    coins: ['audio/rpg-audio/handleCoins.ogg', 'audio/rpg-audio/handleCoins2.ogg'],
    clear: 'audio/interface-sounds/confirmation_002.ogg',
    fail: 'audio/interface-sounds/error_006.ogg',
    deny: 'audio/interface-sounds/error_002.ogg',
    buy: 'audio/interface-sounds/confirmation_001.ogg',
    big: 'audio/impact-sounds/impactBell_heavy_000.ogg',
};

const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];

export function createGame({ world, input, data, rng, ui })
{
    const { scene, camera } = world;
    const R = data.rules;
    const F = data.feel;
    const fx = createParticles(scene);
    const hud = createHud(data);
    const half = F.dieSize / 2;

    // ── 무대: 펠트 탁자 · 나무 테두리 · 바닥 · 촛불 · 소품 · 주인장
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(10, 6.6), new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 1 }));
    felt.rotation.x = -Math.PI / 2;
    felt.position.z = 0.2;
    felt.receiveShadow = true;
    scene.add(felt);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.8 });
    for (const [w, d, x, z] of [[10.8, 0.4, 0, -3.3], [10.8, 0.4, 0, 3.7], [0.4, 7.4, -5.2, 0.2], [0.4, 7.4, 5.2, 0.2]])
    {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), wood);
        rim.position.set(x, 0.1, z);
        rim.castShadow = true;
        rim.receiveShadow = true;
        scene.add(rim);
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.2;
    floor.receiveShadow = true;
    scene.add(floor);
    const keepRow = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshStandardMaterial({ color: 0x173f2a, roughness: 1 }));
    keepRow.rotation.x = -Math.PI / 2;
    keepRow.position.set(0, 0.01, 2.65);
    scene.add(keepRow);
    for (const [key, h, x, y, z, ry] of [['candles', 0.7, -4.4, 0, -2.6, 0], ['candles', 0.7, 4.4, 0, -2.6, 1],
        ['barrel', 1.6, -7.5, -2.2, -4, 0], ['barrel', 1.6, -8.6, -2.2, -2.6, 1], ['chest', 1.0, 7.6, -2.2, -3.6, -0.6], ['chair', 2.0, 7.2, -2.2, -1.6, -1.4],
        ['column', 6, -9, -2.2, -6, 0], ['column', 6, 9, -2.2, -6, 0]])
    {
        const o = spawn(key, { height: h });
        o.position.set(x, y, z);
        o.rotation.y = ry;
        scene.add(o);
    }
    for (const x of [-4.4, 4.4])
    {
        const light = new THREE.PointLight(0xffa64d, 6, 9, 1.6);
        light.position.set(x, 1.2, -2.6);
        scene.add(light);
    }
    const keeper = spawn('keeper', { height: 2.3 });
    keeper.position.set(0, -1.3, -4.6);
    scene.add(keeper);
    const keeperAnim = animator(keeper, clipsOf('keeper'));
    keeperAnim.play('idle');
    const coinPile = new THREE.Group();
    coinPile.position.set(-4.4, 0, 3.0);
    scene.add(coinPile);

    // ── 주사위
    let dice = [];
    const meshes = [];
    const rings = [];
    for (let i = 0; i < R.dice; ++i)
    {
        const m = createDieMesh(newDie(), F.dieSize, data.faces);
        m.position.set(holdSpot(i).x, half, 2.65);
        scene.add(m);
        meshes.push(m);
        const ring = groundRing(scene, { radius: 0.72, color: 0x7fe0c0, opacity: 0.75 });
        ring.visible = false;
        rings.push(ring);
    }
    const ray = new THREE.Raycaster();
    const focus = new THREE.Vector3(0, 0, 0.6);

    // ── 판 상태
    let phase = 'intro';
    let timer = 0;
    let tableIdx = 0;
    let twists = [];
    let tableScore = 0;
    let throwsLeft = 0;
    let rerollsLeft = 0;
    let rerollsUsed = 0;
    let coins = 0;
    let charms = [];
    let up = [];          // 주사위마다 위를 보는 면 번호
    let held = [];
    let offers = [];
    let ev = null;
    let count = null;     // 점수 세기 { ev, step, t }
    let result = null;

    function holdSpot(i) { return new THREE.Vector3((i - (R.dice - 1) / 2) * 1.25, half, 2.65); }
    const twistOf = () => data.twists.find((t) => t.id === twists[tableIdx]);
    const target = () => data.tables[tableIdx].target;
    const throwsPerTable = () => R.throws - (twists[tableIdx] === 'threeThrows' || twists[tableIdx] === 'boss' ? 1 : 0);
    const rerollsPerThrow = () => R.rerolls + charms.filter((c) => c.kind === 'extraReroll').length - (twists[tableIdx] === 'oneReroll' || twists[tableIdx] === 'boss' ? 1 : 0);

    function setCoins(n)
    {
        coins = n;
        hud.coins(coins);
        while (coinPile.children.length < Math.min(24, coins))
        {
            const c = spawn('coin', { height: 0.14, shadow: false });
            const k = coinPile.children.length;
            c.position.set((k % 3) * 0.32 - 0.3, Math.floor(k / 3) * 0.1, (k % 2) * 0.2);
            coinPile.add(c);
        }
        while (coinPile.children.length > Math.min(24, coins))
        {
            coinPile.remove(coinPile.children[coinPile.children.length - 1]);
        }
    }

    // 붙잡지 않은 주사위를 탁자 위 빈자리로 던진다
    function throwDice()
    {
        const spots = held.map((h, i) => (h === true ? meshes[i].position.clone() : null));
        for (let i = 0; i < R.dice; ++i)
        {
            if (held[i] === true) { continue; }
            let p = null;
            for (let tries = 0; tries < 40; ++tries)
            {
                p = new THREE.Vector3(rng.range(-3.6, 3.6), half, rng.range(-2.4, 1.2));
                if (spots.every((s) => s === null || s.distanceTo(p) > F.dieSize * 1.5)) { break; }
            }
            spots[i] = p;
            up[i] = Math.floor(rng() * 6);
            const from = new THREE.Vector3(rng.range(-1.5, 1.5), F.throwHeight + half, 4.2);
            startRoll(meshes[i], { from, to: p, faceIdx: up[i], delay: i * F.rollStagger, time: F.rollTime, bounces: F.bounces, height: F.throwHeight, rng });
        }
        play('shake');
        ev = null;
        hud.preview(null);
        rings.forEach((r) => { r.visible = false; });
        phase = 'rolling';
    }

    function startThrow()
    {
        held = held.map(() => false);
        rerollsLeft = rerollsPerThrow();
        rerollsUsed = 0;
        hud.counts(throwsLeft, rerollsLeft);
        meshes.forEach((m) => { m.userData.rim.visible = false; });
        throwDice();
    }

    function startTable()
    {
        tableScore = 0;
        throwsLeft = throwsPerTable();
        const t = data.tables[tableIdx];
        hud.table(tableIdx, t.name, twistOf());
        hud.goal(0, t.target);
        hud.banner(t.name, `목표 ${t.target} · ${twistOf().name}${twistOf().id === 'none' ? '' : ` — ${twistOf().desc}`}`);
        play(twists[tableIdx] === 'boss' ? 'big' : 'clear', { volume: 0.6 });
        keeperAnim.play(twists[tableIdx] === 'boss' ? 'emote-no' : 'emote-yes', { once: true, then: 'idle' });
        phase = 'intro';
        timer = 1.6;
    }

    function refreshPreview()
    {
        ev = evaluate(up.map((f, i) => dice[i].faces[f]), data, { charms, twist: twists[tableIdx], rerollsUsed, isLast: throwsLeft === 1 });
        hud.preview(ev);
        const inSet = new Set(ev.steps.map((s) => s.i));
        rings.forEach((r, i) => { r.visible = inSet.has(i); r.position.set(meshes[i].position.x, 0.03, meshes[i].position.z); });
    }

    function toggleHold(i)
    {
        held[i] = !held[i];
        meshes[i].userData.rim.visible = held[i];
        play(held[i] === true ? 'hold' : 'release');
        if (held[i] === true)
        {
            meshes[i].userData.home = meshes[i].position.clone();
            startSlide(meshes[i], holdSpot(i), 0.18);
        }
        else
        {
            startSlide(meshes[i], meshes[i].userData.home ?? new THREE.Vector3(0, half, 0), 0.18);
        }
    }

    function pickDie()
    {
        ray.setFromCamera(new THREE.Vector2((input.mouse.x / window.innerWidth) * 2 - 1, -(input.mouse.y / window.innerHeight) * 2 + 1), camera);
        const hit = ray.intersectObjects(meshes, false)[0];
        return hit === undefined ? -1 : meshes.indexOf(hit.object);
    }

    function handleChoose()
    {
        let pick = input.mouse.clicked === true ? pickDie() : -1;
        KEYS.forEach((k, i) => { if (input.wasPressed(k) === true) { pick = i; } });
        if (pick >= 0)
        {
            toggleHold(pick);
        }
        if (input.wasPressed('Space') === true)
        {
            if (rerollsLeft > 0 && held.some((h) => h === false))
            {
                rerollsLeft -= 1;
                rerollsUsed += 1;
                hud.counts(throwsLeft, rerollsLeft);
                throwDice();
                return;
            }
            play('deny');
        }
        if (input.wasPressed('Enter') === true)
        {
            count = { ev, step: 0, t: 0 };
            phase = 'counting';
        }
    }

    // 주사위마다 점수가 떠오르고, 끝나면 합을 크게 보여 준다
    function handleCounting(dt)
    {
        count.t -= dt;
        if (count.t > 0) { return; }
        const s = count.ev.steps[count.step];
        if (s !== undefined)
        {
            const m = meshes[s.i];
            flash(m, 0xffd27a, 0.1);
            floatText(camera, m.position.clone().setY(1.2), `+${s.add}${s.addMult > 0 ? ` 배수+${s.addMult}` : ''}${s.coins > 0 ? ` 동전+${s.coins}` : ''}`, { color: s.addMult > 0 ? '#ff8a65' : '#ffe08a' });
            play('tick', { pitch: 1 + count.step * 0.08 });
            fx.burst(m.position, { tex: 'star_06.png', count: 6, speed: 2, size: 0.35, color: 0xffd27a });
            count.step += 1;
            count.t = F.countStep;
            return;
        }
        const e = count.ev;
        tableScore += e.total;
        game.score += e.total;
        ui.score(game.score);
        hud.goal(tableScore, target());
        if (e.coins > 0) { setCoins(coins + e.coins); play('coins'); }
        floatText(camera, new THREE.Vector3(0, 1.5, -0.5), `${e.name} ${e.total}`, { color: '#ffd166', size: 2.2 });
        world.addShake(Math.min(0.8, 0.15 + e.total / 800));
        play(e.total >= target() * 0.4 ? 'big' : 'clack', { volume: 0.7 });
        throwsLeft -= 1;
        hud.counts(throwsLeft, 0);
        if (tableScore >= target())
        {
            const purse = charms.filter((c) => c.kind === 'throwCoins').reduce((a, c) => a + c.value, 0);
            const gain = data.tables[tableIdx].reward + throwsLeft * (R.coinPerThrowLeft + purse);
            setCoins(coins + gain);
            hud.banner('목표 넘김!', `동전 +${gain}`);
            play('clear');
            play('coins');
            keeperAnim.play('emote-yes', { once: true, then: 'idle' });
            fx.burst(new THREE.Vector3(0, 0.5, 0), { tex: 'star_06.png', count: 40, speed: 6, size: 0.6, life: 0.9, color: 0xffd166, up: 5 });
            phase = tableIdx === data.tables.length - 1 ? 'win' : 'cleared';
            timer = 1.6;
        }
        else if (throwsLeft <= 0)
        {
            hud.banner('잔이 바닥났다', `${tableScore} / ${target()}`);
            play('fail');
            keeperAnim.play('emote-no', { once: true, then: 'idle' });
            world.addShake(0.6);
            phase = 'lost';
            timer = 1.8;
        }
        else
        {
            phase = 'between';
            timer = 0.7;
        }
    }

    function openShop()
    {
        offers = shopOffers(data, charms.map((c) => c.id), rng);
        hud.banner(null);
        hud.shop(offers, coins, charms.length >= R.charmSlots);
        phase = 'shop';
    }

    function buy(i)
    {
        const o = offers[i];
        if (phase !== 'shop' || o === undefined || o.sold === true) { return; }
        if (o.row.price > coins || (o.type === 'charm' && charms.length >= R.charmSlots)) { play('deny'); return; }
        setCoins(coins - o.row.price);
        o.sold = true;
        if (o.type === 'charm')
        {
            charms.push(o.row);
            hud.charms(charms);
        }
        else
        {
            const at = carve(dice, o.row);
            if (at !== null)
            {
                refreshDie(meshes[at.die], dice[at.die], data.faces);
                flash(meshes[at.die], 0xffd27a, 0.3);
                fx.burst(meshes[at.die].position, { tex: 'magic_02.png', count: 14, speed: 3, size: 0.6, color: 0xffd166 });
            }
        }
        play('buy');
        play('coins');
        hud.shop(offers, coins, charms.length >= R.charmSlots);
    }

    function nextTable()
    {
        if (phase !== 'shop') { return; }
        hud.shop(null);
        tableIdx += 1;
        game.level = tableIdx + 1;
        startTable();
    }

    hud.shopHandlers.buy = buy;
    hud.shopHandlers.next = nextTable;
    hud.shopHandlers.refresh = () =>
    {
        if (phase !== 'shop') { return; }
        if (coins < R.shopRefresh) { play('deny'); return; }
        setCoins(coins - R.shopRefresh);
        offers = shopOffers(data, charms.map((c) => c.id), rng);
        play('shake');
        hud.shop(offers, coins, charms.length >= R.charmSlots);
    };

    const game = {
        score: 0,
        level: 1,
        alive: true,
        reset()
        {
            dice = Array.from({ length: R.dice }, newDie);
            meshes.forEach((m, i) => refreshDie(m, dice[i], data.faces));
            up = dice.map(() => 2);
            held = dice.map(() => false);
            twists = planTwists(data, rng);
            charms = [];
            hud.charms(charms);
            hud.shop(null);
            setCoins(R.startCoins);
            tableIdx = 0;
            game.score = 0;
            game.level = 1;
            game.alive = true;
            result = null;
            ui.score(0);
            startTable();
        },
        update(dt)
        {
            let hit = 0;
            meshes.forEach((m) => { hit = Math.max(hit, stepDie(m, dt)); });
            if (hit > 0.25)
            {
                play('clack', { volume: Math.min(1, hit), pitch: 0.9 + rng() * 0.3 });
            }
            fx.update(dt);
            keeperAnim.update(dt);
            timer -= dt;
            if (phase === 'intro' && timer <= 0) { hud.banner(null); startThrow(); }
            else if (phase === 'rolling' && meshes.every((m) => isMoving(m) === false))
            {
                meshes.forEach((m, i) => { if (held[i] === false) { fx.burst(m.position.clone().setY(0.1), { tex: 'smoke_03.png', count: 3, speed: 0.8, size: 0.5, color: 0x9a8a70, up: 0.4, life: 0.4 }); } });
                phase = 'choose';
                refreshPreview();
            }
            else if (phase === 'choose')
            {
                handleChoose();
                rings.forEach((r, i) => r.position.set(meshes[i].position.x, 0.03, meshes[i].position.z));
            }
            else if (phase === 'counting') { handleCounting(dt); }
            else if (phase === 'between' && timer <= 0) { startThrow(); }
            else if (phase === 'cleared' && timer <= 0) { openShop(); }
            else if (phase === 'shop')
            {
                [0, 1, 2].forEach((i) => { if (input.wasPressed(KEYS[i]) === true) { buy(i); } });
                if (input.wasPressed('KeyR') === true) { hud.shopHandlers.refresh(); }
                if (input.wasPressed('Enter') === true) { nextTable(); }
            }
            else if ((phase === 'lost' || phase === 'win') && timer <= 0 && result === null)
            {
                hud.banner(null);
                game.alive = phase === 'win';
                result = { over: true, score: game.score, title: phase === 'win' ? '주인장을 이겼다' : '빈털터리', note: `탁자 ${tableIdx + 1}/${data.tables.length} · 동전 ${coins}` };
                return result;
            }
            return null;
        },
        view(dt)
        {
            world.follow(focus, dt, true);
        },
    };
    return game;
}
