// Settlement builder & living town visuals (Milestone 4).
// Invisible soft polar ring grid around the campfire; invalid ghosts lose their outline (layer 1), never turning red.
// Every building grows out of the snow in 1.2 s with a wobble and adds life to the town.

import { THREE, TAU, Kit, place, clamp, ball, cyl, tube, ex, arch } from '../../art-direction/js/kit.js';
import { get } from '../../art-direction/js/models.js';
import { h, PLACES } from './land.js';
import { BUILD_COSTS } from '../content/things.js';
import { buildCharacter } from './people.js';
import { getTradeBonuses } from './rules.js';
import { OPEN } from './open.js';

export const TOWN_CENTER = { x: PLACES.settlement.x, z: PLACES.settlement.z };
export const TOWN_RADIUS = 32;

// Invisible soft ring grid radii & angular step around the campfire
const RINGS = [9.5, 15.5, 22.0, 28.0];

export function snapToRingGrid(rawX, rawZ) {
  const dx = rawX - TOWN_CENTER.x;
  const dz = rawZ - TOWN_CENTER.z;
  const r = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, dz);

  // Pick nearest ring radius (keeping clear of the fire at r < 6.5)
  let bestR = RINGS[0], bestDiff = 1e9;
  for (const ringR of RINGS) {
    const diff = Math.abs(r - ringR);
    if (diff < bestDiff) { bestDiff = diff; bestR = ringR; }
  }
  const slots = Math.max(8, Math.round((TAU * bestR) / 6.2));
  const snappedAng = Math.round((ang / TAU) * slots) * (TAU / slots);
  return {
    x: +(TOWN_CENTER.x + Math.sin(snappedAng) * bestR).toFixed(2),
    z: +(TOWN_CENTER.z + Math.cos(snappedAng) * bestR).toFixed(2),
  };
}

// Footprints for overlap checks so buildings sit cleanly without colliding
const MODEL_RADIUS = {
  cabin: 3.4, kennel: 2.2, workshop: 3.8, glasshouse: 3.2,
  hall: 5.0, belfry: 2.8, tree: 3.0, lampPost: 1.4,
};

export function canPlaceBuilding(x, z, model, existing = []) {
  const dx = x - TOWN_CENTER.x;
  const dz = z - TOWN_CENTER.z;
  const dFire = Math.hypot(dx, dz);
  const myR = MODEL_RADIUS[model] || 3.0;
  if (dFire < myR + 3.2 || dFire > TOWN_RADIUS) return false;
  // Part 1: Keep a clear east-southeast road corridor out of the settlement toward the Long Run!
  if (dx > 1.5 && Math.abs(dz + dx * 0.33) < 4.2 + myR * 0.75) return false;
  // Part 11: Keep an uncluttered uphill sightline from the fire to the camp ridge crest (never marked)
  const campS = dx * (-0.5) + dz * 0.8660254;
  const campT = dx * (-0.8660254) + dz * (-0.5);
  if (campS > 1.5 && Math.abs(campT) < 6.8 + myR * 0.9) return false;
  for (const b of existing) {
    const otherR = MODEL_RADIUS[b.model] || 3.0;
    if (Math.hypot(x - b.x, z - b.z) < myR + otherR - 0.3) return false;
  }
  return true;
}

// One astonishing tomato growing inside the glasshouse (heated by his coal -> recorded in red.js).
function makeTomato(style) {
  const k = new Kit();
  k.add('leaf', tube([[0, 0, 0], [0.08, 0.55, 0.05], [-0.04, 1.05, 0.02]], 0.04, 8, 5));
  k.add('red', ball(0.42, 12), { p: [0, 0.92, 0.06], s: [1.15, 0.92, 1.1] });
  k.add('leaf', ball(0.14, 7), { p: [0, 1.32, 0.06], s: [1.4, 0.35, 1.4] });
  return k.build(style, { shadow: false });
}

