// 기능 : 병동 한 층 — 칸 미로(문틈이 있는 벽) 만들기 · 벽 그리기 · 충돌 · 시선(벽에 가리는지) · 칸 길찾기 · 소품 자리
import * as THREE from 'three';
import { spawn } from './engine/assets.js';

const WALL_H = 2.0;
const WALL_T = 0.3;
const GAP = 2.0;   // 칸 사이 문틈 너비(m)

// 바닥 타일 무늬(캔버스) — 움직임이 보이게 바닥에 기준점을 준다
function tileTexture()
{
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#8a958c';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#5d665f';
    g.lineWidth = 3;
    for (let i = 0; i <= 128; i += 64)
    {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
    }
    g.fillStyle = 'rgba(70, 50, 40, 0.35)';
    g.beginPath(); g.ellipse(90, 34, 14, 8, 0.4, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
const TILE = tileTexture();

export function buildWard(scene, row, rng)
{
    const { cols, rows, cell: C } = row;
    const W = cols * C;
    const H = rows * C;
    const group = new THREE.Group();
    scene.add(group);

    // 칸 미로: open[i][dir] (0 오른쪽 · 1 아래). 깊이 우선 + 벽 몇 개 더 터서 돌아갈 길을 만든다
    const idx = (x, y) => y * cols + x;
    const right = new Array(cols * rows).fill(false);
    const down = new Array(cols * rows).fill(false);
    const seen = new Array(cols * rows).fill(false);
    const stack = [[0, 0]];
    seen[0] = true;
    while (stack.length > 0)
    {
        const [x, y] = stack[stack.length - 1];
        const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy])
            .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cols && ny < rows && seen[idx(nx, ny)] === false);
        if (next.length === 0)
        {
            stack.pop();
            continue;
        }
        const [nx, ny, dx, dy] = next[Math.floor(rng() * next.length)];
        if (dx === 1) right[idx(x, y)] = true;
        if (dx === -1) right[idx(nx, ny)] = true;
        if (dy === 1) down[idx(x, y)] = true;
        if (dy === -1) down[idx(nx, ny)] = true;
        seen[idx(nx, ny)] = true;
        stack.push([nx, ny]);
    }
    for (let k = 0, tries = 0; k < row.loops && tries < 200; ++tries)
    {
        const x = Math.floor(rng() * cols);
        const y = Math.floor(rng() * rows);
        if (rng() < 0.5 && x < cols - 1 && right[idx(x, y)] === false) { right[idx(x, y)] = true; ++k; }
        else if (y < rows - 1 && down[idx(x, y)] === false) { down[idx(x, y)] = true; ++k; }
    }

    const center = (x, y) => new THREE.Vector3((x + 0.5) * C - W / 2, 0, (y + 0.5) * C - H / 2);
    const cellOf = (p) => [Math.min(cols - 1, Math.max(0, Math.floor((p.x + W / 2) / C))), Math.min(rows - 1, Math.max(0, Math.floor((p.z + H / 2) / C)))];
    const passable = (x, y, dx, dy) =>
    {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return false;
        if (dx === 1) return right[idx(x, y)];
        if (dx === -1) return right[idx(nx, ny)];
        if (dy === 1) return down[idx(x, y)];
        return down[idx(nx, ny)];
    };

    // 벽 상자 목록(AABB). 열린 칸 사이는 가운데 문틈을 남기고 두 토막
    const boxes = [];
    const addWall = (x0, z0, x1, z1) => boxes.push({ minX: Math.min(x0, x1) - WALL_T / 2, maxX: Math.max(x0, x1) + WALL_T / 2, minZ: Math.min(z0, z1) - WALL_T / 2, maxZ: Math.max(z0, z1) + WALL_T / 2 });
    const half = (C - GAP) / 2;
    for (let y = 0; y < rows; ++y)
    {
        for (let x = 0; x < cols; ++x)
        {
            const x0 = x * C - W / 2;
            const z0 = y * C - H / 2;
            if (x < cols - 1)
            {
                if (right[idx(x, y)] === true) { addWall(x0 + C, z0, x0 + C, z0 + half); addWall(x0 + C, z0 + C - half, x0 + C, z0 + C); }
                else addWall(x0 + C, z0, x0 + C, z0 + C);
            }
            if (y < rows - 1)
            {
                if (down[idx(x, y)] === true) { addWall(x0, z0 + C, x0 + half, z0 + C); addWall(x0 + C - half, z0 + C, x0 + C, z0 + C); }
                else addWall(x0, z0 + C, x0 + C, z0 + C);
            }
        }
    }
    addWall(-W / 2, -H / 2, W / 2, -H / 2);
    addWall(-W / 2, H / 2, W / 2, H / 2);
    addWall(-W / 2, -H / 2, -W / 2, H / 2);
    addWall(W / 2, -H / 2, W / 2, H / 2);

    // 그리기: 벽은 상자 하나를 여러 번(InstancedMesh) — 그림자를 드리워 손전등 빛이 벽 너머로 새지 않는다
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x9fb5aa, emissive: 0x0e1513, roughness: 0.9 });   // 어둠 속에서도 벽 윤곽은 희미하게
    const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallMat, boxes.length);
    const m = new THREE.Matrix4();
    boxes.forEach((b, i) =>
    {
        m.compose(new THREE.Vector3((b.minX + b.maxX) / 2, WALL_H / 2, (b.minZ + b.maxZ) / 2), new THREE.Quaternion(), new THREE.Vector3(b.maxX - b.minX, WALL_H, b.maxZ - b.minZ));
        walls.setMatrixAt(i, m);
    });
    walls.castShadow = true;
    walls.receiveShadow = true;
    group.add(walls);
    const tex = TILE.clone();
    tex.repeat.set(W / 2, H / 2);
    tex.needsUpdate = true;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 1, H + 1), new THREE.MeshStandardMaterial({ map: tex, color: 0xb0b0b0, roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    // 칸 길찾기(BFS) — from 칸에서 to 칸까지 다음에 갈 칸
    function bfs(fx, fy)
    {
        const dist = new Array(cols * rows).fill(-1);
        const prev = new Array(cols * rows).fill(-1);
        const q = [idx(fx, fy)];
        dist[q[0]] = 0;
        for (let h = 0; h < q.length; ++h)
        {
            const x = q[h] % cols;
            const y = Math.floor(q[h] / cols);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
            {
                const n = idx(x + dx, y + dy);
                if (passable(x, y, dx, dy) === true && dist[n] < 0)
                {
                    dist[n] = dist[q[h]] + 1;
                    prev[n] = q[h];
                    q.push(n);
                }
            }
        }
        return { dist, prev };
    }

    // 다음 걸음 목표 점: 같은 칸이면 바로 target, 아니면 다음 칸으로 가는 문틈 가운데
    function stepToward(from, target)
    {
        const [fx, fy] = cellOf(from);
        const [tx, ty] = cellOf(target);
        if (fx === tx && fy === ty)
        {
            return target.clone();
        }
        const { prev } = bfs(fx, fy);
        let n = idx(tx, ty);
        if (prev[n] < 0)
        {
            return center(fx, fy);
        }
        while (prev[n] !== idx(fx, fy))
        {
            n = prev[n];
        }
        const a = center(fx, fy);
        const b = center(n % cols, Math.floor(n / cols));
        const door = a.clone().add(b).multiplyScalar(0.5);
        // 문틈 앞에서는 벽 모서리에 걸리지 않게 문틈 축에 먼저 맞춘다
        const along = Math.abs(b.x - a.x) > 0 ? Math.abs(from.z - door.z) : Math.abs(from.x - door.x);
        if (along <= GAP * 0.3)
        {
            return b;
        }
        return Math.abs(b.x - a.x) > 0 ? new THREE.Vector3(door.x - Math.sign(b.x - a.x), 0, door.z) : new THREE.Vector3(door.x, 0, door.z - Math.sign(b.z - a.z));
    }

    // 원(위치 p, 반지름 r)을 벽 · 막힘(원) 밖으로 민다
    const blockers = [];
    function collide(p, r)
    {
        for (const b of boxes)
        {
            const cx = Math.max(b.minX, Math.min(p.x, b.maxX));
            const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
            const dx = p.x - cx;
            const dz = p.z - cz;
            const d2 = dx * dx + dz * dz;
            if (d2 < r * r)
            {
                if (d2 > 1e-8)
                {
                    const d = Math.sqrt(d2);
                    p.x += (dx / d) * (r - d);
                    p.z += (dz / d) * (r - d);
                }
                else
                {
                    p.x += r;
                }
            }
        }
        for (const o of blockers)
        {
            const dx = p.x - o.x;
            const dz = p.z - o.z;
            const d = Math.hypot(dx, dz);
            if (d < r + o.r && d > 1e-6)
            {
                p.x += (dx / d) * (r + o.r - d);
                p.z += (dz / d) * (r + o.r - d);
            }
        }
        p.x = Math.max(-W / 2 + r, Math.min(W / 2 - r, p.x));
        p.z = Math.max(-H / 2 + r, Math.min(H / 2 - r, p.z));
    }

    // a → b 선분이 벽에 막히나 (2D, 벽은 바닥에서 천장까지라 본다)
    function blocked(a, b)
    {
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        for (const w of boxes)
        {
            let t0 = 0;
            let t1 = 1;
            let hit = true;
            for (const [p, d, lo, hi] of [[a.x, dx, w.minX, w.maxX], [a.z, dz, w.minZ, w.maxZ]])
            {
                if (Math.abs(d) < 1e-9)
                {
                    if (p < lo || p > hi) { hit = false; break; }
                    continue;
                }
                let u0 = (lo - p) / d;
                let u1 = (hi - p) / d;
                if (u0 > u1) [u0, u1] = [u1, u0];
                t0 = Math.max(t0, u0);
                t1 = Math.min(t1, u1);
                if (t0 > t1) { hit = false; break; }
            }
            if (hit === true)
            {
                return true;
            }
        }
        return false;
    }

    // 칸 안의 자리. corner 0~3 이면 그 모서리(소품 · 사물함), 없으면 가운데 십자 통로를 피한 아무 곳(열쇠 · 건전지)
    function spotIn(x, y, corner = -1)
    {
        const c = center(x, y);
        const k = corner >= 0 ? C / 2 - 0.9 : (C / 2 - 1.3) * (0.45 + rng() * 0.55);
        const sx = corner >= 0 ? (corner & 1 ? 1 : -1) : (rng() < 0.5 ? -1 : 1);
        const sz = corner >= 0 ? (corner & 2 ? 1 : -1) : (rng() < 0.5 ? -1 : 1);
        return new THREE.Vector3(c.x + sx * k, 0, c.z + sz * k);
    }

    // 막힘 소품 (침대 · 휠체어 · 제세동기 · 사물함) — p 자리에 놓고 원 충돌을 단다
    function addProp(key, height, p, r)
    {
        const obj = spawn(key, { height });
        obj.position.copy(p);
        obj.rotation.y = Math.floor(rng() * 4) * Math.PI / 2;
        group.add(obj);
        blockers.push({ x: p.x, z: p.z, r });
        return obj;
    }

    return {
        group, cols, rows, C, W, H, boxes, blockers,
        center, cellOf, bfs, stepToward, collide, blocked, spotIn, addProp,
        dispose()
        {
            scene.remove(group);
            group.traverse((o) => o.geometry?.dispose?.());
        },
    };
}
