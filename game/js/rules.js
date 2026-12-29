// Core game rules: eight trades (levels 1-40), hidden Noticing, pack limits, crafting/building costs,
// 16-minute day/night/storm clock, and valley map exploration.
// Pure JS — runs in Node with no browser APIs and zero Math.random().

import { clamp, hash } from '../../art-direction/js/kit.js';
import { VALLEY, PLACES, BUNKERS, runX, h } from './land.js';
import { ITEMS, BASE_PACK_LIMIT, TRADES, TRADE_IDS, RECIPES, BUILD_COSTS } from '../content/things.js';
import { ERRANDS } from '../content/errands.js';
import { PROPOSALS } from './open.js';

export const DAY_LENGTH = 960; // 16-minute full day
export const MAP_COLS = 48;
export const MAP_ROWS = 32;
export const MAX_LEVEL = 40;
export const TOTAL_VALLEY_LAMPS = 15; // Exact conserved pool shared between town and camp on the hill

export const PRINT_MODES = [
  { id: 'full',   label: 'Full print',   lines: 1.0 },
  { id: 'softer', label: 'Softer print', lines: 0.5 },
  { id: 'none',   label: 'No lines',     lines: 0.0 },
];

export const TEXT_SIZES = [
  { id: 'normal', label: 'Normal',      scale: 1.0 },
  { id: 'large',  label: 'Large',       scale: 1.18 },
  { id: 'xlarge', label: 'Extra large', scale: 1.35 },
];

// Section 8.1 exact experience formula: Math.round(40 * Math.pow(n - 1, 1.9))
export function xpForLevel(level) {
  const n = clamp(Math.floor(level), 1, MAX_LEVEL);
  if (n <= 1) return 0;
  return Math.round(40 * Math.pow(n - 1, 1.9));
}

export function levelFromXp(xp) {
  const v = Math.max(0, Number(xp) || 0);
  let lvl = 1;
  while (lvl < MAX_LEVEL && v >= xpForLevel(lvl + 1)) lvl++;
  return lvl;
}

export function nextUnlock(tradeId, level) {
  const t = TRADES.find(x => x.id === tradeId);
  if (!t) return null;
  const milestones = Object.keys(t.unlocks).map(Number).sort((a, b) => a - b);
  for (const m of milestones) {
    if (level < m) return { level: m, text: t.unlocks[m] };
  }
  const last = milestones[milestones.length - 1];
  return last ? { level: last, text: t.unlocks[last] } : null;
}

// Authoritative summary of EVERY active trade unlock & buff (Part 12).
// At Level 1 with warmth=0 & towingPine=false, every sleigh/ski multiplier is strictly neutral (1.0 / 0)!
export function getTradeBonuses(rules) {
  const lv = id => (rules ? tradeLevel(rules, id) : 1);
  const mushing = lv('mushing');
  const skiing = lv('skiing');
  const timber = lv('timber');
  const ice = lv('ice');
  const fishing = lv('fishing');
  const building = lv('building');
  const cooking = lv('cooking');
  const carving = lv('carving');
  const warmth = rules && (rules.warmthTimer || 0) > 0 ? (cooking >= 30 ? 2 : 1) : 0;
  const towProg = rules?.errands?.prog?.['corwin-2'];
  const towingPine = !!(rules?.errands?.active?.includes('corwin-2') && towProg?.hitched && !towProg?.delivered);

  return {
    levels: { mushing, skiing, timber, ice, fishing, building, cooking, carving },
    warmth,
    towingPine,
    // Mushing unlocks (Lv 3, 6, 15, 20, 30; Lv 10 & 40 expand packCapacity)
    steerRateMul: mushing >= 3 ? 1.18 : 1.0,
    burstDrainMul: (mushing >= 6 ? 0.72 : 1.0) * (warmth > 0 ? 0.60 : 1.0),
    driftThreshold: mushing >= 15 ? 0.30 : 0.42,
    driftBonusMul: mushing >= 15 ? 1.28 : 1.0,
    uphillPullBonus: mushing >= 20 ? 1.25 : 1.0,
    burstRegenMul: (mushing >= 30 ? 1.55 : 1.0) * (warmth > 0 ? 1.70 : 1.0),
    warmthBurstSpeedAdd: warmth >= 2 ? 4.0 : warmth >= 1 ? 2.5 : 0,
    warmthBurstAccelMul: warmth > 0 ? 1.20 : 1.0,
    // Skiing unlocks (Lv 3, 6, 10, 15, 20, 30, 40)
    skiJumpMul: skiing >= 3 ? 1.22 : 1.0,
    skiTuckGravMul: skiing >= 6 ? 1.16 : 1.0,
    skiMaxSpeedAdd: (skiing >= 6 ? 3.5 : 0) + (warmth > 0 ? 2.0 : 0),
    skiCarveMul: skiing >= 40 ? 1.35 : (skiing >= 10 ? 1.22 : 1.0),
    skiEdgeGrip: skiing >= 10 ? 7.6 : 6.2,
    skiHerringboneMul: (skiing >= 15 ? 1.45 : 1.0) * (warmth > 0 ? 1.25 : 1.0),
    skiLandingPush: skiing >= 20 ? 2.4 : 0,
    skiFlatGlideAdd: (skiing >= 30 ? 3.2 : 0) + (warmth > 0 ? 2.2 : 0),
    skiDragMul: skiing >= 40 ? 0.78 : 1.0,
    // Foot warmth boost
    footRunMul: warmth > 0 ? 1.25 : 1.0,
    // Building unlocks (Lv 3 cursor speed, Lv 5 grow speed; Lv 2, 4, 6 expand packCapacity)
    buildCursorMul: building >= 3 ? 1.35 : 1.0,
    buildGrowTime: building >= 5 ? 0.70 : 1.20,
  };
}

