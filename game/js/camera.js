// Smooth, player-first camera with eased I J K L panning, U O zooming, stay-put hold,
// 6 s delayed slow return while moving, and snow/obstacle/tree/city-wall collision safety.
// Pure JS (no Three.js import needed) so camera.test.mjs runs directly in Node.

import { clamp, mix } from '../../art-direction/js/kit.js';
import { h, CLOUD_DECK } from './land.js';
import { wrapAngle } from './travel.js';

const DEG = Math.PI / 180;
export const CAM_CFG = {
  tapAngle: 8 * DEG,           // ~8 deg smooth nudge on a quick tap
  tapThreshold: 0.14,          // presses shorter than 0.14 s count as a tap
  maxYawSpeed: 140 * DEG,      // ~140 deg/s reached within 0.25 s hold
  maxPitchSpeed: 105 * DEG,
  rampTime: 0.24,
  stopDecay: 14.0,
  movingWait: 6.0,             // wait 6 s while moving before drifting back
  returnDuration: 3.0,         // drift back gently over ~3 s
};

export function createCameraState() {
  return {
    userYaw: 0,
    userPitch: 0,
    userZoom: 1,
    yawVel: 0,
    pitchVel: 0,
    zoomVel: 0,
    nudgeYaw: 0,
    nudgePitch: 0,
    holdYawTime: 0,
    holdPitchTime: 0,
    lastYawIn: 0,
    lastPitchIn: 0,
    idleTime: 0,
    returnStartYaw: 0,
    returnStartPitch: 0,
    returning: false,
    curYaw: 0,
    curPitch: 0.08,
    curDist: 10.2,
    curHeight: 2.3,
    curFov: 50,
    curRoll: 0,
    initialized: false,
    // Map panning/zooming state when M map is open
    mapPanX: 0,
    mapPanY: 0,
    mapZoom: 1,
  };
}

// Push camera point cleanly out of buildings, bunkers, sheds, nearby trees, and the Sky City middle wall.
function clampCameraClear(px, py, pz, lookX, lookZ, obstacles, trees, mode) {
  let x = px, y = py, z = pz;
  if (obstacles && obstacles.length) {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const padR = ob.r + 0.75;
      const dx = x - ob.x, dz = z - ob.z;
      const d = Math.hypot(dx, dz);
      if (d < padR) {
        const nx = d > 0.001 ? dx / d : 0;
        const nz = d > 0.001 ? dz / d : 1;
        x = ob.x + nx * (padR + 0.05);
        z = ob.z + nz * (padR + 0.05);
      }
    }
  }
  if (trees && trees.length) {
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      const padR = (tr.r || 0.7) + 0.55;
      const dx = x - tr.x, dz = z - tr.z;
      if (Math.abs(dx) > padR || Math.abs(dz) > padR) continue;
      const d = Math.hypot(dx, dz);
      if (d < padR) {
        const nx = d > 0.001 ? dx / d : (lookX - tr.x) / (Math.hypot(lookX - tr.x, lookZ - tr.z) || 1);
        const nz = d > 0.001 ? dz / d : (lookZ - tr.z) / (Math.hypot(lookX - tr.x, lookZ - tr.z) || 1);
        x = tr.x + nx * (padR + 0.05);
        z = tr.z + nz * (padR + 0.05);
      }
    }
  }
  // Never clip inside the Sky City central drum/pedestal wall when near the terrace/city
  if ((mode === 'terrace' || mode === 'flying') && y > CLOUD_DECK.cityY - 10 && y < CLOUD_DECK.cityY + 14) {
    const cdx = x - CLOUD_DECK.cityX, cdz = z - CLOUD_DECK.cityZ;
    const cd = Math.hypot(cdx, cdz);
    if (cd < 16.8) {
      const s = 16.9 / Math.max(cd, 0.1);
      x = CLOUD_DECK.cityX + cdx * s;
      z = CLOUD_DECK.cityZ + cdz * s;
    }
  }
  const minFloor = mode === 'terrace' ? (CLOUD_DECK.cityY + 0.85) : (h(x, z) + 0.78);
  if (y < minFloor) y = minFloor;
  return [x, y, z];
}

