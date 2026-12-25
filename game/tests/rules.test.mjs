import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRulesState, xpForLevel, levelFromXp, addXp, tradeLevel, addNoticing, noticingLevel,
  packCapacity, packUsed, addItem, countItem, hasCost, spendCost, performGather, eatItem,
  interactNeighbour, recordTravelProgress,
  TOTAL_VALLEY_LAMPS, townLitLamps, campLitLamps, placeSettlementBuilding,
} from '../js/rules.js';
import { applySaveData, serializeSave, loadSave, writeSave } from '../js/save.js';
import { TRADES, BUILD_COSTS } from '../content/things.js';
import { NEIGHBOURS } from '../content/talk.js';
import { snapToRingGrid, canPlaceBuilding, TOWN_CENTER } from '../js/town.js';
import { createSleighState, stepPlayer, DT } from '../js/travel.js';
import { createAutoState, startAutoTour, stepAuto } from '../js/auto.js';
import { buildRunTrees, PLACES } from '../js/land.js';

test('experience curve matches Math.round(40 * Math.pow(n - 1, 1.9)) across levels 1 to 40', () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 40);
  assert.equal(xpForLevel(3), Math.round(40 * Math.pow(2, 1.9)));
  assert.equal(xpForLevel(10), Math.round(40 * Math.pow(9, 1.9)));
  assert.equal(xpForLevel(40), Math.round(40 * Math.pow(39, 1.9)));
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(39), 1);
  assert.equal(levelFromXp(40), 2);
  assert.equal(levelFromXp(xpForLevel(10)), 10);
  assert.equal(levelFromXp(xpForLevel(40) + 500), 40);

  // Every visible trade has non-trivial unlocks at 3, 6, 10, 15, 20, 30, 40; Noticing is not listed
  assert.equal(TRADES.length, 8);
  assert.ok(!TRADES.some(t => t.id === 'noticing'));
  for (const t of TRADES) {
    for (const m of [3, 6, 10, 15, 20, 30, 40]) {
      assert.ok(typeof t.unlocks[m] === 'string' && t.unlocks[m].length > 5);
    }
  }
});

test('pack limits, crafting costs, gathering rewards, and hidden Noticing work cleanly', () => {
  const rules = createRulesState();
  assert.equal(packCapacity(rules), 24);
  assert.equal(addItem(rules, 'timber', 30), 24);
  assert.equal(packUsed(rules), 24);
  assert.equal(addItem(rules, 'ice', 2), 0); // full!

  // Level 10 Mushing expands pack capacity by 6
  addXp(rules, 'mushing', xpForLevel(10));
  assert.equal(tradeLevel(rules, 'mushing'), 10);
  assert.equal(packCapacity(rules), 30);

  // Spend building cost checks
  assert.equal(hasCost(rules, BUILD_COSTS[0].cost), false); // missing ice
  addItem(rules, 'ice', 4);
  assert.equal(hasCost(rules, BUILD_COSTS[0].cost), true);
  assert.equal(spendCost(rules, BUILD_COSTS[0].cost), true);
  assert.equal(countItem(rules, 'timber'), 20);
  assert.equal(countItem(rules, 'ice'), 2);

  // Cooking requires Arctic Char, produces edible Hot Broth
  const noFish = performGather(rules, 'cooking', true);
  assert.equal(noFish.ok, false);
  performGather(rules, 'fishing', true);
  assert.ok(countItem(rules, 'char') >= 1);
  const cooked = performGather(rules, 'cooking', true);
  assert.equal(cooked.ok, true);
  assert.ok(countItem(rules, 'broth') >= 1);
  assert.equal(eatItem(rules, 'broth'), true);
  assert.ok(rules.warmthTimer > 0);

  // Neighbour trade: Maren trades 2 timber -> 2 rope
  const maren = NEIGHBOURS.find(n => n.id === 'maren');
  const reply = interactNeighbour(rules, maren);
  assert.equal(reply.kind, 'traded');
  assert.equal(countItem(rules, 'rope'), 2);

  // Hidden Noticing shifts neighbour line without emitting any level-up notification
  const beforeUps = rules.levelUps.length;
  addNoticing(rules, 4);
  assert.equal(rules.levelUps.length, beforeUps);
  assert.ok(noticingLevel(rules) >= 1);
  spendCost(rules, { timber: countItem(rules, 'timber') });
  const shifted = interactNeighbour(rules, maren);
  assert.equal(shifted.kind, 'noticing');
});