// Gathering & crafting rhythm/yield config driven by real trade levels (Part 12).
export function gatherConfig(kind, rulesOrLevel) {
  const lvl = typeof rulesOrLevel === 'number'
    ? rulesOrLevel
    : (rulesOrLevel ? tradeLevel(rulesOrLevel, kind) : 1);
  if (kind === 'timber') {
    return {
      sweetHalf: lvl >= 6 ? 0.16 : 0.11,
      duration: lvl >= 15 ? 2.5 : 3.4,
      cleanQty: lvl >= 40 ? 5 : lvl >= 20 ? 4 : lvl >= 10 ? 3 : lvl >= 3 ? 2 : 1,
      missQty: lvl >= 30 ? 2 : 1,
    };
  }
  if (kind === 'ice') {
    return {
      sweetHalf: lvl >= 6 ? 0.16 : 0.11,
      duration: lvl >= 15 ? 2.5 : 3.4,
      cleanQty: lvl >= 40 ? 5 : lvl >= 20 ? 4 : lvl >= 10 ? 3 : lvl >= 3 ? 2 : 1,
      missQty: lvl >= 30 ? 2 : 1,
    };
  }
  if (kind === 'fishing') {
    return {
      sweetHalf: lvl >= 6 ? 0.16 : 0.11,
      duration: lvl >= 15 ? 3.0 : 4.2,
      cleanQty: lvl >= 40 ? 4 : lvl >= 20 ? 3 : lvl >= 3 ? 2 : 1,
      missQty: 1,
      weightBonusKg: lvl >= 30 ? 2.2 : lvl >= 10 ? 1.1 : 0,
    };
  }
  if (kind === 'cooking') {
    return {
      sweetHalf: lvl >= 10 ? 0.16 : 0.11,
      duration: lvl >= 15 ? 2.4 : 3.4,
      cleanQty: lvl >= 40 ? 4 : lvl >= 20 ? 3 : lvl >= 6 ? 2 : 1,
      missQty: 1,
      warmthDuration: lvl >= 3 ? 120 : 75,
    };
  }
  if (kind === 'carving') {
    return {
      sweetHalf: lvl >= 3 ? 0.16 : 0.11,
      duration: lvl >= 6 ? 2.5 : 3.4,
      cleanQty: lvl >= 40 ? 4 : lvl >= 20 ? 3 : lvl >= 10 ? 2 : 1,
      missQty: lvl >= 30 ? 2 : 1,
      saveTimberEvery2: lvl >= 15,
    };
  }
  return { sweetHalf: 0.11, duration: 3.4, cleanQty: 1, missQty: 1 };
}

export function createRulesState() {
  const xp = {};
  for (const id of TRADE_IDS) xp[id] = 0;
  return {
    printModeIndex: 0,
    textSizeIndex: 0,
    soundOn: true,
    reducedMotion: false,
    bestRunTime: null,
    worldTime: 120,
    dayNumber: 1,
    weatherOverride: null,
    currentMood: 'day',
    explored: new Uint8Array(MAP_COLS * MAP_ROWS),
    discoveredFinds: new Set(),
    discoveredPlaces: new Set(['lowPass']),
    // Eight visible trades + hidden ninth trade (Noticing, never displayed)
    xp,
    noticingXp: 0,
    // Pack inventory (itemId -> count)
    pack: {},
    // Neighbour help tracking
    helpedNeighbours: new Set(),
    // Warm broth buff timer
    warmthTimer: 0,
    // Passive distance accumulators for Mushing & Skiing XP
    mushDistAcc: 0,
    skiDistAcc: 0,
    // Pending level-up notifications [{ tradeId, name, level, unlock }]
    levelUps: [],
    // Settlement (Milestone 4): placed buildings in BUILDS order + hands state
    settlement: {
      buildings: [], // [{ stepIndex, id, model, x, z, ry }]
      handsAccepted: false,
    },
    // Bunker Row & Gate (Milestone 5 + Part 12): 15 errands with post-acceptance progress ledger
    errands: {
      active: [],   // errand IDs currently accepted
      done: [],     // errand IDs finished
      declined: [], // errand IDs declined (can always come back and accept!)
      prog: {},     // errandId -> per-errand progress recorded strictly AFTER acceptErrand!
    },
    catchCount: 0,
    lastCatchKg: 0,
    carveCount: 0,
    flags: {
      visitedGate: false,
      visitedLowPass: true,
    },
    stats: {
      peakSleighSpeed: 0,
      peakSkiSpeed: 0,
    },
    workerTalkDays: {}, // workerId -> first dayNumber spoken to
    gateUnlocked: false, // true once name is on the gate list -> gate opens & red ribbon appears on sleigh
    reindeerArrived: false, // true once the harnessed red sleigh arrives by your settlement
    sawStatueBack: false, // silent flag so Noticing increments once when flying behind the Colossus
    santaVisited: false,
    santaGiftReceived: false,
    santaCampAsked: 0,
    mailboxRead: false,
    sawHoldFHint: false,
    launchCount: 0,
  };
}

