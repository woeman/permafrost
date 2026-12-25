// Speed-responsive follow camera + full I J K L / U O keyboard & touch override.
// No camera shake by default (so woodcut lines never crawl).

import { THREE, clamp, mix } from '../../art-direction/js/kit.js';
import { h } from './land.js';
import { wrapAngle } from './travel.js';

export function createCameraState() {
  return {
    userYaw: 0,
    userPitch: 0,
    userZoom: 1,
    idleTime: 99,     // seconds since last I/J/K/L or touch camera turn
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

  // I J K L turn the camera, U O zoom — always wins over automatic camera
  const yawIn = (controls.camRight ? -1 : 0) + (controls.camLeft ? 1 : 0);
  const pitchIn = (controls.camUp ? 1 : 0) + (controls.camDown ? -1 : 0);
  const zoomIn = (controls.zoomOut ? 1 : 0) + (controls.zoomIn ? -1 : 0);

  if (yawIn !== 0 || pitchIn !== 0 || controls.touchCamActive) {
    camState.userYaw = wrapAngle(camState.userYaw + yawIn * 1.45 * dt);
    camState.userPitch = clamp(camState.userPitch + pitchIn * 1.0 * dt, -0.28, 1.05);
    camState.idleTime = 0;
  } else {
    camState.idleTime += dt;
    // Gently drift user orbit home 2 seconds after letting go (Section 7)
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

  // Speed-driven framing (exact Section 7 values):
  // Height drops 2.6 m -> 1.3 m, distance moves in 11 m -> 7 m, FOV widens 48 -> 66 deg.
  const speedT = clamp((player.speed - 4) / 28, 0, 1);
  const asp = cam.aspect || 1.6;
  const phoneWide = asp < 0.85 ? mix(1.18, 1.0, clamp((asp - 0.42) / 0.43, 0, 1)) : 1.0;

  const targetDist = mix(11.0, 7.0, speedT) * phoneWide * camState.userZoom;
  const targetHeight = mix(2.6, 1.3, speedT);
  const targetFov = mix(48, 66, speedT);

  // Behind and to the sunlit (-X / right-rear) side, matching tundra-woodcut.jpg:
  // lights the crimson scarf, red husky collars, and stretches all 6 huskies diagonally across the print.
  const sideBias = asp < 0.85 ? 0.34 : 0.42;
  const targetYaw = wrapAngle(player.yaw + Math.PI + sideBias + camState.userYaw);
  const targetPitch = clamp(0.02 + mix(0.05, -0.02, speedT) + camState.userPitch, -0.18, 1.15);
  const targetRoll = reducedMotion ? 0 : clamp(-player.steerVisual * 0.055 * speedT - player.lateralSpeed * 0.004, -0.075, 0.075);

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

  // Focus ahead of the sleigh along the dog team so musher, scarf, 6 dogs, and ICE WALL compose like a woodcut
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const lookAhead = mix(2.4, 3.6, speedT);
  const lookX = player.x + fx * lookAhead;
  const lookZ = player.z + fz * lookAhead;
  const lookY = player.y + (asp < 0.85 ? 1.55 : 1.35);

  const cp = Math.cos(camState.curPitch);
  let px = lookX + Math.sin(camState.curYaw) * cp * camState.curDist;
  let pz = lookZ + Math.cos(camState.curYaw) * cp * camState.curDist;
  let py = lookY + Math.sin(camState.curPitch) * camState.curDist + camState.curHeight * 0.42;

  // Never clip below the snow
  const floorY = h(px, pz) + 0.75;
  if (py < floorY) py = floorY;

  cam.fov = camState.curFov;
  cam.position.set(px, py, pz);
  cam.up.set(Math.sin(camState.curRoll), Math.cos(camState.curRoll), 0);
  cam.lookAt(lookX, lookY + 0.45, lookZ);
  cam.updateProjectionMatrix();
}
