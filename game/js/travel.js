// Movement physics for Permafrost: husky sleigh, skis (F), walking/running on foot, and calling dogs (C).
// Fixed 1/60 s step, deterministic seeded hash only, zero Math.random(), pure Node-compatible.

import { clamp, mix, hash } from '../../art-direction/js/kit.js';
import { h, normalAt, runX, VALLEY, CLOUD_DECK } from './land.js';
import { windAt, cloudSurfaceAt } from './wind.js';
import { DOG_ROSTER, PROPOSALS } from './open.js';

export const DT = 1 / 60;

// Working tuning values (Section 7):
// Sleigh: cruise 16 m/s, full 26 m/s, downhill with burst 38 m/s; ~2.5 s to reach cruise.
// Skis: 8 to 32 m/s, driven by slope; herringbone step uphill.
// Foot: walk 3.2 m/s, run 5.2 m/s.
export const SLEIGH_CFG = {
  cruiseSpeed: 16.0,
  fullSpeed: 26.0,
  burstMax: 38.0,
  accelToCruise: 6.8,
  pullAccel: 6.2,
  burstAccel: 11.5,
  brakeDecel: 20.0,
  gravity: 11.2,
  airGravity: 13.5,
  maxLeadAngle: 0.76,
  steerRate: 2.9,
  ropeFollowRate: 3.2,
  lateralGrip: 3.4,
  driftGrip: 1.5,
  launchThreshold: 0.85,
  tipDuration: 1.5,
  patRangeSpeed: 3.2,
};

export const SKI_CFG = {
  minGlide: 8.0,
  maxSpeed: 32.0,
  herringboneSpeed: 3.6,
  gravity: 15.2,
  airGravity: 13.8,
  carveRate: 2.35,
  ploughDecel: 18.0,
  jumpVel: 6.2,
};

export const FOOT_CFG = {
  walkSpeed: 3.2,
  runSpeed: 5.2,
  turnRate: 3.4,
  jumpVel: 5.0,
  airGravity: 15.0,
};

// Reindeer sleigh flying (Milestone 6 + Part 7): 18 to 55 m/s normally, up to 75 m/s in Wind Rivers,
// easy to hold level, 16-24 s climb from the break to clear sky above the clouds, cannot crash or strand.
export const FLY_CFG = {
  minSpeed: 18.0,
  cruiseSpeed: 32.0,
  maxSpeed: 55.0,
  riverMaxSpeed: 75.0,
  climbSpeed: 12.8,   // ~18-21 s climb from valley/break to cloud top (292 m) — squarely in 16-24 s!
  diveSpeed: 15.0,
  turnRate: 1.05,
  floorCushion: 10.0, // Soft cushion above snow so flying can never crash
  maxAlt: 430.0,
};

export function createSleighState(startZ = 4) {
  const x = runX(startZ);
  const y = h(x, startZ);
  const nextX = runX(startZ + 4);
  const yaw = Math.atan2(nextX - x, 4);
  const [, , , gx, gz] = normalAt(x, startZ);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const slope = gx * fx + gz * fz;
  const initSpeed = 4.5;
  return {
    mode: 'sleigh', // 'sleigh' | 'skis' | 'foot'
    x, y, z: startZ,
    vx: fx * initSpeed,
    vy: slope * initSpeed,
    vz: fz * initSpeed,
    speed: initSpeed,
    yaw,
    dogYaw: yaw,
    yawRate: 0,
    pitch: -Math.atan(slope),
    roll: 0,
    steerVisual: 0,
    grounded: true,
    airTime: 0,
    landingBurst: 0,
    landingClean: 0,
    jumpHeld: false,
    jumpCharge: 0,
    crouch: 0,
    jumpBuffer: 0,
    coyoteTime: 0.10,
    jumpedThisAir: false,
    jumpWaveT: 9,
    ropeSlack: 0,
    driftTime: 0,
    driftBoost: 0,
    lateralSpeed: 0,
    burstFuel: 1.0,
    bursting: false,
    braking: false,
    tucking: false,
    herringbone: 0,
    walkCycle: 0,
    stoppedTime: 0,
    tipped: 0,
    tipSide: 1,
    barkTimer: 0,
    patTimer: 0,
    patDogIndex: 0,
    autoCruise: true,
    runTime: 0,
    finished: false,
    finishTime: null,
    jumpsCleared: 0,
    distance: 0,
    skiFastStreak: 0,
    t: 0,
    // Parked sleigh location & dog-call homing state when travelling on skis or foot
    sleigh: {
      x, y, z: startZ,
      yaw, dogYaw: yaw,
      pitch: -Math.atan(slope),
      roll: 0,
      speed: 0,
      calling: false,
      callTimer: 0,
    },
    dogs: DOG_ROSTER.map((d, i) => ({
      ...d,
      displayName: PROPOSALS.dogNames ? d.name : `Dog ${i + 1}`,
      phase: hash(i + 1, 7) * 0.45,
      shake: 0,
      lookBack: 0,
      x, y, z: startZ + 3.4 + d.row * 1.75,
      yaw, pitch: 0,
    })),
  };
}

export function resetRun(st) {
  const fresh = createSleighState(4);
  Object.assign(st, fresh);
  return st;
}

// F swaps travel mode cleanly:
// - On sleigh -> steps onto skis (parks sleigh neatly beside you).
// - On skis -> hops back on sleigh if within 10 m, otherwise steps out onto foot.
// - On foot -> hops on sleigh if within 8 m, otherwise clips into skis.
export function swapMode(st) {
  if (st.tipped > 0 || st.mode === 'flying' || st.mode === 'terrace') return st.mode;
  const dSleigh = Math.hypot(st.x - st.sleigh.x, st.z - st.sleigh.z);

  if (st.mode === 'sleigh') {
    // Park sleigh right where we are, step slightly aside onto skis carrying gentle momentum
    syncParkedSleigh(st);
    const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
    st.mode = 'skis';
    st.x += rx * 1.5;
    st.z += rz * 1.5;
    st.y = h(st.x, st.z);
    st.vx *= 0.65;
    st.vz *= 0.65;
    st.speed = Math.hypot(st.vx, st.vz);
    st.grounded = true;
    st.autoCruise = false;
    st.sleigh.calling = false;
    st.sleigh.speed = 0;
    return st.mode;
  }

  if (st.mode === 'skis') {
    if (dSleigh <= 10.0) {
      mountSleigh(st);
    } else {
      st.mode = 'foot';
      st.vx *= 0.3;
      st.vz *= 0.3;
      st.speed = Math.hypot(st.vx, st.vz);
      st.grounded = true;
      st.roll = 0;
      st.pitch = 0;
    }
    return st.mode;
  }

  // On foot
  if (dSleigh <= 8.5) {
    mountSleigh(st);
  } else {
    st.mode = 'skis';
    st.grounded = true;
  }
  return st.mode;
}

export function mountSleigh(st) {
  st.mode = 'sleigh';
  st.x = st.sleigh.x;
  st.z = st.sleigh.z;
  st.y = h(st.x, st.z);
  st.yaw = st.sleigh.yaw;
  st.dogYaw = st.sleigh.yaw;
  st.vx = 0; st.vy = 0; st.vz = 0;
  st.speed = 0;
  st.grounded = true;
  st.autoCruise = false;
  st.sleigh.calling = false;
  st.sleigh.speed = 0;
}