// [P] Conserved lamp total: every lamp/window lit in the settlement puts one out in the camp on the hill.
export function townLitLamps(rules) {
  let lit = 1; // Starting campfire counts as 1
  const list = rules.settlement?.buildings || [];
  for (const b of list) {
    const def = BUILD_COSTS[b.stepIndex];
    if (def) lit += def.lamps || 1;
  }
  return clamp(lit, 1, TOTAL_VALLEY_LAMPS);
}

export function campLitLamps(rules) {
  if (!PROPOSALS.campLampsDrain) return TOTAL_VALLEY_LAMPS;
  return Math.max(0, TOTAL_VALLEY_LAMPS - townLitLamps(rules));
}

export function nextBuildStep(rules) {
  const idx = (rules.settlement?.buildings || []).length;
  return idx < BUILD_COSTS.length ? { stepIndex: idx, ...BUILD_COSTS[idx] } : null;
}

export function placeSettlementBuilding(rules, x, z, ry, { free = false } = {}) {
  const next = nextBuildStep(rules);
  if (!next) return { ok: false, reason: 'Everything in the settlement is built.' };
  if (!free && !hasCost(rules, next.cost)) return { ok: false, reason: 'Not enough supplies in your pack.' };
  if (!free) spendCost(rules, next.cost);
  const rec = {
    stepIndex: next.stepIndex,
    id: next.id,
    model: next.model,
    x: +Number(x).toFixed(2),
    z: +Number(z).toFixed(2),
    ry: +Number(ry || 0).toFixed(3),
  };
  rules.settlement.buildings.push(rec);
  // Track building placement for any active 'buildings' errand accepted beforehand!
  for (const id of rules.errands?.active || []) {
    const e = getErrand(id);
    if (e?.check?.type === 'buildings') {
      const p = ensureErrandProg(rules, e);
      p.built = (p.built || 0) + 1;
    }
  }
  // 100 XP per building × 9 buildings = 900 XP -> Level 6 (reaches EVERY level Building promises!)
  const levelUp = addXp(rules, 'building', 100);
  return { ok: true, building: rec, levelUp, townLamps: townLitLamps(rules), campLamps: campLitLamps(rules) };
}

export function cyclePrintMode(rules) {
  rules.printModeIndex = (rules.printModeIndex + 1) % PRINT_MODES.length;
  return PRINT_MODES[rules.printModeIndex];
}

export function currentPrintMode(rules) {
  return PRINT_MODES[rules.printModeIndex] || PRINT_MODES[0];
}

export function cycleTextSize(rules) {
  rules.textSizeIndex = ((rules.textSizeIndex || 0) + 1) % TEXT_SIZES.length;
  return TEXT_SIZES[rules.textSizeIndex];
}

export function currentTextSize(rules) {
  return TEXT_SIZES[rules.textSizeIndex || 0] || TEXT_SIZES[0];
}

export function tradeLevel(rules, tradeId) {
  return levelFromXp(rules.xp[tradeId] || 0);
}

// Award experience in one of the eight trades. Returns new level info if a level-up occurred.
export function addXp(rules, tradeId, amount) {
  if (!PROPOSALS.eightTrades) return null;
  if (!(tradeId in rules.xp) || !Number.isFinite(amount) || amount <= 0) return null;
  const before = levelFromXp(rules.xp[tradeId]);
  rules.xp[tradeId] = Math.min(xpForLevel(MAX_LEVEL) + 1000, rules.xp[tradeId] + Math.round(amount));
  const after = levelFromXp(rules.xp[tradeId]);
  if (after > before) {
    const def = TRADES.find(t => t.id === tradeId);
    const unlock = def?.unlocks[after] || null;
    const ev = { tradeId, name: def?.name || tradeId, level: after, unlock };
    rules.levelUps.push(ev);
    return ev;
  }
  return null;
}

// [P] Hidden ninth trade: Noticing. No number, no message, no bell, no reward.
export function addNoticing(rules, amount = 1) {
  if (!PROPOSALS.noticing || !Number.isFinite(amount) || amount <= 0) return;
  rules.noticingXp = Math.min(100, rules.noticingXp + amount);
}

export function noticingLevel(rules) {
  return Math.floor((rules.noticingXp || 0) / 3);
}

// Pack limits & item operations
export function packCapacity(rules) {
  let cap = BASE_PACK_LIMIT;
  const mushLvl = tradeLevel(rules, 'mushing');
  const buildLvl = tradeLevel(rules, 'building');
  if (mushLvl >= 10) cap += 6;
  if (mushLvl >= 40) cap += 12;
  if (buildLvl >= 2) cap += 4;
  if (buildLvl >= 4) cap += 4;
  if (buildLvl >= 6) cap += 6;
  return cap;
}

export function packUsed(rules) {
  let sum = 0;
  for (const [id, count] of Object.entries(rules.pack)) {
    const w = ITEMS[id]?.weight ?? 1;
    sum += Math.max(0, count) * w;
  }
  return sum;
}

export function countItem(rules, itemId) {
  return Math.max(0, Math.floor(rules.pack[itemId] || 0));
}

// Adds up to `count` items respecting pack capacity; returns actual number added.
export function addItem(rules, itemId, count = 1) {
  if (!ITEMS[itemId] || count <= 0) return 0;
  const w = ITEMS[itemId].weight || 1;
  const space = Math.max(0, packCapacity(rules) - packUsed(rules));
  const canAdd = Math.min(Math.floor(count), Math.floor(space / w));
  if (canAdd <= 0) return 0;
  rules.pack[itemId] = countItem(rules, itemId) + canAdd;
  return canAdd;
}

