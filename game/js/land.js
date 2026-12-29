// Pure terrain, routes, streaming chunk queries, and landmark layout for Permafrost.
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

// Primary valley landmarks (Section 6).
export const PLACES = {
  lowPass:    { id: 'lowPass',    name: 'The Low Pass',    x: runX(0),   z: 0,   mapVisible: true },
  runMid:     { id: 'runMid',     name: 'The Long Run',    x: runX(450), z: 450, mapVisible: true },
  gate:       { id: 'gate',       name: 'The Gate',        x: 0,         z: 890, mapVisible: true },
  settlement: { id: 'settlement', name: 'Your Settlement', x: -160,      z: 480, mapVisible: true },
  tallyWoods: { id: 'tallyWoods', name: 'Tally Woods',     x: 340,       z: 360, mapVisible: true },
  kettleLake: { id: 'kettleLake', name: 'Kettle Lake',     x: -440,      z: 360, mapVisible: true },
  bunkerRow:  { id: 'bunkerRow',  name: 'Bunker Row',      x: 245,       z: 660, mapVisible: true },
  // No road is marked to the camp and it never gets a printed label on the map.
  camp:       { id: 'camp',       name: 'The Ridge',       x: -215,      z: 575, mapVisible: false },
  // Above the clouds (Milestone 6): sky city floating at y = 325 m directly above the valley
  skyCity:    { id: 'skyCity',    name: 'Above the Clouds',x: 0,         y: 325, z: 620, mapVisible: false },
};

// Part 12: Three real alpine ski descents (each > 20 m/s for >= 10 s on skis, completely clear of the Long Run!)
export const SKI_DESCENTS = [
  {
    id: 'campRidge', name: 'Camp Ridge Chute',
    startX: -256, startZ: 630,
    endX: -432, endZ: 356,
    peakY: 90.0, endY: 18.0, halfW: 36,
  },
  {
    id: 'westernRim', name: 'Western Rim Bowl',
    startX: 695, startZ: 155,
    endX: 392, endZ: 308,
    peakY: 112.0, endY: 36.0, halfW: 36,
  },
  {
    id: 'kettleBowl', name: 'Kettle Bowl Chute',
    startX: -535, startZ: 28,
    endX: -446, endZ: 352,
    peakY: 92.0, endY: 18.0, halfW: 38,
  },
];

export const CLOUD_DECK = {
  bottomY: 105,   // Storm cloud base
  topY:    292,   // Breaking into clear sunlit sky above the clouds (25-40 s climb from ground!)
  cityX:   0,
  cityY:   325,
  cityZ:   620,
  terraceR: 25.5,
  // Where the harnessed red sleigh arrives quietly one night just outside your settlement
  reindeerSpot: { x: -126, z: 466 },
};

// Five bunkers along Bunker Row (five gold slits in five hills; two are visible right from the Long Run).
export const BUNKERS = [
  { id: 'corwin',   resident: 'Corwin Ashby-Thrale', x: runX(345) + 36, z: 345, ry: Math.PI + 0.65 },
  { id: 'philippa', resident: 'Philippa Voss',       x: 155,            z: 530, ry: Math.PI + 0.52 },
  { id: 'dunstan',  resident: 'Dunstan Oake',        x: 245,            z: 660, ry: Math.PI + 0.38 },
  { id: 'harriet',  resident: 'Harriet Penn',        x: 360,            z: 745, ry: Math.PI + 0.22 },
  { id: 'alastair', resident: 'Alastair Gorse',      x: 125,            z: 780, ry: Math.PI - 0.15 },
];
// Kept exported for Milestone 1 compatibility
export const RUN_BUNKERS = [BUNKERS[0], { x: runX(635) - 34, z: 635, ry: Math.PI - 0.72 }];

