// Start, fixed-step main loop, keyboard/touch input, adaptive sharpness, and window.pf diagnostics.

import { THREE, clamp } from '../../art-direction/js/kit.js';
import { Painter, setup } from '../../art-direction/js/styles.js';
import { PLACES, h, runX, VALLEY, CLOUD_DECK, buildSolidObstacles } from './land.js';
import {
  createSleighState, stepPlayer, swapMode, mountSleigh, callDogs, resetRun,
  startFlying, landFromFlight, restorePlayerFromSave, DT,
} from './travel.js';
import { createCameraState, updateCamera } from './camera.js';
import { createLaunchState, stepLaunch, resetLaunch, computeLaunchCamera } from './launch.js';
import { createAutoState, startAutoTour, startShowcase, stepShowcase, buildPlaceRoute, stepAuto } from './auto.js';
import { createWorld } from './world.js';
import { createStrips } from './strips.js';
import {
  createRulesState, cyclePrintMode, currentPrintMode, cycleTextSize, currentTextSize,
  advanceClock, revealMap, getTradeBonuses,
  performGather, interactNeighbour, executeNeighbourTrade, recordTravelProgress, eatItem, dropItem,
  tradeLevel, addNoticing, packUsed, packCapacity,
  placeSettlementBuilding, nextBuildStep, townLitLamps, campLitLamps, addItem,
  nextResidentErrand, errandStatus, acceptErrand, retryErrand, declineErrand, canCompleteErrand, completeErrand,
  updateErrandsProgress, recordDiscovery, interactWorker, noticingLevel,
} from './rules.js';
import { RESIDENTS } from '../content/residents.js';
import {
  HALL_TOUR, HALL_SPEEDS, HALL_LANDMARKS, SANTA_CAMP_REPLIES, MAILBOX_CARD,
  NEIGHBOUR_TALK_RADIUS, santaMemoryLine,
} from '../content/talk.js';
import { TOWN_CENTER } from './town.js';
import { PROPOSALS, OPEN } from './open.js';
import { loadSave, writeSave, serializeSave, applySaveData } from './save.js';
import {
  unlockAudio, setMuted, updateSoundscape,
  playLowBell, playCityBell, playBreakBell, playBark, playStrike, playHammer, playLandingThud,
} from './sound.js';

const canvas = document.getElementById('game-canvas');
const isPhone = () => window.innerWidth < 700;

const errors = [];
window.addEventListener('error', e => errors.push(String(e.message || e.error || 'error')));
window.addEventListener('unhandledrejection', e => errors.push(String(e.reason || 'rejection')));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;
renderer.info.autoReset = false;
setup(renderer);
const painter = new Painter(renderer);