export function hasCost(rules, cost) {
  for (const [id, qty] of Object.entries(cost || {})) {
    if (countItem(rules, id) < qty) return false;
  }
  return true;
}

export function spendCost(rules, cost) {
  if (!hasCost(rules, cost)) return false;
  for (const [id, qty] of Object.entries(cost || {})) {
    const rem = countItem(rules, id) - qty;
    if (rem <= 0) delete rules.pack[id];
    else rules.pack[id] = rem;
  }
  return true;
}

export function eatItem(rules, itemId) {
  if (!ITEMS[itemId]?.edible) return false;
  if (!spendCost(rules, { [itemId]: 1 })) return false;
  const cookLvl = tradeLevel(rules, 'cooking');
  rules.warmthTimer = Math.max(rules.warmthTimer, cookLvl >= 3 ? 120 : 75);
  return true;
}

// Put items down from the pack (Part 1): no mix of items may ever block every building!
export function dropItem(rules, itemId, count = 1) {
  const have = countItem(rules, itemId);
  const qty = Math.min(have, Math.max(1, Math.floor(count)));
  if (qty <= 0) return 0;
  const rem = have - qty;
  if (rem <= 0) delete rules.pack[itemId];
  else rules.pack[itemId] = rem;
  return qty;
}

function noteEarnedItem(rules, itemId, qty, extra = {}) {
  if (!qty || qty <= 0) return;
  for (const id of rules.errands?.active || []) {
    const e = getErrand(id);
    if (!e) continue;
    if (e.check.type === 'item' && e.check.item === itemId) {
      const p = ensureErrandProg(rules, e);
      p.earned = (p.earned || 0) + qty;
    } else if (e.check.type === 'bigFish' && itemId === 'char') {
      const p = ensureErrandProg(rules, e);
      const kg = Number(extra.fishWeightKg || 0);
      if (kg > (p.bestKg || 0)) p.bestKg = kg;
      if (kg >= (e.check.minKg || 3.8)) p.caught = true;
    }
  }
}

// Perform a gathering or crafting action with a timing/place quality result (clean = true/false).
// Each action awards ~26-28 XP and applies every real trade unlock in gatherConfig().
export function performGather(rules, kind, clean = true) {
  const cfg = gatherConfig(kind, rules);
  if (kind === 'timber') {
    const qty = clean ? cfg.cleanQty : cfg.missQty;
    const added = addItem(rules, 'timber', qty);
    noteEarnedItem(rules, 'timber', added);
    const up = addXp(rules, 'timber', clean ? 28 : 18);
    return { ok: true, item: 'timber', added, wanted: qty, xp: clean ? 28 : 18, levelUp: up, full: added < qty };
  }
  if (kind === 'ice') {
    const qty = clean ? cfg.cleanQty : cfg.missQty;
    const added = addItem(rules, 'ice', qty);
    noteEarnedItem(rules, 'ice', added);
    const up = addXp(rules, 'ice', clean ? 27 : 18);
    return { ok: true, item: 'ice', added, wanted: qty, xp: clean ? 27 : 18, levelUp: up, full: added < qty };
  }
  if (kind === 'fishing') {
    const qty = clean ? cfg.cleanQty : cfg.missQty;
    rules.catchCount = (rules.catchCount || 0) + 1;
    // Deterministic fish weight (1.8..6.8 kg), boosted by clean timing + Fishing Lv 10 (+1.1 kg) & Lv 30 (+2.2 kg)
    const r = hash(rules.catchCount * 37 + 11, clean ? 71 : 19);
    const fishWeightKg = +(1.8 + r * 2.5 + (clean ? 0.85 : 0) + (cfg.weightBonusKg || 0)).toFixed(1);
    rules.lastCatchKg = fishWeightKg;
    const added = addItem(rules, 'char', qty);
    noteEarnedItem(rules, 'char', added, { fishWeightKg });
    const up = addXp(rules, 'fishing', clean ? 28 : 18);
    return { ok: true, item: 'char', added, wanted: qty, fishWeightKg, xp: clean ? 28 : 18, levelUp: up, full: added < qty };
  }
  if (kind === 'cooking') {
    const rec = RECIPES.broth;
    if (!spendCost(rules, rec.input)) return { ok: false, reason: 'Needs Arctic Char from Kettle Lake.' };
    const qty = clean ? cfg.cleanQty : cfg.missQty;
    const added = addItem(rules, 'broth', qty);
    noteEarnedItem(rules, 'broth', added);
    const up = addXp(rules, 'cooking', clean ? 28 : 20);
    return { ok: true, item: 'broth', added, wanted: qty, xp: clean ? 28 : 20, levelUp: up, full: added < qty };
  }
  if (kind === 'carving') {
    const rec = RECIPES.carving;
    if (!spendCost(rules, rec.input)) return { ok: false, reason: 'Needs Split Timber from Tally Woods.' };
    rules.carveCount = (rules.carveCount || 0) + 1;
    const savedTimber = !!(clean && cfg.saveTimberEvery2 && (rules.carveCount % 2 === 0));
    if (savedTimber) addItem(rules, 'timber', 1);
    const qty = clean ? cfg.cleanQty : cfg.missQty;
    const added = addItem(rules, 'carving', qty);
    noteEarnedItem(rules, 'carving', added);
    const up = addXp(rules, 'carving', clean ? 26 : 19);
    return { ok: true, item: 'carving', added, wanted: qty, savedTimber, xp: clean ? 26 : 19, levelUp: up, full: added < qty };
  }
  return { ok: false, reason: 'Unknown trade.' };
}

