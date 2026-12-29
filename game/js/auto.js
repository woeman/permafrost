// "Watch me play" (P) — drives cleanly down the Long Run and across the entire valley route network.
// Deterministic (no Math.random()). Keeps computeAutoInput() exact for Milestone 1 run tests.

import { clamp } from '../../art-direction/js/kit.js';
import { runX, ROUTES, PLACES, CLOUD_DECK, BUNKERS, SKI_DESCENTS, h } from './land.js';
import { WIND_RIVERS, SKY_CLOUDS } from './wind.js';
import { wrapAngle, mountSleigh, startFlying, landFromFlight, resetRun } from './travel.js';

// Connected full-valley grand tour visiting every named place along the lamp-lit roads:
// Low Pass -> Long Run -> Gate -> Bunker Row -> Tally Woods -> Mid -> Settlement -> Kettle Lake -> Low Pass -> Settlement -> North Spur -> Gate
function buildGrandTourWaypoints() {
  const rev = arr => [...arr].reverse();
  const tour = [
    ...ROUTES.longRun,                       // Low Pass -> Gate (900 m downhill!)
    ...rev(ROUTES.westLoop),                 // Gate -> Bunker Row -> Tally Woods -> Mid Long Run
    [runX(380), 380],
    [runX(430), 430],
    ...ROUTES.eastLoop,                      // Mid Long Run -> Your Settlement -> Kettle Lake -> Low Pass
  ];
  // Deduplicate very close consecutive points
  const clean = [];
  for (const pt of tour) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 8) clean.push(pt);
  }
  return clean;
}

export const GRAND_TOUR = buildGrandTourWaypoints();

// Direct route builder between any two places in PLACES (for verification & watch-me-play).
export function buildPlaceRoute(fromId, toId) {
  const A = PLACES[fromId], B = PLACES[toId];
  if (!A || !B) return GRAND_TOUR;
  // Find nearest indices on GRAND_TOUR and traverse smoothly along the connected road loop
  let iA = 0, dA = 1e9, iB = 0, dB = 1e9;
  GRAND_TOUR.forEach((pt, i) => {
    const da = Math.hypot(pt[0] - A.x, pt[1] - A.z);
    const db = Math.hypot(pt[0] - B.x, pt[1] - B.z);
    if (da < dA) { dA = da; iA = i; }
    if (db < dB) { dB = db; iB = i; }
  });
  const pts = [];
  let idx = iA;
  const n = GRAND_TOUR.length;
  for (let guard = 0; guard <= n; guard++) {
    pts.push(GRAND_TOUR[idx]);
    if (idx === iB) break;
    idx = (idx + 1) % n;
  }
  pts.push([B.x, B.z]);
  return pts;
}

export function createAutoState() {
  return {
    active: false,
    showcase: false,
    stage: 'longRun',
    stageIndex: 0,
    stageTime: 0,
    totalTime: 0,
    cycles: 0,
    label: 'Watch me play',
    route: GRAND_TOUR,
    wpIndex: 1,
    stuckTimer: 0,
    lastX: 0,
    lastZ: 0,
    laps: 0,
    targetPlace: null,
    gatherTimer: 0,
    gatherMode: false,
    didChop: false,
    didBuild: false,
    didJump: false,
    didCloudBounce: false,
    fHold: false,
    stagesVisited: new Set(),
  };
}

export function startAutoTour(auto, st, customRoute = null) {
  if (st.mode !== 'sleigh' && st.mode !== 'flying' && st.mode !== 'terrace') mountSleigh(st);
  auto.active = true;
  auto.route = customRoute || GRAND_TOUR;
  auto.stuckTimer = 0;
  // Pick closest forward waypoint to current position so P picks up seamlessly wherever you are
  let bestI = 0, bestD = 1e9;
  for (let i = 0; i < auto.route.length; i++) {
    const pt = auto.route[i];
    const d = Math.hypot(pt[0] - st.x, pt[1] - st.z);
    if (d < bestD) { bestD = d; bestI = i; }
  }
  auto.wpIndex = (bestI + 2) % auto.route.length;
  auto.lastX = st.x;
  auto.lastZ = st.z;
}

