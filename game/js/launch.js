// Part 4 & 5: Single unified Hold-F Launch state machine with one master `charge` (0..1).
// Picture, sound, camera, dogs, wind, frost, shadows, and wake colour ALL read from this state
// so they can never drift apart. Pure JS — runs in Node with zero browser dependencies.

import { clamp, mix, smooth } from '../../art-direction/js/kit.js';
import { h, VALLEY, CLOUD_DECK } from './land.js';
import { wrapAngle, startFlying, DT } from './travel.js';

export const LAUNCH_TAP_MAX = 0.25;     // Releasing F within 0.25 s swaps sleigh/skis instead of launching
export const LAUNCH_FULL_DUR = 5.5;     // First two launches: 5.5 s epic build-up
export const LAUNCH_FAST_DUR = 3.5;     // From the 3rd launch on: same beats in 3.5 s (never skips antler shadows!)
export const LAUNCH_UNWIND_DUR = 0.6;   // Early release before the change unwinds gently over 0.6 s

export function createLaunchState() {
  return {
    phase: 'idle',        // 'idle' | 'pending' | 'summon' | 'charging' | 'unwinding' | 'committed'
    fHeld: false,
    fHoldTime: 0,
    elapsed: 0,           // Seconds inside active build-up (0..duration)
    duration: LAUNCH_FULL_DUR,
    charge: 0,            // Master 0..1 readout
    tEff: 0,              // Canonical 0..5.5 s time for all 6 beats
    beat: 'none',         // 'none' | 'gathering' | 'wind' | 'frost' | 'silence' | 'change' | 'break'
    unwindFrom: 0,
    unwindT: 0,
    launchCount: 0,
    // Derived beat envelopes (all purely driven by charge/tEff!)
    gatherAmt: 0,         // 0.25..1.2 s
    upSnowAmt: 0,         // snow hanging then rising upwards
    windAmt: 0,           // 1.2..2.6 s carved wind spiral + pine bend
    frostAmt: 0,          // 2.6..4.7 s branching window frost closing inward
    antlerShadowAmt: 0,   // 2.6..4.0 s antler shadows growing on the snow beside huskies
    silenceAmt: 0,        // 3.6..4.0 s total silence & frozen ribbons
    changeAmt: 0,         // 4.0..4.7 s printer-pass transformation pair by pair + sleigh last
    breakAmt: 0,          // 4.7..5.5 s frost shatters, bell rings, 40-deg tear upwards!
    breakFlash: 0,        // Single clean brightness jump right at 4.7 s (0 in reduced motion)
    shardsAmt: 0,         // Outward flying paper shards (0 in reduced motion)
    frostMelt: 0,         // In reduced motion: frost melts gently back out on Break instead of shattering
    ribbonTime: 0,        // Wind ribbon animation clock — freezes completely during Silence (3.6..4.0 s)!
    breakOrigin: null,    // World { x, y, z, yaw } captured right at 4.7 s for the ground blast ring & camera lag
    wake: 0,              // 0..1 colour wake-up (stays 1 in sky, fades over 3 s after valley landing)
    summonProgress: 0,    // 0..1 dogs racing up beside you when holding F on foot/skis
    bellRang: false,
    launchedJustNow: false,
    swappedJustNow: false,
  };
}

// Compute additive camera offsets strictly from the launch state (never overrides player's I J K L view!).
export function computeLaunchCamera(ls, reducedMotion = false) {
  if (!ls || (ls.phase === 'idle' && ls.charge <= 0.001)) return null;
  const g = ls.gatherAmt || 0;
  const w = ls.windAmt || 0;
  const ch = ls.changeAmt || 0;
  const br = ls.breakAmt || 0;
  // In reduced motion: NO camera drop, NO lag shock, gentle framing only.
  if (reducedMotion) {
    return {
      distAdd: -0.4 * g + 2.2 * ch,
      heightAdd: 0,
      fovAdd: 4 * w + 4 * ch,
      pitchAdd: 0,
      yawAdd: 0.22 * ch * (1 - br),
      lagBlend: 0,
      breakOrigin: null,
    };
  }
  // Beat 1: tight breath; Beat 2: sinks low just above snow & widens; Beat 3-4: clears slightly higher so antler shadows shine;
  // Beat 5: heroic 3/4 diagonal angle showcasing Ring of Wind + front reindeer + mid Slate/Ink passes + rear sleigh!
  // Beat 6: camera left behind for ~0.5 s while team tears up at 40 deg, then chases smoothly!
  const lowHold = w * (1 - ch * 0.85) * (1 - (ls.antlerShadowAmt || 0) * 0.45);
  const shadowLift = (ls.antlerShadowAmt || 0) * (1 - ch);
  const lagBlend = br > 0.001 ? (1 - smooth(0.45, 0.96, br)) : 0;
  return {
    distAdd: -0.65 * g - 1.15 * lowHold + 1.1 * shadowLift + 4.2 * ch * (1 - br * 0.75),
    heightAdd: -0.22 * g - 0.92 * lowHold + 0.95 * shadowLift + 1.35 * ch * (1 - br),
    fovAdd: -2.0 * g + 15.0 * lowHold + 8.0 * shadowLift + 8.0 * ch + 6.0 * br,
    pitchAdd: -0.09 * lowHold + 0.14 * shadowLift + 0.06 * ch - 0.08 * br,
    yawAdd: -0.10 * shadowLift + 0.44 * ch * (1 - br * 0.85),
    lagBlend,
    breakOrigin: ls.breakOrigin,
  };
}