// Neighbour trade: ALWAYS asks before taking anything (Part 1). Player may accept or decline!
export function canTradeNeighbour(rules, neighbour) {
  const w = neighbour?.wants;
  return !!(w && hasCost(rules, { [w.item]: w.count }));
}

export function executeNeighbourTrade(rules, neighbour) {
  const w = neighbour?.wants;
  if (!w || !hasCost(rules, { [w.item]: w.count })) {
    return { ok: false, kind: 'missing', line: neighbour?.greet || '' };
  }
  spendCost(rules, { [w.item]: w.count });
  const g = neighbour.gives;
  const added = addItem(rules, g.item, g.count);
  noteEarnedItem(rules, g.item, added);
  rules.helpedNeighbours.add(neighbour.id);
  return { ok: true, kind: 'traded', line: neighbour.thanks, gave: { ...g, added } };
}

export function interactNeighbour(rules, neighbour) {
  const already = rules.helpedNeighbours.has(neighbour.id);
  if (canTradeNeighbour(rules, neighbour)) {
    return {
      kind: 'offer',
      line: neighbour.tradeOffer || neighbour.greet,
      wants: neighbour.wants,
      gives: neighbour.gives,
    };
  }
  if (noticingLevel(rules) >= 1 && neighbour.noticingLine && already) {
    return { kind: 'noticing', line: neighbour.noticingLine };
  }
  return { kind: already ? 'after' : 'greet', line: already ? neighbour.after : neighbour.greet };
}

// Pure priority check (Part 1): work stations come before neighbours!
export function resolveWorkOrNeighbour(x, z, stations, neighbours, talkRadius = 5.0) {
  let bestSt = null, bestStD = 1e9;
  for (const st of stations) {
    const d = Math.hypot(x - st.x, z - st.z);
    if (d < st.r && d < bestStD) { bestStD = d; bestSt = st; }
  }
  if (bestSt) return { type: 'station', target: bestSt };
  let bestN = null, bestND = talkRadius;
  for (const n of neighbours) {
    const d = Math.hypot(x - n.x, z - n.z);
    if (d < bestND) { bestND = d; bestN = n; }
  }
  if (bestN) return { type: 'neighbour', target: bestN };
  return null;
}

// Award passive Mushing & Skiing XP from real travel (drifts, jumps, fast distance).
export function recordTravelProgress(rules, player, stepDist, justJumped, justDrifted, dt) {
  if (rules.warmthTimer > 0) rules.warmthTimer = Math.max(0, rules.warmthTimer - dt);
  if (player.mode === 'sleigh') {
    if (player.speed > rules.stats.peakSleighSpeed) rules.stats.peakSleighSpeed = +player.speed.toFixed(1);
    if (player.speed > 10) rules.mushDistAcc += stepDist;
    if (rules.mushDistAcc >= 85) {
      rules.mushDistAcc -= 85;
      addXp(rules, 'mushing', 14);
    }
    if (justJumped) addXp(rules, 'mushing', 22);
    if (justDrifted) addXp(rules, 'mushing', 18);
  } else if (player.mode === 'skis') {
    if (player.speed > rules.stats.peakSkiSpeed) rules.stats.peakSkiSpeed = +player.speed.toFixed(1);
    if (player.speed > 5) rules.skiDistAcc += stepDist;
    if (rules.skiDistAcc >= 75) {
      rules.skiDistAcc -= 75;
      addXp(rules, 'skiing', 16);
    }
    if (justJumped) addXp(rules, 'skiing', 20);
  }
  if (player.z >= 878) rules.flags.visitedGate = true;
  if (player.z <= 28 && Math.abs(player.x) < 40) rules.flags.visitedLowPass = true;
}

// ---------- Bunker Row Errands (Milestone 5 + Part 12: post-acceptance only!) ----------
export function getErrand(id) {
  return ERRANDS.find(e => e.id === id) || null;
}