// Milestone 1 deterministic Long Run driver (kept exact so sleigh.test.mjs passes bit-for-bit).
export function computeAutoInput(st, trees = [], opts = {}) {
  const lookZ = Math.min(898, st.z + 18 + st.speed * 0.35);
  const targetX = runX(lookZ);
  let dx = targetX - st.x;
  let dz = Math.max(8, lookZ - st.z);

  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i];
    const relZ = tr.z - st.z;
    if (relZ < 1 || relZ > 22) continue;
    const relX = tr.x - st.x;
    if (Math.abs(relX) < 3.4) {
      dx += (relX > 0 ? -4.5 : 4.5) * (1 - relZ / 22);
    }
  }

  const desiredYaw = Math.atan2(dx, dz);
  const err = wrapAngle(desiredYaw - st.yaw);
  const steer = clamp(err * 1.9, -1, 1);

  const nearGate = st.z > 868;
  const straightEnough = Math.abs(err) < 0.24 && st.z > 40 && st.z < 840;
  const burst = !nearGate && straightEnough && st.burstFuel > 0.45 && (opts.useBurst !== false);

  return {
    throttle: nearGate ? 0.35 : 1.0,
    steer,
    brake: st.z > 892,
    burst,
    pat: false,
  };
}

// Full-valley waypoint steering for Watch Me Play (P) across all landmarks, routes, and reindeer flight.
export function stepAuto(auto, st, trees, dt) {
  if (!auto.active) return null;
  if (st.mode === 'flying') {
    // Graceful scenic flight: climb steadily through storm to y = 330 m, then orbit the Sky City & settlement gap!
    const climb = st.y < CLOUD_DECK.cityY + 6 ? 1.0 : (st.y > CLOUD_DECK.cityY + 18 ? -0.35 : 0);
    const orbitR = 135;
    const ang = Math.atan2(st.x - CLOUD_DECK.cityX, st.z - CLOUD_DECK.cityZ) + 0.42;
    const tx = CLOUD_DECK.cityX + Math.sin(ang) * orbitR;
    const tz = CLOUD_DECK.cityZ + Math.cos(ang) * orbitR;
    const err = wrapAngle(Math.atan2(tx - st.x, tz - st.z) - st.yaw);
    return { throttle: climb, steer: clamp(err * 1.4, -0.8, 0.8), brake: false, burst: false, pat: false };
  }
  if (st.mode === 'terrace') {
    // Stroll calmly around the circular marble terrace
    const ang = Math.atan2(st.x - CLOUD_DECK.cityX, st.z - CLOUD_DECK.cityZ) + 0.35;
    const tx = CLOUD_DECK.cityX + Math.sin(ang) * 20.5;
    const tz = CLOUD_DECK.cityZ + Math.cos(ang) * 20.5;
    const err = wrapAngle(Math.atan2(tx - st.x, tz - st.z) - st.yaw);
    return { throttle: 0.8, steer: clamp(err * 1.8, -1, 1), brake: false, burst: false, pat: false };
  }
  if (st.mode !== 'sleigh') mountSleigh(st);

  const route = auto.route;
  if (!route || route.length < 2) return computeAutoInput(st, trees);

  // Fix #2: Follow the true road curve (13 m capture radius instead of cutting 20 m chords across inside pines!)
  let wp = route[auto.wpIndex];
  let guard = 0;
  while (Math.hypot(wp[0] - st.x, wp[1] - st.z) < 13.5 && guard++ < 6) {
    auto.wpIndex++;
    if (auto.wpIndex >= route.length) {
      if (auto.targetPlace) {
        auto.wpIndex = route.length - 1;
        return { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
      }
      auto.wpIndex = 0;
      auto.laps++;
    }
    wp = route[auto.wpIndex];
  }

  // Aim along the curved road centerline
  const lookPt = route[Math.min(route.length - 1, auto.wpIndex + 1)] || wp;
  let dx = (wp[0] * 0.78 + lookPt[0] * 0.22) - st.x;
  let dz = (wp[1] * 0.78 + lookPt[1] * 0.22) - st.z;

  // Strong obstacle avoidance in player's forward frame (eliminates all inside-corner tree tips!)
  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
  const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i];
    const vx = tr.x - st.x, vz = tr.z - st.z;
    const fwd = vx * fx + vz * fz;
    if (fwd < 0.8 || fwd > 24.0) continue;
    const lat = vx * rx + vz * rz;
    if (Math.abs(lat) < 4.4) {
      const push = (lat >= 0 ? -16.0 : 16.0) * (1 - fwd / 24.0);
      dx += rx * push;
      dz += rz * push;
    }
  }

  const desiredYaw = Math.atan2(dx, dz);
  const err = wrapAngle(desiredYaw - st.yaw);
  const steer = clamp(err * 1.95, -1, 1);

  // Tight turn speed moderation so we carve hairpin junctions cleanly
  const sharpTurn = Math.abs(err) > 0.62;
  const straight = Math.abs(err) < 0.24;
  const burst = straight && st.burstFuel > 0.5 && st.z < 860 && st.z > 40;

  // Anti-stall safeguard: if barely moved for 3s, nudge toward waypoint cleanly
  if (Math.hypot(st.x - auto.lastX, st.z - auto.lastZ) < 1.5) {
    auto.stuckTimer += dt;
    if (auto.stuckTimer > 3.0) {
      st.yaw = desiredYaw;
      st.dogYaw = desiredYaw;
      st.vx = Math.sin(desiredYaw) * 10;
      st.vz = Math.cos(desiredYaw) * 10;
      auto.stuckTimer = 0;
    }
  } else {
    auto.stuckTimer = 0;
    auto.lastX = st.x;
    auto.lastZ = st.z;
  }

  return {
    throttle: sharpTurn ? 0.55 : 1.0,
    steer,
    brake: false,
    burst,
    pat: false,
  };
}