// Step player camera input (eased tap ~8 deg, eased hold -> 140 deg/s in 0.25 s, stay-put standing, 6s->3s slow return moving).
export function stepCameraInput(camState, controls, isMoving, dt, mode = 'sleigh') {
  // J = pan left (+1), L = pan right (-1)
  const yawIn = (controls.camLeft ? 1 : 0) + (controls.camRight ? -1 : 0);
  // I = look UP (-1 on orbital pitch -> camera lowers & gaze tilts UP!), K = look DOWN (+1 -> camera rises & looks DOWN!)
  const pitchIn = (controls.camDown ? 1 : 0) + (controls.camUp ? -1 : 0);
  const zoomIn = (controls.zoomOut ? 1 : 0) + (controls.zoomIn ? -1 : 0);

  const anyCamKey = yawIn !== 0 || pitchIn !== 0 || zoomIn !== 0 || !!controls.touchCamActive;

  // Yaw easing + tap nudge
  if (yawIn !== 0) {
    if (yawIn !== camState.lastYawIn) camState.holdYawTime = 0;
    camState.holdYawTime += dt;
    const u = clamp(camState.holdYawTime / CAM_CFG.rampTime, 0, 1);
    const ramp = u * u * (3 - 2 * u); // smooth ease-in reaching 140 deg/s by 0.24 s!
    const targetVel = yawIn * CAM_CFG.maxYawSpeed * ramp;
    camState.yawVel += (targetVel - camState.yawVel) * (1 - Math.exp(-22 * dt));
    camState.nudgeYaw = 0;
  } else {
    if (camState.lastYawIn !== 0 && camState.holdYawTime > 0 && camState.holdYawTime < CAM_CFG.tapThreshold) {
      // Quick tap -> guarantee clean ~8 deg total nudge
      const alreadyMoved = Math.abs(camState.yawVel) * camState.holdYawTime * 0.5;
      const rem = Math.max(0, CAM_CFG.tapAngle - alreadyMoved);
      camState.nudgeYaw += camState.lastYawIn * rem;
    }
    camState.holdYawTime = 0;
    camState.yawVel *= Math.exp(-CAM_CFG.stopDecay * dt);
    if (Math.abs(camState.yawVel) < 0.002) camState.yawVel = 0;
  }
  camState.lastYawIn = yawIn;

  // Pitch easing + tap nudge
  if (pitchIn !== 0) {
    if (pitchIn !== camState.lastPitchIn) camState.holdPitchTime = 0;
    camState.holdPitchTime += dt;
    const u = clamp(camState.holdPitchTime / CAM_CFG.rampTime, 0, 1);
    const ramp = u * u * (3 - 2 * u);
    const targetVel = pitchIn * CAM_CFG.maxPitchSpeed * ramp;
    camState.pitchVel += (targetVel - camState.pitchVel) * (1 - Math.exp(-22 * dt));
    camState.nudgePitch = 0;
  } else {
    if (camState.lastPitchIn !== 0 && camState.holdPitchTime > 0 && camState.holdPitchTime < CAM_CFG.tapThreshold) {
      const alreadyMoved = Math.abs(camState.pitchVel) * camState.holdPitchTime * 0.5;
      const rem = Math.max(0, CAM_CFG.tapAngle * 0.85 - alreadyMoved);
      camState.nudgePitch += camState.lastPitchIn * rem;
    }
    camState.holdPitchTime = 0;
    camState.pitchVel *= Math.exp(-CAM_CFG.stopDecay * dt);
    if (Math.abs(camState.pitchVel) < 0.002) camState.pitchVel = 0;
  }
  camState.lastPitchIn = pitchIn;

  // Apply eased velocity & tap nudge
  const nudgeStepY = camState.nudgeYaw * (1 - Math.exp(-18 * dt));
  camState.nudgeYaw -= nudgeStepY;
  if (Math.abs(camState.nudgeYaw) < 0.0005) { camState.userYaw = wrapAngle(camState.userYaw + camState.nudgeYaw); camState.nudgeYaw = 0; }
  camState.userYaw = wrapAngle(camState.userYaw + camState.yawVel * dt + nudgeStepY);

  const nudgeStepP = camState.nudgePitch * (1 - Math.exp(-18 * dt));
  camState.nudgePitch -= nudgeStepP;
  if (Math.abs(camState.nudgePitch) < 0.0005) { camState.userPitch += camState.nudgePitch; camState.nudgePitch = 0; }
  const minPitch = mode === 'flying' ? -0.95 : -0.78; // generous upward gaze with I!
  const maxPitch = mode === 'flying' ? 1.34 : 1.08;   // deep downward gaze with K!
  camState.userPitch = clamp(camState.userPitch + camState.pitchVel * dt + nudgeStepP, minPitch, maxPitch);

  // Smooth zoom with U / O
  const targetZoomVel = zoomIn * 0.95;
  camState.zoomVel += (targetZoomVel - camState.zoomVel) * (1 - Math.exp(-14 * dt));
  if (Math.abs(camState.zoomVel) > 0.001) {
    camState.userZoom = clamp(camState.userZoom * (1 + camState.zoomVel * dt), 0.55, 2.0);
  }

  // Stay-put rule:
  // - Any camera key stops any return immediately!
  // - Standing still: NEVER moves back (stays put forever!).
  // - Moving: waits 6.0 s after last camera key, then drifts back smoothly over ~3.0 s!
  if (anyCamKey) {
    camState.idleTime = 0;
    camState.returning = false;
  } else if (isMoving) {
    camState.idleTime += dt;
    if (camState.idleTime >= CAM_CFG.movingWait) {
      if (!camState.returning) {
        camState.returning = true;
        camState.returnStartYaw = camState.userYaw;
        camState.returnStartPitch = camState.userPitch;
      }
      const u = clamp((camState.idleTime - CAM_CFG.movingWait) / CAM_CFG.returnDuration, 0, 1);
      const ease = 1 - (u * u * (3 - 2 * u)); // smooth S-curve from 1 -> 0 over exactly 3.0 s!
      camState.userYaw = wrapAngle(camState.returnStartYaw * ease);
      camState.userPitch = camState.returnStartPitch * ease;
      if (u >= 1) {
        camState.userYaw = 0;
        camState.userPitch = 0;
        camState.returning = false;
      }
    }
  } else {
    // Standing still: reset return flag and do NOT count toward auto-return!
    camState.returning = false;
    camState.idleTime = 0;
  }
}