// [P] Twelve small finds off the paths — each worth one dry line of text and a little story.
export const SMALL_FINDS = [
  { id: 'mailbox',    kind: 'mailbox',   x: runX(308) - 11.5, z: 308, ry: 0.45,
    line: 'A mailbox a kilometre from any house, with its flag raised.' },
  { id: 'snowman',    kind: 'snowman',   x: runX(578) + 12.2, z: 578, ry: 0.05,
    line: 'Someone built a snowman facing the wall, and gave it no mouth.' },
  { id: 'tracks',     kind: 'post',      x: 190,              z: 210, ry: 0.3,
    line: 'Two crisp runner tracks stop dead in an open field of snow.' },
  { id: 'branchBell', kind: 'bell',      x: 410,              z: 430, ry: 1.1,
    line: 'A brass bell tied to a low bough, stuffed with wool so it cannot ring.' },
  { id: 'scraper',    kind: 'scraper',   x: -290,             z: 220, ry: 2.1,
    line: 'An iron boot-scraper bolted to a boulder with no door in sight.' },
  { id: 'chairs',     kind: 'stool',     x: -520,             z: 395, ry: -1.4,
    line: 'Three turned stools set in a neat row, facing the frozen lake.' },
  { id: 'signpost',   kind: 'signpost',  x: -65,              z: 650, ry: 0.1,
    line: 'A wooden signpost whose arms both point north.' },
  { id: 'iceKey',     kind: 'iceKey',    x: -445,             z: 345, ry: 0.8,
    line: 'A brass key stands upright in the black ice, frozen by its bow.' },
  { id: 'buriedLamp', kind: 'buriedLamp',x: -310,             z: 515, ry: 1.8,
    line: 'Three unlit lanterns buried to their necks, pointing towards the ridge.' },
  { id: 'tripod',     kind: 'tripod',    x: 85,               z: 745, ry: -0.9,
    line: 'A brass surveyor’s stand, locked fast on the chimneys to the east.' },
  { id: 'parcel',     kind: 'parcel',    x: 275,              z: 495, ry: 0.5,
    line: 'A neatly ribboned parcel on a stump, addressed to nobody at all.' },
  { id: 'milestone',  kind: 'milestone', x: -95,              z: 130, ry: 0.2,
    line: 'A carved stone marker by the pass that reads only zero.' },
];
export const RUN_CURIOS = SMALL_FINDS.slice(0, 2);

// Connected network of lamp-lit valley routes (Section 6: every route joins another; none dead-ends).
// Built from dense sampled polylines so lamps sit every 13 m and packed snow prints cleanly along every route.
function sampleLongRun() {
  const pts = [];
  for (let z = 0; z <= 900; z += 18) pts.push([runX(z), z]);
  return pts;
}

function catmullPoints(ctrl, stepsPerSeg = 10) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, z]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

export const ROUTES = {
  longRun: sampleLongRun(),
  // Mid Long Run -> Tally Woods -> Bunker Row -> Gate (complete western loop)
  westLoop: catmullPoints([
    [runX(320), 320],
    [135, 315],
    [255, 330],
    [PLACES.tallyWoods.x, PLACES.tallyWoods.z],
    [355, 470],
    [290, 580],
    [PLACES.bunkerRow.x, PLACES.bunkerRow.z],
    [215, 760],
    [110, 845],
    [0, 888],
  ], 10),
  // Mid Long Run -> Your Settlement -> Kettle Lake -> Low Pass (complete eastern loop)
  eastLoop: catmullPoints([
    [runX(440), 440],
    [-85, 455],
    [PLACES.settlement.x, PLACES.settlement.z],
    [-280, 445],
    [-380, 415],
    [PLACES.kettleLake.x, PLACES.kettleLake.z],
    [-380, 235],
    [-235, 115],
    [-95, 42],
    [runX(20), 20],
  ], 10),
  // Settlement north road -> Gate (skirting west of the camp ridge, never pointing into the camp)
  northSpur: catmullPoints([
    [PLACES.settlement.x, PLACES.settlement.z],
    [-120, 565],
    [-95, 675],
    [-70, 785],
    [-32, 855],
    [0, 888],
  ], 10),
};

