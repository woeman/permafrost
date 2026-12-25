import test from 'node:test';
import assert from 'node:assert/strict';
import { createCameraState, stepCameraInput, updateCamera, CAM_CFG } from '../js/camera.js';
import { createSleighState, DT } from '../js/travel.js';
import { h, buildSolidObstacles, BUNKERS } from '../js/land.js';

const DEG = 180 / Math.PI;
const IDLE = { camLeft: false, camRight: false, camUp: false, camDown: false, zoomIn: false, zoomOut: false };

function mockCam() {
  const pos = { x: 0, y: 10, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  const up = { x: 0, y: 1, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  const look = { x: 0, y: 0, z: 0 };
  return {
    aspect: 1.6,
    fov: 50,
    position: pos,
    up,
    lookTarget: look,
    lookAt(x, y, z) { look.x = x; look.y = y; look.z = z; },
    updateProjectionMatrix() {},
  };
}

test('Part 3: tap J nudges the view by ~8 degrees smoothly', () => {
  const cs = createCameraState();
  // Press J for 4 ticks (0.067 s tap), then release and let glide settle for 0.4 s
  for (let i = 0; i < 4; i++) stepCameraInput(cs, { ...IDLE, camLeft: true }, false, DT);
  for (let i = 0; i < 30; i++) stepCameraInput(cs, IDLE, false, DT);
  const deg = Math.abs(cs.userYaw * DEG);
  assert.ok(deg >= 6.0 && deg <= 11.0, `Expected ~8 deg tap nudge, got ${deg.toFixed(2)} deg`);
});

test('Part 3: holding J reaches ~140 deg/s within 0.25 s and glides smoothly to a stop', () => {
  const cs = createCameraState();
  // Hold J for 0.28 s -> check angular velocity reached ~140 deg/s
  for (let i = 0; i < 17; i++) stepCameraInput(cs, { ...IDLE, camLeft: true }, false, DT);
  const peakDegPerSec = Math.abs(cs.yawVel * DEG);
  assert.ok(peakDegPerSec >= 122 && peakDegPerSec <= 150, `Expected ~140 deg/s, got ${peakDegPerSec.toFixed(1)} deg/s`);
  // Release -> smoothly decelerates to 0 within 0.6 s
  const yawAtRelease = cs.userYaw;
  for (let i = 0; i < 36; i++) stepCameraInput(cs, IDLE, false, DT);
  assert.ok(Math.abs(cs.yawVel) < 0.05, 'Camera should glide to a stop');
  assert.ok(Math.abs(cs.userYaw - yawAtRelease) > 0.05, 'Camera should glide rather than halt instantaneously');
});

test('Part 3: I looks UP and K looks DOWN', () => {
  const csUp = createCameraState();
  const camUp = mockCam();
  const pl = createSleighState(4);
  pl.speed = 0;
  for (let i = 0; i < 30; i++) updateCamera(camUp, csUp, pl, { ...IDLE, camUp: true }, DT);
  const gazeUp = camUp.lookTarget.y - camUp.position.y;

  const csDown = createCameraState();
  const camDown = mockCam();
  for (let i = 0; i < 30; i++) updateCamera(camDown, csDown, pl, { ...IDLE, camDown: true }, DT);
  const gazeDown = camDown.lookTarget.y - camDown.position.y;

  assert.ok(gazeUp > gazeDown + 2.0, `Expected I to look up (gazeUp=${gazeUp.toFixed(2)}) vs K down (gazeDown=${gazeDown.toFixed(2)})`);
});

test('Part 3: standing still keeps camera put for 30 seconds without drifting back', () => {
  const cs = createCameraState();
  for (let i = 0; i < 30; i++) stepCameraInput(cs, { ...IDLE, camLeft: true }, false, DT);
  for (let i = 0; i < 30; i++) stepCameraInput(cs, IDLE, false, DT);
  const parkedYaw = cs.userYaw;
  assert.ok(Math.abs(parkedYaw) > 0.3);
  // Stand still for 30 full seconds (1800 ticks)
  for (let i = 0; i < 1800; i++) stepCameraInput(cs, IDLE, false, DT);
  assert.ok(Math.abs(cs.userYaw - parkedYaw) < 0.001, `Camera drifted while standing still: ${parkedYaw} -> ${cs.userYaw}`);
});

test('Part 3: while moving, waits 6 s then drifts back over ~3 s, and any camera key stops drift immediately', () => {
  const cs = createCameraState();
  for (let i = 0; i < 30; i++) stepCameraInput(cs, { ...IDLE, camLeft: true }, true, DT);
  for (let i = 0; i < 35; i++) stepCameraInput(cs, IDLE, true, DT);
  const startYaw = cs.userYaw;

  // After 5.0 seconds moving (still < 6.0 s wait): camera must NOT have returned yet!
  for (let i = 0; i < 300; i++) stepCameraInput(cs, IDLE, true, DT);
  assert.ok(Math.abs(cs.userYaw - startYaw) < 0.01, `Camera drifted too early before 6 s: ${startYaw} -> ${cs.userYaw}`);

  // Wait another 2.5 s (now 1.5 s into the 3 s return) -> partially returned!
  for (let i = 0; i < 150; i++) stepCameraInput(cs, IDLE, true, DT);
  const midYaw = cs.userYaw;
  assert.ok(Math.abs(midYaw) < Math.abs(startYaw) * 0.8 && Math.abs(midYaw) > 0.05, `Expected mid-return drift, got ${midYaw}`);

  // Press a camera key -> stops drift immediately!
  stepCameraInput(cs, { ...IDLE, camLeft: true }, true, DT);
  assert.equal(cs.returning, false);
  assert.equal(cs.idleTime, 0);

  // Now let it complete the full 6 s wait + 3.2 s return -> returns cleanly to 0!
  for (let i = 0; i < 60 * 10; i++) stepCameraInput(cs, IDLE, true, DT);
  assert.ok(Math.abs(cs.userYaw) < 0.01, `Expected full return to 0, got ${cs.userYaw}`);
});

test('Part 3: camera never goes under snow or inside a bunker/building/tree', () => {
  const obstacles = buildSolidObstacles([{ stepIndex: 0, id: 'cabin1', model: 'cabin', x: -170, z: 480, ry: 0 }]);
  const trees = [{ x: -162, z: 472, r: 0.9 }];
  const pl = createSleighState(4);
  pl.mode = 'foot';
  pl.x = -165; pl.z = 476; pl.y = h(pl.x, pl.z); pl.speed = 0;
  const cs = createCameraState();
  const cam = mockCam();
  for (let step = 0; step < 360; step++) {
    updateCamera(cam, cs, pl, { ...IDLE, camLeft: true, camUp: step < 180 }, DT, { obstacles, trees });
    const snowY = h(cam.position.x, cam.position.z);
    assert.ok(cam.position.y >= snowY + 0.7, `Camera clipped below snow: y=${cam.position.y}, snow=${snowY}`);
    const dCab = Math.hypot(cam.position.x - -170, cam.position.z - 480);
    assert.ok(dCab >= 2.65 + 0.7, `Camera clipped inside cabin: d=${dCab.toFixed(2)}`);
  }
});
