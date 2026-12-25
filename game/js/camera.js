// Speed-responsive follow camera for sleigh, skis, and walking + full I J K L / U O override.
// No camera shake by default (so woodcut lines never crawl).

import { clamp, mix } from '../../art-direction/js/kit.js';
import { h, CLOUD_DECK } from './land.js';
import { wrapAngle } from './travel.js';

export function createCameraState() {
  return {
    userYaw: 0,
    userPitch: 0,
    userZoom: 1,
    idleTime: 99,
    curYaw: 0,
    curPitch: 0.08,
    curDist: 10.2,
    curHeight: 2.3,
    curFov: 50,
    curRoll: 0,
    initialized: false,
  };
}

export function updateCamera(cam, camState, player, controls, dt, opts = {}) {
  const reducedMotion = !!opts.reducedMotion;

  // I J K L turn the camera, U O zoom — always wins over automatic camera in every mode
  const yawIn = (controls.camRight ? -1 : 0) + (controls.camLeft ? 1 : 0);
  const pitchIn = (controls.camUp ? 1 : 0) + (controls.camDown ? -1 : 0);
  const zoomIn = (controls.zoomOut ? 1 : 0) + (controls.zoomIn ? -1 : 0);

  if (yawIn !== 0 || pitchIn !== 0 || controls.touchCamActive) {
    camState.userYaw = wrapAngle(camState.userYaw + yawIn * 1.45 * dt);
    const maxPitch = player.mode === 'flying' ? 1.32 : 1.05;
    camState.userPitch = clamp(camState.userPitch + pitchIn * 1.0 * dt, -0.35, maxPitch);
    camState.idleTime = 0;
  } else {
    camState.idleTime += dt;
    if (camState.idleTime > 2.0) {
      const k = 1 - Math.exp(-1.4 * dt);
      camState.userYaw *= (1 - k);
      camState.userPitch *= (1 - k);
      if (Math.abs(camState.userYaw) < 0.002) camState.userYaw = 0;
      if (Math.abs(camState.userPitch) < 0.002) camState.userPitch = 0;
    }
  }

  if (zoomIn !== 0) {
    camState.userZoom = clamp(camState.userZoom * (1 + zoomIn * 0.9 * dt), 0.55, 1.9);
  }

  const asp = cam.aspect || 1.6;
  const phoneWide = asp < 0.85 ? mix(1.18, 1.0, clamp((asp - 0.42) / 0.43, 0, 1)) : 1.0;

  let targetDist, targetHeight, targetFov, sideBias, lookAhead, lookYOff, targetRoll;
  if (player.mode === 'flying') {
    const speedT = clamp((player.speed - 18) / 37, 0, 1);
    targetDist = mix(16.2, 13.0, speedT) * phoneWide * camState.userZoom;
    targetHeight = mix(2.6, 1.8, speedT);
    targetFov = mix(46, 58, speedT);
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
    targetDist = mix(11.0, 7.0, speedT) * phoneWide * camState.userZoom;
    targetHeight = mix(2.6, 1.3, speedT);
    targetFov = mix(48, 66, speedT);
    sideBias = asp < 0.85 ? 0.34 : 0.42;
    lookAhead = mix(2.4, 3.6, speedT);
    lookYOff = asp < 0.85 ? 1.55 : 1.35;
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
    // On foot: calm, closer third-person framing
    targetDist = 6.2 * phoneWide * camState.userZoom;
    targetHeight = 1.9;
    targetFov = 46;
    sideBias = 0.16;
    lookAhead = 1.1;
    lookYOff = 1.35;
    targetRoll = 0;
  }

  const speedPitch = (player.mode === 'foot' || player.mode === 'terrace') ? 0.10
    : player.mode === 'flying' ? 0.07
    : mix(0.05, -0.02, clamp((player.speed - 4) / 28, 0, 1));
  const targetYaw = wrapAngle(player.yaw + Math.PI + sideBias + camState.userYaw);
  const targetPitch = clamp(0.02 + speedPitch + camState.userPitch, -0.28, player.mode === 'flying' ? 1.36 : 1.15);

  if (!camState.initialized) {
    camState.curYaw = targetYaw;
    camState.curPitch = targetPitch;
    camState.curDist = targetDist;
    camState.curHeight = targetHeight;
    camState.curFov = targetFov;
    camState.curRoll = targetRoll;
    camState.initialized = true;
  } else {
    const smoothK = 1 - Math.exp(-5.5 * dt);
    const fastK = 1 - Math.exp(-10 * dt);
    camState.curYaw = wrapAngle(camState.curYaw + wrapAngle(targetYaw - camState.curYaw) * (camState.idleTime < 0.2 ? fastK : smoothK));
    camState.curPitch += (targetPitch - camState.curPitch) * (camState.idleTime < 0.2 ? fastK : smoothK);
    camState.curDist += (targetDist - camState.curDist) * smoothK;
    camState.curHeight += (targetHeight - camState.curHeight) * smoothK;
    camState.curFov += (targetFov - camState.curFov) * smoothK;
    camState.curRoll += (targetRoll - camState.curRoll) * smoothK;
  }

  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const lookX = player.x + fx * lookAhead;
  const lookZ = player.z + fz * lookAhead;
  const lookY = player.y + lookYOff;

  const cp = Math.cos(camState.curPitch);
  let px = lookX + Math.sin(camState.curYaw) * cp * camState.curDist;
  let pz = lookZ + Math.cos(camState.curYaw) * cp * camState.curDist;
  let py = lookY + Math.sin(camState.curPitch) * camState.curDist + camState.curHeight * 0.42;

  const floorY = player.mode === 'terrace' ? (CLOUD_DECK.cityY + 0.85) : (h(px, pz) + 0.75);
  if (py < floorY) py = floorY;

  // Inside Santa's Hall (Milestone 7): doorway view frames Santa (shut eyes, list, back to window),
  // the slow line of trudging workers through the glass, AND his awake reflection — all readable at 390 px!
  // I J K L & U O freely look and zoom anywhere around the hall.
  if (opts.insideSantaHall) {
    const ip = opts.interiorPlayer || { x: 0, z: 5.8 };
    const sx = opts.santaX ?? 0.55;
    const isPhone = asp < 0.85;
    const baseDist = (isPhone ? 6.9 : 6.4) * camState.userZoom;
    const yaw = wrapAngle((isPhone ? -0.05 : -0.14) + camState.userYaw);
    const pitch = clamp(-0.01 + camState.userPitch, -0.22, 0.72);
    // Track between Santa and the doorway/player cleanly as they stroll along the gallery
    const lookX = mix(sx - 0.32, ip.x * 0.75, 0.25);
    const lookY = isPhone ? 1.88 : 1.82;
    const lookZ = -0.35;
    const cp = Math.cos(pitch);
    const cx = clamp(lookX + Math.sin(yaw) * cp * baseDist + ip.x * 0.15, -13.5, 13.5);
    const cz = clamp(lookZ + Math.cos(yaw) * cp * baseDist + (ip.z - 5.8) * 0.5, -1.2, 8.8);
    const cy = clamp(lookY + Math.sin(pitch) * baseDist + 0.18, 0.75, 5.2);
    const farAway = !camState.initialized || Math.hypot(cam.position.x - cx, cam.position.z - cz) > 12;
    const k = farAway ? 1.0 : (1 - Math.exp(-5.0 * dt));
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

  // Inside a round bunker salon: calm, warm framing of the host & signature props; I J K L / U O always work!
  if (opts.insideBunker) {
    const ip = opts.interiorPlayer || { x: 0, z: 3.6 };
    const dist = (asp < 0.85 ? 6.4 : 5.3) * camState.userZoom;
    const yaw = wrapAngle(camState.userYaw);
    const pitch = clamp(0.08 + camState.userPitch, -0.14, 0.72);
    const lookX = 0.15, lookY = 1.48, lookZ = -1.6;
    const cp = Math.cos(pitch);
    let cx = lookX + Math.sin(yaw) * cp * dist + ip.x * 0.25;
    let cz = lookZ + Math.cos(yaw) * cp * dist + (ip.z - 3.6) * 0.25;
    const cy = clamp(lookY + Math.sin(pitch) * dist + 0.15, 0.5, 4.1);
    // Keep camera smoothly inside the 5.5 m curved bunker dome
    const r = Math.hypot(cx, cz);
    if (r > 5.0) { cx = (cx / r) * 5.0; cz = (cz / r) * 5.0; }
    const farAway = !camState.initialized || Math.hypot(cam.position.x - cx, cam.position.z - cz) > 12;
    const k = farAway ? 1.0 : (1 - Math.exp(-7.0 * dt));
    camState.initialized = true;
    cam.fov = farAway ? 44 : cam.fov + (44 - cam.fov) * k;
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

  // In Build Mode (B), overlook the Settlement fire with the camp hill visible behind (matching settlement-woodcut.jpg!)
  // I J K L and U O still freely orbit and zoom the build view.
  if (opts.buildCursor?.active) {
    const bc = opts.buildCursor;
    const focusX = bc.center.x * 0.6 + bc.x * 0.4;
    const focusZ = bc.center.z * 0.6 + bc.z * 0.4;
    const focusY = h(focusX, focusZ) + 2.4;
    const dist = (asp < 0.85 ? 52 : 42) * camState.userZoom;
    // Looking north-northeast from south-southwest puts all 15 camp sheds on the hill directly behind the fire!
    const yaw = wrapAngle(Math.PI - 0.36 + camState.userYaw);
    const pitch = clamp(0.24 + camState.userPitch, 0.08, 1.15);
    const cp = Math.cos(pitch);
    const cx = focusX + Math.sin(yaw) * cp * dist;
    const cz = focusZ + Math.cos(yaw) * cp * dist;
    const cy = Math.max(h(cx, cz) + 2.5, focusY + Math.sin(pitch) * dist);
    const k = 1 - Math.exp(-6.5 * dt);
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

  // When talking to someone, frame the speaker cleanly from their sunlit side (never behind player's scarf)
  if (opts.speaker && camState.idleTime > 0.25) {
    const sp = opts.speaker;
    const sy = h(sp.x, sp.z) + 1.42;
    const dx = player.x - sp.x, dz = player.z - sp.z;
    const d = Math.hypot(dx, dz) || 1;
    const dist = asp < 0.85 ? 3.8 : 3.4;
    // Offset camera cleanly aside from the player so neither musher nor scarf photobombs the lens
    const cx = sp.x + (dx / d) * (dist * 0.55) + (-dz / d) * (dist * 0.85);
    const cz = sp.z + (dz / d) * (dist * 0.55) + (dx / d) * (dist * 0.85);
    const cy = Math.max(h(cx, cz) + 0.95, sy + 0.2);
    const k = 1 - Math.exp(-5.0 * dt);
    cam.fov += (40 - cam.fov) * k;
    cam.position.set(
      cam.position.x + (cx - cam.position.x) * k,
      cam.position.y + (cy - cam.position.y) * k,
      cam.position.z + (cz - cam.position.z) * k,
    );
    cam.up.set(0, 1, 0);
    cam.lookAt(sp.x, sy - 0.1, sp.z);
    cam.updateProjectionMatrix();
    return;
  }

  cam.fov = camState.curFov;
  cam.position.set(px, py, pz);
  cam.up.set(Math.sin(camState.curRoll), Math.cos(camState.curRoll), 0);
  cam.lookAt(lookX, lookY + 0.45, lookZ);
  cam.updateProjectionMatrix();
}
