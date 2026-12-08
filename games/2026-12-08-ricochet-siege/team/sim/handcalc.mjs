// 기능 : 튕김 산성 손계산 모델 — 규칙 코어(src/core) 없이 data.js 숫자로 판 흐름을 어림한다.
// 실제 튕김 물리는 없다. "구슬 한 발이 초당 돌을 몇 번 맞히나(hitRate)" 를 봇 실력으로 가정한다.
// 코어가 생기면 sim/run.mjs 가 createGame(DATA, seed) 로 진짜 시뮬레이션을 한다. 이 파일은 초안 근거용.
// 실행: node games/2026-12-08-ricochet-siege/team/sim/handcalc.mjs [판수]
import { DATA as D } from '../../data.js';

const N = Number(process.argv[2] || 300);

// 봇 가정 (손계산 가정값 — 코어 시뮬로 검증할 것)
const BOTS = {
  good:   { hitRate: 1.5, focusOldest: 0.9, dangerTake: 0.25, bossHit: 0.55, pick: 'smart' },
  sloppy: { hitRate: 0.85, focusOldest: 0.35, dangerTake: 0.1, bossHit: 0.4, pick: 'random' },
  random: { hitRate: 0.6, focusOldest: 0.0, dangerTake: 0.05, bossHit: 0.3, pick: 'random' },
};

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const lv = (a, l) => (Array.isArray(a) ? a[l - 1] : a);

// 구슬 한 번 맞힘의 실효 피해 (성질을 대충 피해로 바꿈)
function effDmg(kind, l, armoredFrac) {
  const b = D.balls[kind];
  const d = lv(b.dmg, l);
  const armorLoss = armoredFrac * Math.min(D.armorReduce, d - 1);
  switch (kind) {
    case 'stone': return d - armorLoss;
    case 'ember': return d - armorLoss + lv(b.burnDps, l) * Math.min(lv(b.burnTime, l), 1.5) * 0.5;
    case 'frost': return (d - armorLoss) * 1.3;
    case 'spark': return d - armorLoss + lv(b.chainCount, l) * lv(b.chainDmg, l) * 0.6;
    case 'thorn': return (d - armorLoss) * (1 + 0.35 * lv(b.pierceCount, l));
    case 'iron': return (d - armorLoss) * b.speedMul * 1.1;
    case 'steam': return d + b.steamDmg * 2.0;
    case 'lance': return d * (1 + 0.3 * b.pierceCount) + b.chainCount * b.chainDmg * 0.5;
    case 'meteor': return (d + b.splashDmg * 1.2 + b.burnDps * 1.0) * b.speedMul;
  }
}
const BASE = ['stone', 'ember', 'frost', 'spark', 'thorn', 'iron'];
const EVO = { steam: ['ember', 'frost'], lance: ['spark', 'thorn'], meteor: ['iron', 'ember'] };

