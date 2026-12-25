// "Watch me play" (P) — steers the sleigh cleanly down the Long Run using the same inputs as a player.
// Deterministic (no Math.random()), loops smoothly after admiring the gate so 60s+ runs never stall.

import { clamp } from '../../art-direction/js/kit.js';
import { runX } from './land.js';
import { wrapAngle, resetRun } from './travel.js';

export function createAutoState() {
  return {
    active: false,
    gatePause: 0,
    laps: 0,
  };
}

// Computes sleigh inputs from current state (used both by P mode and deterministic tests).
export function computeAutoInput(st, trees = [], opts = {}) {
  const lookZ = Math.min(898, st.z + 18 + st.speed * 0.35);
  const targetX = runX(lookZ);
  let dx = targetX - st.x;
  let dz = Math.max(8, lookZ - st.z);

  // Gentle obstacle avoidance if a pine sits near our projected line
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

  // Use burst on clear fast straights so the run feels thrilling and finishes in 40-55s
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

export function stepAuto(auto, st, trees, dt) {
  if (!auto.active) return null;
  if (st.finished) {
    auto.gatePause += dt;
    if (auto.gatePause > 2.4) {
      auto.gatePause = 0;
      auto.laps++;
      resetRun(st);
    }
    return { throttle: 0, steer: 0, brake: true, burst: false, pat: false };
  }
  return computeAutoInput(st, trees);
}
