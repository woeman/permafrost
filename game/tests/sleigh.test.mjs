import test from 'node:test';
import assert from 'node:assert/strict';
import { h, buildRunTrees } from '../js/land.js';
import { createSleighState, stepSleigh, DT } from '../js/travel.js';
import { computeAutoInput } from '../js/auto.js';

function runOnce() {
  const trees = buildRunTrees();
  const st = createSleighState(4);
  let maxSpeed = 0;
  let maxSink = 0;
  let maxGroundErr = 0;
  let airTicks = 0;

  for (let i = 0; i < 60 * 90; i++) {
    const input = computeAutoInput(st, trees);
    stepSleigh(st, input, trees, DT);
    const gy = h(st.x, st.z);
    if (st.speed > maxSpeed) maxSpeed = st.speed;
    const sink = gy - st.y;
    if (sink > maxSink) maxSink = sink;
    if (st.grounded) {
      const err = Math.abs(st.y - gy);
      if (err > maxGroundErr) maxGroundErr = err;
    } else {
      airTicks++;
    }
    if (st.finished) break;
  }
  return {
    finished: st.finished,
    finishTime: st.finishTime,
    maxSpeed,
    maxSink,
    maxGroundErr,
    airTicks,
    jumpsCleared: st.jumpsCleared,
    endX: st.x,
    endZ: st.z,
  };
}

test('Long Run is deterministic with fixed inputs, finishes in 40-60s, hits high speed, and respects snow surface', () => {
  const a = runOnce();
  const b = runOnce();

  assert.equal(a.finished, true, 'Run A must reach the Gate');
  assert.equal(b.finished, true, 'Run B must reach the Gate');
  assert.equal(a.finishTime, b.finishTime, 'Identical inputs must produce exact same finish time');
  assert.equal(a.endX, b.endX);
  assert.equal(a.endZ, b.endZ);

  assert.ok(a.finishTime >= 40 && a.finishTime <= 60,
    `Finish time ${a.finishTime?.toFixed(2)}s must be between 40 and 60s (maxSpeed=${a.maxSpeed.toFixed(1)} m/s)`);
  assert.ok(a.maxSpeed >= 28, `Expected fast downhill speed >= 28 m/s, got ${a.maxSpeed.toFixed(1)} m/s`);
  assert.ok(a.maxSink <= 0.15, `Sleigh sank ${a.maxSink.toFixed(4)}m below snow`);
  assert.ok(a.maxGroundErr <= 0.15, `Grounded sleigh differed by ${a.maxGroundErr.toFixed(4)}m from h(x,z)`);
  assert.ok(a.airTicks > 10, `Expected airtime off crests, got ${a.airTicks} ticks`);
});
