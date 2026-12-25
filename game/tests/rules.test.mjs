import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRulesState, xpForLevel, levelFromXp, addXp, tradeLevel, addNoticing, noticingLevel,
  packCapacity, packUsed, addItem, countItem, hasCost, spendCost, performGather, eatItem, dropItem,
  interactNeighbour, executeNeighbourTrade, resolveWorkOrNeighbour, recordTravelProgress,
  TOTAL_VALLEY_LAMPS, townLitLamps, campLitLamps, placeSettlementBuilding,
  nextResidentErrand, acceptErrand, declineErrand, completeErrand, errandStatus, interactWorker,
  cyclePrintMode, currentPrintMode, cycleTextSize, currentTextSize,
} from '../js/rules.js';
import { applySaveData, serializeSave, loadSave, writeSave } from '../js/save.js';
import { TRADES, BUILD_COSTS } from '../content/things.js';
import { NEIGHBOURS, CAMP_WORKERS, STATIONS, NEIGHBOUR_TALK_RADIUS, HALL_TOUR, HALL_SPEEDS, HALL_LANDMARKS, santaPaceAt } from '../content/talk.js';
import { ERRANDS } from '../content/errands.js';
import { snapToRingGrid, canPlaceBuilding, TOWN_CENTER } from '../js/town.js';
import { createSleighState, stepPlayer, startFlying, landFromFlight, restorePlayerFromSave, FLY_CFG, DT } from '../js/travel.js';
import { createAutoState, startAutoTour, stepAuto } from '../js/auto.js';
import { buildRunTrees, PLACES, CLOUD_DECK, BUNKERS, buildSolidObstacles, h } from '../js/land.js';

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

test('all fifteen Bunker Row errands can be declined, returned to, accepted, and completed, unlocking the gate', () => {
  const rules = createRulesState();
  // Prepare conditions so every errand can be verified end-to-end
  rules.flags.visitedGate = true;
  rules.flags.visitedLowPass = true;
  rules.stats.peakSleighSpeed = 32;
  rules.stats.peakSkiSpeed = 20;
  rules.discoveredFinds.add('mailbox');
  placeSettlementBuilding(rules, TOWN_CENTER.x + 10, TOWN_CENTER.z, 0, { free: true });

  for (const e of ERRANDS) {
    // 1) Decline first
    assert.equal(declineErrand(rules, e.id), true);
    assert.equal(errandStatus(rules, e.id), 'declined');
    // 2) Come back to the resident -> same errand is still offered!
    assert.equal(nextResidentErrand(rules, e.resident)?.id, e.id);
    // 3) Accept it
    assert.equal(acceptErrand(rules, e.id), true);
    assert.equal(errandStatus(rules, e.id), 'active');
    // 4) Supply required item if item-based & complete
    if (e.check.type === 'item') rules.pack[e.check.item] = (rules.pack[e.check.item] || 0) + (e.check.qty || 1);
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