// C calls the dogs from anywhere in the valley — they trot cleanly over to your side.
export function callDogs(st) {
  if (st.mode === 'sleigh' || st.mode === 'flying' || st.mode === 'terrace') return false;
  st.sleigh.calling = true;
  st.sleigh.callTimer = 0;
  st.barkTimer = 0.8;
  // Fix #9: Lower fast-reposition threshold to 95 m so calling dogs from across the valley never waits > 4.5 s!
  const dist = Math.hypot(st.x - st.sleigh.x, st.z - st.sleigh.z);
  if (dist > 95) {
    const bx = st.x - Math.sin(st.yaw) * 40;
    const bz = clamp(st.z - Math.cos(st.yaw) * 40, VALLEY.zMin + 20, VALLEY.gateZ - 6);
    st.sleigh.x = clamp(bx, VALLEY.xMin + 30, VALLEY.xMax - 30);
    st.sleigh.z = bz;
    st.sleigh.y = h(st.sleigh.x, st.sleigh.z);
    st.sleigh.yaw = Math.atan2(st.x - st.sleigh.x, st.z - st.sleigh.z);
    st.sleigh.dogYaw = st.sleigh.yaw;
  }
  return true;
}

function syncParkedSleigh(st) {
  st.sleigh.x = st.x;
  st.sleigh.y = st.y;
  st.sleigh.z = st.z;
  st.sleigh.yaw = st.yaw;
  st.sleigh.dogYaw = st.dogYaw;
  st.sleigh.pitch = st.pitch;
  st.sleigh.roll = st.roll;
  st.sleigh.speed = st.speed;
}

// Restore a saved player position cleanly onto the snow, pushed clear of any solid obstacle (Part 1).
export function restorePlayerFromSave(st, playerPos, obstacles = []) {
  if (!playerPos || !Number.isFinite(playerPos.x) || !Number.isFinite(playerPos.z)) return false;
  const x = clamp(playerPos.x, VALLEY.xMin + 30, VALLEY.xMax - 30);
  const z = clamp(playerPos.z, VALLEY.zMin + 24, VALLEY.gateZ - 6);
  const yaw = Number.isFinite(playerPos.yaw) ? playerPos.yaw : 0;
  const mode = ['sleigh', 'skis', 'foot'].includes(playerPos.mode) ? playerPos.mode : 'sleigh';

  st.mode = mode;
  st.x = x;
  st.z = z;
  st.yaw = yaw;
  st.dogYaw = yaw;
  st.vx = 0; st.vy = 0; st.vz = 0; st.speed = 0;
  st.grounded = true;
  st.autoCruise = false;
  st.pitch = 0; st.roll = 0;
  resolveSolidObstacles(st, obstacles, mode === 'sleigh' ? 1.5 : 0.85);
  st.y = h(st.x, st.z);

  // Place parked sleigh & dogs cleanly beside or beneath the player on the snow
  st.sleigh.x = st.x;
  st.sleigh.z = st.z;
  st.sleigh.y = st.y;
  st.sleigh.yaw = st.yaw;
  st.sleigh.dogYaw = st.yaw;
  st.sleigh.speed = 0;
  st.sleigh.calling = false;
  updateDogsFromAnchor(st, st.sleigh, DT, false);
  return true;
}

// Smoothly slide sleigh, skis, or walking player round solid buildings, camp sheds, and bunkers (never sticks!).
export function resolveSolidObstacles(st, obstacles, pad) {
  if (!obstacles || !obstacles.length) return false;
  let hit = false;
  // Two passes resolve tight pairs cleanly without jitter or snagging
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const minD = ob.r + pad;
      const dx = st.x - ob.x, dz = st.z - ob.z;
      if (Math.abs(dx) > minD || Math.abs(dz) > minD) continue;
      const d = Math.hypot(dx, dz);
      if (d < minD) {
        hit = true;
        const nx = d > 0.001 ? dx / d : Math.sin(st.yaw);
        const nz = d > 0.001 ? dz / d : Math.cos(st.yaw);
        st.x = ob.x + nx * (minD + 0.02);
        st.z = ob.z + nz * (minD + 0.02);
        // Project velocity onto tangent so bumping slides smoothly around the curve without stopping dead
        const vn = st.vx * nx + st.vz * nz;
        if (vn < 0) {
          st.vx -= vn * nx;
          st.vz -= vn * nz;
          st.vx *= 0.94;
          st.vz *= 0.94;
          st.speed = Math.hypot(st.vx, st.vz);
        }
      }
    }
  }
  return hit;
}

// Unified fixed-step dispatcher (keeps stepSleigh export for Milestone 1 tests).
// Optional `perks` (from getTradeBonuses) applies earned trade unlocks & Hot Broth warmth;
// omitted or Level 1 keeps sleigh physics 100% identical to Milestone 1!
export function stepPlayer(st, input, trees = [], dt = DT, obstacles = [], perks = null) {
  if (st.mode === 'flying') return stepFlying(st, input, dt);
  if (st.mode === 'terrace') return stepTerrace(st, input, dt);
  if (st.mode === 'sleigh') return stepSleigh(st, input, trees, dt, obstacles, perks);
  if (st.mode === 'skis') return stepSkis(st, input, trees, dt, obstacles, perks);
  return stepFoot(st, input, trees, dt, obstacles, perks);
}

// Launch into reindeer flight (free per OPEN.flyingCost = null).
export function startFlying(st, fromSpot = null) {
  if (st.mode === 'sleigh') syncParkedSleigh(st);
  const sx = fromSpot ? fromSpot.x : st.x;
  const sz = fromSpot ? fromSpot.z : st.z;
  const sy = fromSpot && fromSpot.y !== undefined ? fromSpot.y : Math.max(h(sx, sz) + 4, st.y + 4);
  st.mode = 'flying';
  st.x = sx;
  st.y = sy;
  st.z = sz;
  // Face along the valley toward the Sky City so climbing frames clouds & sky city cleanly
  st.yaw = fromSpot?.yaw !== undefined ? fromSpot.yaw : Math.atan2(CLOUD_DECK.cityX - sx, CLOUD_DECK.cityZ - sz);
  st.speed = 24.0;
  st.vx = Math.sin(st.yaw) * st.speed;
  st.vz = Math.cos(st.yaw) * st.speed;
  st.vy = 4.5;
  st.pitch = -0.14;
  st.roll = 0;
  st.grounded = false;
  st.flightClimbTime = 0;
  st.brokeCloudsAt = sy >= CLOUD_DECK.topY ? 0 : null;
  return st;
}

