import test from 'node:test';
import assert from 'node:assert/strict';
import { h, runX, PLACES, VALLEY, buildRunTrees, buildRunLamps } from '../js/land.js';

test('heightfield h(x, z) is finite and continuous with no steps along the Long Run and valley', () => {
  const step = 0.25;
  let maxJump = 0;
  let worst = null;

  // Fine sweep along the full Long Run corridor (including all 3 jumps)
  for (let z = -30; z <= 920; z += 4) {
    const cx = runX(z);
    for (let dx = -40; dx <= 40; dx += 4) {
      const x = cx + dx;
      const y0 = h(x, z);
      const yx = h(x + step, z);
      const yz = h(x, z + step);
      assert.ok(Number.isFinite(y0), `non-finite height at ${x},${z}`);
      const d = Math.max(Math.abs(yx - y0), Math.abs(yz - y0));
      if (d > maxJump) { maxJump = d; worst = { x, z, d }; }
    }
  }

  // Broad grid sweep across the valley
  for (let z = VALLEY.zMin; z <= VALLEY.zMax; z += 40) {
    for (let x = VALLEY.xMin; x <= VALLEY.xMax; x += 60) {
      const y0 = h(x, z);
      const yx = h(x + step, z);
      const yz = h(x, z + step);
      assert.ok(Number.isFinite(y0));
      const d = Math.max(Math.abs(yx - y0), Math.abs(yz - y0));
      if (d > maxJump) { maxJump = d; worst = { x, z, d }; }
    }
  }

  assert.ok(maxJump <= 0.35, `height jump ${maxJump.toFixed(4)}m exceeded 0.35m at ${JSON.stringify(worst)}`);
});

test('Long Run descends downhill from Low Pass to Gate and lamps sit every 13 m', () => {
  const yStart = h(PLACES.lowPass.x, PLACES.lowPass.z);
  const yGate = h(PLACES.gate.x, PLACES.gate.z);
  assert.ok(yStart - yGate > 40, `expected >40m drop from Low Pass (${yStart}) to Gate (${yGate})`);
  assert.ok(Math.abs(runX(900)) < 0.5, 'Long Run must align cleanly with the Gate at x=0');

  const lamps = buildRunLamps();
  assert.ok(lamps.length >= 65, `expected lamps along 900m run, got ${lamps.length}`);
  for (let i = 1; i < lamps.length; i++) {
    assert.equal(lamps[i].z - lamps[i - 1].z, 13);
  }

  const trees = buildRunTrees();
  // No tree right on the centreline of the Long Run
  for (const t of trees) {
    assert.ok(Math.abs(t.x - runX(t.z)) >= 8.0, `tree too close to run centreline at z=${t.z}`);
  }
});
