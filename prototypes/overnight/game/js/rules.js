// Core game rules: eight trades (levels 1-40), hidden Noticing, pack limits, crafting/building costs,
// 16-minute day/night/storm clock, and valley map exploration.
// Pure JS — runs in Node with no browser APIs and zero Math.random().

import { clamp, hash } from '../../art-direction/js/kit.js';
import { VALLEY } from './land.js';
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
  const milestones = [3, 6, 10, 15, 20, 30, 40];
  for (const m of milestones) {
    if (level < m) return { level: m, text: t.unlocks[m] };
  }
  return { level: 40, text: t.unlocks[40] };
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
    // Bunker Row & Gate (Milestone 5): 15 errands, travel flags, worker talk days, gate access
    errands: {
      active: [],   // errand IDs currently accepted
      done: [],     // errand IDs finished
      declined: [], // errand IDs declined (can always come back and accept!)
    },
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
  const levelUp = addXp(rules, 'building', 40);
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
  if (buildLvl >= 10) cap += 6;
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

// Perform a gathering or crafting action with a timing/place quality result (clean = true/false).
// Each action takes 3-5 seconds in-game and awards ~25 XP (clean timing gives ~28-30, miss gives ~18).
export function performGather(rules, kind, clean = true) {
  const lvl = tradeLevel(rules, kind);
  if (kind === 'timber') {
    const qty = clean ? (lvl >= 20 ? 4 : lvl >= 10 ? 3 : lvl >= 3 ? 2 : 1) : 1;
    const added = addItem(rules, 'timber', qty);
    const up = addXp(rules, 'timber', clean ? 28 : 18);
    return { ok: true, item: 'timber', added, wanted: qty, xp: clean ? 28 : 18, levelUp: up, full: added < qty };
  }
  if (kind === 'ice') {
    const qty = clean ? (lvl >= 20 ? 4 : lvl >= 10 ? 3 : lvl >= 3 ? 2 : 1) : 1;
    const added = addItem(rules, 'ice', qty);
    const up = addXp(rules, 'ice', clean ? 27 : 18);
    return { ok: true, item: 'ice', added, wanted: qty, xp: clean ? 27 : 18, levelUp: up, full: added < qty };
  }
  if (kind === 'fishing') {
    const qty = clean ? (lvl >= 20 ? 3 : lvl >= 3 ? 2 : 1) : 1;
    const added = addItem(rules, 'char', qty);
    const up = addXp(rules, 'fishing', clean ? 28 : 18);
    return { ok: true, item: 'char', added, wanted: qty, xp: clean ? 28 : 18, levelUp: up, full: added < qty };
  }
  if (kind === 'cooking') {
    const rec = RECIPES.broth;
    if (!spendCost(rules, rec.input)) return { ok: false, reason: 'Needs Arctic Char from Kettle Lake.' };
    const qty = clean ? (lvl >= 20 ? 3 : lvl >= 6 ? 2 : 1) : 1;
    const added = addItem(rules, 'broth', qty);
    const up = addXp(rules, 'cooking', clean ? 28 : 20);
    return { ok: true, item: 'broth', added, wanted: qty, xp: clean ? 28 : 20, levelUp: up, full: added < qty };
  }
  if (kind === 'carving') {
    const rec = RECIPES.carving;
    if (!spendCost(rules, rec.input)) return { ok: false, reason: 'Needs Split Timber from Tally Woods.' };
    const qty = clean && lvl >= 10 ? 2 : 1;
    const added = addItem(rules, 'carving', qty);
    const up = addXp(rules, 'carving', clean ? 26 : 19);
    return { ok: true, item: 'carving', added, wanted: qty, xp: clean ? 26 : 19, levelUp: up, full: added < qty };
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

// ---------- Bunker Row Errands (Milestone 5) ----------
export function getErrand(id) {
  return ERRANDS.find(e => e.id === id) || null;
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
  return true;
}

export function declineErrand(rules, errandId) {
  const e = getErrand(errandId);
  if (!e || rules.errands.done.includes(errandId)) return false;
  rules.errands.active = rules.errands.active.filter(id => id !== errandId);
  if (!rules.errands.declined.includes(errandId)) rules.errands.declined.push(errandId);
  return true;
}

export function canCompleteErrand(rules, errand) {
  if (!errand) return false;
  const c = errand.check;
  if (c.type === 'item') return countItem(rules, c.item) >= (c.qty || 1);
  if (c.type === 'stat') return (rules.stats[c.key] || 0) >= c.min;
  if (c.type === 'flag') return !!rules.flags[c.key];
  if (c.type === 'finds') return rules.discoveredFinds.size >= c.min;
  if (c.type === 'buildings') return (rules.settlement?.buildings?.length || 0) >= c.min;
  if (c.type === 'errandsDone') return rules.errands.done.length >= c.min;
  return false;
}

export function completeErrand(rules, errandId) {
  const e = getErrand(errandId);
  if (!e || rules.errands.done.includes(errandId)) return { ok: false };
  if (!canCompleteErrand(rules, e)) return { ok: false, reason: 'Not ready yet.' };
  if (e.check.type === 'item' && e.check.consume) {
    spendCost(rules, { [e.check.item]: e.check.qty || 1 });
  }
  rules.errands.active = rules.errands.active.filter(id => id !== errandId);
  rules.errands.declined = rules.errands.declined.filter(id => id !== errandId);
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
  return { ok: true, errand: e, levelUp, justUnlockedGate };
}

export function activeErrandTitle(rules) {
  if (rules.errands.active.length > 0) {
    const e = getErrand(rules.errands.active[0]);
    if (e) return e.title;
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
