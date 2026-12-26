// Part 7: One unified deterministic wind field for the entire world (ground + sky).
// Ground drifts, pines, smoke, flags, scarf, lake gusts, sky woodblock ribbons, and the 6 Wind Rivers
// ALL query windAt(x, y, z, t). Pure JS — zero Three.js dependency, runs directly in Node tests.

import { TAU, clamp, mix, smooth, noise } from '../../art-direction/js/kit.js';
import { PLACES, CLOUD_DECK } from './land.js';

// Six great looping Wind Rivers across the sky (5..7 currents, including one back to the Sky City
// and one passing high right over Your Settlement!).
export const WIND_RIVERS = [
  {
    id: 'cityReturn',
    name: 'City Current',
    // Loops from the southern valley up and straight back toward the Sky City!
    cx: -10, cy: 332, cz: 465,
    rx: 155, rz: 190,
    yAmp: 16, yFreq: 2, yPhase: 0.4,
    wobbleX: 28, wobbleZ: 22,
    radius: 30,
    speed: 74,
    dir: 1,
  },
  {
    id: 'settlementLoop',
    name: 'Settlement Current',
    // Passes high directly above Your Settlement (-160, 480) overlooking the cloud gap!
    cx: -195, cy: 326, cz: 440,
    rx: 135, rz: 155,
    yAmp: 14, yFreq: 2, yPhase: 1.1,
    wobbleX: 24, wobbleZ: 18,
    radius: 30,
    speed: 73,
    dir: -1,
  },
  {
    id: 'northArch',
    name: 'Arch Current',
    // Sweeps under & around the monumental Northern Cloud Arch and past the Colossus!
    cx: 135, cy: 336, cz: 615,
    rx: 165, rz: 145,
    yAmp: 20, yFreq: 2, yPhase: 2.0,
    wobbleX: 30, wobbleZ: 24,
    radius: 30,
    speed: 75,
    dir: 1,
  },
  {
    id: 'westShelf',
    name: 'Tally Current',
    // Wide golden loop gliding along the western cloud shelf above Tally Woods!
    cx: 270, cy: 318, cz: 365,
    rx: 145, rz: 165,
    yAmp: 15, yFreq: 3, yPhase: 0.2,
    wobbleX: 25, wobbleZ: 25,
    radius: 29,
    speed: 72,
    dir: 1,
  },
  {
    id: 'kettleSpiral',
    name: 'Kettle Current',
    // Curves across the eastern expanse over Kettle Lake & the Camp smoke plumes!
    cx: -345, cy: 322, cz: 390,
    rx: 130, rz: 160,
    yAmp: 18, yFreq: 2, yPhase: 2.7,
    wobbleX: 22, wobbleZ: 20,
    radius: 29,
    speed: 73,
    dir: -1,
  },
  {
    id: 'highAnvil',
    name: 'Anvil Current',
    // High-altitude express current soaring past the monumental Anvil clouds!
    cx: 15, cy: 358, cz: 500,
    rx: 255, rz: 230,
    yAmp: 14, yFreq: 3, yPhase: 1.5,
    wobbleX: 36, wobbleZ: 30,
    radius: 32,
    speed: 75,
    dir: 1,
  },
];

// Monumental, huge and few sky cloud formations (anvils, fly-under arches, long shelves),
// leaving big quiet stretches of empty sky AND clear open holes above Settlement & Camp!
export const SKY_CLOUDS = [
  // 4 Long Sweeping Cloud Shelves forming the sculpted sea around the Settlement & Camp holes
  { id: 'shelfSouth', kind: 'shelf', x: -30,  y: 282, z: 250, rx: 145, ry: 22, rz: 95,  ryRot: 0.14 },
  { id: 'shelfWest',  kind: 'shelf', x: 255,  y: 286, z: 430, rx: 120, ry: 24, rz: 155, ryRot: -0.18 },
  { id: 'shelfEast',  kind: 'shelf', x: -380, y: 284, z: 540, rx: 115, ry: 22, rz: 145, ryRot: 0.22 },
  { id: 'shelfNorth', kind: 'shelf', x: 45,   y: 280, z: 805, rx: 180, ry: 24, rz: 95,  ryRot: -0.08 },
  // 3 Towering Flat-Topped Anvil Clouds
  { id: 'anvilWest',  kind: 'anvil', x: 185,  y: 312, z: 685, rx: 78,  ry: 46, rz: 66,  ryRot: 0.35 },
  { id: 'anvilEast',  kind: 'anvil', x: -295, y: 308, z: 295, rx: 72,  ry: 44, rz: 62,  ryRot: -0.4 },
  { id: 'anvilFar',   kind: 'anvil', x: 145,  y: 305, z: 225, rx: 68,  ry: 40, rz: 56,  ryRot: 0.2 },
  // 2 Monumental Cloud Arches you can literally fly UNDER or skim OVER!
  { id: 'archNorth',  kind: 'arch',  x: 115,  y: 310, z: 540, span: 96, height: 52, thick: 22, ryRot: 0.42 },
  { id: 'archSouth',  kind: 'arch',  x: -95,  y: 306, z: 345, span: 88, height: 48, thick: 20, ryRot: -0.52 },
];

