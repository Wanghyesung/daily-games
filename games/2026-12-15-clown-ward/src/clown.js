// 기능 : 삐에로 — 모습(흰 옷 · 빨간 머리 · 빨간 코 · 모자) · 상태(기다림 · 돌아다님 · 쫓음 · 찾음 · 얼음 · 사라짐) · 보고 듣기
import * as THREE from 'three';
import { spawn, clipsOf, animator, flash } from './engine/assets.js';

const COLORS = { suit: 0xece6dc, hair: 0xff3b1f, nose: 0xff1010, hat: 0xd8263a, ruff: 0xffd23f, pale: 0x2a2622 };

// 사람 모델을 삐에로로 꾸민다 (삐에로 모델이 없어서 — spec '물어볼 것')
function dressUp(obj)
{
    obj.traverse((o) =>
    {
        if (o.isMesh !== true)
        {
            return;
        }
        const m = o.material;
        if (/Hair/i.test(m.name) === true)
        {
            m.color.set(COLORS.hair);
        }
        else if (/Superhero/i.test(m.name) === true)
        {
            m.map = null;
            m.color.set(COLORS.suit);
            m.emissive.set(COLORS.pale);   // 어둠 속에서도 희끄무레하게 보인다
            m.needsUpdate = true;
        }
    });
    const head = obj.getObjectByName('Head');
    const neck = obj.getObjectByName('neck_01');
    obj.updateMatrixWorld(true);
    const unit = (bone) => 1 / bone.getWorldScale(new THREE.Vector3()).x;
    if (head !== null && head !== undefined)
    {
        const k = unit(head);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshStandardMaterial({ color: COLORS.nose, emissive: COLORS.nose, emissiveIntensity: 2.5 }));
        nose.position.set(0, 0.09 * k, 0.11 * k);
        nose.scale.setScalar(k);
        const hat = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 12), new THREE.MeshStandardMaterial({ color: COLORS.hat, roughness: 0.6 }));
        hat.position.set(0, 0.33 * k, 0);
        hat.rotation.z = 0.25;
        hat.scale.setScalar(k);
        head.add(nose, hat);
    }
    if (neck !== null && neck !== undefined)
    {
        const k = unit(neck);
        const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 16), new THREE.MeshStandardMaterial({ color: COLORS.ruff, roughness: 0.8 }));
        ruff.rotation.x = Math.PI / 2;
        ruff.position.set(0, 0.04 * k, 0);
        ruff.scale.setScalar(k);
        neck.add(ruff);
    }
}

