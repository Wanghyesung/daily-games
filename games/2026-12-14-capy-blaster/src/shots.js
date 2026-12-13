// 기능 : 귤탄(날아가 고양이에 맞음) · 떨어진 귤(밟으면 회복)
import * as THREE from 'three';
import { play } from './engine/sfx.js';
import { floatText } from './engine/fx.js';
import { buildOrange } from './critters.js';

const $ = (id) => document.getElementById(id);

export function createShots({ scene, camera, data, fx, cats, hero, capy, heal, canPick })
{
    const bullets = [];
    const oranges = [];
    const v = { c: new THREE.Vector3(), seg: new THREE.Vector3() };
    const bulletGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const bulletMat = new THREE.MeshStandardMaterial({ color: 0xffa020, emissive: 0xff7a00, emissiveIntensity: 2 });

    function updateBullets(dt)
    {
        for (let i = bullets.length - 1; i >= 0; --i)
        {
            const b = bullets[i];
            const from = b.mesh.position.clone();
            b.mesh.position.addScaledVector(b.vel, dt);
            b.life -= dt;
            let dead = b.life <= 0 || b.mesh.position.y < 0;
            v.seg.copy(b.mesh.position).sub(from);
            const len2 = v.seg.lengthSq();
            for (const c of cats.list)
            {
                if (dead === true || c.dead > 0)
                {
                    continue;
                }
                cats.center(c, v.c);
                const t = Math.max(0, Math.min(1, v.c.clone().sub(from).dot(v.seg) / len2));
                const closest = from.clone().addScaledVector(v.seg, t);
                if (closest.distanceTo(v.c) <= c.body.radius + 0.13)
                {
                    cats.hit(c, data.player.damage, b.vel.clone().setY(0).normalize());
                    hitMarker();
                    dead = true;
                }
            }
            if (dead === true)
            {
                if (b.mesh.position.y < 0.1)
                {
                    fx.burst(b.mesh.position.clone().setY(0.1), { tex: 'spark_01.png', color: 0xffa040, count: 3, speed: 2 });
                }
                scene.remove(b.mesh);
                bullets.splice(i, 1);
            }
        }
    }

    function hitMarker()
    {
        const el = $('cross');
        el.classList.remove('hit');
        void el.offsetWidth;
        el.classList.add('hit');
    }

    function updateOranges(dt)
    {
        for (let i = oranges.length - 1; i >= 0; --i)
        {
            const o = oranges[i];
            o.life -= dt;
            o.obj.position.y = 0.4 + Math.abs(Math.sin(o.life * 4)) * 0.3;
            o.obj.rotation.y += dt * 3;
            o.obj.visible = o.life > 2.5 || Math.sin(o.life * 20) > 0;
            const near = o.obj.position.distanceTo(hero.position.clone().setY(0.4)) < data.pickups.orange.radius;
            if (near === true && canPick() === true)
            {
                heal(data.pickups.orange.heal);
                floatText(camera, o.obj.position, `+${data.pickups.orange.heal}`, { color: '#ffb347', size: 1.2 });
                fx.burst(o.obj.position.clone(), { tex: 'star_06.png', color: 0xffb347, count: 8, speed: 3 });
                play('pickup', { volume: 0.6 });
                capy.pose.squashV = 7;
            }
            if (near === true || o.life <= 0)
            {
                scene.remove(o.obj);
                oranges.splice(i, 1);
            }
        }
    }

    return {
        fire(from, dir)
        {
            const mesh = new THREE.Mesh(bulletGeo, bulletMat);
            mesh.position.copy(from);
            scene.add(mesh);
            bullets.push({ mesh, vel: dir.clone().multiplyScalar(data.player.bulletSpeed), life: data.player.bulletLife });
        },
        dropOrange(at)
        {
            const o = buildOrange();
            o.position.copy(at).setY(0.4);
            o.position.clampLength(0, data.arena.radius - 1);
            scene.add(o);
            oranges.push({ obj: o, life: data.pickups.orange.life });
        },
        update(dt)
        {
            updateBullets(dt);
            updateOranges(dt);
        },
        clear()
        {
            bullets.forEach((b) => scene.remove(b.mesh));
            oranges.forEach((o) => scene.remove(o.obj));
            bullets.length = 0;
            oranges.length = 0;
        },
    };
}
