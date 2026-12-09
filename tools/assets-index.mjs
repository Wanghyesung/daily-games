// 기능 : 공용 에셋 라이브러리(lib/assets) 목록을 만든다 — 제작이 파일을 뒤지지 않고 목록만 읽게
//   node tools/assets-index.mjs
//   lib/assets/INDEX.md            묶음마다 한 줄 (무엇 · 개수 · 크기 · 미리보기 · 애니)
//   lib/assets/<종류>/<묶음>/LIST.md  모델 · 소리 · 그림 이름, 애니 이름
//   혜성이 올린 에셋(lib/assets/user/<이름>/)은 맨 위에 둔다. 설명은 그 폴더의 info.md 첫 줄
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(ROOT, 'lib', 'assets');
const KINDS = ['user', 'quaternius', 'kenney', 'audio', 'vfx', 'ui'];
const ABOUT = {
    'quaternius': '사람형 캐릭터 2종(ubc-male · ubc-female, 뼈 65개) + 같은 뼈의 애니 43개(ual-animations: 걷기 · 달리기 · 권총 · 검 · 주먹 · 구르기 · 죽음 · 마법 …). 애니를 캐릭터에 바로 입힌다',
    'kenney/blaster-kit': '총 · 블래스터 · 탄 (SF 사격)',
    'kenney/blocky-characters': '블록 사람 캐릭터 (노드 애니)',
    'kenney/mini-characters': '작은 사람 캐릭터 · 소품 (뼈 애니: 걷기 · 달리기 · 공격 …)',
    'kenney/city-kit-commercial': '도시 상가 건물',
    'kenney/city-kit-suburban': '주택가 집 · 울타리 · 나무',
    'kenney/city-kit-roads': '도로 · 교차로 · 신호등 · 가로등',
    'kenney/car-kit': '자동차 · 트럭 · 경찰차 · 바퀴',
    'kenney/castle-kit': '성벽 · 탑 · 성문 · 다리',
    'kenney/fantasy-town-kit': '판타지 마을 건물 · 지붕 · 벽 · 소품',
    'kenney/modular-dungeon-kit': '던전 방 · 복도 · 벽 · 문 (모듈)',
    'kenney/mini-dungeon': '작은 던전 타일 · 캐릭터 · 소품',
    'kenney/graveyard-kit': '묘지 · 비석 · 울타리 · 해골 · 유령 (애니 있음)',
    'kenney/nature-kit': '나무 · 바위 · 풀 · 꽃 · 땅 · 다리 · 캠프 (329개)',
    'kenney/survival-kit': '생존 소품 · 텐트 · 도구 · 상자',
    'kenney/space-station-kit': '우주 정거장 복도 · 방 · 소품',
    'kenney/modular-space-kit': '우주 기지 모듈 · 벽 · 문',
    'kenney/tower-defense-kit': '타워 디펜스 길 · 타워 · 적 · 지형 타일',
    'kenney/hexagon-kit': '육각 타일 지형 · 건물 (전략)',
    'audio/impact-sounds': '타격 · 발소리 · 부딪힘',
    'audio/interface-sounds': 'UI 클릭 · 확인 · 오류',
    'audio/sci-fi-sounds': '레이저 · 엔진 · 폭발 · SF 효과',
    'audio/rpg-audio': '칼 · 문 · 동전 · 책 · 천 (RPG 효과)',
    'vfx/particle-pack': '파티클 텍스처(투명 PNG): 불 · 연기 · 빛 · 마법 · 별 · 흔적',
    'ui/ui-pack': 'UI 버튼 · 패널 · 슬라이더 (색별 PNG)',
};

function walk(dir)
{
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

function glbJson(file)
{
    const buf = fs.readFileSync(file);
    if (buf.readUInt32LE(0) !== 0x46546c67)
    {
        return null;
    }
    const len = buf.readUInt32LE(12);
    return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}

function packs()
{
    const out = [];
    for (const kind of KINDS)
    {
        const dir = path.join(LIB, kind);
        if (fs.existsSync(dir) === false)
        {
            continue;
        }
        if (kind === 'quaternius')
        {
            out.push({ key: kind, dir });
            continue;
        }
        for (const ent of fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()))
        {
            out.push({ key: `${kind}/${ent.name}`, dir: path.join(dir, ent.name) });
        }
    }
    return out;
}