const loaded = loadSave();
const rules = loaded.rules || createRulesState();
if (!loaded.ok || !localStorage.getItem('permafrost-1')) {
  rules.reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
painter.lines = currentPrintMode(rules).lines;
setMuted(rules.soundOn === false);

const world = createWorld(isPhone());
world.town.syncFromRules(rules);
let worldObstacles = buildSolidObstacles(rules.settlement.buildings);
const player = createSleighState(4);
if (loaded.playerPos) {
  restorePlayerFromSave(player, loaded.playerPos, worldObstacles);
  world.prewarmAround(player.x, player.z);
}
const camState = createCameraState();
const launch = createLaunchState();
launch.launchCount = rules.launchCount || 0;
const auto = createAutoState();
const strips = createStrips();
strips.applyTextScale(rules);
let holdFHintTimer = 0;

revealMap(rules, player.x, player.z, 205);
if (rules.currentMood && rules.currentMood !== 'day') world.applyMood(rules.currentMood);

function persist() {
  // Part 15: Never overwrite the player's real save while Watch Me Play is running on its temporary copy!
  if (auto.active) return;
  writeSave(rules, player);
}

let watchSnapshot = null;

function clonePlayerSnapshot(p) {
  return {
    mode: p.mode, x: p.x, y: p.y, z: p.z,
    vx: p.vx, vy: p.vy, vz: p.vz, speed: p.speed,
    yaw: p.yaw, dogYaw: p.dogYaw, pitch: p.pitch, roll: p.roll,
    grounded: p.grounded, autoCruise: p.autoCruise,
    runTime: p.runTime, finished: p.finished, finishTime: p.finishTime,
    jumpsCleared: p.jumpsCleared, distance: p.distance, burstFuel: p.burstFuel,
    sleigh: { ...p.sleigh },
  };
}

function enterWatchMePlay() {
  if (auto.active) return;
  // Snapshot the player's exact save, pack, settlement, errands, and position before starting the demo!
  watchSnapshot = {
    rawSave: JSON.stringify(serializeSave(rules, player)),
    packSnap: { ...rules.pack },
    playerSnap: clonePlayerSnapshot(player),
    mood: rules.currentMood,
    weatherOverride: rules.weatherOverride,
  };
  strips.hideSpeech();
  strips.setMenuOpen(false);
  strips.setMapOpen(false);
  strips.setPackOpen(false);
  startShowcase(auto, player, makeShowcaseHooks());
  camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
}

function exitWatchMePlay() {
  if (!auto.active) return;
  auto.active = false;
  auto.showcase = false;
  auto.targetPlace = null;
  auto.gatherMode = false;
  auto.fHold = false;
  world.exitBunker();
  world.exitSantaHall();
  world.town.closeBuildMode();
  resetLaunch(launch);
  strips.hideSpeech();
  if (watchSnapshot) {
    // Restore exact save state, pack, errands, settlement, weather & player position untouched!
    const restored = createRulesState();
    applySaveData(watchSnapshot.rawSave, restored);
    restored.pack = { ...watchSnapshot.packSnap };
    restored.currentMood = watchSnapshot.mood;
    restored.weatherOverride = watchSnapshot.weatherOverride;
    Object.assign(rules, restored);
    Object.assign(player, watchSnapshot.playerSnap);
    player.sleigh = { ...watchSnapshot.playerSnap.sleigh };
    world.town.resetVisuals(rules);
    worldObstacles = buildSolidObstacles(rules.settlement.buildings);
    world.prewarmAround(player.x, player.z);
    world.applyMood(rules.currentMood);
    lastFlightZone = player.mode === 'flying' ? (player.y >= CLOUD_DECK.topY ? 'clouds' : 'storm') : 'ground';
    watchSnapshot = null;
  }
  camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
}

function makeShowcaseHooks() {
  return {
    exitInteriors() {
      world.exitBunker();
      world.exitSantaHall();
      world.town.closeBuildMode();
      camState.initialized = false;
    },
    prewarm(x, z) {
      world.prewarmAround(x, z);
      camState.initialized = false;
    },
    doChop() {
      performGather(rules, 'timber', true);
      playStrike(true);
    },
    openBuild() {
      rules.pack.timber = Math.max(rules.pack.timber || 0, 10);
      rules.pack.ice = Math.max(rules.pack.ice || 0, 10);
      rules.pack.rope = Math.max(rules.pack.rope || 0, 10);
      rules.pack.coal = Math.max(rules.pack.coal || 0, 10);
      world.town.openBuildMode(rules);
    },
    nudgeBuild(dt) {
      if (world.town.cursor.active) world.town.moveCursor(0.45, 0.25, false, dt, rules);
    },
    placeOneBuilding() {
      if (!world.town.cursor.active) world.town.openBuildMode(rules);
      if (world.town.cursor.active && world.town.cursor.valid) {
        const res = placeSettlementBuilding(rules, world.town.cursor.x, world.town.cursor.z, world.town.cursor.ry, { free: true });
        if (res.ok) {
          world.town.addBuiltVisual(res.building, false);
          worldObstacles = buildSolidObstacles(rules.settlement.buildings);
          playStrike(true);
        }
      }
      world.town.closeBuildMode();
    },
    closeBuild() {
      world.town.closeBuildMode();
    },
    enterBunker(idx = 0) {
      const r = RESIDENTS[idx] || RESIDENTS[0];
      world.enterBunker(r);
      camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
    },
    walkInterior(dt, tStage) {
      const ip = world.interiorPlayer;
      ip.x = Math.sin(tStage * 0.7) * 1.4;
      ip.z = 3.2 - Math.min(2.2, tStage * 0.45);
    },
    enterSantaHall() {
      world.enterSantaHall(true);
      rules.currentMood = 'day';
      camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
    },
    walkSantaHall(dt, tStage) {
      const ip = world.interiorPlayer;
      ip.x = Math.sin(tStage * 0.4) * 1.2;
      ip.z = 5.4 - Math.min(1.6, tStage * 0.25);
    },
  };
}
window.addEventListener('pagehide', persist);

function switchMood(nextMood, instant = false) {
  const useWipe = !instant && PROPOSALS.rollerWipe && !rules.reducedMotion;
  strips.triggerRoller(() => world.applyMood(nextMood), useWipe);
}

function flushLevelUps() {
  while (rules.levelUps.length > 0) {
    const ev = rules.levelUps.shift();
    strips.showLevelUp(ev);
    playLowBell();
    persist();
  }
}

function finishGather(res) {
  const out = performGather(rules, res.kind, res.clean);
  playStrike(res.clean);
  if (!out.ok) {
    strips.showSpeech('Pack', out.reason, 3.0);
    return;
  }
  const fishNote = out.fishWeightKg ? ` (${out.fishWeightKg.toFixed(1)} kg)` : '';
  const saveNote = out.savedTimber ? ' — saved the pine' : '';
  const msg = out.full
    ? `Pack is full (${packUsed(rules)}/${packCapacity(rules)}).`
    : (res.clean ? `Clean work. +${out.added} ${out.item}${fishNote}${saveNote}.` : `Rough cut. +${out.added} ${out.item}${fishNote}.`);
  strips.showSpeech(res.kind[0].toUpperCase() + res.kind.slice(1), msg, 2.2);
  flushLevelUps();
  persist();
}

const held = new Set();
let patPressed = false;

const touch = {
  steer: 0, throttle: 0, burst: false, brake: false, jump: false, holdF: false,
  camActive: false, camId: null, camLastX: 0, camLastY: 0, pinchDist: null,
  padId: null, padOriginX: 0, padOriginY: 0,
};

function toggleBuildMode() {
  if (world.town.cursor.active) {
    world.town.closeBuildMode();
    return;
  }
  const dSet = Math.hypot(player.x - TOWN_CENTER.x, player.z - TOWN_CENTER.z);
  if (dSet > 85) {
    strips.showSpeech('Settlement', 'Return near your fire to place buildings.', 3.0);
    return;
  }
  if (!world.town.openBuildMode(rules)) {
    strips.showSpeech('Settlement', 'Every building in the settlement is standing.', 3.0);
    return;
  }
  auto.active = false;
  strips.hideSpeech();
  strips.setMenuOpen(false);
}

function interactResident(res) {
  const err = nextResidentErrand(rules, res.id);
  if (!err) {
    const line = (noticingLevel(rules) >= 1 && res.noticingLine) ? res.noticingLine : res.idle;
    strips.showSpeech(res.name, line, 5.2);
    return;
  }
  const st = errandStatus(rules, err.id);
  if (st === 'active') {
    if (canCompleteErrand(rules, err)) {
      const done = completeErrand(rules, err.id);
      if (done.ok) {
        playLowBell();
        strips.showSpeech(res.name, done.line || err.complete, 5.5);
        flushLevelUps();
        persist();
        return;
      }
    }
    const prog = rules.errands.prog?.[err.id];
    if (prog?.failed) {
      retryErrand(rules, err.id);
      persist();
      strips.showSpeech(res.name, err.failed || err.progress, 5.2);
      return;
    }
    strips.showSpeech(res.name, err.progress, 4.8);
    return;
  }
  // Fresh OR previously declined errand -> always offered cleanly so you can accept or decline!
  strips.showErrandOffer(res, err);
}

function presentSantaBeat(step) {
  const idx = clamp(step, 0, HALL_TOUR.length - 1);
  const beat = HALL_TOUR[idx];
  const line = beat.dynamic ? santaMemoryLine(rules) : beat.line;
  if (beat.ringBell && world.santaHall.tour.lastBellStep !== idx) {
    world.santaHall.tour.lastBellStep = idx;
    playCityBell(0.85);
  }
  if (beat.givesGift && !rules.santaGiftReceived) {
    rules.santaGiftReceived = true;
    addItem(rules, 'redPin', 1);
    playLowBell();
    persist();
  }
  strips.showSpeech(
    'Santa',
    line,
    Math.max(9, beat.pauseSec - 1),
    null,
    strips.isTouchMode() ? 'Tap Act to continue · Tap Ask about camp' : 'E continue · C ask about camp',
  );
}

function askSantaAboutCamp() {
  const line = SANTA_CAMP_REPLIES[rules.santaCampAsked % SANTA_CAMP_REPLIES.length];
  rules.santaCampAsked++;
  persist();
  strips.showSpeech(
    'Santa',
    line,
    7.5,
    null,
    strips.isTouchMode() ? 'Tap Act to continue · Menu to leave' : 'E continue · B leave',
  );
}

function handleActionKey() {
  if (strips.hasTradeOffer()) {
    const pending = strips.clearTradeOffer();
    const res = executeNeighbourTrade(rules, pending.neighbour);
    if (res.ok) {
      playStrike(true);
      strips.showSpeech(pending.neighbour.name, res.line, 5.2, pending.neighbour);
      persist();
    } else {
      strips.hideSpeech();
    }
    return;
  }
  if (strips.hasBoardOffer()) {
    strips.clearBoardOffer();
    rules.settlement.handsAccepted = true;
    persist();
    strips.hideSpeech();
    return;
  }
  if (strips.hasErrandOffer()) {
    const offer = strips.clearErrandOffer();
    acceptErrand(rules, offer.errand.id);
    persist();
    strips.showSpeech(offer.resident.name, offer.errand.progress, 4.2);
    return;
  }
  if (world.inSantaHall) {
    // Section 10 (OPEN.chair = null): The coat hangs on its hook. E does nothing.
    const nearCoat = Math.hypot(world.interiorPlayer.x - HALL_LANDMARKS.coatHookX, world.interiorPlayer.z - (-2.6)) < 2.2;
    if (nearCoat && OPEN.chair === null) return;
    if (world.interiorPlayer.z > 6.6) {
      world.exitSantaHall();
      camState.initialized = false;
      strips.hideSpeech();
      return;
    }
    const tour = world.santaHall.tour;
    if (tour.step < HALL_TOUR.length - 1) {
      tour.step++;
      tour.pauseElapsed = 0;
    }
    presentSantaBeat(tour.step);
    return;
  }
  if (world.activeBunker) {
    if (strips.isSpeechOpen()) { strips.hideSpeech(); return; }
    if (world.interiorPlayer.z > 4.2) {
      world.exitBunker();
      camState.initialized = false;
      strips.hideSpeech();
      return;
    }
    interactResident(world.activeBunker);
    return;
  }
  if (player.mode === 'flying') {
    const landed = landFromFlight(player);
    if (landed === 'terrace') {
      playCityBell(0.9);
      world.applyMood('day');
      rules.currentMood = 'day';
    } else if (landed === 'valley') {
      world.prewarmAround(player.x, player.z);
    }
    camState.initialized = false;
    return;
  }
  if (player.mode === 'terrace') {
    if (world.nearHallDoor(player)) {
      auto.active = false;
      world.enterSantaHall(true);
      rules.santaVisited = true;
      rules.currentMood = 'day';
      camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
      presentSantaBeat(0);
      persist();
      return;
    }
    const dSled = Math.hypot(player.x - (CLOUD_DECK.cityX + 9.5), player.z - (CLOUD_DECK.cityZ - 17.2));
    if (dSled < 7.5) {
      startFlying(player, { x: CLOUD_DECK.cityX + 18, y: CLOUD_DECK.cityY + 8, z: CLOUD_DECK.cityZ - 26, yaw: -2.2 });
      camState.initialized = false;
      return;
    }
  }
  if (world.town.cursor.active) {
    if (!world.town.cursor.valid) {
      strips.showSpeech('Settlement', 'Clear snow is needed before you put that down.', 2.2);
      return;
    }
    const res = placeSettlementBuilding(rules, world.town.cursor.x, world.town.cursor.z, world.town.cursor.ry);
    if (!res.ok) {
      strips.showSpeech('Settlement', res.reason, 2.8);
      return;
    }
    world.town.addBuiltVisual(res.building, false);
    worldObstacles = buildSolidObstacles(rules.settlement.buildings);
    playStrike(true);
    flushLevelUps();
    persist();
    // Advance immediately to next building ghost, or close if all 9 are standing
    if (!world.town.openBuildMode(rules)) {
      world.town.closeBuildMode();
    }
    return;
  }
  if (strips.isGathering()) {
    const res = strips.strikeGather();
    if (res) finishGather(res);
    return;
  }
  if (strips.isSpeechOpen()) { strips.hideSpeech(); return; }

  // Noticeboard "Hands available" (Part 13): neutral offer you can accept or walk away from without comment.
  // Workers arrive ONLY after a yes!
  if (world.town.nearNoticeboard(player) && player.speed < 6.0 && OPEN.hands === 'offered') {
    if (!rules.settlement.handsAccepted) {
      strips.showBoardOffer();
    } else {
      strips.showSpeech('Noticeboard', 'Hands available.', 3.2);
    }
    return;
  }

  if (world.nearMailbox(player) && player.speed < 6.0) {
    rules.mailboxRead = true;
    persist();
    strips.showSpeech(MAILBOX_CARD.sender, MAILBOX_CARD.line, 6.5);
    return;
  }

  const nearReindeer = (rules.reindeerArrived || rules.gateUnlocked)
    && player.mode !== 'flying' && player.mode !== 'terrace'
    && Math.hypot(player.x - CLOUD_DECK.reindeerSpot.x, player.z - CLOUD_DECK.reindeerSpot.z) < 11.5;
  if (nearReindeer && player.speed < 8.0) {
    auto.active = false;
    startFlying(player, { x: CLOUD_DECK.reindeerSpot.x, z: CLOUD_DECK.reindeerSpot.z });
    camState.initialized = false;
    strips.hideSpeech();
    return;
  }

  const bunkerRes = world.nearestBunker(player, 13.5);
  if (bunkerRes && player.speed < 8.0) {
    auto.active = false;
    world.enterBunker(bunkerRes);
    camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1;
    strips.showSpeech(bunkerRes.name, bunkerRes.greet, 5.5);
    return;
  }

  const worker = world.people.nearestWorker(player, 7.5);
  if (worker && player.speed < 6.0) {
    const rep = interactWorker(rules, worker);
    addNoticing(rules, 1);
    persist();
    strips.showSpeech(rep.name, rep.line, 5.5, worker);
    return;
  }

  // Part 1: Work comes first! At a stump, kettle, or carving block, E always does the work.
  const station = strips.findNearbyStation(player);
  if (station && player.speed < 6.5) {
    if (station.kind === 'cooking' && (rules.pack.char || 0) < 1) {
      strips.showSpeech('Iron Kettle', 'Bring an Arctic Char from Kettle Lake to boil broth.', 3.2);
      return;
    }
    if (station.kind === 'carving' && (rules.pack.timber || 0) < 1) {
      strips.showSpeech('Pine Block', 'Split a log at Tally Woods first to carve.', 3.2);
      return;
    }
    strips.startGather(station.kind, tradeLevel(rules, station.kind));
    return;
  }

  const npc = world.people.nearest(player, NEIGHBOUR_TALK_RADIUS);
  if (npc && player.speed < 6.0) {
    const reply = interactNeighbour(rules, npc);
    if (reply.kind === 'offer') {
      strips.showTradeOffer(npc, reply);
    } else {
      strips.showSpeech(npc.name, reply.line, 5.5, npc);
    }
    persist();
    return;
  }

  const curio = strips.findNearbyCurio(player);
  if (curio && player.speed < 9.0) {
    if (recordDiscovery(rules, curio)) addNoticing(rules, 1);
    persist();
    strips.showSpeech('Found in the snow', curio.line, 4.5);
    return;
  }

  const dSleigh = Math.hypot(player.x - player.sleigh.x, player.z - player.sleigh.z);
  if (player.mode !== 'sleigh' && dSleigh < 9.0) {
    mountSleigh(player);
    return;
  }
  patPressed = true;
  if (player.mode === 'sleigh' && player.speed < 3.2) playBark(1.18);
}

function bindKeyboard() {
  window.addEventListener('pointerdown', () => unlockAudio(), { passive: true });
  window.addEventListener('keydown', e => {
    unlockAudio();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();

    if (k === 'escape') {
      e.preventDefault();
      if (strips.hasBoardOffer()) {
        // Walk away without comment!
        strips.clearBoardOffer();
        strips.hideSpeech();
      } else if (strips.hasTradeOffer()) {
        strips.clearTradeOffer();
        strips.hideSpeech();
      } else if (strips.hasErrandOffer()) {
        const offer = strips.clearErrandOffer();
        declineErrand(rules, offer.errand.id);
        persist();
        strips.showSpeech(offer.resident.name, offer.errand.decline, 3.8);
      } else if (world.town.cursor.active) world.town.closeBuildMode();
      else if (strips.isGathering()) strips.cancelGather();
      else if (strips.isSettingsOpen()) { strips.setSettingsOpen(false); strips.setMenuOpen(true); persist(); }
      else if (strips.isMapOpen()) strips.setMapOpen(false);
      else if (strips.isPackOpen()) strips.setPackOpen(false);
      else if (strips.isMenuOpen()) { strips.setMenuOpen(false); persist(); }
      else if (strips.isSpeechOpen()) strips.hideSpeech();
      else strips.setMenuOpen(true);
      return;
    }

    if (k === 'b' && !strips.isMenuOpen() && !strips.isSettingsOpen() && !strips.isGathering() && !strips.isMapOpen() && !strips.isPackOpen()) {
      e.preventDefault();
      let showcaseFDown = false;
      if (auto.active && auto.showcase) {
        const sc = stepShowcase(auto, player, launch, world.trees, DT, makeShowcaseHooks());
        inp = sc.input || { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
        showcaseFDown = !!sc.fDown;
      } else if (world.inSantaHall) {
        world.exitSantaHall();
        camState.initialized = false;
        strips.hideSpeech();
      } else if (world.activeBunker) {
        world.exitBunker();
        camState.initialized = false;
        strips.hideSpeech();
      } else {
        toggleBuildMode();
      }
      return;
    }

    if (k === 'm' && !strips.isMenuOpen() && !strips.isGathering()) {
      e.preventDefault();
      strips.setMapOpen(!strips.isMapOpen(), player, rules);
      return;
    }
    if (k === 'q' && !strips.isMenuOpen() && !strips.isGathering()) {
      e.preventDefault();
      strips.setPackOpen(!strips.isPackOpen(), rules);
      return;
    }

    if (strips.isPackOpen()) {
      if (k === 'w' || k === 'arrowup') { e.preventDefault(); strips.movePack(-1, rules); }
      else if (k === 's' || k === 'arrowdown') { e.preventDefault(); strips.movePack(1, rules); }
      else if (k === 'x' || k === 'backspace') {
        e.preventDefault();
        const id = strips.selectedPackItem(rules);
        if (id && dropItem(rules, id, 1) > 0) {
          playStrike(false);
          persist();
          strips.setPackOpen(true, rules);
        }
      } else if (k === 'e' || k === 'enter' || k === ' ') {
        e.preventDefault();
        const id = strips.selectedPackItem(rules);
        if (id && eatItem(rules, id)) {
          player.burstFuel = 1.0;
          strips.setPackOpen(false);
          strips.showSpeech('Hot Broth', 'Warmth floods your gloves; the dogs surge with fresh wind.', 3.2);
          persist();
        } else if (id && dropItem(rules, id, 1) > 0) {
          // Non-edible items can always be put down cleanly with E so the pack can never lock you out!
          playStrike(false);
          persist();
          strips.setPackOpen(true, rules);
        }
      }
      return;
    }

    if (strips.isSettingsOpen()) {
      if (k === 'w' || k === 'arrowup') { e.preventDefault(); strips.moveSettings(-1, rules); }
      else if (k === 's' || k === 'arrowdown') { e.preventDefault(); strips.moveSettings(1, rules); }
      else if (k === 'e' || k === 'enter' || k === ' ') { e.preventDefault(); activateSetting(strips.getSelectedSetting()); }
      return;
    }

    if (strips.isMenuOpen()) {
      if (k === 'w' || k === 'arrowup') { e.preventDefault(); strips.moveMenu(-1); }
      else if (k === 's' || k === 'arrowdown') { e.preventDefault(); strips.moveMenu(1); }
      else if (k === 'e' || k === 'enter' || k === ' ') { e.preventDefault(); activateMenu(strips.getSelectedAction()); }
      return;
    }

    if (strips.isGathering()) {
      if (k === 'e' || k === ' ') {
        e.preventDefault();
        const res = strips.strikeGather();
        if (res) finishGather(res);
      }
      return;
    }

    if (k === 'p') {
      e.preventDefault();
      if (auto.active) exitWatchMePlay();
      else enterWatchMePlay();
      return;
    }
    if (k === 'r') {
      e.preventDefault();
      // Part 1: R only turns a building. Long Run restarts from the pause menu only.
      if (world.town.cursor.active) world.town.rotateCursor();
      return;
    }
    if (k === 'f' && !strips.isMapOpen() && !strips.isPackOpen() && !strips.isMenuOpen() && !strips.isSettingsOpen()) {
      e.preventDefault();
      // Part 4: Track F hold cleanly; tap (<0.25 s) swaps sleigh/skis on release, hold starts the launch!
      held.add('f');
      return;
    }
    if (k === 'c' && !strips.isMapOpen() && !strips.isPackOpen()) {
      e.preventDefault();
      let showcaseFDown = false;
      if (auto.active && auto.showcase) {
        const sc = stepShowcase(auto, player, launch, world.trees, DT, makeShowcaseHooks());
        inp = sc.input || { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
        showcaseFDown = !!sc.fDown;
      } else if (world.inSantaHall) {
        askSantaAboutCamp();
        return;
      }
      if (callDogs(player)) {
        playBark(1.06);
        strips.showSpeech('The Team', 'Six heads lift across the snow and turn towards you.', 2.6);
      }
      return;
    }
    if (k === 'e' && !strips.isMapOpen() && !strips.isPackOpen()) {
      e.preventDefault();
      handleActionKey();
      return;
    }

    if (['w', 'a', 's', 'd', 'i', 'j', 'k', 'l', 'u', 'o', 'shift', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      held.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    }
  });

  window.addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  document.querySelectorAll('#menu-list .menu-item').forEach(btn => {
    btn.addEventListener('click', () => activateMenu(btn.dataset.action));
  });
  document.querySelectorAll('#settings-list .menu-item').forEach(btn => {
    btn.addEventListener('click', () => activateSetting(btn.dataset.setting));
  });
}

function activateSetting(key) {
  if (key === 'lines') {
    const mode = cyclePrintMode(rules);
    painter.lines = mode.lines;
  } else if (key === 'motion') {
    rules.reducedMotion = !rules.reducedMotion;
  } else if (key === 'text') {
    cycleTextSize(rules);
    strips.applyTextScale(rules);
  } else if (key === 'sound') {
    rules.soundOn = rules.soundOn === false;
    setMuted(!rules.soundOn);
    if (rules.soundOn) playLowBell();
  } else if (key === 'back') {
    strips.setSettingsOpen(false);
    strips.setMenuOpen(true);
    persist();
    return;
  }
  strips.setSettingsOpen(true, rules);
  persist();
}

function activateMenu(action) {
  if (action === 'resume') {
    strips.setMenuOpen(false);
  } else if (action === 'build') {
    strips.setMenuOpen(false);
    if (world.inSantaHall) { world.exitSantaHall(); camState.initialized = false; strips.hideSpeech(); }
    else if (world.activeBunker) { world.exitBunker(); camState.initialized = false; strips.hideSpeech(); }
    else toggleBuildMode();
  } else if (action === 'pack') {
    strips.setPackOpen(true, rules);
  } else if (action === 'map') {
    strips.setMapOpen(true, player, rules);
  } else if (action === 'swap') {
    strips.setMenuOpen(false);
    if (!world.inSantaHall && !world.activeBunker && !world.town.cursor.active && player.mode !== 'flying' && player.mode !== 'terrace') {
      auto.active = false;
      swapMode(player);
    }
  } else if (action === 'call') {
    strips.setMenuOpen(false);
    if (callDogs(player)) {
      playBark(1.06);
      strips.showSpeech('The Team', 'Six heads lift across the snow and turn towards you.', 2.6);
    }
  } else if (action === 'restart') {
    auto.active = false;
    resetRun(player);
    world.prewarmAround(player.x, player.z);
    camState.initialized = false;
    strips.setMenuOpen(false);
    strips.hideSpeech();
  } else if (action === 'auto') {
    strips.setMenuOpen(false);
    if (auto.active) exitWatchMePlay();
    else enterWatchMePlay();
  } else if (action === 'mood') {
    const order = ['day', 'night', 'storm'];
    const next = order[(order.indexOf(rules.currentMood) + 1) % order.length];
    rules.weatherOverride = next;
    rules.currentMood = next;
    switchMood(next);
  } else if (action === 'settings') {
    strips.setSettingsOpen(true, rules);
  } else if (action === 'lines') {
    const mode = cyclePrintMode(rules);
    painter.lines = mode.lines;
    persist();
  }
}

function handleContextSecondary() {
  if (strips.hasBoardOffer()) {
    strips.clearBoardOffer();
    strips.hideSpeech();
  } else if (strips.hasTradeOffer()) {
    strips.clearTradeOffer();
    strips.hideSpeech();
  } else if (strips.hasErrandOffer()) {
    const offer = strips.clearErrandOffer();
    declineErrand(rules, offer.errand.id);
    persist();
    strips.showSpeech(offer.resident.name, offer.errand.decline, 3.8);
  } else if (world.town.cursor.active) {
    world.town.rotateCursor();
  } else if (world.inSantaHall) {
    if (world.interiorPlayer.z > 6.2) {
      world.exitSantaHall();
      camState.initialized = false;
      strips.hideSpeech();
    } else {
      askSantaAboutCamp();
    }
  } else if (world.activeBunker) {
    world.exitBunker();
    camState.initialized = false;
    strips.hideSpeech();
  }
}

function bindTouch() {
  const pad = document.getElementById('touch-pad');
  const knob = document.getElementById('touch-knob');
  const btnMenu = document.getElementById('touch-menu');
  const btnAct = document.getElementById('touch-act');
  const btnBurst = document.getElementById('touch-burst');
  const btnJump = document.getElementById('touch-jump');
  const btnSkis = document.getElementById('touch-skis');
  const btnCtx = document.getElementById('touch-ctx');

  // Switch cleanly into touch-prompt mode on first touch pointer event!
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') strips.setTouchMode(true);
  }, { passive: true });

  pad.addEventListener('pointerdown', e => {
    touch.padId = e.pointerId;
    const r = pad.getBoundingClientRect();
    touch.padOriginX = r.left + r.width / 2;
    touch.padOriginY = r.top + r.height / 2;
    pad.setPointerCapture(e.pointerId);
    updatePad(e.clientX, e.clientY);
  });
  pad.addEventListener('pointermove', e => { if (e.pointerId === touch.padId) updatePad(e.clientX, e.clientY); });
  const endPad = e => {
    if (e.pointerId !== touch.padId) return;
    touch.padId = null; touch.steer = 0; touch.throttle = 0;
    knob.style.transform = 'translate(-50%, -50%)';
  };
  pad.addEventListener('pointerup', endPad);
  pad.addEventListener('pointercancel', endPad);

  function updatePad(cx, cy) {
    const maxR = 44;
    const dx = clamp((cx - touch.padOriginX) / maxR, -1, 1);
    const dy = clamp((cy - touch.padOriginY) / maxR, -1, 1);
    touch.steer = -dx; touch.throttle = -dy;
    knob.style.transform = `translate(calc(-50% + ${dx * 28}px), calc(-50% + ${dy * 28}px))`;
  }

  btnMenu?.addEventListener('click', e => {
    e.preventDefault();
    if (strips.isSettingsOpen()) { strips.setSettingsOpen(false); strips.setMenuOpen(true); }
    else if (strips.isMapOpen()) strips.setMapOpen(false);
    else if (strips.isPackOpen()) strips.setPackOpen(false);
    else strips.setMenuOpen(!strips.isMenuOpen());
  });
  btnAct.addEventListener('pointerdown', e => { e.preventDefault(); handleActionKey(); });
  btnBurst.addEventListener('pointerdown', e => { e.preventDefault(); touch.burst = true; });
  const endBurst = () => { touch.burst = false; };
  btnBurst.addEventListener('pointerup', endBurst);
  btnBurst.addEventListener('pointercancel', endBurst);

  btnJump?.addEventListener('pointerdown', e => { e.preventDefault(); touch.jump = true; });
  const endJump = () => { touch.jump = false; };
  btnJump?.addEventListener('pointerup', endJump);
  btnJump?.addEventListener('pointercancel', endJump);

  // Part 4 & 10: Tap Skis (<0.25 s) swaps sleigh/skis; HOLD Skis launches into flight!
  btnSkis?.addEventListener('pointerdown', e => { e.preventDefault(); touch.holdF = true; });
  const endSkis = () => { touch.holdF = false; };
  btnSkis?.addEventListener('pointerup', endSkis);
  btnSkis?.addEventListener('pointercancel', endSkis);

  btnCtx?.addEventListener('pointerdown', e => { e.preventDefault(); handleContextSecondary(); });

  // Tap map or speech strip to close/advance cleanly on touch without needing Esc!
  document.getElementById('strip-map')?.addEventListener('click', () => {
    if (strips.isMapOpen()) strips.setMapOpen(false);
  });
  document.getElementById('strip-pack')?.addEventListener('click', e => {
    const row = e.target.closest?.('.pack-row');
    if (row) {
      const id = row.dataset.item;
      if (id && eatItem(rules, id)) {
        player.burstFuel = 1.0;
        strips.setPackOpen(false);
        strips.showSpeech('Hot Broth', 'Warmth floods your gloves; the dogs surge with fresh wind.', 3.2);
        persist();
      } else if (id && dropItem(rules, id, 1) > 0) {
        playStrike(false);
        persist();
        strips.setPackOpen(true, rules);
      }
    } else if (e.target.closest?.('h2')) {
      strips.setPackOpen(false);
    }
  });

  const pointers = new Map();
  canvas.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      touch.camId = e.pointerId; touch.camLastX = e.clientX; touch.camLastY = e.clientY; touch.camActive = true;
    } else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      touch.pinchDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      if (touch.pinchDist) camState.userZoom = clamp(camState.userZoom * (touch.pinchDist / Math.max(20, d)), 0.55, 1.9);
      touch.pinchDist = d;
    } else if (e.pointerId === touch.camId) {
      camState.userYaw -= (e.clientX - touch.camLastX) * 0.006;
      camState.userPitch = clamp(camState.userPitch + (e.clientY - touch.camLastY) * 0.004, -0.28, 1.05);
      camState.idleTime = 0;
      touch.camLastX = e.clientX; touch.camLastY = e.clientY;
    }
  });
  const endCam = e => {
    pointers.delete(e.pointerId);
    if (e.pointerId === touch.camId) { touch.camId = null; touch.camActive = false; }
    if (pointers.size < 2) touch.pinchDist = null;
  };
  canvas.addEventListener('pointerup', endCam);
  canvas.addEventListener('pointercancel', endCam);
}

