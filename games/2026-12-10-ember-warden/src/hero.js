// 기능 : 묘지기(플레이어) — WASD 이동 · 마우스 조준 · 3타 베기 · Space 대시(무적) · 오른쪽 클릭 불덩이
//   잿불(mods)이 베기 · 대시 · 불덩이 숫자를 바꾼다
import * as THREE from 'three';
import { spawn, clipsOf, animator, flash } from './engine/assets.js';
import { groundPoint } from './engine/world.js';
import { play } from './engine/sfx.js';
import { groundRing } from './engine/fx.js';

export function createHero(ctx)
{
    const { scene, camera, world, input, data, fx, arena, mods } = ctx;
    const P = data.player;
    const obj = spawn('hero', { height: 1.8 });
    scene.add(obj);
    // 푸른 망토 빛으로 물들여 베이지색 해골과 갈라 보이게
    obj.traverse((o) => o.isMesh === true && o.material.color?.multiply(new THREE.Color(0x7d9cff)));
    const anim = animator(obj, clipsOf('heroAnims'));
    anim.play('Sword_Idle');
    // 등불: 플레이어 둘레만 따뜻하게 밝혀 어두운 마당에서 바로 찾게
    const lamp = new THREE.PointLight(0xffc46b, 26, 8, 1.5);
    lamp.position.set(0, 2.2, 0);
    obj.add(lamp);
    const aim = groundRing(scene, { radius: 0.45, color: 0xffe08a, opacity: 0.85 });
    // 발밑 금빛 고리: 비슷한 색의 해골 사이에서도 플레이어가 바로 보이게
    const foot = groundRing(scene, { radius: 0.75, color: 0xffc040, opacity: 0.9 });
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xffa040 });
    const boltGeo = new THREE.SphereGeometry(0.32, 12, 8);
    const bolts = [];
    const aimPoint = new THREE.Vector3();
    const face = new THREE.Vector3(0, 0, -1);
    const dashDir = new THREE.Vector3();
    const s = {};

    function reset()
    {
        Object.assign(s, { hp: P.hp, alive: true, combo: -1, swingT: -1, hitDone: false, comboTimer: 0, dashT: 0, iframe: 0, charges: P.dashCharges, recharge: 0, boltCd: 0, hurtT: 0, hitstop: 0, castT: 0, dashFrom: new THREE.Vector3() });
        bolts.forEach((b) => scene.remove(b.mesh));
        bolts.length = 0;
        obj.position.set(0, 0, data.arena.halfZ - 2);
        anim.play('Sword_Idle');
    }

    const maxCharges = () => P.dashCharges + mods.dashCharges;
    const boltCooldown = () => P.boltCooldown * (1 - mods.bolt);

    function startSwing()
    {
        s.combo = s.comboTimer > 0 ? (s.combo + 1) % data.combo.length : 0;
        s.swingT = 0;
        s.hitDone = false;
        const row = data.combo[s.combo];
        anim.play('Sword_Attack', { once: true, speed: 0.9 / row.recover, then: 'Sword_Idle' });
        play('swing', { volume: 0.55, pitch: 1 + s.combo * 0.12 });
    }

    function doHit(row)
    {
        const last = s.combo === data.combo.length - 1;
        const grow = last === true ? 1 + mods.finisher : 1;
        const range = row.range * (last === true ? 1 + mods.finisher * 0.6 : 1);
        const damage = Math.round(row.damage * (1 + mods.slash) * grow);
        const at = obj.position.clone().addScaledVector(face, range * 0.55).setY(1);
        fx.burst(at, { tex: data.fx.slash, color: last === true ? 0xffb347 : 0xffffff, count: last === true ? 5 : 3, speed: 1, size: range * 0.9, life: 0.2, up: 0, gravity: 0 });
        const hits = ctx.foes.inArc(obj.position, face, range, (row.arc / 2) * Math.PI / 180);
        hits.forEach((e) => ctx.foes.hit(e, damage, obj.position, row.knock, mods.burn));
        if (hits.length > 0)
        {
            world.addShake(row.shake);
            s.hitstop = row.hitstop;
        }
    }

    function startDash(move)
    {
        s.charges -= 1;
        s.dashT = P.dashTime;
        s.iframe = P.dashTime + P.iframeExtra;
        s.swingT = -1;
        s.dashFrom.copy(obj.position);
        dashDir.set(move.x, 0, move.z);
        if (dashDir.lengthSq() < 0.01)
        {
            dashDir.copy(face);
        }
        dashDir.normalize();
        anim.play('Roll', { once: true, speed: 1.6, then: 'Sword_Idle' });
        play('dash', { volume: 0.6 });
        fx.burst(obj.position.clone().setY(0.4), { tex: 'smoke_03.png', color: 0x8a94a6, count: 6, speed: 1.5, size: 1, life: 0.4, up: 0.5, gravity: 0 });
    }

    function endDash()
    {
        if (mods.dashBlast <= 0)
        {
            return;
        }
        // 잿바람 걸음: 지나온 길 세 곳이 터진다
        for (let i = 0; i < 3; ++i)
        {
            const p = s.dashFrom.clone().lerp(obj.position, (i + 0.5) / 3);
            fx.burst(p.clone().setY(0.5), { tex: 'flame_02.png', color: 0xff7a2a, count: 5, speed: 2.5, size: 1.1, life: 0.35, up: 1.5, gravity: 0 });
            ctx.foes.inRadius(p, 1.7).forEach((e) => ctx.foes.hit(e, mods.dashBlast, p, 4, 0));
        }
        play('boom', { volume: 0.35, pitch: 1.4 });
    }

    function castBolt()
    {
        s.boltCd = boltCooldown();
        s.castT = 0.25;
        anim.play('Spell_Simple_Shoot', { once: true, speed: 1.8, then: 'Sword_Idle' });
        const mesh = new THREE.Mesh(boltGeo, boltMat);
        mesh.position.copy(obj.position).setY(1.1).addScaledVector(face, 0.8);
        scene.add(mesh);
        const dist = Math.min(P.boltRange, Math.max(2, aimPoint.distanceTo(obj.position)));
        bolts.push({ mesh, dir: face.clone(), left: dist });
        play('cast', { volume: 0.5 });
    }

    function explode(b)
    {
        const p = b.mesh.position.clone().setY(0);
        scene.remove(b.mesh);
        const dmg = Math.round(P.boltDamage * (1 + mods.bolt * 0.8));
        ctx.foes.inRadius(p, P.boltRadius).forEach((e) => ctx.foes.hit(e, dmg, p, 9, mods.burn));
        fx.burst(p.clone().setY(0.6), { tex: data.fx.bolt, color: 0xff8a2a, count: 14, speed: 6, size: 1.4, life: 0.45, up: 2, gravity: -2 });
        fx.burst(p.clone().setY(0.2), { tex: 'circle_05.png', color: 0xffd08a, count: 1, speed: 0, size: P.boltRadius * 2.2, life: 0.25, up: 0, gravity: 0 });
        world.addShake(0.25);
        play('boom', { volume: 0.6 });
    }

    function updateBolts(dt)
    {
        for (let i = bolts.length - 1; i >= 0; --i)
        {
            const b = bolts[i];
            const step = P.boltSpeed * dt;
            b.mesh.position.addScaledVector(b.dir, step);
            b.left -= step;
            const touch = ctx.foes.inRadius(b.mesh.position.clone().setY(0), 0.7).length > 0;
            const wall = arena.blocked(b.mesh.position.x, b.mesh.position.z, 0.2);
            if (b.left <= 0 || touch === true || wall === true)
            {
                explode(b);
                bolts.splice(i, 1);
            }
        }
    }

    function hurt(amount)
    {
        if (s.alive === false || s.iframe > 0)
        {
            return false;
        }
        const dmg = Math.max(1, Math.round(amount * (1 - mods.armor)));
        s.hp -= dmg;
        s.iframe = P.hurtIframe;
        ctx.ui.hp(s.hp / P.hp);
        ctx.ui.hurt();
        flash(obj, 0xff3030, 0.12);
        world.addShake(0.45);
        play('hurt', { volume: 0.7 });
        fx.burst(obj.position.clone().setY(1.2), { tex: 'circle_05.png', color: 0xff4d4d, count: 8, speed: 3 });
        if (s.hp <= 0)
        {
            s.alive = false;
            anim.play('Death01', { once: true });
            return true;
        }
        s.hurtT = 0.2;
        anim.play('Hit_Chest', { once: true, speed: 1.5, then: 'Sword_Idle' });
        return true;
    }

    function heal(amount)
    {
        s.hp = Math.min(P.hp, s.hp + amount);
        ctx.ui.hp(s.hp / P.hp);
    }

    function update(dt)
    {
        if (s.alive === false)
        {
            return;
        }
        if (s.hitstop > 0)
        {
            s.hitstop -= dt;
            return;
        }
        groundPoint(camera, input.mouse.x, input.mouse.y, aimPoint);
        aim.position.set(aimPoint.x, 0.03, aimPoint.z);
        const to = aimPoint.clone().sub(obj.position).setY(0);
        if (to.lengthSq() > 0.04 && s.dashT <= 0)
        {
            face.copy(to.normalize());
        }
        obj.rotation.y = Math.atan2(s.dashT > 0 ? dashDir.x : face.x, s.dashT > 0 ? dashDir.z : face.z);

        s.iframe -= dt;
        s.hurtT -= dt;
        s.comboTimer -= dt;
        s.boltCd -= dt;
        s.castT -= dt;
        if (s.charges < maxCharges())
        {
            s.recharge += dt;
            if (s.recharge >= P.dashCooldown)
            {
                s.recharge = 0;
                s.charges += 1;
            }
        }
        const move = input.axis();
        const moving = move.x !== 0 || move.z !== 0;
        if (input.wasPressed('Space') === true && s.charges > 0 && s.dashT <= 0)
        {
            startDash(move);
        }
        if (s.dashT > 0)
        {
            s.dashT -= dt;
            obj.position.addScaledVector(dashDir, (P.dashDist / P.dashTime) * dt);
            arena.resolve(obj.position, P.radius);
            if (s.dashT <= 0)
            {
                endDash();
            }
        }
        else
        {
            const slow = s.swingT >= 0 || s.hurtT > 0 || s.castT > 0 ? 0.3 : 1;
            obj.position.x += move.x * P.speed * slow * dt;
            obj.position.z += move.z * P.speed * slow * dt;
            arena.resolve(obj.position, P.radius);
            if ((input.mouse.left === true || input.mouse.clicked === true) && s.swingT < 0 && s.castT <= 0)
            {
                startSwing();
            }
            if (input.mouse.right === true && s.boltCd <= 0 && s.swingT < 0)
            {
                castBolt();
            }
        }
        if (s.swingT >= 0)
        {
            const row = data.combo[s.combo];
            s.swingT += dt;
            if (s.hitDone === false && s.swingT >= row.delay)
            {
                s.hitDone = true;
                doHit(row);
            }
            if (s.swingT >= row.recover)
            {
                s.swingT = -1;
                s.comboTimer = P.comboWindow;
            }
        }
        else if (s.dashT <= 0 && s.hurtT <= 0 && s.castT <= 0 && ['Sword_Attack', 'Roll', 'Spell_Simple_Shoot'].includes(anim.name) === false)
        {
            anim.play(moving === true ? 'Jog_Fwd_Loop' : 'Sword_Idle');
        }
        else if (moving === true && anim.name === 'Sword_Idle' && s.dashT <= 0)
        {
            anim.play('Jog_Fwd_Loop');
        }
        // 무적 동안 반투명처럼 깜빡
        obj.visible = s.iframe > 0 && s.dashT <= 0 ? Math.floor(s.iframe * 20) % 2 === 0 : true;
        foot.position.set(obj.position.x, 0.03, obj.position.z);
        updateBolts(dt);
        ctx.ui.skills(s.charges, maxCharges(), Math.max(0, s.boltCd) / boltCooldown());
    }

    return {
        obj, anim, reset, update, hurt, heal,
        get hp() { return s.hp; },
        get alive() { return s.alive; },
        get invulnerable() { return s.iframe > 0; },
        clearBolts() { bolts.forEach((b) => scene.remove(b.mesh)); bolts.length = 0; },
        hideAim(v) { aim.visible = v === false; },
    };
}
