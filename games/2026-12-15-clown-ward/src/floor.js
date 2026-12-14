// 기능 : 층 꾸미기 — 비상구 · 사물함 · 소품(침대 · 휠체어 · 제세동기) · 열쇠 · 건전지 자리, 삐에로가 기다릴 칸
import * as THREE from 'three';
import { spawn } from './engine/assets.js';

const PROPS = [['bed', 0.8, 0.8], ['wheelchair', 1.0, 0.5], ['defib', 0.7, 0.35]];

export function furnish(ward, row, rng)
{
    const items = [];
    const lockers = [];
    const shuffle = (arr) =>
    {
        for (let i = arr.length - 1; i > 0; --i)
        {
            const j = Math.floor(rng() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };
    const all = [];
    for (let y = 0; y < row.rows; ++y)
    {
        for (let x = 0; x < row.cols; ++x)
        {
            all.push([x, y]);
        }
    }
    // 비상구: 시작 칸(0, 0)에서 가장 먼 가장자리 칸의 바깥 벽
    const { dist } = ward.bfs(0, 0);
    const edge = all.filter(([x, y]) => x === 0 || y === 0 || x === row.cols - 1 || y === row.rows - 1);
    const [ex, ey] = edge.reduce((a, b) => (dist[b[1] * row.cols + b[0]] > dist[a[1] * row.cols + a[0]] ? b : a));
    const c = ward.center(ex, ey);
    const side = ex === row.cols - 1 ? [1, 0] : ey === row.rows - 1 ? [0, 1] : ex === 0 ? [-1, 0] : [0, -1];
    const exitPos = new THREE.Vector3(c.x + side[0] * (row.cell / 2 - 0.8), 0, c.z + side[1] * (row.cell / 2 - 0.8));
    const door = spawn('door', { height: 2.2 });
    door.position.set(c.x + side[0] * (row.cell / 2 - 0.2), 0, c.z + side[1] * (row.cell / 2 - 0.2));
    door.rotation.y = Math.atan2(-side[0], -side[1]);
    ward.group.add(door);

    // 소품 · 사물함은 칸 모서리에, 열쇠는 시작 칸이 아닌 서로 다른 칸에
    const slots = [];
    all.forEach(([x, y]) => [0, 1, 2, 3].forEach((k) => slots.push([x, y, k])));
    shuffle(slots);
    const take = () =>
    {
        const sl = slots.pop();
        return ward.spotIn(sl[0], sl[1], sl[2]);
    };
    for (let k = 0; k < row.lockers; ++k)
    {
        const p = take();
        const obj = ward.addProp('locker', 2.0, p, 0.5);
        obj.rotation.y = Math.atan2(ward.center(...ward.cellOf(p)).x - p.x, ward.center(...ward.cellOf(p)).z - p.z);
        lockers.push({ obj, pos: p });
    }
    for (let k = 0; k < row.props; ++k)
    {
        const [key, h, r] = PROPS[k % PROPS.length];
        ward.addProp(key, h, take(), r);
    }
    const cells = shuffle(all.filter(([x, y]) => x + y > 0));
    for (let k = 0; k < row.keys; ++k)
    {
        const [x, y] = cells[k % cells.length];
        addItem(ward, items, rng, 'key', ward.spotIn(x, y));
    }
    for (let k = 0; k < row.batteries; ++k)
    {
        const [x, y] = cells[(row.keys + k) % cells.length];
        addItem(ward, items, rng, 'battery', ward.spotIn(x, y));
    }
    // 삐에로는 시작 칸에서 먼 칸에서 기다린다
    const far = all.filter(([x, y]) => dist[y * row.cols + x] >= Math.max(2, Math.floor((row.cols + row.rows) / 2)));
    const [cx, cy] = far.length > 0 ? far[Math.floor(rng() * far.length)] : [row.cols - 1, row.rows - 1];
    return { items, lockers, exitPos, clownAt: ward.center(cx, cy) };
}

function addItem(ward, items, rng, kind, pos)
{
    let obj;
    if (kind === 'key')
    {
        obj = spawn('key', { height: 0.5 });
        obj.traverse((o) => { if (o.isMesh === true) { o.material.color.set(0xffc93c); o.material.emissive.set(0xffa000); o.material.emissiveIntensity = 0.35; } });
    }
    else
    {
        obj = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12), new THREE.MeshStandardMaterial({ color: 0x35d06a, emissive: 0x1a8a3a, emissiveIntensity: 0.35 }));
        body.position.y = 0.18;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
        cap.position.y = 0.39;
        obj.add(body, cap);
    }
    obj.position.copy(pos);
    ward.group.add(obj);
    items.push({ kind, obj, base: pos.clone(), t: rng() * 6 });
}