export const ALL_ROUTE_LIST = Object.values(ROUTES);

// Smooth base downhill profile along z from Low Pass (y ~ 64 m) to Gate (y ~ 8 m).
function runProfile(z) {
  const t = clamp(z / 900, -0.15, 1.15);
  const base = 64 - 56 * smooth(-0.08, 1.02, t) - 2.4 * Math.sin(t * Math.PI * 3);
  let jump = 0;
  for (const j of JUMPS) {
    const dz = z - j.z;
    const w = j.halfW;
    jump += j.lift * Math.exp(-((dz + 3) * (dz + 3)) / (w * w));
    jump -= j.drop * smooth(j.z - 2, j.z + w * 2.2, z) * (1 - smooth(j.z + 55, j.z + 115, z));
  }
  return base + jump;
}

// Smooth snow heightfield h(x, z). Continuous everywhere; never stepped or blocky.
export function h(x, z) {
  const rx = runX(z);
  const dRun = Math.abs(x - rx);
  const trackBlend = smooth(10, 72, dRun);
  const prof = runProfile(z);

  const hills = (fbm(x * 0.0042 + 11.3, z * 0.0042 + 4.7) - 0.45) * 32
              + (fbm(x * 0.012 + 3.1, z * 0.012 + 9.2) - 0.5) * 10
              + Math.sin(x * 0.01 + z * 0.0065) * 3.8;

  const rimW = smooth(130, 650, x) * 24;
  const rimE = smooth(140, 680, -x) * 20;
  const southRise = smooth(10, -150, z) * 20;
  const gateApron = 1 - smooth(825, 915, z) * (1 - smooth(24, 95, Math.abs(x)));

  const cradle = smooth(4.5, 16, dRun) * 0.65 * (1 - smooth(28, 64, dRun));
  const offTrack = (hills + rimW + rimE) * trackBlend * gateApron;

  let y = prof + cradle + offTrack + southRise;

  // Sheltered flat bowl for Your Settlement (-160, 480)
  const dSet = Math.hypot(x - PLACES.settlement.x, z - PLACES.settlement.z);
  y = mix(y, 20.0, 1 - smooth(26, 74, dSet));

  // Sweeping concave-to-crest ridge behind Your Settlement for the Camp — all 15 sheds stand
  // clearly on the upper face and crest from the fire, still with no road or marker.
  // Stays strictly zero near the Long Run (|campT| > 92 m everywhere along runX).
  const fdx = x - PLACES.settlement.x;
  const fdz = z - PLACES.settlement.z;
  const campS = fdx * (-0.5) + fdz * 0.8660254;
  const campT = fdx * (-0.8660254) + fdz * (-0.5);
  const slopeBlend = (1 - smooth(44, 92, Math.abs(campT))) * smooth(24, 48, campS) * (1 - smooth(156, 224, campS));
  const ridgeProfileY = 20.0 + 36.0 * Math.exp(-Math.pow((campS - 144) / 54, 2));
  y = mix(y, ridgeProfileY, slopeBlend);

  // Flat frozen ice basin for Kettle Lake (-440, 360) with a gentle, walkable snow shoreline
  const dLake = Math.hypot((x - PLACES.kettleLake.x) * 0.85, (z - PLACES.kettleLake.z) * 1.15);
  y = mix(y, 18.0, 1 - smooth(54, 136, dLake));

  // Gentle cleared logging glade at Tally Woods (340, 360)
  const dWoods = Math.hypot(x - PLACES.tallyWoods.x, z - PLACES.tallyWoods.z);
  y = mix(y, 36.0, 1 - smooth(18, 64, dWoods));

  // Part 12: Three smooth alpine ski descent chutes (campRidge, westernRim, kettleBowl),
  // all >= 150 m away from the Long Run so h(runX(z), z) stays 100% identical!
  for (let i = 0; i < SKI_DESCENTS.length; i++) {
    const ch = SKI_DESCENTS[i];
    const vx = ch.endX - ch.startX, vz = ch.endZ - ch.startZ;
    const len = Math.hypot(vx, vz);
    const ux = vx / len, uz = vz / len;
    const dx = x - ch.startX, dz = z - ch.startZ;
    const s = dx * ux + dz * uz;
    const lat = Math.abs(dx * (-uz) + dz * ux);
    if (s < -75 || s > len + 65 || lat > ch.halfW * 2.4) continue;
    const latEnv = 1 - smooth(ch.halfW * 0.52, ch.halfW * 2.25, lat);
    const alongEnv = smooth(-65, 8, s) * (1 - smooth(len - 24, len + 52, s));
    const w = latEnv * alongEnv;
    if (w <= 0.0005) continue;
    // Steady ~21% continuous concave chute slope from peakY down to endY (max dh/0.25m < 0.14m!)
    const u = clamp(s / len, 0, 1);
    const chuteY = mix(ch.peakY, ch.endY, Math.pow(u, 0.92));
    // Protect the camp ridge front sightline so campRidge chute sweeps cleanly behind/west of the sheds
    let guard = 1;
    if (ch.id === 'campRidge') {
      const dCampRow = Math.hypot(x - (-220), z - 585);
      guard = smooth(26, 56, dCampRow);
    }
    y = mix(y, chuteY, w * guard);
  }

  return y;
}

