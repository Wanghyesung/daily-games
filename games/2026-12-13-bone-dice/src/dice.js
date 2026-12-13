// 기능 : 주사위 그림 — 면 그림(캔버스) · 3D 상자 · 붙잡음 테두리 · 던짐 연출(정해진 면으로 굴러 멈춤)
import * as THREE from 'three';

const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => new THREE.Vector3(...n));
const UP = new THREE.Vector3(0, 1, 0);
const PIP_AT = {
    1: [[0.5, 0.5]],
    2: [[0.27, 0.27], [0.73, 0.73]],
    3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
    4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
    6: [[0.28, 0.23], [0.72, 0.23], [0.28, 0.5], [0.72, 0.5], [0.28, 0.77], [0.72, 0.77]],
};

// 면 하나 그림. faceRows: data.faces (표식 색 · 별 여부)
function faceTexture(face, faceRows)
{
    const S = 128;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d');
    const row = face.mark !== null ? faceRows.find((f) => f.id === face.mark) : null;
    g.fillStyle = '#efe6d2';
    g.fillRect(0, 0, S, S);
    if (row !== null)
    {
        g.fillStyle = row.color;
        g.globalAlpha = 0.35;
        g.fillRect(0, 0, S, S);
        g.globalAlpha = 1;
        g.strokeStyle = row.color;
        g.lineWidth = 12;
        g.strokeRect(10, 10, S - 20, S - 20);
    }
    g.strokeStyle = '#b9a88a';
    g.lineWidth = 6;
    g.strokeRect(3, 3, S - 6, S - 6);
    if (row?.wild === true)
    {
        g.fillStyle = '#1f5f86';
        g.beginPath();
        for (let k = 0; k < 10; ++k)
        {
            const r = k % 2 === 0 ? 44 : 18;
            const a = -Math.PI / 2 + (k * Math.PI) / 5;
            g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
    }
    else
    {
        g.fillStyle = face.pip === 1 || row?.id === 'fire' ? '#9b1d1d' : '#201812';
        const rad = face.pip === 1 ? 17 : 11;
        for (const [x, y] of PIP_AT[face.pip])
        {
            g.beginPath();
            g.arc(x * S, y * S, rad, 0, Math.PI * 2);
            g.fill();
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

export function createDieMesh(die, size, faceRows)
{
    const mats = die.faces.map((f) => new THREE.MeshStandardMaterial({ map: faceTexture(f, faceRows), roughness: 0.55 }));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(size * 1.14, size * 1.14, size * 1.14), new THREE.MeshBasicMaterial({ color: 0xffc94a, side: THREE.BackSide, transparent: true, opacity: 0.9 }));
    rim.visible = false;
    mesh.add(rim);
    mesh.userData.rim = rim;
    mesh.userData.size = size;
    return mesh;
}

export function refreshDie(mesh, die, faceRows)
{
    mesh.material.forEach((m, i) =>
    {
        m.map.dispose();
        m.map = faceTexture(die.faces[i], faceRows);
        m.needsUpdate = true;
    });
}

// 면 faceIdx 가 위로 오게 하는 회전 + 바닥에서 도는 각 yaw
function topQuat(faceIdx, yaw)
{
    const q = new THREE.Quaternion().setFromUnitVectors(NORMALS[faceIdx], UP);
    return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(q);
}

// 던짐 시작: from → to 로 튀며 굴러 faceIdx 가 위로 멈춘다
export function startRoll(mesh, { from, to, faceIdx, delay, time, bounces, height, rng })
{
    const axis = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    mesh.userData.roll = {
        from: from.clone(), to: to.clone(), delay, time, t: 0, bounces, height,
        end: topQuat(faceIdx, (rng() - 0.5) * 0.7), axis, spin: (3 + rng() * 3) * Math.PI, lastHop: 0,
    };
}

// 미끄러짐(붙잡기 · 풀기): 면은 그대로, 자리만 옮긴다
export function startSlide(mesh, to, time)
{
    mesh.userData.slide = { from: mesh.position.clone(), to: to.clone(), t: 0, time };
}

const tmpQ = new THREE.Quaternion();
// 한 걸음. 바닥에 닿은 순간 'hop' 세기(0~1)를 돌려준다(소리 · 먼지용)
export function stepDie(mesh, dt)
{
    const half = mesh.userData.size / 2;
    const sl = mesh.userData.slide;
    if (sl !== undefined)
    {
        sl.t = Math.min(1, sl.t + dt / sl.time);
        const k = 1 - (1 - sl.t) ** 3;
        mesh.position.lerpVectors(sl.from, sl.to, k);
        mesh.position.y = half + Math.sin(sl.t * Math.PI) * 0.35;
        if (sl.t >= 1) { delete mesh.userData.slide; }
    }
    const r = mesh.userData.roll;
    if (r === undefined) { return 0; }
    if (r.delay > 0)
    {
        r.delay -= dt;
        mesh.visible = r.delay <= 0 || mesh.visible;
        return 0;
    }
    mesh.visible = true;
    r.t = Math.min(1, r.t + dt / r.time);
    const k = 1 - (1 - r.t) ** 2;
    mesh.position.lerpVectors(r.from, r.to, k);
    // 튀김: 갈수록 낮아지는 반 사인 여러 번
    const phase = k * r.bounces;
    const hop = Math.floor(phase);
    const amp = r.height * 0.45 ** hop;
    mesh.position.y = half + Math.abs(Math.sin((phase - hop) * Math.PI)) * amp * (1 - r.t);
    tmpQ.setFromAxisAngle(r.axis, (1 - k) ** 1.5 * r.spin);
    mesh.quaternion.copy(r.end).premultiply(tmpQ);
    let hit = 0;
    if (hop > r.lastHop)
    {
        r.lastHop = hop;
        hit = amp + 0.2;
    }
    if (r.t >= 1)
    {
        mesh.quaternion.copy(r.end);
        mesh.position.copy(r.to);
        delete mesh.userData.roll;
        hit = 0.3;
    }
    return hit;
}

export const isMoving = (mesh) => mesh.userData.roll !== undefined || mesh.userData.slide !== undefined;
