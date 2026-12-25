// "Watch me play" (P) — drives cleanly down the Long Run and across the entire valley route network.
// Deterministic (no Math.random()). Keeps computeAutoInput() exact for Milestone 1 run tests.

import { clamp } from '../../art-direction/js/kit.js';
import { runX, ROUTES, PLACES, CLOUD_DECK } from './land.js';
import { wrapAngle, mountSleigh } from './travel.js';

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
    route: GRAND_TOUR,
    wpIndex: 1,
    stuckTimer: 0,
    lastX: 0,
    lastZ: 0,
    laps: 0,
    targetPlace: null,
    gatherTimer: 0,
    gatherMode: false,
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
