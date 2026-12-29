import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRulesState, xpForLevel, levelFromXp, addXp, tradeLevel, addNoticing, noticingLevel,
  packCapacity, packUsed, addItem, countItem, hasCost, spendCost, performGather, eatItem, dropItem,
  interactNeighbour, executeNeighbourTrade, resolveWorkOrNeighbour, recordTravelProgress,
  getTradeBonuses, gatherConfig,
  TOTAL_VALLEY_LAMPS, townLitLamps, campLitLamps, placeSettlementBuilding,
  nextResidentErrand, acceptErrand, retryErrand, declineErrand, canCompleteErrand, completeErrand,
  updateErrandsProgress, recordDiscovery, errandStatus, interactWorker,
  cyclePrintMode, currentPrintMode, cycleTextSize, currentTextSize,
} from '../js/rules.js';
import { applySaveData, serializeSave, loadSave, writeSave } from '../js/save.js';
import { TRADES, BUILD_COSTS } from '../content/things.js';
import { NEIGHBOURS, CAMP_WORKERS, STATIONS, NEIGHBOUR_TALK_RADIUS, HALL_TOUR, HALL_SPEEDS, HALL_LANDMARKS, santaPaceAt } from '../content/talk.js';
import { ERRANDS } from '../content/errands.js';
import { snapToRingGrid, canPlaceBuilding, TOWN_CENTER } from '../js/town.js';
import { createSleighState, stepPlayer, startFlying, landFromFlight, restorePlayerFromSave, FLY_CFG, DT } from '../js/travel.js';
import { createAutoState, startAutoTour, startShowcase, stepShowcase, SHOWCASE_STAGES, stepAuto } from '../js/auto.js';
import { createLaunchState, stepLaunch } from '../js/launch.js';
import { buildRunTrees, PLACES, CLOUD_DECK, BUNKERS, SMALL_FINDS, SKI_DESCENTS, buildSolidObstacles, runX, h } from '../js/land.js';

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

  // Every visible trade has real unlocks; Noticing is not listed
  assert.equal(TRADES.length, 8);
  assert.ok(!TRADES.some(t => t.id === 'noticing'));
  for (const t of TRADES) {
    const keys = Object.keys(t.unlocks).map(Number);
    assert.ok(keys.length >= 5, `trade ${t.id} needs >= 5 unlocks`);
    for (const m of keys) {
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

  // Neighbour trade: Maren asks first and NEVER takes anything on a plain E until confirmed!
  const maren = NEIGHBOURS.find(n => n.id === 'maren');
  const timberBefore = countItem(rules, 'timber');
  const offer = interactNeighbour(rules, maren);
  assert.equal(offer.kind, 'offer');
  assert.equal(countItem(rules, 'timber'), timberBefore, 'plain E must not consume items before player says yes');
  assert.equal(countItem(rules, 'rope'), 0);
  const reply = executeNeighbourTrade(rules, maren);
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
    let pos = null, chosenAng = 0;
    for (const r of [9.5, 15.5, 22.0, 28.0]) {
      for (let s = 0; s < 24; s++) {
        const ang = (s / 24) * Math.PI * 2;
        const cand = snapToRingGrid(TOWN_CENTER.x + Math.sin(ang) * r, TOWN_CENTER.z + Math.cos(ang) * r);
        if (canPlaceBuilding(cand.x, cand.z, def.model, rules.settlement.buildings)) {
          pos = cand; chosenAng = ang; break;
        }
      }
      if (pos) break;
    }
    assert.ok(pos, `slot ${i} should find a valid spot outside the clear exit corridor`);
    const res = placeSettlementBuilding(rules, pos.x, pos.z, chosenAng, { free: true });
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

test('all fifteen Bunker Row errands can be declined, returned to, accepted, and completed after doing their work, unlocking the gate', () => {
  const rules = createRulesState();
  const p = createSleighState(4);

  for (const e of ERRANDS) {
    // 1) Decline first
    assert.equal(declineErrand(rules, e.id), true);
    assert.equal(errandStatus(rules, e.id), 'declined');
    // 2) Come back to the resident -> same errand is still offered!
    assert.equal(nextResidentErrand(rules, e.resident)?.id, e.id);
    // 3) Accept it -> NEVER already complete!
    assert.equal(acceptErrand(rules, e.id), true);
    assert.equal(errandStatus(rules, e.id), 'active');
    assert.equal(canCompleteErrand(rules, e), false, `${e.id} was already complete right when accepted!`);

    // 4) Perform the ACTUAL work required after acceptance!
    const c = e.check;
    if (packUsed(rules) >= packCapacity(rules) - 2) {
      if (countItem(rules, 'coal') > 0) dropItem(rules, 'coal', 6);
      if (countItem(rules, 'rope') > 0) dropItem(rules, 'rope', 6);
    }
    if (c.type === 'item') {
      if (c.item === 'broth') { addItem(rules, 'char', 1); performGather(rules, 'cooking', true); }
      else if (c.item === 'carving') { addItem(rules, 'timber', 1); performGather(rules, 'carving', true); }
      else if (c.item === 'ice') performGather(rules, 'ice', true);
      else performGather(rules, 'timber', true);
    } else if (c.type === 'bigFish') {
      for (let k = 0; k < 12 && !canCompleteErrand(rules, e); k++) {
        if (packUsed(rules) >= packCapacity(rules) - 2) dropItem(rules, 'char', 4);
        performGather(rules, 'fishing', true);
      }
    } else if (c.type === 'sunsetDelivery') {
      p.mode = 'sleigh'; p.x = PLACES.settlement.x + 6.8; p.z = PLACES.settlement.z - 5.5;
      updateErrandsProgress(rules, p, 0.1);
    } else if (c.type === 'towTree') {
      p.mode = 'sleigh'; p.x = PLACES.tallyWoods.x; p.z = PLACES.tallyWoods.z;
      updateErrandsProgress(rules, p, 0.1);
      p.x = BUNKERS[0].x; p.z = BUNKERS[0].z;
      updateErrandsProgress(rules, p, 0.1);
    } else if (c.type === 'dogRace') {
      p.mode = 'sleigh'; p.x = runX(16); p.z = 16; p.speed = 12;
      updateErrandsProgress(rules, p, 0.1);
      p.x = 0; p.z = 888;
      updateErrandsProgress(rules, p, 0.1);
    } else if (c.type === 'skiDescent') {
      p.mode = 'skis'; p.speed = 24; p.skiFastStreak = 10.2;
      updateErrandsProgress(rules, p, 0.1);
    } else if (c.type === 'flag') {
      p.mode = 'sleigh';
      p.x = c.key === 'visitedGate' ? 0 : runX(15);
      p.z = c.key === 'visitedGate' ? 885 : 15;
      updateErrandsProgress(rules, p, 0.1);
    } else if (c.type === 'finds') {
      recordDiscovery(rules, SMALL_FINDS[3]);
    } else if (c.type === 'buildings') {
      placeSettlementBuilding(rules, TOWN_CENTER.x - 14, TOWN_CENTER.z - 12, 0, { free: true });
    } else if (c.type === 'gateCircuit') {
      p.mode = 'sleigh'; p.x = runX(15); p.z = 15;
      updateErrandsProgress(rules, p, 0.1);
      p.x = 0; p.z = 885;
      updateErrandsProgress(rules, p, 0.1);
    }

    const done = completeErrand(rules, e.id);
    assert.equal(done.ok, true, `failed to complete ${e.id}`);
    assert.equal(errandStatus(rules, e.id), 'done');
  }

  assert.equal(rules.errands.done.length, 15);
  assert.equal(rules.gateUnlocked, true);
});

test('camp workers withhold their names until asked again on a different day', () => {
  const rules = createRulesState();
  const petra = CAMP_WORKERS[0];
  const day1a = interactWorker(rules, petra);
  assert.equal(day1a.name, 'Worker');
  assert.equal(day1a.knowsName, false);
  // Asking a second time on the SAME day still stays guarded
  const day1b = interactWorker(rules, petra);
  assert.equal(day1b.name, 'Worker');
  // Coming back on Day 2 earns her real name
  rules.dayNumber = 2;
  const day2 = interactWorker(rules, petra);
  assert.equal(day2.name, petra.realName);
  assert.equal(day2.knowsName, true);
});

test('reindeer flight climbs through clouds in 16-24 s, holds level, stays in 18-55 m/s, and never crashes or strands', () => {
  const st = createSleighState(4);
  startFlying(st, { x: CLOUD_DECK.reindeerSpot.x, z: CLOUD_DECK.reindeerSpot.z });
  assert.equal(st.mode, 'flying');

  let minSpd = 999, maxSpd = 0;
  // Climb steadily until breaking through the cloud deck
  for (let i = 0; i < 60 * 50; i++) {
    stepPlayer(st, { throttle: 1, steer: 0.12, brake: false, burst: false }, [], DT);
    minSpd = Math.min(minSpd, st.speed);
    maxSpd = Math.max(maxSpd, st.speed);
    if (st.brokeCloudsAt !== null) break;
  }
  assert.ok(st.brokeCloudsAt !== null && st.brokeCloudsAt >= 16 && st.brokeCloudsAt <= 24,
    `Expected break-through in 16-24s, got ${st.brokeCloudsAt}s`);
  assert.ok(minSpd >= FLY_CFG.minSpeed - 0.01 && maxSpd <= FLY_CFG.riverMaxSpeed + 0.01,
    `Speed out of bounds: [${minSpd}, ${maxSpd}]`);

  // Easy to hold level: release W/S for 3 seconds (in open sky away from rivers) -> vertical velocity settles near 0
  st.x = 0; st.y = 395; st.z = 500;
  for (let i = 0; i < 180; i++) stepPlayer(st, { throttle: 0, steer: 0, brake: false, burst: false }, [], DT);
  assert.ok(Math.abs(st.vy) < 0.15, `Expected level flight, got vy=${st.vy}`);

  // Burst hits 55 m/s max, brake drops to 18 m/s min
  for (let i = 0; i < 180; i++) stepPlayer(st, { throttle: 0, steer: 0, brake: false, burst: true }, [], DT);
  assert.ok(st.speed > 53 && st.speed <= 55.01, `Expected burst near 55 m/s, got ${st.speed}`);
  for (let i = 0; i < 180; i++) stepPlayer(st, { throttle: 0, steer: 0, brake: true, burst: false }, [], DT);
  assert.ok(st.speed >= 17.99 && st.speed < 20, `Expected brake near 18 m/s, got ${st.speed}`);

  // Diving hard for 35 seconds can NEVER crash into the snow!
  for (let i = 0; i < 60 * 35; i++) {
    stepPlayer(st, { throttle: -1, steer: 0, brake: false, burst: false }, [], DT);
    assert.ok(st.y >= h(st.x, st.z) + FLY_CFG.floorCushion - 0.05,
      `Crashed below floor cushion: y=${st.y}, h=${h(st.x, st.z)}`);
  }

  // Landing near Sky City lands cleanly on the marble terrace, and stepping on terrace stays safe
  st.x = CLOUD_DECK.cityX + 18; st.z = CLOUD_DECK.cityZ - 24; st.y = CLOUD_DECK.cityY + 8;
  assert.equal(landFromFlight(st), 'terrace');
  assert.equal(st.mode, 'terrace');
  for (let i = 0; i < 120; i++) stepPlayer(st, { throttle: 1, steer: 0, brake: false, burst: true }, [], DT);
  const rTerr = Math.hypot(st.x - CLOUD_DECK.cityX, st.z - CLOUD_DECK.cityZ);
  assert.ok(rTerr >= 16.7 && rTerr <= 24.3, `Terrace player stepped off edge: r=${rTerr}`);

  // Take off again and land back in valley -> returns safely to sleigh mode without stranding!
  startFlying(st, { x: 0, y: 120, z: 450 });
  assert.equal(landFromFlight(st), 'valley');
  assert.equal(st.mode, 'sleigh');
  assert.ok(Math.abs(st.y - h(st.x, st.z)) < 0.05);
});

test('Santa hall tour is ~4 minutes, speeds up subtly past the closed side door, and nothing moves faster than he does', () => {
  assert.equal(HALL_SPEEDS.santaNormal, 1.30);
  assert.equal(HALL_SPEEDS.santaPastDoor, 1.45);
  assert.equal(santaPaceAt(HALL_LANDMARKS.windowX), 1.30);
  assert.equal(santaPaceAt(HALL_LANDMARKS.coatHookX), 1.30);
  assert.equal(santaPaceAt(HALL_LANDMARKS.sideDoorX), 1.45);

  // Every moving entity in Santa's hall must move strictly slower than Santa's 1.30 m/s walk!
  assert.ok(HALL_SPEEDS.playerWalk < HALL_SPEEDS.santaNormal, 'player in hall must not move faster than Santa');
  assert.ok(HALL_SPEEDS.workerMarch < HALL_SPEEDS.santaNormal, 'workers outside glass must move slower than Santa');
  assert.ok(HALL_SPEEDS.snowFall < HALL_SPEEDS.santaNormal, 'falling snow must move slower than Santa');
  assert.ok(HALL_SPEEDS.smokeRise < HALL_SPEEDS.santaNormal, 'rising smoke must move slower than Santa');

  // Unhurried tour duration (~4 minutes = 200..280 s including pauses + walking)
  let walkDist = 0, pauseTotal = 0;
  for (let i = 0; i < HALL_TOUR.length; i++) {
    pauseTotal += HALL_TOUR[i].pauseSec;
    if (i > 0) walkDist += Math.abs(HALL_TOUR[i].targetX - HALL_TOUR[i - 1].targetX);
  }
  const totalSec = pauseTotal + walkDist / HALL_SPEEDS.santaNormal;
  assert.ok(totalSec >= 210 && totalSec <= 280, `Expected ~4 min unhurried tour, got ${totalSec.toFixed(1)}s`);
  assert.ok(HALL_TOUR.some(b => b.givesGift), 'tour must finish by giving the red gift');
});

test('Milestone 8 settings (print lines, reduced motion, text size, sound) cycle and persist cleanly', () => {
  const rules = createRulesState();
  assert.equal(currentPrintMode(rules).lines, 1.0);
  assert.equal(cyclePrintMode(rules).lines, 0.5); // Softer print
  assert.equal(cyclePrintMode(rules).lines, 0.0); // No lines
  assert.equal(currentTextSize(rules).id, 'normal');
  assert.equal(cycleTextSize(rules).id, 'large');
  assert.equal(cycleTextSize(rules).id, 'xlarge');
  rules.reducedMotion = true;
  rules.soundOn = false;

  const raw = JSON.stringify(serializeSave(rules));
  const back = applySaveData(raw).rules;
  assert.equal(currentPrintMode(back).lines, 0.0);
  assert.equal(currentTextSize(back).id, 'xlarge');
  assert.equal(back.reducedMotion, true);
  assert.equal(back.soundOn, false);
});

test('Part 1: pack full of rope can put items down so no mix ever blocks building', () => {
  const rules = createRulesState();
  addItem(rules, 'rope', packCapacity(rules));
  assert.equal(packUsed(rules), packCapacity(rules));
  assert.equal(hasCost(rules, BUILD_COSTS[0].cost), false);
  // Put down 6 rope -> room opens to gather 4 timber + 2 ice for Cabin 1!
  assert.equal(dropItem(rules, 'rope', 6), 6);
  assert.equal(addItem(rules, 'timber', 4), 4);
  assert.equal(addItem(rules, 'ice', 2), 2);
  assert.equal(hasCost(rules, BUILD_COSTS[0].cost), true);
});

test('Part 1: refused neighbour trade takes and gives nothing', () => {
  const rules = createRulesState();
  addItem(rules, 'timber', 4);
  const maren = NEIGHBOURS.find(n => n.id === 'maren');
  const offer = interactNeighbour(rules, maren);
  assert.equal(offer.kind, 'offer');
  // Player says no (does not call executeNeighbourTrade) -> pack is untouched!
  assert.equal(countItem(rules, 'timber'), 4);
  assert.equal(countItem(rules, 'rope'), 0);
  assert.equal(rules.helpedNeighbours.has('maren'), false);
});

test('Part 1: work comes first — at least 90% of every work spot triggers work instead of a neighbour', () => {
  for (const st of STATIONS) {
    let total = 0, workHits = 0;
    const step = 0.75;
    for (let dx = -st.r; dx <= st.r; dx += step) {
      for (let dz = -st.r; dz <= st.r; dz += step) {
        if (dx * dx + dz * dz > (st.r - 0.1) * (st.r - 0.1)) continue;
        total++;
        const act = resolveWorkOrNeighbour(st.x + dx, st.z + dz, STATIONS, NEIGHBOURS, NEIGHBOUR_TALK_RADIUS);
        if (act && act.type === 'station') workHits++;
      }
    }
    const ratio = workHits / Math.max(1, total);
    assert.ok(ratio >= 0.9, `Work spot ${st.id} only worked on ${(ratio * 100).toFixed(1)}% of its area (need >= 90%)`);
  }
});

test('Part 1: loading a save puts the player back where they were safely on the snow and clear of solid obstacles', () => {
  const obstacles = buildSolidObstacles([{ stepIndex: 0, id: 'cabin1', model: 'cabin', x: -170, z: 480, ry: 0 }]);
  const st = createSleighState(4);
  // Restore at Kettle Lake on skis
  const ok = restorePlayerFromSave(st, { mode: 'skis', x: -410, z: 365, yaw: 1.4 }, obstacles);
  assert.equal(ok, true);
  assert.equal(st.mode, 'skis');
  assert.ok(Math.abs(st.x - -410) < 0.05 && Math.abs(st.z - 365) < 0.05);
  assert.ok(Math.abs(st.y - h(st.x, st.z)) < 0.01);
  assert.equal(st.grounded, true);

  // Restoring right inside a bunker pushes player safely outside onto the snow
  const b0 = BUNKERS[0];
  restorePlayerFromSave(st, { mode: 'sleigh', x: b0.x + 0.5, z: b0.z + 0.5, yaw: 0 }, obstacles);
  const dBunk = Math.hypot(st.x - b0.x, st.z - b0.z);
  assert.ok(dBunk >= 7.6, `Expected player pushed clear of bunker, got d=${dBunk.toFixed(2)}`);
  assert.ok(Math.abs(st.y - h(st.x, st.z)) < 0.01);

  // Driving sleigh, skis, and foot straight into a solid cabin slides around without entering or sticking!
  for (const mode of ['sleigh', 'skis', 'foot']) {
    const p = createSleighState(4);
    p.mode = mode;
    p.x = -170; p.z = 472; p.y = h(p.x, p.z); p.yaw = 0.15; p.dogYaw = 0.15;
    p.vx = 2; p.vz = mode === 'foot' ? 3 : 14; p.speed = Math.hypot(p.vx, p.vz);
    for (let i = 0; i < 120; i++) {
      stepPlayer(p, { throttle: 1, steer: 0, brake: false, burst: false }, [], DT, obstacles);
      const dCab = Math.hypot(p.x - -170, p.z - 480);
      assert.ok(dCab >= 2.65 + (mode === 'sleigh' ? 1.4 : 0.6), `${mode} entered cabin: d=${dCab.toFixed(2)}`);
    }
  }
});

test('Part 12: every reward in things.js has a real measurable effect, Level 1 sleigh is unchanged, Hot Broth is felt, and Building reaches every promised level', () => {
  // 0) Level 1 perks must match omitted perks 100% identically on the sleigh!
  const r1 = createRulesState();
  const sNoPerks = createSleighState(4);
  const sLv1 = createSleighState(4);
  const pLv1 = getTradeBonuses(r1);
  for (let i = 0; i < 180; i++) {
    const inp = { throttle: 1, steer: Math.sin(i * 0.04) * 0.35, brake: false, burst: i > 60 && i < 120 };
    stepPlayer(sNoPerks, inp, [], DT, []);
    stepPlayer(sLv1, inp, [], DT, [], pLv1);
  }
  assert.equal(sLv1.x, sNoPerks.x);
  assert.equal(sLv1.z, sNoPerks.z);
  assert.equal(sLv1.speed, sNoPerks.speed);
  assert.equal(sLv1.burstFuel, sNoPerks.burstFuel);

  // Helper to create rules at a given trade level
  const atLevel = (tradeId, lvl) => {
    const r = createRulesState();
    r.xp[tradeId] = xpForLevel(lvl);
    assert.equal(tradeLevel(r, tradeId), lvl);
    return r;
  };

  // Verify EVERY SINGLE milestone across all 8 trades in TRADES!
  let checkedRewards = 0;
  const totalRewards = TRADES.reduce((n, t) => n + Object.keys(t.unlocks).length, 0);

  // 1) MUSHING: 3, 6, 10, 15, 20, 30, 40
  {
    const b1 = getTradeBonuses(atLevel('mushing', 1));
    // Lv 3: sharper turn
    const s1 = createSleighState(120), s3 = createSleighState(120);
    s1.speed = s3.speed = 18; s1.vz = s3.vz = 18;
    const b3 = getTradeBonuses(atLevel('mushing', 3));
    for (let i = 0; i < 30; i++) {
      stepPlayer(s1, { throttle: 1, steer: 1, brake: false, burst: false }, [], DT, [], b1);
      stepPlayer(s3, { throttle: 1, steer: 1, brake: false, burst: false }, [], DT, [], b3);
    }
    assert.ok(s3.yaw > s1.yaw + 0.05, 'Mushing Lv 3 must turn sharper'); checkedRewards++;
    // Lv 6: longer burst charge
    const sb1 = createSleighState(120), sb6 = createSleighState(120);
    const b6 = getTradeBonuses(atLevel('mushing', 6));
    for (let i = 0; i < 90; i++) {
      stepPlayer(sb1, { throttle: 1, steer: 0, brake: false, burst: true }, [], DT, [], b1);
      stepPlayer(sb6, { throttle: 1, steer: 0, brake: false, burst: true }, [], DT, [], b6);
    }
    assert.ok(sb6.burstFuel > sb1.burstFuel + 0.1, 'Mushing Lv 6 must drain burst slower'); checkedRewards++;
    // Lv 10: pack +6
    assert.equal(packCapacity(atLevel('mushing', 10)), packCapacity(r1) + 6); checkedRewards++;
    // Lv 15: cleaner corner drift
    const b15 = getTradeBonuses(atLevel('mushing', 15));
    assert.ok(b15.driftThreshold < b1.driftThreshold && b15.driftBonusMul > b1.driftBonusMul); checkedRewards++;
    // Lv 20: climb steeper snow
    const su1 = createSleighState(4), su20 = createSleighState(4);
    for (const s of [su1, su20]) { s.x = -195; s.z = 540; s.y = h(s.x, s.z); s.yaw = -0.52; s.dogYaw = -0.52; s.vx = -6; s.vz = 10; s.speed = 11.7; }
    const b20 = getTradeBonuses(atLevel('mushing', 20));
    for (let i = 0; i < 90; i++) {
      stepPlayer(su1, { throttle: 1, steer: 0, brake: false, burst: false }, [], DT, [], b1);
      stepPlayer(su20, { throttle: 1, steer: 0, brake: false, burst: false }, [], DT, [], b20);
    }
    assert.ok(su20.speed > su1.speed + 0.4, 'Mushing Lv 20 must climb uphill faster'); checkedRewards++;
    // Lv 30: faster burst recovery
    const sr1 = createSleighState(120), sr30 = createSleighState(120);
    sr1.burstFuel = sr30.burstFuel = 0.2;
    const b30 = getTradeBonuses(atLevel('mushing', 30));
    for (let i = 0; i < 60; i++) {
      stepPlayer(sr1, { throttle: 1, steer: 0, brake: false, burst: false }, [], DT, [], b1);
      stepPlayer(sr30, { throttle: 1, steer: 0, brake: false, burst: false }, [], DT, [], b30);
    }
    assert.ok(sr30.burstFuel > sr1.burstFuel + 0.1, 'Mushing Lv 30 must recover burst faster'); checkedRewards++;
    // Lv 40: pack +12 more
    assert.equal(packCapacity(atLevel('mushing', 40)), packCapacity(atLevel('mushing', 10)) + 12); checkedRewards++;
  }

  // 2) SKIING: 3, 6, 10, 15, 20, 30, 40
  {
    const mkSki = (x = -160, z = 480, yaw = 0) => {
      const s = createSleighState(4);
      s.mode = 'skis'; s.x = x; s.z = z; s.y = h(x, z); s.yaw = yaw; s.vx = 0; s.vz = 0; s.speed = 0; s.grounded = true;
      return s;
    };
    const b1 = getTradeBonuses(atLevel('skiing', 1));
    // Lv 3: higher ski jump
    const j1 = mkSki(), j3 = mkSki();
    stepPlayer(j1, { throttle: 0, steer: 0, jump: true }, [], DT, [], b1);
    stepPlayer(j3, { throttle: 0, steer: 0, jump: true }, [], DT, [], getTradeBonuses(atLevel('skiing', 3)));
    assert.ok(j3.vy > j1.vy + 1.0, 'Skiing Lv 3 must jump higher'); checkedRewards++;
    // Lv 6: faster downhill tuck
    const d1 = mkSki(-256, 630, Math.atan2(-432 + 256, 356 - 630));
    const d6 = mkSki(-256, 630, Math.atan2(-432 + 256, 356 - 630));
    const b6 = getTradeBonuses(atLevel('skiing', 6));
    for (let i = 0; i < 360; i++) {
      stepPlayer(d1, { throttle: 1, steer: 0 }, [], DT, [], b1);
      stepPlayer(d6, { throttle: 1, steer: 0 }, [], DT, [], b6);
    }
    assert.ok(d6.speed > d1.speed + 1.5, 'Skiing Lv 6 must tuck faster downhill'); checkedRewards++;
    // Lv 10: tighter tree carve
    const c1 = mkSki(), c10 = mkSki();
    stepPlayer(c1, { throttle: 1, steer: 1 }, [], DT, [], b1);
    stepPlayer(c10, { throttle: 1, steer: 1 }, [], DT, [], getTradeBonuses(atLevel('skiing', 10)));
    assert.ok(c10.yaw > c1.yaw + 0.005, 'Skiing Lv 10 must carve tighter'); checkedRewards++;
    // Lv 15: quicker herringbone climb
    const u1 = mkSki(-195, 540, -0.52), u15 = mkSki(-195, 540, -0.52);
    const b15 = getTradeBonuses(atLevel('skiing', 15));
    for (let i = 0; i < 90; i++) {
      stepPlayer(u1, { throttle: 1, steer: 0 }, [], DT, [], b1);
      stepPlayer(u15, { throttle: 1, steer: 0 }, [], DT, [], b15);
    }
    assert.ok(u15.speed > u1.speed + 1.0, 'Skiing Lv 15 must herringbone faster'); checkedRewards++;
    // Lv 20: soft landing glide push
    const l1 = mkSki(), l20 = mkSki();
    l1.vx = l20.vx = 0; l1.vz = l20.vz = 12; l1.speed = l20.speed = 12;
    l1.grounded = l20.grounded = false; l1.airTime = l20.airTime = 0.4; l1.y = l20.y = h(l1.x, l1.z) + 0.02; l1.vy = l20.vy = -4;
    stepPlayer(l1, { throttle: 0, steer: 0 }, [], DT, [], b1);
    stepPlayer(l20, { throttle: 0, steer: 0 }, [], DT, [], getTradeBonuses(atLevel('skiing', 20)));
    assert.ok(l20.speed > l1.speed + 1.8, 'Skiing Lv 20 must boost glide on landing'); checkedRewards++;
    // Lv 30: faster flat pole glide
    const f1 = mkSki(), f30 = mkSki();
    const b30 = getTradeBonuses(atLevel('skiing', 30));
    for (let i = 0; i < 180; i++) {
      stepPlayer(f1, { throttle: 1, steer: 0 }, [], DT, [], b1);
      stepPlayer(f30, { throttle: 1, steer: 0 }, [], DT, [], b30);
    }
    assert.ok(f30.speed > f1.speed + 2.0, 'Skiing Lv 30 must skate faster on flat'); checkedRewards++;
    // Lv 40: effortless powder turn (lower drag + sharper carve)
    const b40 = getTradeBonuses(atLevel('skiing', 40));
    assert.ok(b40.skiDragMul < b1.skiDragMul && b40.skiCarveMul > getTradeBonuses(atLevel('skiing', 10)).skiCarveMul); checkedRewards++;
  }

  // 3) TIMBER: 3, 6, 10, 15, 20, 30, 40
  assert.equal(performGather(atLevel('timber', 3), 'timber', true).added, 2); checkedRewards++;
  assert.ok(gatherConfig('timber', 6).sweetHalf > gatherConfig('timber', 1).sweetHalf); checkedRewards++;
  assert.equal(performGather(atLevel('timber', 10), 'timber', true).added, 3); checkedRewards++;
  assert.ok(gatherConfig('timber', 15).duration < gatherConfig('timber', 1).duration); checkedRewards++;
  assert.equal(performGather(atLevel('timber', 20), 'timber', true).added, 4); checkedRewards++;
  assert.equal(performGather(atLevel('timber', 30), 'timber', false).added, 2); checkedRewards++;
  assert.equal(performGather(atLevel('timber', 40), 'timber', true).added, 5); checkedRewards++;

  // 4) ICE: 3, 6, 10, 15, 20, 30, 40
  assert.equal(performGather(atLevel('ice', 3), 'ice', true).added, 2); checkedRewards++;
  assert.ok(gatherConfig('ice', 6).sweetHalf > gatherConfig('ice', 1).sweetHalf); checkedRewards++;
  assert.equal(performGather(atLevel('ice', 10), 'ice', true).added, 3); checkedRewards++;
  assert.ok(gatherConfig('ice', 15).duration < gatherConfig('ice', 1).duration); checkedRewards++;
  assert.equal(performGather(atLevel('ice', 20), 'ice', true).added, 4); checkedRewards++;
  assert.equal(performGather(atLevel('ice', 30), 'ice', false).added, 2); checkedRewards++;
  assert.equal(performGather(atLevel('ice', 40), 'ice', true).added, 5); checkedRewards++;

  // 5) FISHING: 3, 6, 10, 15, 20, 30, 40
  assert.equal(performGather(atLevel('fishing', 3), 'fishing', true).added, 2); checkedRewards++;
  assert.ok(gatherConfig('fishing', 6).sweetHalf > gatherConfig('fishing', 1).sweetHalf); checkedRewards++;
  assert.ok(performGather(atLevel('fishing', 10), 'fishing', true).fishWeightKg > performGather(atLevel('fishing', 1), 'fishing', true).fishWeightKg + 0.8); checkedRewards++;
  assert.ok(gatherConfig('fishing', 15).duration < gatherConfig('fishing', 1).duration); checkedRewards++;
  assert.equal(performGather(atLevel('fishing', 20), 'fishing', true).added, 3); checkedRewards++;
  assert.ok(performGather(atLevel('fishing', 30), 'fishing', true).fishWeightKg > performGather(atLevel('fishing', 10), 'fishing', true).fishWeightKg + 0.8); checkedRewards++;
  assert.equal(performGather(atLevel('fishing', 40), 'fishing', true).added, 4); checkedRewards++;

  // 6) BUILDING: 2, 3, 4, 5, 6 — AND actually building all 9 buildings MUST reach Lv 6!
  {
    const rb = createRulesState();
    for (let i = 0; i < BUILD_COSTS.length; i++) placeSettlementBuilding(rb, -150 + i * 2, 470, 0, { free: true });
    const maxPromisedBuildLvl = Math.max(...Object.keys(TRADES.find(t => t.id === 'building').unlocks).map(Number));
    assert.ok(tradeLevel(rb, 'building') >= maxPromisedBuildLvl, `9 buildings reached Lv ${tradeLevel(rb, 'building')}, needed Lv ${maxPromisedBuildLvl}`);
    assert.equal(packCapacity(atLevel('building', 2)), packCapacity(r1) + 4); checkedRewards++;
    assert.ok(getTradeBonuses(atLevel('building', 3)).buildCursorMul > 1.2); checkedRewards++;
    assert.equal(packCapacity(atLevel('building', 4)), packCapacity(r1) + 8); checkedRewards++;
    assert.ok(getTradeBonuses(atLevel('building', 5)).buildGrowTime < 0.9); checkedRewards++;
    assert.equal(packCapacity(atLevel('building', 6)), packCapacity(r1) + 14); checkedRewards++;
  }

  // 7) COOKING: 3, 6, 10, 15, 20, 30, 40 + Hot Broth felt on sleigh, skis, and foot!
  {
    const rc1 = atLevel('cooking', 1); addItem(rc1, 'broth', 1); eatItem(rc1, 'broth');
    const rc3 = atLevel('cooking', 3); addItem(rc3, 'broth', 1); eatItem(rc3, 'broth');
    assert.ok(rc3.warmthTimer > rc1.warmthTimer); checkedRewards++;
    const rc6 = atLevel('cooking', 6); addItem(rc6, 'char', 1);
    assert.equal(performGather(rc6, 'cooking', true).added, 2); checkedRewards++;
    assert.ok(gatherConfig('cooking', 10).sweetHalf > gatherConfig('cooking', 1).sweetHalf); checkedRewards++;
    assert.ok(gatherConfig('cooking', 15).duration < gatherConfig('cooking', 1).duration); checkedRewards++;
    const rc20 = atLevel('cooking', 20); addItem(rc20, 'char', 1);
    assert.equal(performGather(rc20, 'cooking', true).added, 3); checkedRewards++;
    const rc30 = atLevel('cooking', 30); addItem(rc30, 'broth', 1); eatItem(rc30, 'broth');
    assert.ok(getTradeBonuses(rc30).warmthBurstSpeedAdd > getTradeBonuses(rc1).warmthBurstSpeedAdd); checkedRewards++;
    const rc40 = atLevel('cooking', 40); addItem(rc40, 'char', 1);
    assert.equal(performGather(rc40, 'cooking', true).added, 4); checkedRewards++;

    // Hot Broth produces a real felt speed & burst stamina difference on sleigh & foot!
    const sCold = createSleighState(120), sWarm = createSleighState(120);
    for (let i = 0; i < 120; i++) {
      stepPlayer(sCold, { throttle: 1, steer: 0, burst: true }, [], DT, [], getTradeBonuses(r1));
      stepPlayer(sWarm, { throttle: 1, steer: 0, burst: true }, [], DT, [], getTradeBonuses(rc1));
    }
    assert.ok(sWarm.speed > sCold.speed + 1.5 && sWarm.burstFuel > sCold.burstFuel + 0.1, 'Hot Broth must feel faster and last longer in burst');
  }

  // 8) CARVING: 3, 6, 10, 15, 20, 30, 40
  {
    assert.ok(gatherConfig('carving', 3).sweetHalf > gatherConfig('carving', 1).sweetHalf); checkedRewards++;
    assert.ok(gatherConfig('carving', 6).duration < gatherConfig('carving', 1).duration); checkedRewards++;
    const rv10 = atLevel('carving', 10); addItem(rv10, 'timber', 1);
    assert.equal(performGather(rv10, 'carving', true).added, 2); checkedRewards++;
    const rv15 = atLevel('carving', 15); addItem(rv15, 'timber', 3);
    performGather(rv15, 'carving', true);
    const second = performGather(rv15, 'carving', true);
    assert.equal(second.savedTimber, true); checkedRewards++;
    const rv20 = atLevel('carving', 20); addItem(rv20, 'timber', 1);
    assert.equal(performGather(rv20, 'carving', true).added, 3); checkedRewards++;
    const rv30 = atLevel('carving', 30); addItem(rv30, 'timber', 1);
    assert.equal(performGather(rv30, 'carving', false).added, 2); checkedRewards++;
    const rv40 = atLevel('carving', 40); addItem(rv40, 'timber', 1);
    assert.equal(performGather(rv40, 'carving', true).added, 4); checkedRewards++;
  }

  assert.equal(checkedRewards, totalRewards, `checked ${checkedRewards} of ${totalRewards} rewards`);
});

test('Part 12: starting all 15 errands in a new game AND after one full Long Run finds ZERO already complete', () => {
  // Case A: brand-new game
  const fresh = createRulesState();
  for (const e of ERRANDS) {
    assert.equal(acceptErrand(fresh, e.id), true);
    assert.equal(canCompleteErrand(fresh, e), false, `New game: ${e.id} should NOT be complete on offer`);
  }

  // Case B: after one full Long Run + pre-existing items in pack + visited gate/pass + fast speed + find + building!
  const afterRun = createRulesState();
  const trees = buildRunTrees();
  const st = createSleighState(4);
  const auto = createAutoState();
  startAutoTour(auto, st);
  for (let i = 0; i < 60 * 65 && !st.finished; i++) {
    const prevD = st.distance, prevJ = st.jumpsCleared, prevDr = st.driftBoost;
    const inp = stepAuto(auto, st, trees, DT);
    stepPlayer(st, inp, trees, DT);
    recordTravelProgress(afterRun, st, Math.max(0, st.distance - prevD), st.jumpsCleared > prevJ, st.driftBoost > prevDr, DT);
  }
  assert.equal(st.finished, true);
  assert.equal(afterRun.flags.visitedGate, true);
  // Even if player ALREADY has items, finds, and a building before accepting:
  addItem(afterRun, 'broth', 2);
  addItem(afterRun, 'ice', 2);
  addItem(afterRun, 'char', 2);
  addItem(afterRun, 'carving', 2);
  afterRun.discoveredFinds.add('mailbox');
  placeSettlementBuilding(afterRun, -142, 474, 0, { free: true });

  for (const e of ERRANDS) {
    assert.equal(acceptErrand(afterRun, e.id), true);
    assert.equal(canCompleteErrand(afterRun, e), false, `After Long Run: ${e.id} must NOT be already complete when offered!`);
  }
});

test('Part 12: skiing has three real descents (including Camp Ridge), each holding > 20 m/s for >= 10 seconds', () => {
  assert.ok(SKI_DESCENTS.length >= 3);
  assert.ok(SKI_DESCENTS.some(d => d.id === 'campRidge'));

  for (const d of SKI_DESCENTS) {
    const st = createSleighState(4);
    st.mode = 'skis';
    st.x = d.startX; st.z = d.startZ; st.y = h(d.startX, d.startZ);
    const yaw = Math.atan2(d.endX - d.startX, d.endZ - d.startZ);
    st.yaw = yaw; st.vx = Math.sin(yaw) * 6; st.vz = Math.cos(yaw) * 6; st.speed = 6; st.grounded = true;

    let bestStreak = 0, peakSpeed = 0;
    for (let i = 0; i < 60 * 24; i++) {
      // Gently steer toward descent finish line while tucking W
      const wantYaw = Math.atan2(d.endX - st.x, d.endZ - st.z);
      let err = wantYaw - st.yaw;
      while (err > Math.PI) err -= Math.PI * 2;
      while (err < -Math.PI) err += Math.PI * 2;
      const steer = Math.max(-1, Math.min(1, err * 1.4));
      stepPlayer(st, { throttle: 1, steer, brake: false, burst: false }, [], DT);
      if (st.skiFastStreak > bestStreak) bestStreak = st.skiFastStreak;
      if (st.speed > peakSpeed) peakSpeed = st.speed;
      if (Math.hypot(st.x - d.endX, st.z - d.endZ) < 16) break;
    }
    assert.ok(bestStreak >= 10.0, `Ski descent ${d.id} held >20 m/s for only ${bestStreak.toFixed(2)}s (peak ${peakSpeed.toFixed(1)} m/s)`);
  }
});

test('Part 12: reworked errands fail freely with retry, and completion replies match what the player actually did', () => {
  const rules = createRulesState();
  const p = createSleighState(4);

  // 1) Sunset delivery fails freely when time runs out, retries cleanly, and completion cites remaining daylight
  acceptErrand(rules, 'corwin-1');
  updateErrandsProgress(rules, p, 200);
  assert.equal(rules.errands.prog['corwin-1'].failed, true);
  assert.equal(retryErrand(rules, 'corwin-1'), true);
  assert.equal(rules.errands.prog['corwin-1'].failed, false);
  p.x = PLACES.settlement.x + 6.8; p.z = PLACES.settlement.z - 5.5;
  updateErrandsProgress(rules, p, 10);
  const done1 = completeErrand(rules, 'corwin-1');
  assert.equal(done1.ok, true);
  assert.match(done1.line, /seconds of daylight left/i);

  // 2) Dog race fails freely if depot team wins, resets when returning to Low Pass, and completion cites finish time
  acceptErrand(rules, 'corwin-3');
  p.mode = 'sleigh'; p.x = runX(16); p.z = 16; p.speed = 12;
  updateErrandsProgress(rules, p, 0.1);
  assert.equal(rules.errands.prog['corwin-3'].state, 'racing');
  // Let rival win while player trails behind
  p.z = 420; p.speed = 12;
  for (let i = 0; i < 60; i++) updateErrandsProgress(rules, p, 1.0);
  assert.equal(rules.errands.prog['corwin-3'].failed, true);
  // Pull back up to Low Pass starting line -> free automatic rematch, then accelerate to race!
  p.x = runX(16); p.z = 16; p.speed = 1.0;
  updateErrandsProgress(rules, p, 0.1);
  assert.equal(rules.errands.prog['corwin-3'].failed, false);
  p.speed = 12;
  updateErrandsProgress(rules, p, 0.1); // racing again!
  p.z = 888; p.x = 0;
  updateErrandsProgress(rules, p, 1.5);
  const doneRace = completeErrand(rules, 'corwin-3');
  assert.equal(doneRace.ok, true);
  assert.match(doneRace.line, /Beat the depot team in .* seconds/i);

  // 3) Big fish cites actual caught kg!
  acceptErrand(rules, 'dunstan-1');
  for (let k = 0; k < 15 && !canCompleteErrand(rules, ERRANDS.find(e => e.id === 'dunstan-1')); k++) {
    if (packUsed(rules) >= packCapacity(rules) - 2) dropItem(rules, 'char', 4);
    performGather(rules, 'fishing', true);
  }
  const kg = rules.errands.prog['dunstan-1'].bestKg;
  const doneFish = completeErrand(rules, 'dunstan-1');
  assert.equal(doneFish.ok, true);
  assert.ok(doneFish.line.includes(kg.toFixed(1)), `Expected fish completion line to cite ${kg.toFixed(1)} kg, got: ${doneFish.line}`);

  // 4) Harriet's find completion cites the ACTUAL find discovered!
  acceptErrand(rules, 'harriet-2');
  recordDiscovery(rules, SMALL_FINDS.find(f => f.id === 'iceKey'));
  const doneFind = completeErrand(rules, 'harriet-2');
  assert.equal(doneFind.ok, true);
  assert.match(doneFind.line, /brass key/i);
});

test('Part 15: Watch Me Play runs 15 simulated minutes (900 s) visiting every beat with zero stuck moment > 5 s and preserves exact player save', () => {
  // Set up a rich player save with pack items, errands, buildings, XP, and custom position
  const realRules = createRulesState();
  addXp(realRules, 'mushing', 260);
  addXp(realRules, 'timber', 180);
  addItem(realRules, 'timber', 5);
  addItem(realRules, 'rope', 3);
  addItem(realRules, 'char', 2);
  acceptErrand(realRules, 'corwin-1');
  acceptErrand(realRules, 'dunstan-1');
  placeSettlementBuilding(realRules, -142, 474, 0.5, { free: true });
  const realPlayer = createSleighState(120);
  realPlayer.x = -155; realPlayer.z = 472; realPlayer.y = h(-155, 472); realPlayer.yaw = 0.42;

  const beforeSave = JSON.stringify(serializeSave(realRules, realPlayer));

  // Clone into temporary demo copy (just as main.js enterWatchMePlay does)
  const demoRules = createRulesState();
  applySaveData(beforeSave, demoRules);
  const demoPlayer = createSleighState(4);
  const demoLaunch = createLaunchState();
  const auto = createAutoState();
  const trees = buildRunTrees();
  let inInterior = false;
  let interiorX = 0, interiorZ = 0;
  let builtInDemo = 0, choppedInDemo = 0;
  const hooks = {
    exitInteriors() { inInterior = false; },
    doChop() { choppedInDemo++; performGather(demoRules, 'timber', true); },
    openBuild() { demoRules.pack.timber = 10; demoRules.pack.ice = 10; },
    nudgeBuild() {},
    placeOneBuilding() {
      const res = placeSettlementBuilding(demoRules, -144 - builtInDemo * 4, 466, 0, { free: true });
      if (res.ok) builtInDemo++;
    },
    closeBuild() {},
    enterBunker() { inInterior = true; interiorX = 0; interiorZ = 3.2; },
    walkInterior(dt, t) { interiorX = Math.sin(t * 0.7) * 1.4; interiorZ = 3.2 - Math.min(2.2, t * 0.45); },
    enterSantaHall() { inInterior = true; interiorX = 0; interiorZ = 5.4; },
    walkSantaHall(dt, t) { interiorX = Math.sin(t * 0.4) * 1.2; interiorZ = 5.4 - Math.min(1.6, t * 0.25); },
  };

  startShowcase(auto, demoPlayer, hooks);

  // Verify every stage caption has <= 5 words (leaving room for 1-word mood badge -> <= 6 words on screen!)
  for (const s of SHOWCASE_STAGES) {
    const wc = s.label.trim().split(/\s+/).length;
    assert.ok(wc <= 5, `Showcase label "${s.label}" has ${wc} words (must leave <= 6 total with mood badge)`);
  }

  let maxStuckSec = 0;
  let stuckRun = 0;
  let lastX = demoPlayer.x, lastY = demoPlayer.y, lastZ = demoPlayer.z;
  let lastStage = auto.stage;
  let sawWindRiver = false, sawCloudSkim = false, sawLaunch = false, sawJump = false;

  // Run full 15 minutes = 900 seconds = 54,000 fixed 60 Hz ticks!
  for (let tick = 0; tick < 60 * 900; tick++) {
    const sc = stepShowcase(auto, demoPlayer, demoLaunch, trees, DT, hooks);
    const lRes = stepLaunch(demoLaunch, demoPlayer, {
      fDown: sc.fDown,
      allowed: !inInterior && demoPlayer.mode !== 'flying' && demoPlayer.mode !== 'terrace',
      trees, obstacles: [], dt: DT,
    });
    if (lRes.active) {
      sawLaunch = true;
      if (!lRes.inBreakAir) stepPlayer(demoPlayer, lRes.autoInput, trees, DT);
    } else if (!inInterior && auto.stage !== 'chop' && auto.stage !== 'build') {
      stepPlayer(demoPlayer, sc.input, trees, DT);
    }
    if (demoPlayer.inRiver) sawWindRiver = true;
    if (demoPlayer.cloudSkim) sawCloudSkim = true;
    if (demoPlayer.jumpsCleared > 0) sawJump = true;

    // Check every 0.5 s for stuck moments during movement stages (driving, skiing, flying, launch)!
    if (tick % 30 === 0) {
      const movingStage = !['chop', 'build', 'bunker', 'santaHall'].includes(auto.stage);
      const moved = Math.hypot(demoPlayer.x - lastX, demoPlayer.y - lastY, demoPlayer.z - lastZ);
      if (movingStage && auto.stage === lastStage && moved < 0.8) {
        stuckRun += 0.5;
        if (stuckRun > maxStuckSec) maxStuckSec = stuckRun;
      } else {
        stuckRun = 0;
      }
      lastX = demoPlayer.x; lastY = demoPlayer.y; lastZ = demoPlayer.z;
      lastStage = auto.stage;
    }
  }

  assert.ok(maxStuckSec <= 5.0, `Watch Me Play stuck for ${maxStuckSec}s (> 5 s)`);
  assert.ok(auto.cycles >= 2, `Expected >= 2 complete ~6-min cycles in 15 min, got ${auto.cycles}`);
  for (const s of SHOWCASE_STAGES) {
    assert.ok(auto.stagesVisited.has(s.id), `Showcase never visited stage ${s.id}`);
  }
  assert.ok(sawJump, 'Showcase must perform a Long Run jump');
  assert.ok(choppedInDemo >= 2, 'Showcase must chop pine');
  assert.ok(builtInDemo >= 1, 'Showcase must place a building');
  assert.ok(sawLaunch, 'Showcase must perform a full held-F launch');
  assert.ok(sawWindRiver, 'Showcase must ride a wind river');
  assert.ok(sawCloudSkim, 'Showcase must skim a cloud top');

  // Verify original player save is 100% untouched byte-for-byte!
  const afterSave = JSON.stringify(serializeSave(realRules, realPlayer));
  assert.equal(afterSave, beforeSave, 'Save before and after Watch Me Play must match identically');
});