function play(bot, seed) {
  const r = rng(seed);
  let t = 0, stage = 1, stageT = 0, hearts = D.startHearts, score = 0, xp = 0, level = 1;
  let volleyUps = 0, firstLv = null;
  const slots = Array.from({ length: D.startSlots }, () => ({ kind: 'stone', lv: 1 }));
  let bricks = []; // {hp, maxHp, y(bottom)}
  // 시작 줄
  for (let row = 0; row < D.startRows; row++)
    for (let c = 0; c < D.cols; c++) if (r() < D.startRowsFill) {
      const hp = D.startRowsHp[0] + Math.floor(r() * (D.startRowsHp[1] - D.startRowsHp[0] + 1));
      bricks.push({ hp, maxHp: hp, y: D.startRowsBottomY - row * D.rowH });
    }
  let rowTimer = 0, boss = null, won = false, golds = 0;
  const dt = 0.25;
  const levelUps = [];

  function cards() {
    const opts = [];
    const have = new Set(slots.map((s) => s.kind));
    const stoneIdx = slots.findIndex((s) => s.kind === 'stone');
    if (slots.length < D.maxSlots || stoneIdx >= 0) for (const k of BASE) if (!have.has(k)) opts.push({ t: 'new', k });
    for (const s of slots) if (D.balls[s.kind].from === undefined && s.lv < D.ballMaxLevel) opts.push({ t: 'up', k: s.kind });
    if (hearts < D.maxHearts) opts.push({ t: 'heart' });
    if (volleyUps < D.maxVolleyUps) opts.push({ t: 'volley' });
    let evo = null;
    for (const [e, [a, b]] of Object.entries(EVO)) {
      const A = slots.find((s) => s.kind === a), B = slots.find((s) => s.kind === b);
      if (A && B && A.lv >= D.mergeLevel && B.lv >= D.mergeLevel) { evo = { t: 'evo', k: e }; break; }
    }
    const out = [];
    if (evo) out.push(evo);
    if (level === 1 && D.firstCardsHaveNewBall) { const n = opts.filter((o) => o.t === 'new'); if (n.length) out.push(n[Math.floor(r() * n.length)]); }
    const pool = opts.filter((o) => !out.some((x) => x.t === o.t && x.k === o.k));
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    while (out.length < 3) out.push({ t: 'pouch' });
    return out;
  }
  function apply(c) {
    if (c.t === 'new') { if (slots.length < D.maxSlots) slots.push({ kind: c.k, lv: 1 }); else slots[slots.findIndex((s) => s.kind === 'stone')] = { kind: c.k, lv: 1 }; }
    else if (c.t === 'up') slots.find((s) => s.kind === c.k).lv++;
    else if (c.t === 'heart') hearts++;
    else if (c.t === 'volley') volleyUps++;
    else if (c.t === 'pouch') score += D.pouchScore;
    else if (c.t === 'evo') { const [a, b] = EVO[c.k]; const i = slots.findIndex((s) => s.kind === a); slots.splice(i, 1, { kind: c.k, lv: 1 }); slots.splice(slots.findIndex((s) => s.kind === b), 1); }
  }
  function rank(c) {
    if (c.t === 'evo') return 100;
    if (c.t === 'heart') return hearts <= 2 ? 90 : 5;
    if (c.t === 'new') return slots.length < D.maxSlots ? 60 + (c.k === 'ember' || c.k === 'spark' ? 5 : 0) : 30;
    if (c.t === 'volley') return 50;
    if (c.t === 'up') { const s = slots.find((x) => x.kind === c.k); return 40 + (s.lv < D.mergeLevel && c.k !== 'stone' ? 15 : 0) - (c.k === 'stone' ? 15 : 0); }
    return 0;
  }
  function levelUp() {
    level++; levelUps.push(t);
    if (firstLv === null) firstLv = t;
    const cs = cards();
    const pick = bot.pick === 'smart' ? cs.reduce((a, b) => (rank(b) > rank(a) ? b : a)) : cs[Math.floor(r() * 3)];
    apply(pick);
  }
  function gainXp(x) { xp += x; while (xp >= D.xpNext(level)) { xp -= D.xpNext(level); levelUp(); } }
  const dps = (armoredFrac, onBoss) => {
    let sum = 0;
    const per = D.ballsPerSlot + volleyUps;
    for (const s of slots) sum += per * effDmg(s.kind, s.lv, armoredFrac);
    const balls = Math.min(D.maxBallsOnScreen, slots.length * per);
    sum *= balls / (slots.length * per);
    return sum * (onBoss ? bot.bossHit : bot.hitRate) * (0.85 + 0.3 * r());
  };

  while (t < 900) {
    t += dt;
    const tut = t < D.tutorialTime ? D.tutorialDescendMul : 1;
    const v = D.descendSpeed(stage) * tut;
    if (!boss) {
      stageT += dt; rowTimer += dt;
      if (rowTimer >= D.rowInterval(stage)) {
        rowTimer = 0;
        const hpT = Math.max(1, Math.round(D.hpBase * D.hpGrowth ** (t / 60)));
        let n = 0;
        for (let c = 0; c < D.cols; c++) if (r() < D.fillChance(stage)) n++;
        n = Math.max(1, Math.min(D.cols - 1, n));
        for (let i = 0; i < n; i++) {
          const hp = Math.max(1, Math.round(hpT * (1 + D.hpJitter * (2 * r() - 1))));
          bricks.push({ hp, maxHp: hp, y: 0 });
        }
        if (golds < D.goldPerStage && r() < D.goldChance) { golds++; const hp = hpT * D.goldHpMul; bricks.push({ hp, maxHp: hp, y: 0, gold: true, age: 0 }); }
      }
      if (stageT >= D.stageTime) { boss = { hp: D.bossHp[stage], y: 0 }; }
    }
    // 내려오기 · 새기
    for (const b of bricks) { b.y += v * dt; if (b.gold) b.age += dt; }
    bricks = bricks.filter((b) => !(b.gold && b.age > D.goldEscapeTime));
    const leak = bricks.filter((b) => b.y >= D.lineY);
    hearts -= leak.length; bricks = bricks.filter((b) => b.y < D.lineY);
    if (hearts <= 0) break;
    // 피해
    const armoredFrac = D.traitChance.armored(stage);
    let budget = dps(armoredFrac, false) * dt;
    if (boss) {
      // 거인전: 남은 돌 먼저 조금, 나머지는 거인
      const bossShare = bricks.length ? 0.6 : 1;
      boss.hp -= dps(0, true) * dt * bossShare; // 거인은 bossHit 로
      budget *= 1 - bossShare;
      boss.y += D.bossDescend * dt;
      if (stage === 1 && Math.floor(t / D.bossSummonEvery) !== Math.floor((t - dt) / D.bossSummonEvery)) {
        const hpT = Math.round(D.hpBase * D.hpGrowth ** (t / 60));
        bricks.push({ hp: hpT, maxHp: hpT, y: 0 }, { hp: hpT, maxHp: hpT, y: 0 });
      }
      if (boss.y + D.bossRows * D.rowH >= D.lineY) { hearts = 0; break; }
      if (boss.hp <= 0) {
        score += D.bossScore[stage]; hearts = Math.min(D.maxHearts, hearts + 1);
        boss = null; levelUp();
        if (stage === 3) { won = true; break; }
        stage++; stageT = 0; golds = 0;
      }
    }
    while (budget > 0 && bricks.length) {
      let i;
      if (r() < bot.focusOldest) { i = 0; for (let k = 1; k < bricks.length; k++) if (bricks[k].y > bricks[i].y) i = k; }
      else i = Math.floor(r() * bricks.length);
      const b = bricks[i];
      // 아슬아슬: 잘하는 봇은 위험 띠 근처까지 기다린 돌을 조금 노린다
      const take = Math.min(budget, b.hp); b.hp -= take; budget -= take;
      if (b.hp <= 0) {
        const danger = b.y > D.lineY - D.dangerZone || r() < bot.dangerTake * 0.3;
        const mul = danger ? D.dangerMul : 1;
        score += b.maxHp * mul;
        gainXp(Math.max(1, Math.round(D.xpPerKill * b.maxHp ** D.xpHpPow * (b.gold ? D.goldXpMul : 1))) * mul);
        bricks.splice(i, 1);
      } else break;
    }
  }
  if (won) score += hearts * D.heartBonus + Math.max(0, D.parTime - t) * D.timeBonus;
  return { t, won, score: Math.round(score), stage, level, firstLv, levelUps };
}