// ---------- Part 15: Full-game ~6-minute looping showcase for Watch Me Play (P) ----------
// Visits EVERY major moment in ~5.5 min: Long Run w/ jump -> chopping -> placing 1 building ->
// bunker -> ski descent -> held-F launch -> wind river -> cloud skim -> Sky City & Santa's window -> landing -> loop!
export const SHOWCASE_STAGES = [
  { id: 'longRun',      label: 'Down the Long Run',       maxSec: 48 },
  { id: 'toWoods',      label: 'To Tally Woods',          maxSec: 30 },
  { id: 'chop',         label: 'Chopping at Tally Woods', maxSec: 7.5 },
  { id: 'toSettlement', label: 'To Your Settlement',      maxSec: 28 },
  { id: 'build',        label: 'Raising a cabin',         maxSec: 7.5 },
  { id: 'toBunker',     label: 'To Bunker Row',           maxSec: 22 },
  { id: 'bunker',       label: 'Bunker Row',              maxSec: 8.5 },
  { id: 'skiDescent',   label: 'Skiing the ridge',        maxSec: 18 },
  { id: 'launch',       label: 'Launching into flight',   maxSec: 9.0 },
  { id: 'climb',        label: 'Through the storm',       maxSec: 24 },
  { id: 'windRiver',    label: 'Riding a wind river',     maxSec: 22 },
  { id: 'cloudSkim',    label: 'Skimming the clouds',     maxSec: 16 },
  { id: 'toCity',       label: 'Above the clouds',        maxSec: 18 },
  { id: 'santaHall',    label: 'The great hall',          maxSec: 14 },
  { id: 'landing',      label: 'Landing in the valley',   maxSec: 14 },
];