// Land safely: on the Sky City marble terrace if nearby, otherwise gently on the valley snow below.
// Never strands or crashes the player.
export function landFromFlight(st) {
  if (st.mode !== 'flying') return null;
  const dCity = Math.hypot(st.x - CLOUD_DECK.cityX, st.z - CLOUD_DECK.cityZ);
  if (dCity < 55 && st.y > CLOUD_DECK.topY - 25) {
    // Land cleanly on the front terrace facing the Colossus & Santa's Hall entrance
    st.mode = 'terrace';
    st.x = CLOUD_DECK.cityX;
    st.y = CLOUD_DECK.cityY + 0.1;
    st.z = CLOUD_DECK.cityZ - 19.5;
    st.yaw = 0; // facing +Z toward the Colossus & hall
    st.vx = 0; st.vy = 0; st.vz = 0; st.speed = 0;
    st.pitch = 0; st.roll = 0; st.grounded = true;
    return 'terrace';
  }
  // Land cleanly back in the valley (never stranded!)
  st.mode = 'sleigh';
  st.x = clamp(st.x, VALLEY.xMin + 40, VALLEY.xMax - 40);
  st.z = clamp(st.z, VALLEY.zMin + 40, VALLEY.gateZ - 6);
  st.y = h(st.x, st.z);
  st.vx = Math.sin(st.yaw) * 8;
  st.vz = Math.cos(st.yaw) * 8;
  st.vy = 0;
  st.speed = 8;
  st.pitch = 0; st.roll = 0; st.grounded = true;
  st.dogYaw = st.yaw;
  syncParkedSleigh(st);
  return 'valley';
}

// Reindeer flight physics (18..55 m/s, up to 75 m/s in Wind Rivers, cloud-top Space bounce,
// 16-24 s climb through cloud rags & storm to clear sky, self-levelling, never crashes or strands).
export function stepFlying(st, input, dt = DT) {
  st.t += dt;
  const steerIn = clamp(input.steer || 0, -1, 1);
  const pitchIn = clamp(input.throttle || 0, -1, 1); // W = climb, S = dive, release = hold level!
  const burstIn = !!input.burst;
  const jumpIn = !!input.jump;

  // Query unified wind field (Part 7) and monumental cloud tops!
  const w = windAt(st.x, st.y, st.z, st.t);
  const cs = cloudSurfaceAt(st.x, st.y, st.z);
  st.cloudSkim = cs.skimming ? 1 : 0;
  st.inCloud = cs.insideCloud ? 1 : 0;
  st.cloudTopY = cs.cloudTopY;

  // Space while skimming cloud tops bounces the team in a long, slow buoyant leap; otherwise Space brakes!
  if ((st.cloudBounceCd || 0) > 0) st.cloudBounceCd = Math.max(0, st.cloudBounceCd - dt);
  if ((st.cloudBounceT || 0) > 0) st.cloudBounceT = Math.max(0, st.cloudBounceT - dt);
  const wantBounce = jumpIn && cs.skimming && (st.cloudBounceCd || 0) <= 0;
  const brakeIn = !!input.brake && !cs.skimming;
  if (wantBounce) {
    st.cloudBounceT = 2.4;
    st.cloudBounceCd = 1.6;
    st.vy = 16.5;
  }

  st.steerVisual += (steerIn - st.steerVisual) * (1 - Math.exp(-6 * dt));
  st.yaw = wrapAngle(st.yaw + steerIn * FLY_CFG.turnRate * dt);

  // Wind River riding: steer into a river and it takes you up to 75 m/s; steer hard away or brake to leave whenever you like!
  const river = w.river;
  const ridingRiver = !!(river && !brakeIn && Math.abs(steerIn) < 0.72);
  st.inRiver = ridingRiver ? river.id : null;
  const targetRiverBlend = ridingRiver ? clamp(river.strength, 0.25, 1) : 0;
  st.riverBlend = (st.riverBlend || 0) + (targetRiverBlend - (st.riverBlend || 0)) * (1 - Math.exp(-3.5 * dt));

  if (ridingRiver) {
    // Gently pull heading along the river current (player still owns A/D to leave cleanly anytime!)
    const riverYaw = Math.atan2(river.tx, river.tz);
    const yawDiff = wrapAngle(riverYaw - st.yaw);
    if (Math.abs(steerIn) < 0.25) {
      st.yaw = wrapAngle(st.yaw + yawDiff * (1.8 * river.strength) * dt);
    }
  }

  // Target airspeed: 18 (brake) .. 32 (cruise) .. 55 (burst) .. up to 75 m/s inside a Wind River!
  let targetSpeed = brakeIn ? FLY_CFG.minSpeed : (burstIn ? FLY_CFG.maxSpeed : FLY_CFG.cruiseSpeed);
  if (ridingRiver) {
    targetSpeed = Math.max(targetSpeed, mix(46, Math.min(FLY_CFG.riverMaxSpeed, river.targetSpeed), river.strength));
  }
  const maxAllowed = ridingRiver || (st.riverBlend || 0) > 0.05 ? FLY_CFG.riverMaxSpeed : FLY_CFG.maxSpeed;
  st.speed += (targetSpeed - st.speed) * (1 - Math.exp(-(ridingRiver ? 2.6 : 2.2) * dt));
  st.speed = clamp(st.speed, FLY_CFG.minSpeed, maxAllowed);

  // Easy to hold level: W climbs smoothly (~12.8 m/s), S dives, Space on cloud top does a long slow leap!
  if (st.cloudBounceT > 0) {
    // Long slow buoyant cloud-bounce arc (~2.4 s!)
    st.vy -= 6.8 * dt;
    if (pitchIn > 0.1) st.vy += pitchIn * 5.0 * dt;
  } else {
    let targetVy = 0;
    if (pitchIn > 0.05) targetVy = pitchIn * FLY_CFG.climbSpeed * (burstIn ? 1.1 : 1.0);
    else if (pitchIn < -0.05) targetVy = pitchIn * FLY_CFG.diveSpeed;
    else if (ridingRiver) targetVy = river.ty * st.speed * 0.45;
    st.vy += (targetVy - st.vy) * (1 - Math.exp(-4.5 * dt));
  }

  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
  st.vx = fx * st.speed;
  st.vz = fz * st.speed;
  st.x += st.vx * dt;
  st.y += st.vy * dt;
  st.z += st.vz * dt;

  // Soft valley airspace loop (keep smoothly over the valley & sky city so you never get lost)
  const maxR = 920;
  const dxC = st.x, dzC = st.z - 450;
  const distC = Math.hypot(dxC, dzC);
  if (distC > maxR) {
    const inward = Math.atan2(-dxC, -dzC);
    st.yaw = wrapAngle(st.yaw + wrapAngle(inward - st.yaw) * 1.4 * dt);
  }

  // Soft snow-cushion floor & ceiling — impossible to crash or fall through!
  const minY = h(st.x, st.z) + FLY_CFG.floorCushion;
  if (st.y < minY) { st.y = minY; st.vy = Math.max(0, st.vy); }
  if (st.y > FLY_CFG.maxAlt) { st.y = FLY_CFG.maxAlt; st.vy = Math.min(0, st.vy); }

  // Soft obstacle avoidance around the central Sky City drums & statue so you glide smoothly past or over
  const dCity = Math.hypot(st.x - CLOUD_DECK.cityX, st.z - CLOUD_DECK.cityZ);
  if (dCity < 27 && st.y > CLOUD_DECK.cityY - 12 && st.y < CLOUD_DECK.cityY + 4) {
    st.y = CLOUD_DECK.cityY + 4;
    st.vy = Math.max(0, st.vy);
  }
  if (dCity < 17 && st.y > CLOUD_DECK.cityY + 2 && st.y < CLOUD_DECK.cityY + 42) {
    const push = 17.5 / Math.max(dCity, 0.5);
    st.x = CLOUD_DECK.cityX + (st.x - CLOUD_DECK.cityX) * push;
    st.z = CLOUD_DECK.cityZ + (st.z - CLOUD_DECK.cityZ) * push;
  }

  // Track climb time until breaking cleanly through the cloud deck
  if (st.brokeCloudsAt === null) {
    st.flightClimbTime = (st.flightClimbTime || 0) + dt;
    if (st.y >= CLOUD_DECK.topY) st.brokeCloudsAt = +st.flightClimbTime.toFixed(2);
  }

  const targetPitch = clamp(-st.vy * 0.022, -0.34, 0.34);
  const targetRoll = clamp(-steerIn * 0.34, -0.38, 0.38);
  st.pitch += (targetPitch - st.pitch) * (1 - Math.exp(-5 * dt));
  st.roll += (targetRoll - st.roll) * (1 - Math.exp(-5 * dt));
  st.grounded = false;
  return st;
}

