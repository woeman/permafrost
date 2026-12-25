// Pure terrain, routes, and landmark layout for Permafrost.
// Runs in Node with no browser or Three.js scene. No Math.random().

import { clamp, mix, smooth, hash, noise, fbm } from '../../art-direction/js/kit.js';
import { PROPOSALS } from './open.js';

export const VALLEY = {
  xMin: -1200 * PROPOSALS.valleyScale,
  xMax:  1200 * PROPOSALS.valleyScale,
  zMin:  -200 * PROPOSALS.valleyScale,
  zMax:  1020 * PROPOSALS.valleyScale,
  wallZ: 932,
  gateZ: 900,
};

// Three sculpted rolling crests along the Long Run (z = 0..900).
export const JUMPS = [
  { z: 225, lift: 2.0, drop: 4.4, halfW: 11 },
  { z: 495, lift: 2.3, drop: 4.9, halfW: 11.5 },
  { z: 730, lift: 2.1, drop: 4.5, halfW: 11 },
];

// Centreline of the Long Run from Low Pass (z = 0) to the Gate (z = 900).
// Sweeping alpine S-bends ending aligned squarely with the Gate at x = 0.
export function runX(z) {
  const cz = clamp(z, -80, 940);
  const env = smooth(-10, 95, cz) * (1 - smooth(800, 895, cz));
  return (Math.sin(cz * 0.0095) * 68 + Math.sin(cz * 0.022 + 0.5) * 18) * env;
}

export function runSlopeX(z) {
  const e = 0.5;
  return (runX(z + e) - runX(z - e)) / (2 * e);
}

// Primary valley landmarks (used from Milestone 1 onward; all sit smoothly on h(x, z)).
export const PLACES = {
  lowPass:    { name: 'The Low Pass',    x: runX(0),   z: 0 },
  runMid:     { name: 'The Long Run',    x: runX(450), z: 450 },
  gate:       { name: 'The Gate',        x: 0,         z: 896 },
  settlement: { name: 'Your Settlement', x: -160,      z: 480 },
  camp:       { name: 'The Ridge',       x: -215,      z: 575 },
  tallyWoods: { name: 'Tally Woods',     x: 340,       z: 360 },
  kettleLake: { name: 'Kettle Lake',     x: -440,      z: 360 },
  bunkerRow:  { name: 'Bunker Row',      x: 240,       z: 670 },
};

// Two bunkers visible along the Long Run in Milestone 1 (on low hills beside the bends).
export const RUN_BUNKERS = [
  { x: runX(345) + 32, z: 345, ry: Math.PI + 0.65 },
  { x: runX(635) - 34, z: 635, ry: Math.PI - 0.72 },
];

// Subtle off-path roadside curiosities visible during the Long Run.
export const RUN_CURIOS = [
  { id: 'mailbox', x: runX(308) - 11.5, z: 308, ry: 0.45 },
  { id: 'snowman', x: runX(578) + 12.2, z: 578, ry: 0.05 }, // faces north toward the ICE WALL
];

// Smooth base downhill profile along z from Low Pass (y ~ 64 m) to Gate (y ~ 8 m).
function runProfile(z) {
  const t = clamp(z / 900, -0.15, 1.15);
  // Steady sweeping descent with faster alpine pitches and a calm run-out into the Gate apron.
  const base = 64 - 56 * smooth(-0.08, 1.02, t) - 2.4 * Math.sin(t * Math.PI * 3);
  // Three sculptural crests: subtle rise into lip, then clean drop-away for real airtime.
  let jump = 0;
  for (const j of JUMPS) {
    const dz = z - j.z;
    const w = j.halfW;
    // Gaussian lip peaking just before j.z
    jump += j.lift * Math.exp(-((dz + 3) * (dz + 3)) / (w * w));
    // Smooth step down after the crest so landing catches a steeper downhill slope
    jump -= j.drop * smooth(j.z - 2, j.z + w * 2.2, z) * (1 - smooth(j.z + 55, j.z + 115, z));
  }
  return base + jump;
}

// Smooth snow heightfield h(x, z). No steps, no cliffs on routes, continuous everywhere.
export function h(x, z) {
  const rx = runX(z);
  const dRun = Math.abs(x - rx);
  const trackBlend = smooth(10, 72, dRun);
  const prof = runProfile(z);

  // Rolling snow hills off the Long Run, built purely from smooth fbm + low-frequency swells.
  const hills = (fbm(x * 0.0042 + 11.3, z * 0.0042 + 4.7) - 0.45) * 32
              + (fbm(x * 0.012 + 3.1, z * 0.012 + 9.2) - 0.5) * 10
              + Math.sin(x * 0.01 + z * 0.0065) * 3.8;

  // Gently lift the western Bunker Row hills and the eastern valley rim, plus southern pass walls.
  const rimW = smooth(130, 650, x) * 24;
  const rimE = smooth(140, 680, -x) * 20;
  const southRise = smooth(10, -150, z) * 20;
  const gateApron = 1 - smooth(825, 915, z) * (1 - smooth(24, 95, Math.abs(x)));

  // Subtle banked cradle right on the Long Run so the track reads cleanly without harsh edges.
  const cradle = smooth(4.5, 16, dRun) * 0.65 * (1 - smooth(28, 64, dRun));
  const offTrack = (hills + rimW + rimE) * trackBlend * gateApron;

  let y = prof + cradle + offTrack + southRise;

  // Gentle sheltered clearing reserved for the Settlement (-160, 480) and its overlook hill for the Camp (-215, 575).
  const dSet = Math.hypot(x - PLACES.settlement.x, z - PLACES.settlement.z);
  const setMix = 1 - smooth(24, 72, dSet);
  y = mix(y, 20.0, setMix);

  const dCamp = Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z);
  const campMix = 1 - smooth(26, 75, dCamp);
  y = mix(y, 37.0, campMix);

  // Flat frozen basin for Kettle Lake (-440, 360).
  const dLake = Math.hypot((x - PLACES.kettleLake.x) * 0.85, (z - PLACES.kettleLake.z) * 1.15);
  const lakeMix = 1 - smooth(52, 96, dLake);
  y = mix(y, 12.0, lakeMix);

  return y;
}