// Analytical central-difference surface normal from h(x, z).
export function normalAt(x, z, e = 0.45) {
  const gx = (h(x + e, z) - h(x - e, z)) / (2 * e);
  const gz = (h(x, z + e) - h(x, z - e)) / (2 * e);
  const inv = 1 / Math.hypot(gx, 1, gz);
  return [-gx * inv, inv, -gz * inv, gx, gz];
}

// Distance to closest point on a polyline.
function distToPoly(x, z, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const bx = pts[i + 1][0], bz = pts[i + 1][1];
    const vx = bx - ax, vz = bz - az;
    const len2 = vx * vx + vz * vz || 1;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / len2, 0, 1);
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t));
    if (d < best) best = d;
  }
  return best;
}

// Distance to nearest groomed lamp-lit route anywhere in the valley.
export function pathDist(x, z) {
  let best = (z >= -40 && z <= 915) ? Math.abs(x - runX(z)) : 999;
  // Quick bounding checks before polyline scan
  if (x > -20 && z > 240 && z < 910) {
    const d = distToPoly(x, z, ROUTES.westLoop);
    if (d < best) best = d;
  }
  if (x < 40 && z > -20 && z < 540) {
    const d = distToPoly(x, z, ROUTES.eastLoop);
    if (d < best) best = d;
  }
  if (x < 25 && x > -220 && z > 440 && z < 910) {
    const d = distToPoly(x, z, ROUTES.northSpur);
    if (d < best) best = d;
  }
  return best;
}

export function isOnLake(x, z) {
  return Math.hypot((x - PLACES.kettleLake.x) * 0.85, (z - PLACES.kettleLake.z) * 1.15) < 52;
}

function nearLandmark(x, z) {
  for (const b of BUNKERS) if (Math.hypot(x - b.x, z - b.z) < 17) return true;
  if (Math.hypot(x - PLACES.settlement.x, z - PLACES.settlement.z) < 34) return true;
  if (Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z) < 42) return true;
  // Clear visual sightline corridor from the settlement fire up to the camp on the crest
  if (x > -275 && x < -135 && z > 475 && z < 635) return true;
  if (Math.hypot(x - PLACES.kettleLake.x, z - PLACES.kettleLake.z) < 62) return true;
  if (z > 835 && Math.abs(x) < 54) return true;
  for (const f of SMALL_FINDS) if (Math.hypot(x - f.x, z - f.z) < 6.5) return true;
  return false;
}