// Walking calmly on the Sky City marble terrace (radius 24.5 m around the Colossus).
export function stepTerrace(st, input, dt = DT) {
  st.t += dt;
  const steerIn = clamp(input.steer || 0, -1, 1);
  const throttleIn = clamp(input.throttle || 0, -1, 1);
  const runIn = !!input.burst;

  st.yaw = wrapAngle(st.yaw + steerIn * FOOT_CFG.turnRate * dt);
  const spd = throttleIn * (runIn ? FOOT_CFG.runSpeed : FOOT_CFG.walkSpeed);
  st.vx = Math.sin(st.yaw) * spd;
  st.vz = Math.cos(st.yaw) * spd;
  st.x += st.vx * dt;
  st.z += st.vz * dt;
  st.speed = Math.hypot(st.vx, st.vz);
  if (st.speed > 0.2) st.walkCycle += st.speed * dt * 2.1;

  // Keep safely on the marble terrace (cannot fall off edge or clip into middle drum!)
  const dx = st.x - CLOUD_DECK.cityX, dz = st.z - CLOUD_DECK.cityZ;
  const r = Math.hypot(dx, dz);
  if (r > 24.2) { st.x = CLOUD_DECK.cityX + (dx / r) * 24.2; st.z = CLOUD_DECK.cityZ + (dz / r) * 24.2; }
  if (r < 16.8) { st.x = CLOUD_DECK.cityX + (dx / (r || 1)) * 16.8; st.z = CLOUD_DECK.cityZ + (dz / (r || 1)) * 16.8; }
  st.y = CLOUD_DECK.cityY + 0.1;
  st.vy = 0; st.pitch = 0; st.roll = 0; st.grounded = true;
  return st;
}