export function createClown(scene, D)
{
    const obj = spawn('clown', { height: D.height });
    dressUp(obj);
    scene.add(obj);
    const anim = animator(obj, clipsOf('clownAnims'));
    anim.play('Idle_Loop');
    // 발밑 붉은 기운 — 어둠 속에서도 '저기 뭔가 있다' 만 보이게 (아주 약하게)
    const glow = new THREE.PointLight(0xff2020, D.glow, D.glowRange, 2);
    glow.position.set(0, 1.6, 0);
    obj.add(glow);

    const s = { mode: 'wait', t: 0, goal: new THREE.Vector3(), last: new THREE.Vector3(), lost: 0, stunCool: 0, row: null };

    function setMode(mode, t = 0)
    {
        s.mode = mode;
        s.t = t;
        if (mode === 'chase') anim.play('Sprint_Loop', { speed: 1.1 });
        else if (mode === 'wander' || mode === 'search') anim.play('Walk_Loop', { speed: 0.9 });
        else if (mode === 'stun') anim.play('Hit_Head', { once: true, then: 'Idle_Loop' });
        else anim.play('Idle_Loop');
        obj.visible = mode !== 'gone';
    }

    // 기다림 위치에 놓고 층 숫자를 받는다
    function place(pos, row, wait)
    {
        s.row = row;
        obj.position.copy(pos);
        s.stunCool = 0;
        setMode('wait', wait);
    }

    function moveTo(ward, target, speed, dt, r = 0.4)
    {
        const step = ward.stepToward(obj.position, target);
        const to = step.sub(obj.position).setY(0);
        const d = to.length();
        if (d > 0.05)
        {
            to.multiplyScalar(Math.min(d, speed * dt) / d);
            obj.position.add(to);
            const want = Math.atan2(to.x, to.z);
            let diff = want - obj.rotation.y;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            obj.rotation.y += diff * Math.min(1, dt * 10);
        }
        ward.collide(obj.position, r);
        return obj.position.distanceTo(target);
    }

    // 나를 보거나 듣나: 손전등을 켜면 멀리서 보이고, 달리면 벽 너머로도 들린다. 쫓지 않을 때는 앞쪽 반원만 본다
    function senses(ward, p)
    {
        if (p.hidden === true)
        {
            return false;
        }
        const to = p.pos.clone().sub(obj.position).setY(0);
        const d = to.length();
        if (p.running === true && d < s.row.hearRun)
        {
            return true;
        }
        const range = p.lit === true ? s.row.seeLit : s.row.seeDark;
        if (d > range)
        {
            return false;
        }
        const facing = new THREE.Vector3(Math.sin(obj.rotation.y), 0, Math.cos(obj.rotation.y));
        if (s.mode !== 'chase' && d > 2.5 && facing.dot(to.normalize()) < 0)
        {
            return false;
        }
        return ward.blocked(obj.position, p.pos) === false;
    }

    // p: { pos, hidden, lit, running, lockerPos }. 돌려주는 사건: 'spotted' · 'caught' · 'drag' · 'back'
    function update(dt, ward, p, rng)
    {
        s.t -= dt;
        s.stunCool -= dt;
        const row = s.row;
        if (s.mode === 'wait' || s.mode === 'gone')
        {
            if (s.t <= 0)
            {
                const wasGone = s.mode === 'gone';
                setMode('wander');
                s.goal.copy(randomCell(ward, rng));
                return wasGone === true ? 'back' : null;
            }
            return null;
        }
        if (s.mode === 'stun')
        {
            if (s.t <= 0)
            {
                s.last.copy(p.pos);
                setMode('chase');
                s.lost = 0;
            }
            return null;
        }
        const sees = senses(ward, p);
        if (sees === true)
        {
            s.last.copy(p.pos);
            s.lost = 0;
            if (s.mode !== 'chase')
            {
                setMode('chase');
                return 'spotted';
            }
        }
        if (s.mode === 'chase')
        {
            // 숨는 걸 가까이서 봤으면 사물함으로 가서 끌어낸다
            if (p.hidden === true && p.seenHiding === true)
            {
                if (moveTo(ward, p.lockerPos, row.clownRun, dt) < 1.3)
                {
                    return 'drag';
                }
                return null;
            }
            s.lost += sees === true ? 0 : dt;
            const d = moveTo(ward, s.last, row.clownRun, dt);
            if (sees === true && p.pos.distanceTo(obj.position) < D.catchRange)
            {
                return 'caught';
            }
            if (s.lost > D.forgetTime || (sees === false && d < 0.6))
            {
                setMode('search', D.forgetTime);
            }
            return null;
        }
        if (s.mode === 'search')
        {
            moveTo(ward, s.last, row.clownWalk, dt);
            if (s.t <= 0)
            {
                setMode('wander');
                s.goal.copy(randomCell(ward, rng));
            }
            return null;
        }
        // 돌아다님: 아무 칸이나 골라 걸어간다
        if (moveTo(ward, s.goal, row.clownWalk, dt) < 0.8)
        {
            s.goal.copy(randomCell(ward, rng));
        }
        return null;
    }

    function randomCell(ward, rng)
    {
        return ward.center(Math.floor(rng() * ward.cols), Math.floor(rng() * ward.rows));
    }

    return {
        obj,
        anim,
        get mode() { return s.mode; },
        get stunReady() { return s.stunCool <= 0 && s.mode !== 'stun' && s.mode !== 'gone'; },
        place,
        update,
        stun()
        {
            s.stunCool = D.stunTime + D.stunCooldown;
            setMode('stun', D.stunTime);
            flash(obj, 0xffffff, 0.15);
        },
        // 잡은 뒤 사라졌다가 at 에서 다시 나온다
        vanish(at)
        {
            obj.position.copy(at);
            setMode('gone', D.respawnDelay);
        },
        update2: (dt) => anim.update(dt),
    };
}