bindKeyboard();
bindTouch();

let W = 0, H = 0, q = 1.0;
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cap = Math.min(1, 1920 / Math.max(1, vw * dpr));
  const w = Math.max(2, Math.round(vw * dpr * cap * q / 2) * 2);
  const hPx = Math.max(2, Math.round(vh * dpr * cap * q / 2) * 2);
  if (w !== W || hPx !== H) { W = w; H = hPx; renderer.setSize(W, H, false); }
}
window.addEventListener('resize', resize);
resize();

let avgMs = 16.6, slowTicks = 0, frameCount = 0;
let lastCalls = 0, lastTris = 0, maxPauseMs = 0;
let lastNow = performance.now();
let acc = 0, noticeTick = 0, townSoundTick = 0, shiftBellTick = 0;
let lastFlightZone = 'ground';
let lastBarkTimer = 0;
let lastLandingBurst = 0;
let timeScale = 1;
let launchFreeze = false;

function readPlayerInput() {
  const throttle = (held.has('w') || held.has('arrowup') ? 1 : 0)
                 - (held.has('s') || held.has('arrowdown') ? 1 : 0)
                 + touch.throttle;
  const steer = (held.has('a') || held.has('arrowleft') ? 1 : 0)
              - (held.has('d') || held.has('arrowright') ? 1 : 0)
              + touch.steer;
  const input = {
    throttle: clamp(throttle, -1, 1),
    steer: clamp(steer, -1, 1),
    // Part 2: Space jumps on sleigh, skis, and foot; Space still brakes while flying; S brakes on sleigh!
    jump: held.has(' ') || touch.jump,
    brake: (player.mode === 'flying' && held.has(' ')) || touch.brake,
    burst: held.has('shift') || touch.burst,
    pat: patPressed,
  };
  patPressed = false;
  return input;
}