// Carved wooden noticeboard beside the Great Hall reading "Hands available".
function makeNoticeboard(style) {
  const k = new Kit();
  for (const s of [1, -1]) k.add('wood', cyl(0.06, 0.075, 2.0, 7), { p: [s * 0.62, 0.95, 0] });
  k.add('wood2', ex(arch(1.42, 1.08), 0.1, { bevel: 0.02, n: 8 }), { p: [0, 1.05, 0] });
  k.add('paper', ex(arch(1.12, 0.82), 0.04, { n: 6 }), { p: [0, 1.15, 0.05] });
  k.add('roof', ex(arch(1.56, 0.32), 0.24, { bevel: 0.02, n: 8 }), { p: [0, 2.04, 0] });
  return k.build(style);
}

// Settlement path lamps step places an instanced ring of 6 warm lamp posts (minimal draw calls).
function makeLampRing(style, lod, cx, cz) {
  const offsets = [[0, 0], [5.5, 4.2], [-5.5, 4.2], [6.4, -3.5], [-6.4, -3.5], [0, -7.2]];
  const g = get('lampPost', lod).build(style, { count: offsets.length, shadow: false });
  const baseY = h(cx, cz);
  offsets.forEach(([ox, oz], i) => {
    const lx = cx + ox, lz = cz + oz;
    place(g, i, [ox, h(lx, lz) - baseY, oz], i * 1.05, 1);
  });
  return g;
}

function setLayerRecursive(obj, layer) {
  obj.layers.set(layer);
  obj.traverse(c => c.layers.set(layer));
}