// Compute the clearest obstacle-free forward heading during launch hold so the sleigh NEVER hits anything!
export function computeClearHeading(st, trees = [], obstacles = [], playerLean = 0) {
  const baseYaw = st.yaw;
  // Bias slightly away from the ICE WALL if close to north boundary so launch always has clean runway!
  const wallAvoidYaw = st.z > VALLEY.gateZ - 110 ? Math.PI : baseYaw;
  let bestYaw = baseYaw;
  let bestScore = -1e9;

  for (let i = -6; i <= 6; i++) {
    const cand = wrapAngle(baseYaw + i * 0.17);
    const fx = Math.sin(cand), fz = Math.cos(cand);
    let minClear = 48.0;

    // Check nearby solid obstacles (cabins, halls, bunkers, camp sheds)
    for (let j = 0; j < obstacles.length; j++) {
      const ob = obstacles[j];
      const vx = ob.x - st.x, vz = ob.z - st.z;
      const fwd = vx * fx + vz * fz;
      if (fwd < -2 || fwd > 46) continue;
      const lat = Math.abs(vx * fz - vz * fx);
      const margin = lat - (ob.r + 2.8);
      if (margin < 0) minClear = Math.min(minClear, Math.max(0, fwd));
      else if (margin < 3.5) minClear = Math.min(minClear, fwd + margin * 3);
    }

    // Check nearby trees
    for (let j = 0; j < trees.length; j++) {
      const tr = trees[j];
      const vx = tr.x - st.x, vz = tr.z - st.z;
      const fwd = vx * fx + vz * fz;
      if (fwd < -1 || fwd > 42) continue;
      const lat = Math.abs(vx * fz - vz * fx);
      if (lat < (tr.r || 0.8) + 2.4) minClear = Math.min(minClear, Math.max(0, fwd));
    }

    // Check valley bounds & ICE WALL
    const endX = st.x + fx * 42, endZ = st.z + fz * 42;
    if (endZ > VALLEY.gateZ - 18 || endZ < VALLEY.zMin + 40 || endX < VALLEY.xMin + 50 || endX > VALLEY.xMax - 50) {
      minClear = Math.min(minClear, 8.0);
    }

    const turnPenalty = Math.abs(wrapAngle(cand - baseYaw)) * 5.0;
    const wallBonus = st.z > VALLEY.gateZ - 110 ? -Math.abs(wrapAngle(cand - wallAvoidYaw)) * 4.0 : 0;
    const score = minClear - turnPenalty + wallBonus;
    if (score > bestScore) { bestScore = score; bestYaw = cand; }
  }
  return wrapAngle(bestYaw + clamp(playerLean, -1, 1) * 0.22);
}