// Milestone 1 Long Run tree list (kept exact for deterministic Milestone 1 run tests).
export function buildRunTrees() {
  const trees = [];
  for (let z = 36; z <= 860; z += 22) {
    const tz = z + (hash(z, 41) - 0.5) * 8;
    const cx = runX(tz);
    const curv = runX(tz + 18) - 2 * cx + runX(tz - 18);
    const side = curv >= 0 ? 1 : -1;
    if (hash(z, 31) < 0.72) {
      const dist = 9.4 + hash(z, 37) * 5.2;
      const tx = cx + side * dist;
      if (!nearLandmark(tx, tz) && pathDist(tx, tz) >= 8.2) {
        const s = 0.88 + hash(z, 43) * 0.65;
        trees.push({ x: tx, z: tz, y: h(tx, tz) - 0.25, ry: hash(z, 47) * 6.28, sx: s, sy: s * (1 + hash(z, 53) * 0.22), r: 0.72 * s });
      }
    }
  }
  for (let k = 0; k < 165; k++) {
    const z = -15 + k * 5.65 + (hash(k, 11) - 0.5) * 4.0;
    const side = hash(k, 13) > 0.5 ? 1 : -1;
    const spread = 15 + Math.pow(hash(k, 17), 1.35) * 95;
    const tx = runX(z) + side * spread;
    if (fbm(tx * 0.024 + 2, z * 0.024 + 5) < 0.44) continue;
    if (pathDist(tx, z) < 11.0) continue;
    if (nearLandmark(tx, z)) continue;
    const s = 0.78 + hash(k, 19) * 0.95;
    trees.push({ x: tx, z, y: h(tx, z) - 0.25, ry: hash(k, 23) * 6.28, sx: s, sy: s * (1 + hash(k, 29) * 0.28), r: 0.72 * s });
  }
  return trees;
}

// Deterministic lamp posts spaced every 13 metres along the Long Run (Milestone 1 helper).
export function buildRunLamps() {
  const lamps = [];
  for (let k = 0; k * 13 <= 890; k++) {
    const z = k * 13 + 8;
    const side = k % 2 ? 1 : -1;
    const x = runX(z) + side * 5.8;
    lamps.push({ x, y: h(x, z), z, ry: side > 0 ? Math.PI : 0, route: 'longRun' });
  }
  return lamps;
}

// Full valley lamp-post network: every single lit route has lamps every 13 metres!
export function buildAllLamps() {
  const lamps = buildRunLamps();
  const extraRoutes = [
    ['westLoop', ROUTES.westLoop],
    ['eastLoop', ROUTES.eastLoop],
    ['northSpur', ROUTES.northSpur],
  ];
  for (const [name, pts] of extraRoutes) {
    let carry = 6.5;
    let idx = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1];
      const bx = pts[i + 1][0], bz = pts[i + 1][1];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 0.01) continue;
      const nx = -(bz - az) / segLen, nz = (bx - ax) / segLen;
      const heading = Math.atan2(bx - ax, bz - az);
      let d = carry;
      while (d < segLen) {
        const t = d / segLen;
        const side = idx % 2 ? 1 : -1;
        const x = ax + (bx - ax) * t + nx * side * 5.4;
        const z = az + (bz - az) * t + nz * side * 5.4;
        // Avoid doubling up right next to existing Long Run lamps or right on top of the Settlement fire
        if (Math.hypot(x - PLACES.settlement.x, z - PLACES.settlement.z) > 12) {
          let dup = false;
          for (let j = Math.max(0, lamps.length - 12); j < lamps.length; j++) {
            if (Math.hypot(lamps[j].x - x, lamps[j].z - z) < 9.5) { dup = true; break; }
          }
          if (!dup) {
            lamps.push({ x, y: h(x, z), z, ry: heading + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5), route: name });
          }
        }
        d += 13;
        idx++;
      }
      carry = d - segLen;
    }
  }
  return lamps;
}

