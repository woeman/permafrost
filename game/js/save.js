// One save slot in localStorage ('permafrost-1'), safely wrapped in try/catch.
// Handles no save, old v1 saves, and broken/corrupt saves gracefully without losing valid data.

import { clamp } from '../../art-direction/js/kit.js';
import { ITEMS, TRADE_IDS, BUILD_COSTS } from '../content/things.js';
import { createRulesState, MAP_COLS, MAP_ROWS, packCapacity, packUsed, addItem } from './rules.js';

export const SAVE_KEY = 'permafrost-1';
export const SAVE_VERSION = 3;

export function serializeSave(rules, player = null) {
  let exploredHex = '';
  for (let i = 0; i < rules.explored.length; i += 4) {
    const nibble = (rules.explored[i] ? 8 : 0)
                 | (rules.explored[i + 1] ? 4 : 0)
                 | (rules.explored[i + 2] ? 2 : 0)
                 | (rules.explored[i + 3] ? 1 : 0);
    exploredHex += nibble.toString(16);
  }
  return {
    v: SAVE_VERSION,
    printModeIndex: rules.printModeIndex,
    textSizeIndex: rules.textSizeIndex || 0,
    soundOn: rules.soundOn !== false,
    reducedMotion: !!rules.reducedMotion,
    bestRunTime: rules.bestRunTime,
    worldTime: Math.round(rules.worldTime),
    xp: { ...rules.xp },
    noticingXp: rules.noticingXp || 0,
    pack: { ...rules.pack },
    helpedNeighbours: [...rules.helpedNeighbours],
    discoveredFinds: [...rules.discoveredFinds],
    settlement: {
      buildings: (rules.settlement?.buildings || []).map(b => ({
        stepIndex: b.stepIndex, id: b.id, model: b.model, x: b.x, z: b.z, ry: b.ry,
      })),
      handsAccepted: !!rules.settlement?.handsAccepted,
    },
    errands: {
      active: [...(rules.errands?.active || [])],
      done: [...(rules.errands?.done || [])],
      declined: [...(rules.errands?.declined || [])],
      prog: rules.errands?.prog ? JSON.parse(JSON.stringify(rules.errands.prog)) : {},
    },
    catchCount: rules.catchCount || 0,
    carveCount: rules.carveCount || 0,
    flags: { ...(rules.flags || {}) },
    stats: { ...(rules.stats || {}) },
    workerTalkDays: { ...(rules.workerTalkDays || {}) },
    gateUnlocked: !!rules.gateUnlocked,
    reindeerArrived: !!rules.reindeerArrived,
    sawStatueBack: !!rules.sawStatueBack,
    santaVisited: !!rules.santaVisited,
    santaGiftReceived: !!rules.santaGiftReceived,
    santaCampAsked: rules.santaCampAsked || 0,
    mailboxRead: !!rules.mailboxRead,
    sawHoldFHint: !!rules.sawHoldFHint,
    launchCount: rules.launchCount || 0,
    exploredHex,
    player: player ? {
      mode: player.mode,
      x: +player.x.toFixed(2),
      z: +player.z.toFixed(2),
      yaw: +player.yaw.toFixed(3),
    } : null,
  };
}