function setStage(auto, st, idx, hooks = {}) {
  const s = SHOWCASE_STAGES[idx % SHOWCASE_STAGES.length];
  auto.stageIndex = idx % SHOWCASE_STAGES.length;
  auto.stage = s.id;
  auto.label = s.label;
  auto.stageTime = 0;
  auto.stuckTimer = 0;
  auto.fHold = false;
  auto.stagesVisited.add(s.id);

  if (s.id === 'longRun') {
    hooks.exitInteriors?.();
    resetRun(st);
    st.autoCruise = true;
    auto.didJump = false;
    auto.didChop = false;
    auto.didBuild = false;
    auto.didCloudBounce = false;
    auto.route = ROUTES.longRun;
    auto.wpIndex = 1;
  } else if (s.id === 'toWoods') {
    if (st.mode !== 'sleigh') mountSleigh(st);
    auto.route = buildPlaceRoute('gate', 'tallyWoods');
    auto.wpIndex = 1;
  } else if (s.id === 'toSettlement') {
    if (st.mode !== 'sleigh') mountSleigh(st);
    auto.route = buildPlaceRoute('tallyWoods', 'settlement');
    auto.wpIndex = 1;
  } else if (s.id === 'toBunker') {
    hooks.closeBuild?.();
    if (st.mode !== 'sleigh') mountSleigh(st);
    auto.route = [
      [PLACES.settlement.x, PLACES.settlement.z],
      [-70, 445],
      [runX(390), 390],
      [BUNKERS[0].x - 10, BUNKERS[0].z],
      [BUNKERS[0].x, BUNKERS[0].z - 7],
    ];
    auto.wpIndex = 1;
  } else if (s.id === 'bunker') {
    hooks.enterBunker?.(0);
  } else if (s.id === 'skiDescent') {
    hooks.exitInteriors?.();
    const ch = SKI_DESCENTS[0];
    st.mode = 'skis';
    st.x = ch.startX; st.z = ch.startZ; st.y = h(ch.startX, ch.startZ);
    const yaw = Math.atan2(ch.endX - ch.startX, ch.endZ - ch.startZ);
    st.yaw = yaw; st.dogYaw = yaw;
    st.vx = Math.sin(yaw) * 8; st.vz = Math.cos(yaw) * 8; st.vy = 0; st.speed = 8;
    st.grounded = true; st.skiFastStreak = 0;
    st.sleigh.x = st.x - Math.sin(yaw) * 14; st.sleigh.z = st.z - Math.cos(yaw) * 14;
    st.sleigh.y = h(st.sleigh.x, st.sleigh.z); st.sleigh.yaw = yaw;
    hooks.prewarm?.(st.x, st.z);
  } else if (s.id === 'launch') {
    // Launch directly via held F from skis (dogs race up beside you, full 5.5s build-up!)
    auto.fHold = true;
  } else if (s.id === 'climb') {
    auto.fHold = false;
    if (st.mode !== 'flying') startFlying(st, { x: st.x, z: st.z });
  } else if (s.id === 'windRiver') {
    // Ensure we are flying above the clouds heading into a real Wind River!
    if (st.mode !== 'flying') startFlying(st, { x: -40, y: 345, z: 480, yaw: 0.4 });
    if (st.y < CLOUD_DECK.topY + 18) st.y = CLOUD_DECK.topY + 26;
  } else if (s.id === 'cloudSkim') {
    auto.didCloudBounce = false;
  } else if (s.id === 'santaHall') {
    hooks.enterSantaHall?.();
  } else if (s.id === 'landing') {
    hooks.exitInteriors?.();
    startFlying(st, { x: -65, y: 128, z: 410, yaw: -0.6 });
  }
  auto.lastX = st.x;
  auto.lastZ = st.z;
}

export function startShowcase(auto, st, hooks = {}) {
  auto.active = true;
  auto.showcase = true;
  auto.totalTime = 0;
  auto.cycles = 0;
  auto.stagesVisited = new Set();
  setStage(auto, st, 0, hooks);
}

function advanceShowcase(auto, st, hooks) {
  const next = auto.stageIndex + 1;
  if (next >= SHOWCASE_STAGES.length) auto.cycles++;
  setStage(auto, st, next % SHOWCASE_STAGES.length, hooks);
}

