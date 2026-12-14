// 기능 : 삐에로 병동 — 어두운 폐쇄병동 3층에서 손전등 하나로 열쇠를 모아 비상구로 빠져나간다. 삐에로를 피하고, 집중광으로 잠깐 얼리고, 사물함에 숨는다
//   숫자는 data.js, 모델 · 소리 이름은 lib/assets LIST.md
import * as THREE from 'three';
import { spawn, clipsOf, animator, flash } from './engine/assets.js';
import { groundPoint } from './engine/world.js';
import { play } from './engine/sfx.js';
import { createParticles, floatText } from './engine/fx.js';
import { buildWard } from './ward.js';
import { createClown } from './clown.js';
import { createHud } from './hud.js';
import { furnish } from './floor.js';
import { createTorch } from './torch.js';

export const INFO = {
    title: '삐에로 병동',
    sub: '불을 켜면 길이 보이고, 그 녀석도 나를 본다 — 열쇠를 모아 세 층을 빠져나가라',
    help: 'WASD 걷기 · Shift 달리기(소리) · 마우스 비추기 · 왼쪽 클릭 꾹 집중광 · F 손전등 · E 줍기/숨기 · Esc 일시정지 · M 소리',
    world: { sky: 0x040507, fog: [17, 34], offset: [0, 14, 7.5], fov: 42, bloom: 0.7, exposure: 1.1, envIntensity: 0.03, shadowSize: 4 },
};

// 모델 · 소리 목록은 content.js
export { MODELS, SOUNDS } from './content.js';