// One deterministic fixed-step physics tick for the husky sleigh (dt = 1/60).
export function stepSleigh(st, input, trees = [], dt = DT, obstacles = [], perks = null) {
  st.t += dt;
  st.skiFastStreak = 0;
  const steerIn = clamp(input.steer || 0, -1, 1);
  const throttleIn = clamp(input.throttle || 0, -1, 1);
  const brakeIn = !!input.brake;
  const jumpIn = !!input.jump;
  const burstIn = !!input.burst;
  const steerMul = perks?.steerRateMul || 1.0;
  const burstDrainMul = perks?.burstDrainMul || 1.0;
  const burstRegenMul = perks?.burstRegenMul || 1.0;
  const driftThreshold = perks?.driftThreshold || 0.42;
  const driftBonusMul = perks?.driftBonusMul || 1.0;
  const uphillPullBonus = perks?.uphillPullBonus || 1.0;
  const warmthBurstAdd = perks?.warmthBurstSpeedAdd || 0;
  const warmthAccelMul = perks?.warmthBurstAccelMul || 1.0;
  const towDrag = perks?.towingPine ? 0.055 : 0;

  if (st.tipped > 0) {
    st.tipped = Math.max(0, st.tipped - dt);
    st.vx *= Math.exp(-6 * dt);
    st.vz *= Math.exp(-6 * dt);
    st.speed = Math.hypot(st.vx, st.vz);
    st.x += st.vx * dt;
    st.z += st.vz * dt;
    st.y = h(st.x, st.z);
    st.grounded = true;
    const tipAmt = Math.sin(Math.min(1, st.tipped / SLEIGH_CFG.tipDuration) * Math.PI);
    st.roll = st.tipSide * tipAmt * 0.85;
    st.braking = false;
    st.bursting = false;
    syncParkedSleigh(st);
    updateDogsFromAnchor(st, st.sleigh, dt, true);
    if (st.tipped === 0) {
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
      st.vx = fx * 7.5;
      st.vz = fz * 7.5;
      st.speed = 7.5;
      st.autoCruise = true;
    }
    return st;
  }

  if (!st.finished) st.runTime += dt;

  if (throttleIn > 0.1 || burstIn) st.autoCruise = true;
  if (brakeIn && st.speed < 1.0) st.autoCruise = false;
  if (throttleIn < -0.5 && st.speed < 1.2) st.autoCruise = false;

  if (input.pat && st.speed < SLEIGH_CFG.patRangeSpeed && st.patTimer <= 0) {
    st.patTimer = 1.4;
    st.patDogIndex = (st.patDogIndex + 1) % st.dogs.length;
  }
  if (st.patTimer > 0) st.patTimer = Math.max(0, st.patTimer - dt);
  if (st.landingBurst > 0) st.landingBurst = Math.max(0, st.landingBurst - dt);
  if (st.landingClean > 0) st.landingClean = Math.max(0, st.landingClean - dt);
  if (st.barkTimer > 0) st.barkTimer = Math.max(0, st.barkTimer - dt);
  if (st.driftBoost > 0) st.driftBoost = Math.max(0, st.driftBoost - dt);
  st.jumpWaveT = Math.min(9, (st.jumpWaveT ?? 9) + dt);

  // Part 2: Space jump input buffering (0.12 s pre-land) & coyote time (0.10 s post-edge)
  const jumpJustPressed = jumpIn && !st.jumpHeld;
  const jumpJustReleased = !jumpIn && st.jumpHeld;
  st.jumpHeld = jumpIn;
  if (jumpJustPressed) st.jumpBuffer = 0.12;
  else if (st.jumpBuffer > 0) st.jumpBuffer = Math.max(0, st.jumpBuffer - dt);
  if (st.grounded) {
    st.coyoteTime = 0.10;
    st.jumpedThisAir = false;
  } else if (st.coyoteTime > 0) {
    st.coyoteTime = Math.max(0, st.coyoteTime - dt);
  }

  const speedFrac = clamp(st.speed / SLEIGH_CFG.fullSpeed, 0, 1.3);
  const turnAuthority = mix(1.45, 0.92, clamp(speedFrac, 0, 1)) * (st.grounded ? 1 : 0.25);
  const targetLeadOffset = steerIn * SLEIGH_CFG.maxLeadAngle * turnAuthority;
  const leadRate = steerIn !== 0 ? SLEIGH_CFG.steerRate * steerMul : 4.2;
  const curOffset = wrapAngle(st.dogYaw - st.yaw);
  const nextOffset = curOffset + (targetLeadOffset - curOffset) * (1 - Math.exp(-leadRate * 3.0 * dt));
  st.dogYaw = st.yaw + clamp(nextOffset, -SLEIGH_CFG.maxLeadAngle, SLEIGH_CFG.maxLeadAngle);
  st.steerVisual += (steerIn - st.steerVisual) * (1 - Math.exp(-8 * dt));

  const followFactor = st.grounded ? SLEIGH_CFG.ropeFollowRate * steerMul * clamp(0.35 + st.speed / 12, 0.35, 1.85) : 0.4;
  const dYaw = wrapAngle(st.dogYaw - st.yaw) * followFactor * dt;
  st.yaw = wrapAngle(st.yaw + dYaw);
  st.yawRate = dYaw / dt;

  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
  const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
  const dx = Math.sin(st.dogYaw), dz = Math.cos(st.dogYaw);

  const [, , , gx, gz] = normalAt(st.x, st.z);
  const slopeFwd = gx * fx + gz * fz;
  const slopeRight = gx * rx + gz * rz;

  let vFwd = st.vx * fx + st.vz * fz;
  let vLat = st.vx * rx + st.vz * rz;

  const wantsBurst = burstIn && st.burstFuel > 0.05 && !brakeIn && throttleIn >= -0.1 && st.grounded;
  st.bursting = wantsBurst;
  if (wantsBurst) {
    st.burstFuel = Math.max(0, st.burstFuel - dt * 0.38 * burstDrainMul);
  } else {
    st.burstFuel = Math.min(1, st.burstFuel + dt * (Math.abs(vLat) > 2.2 ? 0.45 : 0.28) * burstRegenMul);
  }

  const wasBraking = st.braking;
  st.braking = (brakeIn || throttleIn < -0.15) && st.grounded && vFwd > 2.0;
  if (st.braking && !wasBraking) st.barkTimer = 0.65;

  if (st.grounded) {
    let targetPullSpeed = 0;
    let pullAccel = SLEIGH_CFG.accelToCruise;
    if (st.braking) {
      targetPullSpeed = 0;
    } else if (wantsBurst) {
      targetPullSpeed = 32.5 + warmthBurstAdd;
      pullAccel = SLEIGH_CFG.burstAccel * warmthAccelMul;
    } else if (throttleIn > 0.1) {
      targetPullSpeed = mix(SLEIGH_CFG.cruiseSpeed, SLEIGH_CFG.fullSpeed, throttleIn);
      pullAccel = vFwd < SLEIGH_CFG.cruiseSpeed ? SLEIGH_CFG.accelToCruise : SLEIGH_CFG.pullAccel;
    } else if (st.autoCruise && throttleIn >= -0.05) {
      targetPullSpeed = SLEIGH_CFG.cruiseSpeed;
      pullAccel = SLEIGH_CFG.accelToCruise;
    }

    if (targetPullSpeed > 0 && vFwd < targetPullSpeed) {
      const pull = Math.min(pullAccel, (targetPullSpeed - vFwd) * 2.6 + 1.8);
      st.vx += dx * pull * dt;
      st.vz += dz * pull * dt;
    }

    const gravSlope = slopeFwd > 0.02
      ? (-SLEIGH_CFG.gravity * slopeFwd) / uphillPullBonus
      : -SLEIGH_CFG.gravity * slopeFwd;
    const glideBonus = slopeFwd < -0.045 ? (-slopeFwd - 0.045) * 18.0 * (wantsBurst ? 1.8 : 1.0) : 0;
    st.vx += fx * (gravSlope + glideBonus) * dt;
    st.vz += fz * (gravSlope + glideBonus) * dt;
    st.vx += rx * (-SLEIGH_CFG.gravity * 0.25 * slopeRight) * dt;
    st.vz += rz * (-SLEIGH_CFG.gravity * 0.25 * slopeRight) * dt;

    vFwd = st.vx * fx + st.vz * fz;
    vLat = st.vx * rx + st.vz * rz;

    // Part 2: On the sleigh, S (throttle < 0) has the FULL stopping power Space used to have!
    if (brakeIn) {
      vFwd = Math.max(0, vFwd - SLEIGH_CFG.brakeDecel * dt);
    } else if (throttleIn < -0.1) {
      vFwd = Math.max(0, vFwd - SLEIGH_CFG.brakeDecel * (-throttleIn) * dt);
    }

    const steepDown = clamp((-slopeFwd - 0.05) / 0.14, 0, 1);
    const topBurst = SLEIGH_CFG.burstMax + warmthBurstAdd;
    const maxCap = wantsBurst ? mix(28.0 + warmthBurstAdd, topBurst, steepDown) : mix(24.0, 29.5, steepDown);
    const drag = (vFwd > maxCap ? 1.35 : 0.011 * Math.abs(vFwd) + 0.095) + towDrag;
    vFwd *= Math.exp(-drag * dt);
    if (!st.autoCruise && throttleIn <= 0 && !wantsBurst && Math.abs(slopeFwd) < 0.03 && vFwd < 0.4) {
      vFwd = 0;
    }

    const absLat = Math.abs(vLat);
    const isDrifting = absLat > 1.85 && vFwd > 13.5;
    if (isDrifting) {
      st.driftTime = Math.min(2.5, st.driftTime + dt);
    } else {
      if (st.driftTime >= driftThreshold && vFwd > 12.0 && !brakeIn) {
        const bonus = Math.min(4.2 * driftBonusMul, (1.8 + st.driftTime * 1.9) * driftBonusMul);
        vFwd = Math.min(topBurst, vFwd + bonus);
        st.driftBoost = 0.75;
      }
      st.driftTime = Math.max(0, st.driftTime - dt * 3.0);
    }

    const grip = Math.abs(steerIn) > 0.25 && vFwd > 14 ? SLEIGH_CFG.driftGrip : SLEIGH_CFG.lateralGrip;
    vLat *= Math.exp(-grip * dt);
    st.lateralSpeed = vLat;

    vFwd = clamp(vFwd, 0, topBurst);
    st.vx = fx * vFwd + rx * vLat;
    st.vz = fz * vFwd + rz * vLat;
  } else {
    st.vx *= Math.exp(-0.04 * dt);
    st.vz *= Math.exp(-0.04 * dt);
    st.vy -= SLEIGH_CFG.airGravity * dt;
    st.airTime += dt;
    st.lateralSpeed *= Math.exp(-1.5 * dt);
  }

  const prevX = st.x, prevZ = st.z;
  st.x += st.vx * dt;
  st.z += st.vz * dt;
  resolveSolidObstacles(st, obstacles, 1.45);
  clampValleyBounds(st, true);

  st.distance += Math.hypot(st.x - prevX, st.z - prevZ);
  st.speed = Math.hypot(st.vx, st.vz);

  const gy = h(st.x, st.z);
  const [, , , ngx, ngz] = normalAt(st.x, st.z);
  const terrainVy = st.vx * ngx + st.vz * ngz;

  // Part 2: Sleigh jump charge & launch (tap = ~1.2 m hop, 0.6 s hold = ~3.0 m crouch leap, crest adds lift, no double jump!)
  let firedJump = false;
  const canJumpNow = !st.jumpedThisAir && (st.grounded || st.coyoteTime > 0);
  if (canJumpNow) {
    if (jumpIn) {
      st.jumpCharge = Math.min(0.6, (st.jumpCharge || 0) + dt);
      st.crouch = clamp(st.jumpCharge / 0.6, 0, 1);
      if (st.jumpCharge >= 0.6 || (!st.grounded && jumpJustPressed)) {
        firedJump = true;
      }
    } else if ((jumpJustReleased && st.jumpCharge > 0) || (st.grounded && st.jumpBuffer > 0)) {
      firedJump = true;
    } else {
      st.jumpCharge = 0;
      st.crouch *= Math.exp(-12 * dt);
    }
  } else {
    st.jumpCharge = 0;
    st.crouch *= Math.exp(-12 * dt);
  }

  if (firedJump) {
    const chargeFrac = clamp((st.jumpCharge || 0) / 0.6, 0, 1);
    const baseVy = mix(5.72, 9.02, chargeFrac);
    const hAhead = h(st.x + fx * 3.0, st.z + fz * 3.0);
    const hBehind = h(st.x - fx * 3.0, st.z - fz * 3.0);
    const convex = Math.max(0, gy - 0.5 * (hAhead + hBehind));
    const crestBonus = clamp(convex * 12.0, 0, 2.2) * clamp(st.speed / 16, 0, 1);
    st.grounded = false;
    st.jumpedThisAir = true;
    st.coyoteTime = 0;
    st.jumpBuffer = 0;
    st.jumpCharge = 0;
    st.crouch = 0;
    st.airTime = 0;
    st.jumpWaveT = 0;
    st.vy = Math.max(0, terrainVy) + baseVy + crestBonus;
    st.y = Math.max(gy + 0.04, st.y + st.vy * dt);
  } else if (st.grounded) {
    const vertNeeded = (terrainVy - st.vy) / dt;
    if (st.speed > 15.0 && vertNeeded < -SLEIGH_CFG.airGravity * 0.92) {
      st.grounded = false;
      st.airTime = 0;
      st.vy = st.vy - SLEIGH_CFG.airGravity * dt;
      st.y = Math.max(gy + 0.02, st.y + st.vy * dt);
    } else {
      st.y = gy;
      st.vy = terrainVy;
    }
  } else {
    st.y += st.vy * dt;
    if (st.y <= gy) {
      st.y = gy;
      st.grounded = true;
      if (st.airTime > 0.16) {
        st.landingBurst = clamp(0.55 + st.airTime * 0.65, 0.55, 1.0);
        st.jumpsCleared++;
        if (st.jumpedThisAir && st.speed > 4.0) {
          const sp = st.speed;
          const align = (st.vx * fx + st.vz * fz) / sp;
          if (align > 0.96 && Math.abs(st.steerVisual) < 0.4) {
            const push = Math.min(SLEIGH_CFG.burstMax, sp + 2.2);
            const scale = push / sp;
            st.vx *= scale; st.vz *= scale;
            st.speed = push;
            st.landingClean = 1.0;
          } else {
            st.vx *= 0.88; st.vz *= 0.88;
            st.speed = Math.hypot(st.vx, st.vz);
          }
        }
      }
      st.vy = terrainVy;
      st.airTime = 0;
      st.jumpedThisAir = false;
    }
  }

  // Rope slack in the air -> snaps tight on touchdown
  const targetSlack = st.grounded ? 0 : clamp(0.45 + st.airTime * 0.9, 0.35, 1.0);
  st.ropeSlack = (st.ropeSlack || 0) + (targetSlack - (st.ropeSlack || 0)) * (1 - Math.exp(-(st.grounded ? 26 : 9) * dt));

  const targetPitch = st.grounded
    ? -Math.atan(clamp(ngx * fx + ngz * fz, -0.7, 0.7))
    : clamp(-Math.atan2(st.vy, Math.max(8, st.speed)) * 0.75, -0.35, 0.35);
  const targetRoll = st.grounded
    ? clamp(-vLat * 0.038 + (ngx * rx + ngz * rz) * 0.6, -0.32, 0.32)
    : clamp(-steerIn * 0.14, -0.22, 0.22);
  st.pitch += (targetPitch - st.pitch) * (1 - Math.exp(-12 * dt));
  st.roll += (targetRoll - st.roll) * (1 - Math.exp(-10 * dt));

  if (st.speed < 0.8 && st.grounded) st.stoppedTime += dt;
  else st.stoppedTime = 0;

  if (!st.finished && st.z >= 890) {
    st.finished = true;
    st.finishTime = st.runTime;
  }

  if (st.grounded && st.speed > 5.0 && trees.length && !input.launchInvulnerable) {
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      if (Math.abs(tr.z - st.z) > 3.5) continue;
      const d = Math.hypot(st.x - tr.x, st.z - tr.z);
      if (d < tr.r + 0.55) {
        st.tipped = SLEIGH_CFG.tipDuration;
        st.tipSide = (st.x - tr.x) >= 0 ? 1 : -1;
        const nx = (st.x - tr.x) / (d || 1), nz = (st.z - tr.z) / (d || 1);
        st.x = tr.x + nx * (tr.r + 1.15);
        st.z = tr.z + nz * (tr.r + 1.15);
        st.y = h(st.x, st.z);
        st.vx *= 0.2;
        st.vz *= 0.2;
        st.barkTimer = 0.9;
        break;
      }
    }
  }

  syncParkedSleigh(st);
  updateDogsFromAnchor(st, st.sleigh, dt, false);
  return st;
}