// Drives one fixed tick of the full-game Watch Me Play showcase.
// Returns { input, fDown } so main.js feeds both player steering AND real Hold-F launch!
export function stepShowcase(auto, st, launch, trees, dt, hooks = {}) {
  if (!auto.active || !auto.showcase) return { input: null, fDown: false };
  auto.stageTime += dt;
  auto.totalTime += dt;
  const def = SHOWCASE_STAGES[auto.stageIndex];
  const zero = { throttle: 0, steer: 0, brake: true, jump: false, burst: false, pat: false };

  // Hard ceiling per stage so no stage can ever hang!
  if (auto.stageTime >= def.maxSec) {
    if (def.id === 'build' && !auto.didBuild) { hooks.placeOneBuilding?.(); auto.didBuild = true; }
    if (def.id === 'chop' && !auto.didChop) { hooks.doChop?.(); auto.didChop = true; }
    if (def.id === 'landing' && st.mode === 'flying') landFromFlight(st);
    advanceShowcase(auto, st, hooks);
    return { input: zero, fDown: auto.fHold };
  }

  if (def.id === 'longRun') {
    const inp = computeAutoInput(st, trees, { useBurst: true });
    // Charge & release a crisp Space jump right across Jump Crest 1 (z ~ 210..226) and Crest 2 (z ~ 480..496)!
    const charging1 = st.z > 205 && st.z < 224;
    const charging2 = st.z > 475 && st.z < 494;
    inp.jump = charging1 || charging2;
    if (st.jumpsCleared > 0) auto.didJump = true;
    if (st.z >= 875) advanceShowcase(auto, st, hooks);
    return { input: inp, fDown: false };
  }

  if (def.id === 'toWoods' || def.id === 'toSettlement' || def.id === 'toBunker') {
    const prevTarget = auto.targetPlace;
    auto.targetPlace = def.id;
    const inp = stepAuto(auto, st, trees, dt);
    auto.targetPlace = prevTarget;
    const goal = def.id === 'toWoods' ? PLACES.tallyWoods : (def.id === 'toSettlement' ? PLACES.settlement : BUNKERS[0]);
    if (Math.hypot(st.x - goal.x, st.z - goal.z) < 20) {
      advanceShowcase(auto, st, hooks);
    }
    return { input: inp, fDown: false };
  }

  if (def.id === 'chop') {
    // Gently circle/step beside the chopping stumps and split pine twice!
    if (!auto.didChop && auto.stageTime >= 2.2) {
      hooks.doChop?.();
      auto.didChop = true;
    } else if (auto.stageTime >= 5.0 && auto.didChop === true) {
      hooks.doChop?.();
      auto.didChop = 2;
    }
    if (auto.stageTime >= 6.8) advanceShowcase(auto, st, hooks);
    return { input: zero, fDown: false };
  }

  if (def.id === 'build') {
    if (auto.stageTime < 0.2) hooks.openBuild?.();
    else if (auto.stageTime < 3.6) hooks.nudgeBuild?.(dt);
    else if (!auto.didBuild) {
      hooks.placeOneBuilding?.();
      auto.didBuild = true;
    }
    if (auto.stageTime >= 6.5) {
      hooks.closeBuild?.();
      advanceShowcase(auto, st, hooks);
    }
    return { input: zero, fDown: false };
  }

  if (def.id === 'bunker') {
    // Gently stroll inside Corwin's warm gold bunker, then step back out
    hooks.walkInterior?.(dt, auto.stageTime);
    if (auto.stageTime >= 7.5) {
      hooks.exitInteriors?.();
      advanceShowcase(auto, st, hooks);
    }
    return { input: zero, fDown: false };
  }

  if (def.id === 'skiDescent') {
    const ch = SKI_DESCENTS[0];
    const wantYaw = Math.atan2(ch.endX - st.x, ch.endZ - st.z);
    const err = wrapAngle(wantYaw - st.yaw);
    const steer = clamp(err * 1.5, -1, 1);
    const dEnd = Math.hypot(st.x - ch.endX, st.z - ch.endZ);
    if (dEnd < 24 || auto.stageTime >= 15.5) {
      advanceShowcase(auto, st, hooks);
    }
    return { input: { throttle: 1, steer, brake: false, jump: false, burst: false, pat: false }, fDown: false };
  }

  if (def.id === 'launch') {
    auto.fHold = st.mode !== 'flying';
    if (st.mode === 'flying') {
      auto.fHold = false;
      advanceShowcase(auto, st, hooks);
    }
    return { input: { throttle: 1, steer: 0, brake: false, jump: false, burst: false, pat: false }, fDown: auto.fHold };
  }

  if (def.id === 'climb') {
    const err = wrapAngle(Math.atan2(CLOUD_DECK.cityX - st.x, CLOUD_DECK.cityZ - st.z) - st.yaw);
    if (st.y >= CLOUD_DECK.topY + 18) {
      advanceShowcase(auto, st, hooks);
    }
    return { input: { throttle: 1, steer: clamp(err * 0.9, -0.7, 0.7), brake: false, jump: false, burst: true, pat: false }, fDown: false };
  }

  if (def.id === 'windRiver') {
    // Steer directly into the first Wind River core (high loop over the settlement/valley) and ride it fast!
    const r = WIND_RIVERS[0];
    const ang = Math.atan2(st.z - r.cz, st.x - r.cx) + 0.35 * r.dir;
    const tx = r.cx + Math.cos(ang) * r.rx;
    const tz = r.cz + Math.sin(ang) * r.rz;
    const ty = r.y + Math.sin(ang * 2) * r.yWave;
    const err = wrapAngle(Math.atan2(tx - st.x, tz - st.z) - st.yaw);
    const pitch = clamp((ty - st.y) * 0.08, -0.7, 0.8);
    if (auto.stageTime >= 18) advanceShowcase(auto, st, hooks);
    return { input: { throttle: pitch, steer: clamp(err * 1.1, -0.65, 0.65), brake: false, jump: false, burst: false, pat: false }, fDown: false };
  }

  if (def.id === 'cloudSkim') {
    // Glide over the monumental central cloud top, skim it, and trigger a Space cloud-top bounce!
    const cl = SKY_CLOUDS[0];
    const tx = cl.x, tz = cl.z;
    const targetY = cl.topY + 1.8;
    const d = Math.hypot(tx - st.x, tz - st.z);
    const err = wrapAngle(Math.atan2(tx - st.x, tz - st.z) - st.yaw);
    const pitch = clamp((targetY - st.y) * 0.12, -0.8, 0.8);
    const wantBounce = !!st.cloudSkim && !auto.didCloudBounce;
    if (wantBounce) auto.didCloudBounce = true;
    if ((auto.didCloudBounce && auto.stageTime > 6) || auto.stageTime >= 14) {
      advanceShowcase(auto, st, hooks);
    }
    return {
      input: {
        throttle: pitch,
        steer: d > 18 ? clamp(err * 1.2, -0.85, 0.85) : 0,
        brake: false,
        jump: wantBounce,
        burst: false,
        pat: false,
      },
      fDown: false,
    };
  }

  if (def.id === 'toCity') {
    const tx = CLOUD_DECK.cityX, tz = CLOUD_DECK.cityZ - 22, ty = CLOUD_DECK.cityY + 4;
    const d = Math.hypot(tx - st.x, tz - st.z);
    const err = wrapAngle(Math.atan2(tx - st.x, tz - st.z) - st.yaw);
    const pitch = clamp((ty - st.y) * 0.08, -0.8, 0.8);
    if (d < 46 && st.y > CLOUD_DECK.topY - 20) {
      landFromFlight(st);
      advanceShowcase(auto, st, hooks);
    }
    return { input: { throttle: pitch, steer: clamp(err * 1.3, -0.9, 0.9), brake: false, jump: false, burst: true, pat: false }, fDown: false };
  }

  if (def.id === 'santaHall') {
    hooks.walkSantaHall?.(dt, auto.stageTime);
    if (auto.stageTime >= 12.5) {
      advanceShowcase(auto, st, hooks);
    }
    return { input: zero, fDown: false };
  }

  if (def.id === 'landing') {
    if (st.mode === 'flying') {
      const pitch = st.y > h(st.x, st.z) + 28 ? -1.0 : -0.3;
      if (st.y < CLOUD_DECK.bottomY + 12 || auto.stageTime > 5.0) {
        landFromFlight(st);
        hooks.prewarm?.(st.x, st.z);
      }
      return { input: { throttle: pitch, steer: 0.15, brake: true, jump: false, burst: false, pat: false }, fDown: false };
    }
    // Roll calmly across the snow for ~4 s as wake fades back to 0, then loop back to Low Pass!
    if (auto.stageTime >= 9.5) advanceShowcase(auto, st, hooks);
    return { input: { throttle: 0.6, steer: 0, brake: false, jump: false, burst: false, pat: false }, fDown: false };
  }

  return { input: zero, fDown: false };
}