// Evaluate exact 3D point and unit tangent along a Wind River loop for parameter s in [0, 1).
export function sampleRiver(river, s) {
  const a = ((s % 1) + 1) % 1 * TAU * river.dir;
  const da = TAU * river.dir;
  const x = river.cx + Math.cos(a) * river.rx + Math.sin(a * 2) * river.wobbleX;
  const z = river.cz + Math.sin(a) * river.rz + Math.cos(a * 2) * river.wobbleZ;
  const y = river.cy + Math.sin(a * river.yFreq + river.yPhase) * river.yAmp;

  const dx = (-Math.sin(a) * river.rx + Math.cos(a * 2) * 2 * river.wobbleX) * da;
  const dz = (Math.cos(a) * river.rz - Math.sin(a * 2) * 2 * river.wobbleZ) * da;
  const dy = (Math.cos(a * river.yFreq + river.yPhase) * river.yFreq * river.yAmp) * da;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { x, y, z, tx: dx / len, ty: dy / len, tz: dz / len };
}

// Find the closest point & parameter s on a Wind River to (x, y, z) (fast 2-pass coarse + refine).
export function nearestOnRiver(river, x, y, z) {
  let bestS = 0, bestD2 = Infinity;
  const N = 32;
  for (let i = 0; i < N; i++) {
    const s = i / N;
    const pt = sampleRiver(river, s);
    const d2 = (pt.x - x) ** 2 + (pt.y - y) ** 2 * 1.6 + (pt.z - z) ** 2;
    if (d2 < bestD2) { bestD2 = d2; bestS = s; }
  }
  // Local refinement around bestS
  let step = 0.5 / N;
  for (let k = 0; k < 5; k++) {
    for (const sgn of [-1, 1]) {
      const cand = bestS + sgn * step;
      const pt = sampleRiver(river, cand);
      const d2 = (pt.x - x) ** 2 + (pt.y - y) ** 2 * 1.6 + (pt.z - z) ** 2;
      if (d2 < bestD2) { bestD2 = d2; bestS = cand; }
    }
    step *= 0.5;
  }
  const pt = sampleRiver(river, bestS);
  const dist = Math.hypot(pt.x - x, (pt.y - y) * 1.25, pt.z - z);
  return { river, s: ((bestS % 1) + 1) % 1, dist, ...pt };
}