// Compute all beat envelopes purely from canonical time tEff (0..5.5 s).
function applyBeatMetrics(ls, tEff, inSky, dt) {
  ls.tEff = clamp(tEff, 0, LAUNCH_FULL_DUR);
  ls.charge = clamp(ls.tEff / LAUNCH_FULL_DUR, 0, 1);

  if (ls.tEff < 0.25) ls.beat = 'none';
  else if (ls.tEff < 1.2) ls.beat = 'gathering';
  else if (ls.tEff < 2.6) ls.beat = 'wind';
  else if (ls.tEff < 3.6) ls.beat = 'frost';
  else if (ls.tEff < 4.0) ls.beat = 'silence';
  else if (ls.tEff < 4.7) ls.beat = 'change';
  else ls.beat = 'break';

  ls.gatherAmt       = smooth(0.25, 1.15, ls.tEff) * (1 - smooth(4.5, 4.9, ls.tEff));
  ls.upSnowAmt       = smooth(0.40, 1.20, ls.tEff) * (1 - smooth(1.7, 2.2, ls.tEff));
  ls.windAmt         = smooth(1.20, 2.45, ls.tEff) * (1 - smooth(5.15, 5.50, ls.tEff));
  // Frost grows 2.6..3.6 s to frame the antler shadows, closes tightest during Silence (3.6..4.0 s),
  // opens slightly to outer corners during Change (4.0..4.7 s) so the Ring of Wind & printer passes are crystal clear,
  // then shatters right at 4.7 s! (In reduced motion, frostMelt eases smoothly to 0 over 4.7..5.42 s.)
  const frostBase = smooth(2.60, 3.55, ls.tEff) * 0.72 + smooth(3.55, 3.85, ls.tEff) * 0.28 - smooth(4.02, 4.24, ls.tEff) * 0.44;
  ls.frostAmt        = clamp(frostBase, 0, 1) * (1 - smooth(4.70, 4.74, ls.tEff));
  ls.frostMelt       = clamp(frostBase, 0, 1) * (1 - smooth(4.70, 5.42, ls.tEff));
  ls.antlerShadowAmt = smooth(2.60, 3.12, ls.tEff) * (1 - smooth(4.02, 4.30, ls.tEff));
  ls.silenceAmt      = smooth(3.58, 3.68, ls.tEff) * (1 - smooth(3.98, 4.06, ls.tEff));
  ls.changeAmt       = smooth(4.00, 4.70, ls.tEff);
  ls.breakAmt        = smooth(4.70, 5.50, ls.tEff);
  ls.breakFlash      = ls.tEff >= 4.70 && ls.tEff <= 5.05 ? Math.sin(clamp((ls.tEff - 4.70) / 0.35, 0, 1) * Math.PI) : 0;
  ls.shardsAmt       = smooth(4.70, 4.75, ls.tEff) * (1 - smooth(5.28, 5.50, ls.tEff));
  // Freeze wind ribbon phase completely during Silence (3.6..4.0 s)!
  if (ls.silenceAmt < 0.35) ls.ribbonTime += dt;

  // Wake uniform (Part 6): rises 1.2 -> 4.7 s, stays 1.0 in the sky, fades back to 0 over 3.0 s after landing!
  if (inSky) {
    ls.wake = Math.min(1, ls.wake + dt * 2.0);
  } else if (ls.phase === 'charging' || ls.phase === 'committed') {
    const targetWake = smooth(1.20, 4.70, ls.tEff);
    ls.wake = Math.max(ls.wake, targetWake);
  } else if (ls.phase === 'unwinding') {
    ls.wake = smooth(1.20, 4.70, ls.tEff);
  } else {
    ls.wake = Math.max(0, ls.wake - dt / 3.0);
  }
}

export function resetLaunch(ls) {
  ls.phase = 'idle';
  ls.fHeld = false;
  ls.fHoldTime = 0;
  ls.elapsed = 0;
  ls.charge = 0;
  ls.tEff = 0;
  ls.beat = 'none';
  ls.bellRang = false;
  ls.launchedJustNow = false;
  ls.swappedJustNow = false;
  applyBeatMetrics(ls, 0, false, 0);
}