// Skis (Section 7 + Part 12): 8 to 32+ m/s, driven by slope. Carve A/D, tuck W, plough S, jump Space.
// Slow herringbone step uphill; quiet, nimble, no lantern, no dogs.
function stepSkis(st, input, trees, dt, obstacles = [], perks = null) {
  st.t += dt;
  const steerIn = clamp(input.steer || 0, -1, 1);
  const throttleIn = clamp(input.throttle || 0, -1, 1);
  const jumpIn = !!(input.jump || input.brake); // Space jumps on skis
  const burstIn = !!input.burst;

  const skiJumpMul = perks?.skiJumpMul || 1.0;
  const skiTuckGravMul = perks?.skiTuckGravMul || 1.0;
  const skiMaxSpeed = SKI_CFG.maxSpeed + (perks?.skiMaxSpeedAdd || 0);
  const skiCarveMul = perks?.skiCarveMul || 1.0;
  const skiEdgeGrip = perks?.skiEdgeGrip || 6.2;
  const skiHerringboneMul = perks?.skiHerringboneMul || 1.0;
  const skiLandingPush = perks?.skiLandingPush || 0;
  const skiFlatGlideAdd = perks?.skiFlatGlideAdd || 0;
  const skiDragMul = perks?.skiDragMul || 1.0;

  if (st.landingBurst > 0) st.landingBurst = Math.max(0, st.landingBurst - dt);
  if (st.barkTimer > 0) st.barkTimer = Math.max(0, st.barkTimer - dt);
  if (st.patTimer > 0) st.patTimer = Math.max(0, st.patTimer - dt);

  st.steerVisual += (steerIn - st.steerVisual) * (1 - Math.exp(-10 * dt));
  st.tucking = throttleIn > 0.2 && st.grounded && st.speed > 5.0;
  st.braking = throttleIn < -0.2 && st.grounded && st.speed > 1.5;

  const carveRate = SKI_CFG.carveRate * skiCarveMul * (st.grounded ? 1.0 : 0.45);
  st.yaw = wrapAngle(st.yaw + steerIn * carveRate * dt);

  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
  const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
  const [, , , gx, gz] = normalAt(st.x, st.z);
  const slopeFwd = gx * fx + gz * fz;

  let vFwd = st.vx * fx + st.vz * fz;
  let vLat = st.vx * rx + st.vz * rz;

  if (st.grounded) {
    // Slope gravity drives skiing!
    const gravAccel = -SKI_CFG.gravity * slopeFwd * (st.tucking ? 1.32 * skiTuckGravMul : 1.0);
    vFwd += gravAccel * dt;

    // Flat pole-push or uphill herringbone step when holding W
    if (throttleIn > 0.1) {
      if (slopeFwd > 0.015) {
        // Uphill: slow rhythmic herringbone step (~3.6 m/s base, quicker at Skiing Lv 15 / Hot Broth!)
        const targetUp = SKI_CFG.herringboneSpeed * skiHerringboneMul * (burstIn ? 1.25 : 1.0);
        if (vFwd < targetUp) vFwd = Math.min(targetUp, vFwd + 8.5 * skiHerringboneMul * dt);
        st.herringbone += dt * 7.5;
      } else {
        // Flat or gentle downhill: pole skate up to minimum glide (~8-10 m/s), faster at Skiing Lv 30 / Hot Broth!
        const targetFlat = (burstIn ? 12.5 : 9.2) + skiFlatGlideAdd;
        if (vFwd < targetFlat) vFwd += 7.0 * dt;
      }
    }

    // Snowplough brake with S
    if (throttleIn < -0.1) {
      vFwd = Math.max(0, vFwd - SKI_CFG.ploughDecel * (-throttleIn) * dt);
    }

    // Low tuck drag vs upright drag (lowered at Skiing Lv 40!)
    const drag = (st.tucking ? 0.0055 * vFwd + 0.025 : 0.011 * vFwd + 0.065) * skiDragMul;
    vFwd *= Math.exp(-drag * dt);
    if (throttleIn <= 0 && slopeFwd >= -0.015 && vFwd < 0.35) vFwd = 0;

    // Crisp ski-edge carve (tighter at Skiing Lv 10!)
    vLat *= Math.exp(-skiEdgeGrip * dt);
    st.lateralSpeed = vLat;
    vFwd = clamp(vFwd, 0, skiMaxSpeed);

    st.vx = fx * vFwd + rx * vLat;
    st.vz = fz * vFwd + rz * vLat;

    // Space jumps cleanly on skis (higher at Skiing Lv 3!)
    if (jumpIn) {
      st.grounded = false;
      st.airTime = 0;
      st.vy = Math.max(0, st.vx * gx + st.vz * gz) + SKI_CFG.jumpVel * skiJumpMul;
    }
  } else {
    st.vx *= Math.exp(-0.04 * dt);
    st.vz *= Math.exp(-0.04 * dt);
    st.vy -= SKI_CFG.airGravity * dt;
    st.airTime += dt;
  }

  const prevX = st.x, prevZ = st.z;
  st.x += st.vx * dt;
  st.z += st.vz * dt;
  resolveSolidObstacles(st, obstacles, 0.72);
  clampValleyBounds(st, false);

  // Soft glide around tree trunks (skis thread tight woods easily!)
  pushOutOfTrees(st, trees, 0.35);

  st.distance += Math.hypot(st.x - prevX, st.z - prevZ);
  st.speed = Math.hypot(st.vx, st.vz);
  if (st.speed >= 20.0) st.skiFastStreak = (st.skiFastStreak || 0) + dt;
  else st.skiFastStreak = 0;

  const gy = h(st.x, st.z);
  const [, , , ngx, ngz] = normalAt(st.x, st.z);
  const terrainVy = st.vx * ngx + st.vz * ngz;

  if (st.grounded) {
    const vertNeeded = (terrainVy - st.vy) / dt;
    if (st.speed > 13 && vertNeeded < -SKI_CFG.airGravity * 0.9) {
      st.grounded = false;
      st.airTime = 0;
      st.y = Math.max(gy + 0.02, st.y + st.vy * dt);
    } else {
      st.y = gy;
      st.vy = terrainVy;
    }
  } else {
    st.y += st.vy * dt;
    if (st.y <= gy) {
      st.y = gy;
      st.grounded = true;
      if (st.airTime > 0.16) {
        st.landingBurst = clamp(0.35 + st.airTime * 0.4, 0.35, 0.85);
        // Skiing Lv 20: Soft landing glide gives a clean forward glide boost!
        if (skiLandingPush > 0 && st.speed > 4.0) {
          const nextSpd = Math.min(skiMaxSpeed, st.speed + skiLandingPush);
          const sc = nextSpd / st.speed;
          st.vx *= sc; st.vz *= sc;
          st.speed = nextSpd;
        }
      }
      st.vy = terrainVy;
      st.airTime = 0;
    }
  }

  const targetPitch = st.grounded ? -Math.atan(clamp(ngx * fx + ngz * fz, -0.7, 0.7)) : clamp(-st.vy * 0.04, -0.3, 0.3);
  const targetRoll = clamp(-steerIn * 0.42 * clamp(st.speed / 14, 0.25, 1.0), -0.45, 0.45);
  st.pitch += (targetPitch - st.pitch) * (1 - Math.exp(-12 * dt));
  st.roll += (targetRoll - st.roll) * (1 - Math.exp(-12 * dt));

  stepParkedSleigh(st, dt);
  return st;
}