export function buildRunRocks() {
  const rocks = [];
  for (let k = 0; k < 44; k++) {
    const z = 18 + k * 19.5 + hash(k, 71) * 9;
    const side = hash(k, 73) > 0.5 ? 1 : -1;
    const x = runX(z) + side * (13.5 + hash(k, 79) * 42);
    if (nearLandmark(x, z) || pathDist(x, z) < 10) continue;
    const s = 0.65 + hash(k, 83) * 1.15;
    rocks.push({ x, y: h(x, z) - 0.12, z, ry: hash(k, 89) * 6.28, s });
  }
  return rocks;
}

// Deterministic streamed chunk generator (120 m x 120 m cells) for the entire 2.4 x 1.6 km valley.
// Produces sparse sculpted pine stands (denser at Tally Woods) and snow-capped rocks with zero popping.
export const CHUNK_SIZE = 120;

export function generateChunk(cx, cz) {
  const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
  const trees = [];
  const rocks = [];
  if (x0 < VALLEY.xMin - CHUNK_SIZE || x0 > VALLEY.xMax + CHUNK_SIZE || z0 < VALLEY.zMin - CHUNK_SIZE || z0 > VALLEY.wallZ - 20) {
    return { cx, cz, trees, rocks };
  }

  // Tally Woods gets a dense, unmistakable northern pine forest; rest of valley stays airy
  const midX = x0 + CHUNK_SIZE * 0.5, midZ = z0 + CHUNK_SIZE * 0.5;
  const inWoods = Math.hypot(midX - PLACES.tallyWoods.x, midZ - PLACES.tallyWoods.z) < 235;
  const attempts = inWoods ? 148 : 12;

  for (let k = 0; k < attempts; k++) {
    const seed = cx * 73856093 ^ cz * 19349663 ^ (k * 83492791);
    const tx = x0 + hash(seed, 1) * CHUNK_SIZE;
    const tz = z0 + hash(seed, 2) * CHUNK_SIZE;
    if (tz > VALLEY.wallZ - 32 || tz < VALLEY.zMin + 10) continue;
    // Keep chopping clearing around Tally Woods stumps (340, 360) open while surrounding it with dense tall pines
    const dWoodsCenter = Math.hypot(tx - PLACES.tallyWoods.x, tz - PLACES.tallyWoods.z);
    if (dWoodsCenter < 12.5) continue;
    const nearWoodsCore = dWoodsCenter < 155;
    const minPath = nearWoodsCore ? 7.6 : (inWoods ? 8.4 : 10.5);
    if (pathDist(tx, tz) < minPath) continue;
    if (nearLandmark(tx, tz)) continue;
    // Keep the 3 alpine ski descent chutes cleanly gladed so high-speed ski lines stay clear!
    let inChute = false;
    for (const ch of SKI_DESCENTS) {
      const vx = ch.endX - ch.startX, vz = ch.endZ - ch.startZ;
      const len = Math.hypot(vx, vz);
      const s = ((tx - ch.startX) * vx + (tz - ch.startZ) * vz) / len;
      const lat = Math.abs(((tx - ch.startX) * (-vz) + (tz - ch.startZ) * vx) / len);
      if (s > -15 && s < len + 15 && lat < 18) { inChute = true; break; }
    }
    if (inChute) continue;
    // Avoid overlapping Milestone 1's exact Long Run corridor trees
    if (Math.abs(tx - runX(tz)) < 48 && tz >= -20 && tz <= 890) continue;

    const grove = fbm(tx * 0.018 + 3.2, tz * 0.018 + 7.1);
    if (!inWoods && grove < 0.47) continue;
    if (inWoods && !nearWoodsCore && grove < 0.20) continue;

    const s = (nearWoodsCore ? 1.12 : (inWoods ? 0.98 : 0.78)) + hash(seed, 3) * (nearWoodsCore ? 1.35 : 0.95);
    trees.push({
      x: tx, z: tz, y: h(tx, tz) - 0.25,
      ry: hash(seed, 4) * 6.28,
      sx: s, sy: s * (1 + hash(seed, 5) * 0.30),
      r: 0.72 * s,
    });
  }

  for (let k = 0; k < 4; k++) {
    const seed = cx * 1299709 ^ cz * 2750159 ^ (k * 104729);
    const rx = x0 + hash(seed, 6) * CHUNK_SIZE;
    const rz = z0 + hash(seed, 7) * CHUNK_SIZE;
    if (rz > VALLEY.wallZ - 26 || rz < VALLEY.zMin + 10) continue;
    if (pathDist(rx, rz) < 12) continue;
    if (nearLandmark(rx, rz)) continue;
    if (Math.abs(rx - runX(rz)) < 48 && rz >= -20 && rz <= 890) continue;
    if (hash(seed, 8) < 0.45) continue;
    const s = 0.65 + hash(seed, 9) * 1.1;
    rocks.push({ x: rx, y: h(rx, rz) - 0.12, z: rz, ry: hash(seed, 10) * 6.28, s });
  }

  return { cx, cz, trees, rocks };
}