// Step the Hold-F state machine. Returns { active, swapNow, launchNow, bellNow, autoInput }.
export function stepLaunch(ls, st, {
  fDown = false,
  allowed = true,
  steerIn = 0,
  trees = [],
  obstacles = [],
  dt = DT,
} = {}) {
  ls.launchedJustNow = false;
  ls.swappedJustNow = false;
  let bellNow = false;

  const inSky = st.mode === 'flying' || st.mode === 'terrace';
  if (!allowed || inSky) {
    ls.fHeld = false;
    ls.fHoldTime = 0;
    if (ls.phase !== 'idle') {
      ls.phase = 'idle';
      ls.elapsed = 0;
    }
    applyBeatMetrics(ls, 0, inSky, dt);
    return { active: false, swapNow: false, launchNow: false, bellNow: false, autoInput: null };
  }

  const wasHeld = ls.fHeld;
  ls.fHeld = !!fDown;

  // 1) Idle -> Pending when F is first pressed
  if (ls.phase === 'idle') {
    if (fDown && !wasHeld) {
      ls.phase = 'pending';
      ls.fHoldTime = 0;
      ls.elapsed = 0;
      ls.bellRang = false;
    }
    applyBeatMetrics(ls, 0, false, dt);
    return { active: false, swapNow: false, launchNow: false, bellNow: false, autoInput: null };
  }

  // 2) Pending (< 0.25 s): release triggers classic Tap-F swap; holding past 0.25 s begins launch!
  if (ls.phase === 'pending') {
    if (!fDown) {
      ls.phase = 'idle';
      ls.fHoldTime = 0;
      ls.swappedJustNow = true;
      applyBeatMetrics(ls, 0, false, dt);
      return { active: false, swapNow: true, launchNow: false, bellNow: false, autoInput: null };
    }
    ls.fHoldTime += dt;
    if (ls.fHoldTime >= LAUNCH_TAP_MAX) {
      ls.duration = ls.launchCount >= 2 ? LAUNCH_FAST_DUR : LAUNCH_FULL_DUR;
      ls.elapsed = 0.25 * (ls.duration / LAUNCH_FULL_DUR);
      ls.bellRang = false;
      if (st.mode !== 'sleigh') {
        // On foot or skis: summon the dogs racing up beside you without stopping!
        ls.phase = 'summon';
        ls.summonProgress = 0;
        // Position the team cresting cleanly behind-flank to surge right alongside you in ~0.45 s!
        const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
        const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
        st.sleigh.x = st.x - fx * 14 + rx * 2.4;
        st.sleigh.z = st.z - fz * 14 + rz * 2.4;
        st.sleigh.y = h(st.sleigh.x, st.sleigh.z);
        st.sleigh.yaw = st.yaw;
        st.sleigh.dogYaw = st.yaw;
        st.sleigh.speed = Math.max(18, st.speed + 12);
      } else {
        ls.phase = 'charging';
      }
    }
    applyBeatMetrics(ls, 0, false, dt);
    return { active: false, swapNow: false, launchNow: false, bellNow: false, autoInput: null };
  }

  // 3) Summon (on foot or skis): dogs race up alongside you in ~0.45 s, you step onto runners without losing speed!
  if (ls.phase === 'summon') {
    if (!fDown) {
      ls.phase = 'idle';
      ls.elapsed = 0;
      applyBeatMetrics(ls, 0, false, dt);
      return { active: false, swapNow: false, launchNow: false, bellNow: false, autoInput: null };
    }
    ls.summonProgress = Math.min(1, ls.summonProgress + dt / 0.42);
    const keepSpeed = Math.max(st.speed, mix(8, 18, ls.summonProgress));
    st.sleigh.x = mix(st.sleigh.x, st.x, 1 - Math.exp(-9 * dt));
    st.sleigh.z = mix(st.sleigh.z, st.z, 1 - Math.exp(-9 * dt));
    st.sleigh.y = h(st.sleigh.x, st.sleigh.z);
    st.sleigh.yaw = st.yaw;
    st.sleigh.dogYaw = st.yaw;
    st.sleigh.speed = keepSpeed;

    if (ls.summonProgress >= 1) {
      // Seamless step onto the moving runners — zero speed loss!
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
      st.mode = 'sleigh';
      st.vx = fx * keepSpeed;
      st.vz = fz * keepSpeed;
      st.speed = keepSpeed;
      st.grounded = true;
      st.dogYaw = st.yaw;
      st.sleigh.x = st.x; st.sleigh.z = st.z; st.sleigh.y = st.y;
      ls.phase = 'charging';
    }
    applyBeatMetrics(ls, 0.25, false, dt);
    return {
      active: true,
      swapNow: false,
      launchNow: false,
      bellNow: false,
      autoInput: { throttle: 1, steer: clamp(steerIn, -1, 1) * 0.4, brake: false, jump: false, burst: false },
    };
  }

  // 4) Unwinding (player let go before the change at 4.0 s -> unwind gently in 0.6 s with NO loss of speed!)
  if (ls.phase === 'unwinding') {
    if (fDown) {
      // Pressing F again seamlessly resumes charging from current charge!
      ls.phase = 'charging';
    } else {
      ls.unwindT += dt;
      const u = clamp(ls.unwindT / LAUNCH_UNWIND_DUR, 0, 1);
      const curEff = ls.unwindFrom * (1 - u * u * (3 - 2 * u));
      ls.elapsed = curEff * (ls.duration / LAUNCH_FULL_DUR);
      // Preserve speed gently through the 0.6 s unwind so letting go early NEVER loses speed!
      if (ls.unwindSpeed && st.mode === 'sleigh' && st.speed < ls.unwindSpeed) {
        const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
        st.vx = fx * ls.unwindSpeed;
        st.vz = fz * ls.unwindSpeed;
        st.speed = ls.unwindSpeed;
      }
      applyBeatMetrics(ls, curEff, false, dt);
      if (u >= 1) {
        ls.phase = 'idle';
        ls.elapsed = 0;
        ls.unwindSpeed = 0;
        applyBeatMetrics(ls, 0, false, dt);
      }
      return { active: false, swapNow: false, launchNow: false, bellNow: false, autoInput: null };
    }
  }

  // 5) Charging (0.25..4.0 s) & Committed (4.0..5.5 s — finishes by itself after the change!)
  const scale = ls.duration / LAUNCH_FULL_DUR;
  const changeThreshold = 4.0 * scale;

  if (ls.phase === 'charging' && !fDown && ls.elapsed < changeThreshold) {
    ls.phase = 'unwinding';
    ls.unwindFrom = ls.elapsed / scale;
    ls.unwindSpeed = st.speed;
    ls.unwindT = 0;
    applyBeatMetrics(ls, ls.unwindFrom, false, dt);
    return { active: false, swapNow: false, launchNow: false, bellNow: false, autoInput: null };
  }

  ls.elapsed = Math.min(ls.duration, ls.elapsed + dt);
  if (ls.elapsed >= changeThreshold) ls.phase = 'committed';

  const tEff = ls.elapsed / scale;
  applyBeatMetrics(ls, tEff, false, dt);

  if (tEff >= 4.70 && !ls.bellRang) {
    ls.bellRang = true;
    bellNow = true;
    ls.breakOrigin = { x: st.x, y: h(st.x, st.z), z: st.z, yaw: st.yaw };
  }
  if (tEff < 4.70) ls.breakOrigin = null;

  // Drive the sleigh cleanly onto the clearest snow ahead (cannot hit anything!) & ramp to 48 m/s!
  const clearYaw = computeClearHeading(st, trees, obstacles, steerIn);
  const yawErr = wrapAngle(clearYaw - st.yaw);
  const steerCmd = clamp(yawErr * 2.2, -1, 1);

  // Smooth acceleration up to 48 m/s during Wind & Frost beats, then tearing upwards at 40 degrees in Break!
  if (tEff >= 1.20 && tEff < 4.70) {
    const targetSpd = mix(Math.max(22, st.speed), 48.0, smooth(1.20, 3.0, tEff));
    const curSpd = Math.hypot(st.vx, st.vz);
    const nextSpd = Math.max(curSpd, curSpd + (targetSpd - curSpd) * (1 - Math.exp(-3.6 * dt)));
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
    st.vx = fx * nextSpd;
    st.vz = fz * nextSpd;
    st.speed = nextSpd;
    st.tipped = 0; // Cannot tip or hit anything during hold!
  } else if (tEff >= 4.70) {
    // 4.7..5.5 s THE BREAK: team tears upwards at 40 degrees off the snow!
    const breakSpd = 48.0;
    const angle40 = 40 * (Math.PI / 180);
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
    st.grounded = false;
    st.vx = fx * breakSpd * Math.cos(angle40);
    st.vz = fz * breakSpd * Math.cos(angle40);
    st.vy = breakSpd * Math.sin(angle40);
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    st.z += st.vz * dt;
    st.speed = breakSpd;
    st.pitch = -angle40 * 0.65;
    st.roll = -steerIn * 0.16;
  }

  // Finish at 5.5 s (or 3.5 s on 3rd+ launch) -> transition seamlessly into Reindeer Flight!
  if (ls.elapsed >= ls.duration) {
    const curX = st.x, curY = Math.max(st.y, h(st.x, st.z) + 14), curZ = st.z, curYaw = st.yaw;
    ls.launchCount++;
    ls.phase = 'idle';
    ls.fHeld = false;
    ls.fHoldTime = 0;
    ls.elapsed = 0;
    ls.launchedJustNow = true;
    startFlying(st, { x: curX, y: curY, z: curZ, yaw: curYaw });
    st.speed = 46.0;
    st.vy = 14.0;
    applyBeatMetrics(ls, 0, true, dt);
    return { active: false, swapNow: false, launchNow: true, bellNow, autoInput: null };
  }

  return {
    active: true,
    inBreakAir: tEff >= 4.70,
    swapNow: false,
    launchNow: false,
    bellNow,
    autoInput: {
      throttle: 1.0,
      steer: steerCmd,
      brake: false,
      jump: false,
      burst: tEff >= 1.2,
      launchInvulnerable: true,
    },
  };
}