// On foot (Section 7 + Part 12): Walk 3.2 m/s, Run 5.2 m/s (boosted when warm with Hot Broth!).
function stepFoot(st, input, trees, dt, obstacles = [], perks = null) {
  st.t += dt;
  st.skiFastStreak = 0;
  const steerIn = clamp(input.steer || 0, -1, 1);
  const throttleIn = clamp(input.throttle || 0, -1, 1);
  const jumpIn = !!(input.jump || input.brake);
  const runIn = !!input.burst;
  const footRunMul = perks?.footRunMul || 1.0;

  if (st.barkTimer > 0) st.barkTimer = Math.max(0, st.barkTimer - dt);
  if (st.patTimer > 0) st.patTimer = Math.max(0, st.patTimer - dt);

  // Pat nearby parked dogs on foot with E
  const dSleigh = Math.hypot(st.x - st.sleigh.x, st.z - st.sleigh.z);
  if (input.pat && dSleigh < 9.0 && st.patTimer <= 0) {
    st.patTimer = 1.4;
    st.patDogIndex = (st.patDogIndex + 1) % st.dogs.length;
  }

  st.yaw = wrapAngle(st.yaw + steerIn * FOOT_CFG.turnRate * dt);
  st.steerVisual += (steerIn - st.steerVisual) * (1 - Math.exp(-10 * dt));

  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
  const targetSpeed = throttleIn * (runIn ? FOOT_CFG.runSpeed * footRunMul : FOOT_CFG.walkSpeed);
  const curFwd = st.vx * fx + st.vz * fz;
  const nextFwd = curFwd + (targetSpeed - curFwd) * (1 - Math.exp(-14 * dt));

  st.vx = fx * nextFwd;
  st.vz = fz * nextFwd;
  st.lateralSpeed = 0;

  if (st.grounded && jumpIn) {
    st.grounded = false;
    st.vy = FOOT_CFG.jumpVel;
    st.airTime = 0;
  } else if (!st.grounded) {
    st.vy -= FOOT_CFG.airGravity * dt;
    st.airTime += dt;
  }

  const prevX = st.x, prevZ = st.z;
  st.x += st.vx * dt;
  st.z += st.vz * dt;
  resolveSolidObstacles(st, obstacles, 0.65);
  clampValleyBounds(st, false);
  pushOutOfTrees(st, trees, 0.35);

  st.distance += Math.hypot(st.x - prevX, st.z - prevZ);
  st.speed = Math.hypot(st.vx, st.vz);
  if (st.speed > 0.3) st.walkCycle += st.speed * dt * 2.1;

  const gy = h(st.x, st.z);
  if (st.grounded) {
    st.y = gy;
    st.vy = 0;
  } else {
    st.y += st.vy * dt;
    if (st.y <= gy) {
      st.y = gy;
      st.vy = 0;
      st.grounded = true;
      st.airTime = 0;
    }
  }
  st.pitch *= Math.exp(-10 * dt);
  st.roll *= Math.exp(-10 * dt);

  stepParkedSleigh(st, dt);
  return st;
}