// Camp shed rows perched up on the visible ridge crest overlooking Your Settlement,
// stepped cleanly across three tiers so every shed's lit windows read from the fire at night!
export function buildCampSheds() {
  const sheds = [];
  const fx = PLACES.settlement.x, fz = PLACES.settlement.z;
  const ux = -0.5, uz = 0.8660254;
  const vx = -0.8660254, vz = -0.5;
  const rows = [
    { s: 98,  tOff: -3.2 },
    { s: 114, tOff:  3.6 },
    { s: 132, tOff: -1.8 },
  ];
  for (let r = 0; r < rows.length; r++) {
    const { s, tOff } = rows[r];
    for (let c = -2; c <= 2; c++) {
      const t = c * 14.5 + tOff;
      const x = fx + ux * s + vx * t;
      const z = fz + uz * s + vz * t;
      sheds.push({
        id: sheds.length,
        x, y: h(x, z) - 0.18, z,
        ry: Math.atan2(fx - x, fz - z), // +Z windows face directly towards the settlement fire
        s: 1.24,
        lit: true,
      });
    }
  }
  return sheds;
}

// Solid circle colliders for all bunkers, camp sheds, and placed settlement buildings (Part 1).
// Smooth circles/capsules let sleigh, skis, and walking players slide round cleanly without ever sticking.
export const BUILDING_COLLIDER_RADIUS = {
  cabin: 2.65,
  kennel: 1.65,
  workshop: 3.05,
  glasshouse: 2.55,
  hall: 4.15,
  belfry: 1.95,
  tree: 1.95,
  lampPost: 0.45,
};

export function buildSolidObstacles(settlementBuildings = []) {
  const list = [];
  // 1) All five Bunker Row hills/mounds (entry stays reachable at d < 13.5 m)
  for (const b of BUNKERS) {
    list.push({ kind: 'bunker', id: b.id, x: b.x, z: b.z, r: 6.2 });
  }
  // 2) All 15 Camp sheds (9 m x 3 m arched barrels modelled as 3 overlapping circles along shed axis)
  for (const sh of buildCampSheds()) {
    const ux = Math.cos(sh.ry), uz = -Math.sin(sh.ry);
    for (const off of [-2.85, 0, 2.85]) {
      list.push({ kind: 'shed', id: sh.id, x: sh.x + ux * off, z: sh.z + uz * off, r: 1.95 });
    }
  }
  // 3) All placed settlement buildings
  for (const b of settlementBuildings || []) {
    const r = BUILDING_COLLIDER_RADIUS[b.model] || 2.4;
    if (b.model === 'lampPost') {
      // Thin path lamps — small post collider at center so players weave freely
      list.push({ kind: 'building', id: b.id, x: b.x, z: b.z, r });
    } else {
      list.push({ kind: 'building', id: b.id, x: b.x, z: b.z, r });
    }
  }
  return list;
}