test('save/load handles no save, old v1 save, broken/corrupt save, and full v2 round-trip', () => {
  // 1) No save
  const empty = applySaveData(null);
  assert.equal(empty.ok, true);
  assert.equal(empty.migrated, false);
  assert.equal(tradeLevel(empty.rules, 'timber'), 1);

  // 2) Old v1 save (from Milestone 1/2) migrates cleanly keeping printModeIndex & bestRunTime
  const oldV1 = JSON.stringify({ v: 1, printModeIndex: 1, bestRunTime: 43.2 });
  const fromOld = applySaveData(oldV1);
  assert.equal(fromOld.ok, true);
  assert.equal(fromOld.migrated, true);
  assert.equal(fromOld.rules.printModeIndex, 1);
  assert.equal(fromOld.rules.bestRunTime, 43.2);
  assert.equal(tradeLevel(fromOld.rules, 'mushing'), 1);

  // 3) Broken JSON string & adversarial corrupt fields never throw and clamp safely
  const brokenStr = applySaveData('{not valid json!!!');
  assert.equal(brokenStr.ok, false);
  assert.equal(tradeLevel(brokenStr.rules, 'timber'), 1);

  const corruptObj = applySaveData({
    v: 2,
    printModeIndex: 99,
    bestRunTime: -12,
    xp: { mushing: -400, timber: 'NaN', fishing: 200 },
    pack: { timber: 9999, bogusItem: 5 },
  });
  assert.equal(corruptObj.ok, true);
  assert.equal(corruptObj.rules.printModeIndex, 2);
  assert.equal(corruptObj.rules.bestRunTime, null);
  assert.equal(corruptObj.rules.xp.mushing, 0);
  assert.equal(corruptObj.rules.xp.timber, 0);
  assert.equal(corruptObj.rules.xp.fishing, 200);
  assert.equal(packUsed(corruptObj.rules), 24); // clamped cleanly to pack capacity!
  assert.equal(corruptObj.rules.pack.bogusItem, undefined);

  // 4) Full v2 round-trip through mock localStorage
  const mem = new Map();
  const mockStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const rules = createRulesState();
  addXp(rules, 'timber', 180);
  addItem(rules, 'timber', 5);
  addItem(rules, 'rope', 2);
  assert.equal(writeSave(rules, { mode: 'foot', x: -160, z: 480, yaw: 1.2 }, mockStorage), true);

  const loaded = loadSave(mockStorage);
  assert.equal(loaded.ok, true);
  assert.equal(tradeLevel(loaded.rules, 'timber'), 3);
  assert.equal(countItem(loaded.rules, 'timber'), 5);
  assert.equal(countItem(loaded.rules, 'rope'), 2);
  assert.equal(loaded.playerPos.mode, 'foot');
  assert.equal(loaded.playerPos.x, -160);
});

test('watch-me-play reaches Level 3 in two trades within 10 minutes (no tutorial needed)', () => {
  const rules = createRulesState();
  const trees = buildRunTrees();
  const st = createSleighState(4);
  const auto = createAutoState();
  startAutoTour(auto, st);

  let twoAtLv3Time = null;
  let gatherTimer = 0;

  for (let tick = 0; tick < 60 * 600; tick++) {
    const prevDist = st.distance, prevJumps = st.jumpsCleared, prevDrift = st.driftBoost;
    const nearWoods = Math.hypot(st.x - PLACES.tallyWoods.x, st.z - PLACES.tallyWoods.z) < 30;
    let inp;
    if (nearWoods && tradeLevel(rules, 'timber') < 3) {
      inp = { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
      gatherTimer += DT;
      if (gatherTimer >= 3.5) {
        gatherTimer = 0;
        performGather(rules, 'timber', true);
      }
    } else {
      inp = stepAuto(auto, st, trees, DT);
    }
    stepPlayer(st, inp, trees, DT);
    recordTravelProgress(rules, st, Math.max(0, st.distance - prevDist), st.jumpsCleared > prevJumps, st.driftBoost > prevDrift, DT);

    const lv3Count = TRADES.filter(t => tradeLevel(rules, t.id) >= 3).length;
    if (lv3Count >= 2) {
      twoAtLv3Time = tick * DT;
      break;
    }
  }

  assert.ok(twoAtLv3Time !== null && twoAtLv3Time <= 600,
    `Expected Level 3 in 2 trades within 600s, reached at ${twoAtLv3Time}s (mushing=${tradeLevel(rules, 'mushing')}, timber=${tradeLevel(rules, 'timber')})`);
});

test('lit lamps in the settlement plus lit lamps in the camp always add up to TOTAL_VALLEY_LAMPS across all 9 build steps', () => {
  const rules = createRulesState();
  assert.equal(townLitLamps(rules) + campLitLamps(rules), TOTAL_VALLEY_LAMPS);
  let prevCamp = campLitLamps(rules);

  for (let i = 0; i < BUILD_COSTS.length; i++) {
    const def = BUILD_COSTS[i];
    const ang = (i % 5) * 1.25 + (i >= 5 ? 0.5 : 0);
    const r = i < 5 ? 9.5 : 22.0;
    const pos = snapToRingGrid(TOWN_CENTER.x + Math.sin(ang) * r, TOWN_CENTER.z + Math.cos(ang) * r);
    assert.ok(canPlaceBuilding(pos.x, pos.z, def.model, rules.settlement.buildings), `slot ${i} should be valid`);
    const res = placeSettlementBuilding(rules, pos.x, pos.z, ang, { free: true });
    assert.equal(res.ok, true);
    const townL = townLitLamps(rules);
    const campL = campLitLamps(rules);
    assert.equal(townL + campL, TOTAL_VALLEY_LAMPS, `Step ${i + 1}: town (${townL}) + camp (${campL}) must equal ${TOTAL_VALLEY_LAMPS}`);
    assert.ok(campL < prevCamp, `camp must get darker at step ${i + 1}`);
    prevCamp = campL;
  }
  assert.equal(campLitLamps(rules), 0, 'all camp windows on the hill go out once the whole settlement is lit');

  // Round-trip save/reload preserves all 9 placed buildings at exact positions
  const mem = new Map();
  const mockStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  writeSave(rules, null, mockStorage);
  const reloaded = loadSave(mockStorage);
  assert.equal(reloaded.rules.settlement.buildings.length, 9);
  for (let i = 0; i < 9; i++) {
    assert.equal(reloaded.rules.settlement.buildings[i].x, rules.settlement.buildings[i].x);
    assert.equal(reloaded.rules.settlement.buildings[i].z, rules.settlement.buildings[i].z);
    assert.equal(reloaded.rules.settlement.buildings[i].ry, rules.settlement.buildings[i].ry);
  }
  assert.equal(townLitLamps(reloaded.rules) + campLitLamps(reloaded.rules), TOTAL_VALLEY_LAMPS);
});