// Analytical central-difference surface normal from h(x, z).
export function normalAt(x, z, e = 0.45) {
  const gx = (h(x + e, z) - h(x - e, z)) / (2 * e);
  const gz = (h(x, z + e) - h(x, z - e)) / (2 * e);
  const inv = 1 / Math.hypot(gx, 1, gz);
  return [-gx * inv, inv, -gz * inv, gx, gz];
}

// Distance to nearest groomed path (Milestone 1: the Long Run).
export function pathDist(x, z) {
  if (z < -40 || z > 915) return 999;
  return Math.abs(x - runX(z));
}

// Deterministic pine tree layout along the Long Run (used by both renderer and sleigh collision).
// Sparse, sculptural groves matching tundra-woodcut.jpg, with closer sentinel pines on the inside of bends.
export function buildRunTrees() {
  const trees = [];
  // 1) Sentinel pines rushing past on the inside of bends (safe clear margin >= 9.0 m from centreline)
  for (let z = 36; z <= 860; z += 22) {
    const tz = z + (hash(z, 41) - 0.5) * 8;
    const cx = runX(tz);
    const curv = runX(tz + 18) - 2 * cx + runX(tz - 18); // > 0 bends +x, < 0 bends -x
    const side = curv >= 0 ? 1 : -1;
    const h0 = hash(z, 31);
    if (h0 < 0.72) {
      const dist = 9.4 + hash(z, 37) * 5.2;
      const tx = cx + side * dist;
      if (!nearBunkerOrCurio(tx, tz)) {
        const s = 0.88 + hash(z, 43) * 0.65;
        trees.push({ x: tx, z: tz, y: h(tx, tz) - 0.25, ry: hash(z, 47) * 6.28, sx: s, sy: s * (1 + hash(z, 53) * 0.22), r: 0.72 * s });
      }
    }
  }
  // 2) Background groves framing the hills (kept airy so open snow remains clean bare paper)
  for (let k = 0; k < 165; k++) {
    const z = -15 + k * 5.65 + (hash(k, 11) - 0.5) * 4.0;
    const side = hash(k, 13) > 0.5 ? 1 : -1;
    const spread = 15 + Math.pow(hash(k, 17), 1.35) * 95;
    const tx = runX(z) + side * spread;
    // Cluster using fbm so wide empty snowfields alternate with quiet pine stands
    if (fbm(tx * 0.024 + 2, z * 0.024 + 5) < 0.44) continue;
    if (Math.abs(tx - runX(z)) < 12.0) continue;
    if (nearBunkerOrCurio(tx, z)) continue;
    if (z > 835 && Math.abs(tx) < 52) continue; // wide unobstructed view of the Gate & tally marks
    const s = 0.78 + hash(k, 19) * 0.95;
    trees.push({ x: tx, z, y: h(tx, z) - 0.25, ry: hash(k, 23) * 6.28, sx: s, sy: s * (1 + hash(k, 29) * 0.28), r: 0.72 * s });
  }
  return trees;
}

function tzSafe(z) { return z; }

function nearBunkerOrCurio(x, z) {
  for (const b of RUN_BUNKERS) {
    if (Math.hypot(x - b.x, z - b.z) < 16) return true;
  }
  for (const c of RUN_CURIOS) {
    if (Math.hypot(x - c.x, z - c.z) < 7) return true;
  }
  return false;
}

// Deterministic lamp posts every 13 metres along the Long Run.
export function buildRunLamps() {
  const lamps = [];
  for (let k = 0; k * 13 <= 890; k++) {
    const z = k * 13 + 8;
    const side = k % 2 ? 1 : -1;
    const x = runX(z) + side * 5.8;
    lamps.push({ x, y: h(x, z), z, ry: side > 0 ? Math.PI : 0 });
  }
  return lamps;
}

// Deterministic snow-capped rocks well clear of the track.
export function buildRunRocks() {
  const rocks = [];
  for (let k = 0; k < 44; k++) {
    const z = 18 + k * 19.5 + hash(k, 71) * 9;
    const side = hash(k, 73) > 0.5 ? 1 : -1;
    const x = runX(z) + side * (13.5 + hash(k, 79) * 42);
    if (nearBunkerOrCurio(x, z)) continue;
    const s = 0.65 + hash(k, 83) * 1.15;
    rocks.push({ x, y: h(x, z) - 0.12, z, ry: hash(k, 89) * 6.28, s });
  }
  return rocks;
}