export function createGame({ world, input, data, rng, ui })
{
    const { scene, camera } = world;
    const P = data.player;
    const L = data.light;
    const K = data.look;
    const fx = createParticles(scene);
    const hud = createHud(ui);


    const hero = spawn('hero', { height: P.height, shadow: false });   // 손전등이 몸 안에서 나와서 몸은 그림자를 만들지 않는다
    scene.add(hero);
    const heroAnim = animator(hero, clipsOf('hero'));
    heroAnim.play('idle');
    const torch = createTorch(world, hero, L, K);

    const clown = createClown(scene, data.clown);
    const exitLight = new THREE.PointLight(0xff2a2a, K.exit, K.exitRange, 1.5);
    scene.add(exitLight);

    const aimPoint = new THREE.Vector3();
    const s = { score: 0, lives: P.hp, floor: 0, alive: true, deadTimer: 0, won: false, battery: L.battery, lightOn: true, focus: false, stunAcc: 0,
        hidden: null, seenHiding: false, safe: 0, step: 0, heart: 0, clownStep: 0, creak: 0, keys: 0, need: 0, open: false, running: false };
    let ward = null;
    let items = [];
    let lockers = [];
    let exitPos = new THREE.Vector3();

    function clearFloor()
    {
        ward?.dispose();
        items = [];
        lockers = [];
    }

    function buildFloor(i)
    {
        clearFloor();
        const row = data.floors[i];
        s.floor = i;
        ward = buildWard(scene, row, rng);
        const f = furnish(ward, row, rng);
        items = f.items;
        lockers = f.lockers;
        exitPos = f.exitPos;
        exitLight.position.set(exitPos.x, 2.2, exitPos.z);
        exitLight.color.set(0xff2a2a);
        s.keys = 0;
        s.need = row.keys;
        s.open = false;
        hero.position.copy(ward.center(0, 0));
        hero.visible = true;
        s.hidden = null;
        // 삐에로는 시작 칸에서 먼 칸에서 기다린다
        clown.place(f.clownAt, row, data.clown.startDelay);
        hud.floor(row.name);
        hud.keys(0, s.need);
        hud.banner(row.name, '열쇠를 모아 빨간 비상구로');
        world.follow(hero.position, 0, true);
    }

    // 사물함 · 줍기 — E 하나로. 가장 가까운 것 하나
    function nearest()
    {
        let best = null;
        let bestD = P.reach;
        for (const it of items)
        {
            const d = it.obj.position.distanceTo(hero.position);
            if (d < bestD) { best = { type: it.kind, it }; bestD = d; }
        }
        for (const lk of lockers)
        {
            const d = lk.pos.distanceTo(hero.position) - 0.5;
            if (d < bestD) { best = { type: 'locker', it: lk }; bestD = d; }
        }
        return best;
    }

    function interact()
    {
        if (s.hidden !== null)
        {
            hero.position.copy(s.hidden.pos).add(ward.center(...ward.cellOf(s.hidden.pos)).sub(s.hidden.pos).setY(0).normalize().multiplyScalar(0.95));
            hero.visible = true;
            s.hidden = null;
            s.seenHiding = false;
            play('locker', { volume: 0.6 });
            return;
        }
        const n = nearest();
        if (n === null)
        {
            return;
        }
        if (n.type === 'locker')
        {
            s.hidden = n.it;
            hero.visible = false;
            const d = clown.obj.position.distanceTo(hero.position);
            s.seenHiding = clown.mode === 'chase' && d < data.clown.lockerCatch && ward.blocked(clown.obj.position, hero.position) === false;
            play('locker', { volume: 0.6 });
            hud.prompt('');
            return;
        }
        const at = n.it.obj.position.clone().setY(0.6);
        n.it.obj.removeFromParent();
        items.splice(items.indexOf(n.it), 1);
        heroAnim.play('pick-up', { once: true, speed: 2, then: 'idle' });
        if (n.type === 'key')
        {
            s.keys += 1;
            s.score += data.score.key;
            hud.keys(s.keys, s.need);
            fx.burst(at, { tex: 'star_06.png', color: 0xffd34d, count: 14, speed: 3, size: 0.5 });
            floatText(camera, at, '열쇠', { color: '#ffd34d' });
            play('key');
            if (s.keys >= s.need)
            {
                s.open = true;
                exitLight.color.set(0x3dff7a);
                hud.banner('비상구가 열렸다', '초록 불 쪽으로');
                play('door');
            }
        }
        else
        {
            s.battery = Math.min(L.battery, s.battery + L.pickup);
            s.score += data.score.battery;
            fx.burst(at, { tex: 'spark_04.png', color: 0x5dff8a, count: 10, speed: 2.5, size: 0.4 });
            floatText(camera, at, '건전지', { color: '#5dff8a' });
            play('battery');
        }
        hud.score(s.score);
    }

    function hurt(drag)
    {
        s.lives -= 1;
        s.safe = P.hurtSafe;
        if (drag === true)
        {
            interact();
        }
        hud.lives(s.lives);
        hud.hit();
        world.addShake(0.9);
        play('caught');
        flash(hero, 0xff2020, 0.2);
        fx.burst(hero.position.clone().setY(1), { tex: 'circle_05.png', color: 0xff3030, count: 14, speed: 4 });
        // 삐에로는 멀리 사라졌다가 다시 나온다
        const [px, py] = ward.cellOf(hero.position);
        const { dist } = ward.bfs(px, py);
        const far = [];
        dist.forEach((d, i) => d >= data.clown.respawnDist && far.push(i));
        const pick = far.length > 0 ? far[Math.floor(rng() * far.length)] : dist.indexOf(Math.max(...dist));
        fx.burst(clown.obj.position.clone().setY(1.2), { tex: 'smoke_04.png', color: 0x803040, count: 10, speed: 2, size: 1.4, life: 0.9, up: 1, gravity: 0 });
        clown.vanish(ward.center(pick % ward.cols, Math.floor(pick / ward.cols)));
        if (s.lives <= 0)
        {
            s.alive = false;
            s.deadTimer = 1.8;
            heroAnim.play('die', { once: true });
        }
        else
        {
            hud.banner('잡혔다!', `목숨 ${s.lives}`);
        }
    }

    // 디버그(?debug): K 열쇠 다 모음 · N 비상구 앞으로 · V 삐에로를 내 옆 칸으로 · window.__ward 로 상태 보기
    const DEBUG = new URLSearchParams(location.search).has('debug');
    if (DEBUG === true)
    {
        window.__ward = { get s() { return s; }, get clown() { return clown.mode; }, get clownPos() { return clown.obj.position; }, get hero() { return hero.position; }, get items() { return items.map((it) => ({ kind: it.kind, x: it.obj.position.x, z: it.obj.position.z })); }, get lockers() { return lockers.map((l) => l.pos); } };
    }
    function debugKeys()
    {
        if (input.wasPressed('KeyK') === true)
        {
            items.filter((it) => it.kind === 'key').forEach((it) => { hero.position.copy(it.obj.position).setY(0); interact(); });
        }
        if (input.wasPressed('KeyN') === true)
        {
            hero.position.copy(exitPos);
        }
        if (input.wasPressed('KeyV') === true)
        {
            clown.obj.position.copy(hero.position).add(new THREE.Vector3(0, 0, 2.5));
        }
    }

    function updateHero(dt)
    {
        groundPoint(camera, input.mouse.x, input.mouse.y, aimPoint);
        if (DEBUG === true)
        {
            debugKeys();
        }
        if (input.wasPressed('KeyE') === true)
        {
            interact();
        }
        if (input.wasPressed('KeyF') === true && s.hidden === null)
        {
            s.lightOn = !s.lightOn;
            play('toggle', { volume: 0.5 });
        }
        if (s.hidden !== null)
        {
            s.running = false;
            s.focus = false;
            hud.prompt('E 사물함에서 나오기');
            return;
        }
        const face = aimPoint.clone().sub(hero.position).setY(0);
        if (face.lengthSq() > 0.04)
        {
            hero.rotation.y = Math.atan2(face.x, face.z);
        }
        const move = input.axis();
        const moving = move.x !== 0 || move.z !== 0;
        s.running = moving === true && (input.isDown('ShiftLeft') === true || input.isDown('ShiftRight') === true);
        const speed = s.running === true ? P.run : P.walk;
        hero.position.x += move.x * speed * dt;
        hero.position.z += move.z * speed * dt;
        ward.collide(hero.position, P.radius);
        if (heroAnim.name !== 'pick-up')
        {
            heroAnim.play(moving === false ? 'idle' : s.running === true ? 'sprint' : 'walk');
        }
        s.step -= dt * (moving === true ? 1 : 0);
        if (s.step <= 0 && moving === true)
        {
            s.step = s.running === true ? 0.28 : 0.45;
            play('step', { volume: s.running === true ? 0.55 : 0.2 });
        }
        // 손전등 배터리
        const lit = s.lightOn === true && s.battery > 0;
        s.focus = lit === true && input.mouse.left === true;
        s.battery = Math.max(0, s.battery - dt * (lit === true ? (s.focus === true ? L.focusDrain : L.drain) : 0));
        const n = nearest();
        hud.prompt(n === null ? '' : n.type === 'locker' ? 'E 사물함에 숨기' : n.type === 'key' ? 'E 열쇠 줍기' : 'E 건전지 줍기');
    }

    // 집중광 안에 삐에로가 stunAfter 초 머물면 언다
    function updateFocus(dt)
    {
        const to = clown.obj.position.clone().sub(hero.position).setY(0);
        const dir = aimPoint.clone().sub(hero.position).setY(0).normalize();
        const inBeam = s.focus === true && clown.stunReady === true && to.length() < L.focusRange
            && dir.angleTo(to.clone().normalize()) < THREE.MathUtils.degToRad(L.focusAngle / 2 + 6) && ward.blocked(hero.position, clown.obj.position) === false;
        s.stunAcc = inBeam === true ? s.stunAcc + dt : Math.max(0, s.stunAcc - dt);
        if (s.stunAcc >= L.stunAfter)
        {
            s.stunAcc = 0;
            clown.stun();
            s.score += data.score.stun;
            hud.score(s.score);
            const at = clown.obj.position.clone().setY(2);
            fx.burst(at, { tex: 'star_04.png', color: 0xbfe4ff, count: 16, speed: 3, size: 0.6 });
            floatText(camera, at, '얼었다!', { color: '#bfe4ff', size: 1.3 });
            play('stun');
            world.addShake(0.2);
        }
    }

    function updateClown(dt)
    {
        const ev = clown.update(dt, ward, { pos: hero.position, hidden: s.hidden !== null, lit: s.lightOn === true && s.battery > 0, running: s.running, seenHiding: s.seenHiding, lockerPos: s.hidden?.pos }, rng);
        s.safe -= dt;
        if (ev === 'spotted')
        {
            hud.alert('들켰다');
            play('spotted', { volume: 0.7 });
            world.addShake(0.25);
        }
        else if ((ev === 'caught' || ev === 'drag') && s.safe <= 0)
        {
            hurt(ev === 'drag');
        }
        else if (ev === 'back')
        {
            play('creak', { volume: 0.6 });
        }
        // 가까울수록 화면 가장자리 붉음 · 심장 소리 · 삐에로 발소리
        const d = clown.obj.visible === true ? clown.obj.position.distanceTo(hero.position) : 99;
        const fear = Math.max(0, 1 - d / data.look.fearRange);
        hud.fear(Math.min(1, fear + (clown.mode === 'chase' ? 0.25 : 0)));
        s.heart -= dt;
        if (fear > 0.05 && s.heart <= 0)
        {
            s.heart = 1.2 - fear * 0.85;
            play('heart', { volume: 0.3 + fear * 0.6, jitter: 0 });
        }
        s.clownStep -= dt;
        if (clown.obj.visible === true && clown.mode !== 'wait' && clown.mode !== 'stun' && s.clownStep <= 0 && d < 14)
        {
            s.clownStep = clown.mode === 'chase' ? 0.3 : 0.55;
            play('clownStep', { volume: (1 - d / 14) * 0.7, pitch: 0.7 });
        }
    }

    return {
        get score() { return s.score; },
        get level() { return s.floor + 1; },
        get alive() { return s.alive; },

        reset()
        {
            Object.assign(s, { score: 0, lives: P.hp, alive: true, deadTimer: 0, battery: L.battery, lightOn: true, stunAcc: 0, safe: 0, hidden: null, seenHiding: false });
            hud.score(0);
            hud.lives(s.lives);
            hud.fear(0);
            heroAnim.play('idle');
            buildFloor(0);
        },

        update(dt)
        {
            if (s.alive === false)
            {
                s.deadTimer -= dt;
                hud.fear(0);
                return s.deadTimer <= 0 ? { over: true, score: s.score, title: '삐에로에게 잡혔다', note: `${s.floor + 1}층 · 열쇠 ${s.keys}/${s.need}` } : null;
            }
            updateHero(dt);
            updateFocus(dt);
            updateClown(dt);
            if (s.open === true && s.hidden === null && hero.position.distanceTo(exitPos) < 1.4)
            {
                s.score += data.score.floor;
                play('door');
                if (s.floor + 1 >= data.floors.length)
                {
                    s.score += s.lives * data.score.lifeLeft;
                    hud.fear(0);
                    return { over: true, score: s.score, title: '탈출했다', note: `남은 목숨 ${s.lives}` };
                }
                buildFloor(s.floor + 1);
                hud.score(s.score);
            }
            hud.battery(s.battery / L.battery);
            return null;
        },

        view(dt)
        {
            heroAnim.update(dt);
            clown.anim.update(dt);
            fx.update(dt);
            if (ward !== null)
            {
                world.follow(hero.position, dt, dt === 0 && hero.position.lengthSq() === 0);
            }
            for (const it of items)
            {
                it.t += dt;
                it.obj.position.y = it.base.y + 0.25 + Math.sin(it.t * 2.5) * 0.08;
                it.obj.rotation.y += dt * 1.5;
            }
            exitLight.intensity = K.exit * (s.open === true ? 1 : 0.6 + Math.sin(performance.now() / 180) * 0.4);
            torch.update(s, aimPoint);
        },
    };
}