function describe(pack)
{
    if (pack.key.startsWith('user/'))
    {
        const info = path.join(pack.dir, 'info.md');
        return fs.existsSync(info) === true ? fs.readFileSync(info, 'utf8').split('\n').find((l) => l.trim() !== '' && l.startsWith('#') === false)?.trim() ?? '(설명 없음)' : '(info.md 없음)';
    }
    return ABOUT[pack.key] ?? '';
}

const rel = (file) => path.relative(path.join(ROOT, 'lib'), file).split(path.sep).join('/');
const lines = [
    '# 공용 에셋 목록 — `node tools/assets-index.mjs` 가 만든다 (손으로 고치지 않는다)',
    '',
    '게임에서 부르는 경로: `../../lib/<경로>` (예: `../../lib/assets/kenney/castle-kit/tower.glb`). 묶음마다 이름 목록은 그 폴더의 `LIST.md`.',
    '라이선스: Kenney · Quaternius 는 CC0, three.js 는 MIT. 혜성 에셋(user/)은 그 폴더 info.md 를 따른다.',
    '',
    '| 묶음 | 무엇 | 개수 | 크기 | 애니 | 미리보기 |',
    '|---|---|---|---|---|---|',
];

for (const pack of packs())
{
    const files = walk(pack.dir).filter((f) => /LIST\.md$|License\.txt$|info\.md$/i.test(f) === false);
    const models = files.filter((f) => /\.(glb|gltf)$/i.test(f));
    const sounds = files.filter((f) => /\.(ogg|mp3|wav)$/i.test(f));
    const images = files.filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && /[\\/]Textures[\\/]/.test(f) === false && /preview\.png$/i.test(f) === false);
    const bytes = files.reduce((a, f) => a + fs.statSync(f).size, 0);
    const animNames = new Set();
    const animated = [];
    for (const f of models.filter((m) => m.toLowerCase().endsWith('.glb')))
    {
        const json = glbJson(f);
        const names = (json?.animations ?? []).map((a) => a.name);
        if (names.length > 0)
        {
            animated.push(`${path.basename(f, '.glb')}${(json.skins ?? []).length > 0 ? '(뼈)' : ''}`);
            names.forEach((n) => animNames.add(n));
        }
    }
    const preview = files.find((f) => /preview\.png$/i.test(f));
    const count = [models.length && `모델 ${models.length}`, sounds.length && `소리 ${sounds.length}`, images.length && `그림 ${images.length}`].filter(Boolean).join(' · ');
    lines.push(`| \`assets/${pack.key}\` | ${describe(pack)} | ${count} | ${(bytes / 1048576).toFixed(1)}MB | ${animated.length > 0 ? `${animated.length}개 파일 · ${animNames.size}종` : ''} | ${preview !== undefined ? `\`${rel(preview)}\`` : ''} |`);

    const list = [`# ${pack.key}`, '', describe(pack), ''];
    if (models.length > 0)
    {
        list.push('## 모델', models.map((f) => path.relative(pack.dir, f).split(path.sep).join('/').replace(/\.(glb|gltf)$/i, '')).join(', '), '');
    }
    if (animated.length > 0)
    {
        list.push('## 애니가 든 파일', animated.join(', '), '', '## 애니 이름', [...animNames].join(', '), '');
    }
    if (sounds.length > 0)
    {
        list.push('## 소리', sounds.map((f) => path.basename(f)).join(', '), '');
    }
    if (images.length > 0)
    {
        list.push('## 그림', images.map((f) => path.relative(pack.dir, f).split(path.sep).join('/')).join(', '), '');
    }
    fs.writeFileSync(path.join(pack.dir, 'LIST.md'), list.join('\n'));
}

fs.writeFileSync(path.join(LIB, 'INDEX.md'), `${lines.join('\n')}\n`);
console.log(`lib/assets/INDEX.md — 묶음 ${lines.length - 7}개`);