const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const rows = [];
for (const [name, bot] of Object.entries(BOTS)) {
  const res = []; for (let i = 0; i < N; i++) res.push(play(bot, 1000 + i));
  const T = res.map((x) => x.t);
  rows.push({
    bot: name, runs: N,
    medMin: (q(T, 0.5) / 60).toFixed(2), p10Min: (q(T, 0.1) / 60).toFixed(2), p90Min: (q(T, 0.9) / 60).toFixed(2),
    under1min: (100 * res.filter((x) => x.t < 60).length / N).toFixed(0) + '%',
    win: (100 * res.filter((x) => x.won).length / N).toFixed(0) + '%',
    scoreMed: q(res.map((x) => x.score), 0.5),
    stageMed: q(res.map((x) => x.stage), 0.5),
    levelMed: q(res.map((x) => x.level), 0.5),
    firstLvMed: q(res.map((x) => x.firstLv ?? 999), 0.5), firstLvP90: q(res.map((x) => x.firstLv ?? 999), 0.9),
  });
}
console.table(rows);
// 체력 곡선
console.log('hp(t):', [0, 60, 120, 180, 240, 300, 360, 420].map((s) => `${s / 60}분=${Math.round(D.hpBase * D.hpGrowth ** (s / 60))}`).join(' '));
console.log('xpNext:', Array.from({ length: 20 }, (_, i) => D.xpNext(i + 1)).join(' '));