// Check whether a flying sleigh at (x, y, z) is skimming a cloud top, inside a cloud, or in clear sky.
export function cloudSurfaceAt(x, y, z) {
  let skimming = false;
  let insideCloud = false;
  let cloudTopY = -1e9;
  let cloudId = null;

  for (let i = 0; i < SKY_CLOUDS.length; i++) {
    const c = SKY_CLOUDS[i];
    const ca = Math.cos(-c.ryRot), sa = Math.sin(-c.ryRot);
    const lx = (x - c.x) * ca - (z - c.z) * sa;
    const lz = (x - c.x) * sa + (z - c.z) * ca;

    if (c.kind === 'arch') {
      // Sweeping fly-under arch: open tunnel underneath (|lx| < span*0.36 && y < c.y + height*0.58),
      // skimmable crown on top!
      const nx = lx / (c.span * 0.55);
      const nz = lz / (c.thick * 1.15);
      if (Math.abs(nx) <= 1.1 && Math.abs(nz) <= 1.1) {
        const crownY = c.y + c.height * Math.max(0, 1 - nx * nx * 0.85);
        const underY = crownY - c.thick * 1.15;
        if (y >= crownY - 2 && y <= crownY + 11.5) {
          skimming = true;
          if (crownY > cloudTopY) { cloudTopY = crownY; cloudId = c.id; }
        } else if (y > underY && y < crownY - 2 && Math.abs(nx) <= 0.98) {
          insideCloud = true;
          cloudId = c.id;
        }
      }
    } else {
      // Shelf or Anvil plateau
      const rNorm = Math.hypot(lx / c.rx, lz / c.rz);
      if (rNorm <= 1.05) {
        const dome = Math.cos(clamp(rNorm, 0, 1) * Math.PI * 0.5);
        const topY = c.y + c.ry * (c.kind === 'anvil' ? Math.pow(dome, 0.35) : Math.pow(dome, 0.55));
        const botY = c.y - c.ry * 0.55;
        // Keep Settlement & Camp sky holes cleanly clear!
        const dSet = Math.hypot(x - PLACES.settlement.x, z - PLACES.settlement.z);
        const dCamp = Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z);
        if (dSet < 72 || dCamp < 52) continue;

        if (y >= topY - 2.5 && y <= topY + 11.0) {
          skimming = true;
          if (topY > cloudTopY) { cloudTopY = topY; cloudId = c.id; }
        } else if (y >= botY && y < topY - 2.5) {
          insideCloud = true;
          cloudId = c.id;
        }
      }
    }
  }
  return { skimming, insideCloud, cloudTopY: cloudTopY > -1e8 ? cloudTopY : CLOUD_DECK.topY, cloudId };
}

// ONE WIND FOR THE WHOLE WORLD — ground & sky both call windAt(x, y, z, t).
export function windAt(x, y, z, t = 0) {
  // Prevailing Arctic flow across the entire valley & upper sky
  const globalDir = 0.62 + Math.sin(t * 0.045) * 0.28 + (noise(x * 0.0014 + t * 0.015, z * 0.0014 - t * 0.01) - 0.5) * 0.55;
  const bx = Math.sin(globalDir);
  const bz = Math.cos(globalDir);

  // Rolling gust fronts sweeping across the valley & Kettle Lake so you SEE gusts crossing the lake before they hit!
  const waveCoord = (x * bx + z * bz) * 0.014 - t * 0.62;
  const gust = smooth(0.18, 0.92, 0.5 + 0.5 * Math.sin(waveCoord + noise(x * 0.004, z * 0.004) * 2.4));

  // Altitude strength: brisk Arctic drift on ground (6..16 m/s), richer breeze in sky (14..26 m/s)
  const altBlend = smooth(80, 290, y);
  const baseSpeed = mix(6.5 + gust * 9.5, 15.0 + gust * 11.0, altBlend);

  let vx = bx * baseSpeed;
  let vy = Math.sin(t * 0.4 + x * 0.01) * (0.4 + altBlend * 1.1);
  let vz = bz * baseSpeed;
  let speed = baseSpeed;
  let activeRiver = null;

  // Check the 6 great looping Wind Rivers above the valley floor!
  if (y > 235) {
    let best = null;
    for (let i = 0; i < WIND_RIVERS.length; i++) {
      const hit = nearestOnRiver(WIND_RIVERS[i], x, y, z);
      if (hit.dist < hit.river.radius && (!best || hit.dist < best.dist)) {
        best = hit;
      }
    }
    if (best) {
      const strength = smooth(best.river.radius, best.river.radius * 0.22, best.dist);
      const rSpd = best.river.speed;
      vx = mix(vx, best.tx * rSpd, strength);
      vy = mix(vy, best.ty * rSpd, strength);
      vz = mix(vz, best.tz * rSpd, strength);
      speed = Math.hypot(vx, vy, vz);
      activeRiver = {
        id: best.river.id,
        name: best.river.name,
        dist: best.dist,
        radius: best.river.radius,
        s: best.s,
        strength,
        targetSpeed: rSpd,
        tx: best.tx,
        ty: best.ty,
        tz: best.tz,
      };
    }
  }

  return {
    vx, vy, vz,
    speed,
    dir: Math.atan2(vx, vz),
    gust,
    river: activeRiver,
  };
}