// Safely hydrates a RulesState from raw JSON string or object (handles null, corrupt JSON, old v1 saves).
export function applySaveData(raw, rules = createRulesState()) {
  if (!raw) return { rules, playerPos: null, migrated: false, ok: true };
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch { return { rules, playerPos: null, migrated: false, ok: false }; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { rules, playerPos: null, migrated: false, ok: false };
  }

  const version = typeof data.v === 'number' ? data.v : 1;
  const migrated = version < SAVE_VERSION;

  if (typeof data.printModeIndex === 'number' && Number.isFinite(data.printModeIndex)) {
    rules.printModeIndex = clamp(Math.floor(data.printModeIndex), 0, 2);
  }
  if (typeof data.textSizeIndex === 'number' && Number.isFinite(data.textSizeIndex)) {
    rules.textSizeIndex = clamp(Math.floor(data.textSizeIndex), 0, 2);
  }
  if (typeof data.soundOn === 'boolean') rules.soundOn = data.soundOn;
  if (typeof data.reducedMotion === 'boolean') rules.reducedMotion = data.reducedMotion;
  if (typeof data.bestRunTime === 'number' && Number.isFinite(data.bestRunTime) && data.bestRunTime > 0) {
    rules.bestRunTime = data.bestRunTime;
  }
  if (typeof data.worldTime === 'number' && Number.isFinite(data.worldTime) && data.worldTime >= 0) {
    rules.worldTime = data.worldTime;
  }
  if (data.xp && typeof data.xp === 'object') {
    for (const id of TRADE_IDS) {
      const val = Number(data.xp[id]);
      if (Number.isFinite(val) && val >= 0) rules.xp[id] = Math.min(100000, Math.floor(val));
    }
  }
  if (typeof data.noticingXp === 'number' && Number.isFinite(data.noticingXp) && data.noticingXp >= 0) {
    rules.noticingXp = clamp(data.noticingXp, 0, 100);
  }
  // Restore pack items strictly within pack capacity
  rules.pack = {};
  if (data.pack && typeof data.pack === 'object') {
    for (const [id, qty] of Object.entries(data.pack)) {
      if (!ITEMS[id]) continue;
      const n = Math.floor(Number(qty));
      if (Number.isFinite(n) && n > 0 && packUsed(rules) < packCapacity(rules)) {
        addItem(rules, id, n);
      }
    }
  }
  if (Array.isArray(data.helpedNeighbours)) {
    for (const id of data.helpedNeighbours) if (typeof id === 'string') rules.helpedNeighbours.add(id);
  }
  if (Array.isArray(data.discoveredFinds)) {
    for (const id of data.discoveredFinds) if (typeof id === 'string') rules.discoveredFinds.add(id);
  }
  if (data.settlement && typeof data.settlement === 'object') {
    rules.settlement.handsAccepted = !!data.settlement.handsAccepted;
    if (Array.isArray(data.settlement.buildings)) {
      const clean = [];
      for (const b of data.settlement.buildings) {
        if (!b || typeof b !== 'object') continue;
        const idx = Math.floor(Number(b.stepIndex));
        const def = BUILD_COSTS[idx];
        if (!def || idx !== clean.length) continue;
        if (!Number.isFinite(b.x) || !Number.isFinite(b.z)) continue;
        clean.push({
          stepIndex: idx,
          id: def.id,
          model: def.model,
          x: clamp(b.x, -260, -60),
          z: clamp(b.z, 380, 580),
          ry: Number.isFinite(b.ry) ? b.ry : 0,
        });
      }
      rules.settlement.buildings = clean;
    }
  }
  if (data.errands && typeof data.errands === 'object') {
    for (const k of ['active', 'done', 'declined']) {
      if (Array.isArray(data.errands[k])) {
        rules.errands[k] = data.errands[k].filter(id => typeof id === 'string');
      }
    }
    if (data.errands.prog && typeof data.errands.prog === 'object') {
      rules.errands.prog = {};
      for (const [eid, pv] of Object.entries(data.errands.prog)) {
        if (pv && typeof pv === 'object' && !Array.isArray(pv)) rules.errands.prog[eid] = { ...pv };
      }
    }
  }
  if (Number.isFinite(Number(data.catchCount))) rules.catchCount = Math.max(0, Math.floor(Number(data.catchCount)));
  if (Number.isFinite(Number(data.carveCount))) rules.carveCount = Math.max(0, Math.floor(Number(data.carveCount)));
  if (data.flags && typeof data.flags === 'object') {
    rules.flags.visitedGate = !!data.flags.visitedGate;
    rules.flags.visitedLowPass = !!data.flags.visitedLowPass;
  }
  if (data.stats && typeof data.stats === 'object') {
    if (Number.isFinite(data.stats.peakSleighSpeed)) rules.stats.peakSleighSpeed = Math.max(0, data.stats.peakSleighSpeed);
    if (Number.isFinite(data.stats.peakSkiSpeed)) rules.stats.peakSkiSpeed = Math.max(0, data.stats.peakSkiSpeed);
  }
  if (data.workerTalkDays && typeof data.workerTalkDays === 'object') {
    for (const [k, v] of Object.entries(data.workerTalkDays)) {
      if (Number.isFinite(Number(v))) rules.workerTalkDays[k] = Math.max(1, Math.floor(Number(v)));
    }
  }
  rules.gateUnlocked = !!data.gateUnlocked;
  rules.reindeerArrived = !!data.reindeerArrived || rules.gateUnlocked;
  rules.sawStatueBack = !!data.sawStatueBack;
  rules.santaVisited = !!data.santaVisited;
  rules.santaGiftReceived = !!data.santaGiftReceived;
  if (typeof data.santaCampAsked === 'number' && Number.isFinite(data.santaCampAsked)) {
    rules.santaCampAsked = Math.max(0, Math.floor(data.santaCampAsked));
  }
  rules.mailboxRead = !!data.mailboxRead;
  rules.sawHoldFHint = !!data.sawHoldFHint;
  if (typeof data.launchCount === 'number' && Number.isFinite(data.launchCount)) {
    rules.launchCount = Math.max(0, Math.floor(data.launchCount));
  }
  if (typeof data.exploredHex === 'string' && data.exploredHex.length === (MAP_COLS * MAP_ROWS) / 4) {
    for (let i = 0; i < data.exploredHex.length; i++) {
      const nib = parseInt(data.exploredHex[i], 16);
      if (Number.isNaN(nib)) continue;
      rules.explored[i * 4]     = (nib & 8) ? 1 : 0;
      rules.explored[i * 4 + 1] = (nib & 4) ? 1 : 0;
      rules.explored[i * 4 + 2] = (nib & 2) ? 1 : 0;
      rules.explored[i * 4 + 3] = (nib & 1) ? 1 : 0;
    }
  }

  let playerPos = null;
  if (data.player && typeof data.player === 'object') {
    const { x, z, yaw, mode } = data.player;
    if (Number.isFinite(x) && Number.isFinite(z)) {
      playerPos = {
        x: clamp(x, -1180, 1180),
        z: clamp(z, -180, 900),
        yaw: Number.isFinite(yaw) ? yaw : 0,
        mode: ['sleigh', 'skis', 'foot'].includes(mode) ? mode : 'sleigh',
      };
    }
  }

  return { rules, playerPos, migrated, ok: true };
}

export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (!raw) return applySaveData(null);
    return applySaveData(raw);
  } catch {
    return applySaveData(null);
  }
}

export function writeSave(rules, player = null, storage = globalThis.localStorage) {
  try {
    const payload = serializeSave(rules, player);
    storage?.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
