// Movement physics for Permafrost (Milestone 1: the husky sleigh).
// Fixed 1/60 s step, deterministic seeded hash only, zero Math.random(), pure Node-compatible.

import { clamp, mix, hash } from '../../art-direction/js/kit.js';
import { h, normalAt, runX, VALLEY } from './land.js';
import { DOG_ROSTER, PROPOSALS } from './open.js';

export const DT = 1 / 60;

// Working tuning values (Section 7):
// Cruise 16 m/s, full 26 m/s, downhill with burst 38 m/s; ~2.5 s to reach cruise.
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

export function createSleighState(startZ = 4) {
  const x = runX(startZ);
  const y = h(x, startZ);
  const nextX = runX(startZ + 4);
  const yaw = Math.atan2(nextX - x, 4);
  const [, , , gx, gz] = normalAt(x, startZ);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const slope = gx * fx + gz * fz;
  const initSpeed = 4.5; // Loads straight into lively motion and reaches 16 m/s cruise in ~2.5 s
  return {
    mode: 'sleigh',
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
    driftTime: 0,
    driftBoost: 0,
    lateralSpeed: 0,
    burstFuel: 1.0,
    bursting: false,
    braking: false,
    stoppedTime: 0,
    tipped: 0,
    tipSide: 1,
    barkTimer: 0,
    patTimer: 0,
    patDogIndex: 0,
    autoCruise: true,      // huskies trot eagerly at start until player explicitly brakes to a halt
    runTime: 0,
    finished: false,
    finishTime: null,
    jumpsCleared: 0,
    distance: 0,
    t: 0,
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

// One deterministic fixed-step physics tick (dt = 1/60).
// input = { throttle: -1..1, steer: -1..1, brake: bool, burst: bool, pat: bool }
export function stepSleigh(st, input, trees = [], dt = DT) {
  st.t += dt;
  const steerIn = clamp(input.steer || 0, -1, 1); // +1 = left (+yaw in Y-up +Z forward? Wait: +yaw turns +Z toward +X = left!)
  const throttleIn = clamp(input.throttle || 0, -1, 1);
  const brakeIn = !!input.brake;
  const burstIn = !!input.burst;

  // Handle tip-over recovery (1.5 seconds, zero loss)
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
    updateDogs(st, dt, true);
    if (st.tipped === 0) {
      // Gently glide clear and resume trotting
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
      st.vx = fx * 7.5;
      st.vz = fz * 7.5;
      st.speed = 7.5;
      st.autoCruise = true;
    }
    return st;
  }

  // Track run clock until crossing the Gate
  if (!st.finished) {
    st.runTime += dt;
  }

  // Explicit brake/reverse turns off initial auto-cruise if stopped; forward throttle turns it back on
  if (throttleIn > 0.1 || burstIn) st.autoCruise = true;
  if (brakeIn && st.speed < 1.0) st.autoCruise = false;
  if (throttleIn < -0.5 && st.speed < 1.2) st.autoCruise = false;

  // Pat a dog when stopped or crawling
  if (input.pat && st.speed < SLEIGH_CFG.patRangeSpeed && st.patTimer <= 0) {
    st.patTimer = 1.4;
    st.patDogIndex = (st.patDogIndex + 1) % st.dogs.length;
  }
  if (st.patTimer > 0) st.patTimer = Math.max(0, st.patTimer - dt);

  // Decay transient timers
  if (st.landingBurst > 0) st.landingBurst = Math.max(0, st.landingBurst - dt);
  if (st.barkTimer > 0) st.barkTimer = Math.max(0, st.barkTimer - dt);
  if (st.driftBoost > 0) st.driftBoost = Math.max(0, st.driftBoost - dt);

  // Lead dogs turn smoothly with steer; sleigh swings behind them on the gangline rope.
  // Note: in Three.js Y-up with +Z forward, +yaw rotates +Z toward +X (screen left), -yaw toward -X (screen right).
  // So A (left) => steerIn = +1 => increases yaw; D (right) => steerIn = -1 => decreases yaw.
  const speedFrac = clamp(st.speed / SLEIGH_CFG.fullSpeed, 0, 1.3);
  const turnAuthority = mix(1.45, 0.92, clamp(speedFrac, 0, 1)) * (st.grounded ? 1 : 0.25);
  const targetLeadOffset = steerIn * SLEIGH_CFG.maxLeadAngle * turnAuthority;
  const leadRate = steerIn !== 0 ? SLEIGH_CFG.steerRate : 4.2;
  const curOffset = wrapAngle(st.dogYaw - st.yaw);
  const nextOffset = curOffset + (targetLeadOffset - curOffset) * (1 - Math.exp(-leadRate * 3.0 * dt));
  st.dogYaw = st.yaw + clamp(nextOffset, -SLEIGH_CFG.maxLeadAngle, SLEIGH_CFG.maxLeadAngle);
  st.steerVisual += (steerIn - st.steerVisual) * (1 - Math.exp(-8 * dt));

  // Sleigh yaw follows the rope pull (faster at moderate speed, swinging wider at high speed -> natural drift!)
  const followFactor = st.grounded ? SLEIGH_CFG.ropeFollowRate * clamp(0.35 + st.speed / 12, 0.35, 1.85) : 0.4;
  const dYaw = wrapAngle(st.dogYaw - st.yaw) * followFactor * dt;
  st.yaw = wrapAngle(st.yaw + dYaw);
  st.yawRate = dYaw / dt;

  // Forward & right basis vectors for the sleigh and the pulling dog team
  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
  const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw); // right-hand lateral vector (points +X when yaw=0)
  const dx = Math.sin(st.dogYaw), dz = Math.cos(st.dogYaw);

  // Sample terrain under sleigh
  const [, , , gx, gz] = normalAt(st.x, st.z);
  const slopeFwd = gx * fx + gz * fz; // negative = downhill!
  const slopeRight = gx * rx + gz * rz;

  // Decompose current horizontal velocity into sleigh-forward and sleigh-lateral components
  let vFwd = st.vx * fx + st.vz * fz;
  let vLat = st.vx * rx + st.vz * rz;

  // Burst fuel: recharges smoothly whenever not bursting (faster when drifting cleanly!)
  const wantsBurst = burstIn && st.burstFuel > 0.05 && !brakeIn && st.grounded;
  st.bursting = wantsBurst;
  if (wantsBurst) {
    st.burstFuel = Math.max(0, st.burstFuel - dt * 0.38);
  } else {
    st.burstFuel = Math.min(1, st.burstFuel + dt * (Math.abs(vLat) > 2.2 ? 0.45 : 0.28));
  }

  // Braking triggers dogs barking!
  const wasBraking = st.braking;
  st.braking = (brakeIn || throttleIn < -0.25) && st.grounded && vFwd > 2.0;
  if (st.braking && !wasBraking) st.barkTimer = 0.65;

  if (st.grounded) {
    // Target dog-pulled speed on flat ground:
    // Auto-cruise = 16 m/s (reached in ~2.5s), full W = 26 m/s, burst + downhill = up to 38 m/s.
    let targetPullSpeed = 0;
    let pullAccel = SLEIGH_CFG.accelToCruise;
    if (st.braking) {
      targetPullSpeed = 0;
    } else if (wantsBurst) {
      targetPullSpeed = 32.5;
      pullAccel = SLEIGH_CFG.burstAccel;
    } else if (throttleIn > 0.1) {
      targetPullSpeed = mix(SLEIGH_CFG.cruiseSpeed, SLEIGH_CFG.fullSpeed, throttleIn);
      pullAccel = vFwd < SLEIGH_CFG.cruiseSpeed ? SLEIGH_CFG.accelToCruise : SLEIGH_CFG.pullAccel;
    } else if (st.autoCruise && throttleIn >= -0.05) {
      targetPullSpeed = SLEIGH_CFG.cruiseSpeed;
      pullAccel = SLEIGH_CFG.accelToCruise;
    }

    // Dogs pull along dogYaw!
    if (targetPullSpeed > 0 && vFwd < targetPullSpeed) {
      const pull = Math.min(pullAccel, (targetPullSpeed - vFwd) * 2.6 + 1.8);
      st.vx += dx * pull * dt;
      st.vz += dz * pull * dt;
    }

    // Gravity along the slope (downhill accelerates, uphill slows you down)
    const gravSlope = -SLEIGH_CFG.gravity * slopeFwd;
    // Extra downhill carve glide on steeper drops so burst + downhill hits 34-38 m/s
    const glideBonus = slopeFwd < -0.045 ? (-slopeFwd - 0.045) * 18.0 * (wantsBurst ? 1.8 : 1.0) : 0;
    st.vx += fx * (gravSlope + glideBonus) * dt;
    st.vz += fz * (gravSlope + glideBonus) * dt;
    // Slight lateral downhill pull on side slopes
    st.vx += rx * (-SLEIGH_CFG.gravity * 0.25 * slopeRight) * dt;
    st.vz += rz * (-SLEIGH_CFG.gravity * 0.25 * slopeRight) * dt;

    // Re-decompose after pull & gravity
    vFwd = st.vx * fx + st.vz * fz;
    vLat = st.vx * rx + st.vz * rz;

    // Braking
    if (brakeIn) {
      vFwd = Math.max(0, vFwd - SLEIGH_CFG.brakeDecel * dt);
    } else if (throttleIn < -0.1) {
      vFwd = Math.max(0, vFwd - SLEIGH_CFG.brakeDecel * 0.55 * (-throttleIn) * dt);
    }

    // Snow & air drag: keeps flat W around 24-26 m/s, lets downhill + burst soar up to 38 m/s
    const steepDown = clamp((-slopeFwd - 0.05) / 0.14, 0, 1);
    const maxCap = wantsBurst ? mix(28.0, SLEIGH_CFG.burstMax, steepDown) : mix(24.0, 29.5, steepDown);
    const drag = vFwd > maxCap ? 1.35 : 0.011 * Math.abs(vFwd) + 0.095;
    vFwd *= Math.exp(-drag * dt);
    if (!st.autoCruise && throttleIn <= 0 && !wantsBurst && Math.abs(slopeFwd) < 0.03 && vFwd < 0.4) {
      vFwd = 0;
    }

    // Drift detection & clean corner-exit push!
    const absLat = Math.abs(vLat);
    const isDrifting = absLat > 1.85 && vFwd > 13.5;
    if (isDrifting) {
      st.driftTime = Math.min(2.5, st.driftTime + dt);
    } else {
      if (st.driftTime >= 0.42 && vFwd > 12.0 && !brakeIn) {
        // Reward a clean drift with a crisp surge out of the corner!
        const bonus = Math.min(4.2, 1.8 + st.driftTime * 1.9);
        vFwd = Math.min(SLEIGH_CFG.burstMax, vFwd + bonus);
        st.driftBoost = 0.75;
      }
      st.driftTime = Math.max(0, st.driftTime - dt * 3.0);
    }

    // Runner lateral carve (allows juicy drift at high steer, bites cleanly when straightening out)
    const grip = Math.abs(steerIn) > 0.25 && vFwd > 14 ? SLEIGH_CFG.driftGrip : SLEIGH_CFG.lateralGrip;
    vLat *= Math.exp(-grip * dt);
    st.lateralSpeed = vLat;

    // Clamp max forward velocity
    vFwd = clamp(vFwd, 0, SLEIGH_CFG.burstMax);
    st.vx = fx * vFwd + rx * vLat;
    st.vz = fz * vFwd + rz * vLat;
  } else {
    // Airborne! Ballistic arc with gentle air drag
    st.vx *= Math.exp(-0.04 * dt);
    st.vz *= Math.exp(-0.04 * dt);
    st.vy -= SLEIGH_CFG.airGravity * dt;
    st.airTime += dt;
    st.lateralSpeed *= Math.exp(-1.5 * dt);
  }

  // Integrate position
  const prevX = st.x, prevZ = st.z;
  st.x += st.vx * dt;
  st.z += st.vz * dt;

  // Keep softly inside valley walls
  if (st.x < VALLEY.xMin + 20) { st.x = VALLEY.xMin + 20; st.vx = Math.abs(st.vx) * 0.4; }
  if (st.x > VALLEY.xMax - 20) { st.x = VALLEY.xMax - 20; st.vx = -Math.abs(st.vx) * 0.4; }
  if (st.z < -40) { st.z = -40; st.vz = Math.abs(st.vz) * 0.4; }
  if (st.z > VALLEY.gateZ + 2) {
    // Gentle stop right in front of the closed ICE WALL gate (Milestone 1)
    st.z = VALLEY.gateZ + 2;
    st.vz = Math.min(0, st.vz);
    st.vx *= 0.82;
    st.autoCruise = false;
  }

  st.distance += Math.hypot(st.x - prevX, st.z - prevZ);
  st.speed = Math.hypot(st.vx, st.vz);

  // Height & crest launch / touchdown check
  const gy = h(st.x, st.z);
  const [, , , ngx, ngz] = normalAt(st.x, st.z);
  const terrainVy = st.vx * ngx + st.vz * ngz;

  if (st.grounded) {
    // Physical crest launch: if ground drops away faster than gravity pulls us down, lift off!
    const vertNeeded = (terrainVy - st.vy) / dt;
    if (st.speed > 15.0 && vertNeeded < -SLEIGH_CFG.airGravity * 0.92) {
      st.grounded = false;
      st.airTime = 0;
      st.vy = st.vy - SLEIGH_CFG.airGravity * dt;
      st.y = Math.max(gy + 0.02, st.y + st.vy * dt);
    } else {
      // Strictly track h(x, z) so sleigh NEVER sinks or floats!
      st.y = gy;
      st.vy = terrainVy;
    }
  } else {
    st.y += st.vy * dt;
    if (st.y <= gy) {
      st.y = gy;
      st.grounded = true;
      if (st.airTime > 0.18) {
        st.landingBurst = clamp(0.45 + st.airTime * 0.55, 0.45, 1.0);
        st.jumpsCleared++;
      }
      st.vy = terrainVy;
      st.airTime = 0;
    }
  }

  // Smooth visual pitch & roll
  const targetPitch = st.grounded
    ? -Math.atan(clamp(ngx * fx + ngz * fz, -0.7, 0.7))
    : clamp(-Math.atan2(st.vy, Math.max(8, st.speed)) * 0.75, -0.35, 0.35);
  const targetRoll = st.grounded
    ? clamp(-vLat * 0.038 + (ngx * rx + ngz * rz) * 0.6, -0.32, 0.32)
    : clamp(-steerIn * 0.14, -0.22, 0.22);
  st.pitch += (targetPitch - st.pitch) * (1 - Math.exp(-12 * dt));
  st.roll += (targetRoll - st.roll) * (1 - Math.exp(-10 * dt));

  // Stopped timer (dogs shake snow off after resting)
  if (st.speed < 0.8 && st.grounded) st.stoppedTime += dt;
  else st.stoppedTime = 0;

  // Finish detection at the Gate (z >= 890)
  if (!st.finished && st.z >= 890) {
    st.finished = true;
    st.finishTime = st.runTime;
  }

  // Tree trunk collision (gentle playful tip-over, never lose anything)
  if (st.grounded && st.speed > 5.0 && trees.length) {
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      if (Math.abs(tr.z - st.z) > 3.5) continue;
      const d = Math.hypot(st.x - tr.x, st.z - tr.z);
      if (d < tr.r + 0.55) {
        st.tipped = SLEIGH_CFG.tipDuration;
        st.tipSide = (st.x - tr.x) >= 0 ? 1 : -1;
        // Nudge slightly clear of trunk so recovery never re-collides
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

  updateDogs(st, dt, false);
  return st;
}

function updateDogs(st, dt, tipped) {
  const fx = Math.sin(st.dogYaw), fz = Math.cos(st.dogYaw);
  const rx = Math.cos(st.dogYaw), rz = -Math.sin(st.dogYaw);
  // Subtle curved fan from sleigh bow (z+1.7) along dogYaw
  const bowX = st.x + Math.sin(st.yaw) * 1.65;
  const bowZ = st.z + Math.cos(st.yaw) * 1.65;

  for (let i = 0; i < st.dogs.length; i++) {
    const d = st.dogs[i];
    const along = 1.9 + d.row * 1.82;
    const across = d.side * 0.54;
    // Slight arc blend from sled yaw (wheel dogs) to dogYaw (lead dogs)
    const arcT = (d.row + 1) / 3;
    const blendYaw = st.yaw + wrapAngle(st.dogYaw - st.yaw) * arcT;
    const bfx = Math.sin(blendYaw), bfz = Math.cos(blendYaw);
    const brx = Math.cos(blendYaw), brz = -Math.sin(blendYaw);

    d.x = bowX + bfx * along + brx * across;
    d.z = bowZ + bfz * along + brz * across;
    const gy = h(d.x, d.z);
    // Keep dogs grounded on snow unless sleigh is airborne over a crest
    d.y = st.grounded ? gy : Math.max(gy, st.y - 0.1 + (d.row - 1) * 0.08);

    const [, , , gx, gz] = normalAt(d.x, d.z);
    d.pitch = -Math.atan(clamp(gx * bfx + gz * bfz, -0.6, 0.6));
    d.yaw = blendYaw;

    // Habits: Admiral looks back at you when tipped; Ledger turns slightly away from the camp (-X, +Z)
    if (tipped && d.habit === 'stares') {
      d.lookBack = Math.min(1, d.lookBack + dt * 4);
    } else if (st.patTimer > 0 && i === st.patDogIndex) {
      d.lookBack = Math.min(0.6, d.lookBack + dt * 5);
    } else {
      d.lookBack = Math.max(0, d.lookBack - dt * 3);
    }

    // Shake snow off when stopped for > 1.2s
    if (st.stoppedTime > 1.2) {
      const cycle = (st.stoppedTime + i * 0.7) % 4.5;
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