// When you are on skis or on foot, your sleigh rests cleanly — or trots to you when you press C!
function stepParkedSleigh(st, dt) {
  const sl = st.sleigh;
  if (sl.calling) {
    sl.callTimer += dt;
    const dx = st.x - sl.x, dz = st.z - sl.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 4.5) {
      sl.calling = false;
      sl.speed = 0;
    } else {
      const targetYaw = Math.atan2(dx, dz);
      sl.yaw = wrapAngle(sl.yaw + wrapAngle(targetYaw - sl.yaw) * (1 - Math.exp(-5.0 * dt)));
      sl.dogYaw = sl.yaw;
      const trot = dist > 14 ? 20.0 : mix(6.0, 17.0, (dist - 4.5) / 9.5);
      sl.speed += (trot - sl.speed) * (1 - Math.exp(-5 * dt));
      sl.x += Math.sin(sl.yaw) * sl.speed * dt;
      sl.z += Math.cos(sl.yaw) * sl.speed * dt;
      sl.y = h(sl.x, sl.z);
      const [, , , gx, gz] = normalAt(sl.x, sl.z);
      sl.pitch = -Math.atan(clamp(gx * Math.sin(sl.yaw) + gz * Math.cos(sl.yaw), -0.6, 0.6));
      sl.roll *= Math.exp(-6 * dt);
    }
  } else {
    sl.speed *= Math.exp(-6 * dt);
    sl.y = h(sl.x, sl.z);
  }
  updateDogsFromAnchor(st, sl, dt, false);
}

function pushOutOfTrees(st, trees, pad) {
  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i];
    if (Math.abs(tr.z - st.z) > 3.2 || Math.abs(tr.x - st.x) > 3.2) continue;
    const d = Math.hypot(st.x - tr.x, st.z - tr.z);
    const minD = tr.r + pad;
    if (d < minD && d > 0.001) {
      const push = minD - d;
      st.x += (st.x - tr.x) / d * push;
      st.z += (st.z - tr.z) / d * push;
    }
  }
}

function clampValleyBounds(st, stopAutoAtGate) {
  if (st.x < VALLEY.xMin + 24) { st.x = VALLEY.xMin + 24; st.vx = Math.abs(st.vx) * 0.4; }
  if (st.x > VALLEY.xMax - 24) { st.x = VALLEY.xMax - 24; st.vx = -Math.abs(st.vx) * 0.4; }
  if (st.z < VALLEY.zMin + 20) { st.z = VALLEY.zMin + 20; st.vz = Math.abs(st.vz) * 0.4; }
  const maxZ = (st.gateOpen && Math.abs(st.x) < 10) ? VALLEY.gateZ + 44 : VALLEY.gateZ + 2;
  if (st.z > maxZ) {
    st.z = maxZ;
    st.vz = Math.min(0, st.vz);
    st.vx *= 0.82;
    if (stopAutoAtGate) st.autoCruise = false;
  }
}

function updateDogsFromAnchor(st, anchor, dt, tipped) {
  const bowX = anchor.x + Math.sin(anchor.yaw) * 1.65;
  const bowZ = anchor.z + Math.cos(anchor.yaw) * 1.65;
  const moving = anchor.speed > 0.8;

  for (let i = 0; i < st.dogs.length; i++) {
    const d = st.dogs[i];
    const along = 1.9 + d.row * 1.82;
    const across = d.side * 0.54;
    const arcT = (d.row + 1) / 3;
    const blendYaw = anchor.yaw + wrapAngle(anchor.dogYaw - anchor.yaw) * arcT;
    const bfx = Math.sin(blendYaw), bfz = Math.cos(blendYaw);
    const brx = Math.cos(blendYaw), brz = -Math.sin(blendYaw);

    d.x = bowX + bfx * along + brx * across;
    d.z = bowZ + bfz * along + brz * across;
    const gy = h(d.x, d.z);
    // Part 2: Front-to-back wave leap down the rope (front pair row=2 lifts first, then row=1, then row=0!)
    let dogLift = 0;
    if (st.mode === 'sleigh' && !st.grounded) {
      const waveDelay = (2 - d.row) * 0.065;
      const wt = Math.max(0, (st.jumpWaveT ?? 9) - waveDelay);
      const waveArc = wt < 0.35 ? Math.sin((wt / 0.35) * Math.PI) * (0.28 + d.row * 0.12) : 0;
      dogLift = Math.max(0, (anchor.y - h(anchor.x, anchor.z)) + waveArc);
      d.y = Math.max(gy, gy + dogLift);
    } else {
      d.y = gy - (st.mode === 'sleigh' ? (st.crouch || 0) * 0.12 : 0);
    }

    const [, , , gx, gz] = normalAt(d.x, d.z);
    const wavePitch = (st.mode === 'sleigh' && !st.grounded) ? clamp(-st.vy * 0.045 - d.row * 0.04, -0.42, 0.35) : ((st.crouch || 0) * 0.14);
    d.pitch = -Math.atan(clamp(gx * bfx + gz * bfz, -0.6, 0.6)) + wavePitch;
    d.yaw = blendYaw;

    if (tipped && d.habit === 'stares') {
      d.lookBack = Math.min(1, d.lookBack + dt * 4);
    } else if (st.patTimer > 0 && i === st.patDogIndex) {
      d.lookBack = Math.min(0.6, d.lookBack + dt * 5);
    } else {
      d.lookBack = Math.max(0, d.lookBack - dt * 3);
    }

    if (!moving) {
      const cycle = (st.t + i * 0.7) % 4.5;
      d.shake = cycle < 0.7 ? Math.sin(cycle / 0.7 * Math.PI) : 0;
    } else {
      d.shake = 0;
    }
  }
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