function initErrandProg(rules, e) {
  const c = e.check;
  if (c.type === 'sunsetDelivery') {
    const tod = ((rules.worldTime % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
    const untilDusk = tod < 555 ? Math.min(c.timeLimit || 150, 600 - tod) : (c.timeLimit || 150);
    return { timeLeft: +untilDusk.toFixed(1), delivered: false, failed: false };
  }
  if (c.type === 'towTree') return { hitched: false, delivered: false };
  if (c.type === 'dogRace') return { state: 'waiting', rivalZ: 14, rivalX: runX(14), rivalSpeed: 0, elapsed: 0, won: false, failed: false };
  if (c.type === 'bigFish') return { bestKg: 0, caught: false };
  if (c.type === 'skiDescent') return { bestStreak: 0, peakSpeed: 0, done: false };
  if (c.type === 'item') return { earned: 0 };
  if (c.type === 'flag') return { done: false };
  if (c.type === 'finds') return { count: 0, foundId: null, foundLine: null };
  if (c.type === 'buildings') return { built: 0, startCount: (rules.settlement?.buildings || []).length };
  if (c.type === 'gateCircuit') return { touchedPass: false, done: false };
  return {};
}

function ensureErrandProg(rules, e) {
  if (!rules.errands.prog) rules.errands.prog = {};
  if (!rules.errands.prog[e.id]) rules.errands.prog[e.id] = initErrandProg(rules, e);
  return rules.errands.prog[e.id];
}

export function nextResidentErrand(rules, residentId) {
  const list = ERRANDS.filter(e => e.resident === residentId).sort((a, b) => a.order - b.order);
  for (const e of list) {
    if (!rules.errands.done.includes(e.id)) return e;
  }
  return null;
}

export function errandStatus(rules, errandId) {
  if (rules.errands.done.includes(errandId)) return 'done';
  if (rules.errands.active.includes(errandId)) return 'active';
  if (rules.errands.declined.includes(errandId)) return 'declined';
  return 'available';
}

export function acceptErrand(rules, errandId) {
  const e = getErrand(errandId);
  if (!e || rules.errands.done.includes(errandId)) return false;
  rules.errands.declined = rules.errands.declined.filter(id => id !== errandId);
  if (!rules.errands.active.includes(errandId)) rules.errands.active.push(errandId);
  if (!rules.errands.prog) rules.errands.prog = {};
  // Always start a brand-new post-acceptance baseline so NO errand is ever complete on offer!
  rules.errands.prog[errandId] = initErrandProg(rules, e);
  return true;
}

export function retryErrand(rules, errandId) {
  const e = getErrand(errandId);
  if (!e || !rules.errands.active.includes(errandId)) return false;
  if (!rules.errands.prog) rules.errands.prog = {};
  rules.errands.prog[errandId] = initErrandProg(rules, e);
  return true;
}

export function declineErrand(rules, errandId) {
  const e = getErrand(errandId);
  if (!e || rules.errands.done.includes(errandId)) return false;
  rules.errands.active = rules.errands.active.filter(id => id !== errandId);
  if (rules.errands.prog) delete rules.errands.prog[errandId];
  if (!rules.errands.declined.includes(errandId)) rules.errands.declined.push(errandId);
  return true;
}

// Record discovering a small off-path find (updates active 'finds' errands with what was actually found!).
export function recordDiscovery(rules, find) {
  if (!find) return false;
  const isNew = !rules.discoveredFinds.has(find.id);
  rules.discoveredFinds.add(find.id);
  for (const id of rules.errands?.active || []) {
    const e = getErrand(id);
    if (e?.check?.type === 'finds') {
      const p = ensureErrandProg(rules, e);
      p.count = (p.count || 0) + 1;
      p.foundId = find.id;
      p.foundLine = find.line;
    }
  }
  return isNew;
}

// Real-time update for active valley errands (sunset delivery, towed whole pine, rival dog race,
// ski descent > 20 m/s for 10 s, gate/pass flags, and pass-to-gate circuit).
// Returns array of short notification events [{ id, kind, title, line }].
export function updateErrandsProgress(rules, player, dt) {
  const events = [];
  if (!rules?.errands?.active?.length) return events;
  const atGate = player.z >= 878 && player.mode !== 'flying';
  const atPass = player.z <= 36 && Math.abs(player.x - runX(player.z)) < 48 && player.mode !== 'flying';
  const dMailbox = Math.hypot(player.x - (PLACES.settlement.x + 6.8), player.z - (PLACES.settlement.z - 5.5));
  const dWoods = Math.hypot(player.x - PLACES.tallyWoods.x, player.z - PLACES.tallyWoods.z);
  const dCorwin = Math.hypot(player.x - BUNKERS[0].x, player.z - BUNKERS[0].z);

  for (const id of rules.errands.active) {
    const e = getErrand(id);
    if (!e) continue;
    const p = ensureErrandProg(rules, e);
    const c = e.check;

    if (c.type === 'sunsetDelivery' && !p.delivered && !p.failed) {
      p.timeLeft = Math.max(0, (p.timeLeft ?? 150) - dt);
      if (dMailbox < 14 && player.mode !== 'flying') {
        p.delivered = true;
        p.secondsLeft = Math.round(p.timeLeft);
        events.push({ id, kind: 'done', title: e.title, line: 'Parcel tucked into your mailbox before sunset. Report back to Corwin.' });
      } else if (p.timeLeft <= 0) {
        p.failed = true;
        events.push({ id, kind: 'failed', title: e.title, line: 'Sunset caught the parcel. Return to Corwin to try again free.' });
      }
    } else if (c.type === 'towTree' && !p.delivered) {
      if (!p.hitched && dWoods < 24 && player.mode === 'sleigh') {
        p.hitched = true;
        events.push({ id, kind: 'step', title: e.title, line: 'Whole felled pine hitched behind your runners. Tow it to Corwin’s door.' });
      } else if (p.hitched && dCorwin < 22 && player.mode === 'sleigh') {
        p.delivered = true;
        events.push({ id, kind: 'done', title: e.title, line: 'Whole pine hauled to Corwin’s bunker. Step inside to collect your rope.' });
      }
    } else if (c.type === 'dogRace' && !p.won) {
      if (p.state === 'failed' && atPass && player.mode === 'sleigh' && player.speed < 4.0) {
        // Free instant rematch by pulling up to the Low Pass starting line again!
        p.state = 'waiting'; p.failed = false; p.rivalZ = 14; p.rivalX = runX(14) + 4.8; p.elapsed = 0;
      }
      if (p.state === 'waiting') {
        p.rivalZ = 14;
        p.rivalX = runX(14) + 4.8;
        p.rivalSpeed = 0;
        if (atPass && player.mode === 'sleigh' && player.speed > 5.0) {
          p.state = 'racing';
          p.elapsed = 0;
          events.push({ id, kind: 'step', title: e.title, line: 'The depot team lunges forward! Race them down the Long Run to the gate.' });
        }
      } else if (p.state === 'racing') {
        p.elapsed = (p.elapsed || 0) + dt;
        // Brisk competitive depot pace (~21 m/s average -> ~42 s to Gate, beatable with good burst/drift!)
        const segPace = 20.8 + Math.sin(p.rivalZ * 0.014) * 2.8 + (p.rivalZ > 650 ? 2.0 : 0);
        p.rivalSpeed = segPace;
        p.rivalZ = Math.min(892, p.rivalZ + segPace * dt);
        p.rivalX = runX(p.rivalZ) + 4.4 * Math.cos(p.rivalZ * 0.01);
        if (player.z >= 885 && player.mode === 'sleigh') {
          p.state = 'won';
          p.won = true;
          p.finishSec = +p.elapsed.toFixed(1);
          events.push({ id, kind: 'done', title: e.title, line: `Beat the depot team in ${p.finishSec} seconds! Tell Corwin.` });
        } else if (p.rivalZ >= 885) {
          p.state = 'failed';
          p.failed = true;
          events.push({ id, kind: 'failed', title: e.title, line: 'The depot sleigh reached the gate first. Head back to Low Pass to race again.' });
        }
      }
    } else if (c.type === 'skiDescent' && !p.done) {
      if (player.mode === 'skis' && player.speed >= (c.minSpeed || 20)) {
        const streak = player.skiFastStreak || 0;
        if (streak > (p.bestStreak || 0)) p.bestStreak = +streak.toFixed(2);
        if (player.speed > (p.peakSpeed || 0)) p.peakSpeed = +player.speed.toFixed(1);
        if (streak >= (c.minSec || 10)) {
          p.done = true;
          events.push({ id, kind: 'done', title: e.title, line: `Ten clean seconds over twenty on skis! Tell Dunstan.` });
        }
      }
    } else if (c.type === 'flag' && !p.done) {
      if (c.key === 'visitedGate' && atGate) p.done = true;
      if (c.key === 'visitedLowPass' && atPass) p.done = true;
    } else if (c.type === 'gateCircuit' && !p.done) {
      if (atPass) p.touchedPass = true;
      if (p.touchedPass && atGate) p.done = true;
    }
  }
  return events;
}

export function canCompleteErrand(rules, errand) {
  if (!errand) return false;
  if (!rules.errands.active.includes(errand.id)) return false;
  const p = rules.errands.prog?.[errand.id];
  if (!p) return false;
  const c = errand.check;
  if (c.type === 'item') return (p.earned || 0) >= (c.qty || 1) && countItem(rules, c.item) >= (c.qty || 1);
  if (c.type === 'bigFish') return !!p.caught && (p.bestKg || 0) >= (c.minKg || 3.8) && countItem(rules, 'char') >= 1;
  if (c.type === 'sunsetDelivery') return !!p.delivered;
  if (c.type === 'towTree') return !!p.delivered;
  if (c.type === 'dogRace') return !!p.won;
  if (c.type === 'skiDescent') return !!p.done;
  if (c.type === 'flag') return !!p.done;
  if (c.type === 'finds') return (p.count || 0) >= (c.min || 1);
  if (c.type === 'buildings') return (p.built || 0) >= (c.min || 1);
  if (c.type === 'gateCircuit') return !!p.done;
  return false;
}

// Completion reply matches what the player ACTUALLY did or brought (strictly <= 24 words, AU spelling).
export function formatErrandComplete(errand, prog = null) {
  if (!errand) return '';
  const p = prog || {};
  if (errand.id === 'corwin-1' && p.secondsLeft !== undefined) {
    return `Delivered with ${p.secondsLeft} seconds of daylight left! Not a crack on the cork. Take two scuttles of coal.`;
  }
  if (errand.id === 'corwin-3' && p.finishSec) {
    return `Beat the depot team in ${p.finishSec} seconds! I shall put a neat word in at the north gate.`;
  }
  if (errand.id === 'dunstan-1' && p.bestKg) {
    return `${p.bestKg.toFixed(1)} kilos of silver Kettle char! Have a biscuit, and take this hemp rope.`;
  }
  if (errand.id === 'dunstan-2' && p.peakSpeed) {
    return `Ten full seconds on skis up to ${Math.round(p.peakSpeed)} metres a second! Best way to feel winter air.`;
  }
  if (errand.id === 'harriet-2' && p.foundId) {
    const names = {
      mailbox: 'A lone mailbox in empty snow?',
      snowman: 'A mouthless snowman facing the wall?',
      tracks: 'Runner tracks stopping dead in open snow?',
      branchBell: 'A wool-stuffed bell tied to a bough?',
      scraper: 'An iron boot-scraper bolted to a boulder?',
      chairs: 'Three stools facing the frozen lake?',
      signpost: 'A signpost pointing only north?',
      iceKey: 'A brass key frozen upright in black ice?',
      buriedLamp: 'Three unlit lanterns buried to their necks?',
      tripod: 'A surveyor’s stand aimed at the chimneys?',
      parcel: 'A ribboned parcel addressed to nobody?',
      milestone: 'A carved stone marker reading zero?',
    };
    const lead = names[p.foundId] || 'That odd thing out in the snow?';
    return `${lead} Sound practice to keep a note of everything left outside.`;
  }
  return errand.complete;
}

export function completeErrand(rules, errandId) {
  const e = getErrand(errandId);
  if (!e || rules.errands.done.includes(errandId)) return { ok: false };
  if (!canCompleteErrand(rules, e)) return { ok: false, reason: 'Not ready yet.' };
  const prog = rules.errands.prog?.[errandId] ? { ...rules.errands.prog[errandId] } : {};
  if (e.check.type === 'item' && e.check.consume) {
    spendCost(rules, { [e.check.item]: e.check.qty || 1 });
  } else if (e.check.type === 'bigFish' && e.check.consume) {
    spendCost(rules, { char: 1 });
  }
  rules.errands.active = rules.errands.active.filter(id => id !== errandId);
  rules.errands.declined = rules.errands.declined.filter(id => id !== errandId);
  if (rules.errands.prog) delete rules.errands.prog[errandId];
  rules.errands.done.push(errandId);
  if (e.reward?.item) addItem(rules, e.reward.item, e.reward.qty || 1);
  const levelUp = e.reward?.xpTrade ? addXp(rules, e.reward.xpTrade, e.reward.xp || 35) : null;

  // Name goes onto the Gate list once Alastair puts it forward OR after 5 Bunker Row favours
  let justUnlockedGate = false;
  if (!rules.gateUnlocked && (errandId === 'alastair-3' || rules.errands.done.length >= 5)) {
    rules.gateUnlocked = true;
    rules.reindeerArrived = true;
    justUnlockedGate = true;
  }
  return { ok: true, errand: e, prog, line: formatErrandComplete(e, prog), levelUp, justUnlockedGate };
}

export function activeErrandTitle(rules) {
  if (rules.errands.active.length > 0) {
    const e = getErrand(rules.errands.active[0]);
    if (e) {
      const p = rules.errands.prog?.[e.id];
      if (e.check.type === 'sunsetDelivery' && p && !p.delivered && !p.failed) {
        return `Before sunset (${Math.ceil(p.timeLeft || 0)}s)`;
      }
      if (e.check.type === 'dogRace' && p?.state === 'racing') return 'Race to the gate';
      if (e.check.type === 'towTree' && p?.hitched && !p?.delivered) return 'Tow pine to Corwin';
      return e.title;
    }
  }
  return null;
}

// Camp workers only reveal their real names if asked twice on different days (Section 8.4).
export function interactWorker(rules, worker) {
  const firstDay = rules.workerTalkDays[worker.id];
  if (firstDay === undefined) {
    rules.workerTalkDays[worker.id] = rules.dayNumber;
    return { name: 'Worker', line: worker.firstDay, knowsName: false };
  }
  if (rules.dayNumber > firstDay) {
    if (noticingLevel(rules) >= 2 && worker.noticingLine) {
      return { name: worker.realName, line: worker.noticingLine, knowsName: true };
    }
    return { name: worker.realName, line: worker.secondDay, knowsName: true };
  }
  return { name: 'Worker', line: worker.firstDay, knowsName: false };
}

export function computeMood(worldTime, override = null) {
  if (override === 'day' || override === 'night' || override === 'storm') return override;
  const dayIndex = Math.floor(worldTime / DAY_LENGTH);
  const tod = ((worldTime % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  const isStormDay = dayIndex > 0 && ((dayIndex % 3 === 2) || hash(dayIndex + 1, 19) < 0.12);
  // Fix #4: Storm runs mid-morning to mid-afternoon (210..430) leaving ~3 min of crisp sunlit snow before dusk!
  if (isStormDay && tod >= 210 && tod < 430) return 'storm';
  return tod < 600 ? 'day' : 'night';
}

export function advanceClock(rules, dt) {
  rules.worldTime += dt;
  rules.dayNumber = Math.floor(rules.worldTime / DAY_LENGTH) + 1;
  const nextMood = computeMood(rules.worldTime, rules.weatherOverride);
  const changed = nextMood !== rules.currentMood;
  rules.currentMood = nextMood;
  return changed ? nextMood : null;
}

export function revealMap(rules, x, z, radius = 165) {
  const spanX = VALLEY.xMax - VALLEY.xMin;
  const spanZ = VALLEY.zMax - VALLEY.zMin;
  const c0 = clamp(Math.floor(((x - radius - VALLEY.xMin) / spanX) * MAP_COLS), 0, MAP_COLS - 1);
  const c1 = clamp(Math.floor(((x + radius - VALLEY.xMin) / spanX) * MAP_COLS), 0, MAP_COLS - 1);
  const r0 = clamp(Math.floor(((z - radius - VALLEY.zMin) / spanZ) * MAP_ROWS), 0, MAP_ROWS - 1);
  const r1 = clamp(Math.floor(((z + radius - VALLEY.zMin) / spanZ) * MAP_ROWS), 0, MAP_ROWS - 1);
  const r2 = radius * radius;
  for (let r = r0; r <= r1; r++) {
    const cz = VALLEY.zMin + ((r + 0.5) / MAP_ROWS) * spanZ;
    for (let c = c0; c <= c1; c++) {
      const cx = VALLEY.xMin + ((c + 0.5) / MAP_COLS) * spanX;
      if ((cx - x) * (cx - x) + (cz - z) * (cz - z) <= r2) rules.explored[r * MAP_COLS + c] = 1;
    }
  }
}

export function isExplored(rules, x, z) {
  const c = clamp(Math.floor(((x - VALLEY.xMin) / (VALLEY.xMax - VALLEY.xMin)) * MAP_COLS), 0, MAP_COLS - 1);
  const r = clamp(Math.floor(((z - VALLEY.zMin) / (VALLEY.zMax - VALLEY.zMin)) * MAP_ROWS), 0, MAP_ROWS - 1);
  return rules.explored[r * MAP_COLS + c] === 1;
}