function readCameraControls() {
  return {
    camUp: held.has('i'), camDown: held.has('k'),
    camLeft: held.has('j'), camRight: held.has('l'),
    zoomIn: held.has('u'), zoomOut: held.has('o'),
    touchCamActive: touch.camActive,
  };
}

function stepAutoGather(dt) {
  // When Watch Me Play passes Tally Woods and Timber < Level 3, pause briefly and split pine cleanly!
  const nearWoods = Math.hypot(player.x - PLACES.tallyWoods.x, player.z - PLACES.tallyWoods.z) < 28;
  if (nearWoods && tradeLevel(rules, 'timber') < 3) {
    auto.gatherMode = true;
    auto.gatherTimer += dt;
    if (auto.gatherTimer >= 3.5) {
      auto.gatherTimer = 0;
      performGather(rules, 'timber', true);
      flushLevelUps();
    }
    return true;
  }
  auto.gatherMode = false;
  return false;
}

function tick(now) {
  world.precompile(renderer);
requestAnimationFrame(tick);
  const gap = now - lastNow;
  lastNow = now;
  if (document.hidden) return;
  if (frameCount > 12 && gap < 500 && gap > maxPauseMs) maxPauseMs = gap;

  const dt = Math.min(0.05, gap / 1000);
  const simDt = Math.min(0.25, dt * timeScale);
  const paused = launchFreeze || strips.isMenuOpen() || strips.isSettingsOpen() || strips.isMapOpen() || strips.isPackOpen();

  if (!paused) {
    acc += simDt;
    while (acc >= DT) {
      const prevDist = player.distance;
      const prevJumps = player.jumpsCleared;
      const prevDrift = player.driftBoost;

      let inp;
      player.gateOpen = !!rules.gateUnlocked;
      let showcaseFDown = false;
      if (auto.active && auto.showcase) {
        const sc = stepShowcase(auto, player, launch, world.trees, DT, makeShowcaseHooks());
        inp = sc.input || { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
        showcaseFDown = !!sc.fDown;
      } else if (world.inSantaHall) {
        // Nothing in Santa's hall moves faster than Santa's 1.30 m/s walk! Thumb pad ALSO moves cleanly here!
        const mvX = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0) - touch.steer;
        const mvZ = (held.has('s') || held.has('arrowdown') ? 1 : 0) - (held.has('w') || held.has('arrowup') ? 1 : 0) - touch.throttle;
        const mag = Math.hypot(mvX, mvZ);
        const ip = world.interiorPlayer;
        if (mag > 0.08) {
          const s = Math.min(1, mag);
          ip.x = clamp(ip.x + (mvX / mag) * HALL_SPEEDS.playerWalk * s * DT, -11.8, 10.5);
          ip.z = clamp(ip.z + (mvZ / mag) * HALL_SPEEDS.playerWalk * s * DT, -1.6, 7.2);
        }
        // Unhurried automatic ~4-minute tour progression when standing calmly with him
        const tour = world.santaHall.tour;
        const beat = HALL_TOUR[tour.step];
        if (beat && tour.pauseElapsed >= beat.pauseSec && tour.step < HALL_TOUR.length - 1) {
          tour.step++;
          tour.pauseElapsed = 0;
          presentSantaBeat(tour.step);
        }
        inp = { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
      } else if (world.activeBunker) {
        const mvX = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0) - touch.steer;
        const mvZ = (held.has('s') || held.has('arrowdown') ? 1 : 0) - (held.has('w') || held.has('arrowup') ? 1 : 0) - touch.throttle;
        const ip = world.interiorPlayer;
        ip.x += clamp(mvX, -1, 1) * 2.8 * DT;
        ip.z += clamp(mvZ, -1, 1) * 2.8 * DT;
        const r = Math.hypot(ip.x, ip.z);
        if (r > 4.9) { ip.x = (ip.x / r) * 4.9; ip.z = (ip.z / r) * 4.9; }
        inp = { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
      } else if (world.town.cursor.active) {
        // W A S D AND the thumb pad move the build ghost across the settlement snow!
        const mvX = (held.has('a') || held.has('arrowleft') ? 1 : 0) - (held.has('d') || held.has('arrowright') ? 1 : 0) + touch.steer;
        const mvZ = (held.has('w') || held.has('arrowup') ? 1 : 0) - (held.has('s') || held.has('arrowdown') ? 1 : 0) + touch.throttle;
        world.town.moveCursor(clamp(mvX, -1, 1), clamp(mvZ, -1, 1), held.has('shift') || touch.burst, DT, rules);
        inp = { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
      } else if (strips.isGathering()) {
        inp = { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
      } else if (auto.active) {
        if (stepAutoGather(DT)) inp = { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
        else inp = stepAuto(auto, player, world.trees, DT);
      } else {
        inp = readPlayerInput();
      }

      const launchAllowed = !world.inSantaHall && !world.activeBunker && !world.town.cursor.active
        && !strips.isGathering() && (!auto.active || auto.showcase) && player.mode !== 'flying' && player.mode !== 'terrace';
      const launchRes = stepLaunch(launch, player, {
        fDown: held.has('f') || touch.holdF || showcaseFDown,
        allowed: launchAllowed,
        steerIn: (held.has('a') || held.has('arrowleft') ? 1 : 0) - (held.has('d') || held.has('arrowright') ? 1 : 0) + touch.steer,
        trees: world.trees,
        obstacles: worldObstacles,
        dt: DT,
      });
      if (launchRes.swapNow) {
        auto.active = false;
        swapMode(player);
      }
      if (launchRes.bellNow) {
        playBreakBell();
      }
      if (launchRes.launchNow) {
        rules.launchCount = launch.launchCount;
        rules.sawHoldFHint = true;
        persist();
      }
      // Show the one-time "Hold F" hint briefly between 4..9 s on a brand-new save, then mark seen forever!
      if (!rules.sawHoldFHint && player.mode === 'sleigh' && !auto.active && player.runTime > 4.0) {
        holdFHintTimer += DT;
        if (holdFHintTimer > 5.0) { rules.sawHoldFHint = true; persist(); }
      }

      const perks = getTradeBonuses(rules);
      if (launchRes.active) {
        inp = launchRes.autoInput;
        if (!launchRes.inBreakAir) stepPlayer(player, inp, world.trees, DT, worldObstacles, perks);
      } else if (!world.inSantaHall && !world.activeBunker && !world.town.cursor.active) {
        stepPlayer(player, inp, world.trees, DT, worldObstacles, perks);
      }
      if (world.inSantaHall && auto.active && auto.showcase) {
        const tour = world.santaHall.tour;
        const beat = HALL_TOUR[tour.step];
        if (beat && Math.abs(beat.targetX - tour.x) < 0.08 && tour.pauseElapsed >= 5.0 && tour.step < HALL_TOUR.length - 1) {
          tour.step++; tour.pauseElapsed = 0;
        }
      }

      // If the player walks away from the noticeboard offer, close it silently without comment!
      if (strips.hasBoardOffer() && !world.town.nearNoticeboard(player)) {
        strips.clearBoardOffer();
        strips.hideSpeech();
      }

      const dMove = Math.max(0, player.distance - prevDist);
      const justJumped = player.jumpsCleared > prevJumps;
      const justDrifted = player.driftBoost > prevDrift;
      recordTravelProgress(rules, player, dMove, justJumped, justDrifted, DT);
      const errEvents = updateErrandsProgress(rules, player, DT);
      for (const ev of errEvents) {
        if (ev.kind === 'done') playLowBell();
        else if (ev.kind === 'step') playBark(1.08);
        strips.showSpeech(ev.title, ev.line, 4.4);
        persist();
      }

      // Silent Noticing increment when pausing by the camp ridge or wall, or flying behind the Colossus!
      if ((player.mode === 'flying' || player.mode === 'terrace') && !rules.sawStatueBack) {
        const dStat = Math.hypot(player.x - CLOUD_DECK.cityX, player.z - CLOUD_DECK.cityZ);
        if (player.z > CLOUD_DECK.cityZ + 12 && dStat < 95 && player.y > CLOUD_DECK.topY) {
          rules.sawStatueBack = true;
          addNoticing(rules, 2);
          persist();
        }
      } else if (player.speed < 2.0 && player.mode !== 'flying' && player.mode !== 'terrace') {
        const nearCamp = Math.hypot(player.x - PLACES.camp.x, player.z - PLACES.camp.z) < 90;
        const nearWall = player.z > VALLEY.gateZ - 85;
        if (nearCamp || nearWall) {
          noticeTick += DT;
          if (noticeTick > 5.0) { noticeTick = 0; addNoticing(rules, 1); }
        }
      }

      // Altitude-driven weather in flight: long climb through Storm, then roller wipe into sunlit silence above clouds!
      if (player.mode === 'flying') {
        const zone = player.y >= CLOUD_DECK.topY ? 'clouds' : (player.y >= CLOUD_DECK.bottomY ? 'storm' : 'ground');
        if (zone !== lastFlightZone) {
          lastFlightZone = zone;
          if (zone === 'storm' && rules.currentMood !== 'storm') {
            rules.currentMood = 'storm';
            switchMood('storm');
          } else if (zone === 'clouds') {
            rules.currentMood = 'day';
            // Part 7: hard crisp cut from the dark of the storm into silence, sunlight, and gold!
            switchMood('day', true);
            playCityBell(0.9);
          } else if (zone === 'ground' && rules.currentMood === 'storm' && !rules.weatherOverride) {
            rules.currentMood = 'day';
            switchMood('day');
          }
        }
      } else if (player.mode === 'terrace' || world.inSantaHall) {
        lastFlightZone = 'clouds';
        if (rules.currentMood !== 'day') { rules.currentMood = 'day'; world.applyMood('day'); }
      } else {
        lastFlightZone = 'ground';
        const changedMood = advanceClock(rules, DT);
        if (changedMood) {
          switchMood(changedMood);
          // Surprise #4: At dusk, the distant Sky City shift-change bell echoes faintly down in the valley!
          if (changedMood === 'night') {
            playCityBell(0.32);
            if (rules.gateUnlocked && !rules.reindeerArrived) {
              rules.reindeerArrived = true;
              persist();
            }
          }
        }
      }
      acc -= DT;
    }

    if (player.barkTimer > lastBarkTimer + 0.05 && player.mode === 'sleigh') {
      playBark(0.96 + (frameCount % 3) * 0.06);
    }
    lastBarkTimer = player.barkTimer;
    if (player.landingBurst > lastLandingBurst + 0.25 && player.grounded) {
      playLandingThud(player.landingClean > 0.5);
    }
    lastLandingBurst = player.landingBurst;

    flushLevelUps();
    if (frameCount % 12 === 0) revealMap(rules, player.x, player.z, 205);
    if (player.finished && (rules.bestRunTime === null || player.finishTime < rules.bestRunTime)) {
      rules.bestRunTime = player.finishTime;
      persist();
    }
  }

  // Subtle workshop hammering in settlement & shift-change city bell above the clouds
  if (!paused && (player.mode === 'terrace' || (player.mode === 'flying' && player.y >= CLOUD_DECK.topY))) {
    shiftBellTick += dt;
    if (shiftBellTick > 36) { shiftBellTick = 0; playCityBell(0.85); }
  } else if (!paused && Math.hypot(player.x - TOWN_CENTER.x, player.z - TOWN_CENTER.z) < 42) {
    townSoundTick += dt;
    if (townSoundTick > 2.4) {
      townSoundTick = 0;
      if (world.town.hasWorkshop()) playHammer();
    }
  }

  // Update full procedural Web Audio soundscape (runners, wind, husky panting, low choir -> machinery)
  const dCamp = Math.hypot(player.x - PLACES.camp.x, player.z - PLACES.camp.z);
  const dCity = Math.hypot(player.x - CLOUD_DECK.cityX, player.z - CLOUD_DECK.cityZ);
  const nearCamp = (player.mode === 'flying' || player.mode === 'terrace' || world.inside) ? 0 : clamp(1 - dCamp / 130, 0, 1);
  const nearSkyCity = (player.mode === 'terrace' || (player.mode === 'flying' && player.y >= CLOUD_DECK.topY - 25))
    ? clamp(1 - dCity / 220, 0.25, 1) : 0;
  const behindStatue = (player.mode === 'flying' || player.mode === 'terrace') && player.z > CLOUD_DECK.cityZ + 6 && dCity < 110 ? 0.85 : 0;
  const nearClosedDoor = world.inSantaHall ? clamp(1 - Math.abs(world.santaHall.tour.x - HALL_LANDMARKS.sideDoorX) / 4.0, 0, 1) : 0;
  const machineryReveal = Math.max(nearCamp, behindStatue, nearClosedDoor * 0.9);
  updateSoundscape({
    speed: paused ? 0 : player.speed,
    lateralSpeed: player.lateralSpeed,
    grounded: player.grounded,
    mode: player.mode,
    mood: rules.currentMood,
    altitude: player.y,
    aboveClouds: player.y >= CLOUD_DECK.topY || player.mode === 'terrace',
    inside: world.inside,
    inSantaHall: world.inSantaHall,
    nearCamp,
    nearSkyCity,
    machineryReveal,
    launch,
    inRiver: player.riverBlend || 0,
    dt,
  });

  const nearNeighbour = (world.activeBunker || world.inSantaHall || player.mode === 'flying' || player.mode === 'terrace') ? null : world.people.nearest(player, NEIGHBOUR_TALK_RADIUS);
  const nearWorker = (world.activeBunker || world.inSantaHall || player.mode === 'flying' || player.mode === 'terrace') ? null : world.people.nearestWorker(player, 7.5);
  const nearBunker = (world.activeBunker || world.inSantaHall || player.mode === 'flying' || player.mode === 'terrace') ? null : world.nearestBunker(player, 13.5);
  const nearReindeer = !world.activeBunker && !world.inSantaHall && (rules.reindeerArrived || rules.gateUnlocked)
    && player.mode !== 'flying' && player.mode !== 'terrace'
    && Math.hypot(player.x - CLOUD_DECK.reindeerSpot.x, player.z - CLOUD_DECK.reindeerSpot.z) < 11.5;
  const nearHallDoor = !world.inSantaHall && world.nearHallDoor(player);
  const nearMailbox = !world.activeBunker && !world.inSantaHall && world.nearMailbox(player);
  const activeSpeaker = strips.getSpeaker();
  updateCamera(world.camera, camState, player, readCameraControls(), dt, {
    reducedMotion: rules.reducedMotion,
    speaker: activeSpeaker,
    insideBunker: world.activeBunker,
    bunkerSpeaking: !!(world.activeBunker && (strips.isSpeechOpen() || strips.hasErrandOffer())),
    bunkerHeadY: world.bunkerHostHeadY,
    insideSantaHall: world.inSantaHall,
    santaX: world.santaHall.tour.x,
    interiorPlayer: world.interiorPlayer,
    buildCursor: world.town.cursor.active ? { ...world.town.cursor, center: TOWN_CENTER } : null,
    mapOpen: strips.isMapOpen(),
    obstacles: worldObstacles,
    trees: world.trees,
    launchCam: computeLaunchCamera(launch, rules.reducedMotion),
  });
  world.sync(player, player.t, rules.reducedMotion, rules, dt, launch, world.activeBunker ? (strips.isSpeechOpen() || strips.hasErrandOffer()) : activeSpeaker);
  strips.update(player, auto, rules, dt, {
    printModeLabel: currentPrintMode(rules).label,
    mapView: { panX: camState.mapPanX, panY: camState.mapPanY, zoom: camState.mapZoom },
    showHoldFHint: !rules.sawHoldFHint && holdFHintTimer > 0 && holdFHintTimer <= 5.0,
    launchActive: launch.phase === 'summon' || launch.phase === 'charging' || launch.phase === 'committed',
    nearNeighbour,
    nearWorker,
    nearBunker,
    nearReindeer,
    nearHallDoor,
    nearMailbox,
    insideBunker: world.activeBunker,
    inSantaHall: world.inSantaHall,
    interiorPlayer: world.interiorPlayer,
    nearNoticeboard: !world.activeBunker && !world.inSantaHall && player.mode !== 'flying' && player.mode !== 'terrace' && world.town.nearNoticeboard(player),
    buildCursor: world.town.cursor,
    onGatherFinish: finishGather,
  });

  resize();
  frameCount++;
  renderer.shadowMap.needsUpdate = !isPhone() || (frameCount % 2 === 0);

  renderer.info.reset();
  painter.draw(world, world.style, [0, 0, W, H], rules.reducedMotion ? 0 : player.t);
  lastCalls = renderer.info.render.calls;
  lastTris = renderer.info.render.triangles;

  if (gap > 0 && gap < 300) {
    avgMs = avgMs * 0.94 + gap * 0.06;
    if (++slowTicks > 90 && avgMs > 34 && q > 0.6) {
      q = Math.max(0.6, +(q - 0.1).toFixed(2));
      slowTicks = 0;
      avgMs = 20;
    }
  }
}

window.pf = {
  get fps() { return Math.round(1000 / Math.max(1, avgMs)); },
  get calls() { return lastCalls; },
  get tris() { return lastTris; },
  get q() { return q; },
  get maxPauseMs() { return Math.round(maxPauseMs); },
  get errors() { return errors.length; },
  get errorList() { return [...errors]; },
  get state() {
    const levels = {};
    for (const k of Object.keys(rules.xp)) levels[k] = tradeLevel(rules, k);
    return {
      milestone: 8,
      mode: player.mode,
      mood: rules.currentMood,
      dayNumber: rules.dayNumber,
      x: +player.x.toFixed(2),
      y: +player.y.toFixed(2),
      z: +player.z.toFixed(2),
      altitude: +player.y.toFixed(1),
      speed: +player.speed.toFixed(2),
      grounded: player.grounded,
      flightClimbTime: +(player.flightClimbTime || 0).toFixed(2),
      brokeCloudsAt: player.brokeCloudsAt ?? null,
      reindeerArrived: rules.reindeerArrived,
      sawStatueBack: rules.sawStatueBack,
      inSantaHall: world.inSantaHall,
      santaX: +world.santaHall.tour.x.toFixed(2),
      santaSpeed: +world.santaHall.tour.speed.toFixed(2),
      santaTourStep: world.santaHall.tour.step,
      santaGiftReceived: rules.santaGiftReceived,
      santaCampAsked: rules.santaCampAsked,
      runTime: +player.runTime.toFixed(2),
      finished: player.finished,
      finishTime: player.finishTime,
      jumpsCleared: player.jumpsCleared,
      auto: auto.active,
      autoStage: auto.stage,
      autoCycles: auto.cycles,
      autoLabel: auto.label,
      mapOpen: strips.isMapOpen(),
      packOpen: strips.isPackOpen(),
      settingsOpen: strips.isSettingsOpen(),
      buildOpen: world.town.cursor.active,
      buildValid: world.town.cursor.valid,
      insideBunker: world.activeBunker?.id || null,
      buildings: rules.settlement.buildings.length,
      townLamps: townLitLamps(rules),
      campLamps: campLitLamps(rules),
      handsAccepted: rules.settlement.handsAccepted,
      errandsDone: rules.errands.done.length,
      errandsActive: [...rules.errands.active],
      errandsDeclined: [...rules.errands.declined],
      gateUnlocked: rules.gateUnlocked,
      pack: { ...rules.pack },
      levels,
      finds: rules.discoveredFinds.size,
      camYaw: +camState.userYaw.toFixed(3),
      camPitch: +camState.userPitch.toFixed(3),
      camZoom: +camState.userZoom.toFixed(3),
      camRoll: +camState.curRoll.toFixed(4),
      lines: painter.lines,
      reducedMotion: rules.reducedMotion,
      textSize: currentTextSize(rules).id,
      soundOn: rules.soundOn !== false,
      timeScale,
      launchPhase: launch.phase,
      launchBeat: launch.beat,
      launchCharge: +launch.charge.toFixed(3),
      wake: +launch.wake.toFixed(3),
      inRiver: player.inRiver || null,
      cloudSkim: !!player.cloudSkim,
      interiorX: +(world.interiorPlayer.x || 0).toFixed(2),
      interiorZ: +(world.interiorPlayer.z || 0).toFixed(2),
      cursorX: +(world.town.cursor.x || 0).toFixed(2),
      cursorZ: +(world.town.cursor.z || 0).toFixed(2),
      cursorRot: +(world.town.cursor.ry ?? 0).toFixed(2),
      touchMode: strips.isTouchMode(),
    };
  },
  setTouchMode(on) {
    strips.setTouchMode(!!on);
    return strips.isTouchMode();
  },
  driverInFrame() {
    world.camera.updateMatrixWorld();
    const pts = [
      [player.x, player.y + 0.05, player.z],
      [player.x, player.y + 1.0, player.z],
      [player.x, player.y + 1.85, player.z],
      [player.x - 0.36, player.y + 1.2, player.z],
      [player.x + 0.36, player.y + 1.2, player.z],
    ];
    const proj = pts.map(([x, y, z]) => {
      const v = new THREE.Vector3(x, y, z).project(world.camera);
      return { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3) };
    });
    return {
      inView: proj.every(v => v.x > -0.96 && v.x < 0.96 && v.y > -0.96 && v.y < 0.96 && v.z < 1),
      proj,
    };
  },
  goBunker(i = 0) {
    const r = RESIDENTS[i] || RESIDENTS[0];
    if (player.mode === 'flying' || player.mode === 'terrace') player.mode = 'sleigh';
    player.x = r.bunker.x; player.z = r.bunker.z - 8.0; player.y = h(player.x, player.z);
    player.vx = 0; player.vy = 0; player.vz = 0; player.speed = 0; player.grounded = true;
    player.sleigh.x = player.x; player.sleigh.z = player.z; player.sleigh.y = player.y;
    world.prewarmAround(player.x, player.z);
    camState.initialized = false;
    return r.id;
  },
  setLaunchBeat(tEff, freeze = false) {
    // Diagnostic helper for inspecting & screenshotting each launch beat at its exact millisecond
    if (tEff === null) { launchFreeze = false; held.delete('f'); resetLaunch(launch); return null; }
    launchFreeze = !!freeze;
    if (player.mode !== 'sleigh') mountSleigh(player);
    held.add('f');
    launch.phase = tEff >= 4.0 ? 'committed' : 'charging';
    launch.duration = 5.5;
    launch.elapsed = clamp(tEff, 0, 5.45);
    launch.fHeld = true;
    launch.ribbonTime = tEff < 3.6 ? tEff : (tEff < 4.0 ? 3.6 : tEff - 0.4);
    if (tEff >= 4.70) {
      launch.bellRang = true;
      if (!launch.breakOrigin) {
        launch.breakOrigin = { x: player.x, y: h(player.x, player.z), z: player.z, yaw: player.yaw };
      }
      const airDt = clamp(tEff - 4.70, 0.05, 0.78);
      const angle40 = 40 * (Math.PI / 180);
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      player.grounded = false;
      player.speed = 48;
      player.pitch = -angle40 * 0.65;
      player.x = launch.breakOrigin.x + fx * 48 * Math.cos(angle40) * airDt;
      player.z = launch.breakOrigin.z + fz * 48 * Math.cos(angle40) * airDt;
      player.y = launch.breakOrigin.y + 48 * Math.sin(angle40) * airDt;
    } else {
      launch.bellRang = false;
      launch.breakOrigin = null;
      player.grounded = true;
      player.y = h(player.x, player.z);
      player.speed = tEff < 1.2 ? 16 : 46;
    }
    stepLaunch(launch, player, { fDown: true, allowed: true, trees: world.trees, obstacles: worldObstacles, dt: 0.0001 });
    camState.initialized = false;
    return { beat: launch.beat, charge: launch.charge, wake: launch.wake, frost: launch.frostAmt };
  },
  setTimeScale(s) {
    timeScale = clamp(Number(s) || 1, 1, 8);
    return timeScale;
  },
  setReducedMotion(on) {
    rules.reducedMotion = !!on;
    persist();
    return rules.reducedMotion;
  },
  enterBunker(id) {
    const r = RESIDENTS.find(x => x.id === id) || RESIDENTS[0];
    world.enterBunker(r);
    camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
    strips.showSpeech(r.name, r.greet, 5.5);
    return r.id;
  },
  talkTo(id) {
    // Open a real conversation with any of the 11 characters (bunker resident, camp worker, or neighbour)
    const res = RESIDENTS.find(x => x.id === id);
    if (res) {
      world.enterBunker(res);
      camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
      strips.showSpeech(res.name, res.greet, 9.0);
      return res.name;
    }
    world.exitBunker();
    world.exitSantaHall();
    const w = world.people.workers.find(x => x.data.id === id);
    const a = world.people.actors.find(x => x.data.id === id);
    const entry = w || a;
    if (!entry) return null;
    player.mode = 'foot';
    player.x = entry.data.x + 2.8;
    player.z = entry.data.z - 2.4;
    player.y = h(player.x, player.z);
    player.vx = 0; player.vz = 0; player.speed = 0;
    world.prewarmAround(entry.data.x, entry.data.z);
    camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
    const label = entry.data.realName || entry.data.name;
    strips.showSpeech(label, entry.data.greet || entry.data.line || 'Evening.', 9.0, entry.data);
    return label;
  },
  enterSantaHall(quiet = false) {
    auto.active = false;
    world.enterSantaHall(true);
    rules.santaVisited = true;
    rules.currentMood = 'day';
    camState.userYaw = 0; camState.userPitch = 0; camState.userZoom = 1; camState.initialized = false;
    if (!quiet) presentSantaBeat(0);
    else strips.hideSpeech();
    return true;
  },
  unlockGate() {
    rules.gateUnlocked = true;
    rules.reindeerArrived = true;
    persist();
    return true;
  },
  fly(opts = {}) {
    rules.reindeerArrived = true;
    auto.active = false;
    if (opts.above) {
      startFlying(player, {
        x: opts.x ?? -34,
        y: opts.y ?? 334,
        z: opts.z ?? 526,
        yaw: opts.yaw ?? 0.34,
      });
      launch.wake = 1.0;
      rules.currentMood = 'day';
      world.applyMood('day');
      lastFlightZone = 'clouds';
    } else if (opts.x !== undefined || opts.y !== undefined || opts.z !== undefined) {
      startFlying(player, opts);
      lastFlightZone = player.y >= CLOUD_DECK.topY ? 'clouds' : (player.y >= CLOUD_DECK.bottomY ? 'storm' : 'ground');
      const m = lastFlightZone === 'storm' ? 'storm' : 'day';
      rules.currentMood = m;
      world.applyMood(m);
    } else {
      startFlying(player, { x: CLOUD_DECK.reindeerSpot.x, z: CLOUD_DECK.reindeerSpot.z });
      lastFlightZone = 'ground';
    }
    camState.initialized = false;
    return { x: player.x, y: player.y, z: player.z, mode: player.mode };
  },
  give(item, qty = 10) {
    // Helper for inspecting/testing later stages without grinding
    rules.pack[item] = (rules.pack[item] || 0) + qty;
    return rules.pack[item];
  },
  go(place) {
    const p = PLACES[place];
    if (!p) return false;
    if (place === 'skyCity') {
      rules.reindeerArrived = true;
      player.mode = 'terrace';
      player.x = CLOUD_DECK.cityX;
      player.y = CLOUD_DECK.cityY + 0.1;
      player.z = CLOUD_DECK.cityZ - 19.5;
      player.yaw = 0; player.vx = 0; player.vy = 0; player.vz = 0; player.speed = 0;
      player.pitch = 0; player.roll = 0; player.grounded = true;
      rules.currentMood = 'day';
      world.applyMood('day');
      lastFlightZone = 'clouds';
      camState.initialized = false;
      return true;
    }
    if (player.mode === 'flying' || player.mode === 'terrace') player.mode = 'sleigh';
    player.x = p.x; player.z = p.z; player.y = h(p.x, p.z);
    player.vx = 0; player.vy = 0; player.vz = 0; player.speed = 0; player.grounded = true;
    player.yaw = place === 'lowPass' ? Math.atan2(runX(10) - p.x, 10) : 0;
    player.dogYaw = player.yaw;
    player.sleigh.x = p.x; player.sleigh.z = p.z; player.sleigh.y = player.y;
    player.sleigh.yaw = player.yaw; player.sleigh.dogYaw = player.yaw;
    world.prewarmAround(p.x, p.z);
    revealMap(rules, p.x, p.z, 175);
    camState.initialized = false;
    return true;
  },
  driveTo(place) {
    if (!PLACES[place]) return false;
    let near = 'lowPass', best = 1e9;
    for (const p of Object.values(PLACES)) {
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < best) { best = d; near = p.id; }
    }
    auto.targetPlace = place;
    startAutoTour(auto, player, buildPlaceRoute(near, place));
    return true;
  },
  saveJson() {
    return JSON.stringify(serializeSave(rules, player));
  },
  time(kind, opts = {}) {
    if (kind === 'auto') { rules.weatherOverride = null; return rules.currentMood; }
    if (!['day', 'night', 'storm'].includes(kind)) return rules.currentMood;
    rules.weatherOverride = kind;
    rules.currentMood = kind;
    switchMood(kind, !!opts.instant);
    return kind;
  },
  placeAt(x, z, yaw = 0, mode = 'foot', camPitch = 0) {
    world.exitBunker();
    world.exitSantaHall();
    player.mode = mode;
    player.x = x; player.z = z; player.y = h(x, z);
    player.yaw = yaw; player.dogYaw = yaw;
    player.vx = 0; player.vy = 0; player.vz = 0; player.speed = 0; player.grounded = true;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    if (mode === 'sleigh') {
      player.sleigh.x = x; player.sleigh.z = z; player.sleigh.y = player.y;
      player.sleigh.yaw = yaw; player.sleigh.dogYaw = yaw;
    } else {
      player.sleigh.x = x + 12; player.sleigh.z = z - 12; player.sleigh.y = h(x + 12, z - 12);
    }
    for (const d of player.dogs) {
      const fwd = 3.4 + d.row * 1.75;
      d.x = player.sleigh.x + fx * fwd + rx * d.side * 0.62;
      d.z = player.sleigh.z + fz * fwd + rz * d.side * 0.62;
      d.y = h(d.x, d.z);
      d.yaw = yaw;
    }
    world.prewarmAround(x, z);
    camState.userYaw = 0; camState.userPitch = camPitch; camState.userZoom = 1; camState.initialized = false;
    return { x, y: player.y, z };
  },
  buildSettlement(targetCount = 9) {
    const supplies = ['timber', 'ice', 'rope', 'char', 'broth', 'carving', 'coal'];
    for (const s of supplies) rules.pack[s] = Math.max(rules.pack[s] || 0, 50);
    while (rules.settlement.buildings.length < targetCount) {
      if (!world.town.openBuildMode(rules)) break;
      const res = placeSettlementBuilding(rules, world.town.cursor.x, world.town.cursor.z, world.town.cursor.ry);
      if (!res.ok) break;
      world.town.addBuiltVisual(res.building, true);
    }
    world.town.closeBuildMode();
    worldObstacles = buildSolidObstacles(rules.settlement.buildings);
    return { built: rules.settlement.buildings.length, townLamps: townLitLamps(rules), campLamps: campLitLamps(rules) };
  },
};

world.precompile(renderer);
requestAnimationFrame(tick);