export function updateCamera(cam, camState, player, controls, dt, opts = {}) {
  const reducedMotion = !!opts.reducedMotion;

  // When Map (M) is open, I J K L pan the printed map and U O zoom it cleanly!
  if (opts.mapOpen) {
    const panX = (controls.camLeft ? 1 : 0) - (controls.camRight ? 1 : 0);
    const panY = (controls.camUp ? 1 : 0) - (controls.camDown ? 1 : 0);
    const zIn = (controls.zoomIn ? 1 : 0) - (controls.zoomOut ? 1 : 0);
    camState.mapZoom = clamp(camState.mapZoom * (1 + zIn * 1.1 * dt), 1.0, 3.0);
    const maxPan = (camState.mapZoom - 1) * 180;
    camState.mapPanX = clamp(camState.mapPanX + panX * 260 * dt, -maxPan, maxPan);
    camState.mapPanY = clamp(camState.mapPanY + panY * 260 * dt, -maxPan, maxPan);
    return;
  }

  const isMoving = !opts.insideBunker && !opts.insideSantaHall && !opts.buildCursor?.active
    && !opts.speaker && (player.speed > 1.2);
  stepCameraInput(camState, controls, isMoving, dt, player.mode);

  const asp = cam.aspect || 1.6;
  const phoneWide = asp < 0.85 ? mix(1.36, 1.0, clamp((asp - 0.42) / 0.43, 0, 1)) : 1.0;

  // Inside Santa's Hall (Part 3 + Milestone 7): I J K L & U O freely look and zoom, staying where placed!
  if (opts.insideSantaHall) {
    const ip = opts.interiorPlayer || { x: 0, z: 5.8 };
    const sx = opts.santaX ?? 0.55;
    const isPhone = asp < 0.85;
    const baseDist = (isPhone ? 6.9 : 6.4) * camState.userZoom;
    const yaw = wrapAngle((isPhone ? -0.05 : -0.14) + camState.userYaw);
    const pitch = clamp(-0.01 + camState.userPitch, -0.45, 0.72);
    const lookX = mix(sx - 0.32, ip.x * 0.75, 0.25);
    const lookY = (isPhone ? 1.88 : 1.82) + Math.max(0, -pitch - 0.08) * baseDist * 0.75;
    const lookZ = -0.35;
    const cp = Math.cos(pitch);
    const cx = clamp(lookX + Math.sin(yaw) * cp * baseDist + ip.x * 0.15, -13.5, 13.5);
    const cz = clamp(lookZ + Math.cos(yaw) * cp * baseDist + (ip.z - 5.8) * 0.5, -1.2, 8.8);
    const cy = clamp(lookY + Math.sin(pitch) * baseDist + 0.18, 0.75, 5.2);
    const farAway = !camState.initialized || Math.hypot(cam.position.x - cx, cam.position.z - cz) > 12;
    const k = farAway ? 1.0 : (1 - Math.exp(-8.0 * dt));
    camState.initialized = true;
    const targetF = isPhone ? 52 : 44;
    cam.fov = farAway ? targetF : cam.fov + (targetF - cam.fov) * k;
    cam.position.set(
      cam.position.x + (cx - cam.position.x) * k,
      cam.position.y + (cy - cam.position.y) * k,
      cam.position.z + (cz - cam.position.z) * k,
    );
    cam.up.set(0, 1, 0);
    cam.lookAt(lookX, lookY, lookZ);
    cam.updateProjectionMatrix();
    return;
  }

  // Inside a round bunker salon: I J K L & U O freely look and stay put!
  // When the resident speaks (Part 9), smoothly frame their lit bare-paper face (>= 1/6 screen height)!
  if (opts.insideBunker) {
    const ip = opts.interiorPlayer || { x: 0, z: 3.6 };
    const talking = !!opts.bunkerSpeaking;
    const headY = opts.bunkerHeadY || 1.66;
    const baseDist = talking ? (asp < 0.85 ? 1.85 : 1.52) : (asp < 0.85 ? 6.4 : 5.3);
    const dist = baseDist * camState.userZoom;
    const yaw = wrapAngle((talking ? 0.34 : 0) + camState.userYaw);
    const pitch = clamp((talking ? 0.01 : 0.08) + camState.userPitch, -0.38, 0.72);
    const lookX = talking ? 0.35 : 0.15;
    const lookY = (talking ? headY - 0.03 : 1.48) + Math.max(0, -pitch - 0.05) * dist * 0.55;
    const lookZ = talking ? -1.95 : -1.6;
    const cp = Math.cos(pitch);
    let cx = lookX + Math.sin(yaw) * cp * dist + (talking ? 0 : ip.x * 0.25);
    let cz = lookZ + Math.cos(yaw) * cp * dist + (talking ? 0 : (ip.z - 3.6) * 0.25);
    const cy = clamp(lookY + Math.sin(pitch) * dist + (talking ? 0.02 : 0.15), 0.5, 4.1);
    const r = Math.hypot(cx, cz);
    if (r > 5.0) { cx = (cx / r) * 5.0; cz = (cz / r) * 5.0; }
    const farAway = !camState.initialized || Math.hypot(cam.position.x - cx, cam.position.z - cz) > 12;
    const k = farAway ? 1.0 : (1 - Math.exp(-9.0 * dt));
    camState.initialized = true;
    const targetFov = talking ? 34 : 44;
    cam.fov = farAway ? targetFov : cam.fov + (targetFov - cam.fov) * k;
    cam.position.set(
      cam.position.x + (cx - cam.position.x) * k,
      cam.position.y + (cy - cam.position.y) * k,
      cam.position.z + (cz - cam.position.z) * k,
    );
    cam.up.set(0, 1, 0);
    cam.lookAt(lookX, lookY, lookZ);
    cam.updateProjectionMatrix();
    return;
  }

  // Build mode (B): I J K L & U O freely orbit and stay put!
  if (opts.buildCursor?.active) {
    const bc = opts.buildCursor;
    const focusX = bc.center.x * 0.6 + bc.x * 0.4;
    const focusZ = bc.center.z * 0.6 + bc.z * 0.4;
    const focusY = h(focusX, focusZ) + 2.4;
    const dist = (asp < 0.85 ? 52 : 42) * camState.userZoom;
    const yaw = wrapAngle(Math.PI - 0.36 + camState.userYaw);
    const pitch = clamp(0.24 + camState.userPitch, 0.06, 1.25);
    const cp = Math.cos(pitch);
    const cx = focusX + Math.sin(yaw) * cp * dist;
    const cz = focusZ + Math.cos(yaw) * cp * dist;
    const cy = Math.max(h(cx, cz) + 2.5, focusY + Math.sin(pitch) * dist);
    const k = 1 - Math.exp(-8.5 * dt);
    cam.fov += (42 - cam.fov) * k;
    cam.position.set(
      cam.position.x + (cx - cam.position.x) * k,
      cam.position.y + (cy - cam.position.y) * k,
      cam.position.z + (cz - cam.position.z) * k,
    );
    cam.up.set(0, 1, 0);
    cam.lookAt(focusX, focusY + 1.5, focusZ);
    cam.updateProjectionMatrix();
    return;
  }

  // Conversation camera (Part 9): goes to the sunlit side of the speaker's face (bare paper >= 1/6 screen height),
  // with no player/sleigh in front, AND layers player's I J K L & U O on top!
  if (opts.speaker) {
    const sp = opts.speaker;
    const sy = h(sp.x, sp.z) + (sp.headY || 1.62);
    const baseYaw = Math.atan2(-0.82, 0.57); // sunlit -X/+Z side matching LIT_FACE_YAW in people.js!
    const yaw = wrapAngle(baseYaw + camState.userYaw);
    const pitch = clamp(0.01 + camState.userPitch, -0.35, 0.65);
    const dist = (asp < 0.85 ? 1.82 : 1.50) * camState.userZoom;
    const cp = Math.cos(pitch);
    let cx = sp.x + Math.sin(yaw) * cp * dist;
    let cz = sp.z + Math.cos(yaw) * cp * dist;
    let cy = sy + Math.sin(pitch) * dist + 0.02;
    [cx, cy, cz] = clampCameraClear(cx, cy, cz, sp.x, sp.z, opts.obstacles, opts.trees, 'foot');
    const farAway = !camState.initialized || Math.hypot(cam.position.x - cx, cam.position.z - cz) > 8;
    const k = farAway ? 1.0 : (1 - Math.exp(-8.5 * dt));
    camState.initialized = true;
    cam.fov = farAway ? 34 : cam.fov + (34 - cam.fov) * k;
    cam.position.set(
      cam.position.x + (cx - cam.position.x) * k,
      cam.position.y + (cy - cam.position.y) * k,
      cam.position.z + (cz - cam.position.z) * k,
    );
    cam.up.set(0, 1, 0);
    cam.lookAt(sp.x, sy - 0.03 + Math.max(0, -pitch) * 0.7, sp.z);
    cam.updateProjectionMatrix();
    return;
  }

  // Outdoor travel modes: sleigh, skis, foot, flying, terrace + additive launch offsets (Part 4/5)!
  const lc = opts.launchCam || null;
  let targetDist, targetHeight, targetFov, sideBias, lookAhead, lookYOff, targetRoll;
  if (player.mode === 'flying') {
    const speedT = clamp((player.speed - 18) / 37, 0, 1);
    targetDist = mix(16.2, 13.0, speedT) * phoneWide * camState.userZoom;
    targetHeight = mix(2.6, 1.8, speedT);
    targetFov = mix(46, 62, speedT);
    sideBias = asp < 0.85 ? 0.44 : 0.56;
    lookAhead = 4.2;
    lookYOff = 1.35;
    targetRoll = reducedMotion ? 0 : clamp(player.roll * 0.22, -0.075, 0.075);
  } else if (player.mode === 'terrace') {
    targetDist = 7.6 * phoneWide * camState.userZoom;
    targetHeight = 2.0;
    targetFov = 48;
    sideBias = 0.22;
    lookAhead = 1.6;
    lookYOff = 1.5;
    targetRoll = 0;
  } else if (player.mode === 'sleigh') {
    const speedT = clamp((player.speed - 4) / 28, 0, 1);
    const isPhone = asp < 0.85;
    targetDist = mix(isPhone ? 12.0 : 11.0, 7.0, speedT) * phoneWide * camState.userZoom;
    targetHeight = mix(2.6, 1.3, speedT);
    targetFov = mix(isPhone ? 54 : 48, 66, speedT);
    sideBias = isPhone ? 0.14 : 0.42;
    lookAhead = mix(isPhone ? 1.15 : 2.4, isPhone ? 2.6 : 3.6, speedT);
    lookYOff = isPhone ? 1.35 : 1.35;
    targetRoll = reducedMotion ? 0 : clamp(-player.steerVisual * 0.055 * speedT - player.lateralSpeed * 0.004, -0.075, 0.075);
  } else if (player.mode === 'skis') {
    const speedT = clamp((player.speed - 3) / 24, 0, 1);
    targetDist = mix(7.6, 5.6, speedT) * phoneWide * camState.userZoom;
    targetHeight = mix(2.1, 1.25, speedT);
    targetFov = mix(50, 64, speedT);
    sideBias = asp < 0.85 ? 0.22 : 0.28;
    lookAhead = mix(1.6, 3.2, speedT);
    lookYOff = 1.25;
    targetRoll = reducedMotion ? 0 : clamp(-player.steerVisual * 0.075 * speedT, -0.085, 0.085);
  } else {
    targetDist = 6.2 * phoneWide * camState.userZoom;
    targetHeight = 1.9;
    targetFov = 46;
    sideBias = 0.16;
    lookAhead = 1.1;
    lookYOff = 1.35;
    targetRoll = 0;
  }

  // Additive launch camera framing (never overrides player's I J K L view!)
  if (lc) {
    targetDist = Math.max(4.5, targetDist + (lc.distAdd || 0));
    targetHeight = Math.max(0.45, targetHeight + (lc.heightAdd || 0));
    targetFov = clamp(targetFov + (lc.fovAdd || 0), 42, 82);
  }

  const speedPitch = (player.mode === 'foot' || player.mode === 'terrace') ? 0.10
    : player.mode === 'flying' ? 0.07
    : mix(0.05, -0.02, clamp((player.speed - 4) / 28, 0, 1));
  const targetYaw = wrapAngle(player.yaw + Math.PI + sideBias + camState.userYaw + (lc?.yawAdd || 0));
  const targetPitch = clamp(0.02 + speedPitch + camState.userPitch + (lc?.pitchAdd || 0), -0.95, player.mode === 'flying' ? 1.36 : 1.15);

  if (!camState.initialized) {
    camState.curYaw = targetYaw;
    camState.curPitch = targetPitch;
    camState.curDist = targetDist;
    camState.curHeight = targetHeight;
    camState.curFov = targetFov;
    camState.curRoll = targetRoll;
    camState.initialized = true;
  } else {
    const fast = Math.abs(camState.yawVel) > 0.05 || Math.abs(camState.pitchVel) > 0.05 || Math.abs(camState.nudgeYaw) > 0.005 || Math.abs(camState.nudgePitch) > 0.005;
    const kYaw = 1 - Math.exp(-(fast ? 16.0 : 6.0) * dt);
    const kSmooth = 1 - Math.exp(-5.8 * dt);
    camState.curYaw = wrapAngle(camState.curYaw + wrapAngle(targetYaw - camState.curYaw) * kYaw);
    camState.curPitch += (targetPitch - camState.curPitch) * kYaw;
    camState.curDist += (targetDist - camState.curDist) * kSmooth;
    camState.curHeight += (targetHeight - camState.curHeight) * kSmooth;
    camState.curFov += (targetFov - camState.curFov) * kSmooth;
    camState.curRoll += (targetRoll - camState.curRoll) * kSmooth;
  }

  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const lookX = player.x + fx * lookAhead;
  const lookZ = player.z + fz * lookAhead;
  // When I looks UP (negative curPitch), smoothly tilt gaze target upward while keeping camera above snow!
  const upTiltBoost = Math.max(0, -camState.curPitch - 0.06) * camState.curDist * 1.15;
  const lookY = player.y + lookYOff + upTiltBoost;

  const cp = Math.cos(camState.curPitch);
  let px = lookX + Math.sin(camState.curYaw) * cp * camState.curDist;
  let pz = lookZ + Math.cos(camState.curYaw) * cp * camState.curDist;
  let py = player.y + lookYOff + Math.sin(camState.curPitch) * camState.curDist + camState.curHeight * 0.42;

  // Beat 6 (THE BREAK): leave the camera behind near breakOrigin for ~0.5 s as the team tears up at 40 deg, then chase!
  if (lc?.lagBlend > 0.001 && lc.breakOrigin) {
    const bo = lc.breakOrigin;
    const lagDist = Math.max(8.5, camState.curDist + 2.4);
    const lpx = bo.x + Math.sin(camState.curYaw) * cp * lagDist;
    const lpz = bo.z + Math.cos(camState.curYaw) * cp * lagDist;
    const lpy = bo.y + 1.85 + Math.max(0, Math.sin(camState.curPitch)) * lagDist * 0.45;
    px = mix(px, lpx, lc.lagBlend);
    py = mix(py, lpy, lc.lagBlend);
    pz = mix(pz, lpz, lc.lagBlend);
  }

  [px, py, pz] = clampCameraClear(px, py, pz, lookX, lookZ, opts.obstacles, opts.trees, player.mode);

  cam.fov = camState.curFov;
  cam.position.set(px, py, pz);
  cam.up.set(Math.sin(camState.curRoll), Math.cos(camState.curRoll), 0);
  cam.lookAt(lookX, lookY + 0.45, lookZ);
  cam.updateProjectionMatrix();
}