export function createTownVisuals(scene, style, isPhone) {
  const lod = isPhone ? 'lo' : 'hi';
  const root = new THREE.Group();
  scene.add(root);

  const builtEntries = []; // { data, group, growT, wheel, extraDogs, bell }
  const chimneySources = [];
  let noticeboard = null;
  let handsGroup = null;

  // Build-mode ghost cursor
  let ghost = null;
  let ghostStep = -1;
  const cursor = {
    active: false,
    rawX: TOWN_CENTER.x - 9.5,
    rawZ: TOWN_CENTER.z,
    x: TOWN_CENTER.x - 9.5,
    z: TOWN_CENTER.z,
    ry: 0.6,
    valid: true,
    stepIndex: 0,
  };

  function buildStepGroup(stepDef, x, z) {
    const g = new THREE.Group();
    const y = h(x, z);
    g.position.set(x, y - 0.05, z);

    if (stepDef.model === 'lampPost') {
      g.add(makeLampRing(style, 'lo', x, z));
    } else {
      g.add(get(stepDef.model, lod).build(style, { shadow: !isPhone }));
    }

    // Living building touches (Section 8.2):
    const extraDogs = [];
    if (stepDef.model === 'kennel') {
      // Kennel adds two dogs curled asleep in the snow beside it
      for (const [ox, oz, ry] of [[-1.6, 1.8, 0.8], [1.5, 2.0, -0.7]]) {
        const d = get('dog', 'lo').build(style, { shadow: false });
        d.position.set(ox, -0.22, oz);
        d.rotation.set(0, ry, 0.42, 'YXZ'); // curled low on the snow
        d.scale.setScalar(0.95);
        g.add(d);
        extraDogs.push(d);
      }
    } else if (stepDef.model === 'glasshouse') {
      // Glasshouse grows one astonishing red tomato!
      g.add(makeTomato(style));
    }

    return { group: g, extraDogs };
  }

  function addBuiltVisual(rec, immediate = false) {
    const stepDef = BUILD_COSTS[rec.stepIndex];
    if (!stepDef) return;
    const { group, extraDogs } = buildStepGroup(stepDef, rec.x, rec.z);
    group.rotation.y = rec.ry || 0;
    const growT = immediate ? 1.2 : 0;
    if (!immediate) group.scale.setScalar(0.01);
    root.add(group);
    builtEntries.push({ data: rec, stepDef, group, growT, extraDogs });

    // Chimney smoke sources for heated buildings
    if (['cabin', 'workshop', 'hall'].includes(stepDef.model)) {
      chimneySources.push({
        x: rec.x + 0.6,
        y: h(rec.x, rec.z) + (stepDef.model === 'hall' ? 6.2 : 4.2),
        z: rec.z - 0.6,
        rise: 18,
        size: 1.8,
      });
    }

    // From the Great Hall onward (stepIndex >= 5), hands arrive and the noticeboard goes up!
    if (rec.stepIndex >= 5 && !noticeboard && OPEN.hands === 'offered') {
      noticeboard = makeNoticeboard(style);
      const nx = TOWN_CENTER.x - 5.4, nz = TOWN_CENTER.z - 4.8;
      noticeboard.position.set(nx, h(nx, nz), nz);
      noticeboard.rotation.y = 0.55;
      root.add(noticeboard);

      handsGroup = new THREE.Group();
      const handSpecs = [
        ['handA', TOWN_CENTER.x + 2.6, TOWN_CENTER.z - 2.4, -2.3],
        ['handB', TOWN_CENTER.x - 2.4, TOWN_CENTER.z - 2.8, 2.2],
      ];
      for (const [hid, hx, hz, hry] of handSpecs) {
        const w = buildCharacter(hid, style, 'lo');
        w.position.set(hx, h(hx, hz), hz);
        w.rotation.y = hry;
        handsGroup.add(w);
      }
      // Part 13: The workers arrive ONLY after the player explicitly says yes at the noticeboard!
      handsGroup.visible = false;
      root.add(handsGroup);
    }
  }

  function syncFromRules(rules) {
    const list = rules.settlement?.buildings || [];
    while (builtEntries.length < list.length) {
      addBuiltVisual(list[builtEntries.length], true);
    }
  }

  // Part 15: Cleanly rebuild settlement meshes from a restored save snapshot (used when exiting Watch Me Play!)
  function resetVisuals(rules) {
    closeBuildMode();
    for (const entry of builtEntries) root.remove(entry.group);
    builtEntries.length = 0;
    chimneySources.length = 0;
    if (noticeboard) { root.remove(noticeboard); noticeboard = null; }
    if (handsGroup) { root.remove(handsGroup); handsGroup = null; }
    syncFromRules(rules);
  }

  function ensureGhost(stepIndex) {
    if (ghostStep === stepIndex && ghost) return;
    if (ghost) { root.remove(ghost); ghost = null; }
    ghostStep = stepIndex;
    const def = BUILD_COSTS[stepIndex];
    if (!def) return;
    ghost = def.model === 'lampPost'
      ? makeLampRing(style, 'lo', cursor.x, cursor.z)
      : get(def.model, 'lo').build(style, { shadow: false });
    root.add(ghost);
  }

  function openBuildMode(rules) {
    const nextIdx = (rules.settlement?.buildings || []).length;
    if (nextIdx >= BUILD_COSTS.length) return false;
    cursor.active = true;
    cursor.stepIndex = nextIdx;
    const def = BUILD_COSTS[nextIdx];
    const existing = rules.settlement?.buildings || [];
    // Find a clean unoccupied starting slot on the invisible soft ring grid
    let chosen = null;
    for (const ringR of RINGS) {
      const slots = Math.max(8, Math.round((TAU * ringR) / 6.2));
      for (let s = 0; s < slots; s++) {
        const ang = ((s + nextIdx * 3) % slots) * (TAU / slots);
        const cand = snapToRingGrid(TOWN_CENTER.x + Math.sin(ang) * ringR, TOWN_CENTER.z + Math.cos(ang) * ringR);
        if (canPlaceBuilding(cand.x, cand.z, def.model, existing)) {
          chosen = { ...cand, ang };
          break;
        }
      }
      if (chosen) break;
    }
    const start = chosen || { x: TOWN_CENTER.x + 15.5, z: TOWN_CENTER.z, ang: 0 };
    cursor.rawX = start.x;
    cursor.rawZ = start.z;
    cursor.x = start.x;
    cursor.z = start.z;
    cursor.ry = start.ang + Math.PI;
    ensureGhost(nextIdx);
    return true;
  }

  function closeBuildMode() {
    cursor.active = false;
    if (ghost) { root.remove(ghost); ghost = null; ghostStep = -1; }
  }

  function moveCursor(dx, dz, fast, dt, rules) {
    if (!cursor.active) return;
    const bMul = getTradeBonuses(rules).buildCursorMul;
    const spd = (fast ? 24 : 13) * bMul;
    cursor.rawX += dx * spd * dt;
    cursor.rawZ += dz * spd * dt;
    // Keep cursor gently inside settlement clearing
    const ox = cursor.rawX - TOWN_CENTER.x, oz = cursor.rawZ - TOWN_CENTER.z;
    const d = Math.hypot(ox, oz);
    if (d > TOWN_RADIUS - 1) {
      cursor.rawX = TOWN_CENTER.x + (ox / d) * (TOWN_RADIUS - 1);
      cursor.rawZ = TOWN_CENTER.z + (oz / d) * (TOWN_RADIUS - 1);
    }
    const snapped = snapToRingGrid(cursor.rawX, cursor.rawZ);
    cursor.x = snapped.x;
    cursor.z = snapped.z;

    const def = BUILD_COSTS[cursor.stepIndex];
    cursor.valid = !!def && canPlaceBuilding(cursor.x, cursor.z, def.model, rules.settlement?.buildings || []);
  }

  function rotateCursor() {
    if (!cursor.active) return;
    cursor.ry = (cursor.ry + Math.PI / 6) % TAU;
  }

  function update(t, dt, rules) {
    // Part 13: Settlement hands appear ONLY after the player says yes at the noticeboard!
    if (handsGroup) handsGroup.visible = !!rules?.settlement?.handsAccepted;
    // 1.2 s grow-out-of-the-snow wobble animation (0.7 s at Building Lv 5: Faster winter raise!)
    const growDur = getTradeBonuses(rules).buildGrowTime;
    for (const entry of builtEntries) {
      if (entry.growT < growDur) {
        entry.growT = Math.min(growDur, entry.growT + dt);
        const u = clamp(entry.growT / growDur, 0, 1);
        const wobble = 1 + 2.1 * Math.pow(u - 1, 3) + 1.1 * Math.pow(u - 1, 2);
        entry.group.scale.setScalar(Math.max(0.01, wobble));
      } else {
        entry.group.scale.setScalar(1);
      }
      // Subtle breathing on kennel dogs asleep in the snow
      for (let i = 0; i < entry.extraDogs.length; i++) {
        entry.extraDogs[i].scale.y = 0.95 + Math.sin(t * 1.8 + i * 2) * 0.03;
      }
    }

    // Update ghost position, height on snow, and outline layer!
    // Valid placement -> layer 0 (full woodcut outline); Invalid -> layer 1 (loses outline, never red!)
    if (cursor.active && ghost) {
      const def = BUILD_COSTS[cursor.stepIndex];
      cursor.valid = !!def && canPlaceBuilding(cursor.x, cursor.z, def.model, rules.settlement?.buildings || []);
      ghost.position.set(cursor.x, h(cursor.x, cursor.z) + 0.04 + Math.sin(t * 3.2) * 0.06, cursor.z);
      ghost.rotation.y = cursor.ry;
      setLayerRecursive(ghost, cursor.valid ? 0 : 1);
    }
  }

  function nearNoticeboard(player) {
    if (!noticeboard) return false;
    return Math.hypot(player.x - noticeboard.position.x, player.z - noticeboard.position.z) < 6.5;
  }

  function hasWorkshop() {
    return builtEntries.some(e => e.stepDef.model === 'workshop');
  }

  function hasBelfry() {
    return builtEntries.some(e => e.stepDef.model === 'belfry');
  }

  return {
    cursor,
    builtEntries,
    chimneySources,
    syncFromRules,
    resetVisuals,
    addBuiltVisual,
    openBuildMode,
    closeBuildMode,
    moveCursor,
    rotateCursor,
    update,
    nearNoticeboard,
    hasWorkshop,
    hasBelfry,
    noticeboardPos: () => noticeboard ? { x: noticeboard.position.x, z: noticeboard.position.z } : null,
  };
}
