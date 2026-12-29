// Three-Block Print 3D world builder, chunk streamer, weather switcher, and per-frame updater.
// Reuses art-direction/js/ models, Kit shapes, sky, specks, MOODS, and Painter without modifying art-direction/.

import {
  THREE, TAU, Kit, place, clamp, mix, smooth, hash, noise,
  ball, cyl, ring, tube, ex, arch, turned, E, solid,
} from '../../art-direction/js/kit.js';
import { get } from '../../art-direction/js/models.js';
import { STYLES, MOODS, sky, specks } from '../../art-direction/js/styles.js';
import {
  h, normalAt, pathDist, isOnLake, runX, VALLEY, PLACES, BUNKERS, SMALL_FINDS, CLOUD_DECK,
  CHUNK_SIZE, buildRunTrees, buildAllLamps, buildRunRocks, buildCampSheds, generateChunk,
} from './land.js';
import { PROPOSALS } from './open.js';
import { createPeople, buildCharacter } from './people.js';
import { createTownVisuals, TOWN_CENTER } from './town.js';
import { createLaunchFX } from './launch_fx.js';
import { createWindFX } from './wind_fx.js';
import { windAt, SKY_CLOUDS } from './wind.js';
import { campLitLamps } from './rules.js';
import { RESIDENTS } from '../content/residents.js';
import { HALL_SPEEDS, HALL_LANDMARKS, HALL_TOUR, santaPaceAt } from '../content/talk.js';

export const DAY = STYLES.find(s => s.id === 'woodcut');
export const NIGHT = MOODS.night;
export const STORM = MOODS.storm;
export const MOOD_STYLES = { day: DAY, night: NIGHT, storm: STORM };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Instanced 6-dog pack (3 draw calls total instead of 54!) preserving full articulated gait.
function makeDogPack(scene, style, lod, count = 6) {
  const bodies = get('dog', lod).build(style, { count });
  const upLegs = get('dogUp', lod).build(style, { count: count * 4 });
  const loLegs = get('dogLo', lod).build(style, { count: count * 4 });
  scene.add(bodies, upLegs, loLegs);

  const legOffsets = [];
  for (const f of [1, -1]) {
    for (const s of [1, -1]) legOffsets.push({ f, s, x: s * 0.088, y: 0.58, z: f * 0.27 });
  }

  const mDog = new THREE.Matrix4(), mRig = new THREE.Matrix4(), mBody = new THREE.Matrix4();
  const mUp = new THREE.Matrix4(), mLo = new THREE.Matrix4();
  const qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  const pTmp = V(), sOne = V(1, 1, 1), sZero = V(0, 0, 0);

  function setGroupMatrix(group, idx, mat) {
    for (const c of group.children) c.setMatrixAt(idx, mat);
  }

  return {
    update(dogs, player, t, opts = null) {
      const teamSpeed = player.mode === 'sleigh' ? player.speed : player.sleigh.speed;
      const gallopAmp = clamp(teamSpeed / 12, 0, 1.05);
      const scramble = (player.mode === 'sleigh' && !player.grounded) ? 1.0 : (player.landingBurst > 0.2 ? 0.65 : 0);
      const gather = opts?.gatherAmt || 0;
      const hideSlots = opts?.hideSlots || null;
      const leapY = opts?.leapY || null;
      const leapPitch = opts?.leapPitch || null;

      for (let i = 0; i < dogs.length; i++) {
        if (hideSlots && hideSlots[i]) {
          mBody.compose(pTmp.set(0, -500, 0), qTmp.identity(), sZero);
          setGroupMatrix(bodies, i, mBody);
          for (let li = 0; li < 4; li++) {
            setGroupMatrix(upLegs, i * 4 + li, mBody);
            setGroupMatrix(loLegs, i * 4 + li, mBody);
          }
          continue;
        }
        const d = dogs[i];
        // Surprise #3: Ledger quietly angles his head away from the camp ridge (-215, 575) whenever stopped!
        let campAvoid = 0;
        if (d.habit === 'avoidsCamp' && gather < 0.05) {
          if (teamSpeed < 2.2) {
            const toCamp = Math.atan2(PLACES.camp.x - d.x, PLACES.camp.z - d.z);
            let rel = toCamp - d.yaw;
            while (rel > Math.PI) rel -= TAU;
            while (rel < -Math.PI) rel += TAU;
            campAvoid = rel >= 0 ? -0.58 : 0.58;
          } else {
            campAvoid = 0.12;
          }
        }
        const lookYaw = gather > 0.05 ? 0 : d.lookBack * (d.side > 0 ? 1.85 : -1.85);
        const shakeRoll = gather > 0.05 ? 0 : d.shake * Math.sin(t * 36 + i) * 0.28;
        const rate = mix(0.8, 3.6, clamp(teamSpeed / 30, 0, 1)) * (d.habit === 'bouncy' ? 1.08 : 1.0);
        const amp = Math.max(gallopAmp, scramble * 0.85, leapY?.[i] ? 0.95 : 0);
        const phase = (t + d.phase) * rate * TAU;

        const extraY = (leapY ? leapY[i] : 0) - gather * 0.15;
        const extraPitch = (leapPitch ? leapPitch[i] : 0) + gather * 0.24;
        const bobY = 0.07 * Math.sin(phase + 0.6) * amp + (player.patTimer > 0 && i === player.patDogIndex ? Math.abs(Math.sin(t * 14)) * 0.16 : 0);
        const pitchBob = 0.09 * Math.sin(phase - 0.5) * amp;

        eTmp.set(d.pitch + extraPitch, d.yaw + lookYaw + campAvoid, shakeRoll, 'YXZ');
        qTmp.setFromEuler(eTmp);
        mDog.compose(pTmp.set(d.x, d.y + extraY, d.z), qTmp, sOne);

        eTmp.set(pitchBob, 0, 0, 'YXZ');
        qTmp.setFromEuler(eTmp);
        mRig.compose(pTmp.set(0, bobY, 0), qTmp, sOne);
        mBody.multiplyMatrices(mDog, mRig);
        setGroupMatrix(bodies, i, mBody);

        for (let li = 0; li < 4; li++) {
          const l = legOffsets[li];
          const a = phase + (l.f > 0 ? 0 : 2.5) + (l.s > 0 ? 0 : 0.55);
          const upRot = -Math.sin(a) * (0.85 + scramble * 0.35) * amp - (l.f > 0 ? 0.1 : -0.1) * amp + gather * (l.f > 0 ? 0.22 : -0.18);
          const loRot = Math.max(0, Math.cos(a)) * (1.25 + scramble * 0.25) * amp + gather * 0.25;

          eTmp.set(upRot, 0, 0, 'YXZ');
          qTmp.setFromEuler(eTmp);
          mUp.compose(pTmp.set(l.x, l.y, l.z), qTmp, sOne);
          mUp.premultiply(mBody);
          setGroupMatrix(upLegs, i * 4 + li, mUp);

          eTmp.set(loRot, 0, 0, 'YXZ');
          qTmp.setFromEuler(eTmp);
          mLo.compose(pTmp.set(0, -0.24, 0), qTmp, sOne);
          mLo.premultiply(mUp);
          setGroupMatrix(loLegs, i * 4 + li, mLo);
        }
      }

      for (const g of [bodies, upLegs, loLegs]) {
        for (const c of g.children) c.instanceMatrix.needsUpdate = true;
      }
    },
    setVisible(v) {
      bodies.visible = upLegs.visible = loLegs.visible = v;
    },
  };
}

// Streaming red scarf (recorded in red.js).
function makeScarf(style, parent, at, len = 1.55) {
  const n = 14;
  const g = new THREE.PlaneGeometry(1, 1, 1, n);
  const c = style.colour('red');
  const a = g.attributes.position;
  const cs = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) cs.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.position.set(...at);
  m.castShadow = true;
  m.frustumCulled = false;
  parent.add(m);
  return (t, speed, steer, floating = 0, windCross = 0, flatBack = 0) => {
    const spd = clamp(speed / 24, 0.15, 2.2);
    const freq = 4.5 + spd * 7.5;
    const stretch = mix(0.68, 1.32, clamp(speed / 45, 0, 1)) + flatBack * 0.25;
    const waveScale = 1 - flatBack * 0.65;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const droop = (1 - clamp(speed / 10, 0, 1)) * -0.35 * u * u * (1 - flatBack);
      const floatUp = floating * 0.32 * u;
      const y = 0.08 * u + droop + floatUp + Math.sin(u * 7 - t * freq) * (0.06 + 0.08 * spd) * u * waveScale;
      const x = Math.sin(u * 5 - t * (freq * 0.72)) * (0.05 + 0.07 * spd) * u * waveScale - steer * 0.3 * u * u + windCross * 0.42 * u * u * (1 - flatBack * 0.7);
      for (let s = 0; s < 2; s++) {
        a.setXYZ(i * 2 + s, x + (s ? 0.035 : -0.035), y + (s ? 0.095 : -0.095) * (1 - u * 0.18), -u * len * stretch);
      }
    }
    a.needsUpdate = true;
    g.computeVertexNormals();
  };
}

// Single seamless rolling snowfield sheet following the player across the whole 2.4 x 1.6 km valley.
function makeGround(scene, style, isPhone) {
  const dx0 = isPhone ? 2.6 : 1.45;
  const dz0 = isPhone ? 3.2 : 1.85;
  const xs = [];
  for (let x = 0, s = dx0; x < 1050; s *= x < 60 ? 1.13 : 1.25) { xs.push(x); x += s; }
  const xRow = [...xs.slice(1).reverse().map(v => -v), ...xs];
  const zs = [];
  for (let z = 0, s = dz0; z < 1050; s *= z < 100 ? 1.09 : 1.2) { zs.push(z); z += s; }
  const zBack = [];
  for (let z = dz0, s = dz0 * 1.15; z < 480; s *= 1.24) { zBack.push(-z); z += s; }
  const zRow = [...zBack.reverse(), ...zs];

  const nx = xRow.length, nz = zRow.length;
  const P = new Float32Array(nx * nz * 3);
  const Cc = new Float32Array(nx * nz * 3);
  const N = new Float32Array(nx * nz * 3);
  const I = [];
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      if ((i + j) % 2) I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
      else I.push(a, a + nx, a + nx + 1, a, a + nx + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setIndex(I);
  const mesh = new THREE.Mesh(g, style.material('ground'));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const A = style.colour('snow'), B = style.colour('snowD'), ICE = style.colour('ice');
  let lastBX = null, lastBZ = null;
  const snapX = dx0 * 3, snapZ = dz0 * 3;

  return (cx, cz) => {
    const bx = Math.round(cx / snapX) * snapX;
    const bz = Math.round(cz / snapZ) * snapZ;
    if (bx === lastBX && bz === lastBZ) return;
    lastBX = bx;
    lastBZ = bz;

    for (let j = 0; j < nz; j++) {
      const wz = bz + zRow[j];
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        const wx = bx + xRow[i];
        const wy = h(wx, wz);
        P[k * 3] = wx; P[k * 3 + 1] = wy; P[k * 3 + 2] = wz;
        const [nx0, ny0, nz0, gx, gz] = normalAt(wx, wz, 0.55);
        N[k * 3] = nx0; N[k * 3 + 1] = ny0; N[k * 3 + 2] = nz0;
        if (isOnLake(wx, wz)) {
          // Kettle Lake prints unmistakably as deep dark glacier ice from the path, with crisp bright shore frost!
          const dLake = Math.hypot((wx - PLACES.kettleLake.x) * 0.85, (wz - PLACES.kettleLake.z) * 1.15);
          const shoreRim = smooth(44, 52, dLake);
          const crackRipple = Math.sin(wx * 0.13 + wz * 0.09) * 0.05;
          Cc[k * 3]     = mix(ICE.r * 0.44 + crackRipple, A.r * 0.96, shoreRim);
          Cc[k * 3 + 1] = mix(ICE.g * 0.52 + crackRipple, A.g * 0.96, shoreRim);
          Cc[k * 3 + 2] = mix(ICE.b * 0.58 + crackRipple, A.b * 0.96, shoreRim);
        } else {
          const onPath = 1 - smooth(5.5, 13.5, pathDist(wx, wz));
          const slopeShade = clamp(0.05 + Math.hypot(gx, gz) * 0.5, 0, 0.42) * (1 - onPath);
          Cc[k * 3] = mix(A.r, B.r, slopeShade);
          Cc[k * 3 + 1] = mix(A.g, B.g, slopeShade);
          Cc[k * 3 + 2] = mix(A.b, B.b, slopeShade);
        }
      }
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.normal.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
  };
}

// The ICE WALL across the full northern horizon, with the Gate, tally marks, towers, and inward searchlights.
function makeWall(scene, style, isPhone) {
  const W = 1280, H = 74;
  const nx = isPhone ? 88 : 184, ny = isPhone ? 10 : 20;
  const G = new THREE.Group();

  const face = (x, y) => {
    const v = y / H;
    const rib = Math.abs(Math.sin(x * 0.08 + noise(x * 0.025, 2) * 5)) * 6.2
              + Math.abs(Math.sin(x * 0.24 + 1.3 + v)) * 2.4
              + noise(x * 0.4, y * 0.06) * 2.4;
    return -(x * x * 0.00012) - rib - (1 - v) * 7 + noise(x * 0.04, y * 0.08) * 4;
  };
  const top = x => H * (0.86 + 0.18 * noise(x * 0.035, 9) + 0.12 * noise(x * 0.18, 4)) + smooth(180, 900, Math.abs(x)) * 28;
  const a = style.colour('ice'), b = style.colour('iceD'), s = style.colour('snow');

  const g = new THREE.PlaneGeometry(W * 2, 1, nx, ny + 2);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const ix = i % (nx + 1), j = Math.floor(i / (nx + 1));
    const x = -p.getX(i) + (isPhone ? (hash(ix, j) - 0.5) * 4 : 0);
    const v = 1 - Math.max(0, j - 2) / ny;
    const y = v * top(x);
    let z = face(x, y);
    if (j < 2) z += (2 - j) * 11;
    p.setXYZ(i, x, j < 2 ? top(x) + (j ? 0.6 : -1) : y - 6, z);
    const ribDark = smooth(0.25, 0.78, Math.abs(Math.sin(x * 0.075 + noise(x * 0.02, 2) * 4)));
    const q = clamp(v * 0.85 - ribDark * 0.45 + (noise(x * 0.14, y * 0.08) - 0.5) * 0.65);
    const S = j <= 2 ? 1 : smooth(0.92, 1, v) * 0.8;
    c[i * 3]     = mix(mix(b.r, a.r, q), s.r, S);
    c[i * 3 + 1] = mix(mix(b.g, a.g, q), s.g, S);
    c[i * 3 + 2] = mix(mix(b.b, a.b, q), s.b, S);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  const wallMesh = new THREE.Mesh(g, style.material('ice'));
  wallMesh.frustumCulled = false;
  G.add(wallMesh);

  const k = new Kit();
  const f = (x, y) => Math.min(face(x, y), face(x - 1.5, y), face(x + 1.5, y)) - 0.5;
  const gz = -13;
  const hollow = (sh, r, hh) => {
    const q = new THREE.Path();
    q.moveTo(-r, 0); q.lineTo(-r, hh); q.absarc(0, hh, r, Math.PI, 0, true); q.lineTo(r, 0);
    sh.holes.push(q);
  };
  // Deep sculpted ice-and-stone archway with recessed pilasters, chamfered ice ribs, and vault depth (Part 14)
  k.add('stone', ex(sh => { arch(27.5, 31.5)(sh); hollow(sh, 10.2, 15.8); }, 11, { bevel: 0.75, n: 14 }), { p: [0, -2, gz] });
  // Carved glacial ice inner reveal ring & faceted flank ribs framing the portal in high relief
  k.add('ice', ex(sh => { arch(22.4, 27.2)(sh); hollow(sh, 9.4, 15.1); }, 3.8, { bevel: 0.45, n: 14 }), { p: [0, -2, gz - 4.8] });
  for (const sgn of [1, -1]) {
    k.add('ice', cyl(1.25, 1.85, 22, 7), { p: [sgn * 12.2, 8.8, gz - 5.2], s: [0.85, 1, 0.9] });
    k.add('iceD', cyl(0.75, 1.2, 17, 6), { p: [sgn * 14.4, 6.4, gz - 4.2] });
    k.add('stone', cyl(1.9, 2.35, 3.2, 8), { p: [sgn * 12.2, -0.4, gz - 5.2] });
  }
  k.add('gold', ring(9.6, 0.48, 24, Math.PI), { p: [0, 13.1, gz - 6.6] });
  // Upper crowning bell emblem over the arch keystone + crimson gate seal banner (documented in red.js)
  k.add('gold', turned([[0, 4.2], [0.8, 4.1], [1.4, 2.8], [1.8, 1], [2.9, 0], [0, 0]], 14), { p: [0, 23.8, gz - 6.2], s: [1.1, 1.1, 0.55] });
  k.add('black', ball(0.55, 8), { p: [0, 26.0, gz - 7.1] });
  k.add('black', cyl(0.2, 0.55, 1.6, 7), { p: [0, 25.0, gz - 7.2] });
  k.add('red', ex(arch(1.8, 3.6), 0.16, { n: 6 }), { p: [0, 20.6, gz - 6.5] });
  for (const sgn of [1, -1]) {
    k.add('lamp', ball(1.05, 8), { p: [sgn * 11.8, 16.2, gz - 6.7] });
    k.add('iron', turned([[1.35, 0], [0.85, 0.85], [0, 1.65]], 8), { p: [sgn * 11.8, 16.9, gz - 6.7] });
  }

  // Movable carved-ice & iron gate doors (Part 14): faceted ice panels catching light & shadow for real depth,
  // forged iron banding, and a monumental central bronze BELL with a crisp recessed KEYHOLE right in front!
  const gateKit = new Kit();
  // Carved glacier-ice door vault (pale snow/ice facets catch bright light even against the northern wall!)
  gateKit.add('snow', ex(arch(18.6, 24.4), 2.8, { bevel: 0.55, n: 14 }), { p: [0, -2, gz - 1.4] });
  // Angled carved ice crystal ribs (rotated slightly toward the sunlight so alternating faces read bright paper & deep slate!)
  for (const sx of [-7.4, -4.8, -2.2, 2.2, 4.8, 7.4]) {
    const hRib = 19.5 - Math.abs(sx) * 0.72;
    gateKit.add('ice', cyl(0.55, 0.78, hRib, 5), { p: [sx, hRib * 0.42, gz - 2.9], r: [0, 0.48, 0], s: [1.0, 1, 0.65] });
  }
  // Stepped ice keystone chevron ribs at top of the gate arch
  for (const sgn of [1, -1]) {
    gateKit.add('ice', cyl(0.42, 0.58, 8.8, 5), { p: [sgn * 3.8, 17.5, gz - 3.1], r: [0, 0.3, sgn * 0.62] });
  }
  gateKit.add('stone', cyl(0.45, 0.45, 21.5, 6), { p: [0, 8.8, gz - 2.7], s: [1.1, 1, 0.6] });
  // Forged horizontal iron straps & vertical gold gate bars
  for (const hy of [2.4, 8.2, 14.4]) {
    gateKit.add('iron', cyl(0.32, 0.32, hy > 13 ? 16.4 : 18.0, 6), { p: [0, hy, gz - 3.3], r: [0, 0, Math.PI / 2], s: [1, 1, 0.5] });
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    gateKit.add('gold', cyl(0.20, 0.20, 20.4 - Math.abs(i) * 1.4, 6), { p: [i * 2.4, 8.0, gz - 3.4] });
  }
  // Monumental bronze BELL medallion mounted proud on the gate face with unmistakable dark KEYHOLE!
  gateKit.add('iron', ring(4.4, 0.42, 24), { p: [0, 9.6, gz - 3.6] });
  gateKit.add('lamp', turned([
    [0, 5.8], [0.82, 5.65], [1.35, 4.9], [2.1, 3.6], [2.65, 1.9], [3.55, 0.5], [3.9, 0.0], [0, 0.0],
  ], 18), { p: [0, 6.5, gz - 3.7], s: [1.0, 1.0, 0.48] });
  gateKit.add('gold', ball(0.68, 10), { p: [0, 6.25, gz - 4.0] }); // bell clapper
  // Carved black KEYHOLE right in the heart of the bright gate bell (circle head + tapered slot!)
  gateKit.add('black', cyl(0.84, 0.84, 0.65, 14), { p: [0, 10.1, gz - 5.1], r: [Math.PI / 2, 0, 0] });
  gateKit.add('black', ex(sh => {
    sh.moveTo(-0.38, 0); sh.lineTo(0.38, 0); sh.lineTo(0.68, -2.25); sh.lineTo(-0.68, -2.25); sh.closePath();
  }, 0.65, { n: 4 }), { p: [0, 9.65, gz - 5.1] });
  const portcullis = gateKit.build(style, { shadow: false });
  G.add(portcullis);

  // Part 14: Small, quiet tally marks in FIVES carved right into the sunlit ice wall face —
  // clearly readable by day from the end of the Long Run (flanking the gate & stretching outward), never pointed out!
  const nearTallies = [
    [-34, 15.5], [-23, 18.0], [-29, 10.5],
    [23, 17.5],  [34, 14.5],  [28, 10.0],
    [-46, 20.5], [46, 21.0],
  ];
  nearTallies.forEach(([x, y], n) => {
    for (let i = 0; i < 4; i++) {
      const sx = x + i * 1.15;
      const sz = f(sx, y) - 0.85;
      k.add('black', new THREE.CapsuleGeometry(0.18, 3.6 + hash(i, n) * 0.5, 2, 5), {
        p: [sx, y + (hash(n, i) - 0.5) * 0.3, sz],
        r: [0, 0, (hash(i, n + 7) - 0.5) * 0.1],
      });
    }
    // The fifth diagonal stroke crossing all four verticals cleanly!
    const midX = x + 1.72;
    k.add('black', new THREE.CapsuleGeometry(0.20, 4.9, 2, 5), {
      p: [midX, y, f(midX, y) - 1.15],
      r: [0, 0, 1.02],
    });
  });

  const tallies = [
    [-340, 26], [-260, 29], [-200, 25], [-145, 31], [-98, 24], [-64, 24],
    [64, 24], [96, 30], [148, 24], [204, 28], [262, 25], [340, 27],
  ];
  tallies.forEach(([x, y], n) => {
    for (let i = 0; i < 4; i++) {
      k.add('black', new THREE.CapsuleGeometry(0.36, 9.5 + hash(i, n) * 1.8, 2, 5), {
        p: [x + i * 2.4, y + hash(n, i), f(x + i * 2.4, y) - 0.8],
        r: [0, 0, (hash(i, n + 5) - 0.5) * 0.12],
      });
    }
    // Every group on the wall is a five!
    k.add('black', new THREE.CapsuleGeometry(0.38, 12.8, 2, 5), {
      p: [x + 3.6, y, f(x + 3.6, y) - 1.2],
      r: [0, 0, 1.02],
    });
  });

  const T = get('tower', 'lo');
  const spots = [-700, -500, -340, -185, -88, -34, 34, 88, 185, 340, 500, 700];
  for (const x of spots) k.use(T, { p: [x, top(x) - 5, face(x, H) + 6], s: 2.3 });
  G.add(k.build(style, { shadow: false }));

  const lc = style.colour('lamp').clone();
  lc.multiplyScalar(1 / Math.max(lc.r, lc.g, lc.b));
  const beams = [-340, -185, -88, 88, 185, 340].map(x => {
    const L = 190;
    const q = new THREE.CylinderGeometry(0.8, 13, L, 10, 1, true);
    q.translate(0, -L / 2, 0);
    q.rotateX(Math.PI / 2);
    const mm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
      uniforms: { c: { value: lc }, k: { value: 0.28 } },
      vertexShader: 'varying float v; varying vec3 n,e; void main(){ v=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying float v; varying vec3 n,e; void main(){ float f=pow(abs(dot(normalize(n),normalize(e))),1.6); gl_FragColor=vec4(c,k*f*v*v); }',
    });
    const o = new THREE.Mesh(q, mm);
    o.position.set(x, top(x) + 10, face(x, H) + 5);
    o.layers.set(1);
    o.frustumCulled = false;
    o.rotation.order = 'YXZ';
    G.add(o);
    return o;
  });

  G.position.set(0, 6, VALLEY.wallZ);
  let gateLift = 0;
  G.userData.setGateOpen = (open, dt) => {
    const target = open ? 15.5 : 0;
    gateLift += (target - gateLift) * (1 - Math.exp(-2.4 * dt));
    portcullis.position.y = gateLift;
  };
  G.userData.sweep = t => beams.forEach((o, i) => {
    o.rotation.y = Math.sin(t * 0.22 + i * 1.7) * 0.52;
    o.rotation.x = -0.32 - 0.06 * Math.sin(t * 0.31 + i);
  });
  scene.add(G);
  return G;
}

// Sculpted landmark set-pieces: Kettle Lake drying racks, Tally Woods timber stacks, and the Camp on the ridge.
function makeLandmarks(scene, style, isPhone) {
  const lod = isPhone ? 'lo' : 'hi';
  const k = new Kit();

  // Kettle Lake drying racks & jetty (-440, 360)
  const lx = PLACES.kettleLake.x + 36, lz = PLACES.kettleLake.z + 24, ly = h(lx, lz);
  for (let r = 0; r < 2; r++) {
    const ox = lx + r * 5.2, oz = lz - r * 3.8, oy = h(ox, oz);
    k.add('wood', cyl(0.08, 0.1, 2.6, 6), { p: [ox - 1.8, oy + 1.1, oz] });
    k.add('wood', cyl(0.08, 0.1, 2.6, 6), { p: [ox + 1.8, oy + 1.1, oz] });
    k.add('wood2', cyl(0.065, 0.065, 4.1, 6), { p: [ox, oy + 2.25, oz], r: [0, 0, Math.PI / 2] });
    for (let f = -2; f <= 2; f++) {
      k.add('rock', turned([[0, 0], [0.09, 0.14], [0.11, 0.35], [0.05, 0.56], [0, 0.62]], 6), {
        p: [ox + f * 0.68, oy + 1.5, oz], s: [0.5, 1, 1],
      });
    }
  }
  // Wooden pier jutting slightly onto Kettle Lake ice + carved fishing hole & ice-saw marker
  const px = PLACES.kettleLake.x + 48, pz = PLACES.kettleLake.z, py = h(px, pz);
  for (let i = 0; i < 6; i++) {
    k.add('wood2', new THREE.CapsuleGeometry(0.18, 2.5, 2, 6), { p: [px - i * 1.1, py + 0.18, pz], r: [Math.PI / 2, 0, 0] });
  }
  const fhx = -408, fhz = 362, fhy = h(fhx, fhz);
  k.add('iron', ring(0.55, 0.06, 14), { p: [fhx, fhy + 0.04, fhz], r: [Math.PI / 2, 0, 0] });
  k.add('black', cyl(0.5, 0.5, 0.04, 14), { p: [fhx, fhy + 0.02, fhz] });
  k.add('wood', tube([[fhx + 0.85, fhy, fhz], [fhx + 0.55, fhy + 0.85, fhz], [fhx + 0.15, fhy + 1.15, fhz]], 0.025, 8, 5));

  // Kettle Lake visual ice sheet (Part 12): crisp flat carved black-slate ice disc with ink coastline,
  // branching dark pressure cracks, bright diagonal ice-sheen bands, and stacked sawn ice blocks!
  const lakeCX = PLACES.kettleLake.x, lakeCZ = PLACES.kettleLake.z, lakeY = 18.06;
  // Flat mirror-smooth frozen lake sheet (layer 0 prints a razor-sharp woodcut shore edge!)
  k.add('rock', cyl(1, 1, 0.12, 44), { p: [lakeCX, lakeY - 0.04, lakeCZ], s: [58, 1, 43] });
  const cracks = [
    [[-46, -14], [-22, -4], [4, 5], [26, -3], [48, -12]],
    [[-38, 16], [-14, 7], [10, 15], [36, 5]],
    [[-24, -28], [-4, -9], [12, 16], [22, 30]],
    [[-6, 5], [-28, 22], [-46, 12]],
    [[6, 4], [24, 18], [40, 11]],
    [[-30, -20], [-10, -22], [18, -18], [38, -22]],
  ];
  for (const pts of cracks) {
    k.add('black', tube(pts.map(([ox, oz]) => [lakeCX + ox, lakeY + 0.05, lakeCZ + oz]), 0.24, 14, 4));
  }
  // Bold diagonal bare-paper specular glint slashes across the dark flat lake ice (reads unmistakably as ice!)
  for (const [ox, oz, len, w, ang] of [
    [-20, -8, 40, 1.35, 0.58], [14, 8, 36, 1.25, 0.58], [-4, 18, 28, 1.05, 0.58], [24, -15, 28, 1.0, 0.58], [-32, 10, 22, 0.9, 0.58],
  ]) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    k.add('paper', tube([
      [lakeCX + ox - ca * len * 0.5, lakeY + 0.07, lakeCZ + oz - sa * len * 0.5],
      [lakeCX + ox,                  lakeY + 0.07, lakeCZ + oz],
      [lakeCX + ox + ca * len * 0.5, lakeY + 0.07, lakeCZ + oz + sa * len * 0.5],
    ], w, 6, 4), { s: [1, 0.05, 1] });
  }
  // Sawn clear ice blocks stacked beside Kettle Lake pier
  for (let i = 0; i < 4; i++) {
    k.add('glass', cyl(0.55, 0.58, 0.52, 6), { p: [px + 1.4 + (i % 2) * 1.15, py + 0.26 + Math.floor(i / 2) * 0.52, pz - 2.6], r: [0, i * 0.5, 0] });
  }

  // Tally Woods felled timber stack & chopping stumps (340, 360)
  const wx = PLACES.tallyWoods.x, wz = PLACES.tallyWoods.z, wy = h(wx, wz);
  for (let i = 0; i < 7; i++) {
    k.add('wood2', cyl(0.22, 0.24, 3.6, 7), {
      p: [wx + 4 + (i % 3) * 0.48, wy + 0.22 + Math.floor(i / 3) * 0.38, wz + 2],
      r: [Math.PI / 2, 0, 0.2],
    });
  }
  for (const [dx, dz] of [[-4, -2], [2, -5], [-2, 6]]) {
    k.add('wood', cyl(0.36, 0.45, 0.72, 8), { p: [wx + dx, h(wx + dx, wz + dz) + 0.25, wz + dz] });
  }
  // Timber wind-flag poles at Your Settlement & Kettle Lake pier (matching wind_fx.js streaming flags!)
  for (const [fx0, fz0, fh0] of [
    [PLACES.settlement.x - 5.5, PLACES.settlement.z + 6.5, 3.25],
    [PLACES.kettleLake.x + 48, PLACES.kettleLake.z + 2.2, 2.65],
  ]) {
    const fy0 = h(fx0, fz0);
    k.add('wood', cyl(0.045, 0.065, fh0, 6), { p: [fx0, fy0 + fh0 * 0.5, fz0] });
    k.add('iron', ball(0.08, 6), { p: [fx0, fy0 + fh0 + 0.04, fz0] });
  }

  scene.add(k.build(style, { shadow: false }));

  // Settlement starting campfire (-160, 480) — prints red if PROPOSALS.redFire is on (documented in red.js)
  const fireStyle = PROPOSALS.redFire ? style : {
    ...style,
    colour: key => style.colour(key === 'furnace' ? 'lamp' : key),
  };
  const fire = get('fire', lod).build(fireStyle);
  fire.position.set(PLACES.settlement.x, h(PLACES.settlement.x, PLACES.settlement.z) - 0.04, PLACES.settlement.z);
  scene.add(fire);

  // Quiet wooden mailbox right beside Your Settlement fire (-153.2, 474.5) for the thank-you card
  {
    const mbx = PLACES.settlement.x + 6.8, mbz = PLACES.settlement.z - 5.5, mby = h(mbx, mbz);
    const mk = new Kit();
    mk.add('wood', tube([[0, -0.3, 0], [0.02, 0.55, 0], [0, 1.25, 0]], 0.06, 7, 6));
    mk.add('wood2', ex(arch(0.36, 0.34), 0.62, { bevel: 0.03, n: 8 }), { p: [0, 1.22, 0] });
    mk.add('snow', ball(0.24, 7), { p: [0, 1.56, 0], s: [0.95, 0.32, 1.45] });
    mk.add('iron', tube([[0.21, 1.32, 0.1], [0.22, 1.72, 0.1]], 0.016, 4, 5));
    mk.add('gold', ex(arch(0.16, 0.14), 0.03, { n: 5 }), { p: [0.22, 1.66, 0.16], r: [0, Math.PI / 2, 0] });
    const mb = mk.build(style, { shadow: false });
    mb.position.set(mbx, mby, mbz);
    mb.rotation.y = -0.7;
    scene.add(mb);
  }

  // Five bunkers on Bunker Row (instanced in 1 group)
  const bunkerMesh = get('bunker', lod).build(style, { count: BUNKERS.length, shadow: false });
  BUNKERS.forEach((b, i) => place(bunkerMesh, i, [b.x, h(b.x, b.z) - 0.55, b.z], b.ry, 1));
  scene.add(bunkerMesh);

  // The Camp on the ridge crest: 15 stepped round-topped sheds + smoking chimneys behind the crest
  // Windows print on layer 1 so Sobel ink outlines never swallow distant glowing panes at night,
  // and each shed darkens cleanly via setColorAt as settlement lamps light up!
  const campSheds = buildCampSheds();
  const shedMesh = get('shed', 'lo').build(style, { count: campSheds.length, shadow: false });
  const litCol = new THREE.Color(1.4, 1.4, 1.4);
  const darkCol = new THREE.Color(0.03, 0.03, 0.03);
  let campWindowInst = null;
  shedMesh.children.forEach(m => {
    if (m.name === 'camp') {
      m.material = m.material.clone();
      m.layers.set(1);
      campWindowInst = m;
    }
  });
  campSheds.forEach((sh, i) => {
    place(shedMesh, i, [sh.x, sh.y, sh.z], sh.ry, sh.s);
    if (campWindowInst) campWindowInst.setColorAt(i, litCol);
  });
  if (campWindowInst?.instanceColor) campWindowInst.instanceColor.needsUpdate = true;
  scene.add(shedMesh);

  let lastCampLit = -1;
  function updateCampLamps(litCount) {
    if (!campWindowInst || litCount === lastCampLit) return;
    lastCampLit = litCount;
    for (let i = 0; i < campSheds.length; i++) {
      campWindowInst.setColorAt(i, i < litCount ? litCol : darkCol);
    }
    if (campWindowInst.instanceColor) campWindowInst.instanceColor.needsUpdate = true;
  }

  const chimKit = new Kit();
  const fx = PLACES.settlement.x, fz = PLACES.settlement.z;
  const chimneys = [-22, 2, 24].map(t => [
    fx + (-0.5) * 144 + (-0.8660254) * t,
    fz + 0.8660254 * 144 + (-0.5) * t,
  ]);
  for (const [cx, cz] of chimneys) {
    const cy = h(cx, cz);
    chimKit.add('shed', turned([[1.1, 0], [0.82, 5.5], [0.68, 13.5], [0.88, 13.9]], 9), { p: [cx, cy, cz] });
    chimKit.add('furnace', cyl(0.62, 0.62, 0.3, 8), { p: [cx, cy + 13.9, cz] });
  }
  scene.add(chimKit.build(style, { shadow: false }));

  return { campSheds, shedMesh, chimneys, updateCampLamps };
}

// [P] Twelve small off-path finds combined into a single Kit (only 2-3 draw calls total; zero cubes!).
function makeSmallFinds(scene, style) {
  if (!PROPOSALS.twelveFinds) return null;
  const k = new Kit();
  for (const f of SMALL_FINDS) {
    const y = h(f.x, f.z);
    const fk = new Kit();
    if (f.kind === 'mailbox') {
      fk.add('wood', tube([[0, -0.3, 0], [0.03, 0.55, 0.02], [0.01, 1.25, 0]], 0.065, 8, 6));
      fk.add('wood2', ex(arch(0.36, 0.34), 0.62, { bevel: 0.03, n: 8 }), { p: [0.01, 1.22, 0] });
      fk.add('snow', ball(0.24, 7), { p: [0.01, 1.56, 0], s: [0.95, 0.32, 1.45] });
      fk.add('iron', tube([[0.21, 1.32, 0.1], [0.22, 1.72, 0.1]], 0.016, 4, 5));
      fk.add('gold', ex(arch(0.16, 0.14), 0.03, { n: 5 }), { p: [0.22, 1.66, 0.16], r: [0, Math.PI / 2, 0] });
    } else if (f.kind === 'snowman') {
      fk.add('x', solid([
        E('snow', [0, 0.48, 0], [0.54, 0.48, 0.52]),
        E('snow', [0, 1.15, 0.02], [0.39, 0.36, 0.38]),
        E('snow', [0, 1.66, 0.04], [0.26, 0.25, 0.25]),
        E('black', [0.09, 1.7, 0.26], [0.03, 0.03, 0.025], { k: 0.005, pri: 0.015 }),
        E('black', [-0.09, 1.7, 0.26], [0.03, 0.03, 0.025], { k: 0.005, pri: 0.015 }),
      ], 0.08, 0.09));
      fk.add('wood', tube([[0.32, 1.2, 0], [0.68, 1.34, 0.08], [0.9, 1.45, 0.14]], 0.022, 6, 4));
      fk.add('wood', tube([[-0.32, 1.18, 0], [-0.66, 1.28, 0.05], [-0.88, 1.38, 0.1]], 0.022, 6, 4));
    } else if (f.kind === 'bell') {
      fk.add('wood', tube([[0, -0.2, 0], [0.1, 1.1, 0], [0.45, 1.85, 0.1]], 0.07, 8, 5));
      fk.add('gold', turned([[0, 0.36], [0.1, 0.34], [0.16, 0.18], [0.24, 0], [0, 0]], 10), { p: [0.45, 1.38, 0.1] });
    } else if (f.kind === 'stool') {
      for (const ox of [-0.9, 0, 0.9]) {
        fk.add('wood2', cyl(0.24, 0.24, 0.07, 8), { p: [ox, 0.56, 0] });
        for (let a = 0; a < 3; a++) fk.add('wood', cyl(0.03, 0.04, 0.56, 5), { p: [ox + Math.cos(a * 2.1) * 0.14, 0.28, Math.sin(a * 2.1) * 0.14] });
      }
    } else if (f.kind === 'signpost') {
      fk.add('wood', cyl(0.07, 0.09, 2.2, 7), { p: [0, 1.0, 0] });
      fk.add('wood2', ex(arch(0.26, 0.72), 0.06, { n: 5 }), { p: [0, 1.85, 0.25], r: [Math.PI / 2, 0, 0] });
      fk.add('wood2', ex(arch(0.26, 0.65), 0.06, { n: 5 }), { p: [0, 1.5, 0.22], r: [Math.PI / 2, 0, 0] });
    } else if (f.kind === 'iceKey') {
      fk.use(get('key', 'lo'), { p: [0, 0.05, 0], s: 1.5 });
    } else if (f.kind === 'buriedLamp') {
      for (const ox of [-0.65, 0, 0.65]) fk.use(get('lantern', 'lo'), { p: [ox, -0.02, 0], s: 1.4 });
    } else if (f.kind === 'tripod') {
      for (let a = 0; a < 3; a++) {
        fk.add('wood', tube([[0, 1.35, 0], [Math.cos(a * 2.1) * 0.45, 0, Math.sin(a * 2.1) * 0.45]], 0.025, 4, 5));
      }
      fk.add('gold', cyl(0.07, 0.08, 0.55, 8), { p: [0, 1.42, 0], r: [Math.PI / 2, 0, 0] });
    } else if (f.kind === 'parcel') {
      fk.add('wood', cyl(0.36, 0.42, 0.65, 8), { p: [0, 0.3, 0] });
      fk.use(get('gift', 'lo'), { p: [0, 0.64, 0], s: 1.1 });
    } else if (f.kind === 'milestone') {
      fk.add('stone', ex(arch(0.58, 1.05), 0.28, { bevel: 0.04, n: 8 }), { p: [0, 0, 0] });
    } else if (f.kind === 'scraper') {
      fk.use(get('rock', 'lo'), { p: [0, -0.1, 0], s: 0.8 });
      fk.add('iron', ring(0.26, 0.03, 12, Math.PI), { p: [0, 0.72, 0] });
    } else {
      // Sleigh track ending in the snow: twin curved iron marker pins
      for (const sgn of [1, -1]) fk.add('wood', tube([[sgn * 0.36, 0.02, -3.5], [sgn * 0.36, 0.02, 0]], 0.028, 6, 4));
    }
    k.use(fk, { p: [f.x, y, f.z], r: [0, f.ry, 0] });
  }
  const mesh = k.build(style, { shadow: false });
  scene.add(mesh);
  return mesh;
}

function makeRopeRig(scene, style, count) {
  const geo = new THREE.CylinderGeometry(0.015, 0.015, 1, 5, 1, true);
  const c = style.colour('rope');
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.InstancedMesh(geo, style.material('solid'), count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const a = V(), b = V(), dir = V(), mid = V(), q = new THREE.Quaternion(), s = V(), m = new THREE.Matrix4();
  return {
    set(idx, ax, ay, az, bx, by, bz) {
      a.set(ax, ay, az);
      b.set(bx, by, bz);
      dir.subVectors(b, a);
      const len = dir.length();
      if (len < 0.001) return;
      mid.addVectors(a, b).multiplyScalar(0.5);
      q.setFromUnitVectors(UP, dir.multiplyScalar(1 / len));
      s.set(1, len, 1);
      m.compose(mid, q, s);
      mesh.setMatrixAt(idx, m);
    },
    commit() { mesh.instanceMatrix.needsUpdate = true; },
    setVisible(v) { mesh.visible = v; },
  };
}

// Instanced 6-reindeer pack + red swan-backed sleigh + red harness traces (only ~8 draw calls total!).
function makeReindeerTeam(scene, style, lod) {
  const team = new THREE.Group();
  scene.add(team);

  const sled = new THREE.Group();
  team.add(sled);
  sled.add(get('sleigh', lod).build(style));
  const rider = get('musher', lod).build(style);
  rider.position.set(0, 0.55, -0.25);
  sled.add(rider);
  const updateScarf = makeScarf(style, sled, [0, 1.95, -0.35], 1.6);

  // Red harness traces (recorded in red.js; merged into one Kit = 1 draw call)
  const hk = new Kit();
  hk.add('red', tube([[0, 0.8, 1.7], [0, 0.85, 4.0], [0, 1.0, 9.0]], 0.025, 10, 5));
  for (let r = 0; r < 3; r++) {
    for (const s of [1, -1]) {
      hk.add('red', tube([
        [0, 0.9, 3.0 + r * 2.3],
        [s * 0.35, 1.1, 3.6 + r * 2.3],
        [s * 0.5, 1.3, 4.3 + r * 2.3],
      ], 0.018, 8, 5));
    }
  }
  const tracesMesh = hk.build(style, { shadow: false });
  team.add(tracesMesh);

  // Instanced 6 articulated reindeer matching runner() in art-direction/js/scenes.js
  const deerSlots = [];
  for (let r = 0; r < 3; r++) {
    for (const s of [1, -1]) deerSlots.push({ ox: s * 0.62, oz: 4.0 + r * 2.3, ph: hash(r + 3, s) * 0.35 });
  }
  const bodies = get('deer', lod).build(style, { count: 6, shadow: false });
  const upLegs = get('deerUp', lod).build(style, { count: 24, shadow: false });
  const loLegs = get('deerLo', lod).build(style, { count: 24, shadow: false });
  team.add(bodies, upLegs, loLegs);

  const legOffsets = [];
  for (const f of [1, -1]) {
    for (const s of [1, -1]) legOffsets.push({ f, s, x: s * 0.13, y: 0.98, z: f * 0.36 });
  }
  const mDeer = new THREE.Matrix4(), mRig = new THREE.Matrix4(), mBody = new THREE.Matrix4();
  const mUp = new THREE.Matrix4(), mLo = new THREE.Matrix4();
  const qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  const pTmp = V(), sOne = V(1, 1, 1), sZero = V(0, 0, 0);

  function setGroupMatrix(group, idx, mat) {
    for (const c of group.children) c.setMatrixAt(idx, mat);
  }

  return {
    team,
    sled,
    tracesMesh,
    deerSlots,
    setRiderVisible(v) { rider.visible = v; },
    setPartsVisible(sledVis, tracesVis) { sled.visible = sledVis; tracesMesh.visible = tracesVis; },
    update(t, speed, bank, airborne, slotMask = null, slotLeapY = null, riverFlat = 0) {
      if (airborne) {
        sled.position.y = Math.sin(t * 1.4 - 0.8) * 0.16;
        sled.rotation.set(-0.04 + Math.cos(t * 1.4) * 0.03, 0, bank * 0.35, 'YXZ');
      } else {
        sled.position.y = 0;
        sled.rotation.set(0, 0, 0, 'YXZ');
      }
      if (rider.visible) updateScarf(t, airborne ? speed : 3, bank * 1.5, 0, 0, riverFlat);

      const rate = airborne ? mix(1.3, 1.95, clamp((speed - 18) / 37, 0, 1)) : 0.45;
      const amp = airborne ? 0.84 : 0.05;
      for (let i = 0; i < deerSlots.length; i++) {
        if (slotMask && !slotMask[i]) {
          mBody.compose(pTmp.set(0, -500, 0), qTmp.identity(), sZero);
          setGroupMatrix(bodies, i, mBody);
          for (let li = 0; li < 4; li++) {
            setGroupMatrix(upLegs, i * 4 + li, mBody);
            setGroupMatrix(loLegs, i * 4 + li, mBody);
          }
          continue;
        }
        const d = deerSlots[i];
        const phase = (t + d.ph) * rate * TAU;
        const leapExtra = slotLeapY ? slotLeapY[i] : 0;
        const dy = (airborne ? (0.35 + Math.sin(t * 1.4 + d.oz * 0.14) * 0.28 + d.ox * Math.sin(bank * 0.5)) : 0) + leapExtra;
        const dpitch = airborne ? -0.07 : (leapExtra > 0.1 ? -0.22 : 0);
        const bobY = 0.09 * Math.sin(phase + 0.6) * amp;
        const pitchBob = 0.09 * Math.sin(phase - 0.5) * amp;

        eTmp.set(dpitch, 0, airborne ? bank * 0.3 : 0, 'YXZ');
        qTmp.setFromEuler(eTmp);
        mDeer.compose(pTmp.set(d.ox, dy, d.oz), qTmp, sOne);

        eTmp.set(pitchBob, 0, 0, 'YXZ');
        qTmp.setFromEuler(eTmp);
        mRig.compose(pTmp.set(0, bobY, 0), qTmp, sOne);
        mBody.multiplyMatrices(mDeer, mRig);
        setGroupMatrix(bodies, i, mBody);

        for (let li = 0; li < 4; li++) {
          const l = legOffsets[li];
          const a = phase + (l.f > 0 ? 0 : 2.5) + (l.s > 0 ? 0 : 0.55);
          const upRot = -Math.sin(a) * 0.85 * amp - (l.f > 0 ? 0.1 : -0.1) * amp;
          const loRot = Math.max(0, Math.cos(a)) * 1.25 * amp;

          eTmp.set(upRot, 0, 0, 'YXZ');
          qTmp.setFromEuler(eTmp);
          mUp.compose(pTmp.set(l.x, l.y, l.z), qTmp, sOne);
          mUp.premultiply(mBody);
          setGroupMatrix(upLegs, i * 4 + li, mUp);

          eTmp.set(loRot, 0, 0, 'YXZ');
          qTmp.setFromEuler(eTmp);
          mLo.compose(pTmp.set(0, -0.42, 0), qTmp, sOne);
          mLo.premultiply(mUp);
          setGroupMatrix(loLegs, i * 4 + li, mLo);
        }
      }
      for (const g of [bodies, upLegs, loLegs]) {
        for (const c of g.children) c.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

// Above the clouds (Milestone 6): Sky City of bells & terraces held down by chains,
// Colossus with present in front & keys behind his back, and Cloud Sea with gaps over Settlement & Camp.
function makeSkyLayer(scene, style, isPhone) {
  const group = new THREE.Group();
  scene.add(group);

  const lo = isPhone;
  const n = lo ? 14 : 34;
  const city = new THREE.Group();
  const k = new Kit();
  const T = get('tower', 'lo');

  // Three stepped marble-and-gold drums (adapted directly from clouds() in art-direction/js/scenes.js)
  const drum = (pts, y, R, g) => {
    k.add('marble', turned(pts, n));
    k.add('gold', ring(R, g, n * 2), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  };
  drum([[26, -9], [27, -3], [25, 0], [0, 0]], 0.1, 26.2, 0.35);
  drum([[16, 0], [16, 4], [15, 4.6], [0, 4.6]], 4.6, 15.6, 0.3);
  drum([[7, 4], [6.6, 9], [6, 9.6], [0, 9.6]], 9.6, 6.4, 0.25);

  // Colossus at scale 3.7: present held high in front (+Z local -> south world), keys behind his back (-Z local -> north world)
  k.use(get('colossus', lo ? 'lo' : 'hi'), { p: [0, 9.4, 0], s: 3.7 });

  // Bell-roofed towers circling the terraces (skipping front avenue so Colossus & Hall Door stay clear)
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9 + 0.35;
    if (Math.abs(a) < 0.45 || Math.abs(a - TAU) < 0.45) continue;
    const R = i % 2 ? 21 : 12, y = i % 2 ? 0 : 4.6, s = i % 2 ? 1.3 : 1.45;
    k.use(T, { p: [Math.sin(a) * R, y + 3 * s, Math.cos(a) * R], s });
  }

  // Arched windows & lower colonnade arches
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    if (i > 0) {
      k.add('window', ex(arch(1.5, 2.9), 0.2, { n: 6 }), { p: [Math.sin(a) * 16.05, 0.4, Math.cos(a) * 16.05], r: [0, a, 0] });
    }
    k.add('marble', ex(s => {
      arch(4.6, 6)(s);
      const q = new THREE.Path();
      q.moveTo(-1.6, 0); q.lineTo(-1.6, 3); q.absarc(0, 3, 1.6, Math.PI, 0, true); q.lineTo(1.6, 0);
      s.holes.push(q);
    }, 0.8, { n: 8 }), { p: [Math.sin(a + 0.26) * 25.6, -8, Math.cos(a + 0.26) * 25.6], r: [0, a + 0.26, 0] });
  }

  // Santa's Grand Hall Doorway on the front face of the middle drum (local +Z -> rotated to face landing terrace!)
  k.add('gold', ring(2.25, 0.2, 18, Math.PI), { p: [0, 2.2, 16.12] });
  k.add('wood', ex(arch(3.9, 4.1), 0.28, { n: 10 }), { p: [0, 0, 15.96] });
  k.add('red', ex(arch(0.9, 1.8), 0.1, { n: 6 }), { p: [0, 3.3, 16.26] }); // recorded in red.js
  for (const sgn of [1, -1]) k.use(get('lantern', 'lo'), { p: [sgn * 2.55, 2.6, 16.35], s: 1.4 });

  // Six colossal iron anchor chains plunging deep down through the clouds
  const chainLinks = lo ? 16 : 22;
  for (const a of [-0.9, -0.3, 0.35, 0.95, 2.4, 3.9]) {
    for (let i = 0; i < chainLinks; i++) {
      k.add('iron', ring(1.15, 0.34, 8, TAU, 5), {
        p: [Math.sin(a) * (26 + i * 1.6), -4 - i * 2.1, Math.cos(a) * (26 + i * 1.6)],
        r: [i % 2 ? 0.7 : 0, a + (i % 2 ? Math.PI / 2 : 0), 0.7],
        s: [1, 1.5, 1],
      });
    }
  }

  // Sky City gilded rims & keys print in the 5th ink (gold leaf #e3ac3a) ONLY above the clouds (never on ground/people!)
  const goldTagCol = new THREE.Color('#ffe830');
  const skyCityStyle = {
    ...style,
    colour: key => (key === 'gold' ? goldTagCol : style.colour(key)),
  };
  city.add(k.build(skyCityStyle, { shadow: false }));
  city.position.set(CLOUD_DECK.cityX, CLOUD_DECK.cityY, CLOUD_DECK.cityZ);
  // Rotate PI so Colossus's front (+Z local) & Hall Doorway face -Z (south toward arriving sleigh & settlement),
  // while the giant keys behind his back (-Z local) face +Z (north, unseen unless you fly round behind!)
  city.rotation.y = Math.PI;
  group.add(city);

  // Part 7: Monumental, HUGE and FEW cloud shapes matching SKY_CLOUDS (long shelves, towering anvils,
  // fly-under cloud arches, plus sparse low climb rags), leaving big quiet stretches of empty sky
  // and open framed holes over Your Settlement (-160, 480) & The Camp (-215, 575)!
  const cloudSpecs = [];
  for (const cl of SKY_CLOUDS) {
    const ca = Math.cos(cl.ryRot), sa = Math.sin(cl.ryRot);
    const toW = (lx, lz) => [cl.x + lx * ca + lz * sa, cl.z - lx * sa + lz * ca];
    if (cl.kind === 'shelf') {
      // Long sweeping cloud shelf composed of 4 huge overlapping sculpted pillows
      const offsets = [[-0.52, -0.15, 1.0], [-0.15, 0.12, 1.15], [0.26, -0.08, 1.1], [0.58, 0.14, 0.92]];
      for (let j = 0; j < offsets.length; j++) {
        const [ox, oz, sc] = offsets[j];
        const [wx, wz] = toW(ox * cl.rx, oz * cl.rz);
        cloudSpecs.push({ x: wx, y: cl.y, z: wz, sx: cl.rx * 0.29 * sc, sy: cl.ry * 0.56, sz: cl.rz * 0.34 * sc, ry: cl.ryRot + j * 0.5, ox: 0, oz: 0, oy: 0 });
      }
    } else if (cl.kind === 'anvil') {
      // Monumental flat-topped Anvil: narrow sculpted pedestal + towering overhanging broad shelf cap
      cloudSpecs.push({ x: cl.x, y: cl.y - cl.ry * 0.35, z: cl.z, sx: cl.rx * 0.24, sy: cl.ry * 0.65, sz: cl.rz * 0.24, ry: cl.ryRot, ox: 0, oz: 0, oy: 0 });
      for (const [ox, oz, sc] of [[-0.36, 0, 1.0], [0, 0.12, 1.18], [0.38, -0.05, 0.96]]) {
        const [wx, wz] = toW(ox * cl.rx, oz * cl.rz);
        cloudSpecs.push({ x: wx, y: cl.y + cl.ry * 0.42, z: wz, sx: cl.rx * 0.32 * sc, sy: cl.ry * 0.26, sz: cl.rz * 0.36 * sc, ry: cl.ryRot + ox, ox: 0, oz: 0, oy: 0 });
      }
    } else if (cl.kind === 'arch') {
      // Giant fly-under Cloud Arch: 7 monumental arch-stones forming a real sweeping tunnel you can soar UNDER!
      for (let j = 0; j < 7; j++) {
        const u = (j / 6) * 2 - 1; // -1..+1 across span
        const lx = u * cl.span * 0.48;
        const ay = cl.y + cl.height * (1 - u * u * 0.88);
        const [wx, wz] = toW(lx, 0);
        const sc = 1.0 - Math.abs(u) * 0.18;
        cloudSpecs.push({ x: wx, y: ay, z: wz, sx: cl.thick * 0.58 * sc, sy: cl.thick * 0.46 * sc, sz: cl.thick * 0.62 * sc, ry: cl.ryRot + u * 0.3, ox: 0, oz: 0, oy: 0 });
      }
    }
  }
  // 6 sparse low-altitude cloud rags passed during the first seconds of the climb (y = 130..175)
  const ragSpots = [[-60, 138, 360, 14], [95, 148, 440, 16], [-130, 160, 520, 15], [40, 155, 610, 15], [-45, 172, 260, 14], [120, 168, 310, 15]];
  for (let i = 0; i < ragSpots.length; i++) {
    const [x, y, z, s] = ragSpots[i];
    cloudSpecs.push({ x, y, z, sx: s, sy: s * 0.28, sz: s * 0.85, ry: i * 1.1, ox: 0, oz: 0, oy: 0, rag: true });
  }

  const perPuff = Math.ceil(cloudSpecs.length / 3);
  const puffs = ['puffA', 'puffB', 'puffC'].map(p => {
    const g = get(p, 'lo').build(style, { count: perPuff, shadow: false });
    g.children.forEach(m => { m.castShadow = false; m.receiveShadow = false; });
    group.add(g);
    return g;
  });
  for (let i = 0; i < cloudSpecs.length; i++) {
    const c = cloudSpecs[i];
    place(puffs[i % 3], Math.floor(i / 3), [c.x, c.y, c.z], c.ry, [c.sx, c.sy, c.sz]);
  }
  for (let p = 0; p < 3; p++) {
    const used = Math.floor((cloudSpecs.length - 1 - p) / 3) + 1;
    for (const ch of puffs[p].children) ch.count = Math.max(0, used);
  }

  // Tall smoke columns rising from the Camp chimneys all the way up through the cloud hole (y = 65..285)
  const campPlumes = specks(lo ? 42 : 78, style.colour('cloudS').clone().multiplyScalar(0.88));
  group.add(campPlumes);

  group.visible = false;

  return {
    group,
    city,
    update(t, active, player = null, dt = 1 / 60) {
      group.visible = active;
      if (!active) return;
      city.position.y = CLOUD_DECK.cityY + Math.sin(t * 0.35) * 0.25;
      // Cloud reaction: flying through a cloud smoothly parts/opens nearby cloud masses around the sleigh, then slowly closes!
      const relax = 1 - Math.exp(-1.1 * dt);
      for (let i = 0; i < cloudSpecs.length; i++) {
        const c = cloudSpecs[i];
        let targetOX = 0, targetOZ = 0, targetOY = 0;
        if (player && player.mode === 'flying') {
          const dx = c.x - player.x, dy = c.y - player.y, dz = c.z - player.z;
          const hitR = Math.max(c.sx, c.sz) * 2.1 + 14;
          const dXZ = Math.hypot(dx, dz);
          if (dXZ < hitR && Math.abs(dy) < c.sy * 2.2 + 10) {
            const push = (hitR - dXZ) * 0.72;
            const inv = 1 / Math.max(dXZ, 0.5);
            targetOX = dx * inv * push;
            targetOZ = dz * inv * push;
            targetOY = dy >= 0 ? push * 0.22 : -push * 0.22;
          }
        }
        c.ox += (targetOX - c.ox) * (targetOX !== 0 ? 1 - Math.exp(-5.5 * dt) : relax);
        c.oz += (targetOZ - c.oz) * (targetOZ !== 0 ? 1 - Math.exp(-5.5 * dt) : relax);
        c.oy += (targetOY - c.oy) * (targetOY !== 0 ? 1 - Math.exp(-5.5 * dt) : relax);
        const breath = Math.sin(t * 0.08 + i) * 1.8;
        place(puffs[i % 3], Math.floor(i / 3), [c.x + c.ox + breath, c.y + c.oy, c.z + c.oz], c.ry, [c.sx, c.sy, c.sz]);
      }
      const wCamp = windAt(PLACES.camp.x, 140, PLACES.camp.z, t);
      const wL = Math.hypot(wCamp.vx, wCamp.vz) || 1;
      campPlumes.fill(i => {
        const a = (t * 0.032 + hash(i, 1)) % 1;
        const c = i % 3;
        const cx = PLACES.camp.x + [-16, 6, 22][c];
        const cz = PLACES.camp.z + [18, 24, 8][c];
        return [
          cx + (wCamp.vx / wL) * a * 34 + Math.sin(i + t * 0.25) * a * 6,
          66 + a * 222,
          cz + (wCamp.vz / wL) * a * 34 + (hash(i, 2) - 0.5) * a * 12,
          3.2 + a * 16,
          0.42 * (1 - a) * smooth(0, 0.08, a),
        ];
      });
    },
  };
}

// Surprise #1 (Fix #3): Crisp slate-block snow runner & ski tracks carved behind the player (1 instanced draw call on layer 1, 88 tris!).
function makeSnowTracks(scene, style, count = 44) {
  const geo = new THREE.PlaneGeometry(0.16, 1.5);
  geo.rotateX(-Math.PI / 2);
  const c = style.colour('rock'); // mid-slate in Day woodcut so tracks print clearly on bare-paper snow!
  const n = geo.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mesh = new THREE.InstancedMesh(geo, style.material('solid'), count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, zeroM);
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);

  let head = 0, lastX = 1e9, lastZ = 1e9;
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = V(), s = V(1, 1, 1), m = new THREE.Matrix4();

  return {
    update(player) {
      const active = (player.mode === 'sleigh' || player.mode === 'skis') && player.grounded && player.speed > 2.2;
      mesh.visible = player.mode !== 'flying' && player.mode !== 'terrace';
      if (!active) return;
      if (Math.hypot(player.x - lastX, player.z - lastZ) < 1.35) return;
      lastX = player.x; lastZ = player.z;
      const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      const halfW = player.mode === 'skis' ? 0.14 : 0.36;
      e.set(player.pitch, player.yaw, 0, 'YXZ');
      q.setFromEuler(e);
      for (const side of [1, -1]) {
        const tx = player.x + rx * (side * halfW);
        const tz = player.z + rz * (side * halfW);
        m.compose(p.set(tx, h(tx, tz) + 0.08, tz), q, s);
        mesh.setMatrixAt(head, m);
        head = (head + 1) % count;
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// Surprise #5: Small red coat pin worn quietly on the musher's lapel once Santa gives it (recorded in red.js).
function makeLapelPin(style) {
  const k = new Kit();
  k.add('red', ball(0.048, 7), { p: [0.09, 1.24, 0.21] });
  const m = k.build(style, { shadow: false });
  m.visible = false;
  return m;
}

// Unasked crimson ribbon tied onto the player's sleigh bow once their name is on the gate list (red.js).
function makeSleighRibbon(style) {
  const k = new Kit();
  for (const s of [1, -1]) {
    k.add('red', ring(0.11, 0.025, 10), { p: [s * 0.1, 0.62, 1.64], r: [0.2, s * 0.4, s * 0.35] });
    k.add('red', tube([[s * 0.05, 0.58, 1.64], [s * 0.14, 0.38, 1.56], [s * 0.18, 0.22, 1.46]], 0.024, 6, 5));
  }
  k.add('red', ball(0.055, 8), { p: [0, 0.61, 1.66] });
  return k.build(style, { shadow: false });
}

// Round, warm, gold subterranean bunker salon (NO straight walls, one wide curved window slit, world.inside = true).
function createBunkerScene(style, isPhone) {
  const scene = new THREE.Scene();
  const n = isPhone ? 18 : 30;
  const k = new Kit();

  // Domed curved outer shell (no straight walls anywhere!) — calm slate stone interior
  k.add('stone', turned([[0, 5.1], [2.4, 4.9], [4.6, 4.0], [5.85, 2.3], [6.1, 0], [5.9, -0.3]], n));
  // Circular timber floor & woven round rug with brass rim
  k.add('wood', cyl(6.1, 6.1, 0.16, n), { p: [0, -0.08, 0] });
  k.add('wall', cyl(3.3, 3.3, 0.05, n), { p: [0, 0.025, -0.4] });
  k.add('gold', ring(3.25, 0.05, n, TAU, 5), { p: [0, 0.055, -0.4], r: [Math.PI / 2, 0, 0] });
  // One wide curved horizontal gold-mullioned window slit overlooking the tundra (-Z wall)
  k.add('window', new THREE.CylinderGeometry(5.65, 5.65, 1.05, n, 1, true, Math.PI - 0.68, 1.36), { p: [0, 2.05, 0] });
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI + i * 0.2;
    k.add('gold', cyl(0.04, 0.04, 1.15, 6), { p: [Math.sin(a) * 5.56, 2.05, Math.cos(a) * 5.56] });
  }
  k.add('gold', ring(5.55, 0.06, n, 1.44), { p: [0, 1.52, 0], r: [Math.PI / 2, 0, Math.PI * 0.5 - 0.72] });
  k.add('gold', ring(5.55, 0.06, n, 1.44), { p: [0, 2.58, 0], r: [Math.PI / 2, 0, Math.PI * 0.5 - 0.72] });
  // Curved arched brass exit door at +Z
  k.add('wood', ex(arch(1.45, 2.3), 0.14, { n: 8 }), { p: [0, 0, 5.72] });
  k.add('gold', ring(0.76, 0.05, 14, Math.PI), { p: [0, 1.58, 5.62] });
  // Round low salon table & standing brass lamp beside the resident
  k.add('wood2', turned([[0.65, 0], [0.22, 0.18], [0.16, 0.7], [0.95, 0.76], [0.95, 0.84], [0, 0.84]], 18), { p: [-1.45, 0, -1.6] });
  k.add('gold', turned([[0.28, 0], [0.06, 0.15], [0.05, 1.85], [0.2, 2.0]], 12), { p: [1.85, 0, -2.1] });
  k.add('lamp', ball(0.2, 10), { p: [1.85, 2.15, -2.1] });
  scene.add(k.build(style, { shadow: false }));

  // Bespoke prop group swapped per resident (zero cubes — all turned/tube/ring/arch!)
  const props = {};
  // 1) Corwin: curved wine rack with bottles
  {
    const pk = new Kit();
    pk.add('wood', ex(arch(1.7, 2.1), 0.42, { n: 8 }), { p: [-3.4, 0, -2.2], r: [0, 0.55, 0] });
    for (let r = 0; r < 3; r++) for (let c = -1; c <= 1; c++) {
      pk.add('iron', cyl(0.08, 0.08, 0.55, 7), { p: [-3.3 + c * 0.34, 0.45 + r * 0.44, -2.05], r: [Math.PI / 2, 0.55, 0] });
    }
    props.wineRack = pk.build(style, { shadow: false });
  }
  // 2) Philippa: five gilded oval board portraits curving along the round wall
  {
    const pk = new Kit();
    for (let i = -2; i <= 2; i++) {
      const a = -0.8 + i * 0.24;
      pk.add('gold', ring(0.38, 0.045, 14), { p: [Math.sin(a) * 5.2, 2.0, Math.cos(a) * -5.2], r: [0, -a, 0], s: [0.8, 1.15, 1] });
      pk.add('paper', cyl(0.32, 0.32, 0.04, 12), { p: [Math.sin(a) * 5.22, 2.0, Math.cos(a) * -5.22], r: [Math.PI / 2, 0, a], s: [0.8, 1, 1.1] });
    }
    props.portraits = pk.build(style, { shadow: false });
  }
  // 3) Dunstan: his famous curved ergonomic lounge chair
  {
    const pk = new Kit();
    pk.add('wood2', tube([[0, 0.1, 0], [0, 0.55, 0.3], [0, 0.65, -0.35], [0, 1.35, -0.75]], 0.24, 14, 7), { p: [-2.8, 0, -1.6], r: [0, 0.7, 0], s: [1.5, 1, 1] });
    pk.add('gold', ring(0.55, 0.04, 14), { p: [-2.8, 0.1, -1.6], r: [Math.PI / 2, 0, 0] });
    props.chair = pk.build(style, { shadow: false });
  }
  // 4) Harriet: indoor brass weathervane bolted to a stone plinth
  {
    const pk = new Kit();
    pk.add('stone', turned([[0.45, 0], [0.35, 0.9], [0.42, 1.0], [0, 1.0]], 12), { p: [-2.8, 0, -1.9] });
    pk.add('gold', cyl(0.035, 0.035, 1.5, 8), { p: [-2.8, 1.7, -1.9] });
    pk.add('gold', tube([[-3.4, 2.25, -1.9], [-2.2, 2.25, -1.9]], 0.03, 6, 5));
    pk.add('gold', turned([[0, 0.22], [0.1, 0.08], [0, 0]], 8), { p: [-2.2, 2.25, -1.9], r: [0, 0, -Math.PI / 2] });
    props.vane = pk.build(style, { shadow: false });
  }
  // 5) Alastair: three tall curved clocks
  {
    const pk = new Kit();
    for (let i = 0; i < 3; i++) {
      const x = -3.4 + i * 1.0, z = -2.8 + i * 0.45;
      pk.add('wood', turned([[0.36, 0], [0.28, 1.8], [0.34, 2.2], [0.2, 2.55], [0, 2.65]], 10), { p: [x, 0, z] });
      pk.add('paper', ball(0.22, 10), { p: [x, 1.95, z + 0.24], s: [1, 1, 0.2] });
    }
    props.clocks = pk.build(style, { shadow: false });
  }
  for (const p of Object.values(props)) { p.visible = false; scene.add(p); }

  // Calm interior lighting: large quiet areas of slate, one well-lit subject (Section 3.5)
  scene.add(new THREE.HemisphereLight('#b8b8b8', '#444444', 0.55));
  const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
  keyLight.position.set(2.5, 4.2, 4.5);
  scene.add(keyLight);
  const lamp = new THREE.PointLight('#ffffff', 16, 12, 1.6);
  lamp.position.set(1.85, 2.2, -1.5);
  scene.add(lamp);

  // Five bespoke indoor Bunker Row residents (no hoods, unmistakable outlines, clear bare-paper faces!)
  const hosts = {};
  const lod = isPhone ? 'lo' : 'hi';
  for (const r of RESIDENTS) {
    const hMesh = buildCharacter(r.id, style, lod);
    hMesh.position.set(0.35, 0, -2.0);
    hMesh.rotation.y = 0.22; // angled cleanly toward the warm front-right key light!
    hMesh.visible = false;
    scene.add(hMesh);
    hosts[r.id] = hMesh;
  }
  let currentHost = hosts[RESIDENTS[0].id];
  currentHost.visible = true;

  return {
    scene,
    props,
    hosts,
    get host() { return currentHost; },
    get hostHeadY() { return currentHost?.userData?.headY || 1.66; },
    setResident(res) {
      for (const [k, obj] of Object.entries(props)) obj.visible = k === res.prop;
      for (const [id, obj] of Object.entries(hosts)) obj.visible = id === res.id;
      currentHost = hosts[res.id] || hosts[RESIDENTS[0].id];
    },
  };
}

// Santa's Hall (Milestone 7) — adapted directly from santa() in art-direction/js/scenes.js.
// Includes: arched mullioned window, red rug, pine garland, candelabra, gifts, one closed side door,
// the spare red coat hanging on a brass hook (E does nothing), Santa (eyes shut, back always to glass),
// his glass reflection (eyes WIDE OPEN, facing you), and the slow line of trudging workers outside.
// Nothing in this scene moves faster than Santa's normal walking pace (1.30 m/s).
function createSantaHall(style, isPhone) {
  const scene = new THREE.Scene();
  const lo = isPhone;
  const n = lo ? 10 : 24;
  const lod = lo ? 'lo' : 'hi';
  const k = new Kit();

  const dome = sky(style, 'santa');
  scene.add(dome);
  scene.fog = new THREE.Fog(dome.userData.hor, 65, 320);

  const R = 3.05, spring = 4.1, Z = -3.2;
  // Great rear gallery wall with the arched window cutout (spans x in [-16, 16] for the full tour)
  k.add('wall', ex(s => {
    s.moveTo(-16, -0.1); s.lineTo(-16, 11.5); s.lineTo(16, 11.5); s.lineTo(16, -0.1); s.closePath();
    const q = new THREE.Path();
    q.moveTo(-R, 0.85); q.lineTo(-R, spring); q.absarc(0, spring, R, Math.PI, 0, true); q.lineTo(R, 0.85); q.closePath();
    s.holes.push(q);
  }, 0.5, { n }), { p: [0, 0, Z - 0.25] });
  // Window arch gilding, sill, radial and grid iron mullions
  k.add('gold', ring(R + 0.12, 0.11, n * 2, Math.PI), { p: [0, spring, Z + 0.05] });
  for (const s of [1, -1]) k.add('gold', cyl(0.11, 0.11, spring - 0.85, 8), { p: [s * (R + 0.12), (spring + 0.85) / 2, Z + 0.05] });
  k.add('wood', new THREE.CapsuleGeometry(0.16, R * 2 + 0.7, 3, 8), { p: [0, 0.85, Z + 0.12], r: [0, 0, Math.PI / 2] });
  for (const r of [1.05, 2.05]) k.add('iron', ring(r, 0.035, n * 2, Math.PI, 5), { p: [0, spring, Z] });
  for (let i = 0; i <= 8; i++) {
    const a = i * Math.PI / 8;
    k.add('iron', tube([[Math.cos(a) * 0.35, spring + Math.sin(a) * 0.35, Z], [Math.cos(a) * R, spring + Math.sin(a) * R, Z]], 0.035, 2, 5));
  }
  k.add('iron', ring(0.35, 0.05, 14, Math.PI, 5), { p: [0, spring, Z] });
  for (let i = -2; i < 3; i++) k.add('iron', cyl(0.035, 0.035, spring - 0.85, 5), { p: [i * R / 2.5, (spring + 0.85) / 2, Z] });
  for (const y of [1.95, 3.05, spring]) k.add('iron', cyl(0.035, 0.035, R * 2, 5), { p: [0, y, Z], r: [0, 0, Math.PI / 2] });

  // Wide floor boards (smooth flattened capsules matching scenes.js!)
  for (let i = 0; i < 34; i++) {
    k.add(i % 2 ? 'wood' : 'wood2', new THREE.CapsuleGeometry(0.5, 20, 2, 6), {
      p: [-13.2 + i * 0.8, -0.06, 3.5], r: [Math.PI / 2, 0, 0], s: [0.92, 1, 0.12],
    });
  }
  // Red rug & brass ring (documented in red.js)
  k.add('red', cyl(2.35, 2.35, 0.05, n * 2), { p: [0.55, 0.025, 0.7], s: [1.25, 1, 1] });
  k.add('gold', ring(2.15, 0.035, n * 2, TAU, 5), { p: [0.55, 0.055, 0.7], r: [Math.PI / 2, 0, 0], s: [1.25, 1, 1] });

  // Columns framing the great window and western/eastern gallery bays
  for (const cx of [-11.0, -4.4, 4.4, 9.2]) {
    k.add('stone', turned([[0.62, 0], [0.62, 0.2], [0.46, 0.35], [0.42, 0.5], [0.36, 4.6], [0.5, 4.85], [0.6, 5.1], [0.6, 5.4], [0, 5.4]], n), { p: [cx, 0, Z + 0.7] });
    k.add('gold', ring(0.4, 0.06, n), { p: [cx, 4.65, Z + 0.7], r: [Math.PI / 2, 0, 0] });
  }

  // Evergreen garland above the window with gold & red baubles (red.js)
  const gSteps = lo ? 26 : 42;
  for (let i = 0; i <= gSteps; i++) {
    const u = (i / gSteps) * 2 - 1;
    const x = u * 4.2, y = 7.55 - Math.pow(Math.cos(u * Math.PI * 1.5), 2) * 0.5 - Math.abs(u) * 2.35, z = Z + 0.55;
    k.add('pine', new THREE.ConeGeometry(0.24, 0.55, 6), { p: [x, y, z], r: [hash(i) * 2 - 1, hash(i, 2) * 6, 1.4 + hash(i, 3)] });
    if (i % 4 === 0) k.add(i % 8 ? 'gold' : 'red', ball(0.11, 8), { p: [x, y - 0.16, z + 0.22] });
    if (i % 4 === 2) k.add('lamp', ball(0.045, 6), { p: [x, y + 0.02, z + 0.26] });
  }

  // Twin three-branch brass candelabra
  for (const s of [1, -1]) {
    k.add('gold', turned([[0.3, 0], [0.28, 0.06], [0.07, 0.16], [0.045, 0.4], [0.08, 0.8], [0.04, 1.2], [0.05, 1.75], [0.16, 1.85]], n), { p: [s * 3.3, 0, -1.4] });
    for (let i = -1; i < 2; i++) {
      k.add('gold', tube([[0, 1.6, 0], [i * 0.16 + 0.001, 1.55, 0], [i * 0.28, 1.85, 0]], 0.025, 6, 5), { p: [s * 3.3, 0, -1.4] });
      k.add('paper', cyl(0.035, 0.04, 0.3, 8), { p: [s * 3.3 + i * 0.28, 2.02, -1.4] });
      k.add('lamp', turned([[0, 0], [0.03, 0.03], [0.018, 0.09], [0, 0.14]], 7), { p: [s * 3.3 + i * 0.28, 2.19, -1.4] });
    }
  }

  // Stacked wrapped presents beside the window sill
  [[-2.2, 0, -1.7, 1.7, 0.3], [-2.95, 0, -2.2, 2.2, -0.2], [-2.35, 0.82, -1.85, 1.2, 0.8],
   [2.45, 0, -2.0, 1.8, -0.3], [2.5, 0.87, -2.0, 1.1, 0.5], [-3.1, 1.05, -2.2, 1.1, 0.4]]
    .forEach(([x, y, z, s, r]) => k.use(get('gift', 'lo'), { p: [x, y, z], s, r: [0, r, 0] }));

  // One closed heavy iron-bound side door on the west wall (x = -7.6) — unmarked; he walks past it at 1.45 m/s!
  const dx = HALL_LANDMARKS.sideDoorX;
  k.add('wood', ex(arch(1.45, 2.55), 0.22, { n: 8 }), { p: [dx, 0, Z + 0.12] });
  k.add('iron', ring(0.76, 0.055, 14, Math.PI), { p: [dx, 1.82, Z + 0.25] });
  for (const hy of [0.65, 1.45, 2.05]) k.add('iron', cyl(0.04, 0.04, 1.25, 5), { p: [dx, hy, Z + 0.25], r: [0, 0, Math.PI / 2] });
  k.add('iron', ring(0.11, 0.025, 10), { p: [dx + 0.45, 1.15, Z + 0.28] });

  // The spare red coat hanging quietly on a brass hook on the east wall (x = +5.8, OPEN.chair = null -> E does nothing!)
  const cx = HALL_LANDMARKS.coatHookX;
  k.add('gold', cyl(0.12, 0.12, 0.04, 10), { p: [cx, 2.05, Z + 0.08], r: [Math.PI / 2, 0, 0] });
  k.add('gold', tube([[cx, 2.05, Z + 0.08], [cx, 1.98, Z + 0.26], [cx, 2.12, Z + 0.3]], 0.022, 8, 5));
  k.add('red', turned([[0.05, 1.88], [0.24, 1.72], [0.34, 1.1], [0.46, 0.18], [0.44, 0.14], [0, 0.14]], 12), { p: [cx, 0.12, Z + 0.28], s: [1, 1, 0.48] });
  k.add('furw', ring(0.45, 0.065, 14), { p: [cx, 0.28, Z + 0.28], r: [Math.PI / 2, 0, 0], s: [1, 0.48, 1] });
  k.add('furw', ring(0.14, 0.055, 12), { p: [cx, 1.92, Z + 0.28], r: [Math.PI / 2, 0, 0], s: [1, 0.65, 1] });
  for (const s of [1, -1]) {
    k.add('red', new THREE.CapsuleGeometry(0.095, 0.72, 3, 7), { p: [cx + s * 0.34, 1.25, Z + 0.28], r: [0, 0, s * 0.12] });
  }

  scene.add(k.build(style, { shadow: false }));

  // Santa (`him`): red coat, bell-keyhole buckle, keys half-hidden under coat, scrolled list, smiling SHUT eyes.
  // Back is ALWAYS to the window wall (Z = -3.2)!
  const him = new THREE.Group();
  const head = new THREE.Group();
  him.position.set(HALL_LANDMARKS.windowX, 0.05, 0.25);
  him.add(get('santaBody', lod).build(style, { shadow: false }));
  head.position.set(0, 1.78, 0.06);
  head.scale.setScalar(1.12);
  head.add(get('santaHead', lod).build(style, { shadow: false }));
  him.add(head);
  scene.add(him);

  // His glass reflection (`ghost`): faces YOU out of the arched window with WIDE-OPEN watching eyes!
  // Rendered on layer 1 (glassy without thick outer outline) with crisp dark ink pupils so it reads cleanly at 390 px!
  const ghost = new THREE.Group();
  ghost.position.set(-1.08, 0.42, Z - 0.52);
  ghost.scale.setScalar(1.06);
  const gb = get('santaBody', 'lo').build(style, { shadow: false });
  const gh = get('santaHeadAwake', 'lo').build(style, { shadow: false });
  gh.position.set(0, 1.78, 0.06);
  gh.scale.setScalar(1.16);
  ghost.add(gb, gh);
  for (const part of [gb, gh]) {
    for (const m of [...part.children]) {
      const depth = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, side: 2, transparent: true }));
      depth.renderOrder = 20; depth.layers.set(1); part.add(depth);
      m.material = m.name === 'glow'
        ? new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, fog: false })
        : new THREE.MeshLambertMaterial({ vertexColors: true, side: 2, transparent: true, opacity: 0.72, fog: false });
      m.renderOrder = 21; m.layers.set(1);
    }
  }
  // Crisp open eyes & dark ink irises on the reflection so the awake gaze reads cleanly even on 390 px phones!
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#131112', transparent: true, opacity: 0.96, fog: false });
  const scleraMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, fog: false });
  for (const s of [1, -1]) {
    const scl = new THREE.Mesh(ball(0.042, 8), scleraMat);
    scl.position.set(s * 0.074, 0.268, 0.205);
    scl.scale.set(1.2, 0.85, 0.45);
    scl.renderOrder = 22; scl.layers.set(1);
    gh.add(scl);

    const pupil = new THREE.Mesh(ball(0.021, 8), eyeMat);
    pupil.position.set(s * 0.074, 0.268, 0.222);
    pupil.renderOrder = 23; pupil.layers.set(1);
    gh.add(pupil);

    const lid = new THREE.Mesh(ring(0.044, 0.008, 10, Math.PI), eyeMat);
    lid.position.set(s * 0.074, 0.268, 0.214);
    lid.renderOrder = 23; lid.layers.set(1);
    gh.add(lid);
  }
  scene.add(ghost);

  // Outside the window (Part 14): wide continuous snowfield (760 m), full camp rows, and 780 m ICE WALL
  // so NO striped sky edge ever shows past the glass even while walking past the closed side door at x = -9.8!
  const outH = (x, z) => -2.2 + smooth(-34, -150, z) * 9 + smooth(-150, -240, z) * 14 + smooth(90, 280, Math.abs(x)) * 8
    + Math.sin(x * 0.04) * Math.cos(z * 0.04) * 1.4;
  {
    const nx = lo ? 48 : 80, nz = lo ? 26 : 44;
    const g = new THREE.PlaneGeometry(760, 280, nx, nz);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    const cc = new Float32Array(p.count * 3);
    const A = style.colour('snow'), B = style.colour('snowD');
    for (let i = 0; i < p.count; i++) {
      const wx = p.getX(i), wz = p.getZ(i) - 132;
      const wy = outH(wx, wz);
      p.setXYZ(i, wx, wy, wz);
      const s = clamp(0.15 + smooth(-25, -180, wz) * 0.35);
      cc[i * 3] = mix(A.r, B.r, s); cc[i * 3 + 1] = mix(A.g, B.g, s); cc[i * 3 + 2] = mix(A.b, B.b, s);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    g.computeVertexNormals();
    const gm = new THREE.Mesh(g, style.material('ground'));
    scene.add(gm);
  }
  {
    const camp = new Kit();
    for (let r = 0; r < 6; r++) for (let c = -7; c <= 7; c++) {
      if ((r + c + 12) % 5 === 4) continue;
      const x = c * 15.5 + (r % 2) * 5, z = -44 - r * 17;
      camp.use(get('shed', 'lo'), { p: [x, outH(x, z), z], r: [0, 0.03 * c, 0], s: 1.05 });
      if ((r * 3 + c + 20) % 4 === 0) {
        camp.add('shed', turned([[1.3, 0], [0.95, 6], [0.8, 15], [1.0, 15.4]], 9), { p: [x + 7, outH(x, z), z - 5] });
        camp.add('furnace', cyl(0.75, 0.75, 0.3, 8), { p: [x + 7, outH(x, z) + 15.4, z - 5] });
      }
    }
    scene.add(camp.build(style, { shadow: false }));
  }

  // Slow line of trudging workers visible directly through the window panes (speed = 0.52 m/s < 1.30 m/s!)
  const NW = lo ? 26 : 44;
  const men = get('worker', 'lo').build(style, { count: NW, shadow: false });
  men.children.forEach(m => { m.castShadow = false; });
  scene.add(men);

  // Distant ICE WALL skyline extended to 780 m across both flanks so no panel edge ever peeks through glass!
  {
    const wk = new Kit();
    const wallSpan = 780;
    const wg = new THREE.PlaneGeometry(wallSpan, 76, lo ? 44 : 84, 4);
    const wp = wg.attributes.position;
    const wc = new Float32Array(wp.count * 3);
    const ic = style.colour('ice'), icD = style.colour('iceD');
    for (let i = 0; i < wp.count; i++) {
      const wx = wp.getX(i), wy = wp.getY(i) + 32;
      const topBump = Math.sin(wx * 0.07) * 5 + Math.cos(wx * 0.19) * 2.5;
      const curveZ = -195 + Math.min(40, (wx * wx) * 0.00025);
      wp.setXYZ(i, wx, wy > 54 ? wy + topBump : wy, curveZ);
      const q = clamp((wy / 76) * 0.7 + 0.15);
      wc[i * 3] = mix(icD.r, ic.r, q); wc[i * 3 + 1] = mix(icD.g, ic.g, q); wc[i * 3 + 2] = mix(icD.b, ic.b, q);
    }
    wg.setAttribute('color', new THREE.BufferAttribute(wc, 3));
    wg.computeVertexNormals();
    scene.add(new THREE.Mesh(wg, style.material('ice')));
    for (const tx of [-280, -190, -110, -45, 45, 110, 190, 280]) {
      const tz = -192 + Math.min(40, (tx * tx) * 0.00025);
      wk.use(get('tower', 'lo'), { p: [tx, 54, tz], s: 1.9 });
    }
    scene.add(wk.build(style, { shadow: false }));
  }

  // Slow rising smoke & slow falling snow (both strictly < 1.30 m/s!)
  const smoke = specks(lo ? 40 : 72, style.colour('cloudS').clone().multiplyScalar(0.9));
  const snow = specks(lo ? 55 : 95, style.colour('snow').clone());
  scene.add(smoke, snow);

  // Calm, moody hall lighting matching santa() in art-direction/js/scenes.js (woodcut Day has warm = 0 -> rich slate walls & crisp ink contrast!)
  scene.add(new THREE.HemisphereLight('#c8c8c8', '#5a5a5a', 0.58));
  const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
  keyLight.position.set(-5.5, 7.5, 9.5);
  scene.add(keyLight);
  const candles = [];

  // Tour state (8 unhurried beats across ~4 minutes; advances smoothly or on E!)
  const tour = {
    step: 0,
    x: HALL_LANDMARKS.windowX,
    speed: HALL_SPEEDS.santaNormal,
    pauseElapsed: 0,
    active: false,
    campAskedCount: 0,
    lastBellStep: -1,
    giftGiven: false,
  };

  function resetTour(fromStart = true) {
    if (fromStart) {
      tour.step = 0;
      tour.x = HALL_LANDMARKS.windowX;
      tour.pauseElapsed = 0;
      tour.lastBellStep = -1;
    }
    tour.active = true;
  }

  function update(t, dt, reducedMotion = false) {
    const beat = HALL_TOUR[tour.step] || HALL_TOUR[HALL_TOUR.length - 1];
    const dxTo = beat.targetX - tour.x;
    const pace = santaPaceAt(tour.x); // 1.30 m/s everywhere EXCEPT 1.45 m/s past the closed side door!
    tour.speed = Math.abs(dxTo) > 0.04 ? pace : 0;
    if (Math.abs(dxTo) > 0.04) {
      const move = Math.min(Math.abs(dxTo), pace * dt);
      tour.x += Math.sign(dxTo) * move;
    } else {
      tour.pauseElapsed += dt;
    }

    // Santa's back is ALWAYS to the window wall (Z = -3.2); gentle calm breathing & slight turn away from glass
    const stepBob = tour.speed > 0.1 ? Math.abs(Math.sin(t * 4.2)) * 0.035 : Math.sin(t * 1.1) * 0.006;
    him.position.set(tour.x, 0.05 + stepBob, 0.25);
    him.rotation.y = -0.16 + Math.sin(t * 0.35) * 0.025;
    head.rotation.set(-0.04 + Math.sin(t * 0.45) * 0.02, -0.05, 0.02, 'YXZ');

    // Fix #10: Center reflection cleanly inside the left-middle glass pane clear of vertical mullions on BOTH 1440px and 390px!
    ghost.position.set(clamp(tour.x - 1.02, -1.15, 1.15), 0.44, Z - 0.52);
    ghost.rotation.y = 0.14 + Math.sin(t * 0.12) * 0.03;

    // Marching workers outside window: wide 180 m span so line stays unbroken even at oblique side-door views!
    const span = 180;
    const rate = HALL_SPEEDS.workerMarch / span;
    for (let i = 0; i < NW; i++) {
      const u = (i / NW + t * rate) % 1;
      const wx = mix(-span / 2, span / 2, u);
      const wz = -25.5 - (i % 2) * 2.4 - Math.sin(wx * 0.07) * 2.5;
      const stepY = Math.abs(Math.sin(t * 2.2 + i)) * 0.06;
      place(men, i, [wx, outH(wx, wz) + stepY + 1.15, wz], Math.PI / 2, 1.32);
    }
    for (const c of men.children) c.instanceMatrix.needsUpdate = true;

    // Slow smoke & snow outside window (strictly < 1.30 m/s!)
    const smokeRate = HALL_SPEEDS.smokeRise / 22;
    smoke.fill(i => {
      const a = (t * smokeRate + hash(i, 1)) % 1;
      const c = i % 6;
      const sx = [-34, -7, 20, -20, 12, 40][c] + a * 9;
      const sz = [-48, -80, -64, -98, -50, -86][c];
      return [sx + Math.sin(i + t * 0.2) * a * 2.5, 15 + a * 22, sz, 1.4 + a * 8.5, 0.38 * (1 - a) * smooth(0, 0.1, a)];
    });
    snow.fill(i => {
      if (reducedMotion) return [0, -50, -20, 0, 0];
      const v = HALL_SPEEDS.snowFall * (0.65 + hash(i, 3) * 0.55);
      return [(hash(i, 1) - 0.5) * 24 + Math.sin(t * 0.35 + i) * 0.45, 9 - ((t * v + hash(i, 4) * 12) % 12), -5 - hash(i, 2) * 14, 0.05 + hash(i, 5) * 0.04, 0.8];
    });
    candles.forEach((l, i) => {
      l.intensity = [26, 26, 16][i] * (1 + Math.sin(t * 6 + i * 3) * 0.03);
    });
  }

  return {
    scene,
    him,
    ghost,
    tour,
    resetTour,
    update,
    sunDir: V(0, 0.35, -1).normalize(),
  };
}

export function createWorld(isPhone) {
  const lod = isPhone ? 'lo' : 'hi';
  const scene = new THREE.Scene();

  // Pre-build all four sky domes (Day, Clouds, Night, Storm) so mood/altitude switches have zero stall!
  const domes = {
    day:    sky(DAY, 'tundra'),
    clouds: sky(DAY, 'clouds'),
    night:  sky(NIGHT, 'tundra'),
    storm:  sky(STORM, 'tundra'),
  };
  domes.clouds.visible = false;
  domes.night.visible = false;
  domes.storm.visible = false;
  scene.add(domes.day, domes.clouds, domes.night, domes.storm);
  scene.fog = new THREE.Fog(domes.day.userData.hor, 480, 1750);

  const hemi = new THREE.HemisphereLight(DAY.light.sky, DAY.light.ground, DAY.light.hemi);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(DAY.light.sun, DAY.light.sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isPhone ? 512 : 1024, isPhone ? 512 : 1024);
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.05;
  const sunVec = V(...DAY.light.dir).normalize();
  const shadowR = isPhone ? 18 : 22;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -shadowR;
  sc.right = sc.top = shadowR;
  sc.near = 1;
  sc.far = shadowR * 6;
  sc.updateProjectionMatrix();
  scene.add(sun, sun.target);

  // At most FOUR white point lights alive at once (Section 3.5 & 5.2), active only at Night & Storm!
  const lampLights = [0, 1, 2, 3].map(() => {
    const l = new THREE.PointLight('#ffffff', 0, 22, 1.65);
    scene.add(l);
    return l;
  });

  const camera = new THREE.PerspectiveCamera(52, 1.6, 0.15, 1450);

  // Rolling snowfield + ICE WALL + Valley landmarks + 12 small finds + teaching neighbours
  const updateGround = makeGround(scene, DAY, isPhone);
  const wall = makeWall(scene, DAY, isPhone);
  const landmarks = makeLandmarks(scene, DAY, isPhone);
  const smallFindsMesh = makeSmallFinds(scene, DAY);
  const people = createPeople(scene, DAY, isPhone);
  const town = createTownVisuals(scene, DAY, isPhone);
  const skyLayer = makeSkyLayer(scene, DAY, isPhone);
  const reindeerTeam = makeReindeerTeam(scene, DAY, lod);
  reindeerTeam.team.visible = false;
  const launchFX = createLaunchFX(scene, DAY, isPhone, lod);
  const windFX = createWindFX(scene, DAY, isPhone);
  let pinesBent = false;
  const bendM = new THREE.Matrix4(), bendQ = new THREE.Quaternion(), bendQ2 = new THREE.Quaternion();
  const bendAxis = V(), bendP = V(), bendS = V(), campProj = V();

  // Sleigh + riding musher + unasked crimson ribbon (appears once on the gate list!) + 6 huskies + ropes
  const sledGroup = new THREE.Group();
  scene.add(sledGroup);
  sledGroup.add(get('sled', lod).build(DAY));
  const sleighRibbon = makeSleighRibbon(DAY);
  sleighRibbon.visible = false;
  sledGroup.add(sleighRibbon);
  const riderMusher = get('musher', lod).build(DAY);
  riderMusher.position.set(0, 0.06, -1.12);
  const riderPin = makeLapelPin(DAY);
  riderMusher.add(riderPin);
  sledGroup.add(riderMusher);
  const updateRiderScarf = makeScarf(DAY, riderMusher, [0, 1.38, -0.1]);

  // Round warm underground bunker salon & Santa's Hall above the clouds
  const bunkerInterior = createBunkerScene(DAY, isPhone);
  const santaHall = createSantaHall(DAY, isPhone);
  let activeBunker = null; // null | RESIDENT object
  let inSantaHall = false;
  const interiorPlayer = { x: 0, z: 3.6, yaw: Math.PI };

  // Separate skier & walking musher actors (shown when mode === 'skis' or 'foot')
  const skierGroup = new THREE.Group();
  skierGroup.add(get('skier', lod).build(DAY));
  const updateSkierScarf = makeScarf(DAY, skierGroup, [0, 1.15, 0.14], 1.3);
  skierGroup.visible = false;
  scene.add(skierGroup);

  const footGroup = new THREE.Group();
  footGroup.add(get('musher', lod).build(DAY));
  const footPin = makeLapelPin(DAY);
  footGroup.add(footPin);
  const updateFootScarf = makeScarf(DAY, footGroup, [0, 1.44, -0.1], 1.25);
  footGroup.visible = false;
  scene.add(footGroup);

  const dogPack = makeDogPack(scene, DAY, lod, 6);
  const ropes = makeRopeRig(scene, DAY, 9);

  // Part 12 visible errand props: (1) Towed whole felled pine tree behind sleigh (corwin-2),
  // (2) Visible rival depot husky team racing down the Long Run (corwin-3)! Zero red used!
  const towedPine = (() => {
    const g = new THREE.Group();
    const k = new Kit();
    // 6.2 m felled spruce trunk + tapered crown boughs + taut tow rope back from sleigh crossbar
    k.add('wood', cyl(0.10, 0.26, 6.2, 8), { p: [0, 0.24, -4.6], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const zOff = -3.8 - i * 1.05;
      const rad = 0.85 - i * 0.14;
      k.add('pine', new THREE.ConeGeometry(rad, 1.35, 7), { p: [0, 0.36, zOff], r: [-Math.PI / 2, i * 0.6, 0] });
      k.add('snow', new THREE.ConeGeometry(rad * 0.72, 0.55, 7), { p: [0, 0.54, zOff - 0.15], r: [-Math.PI / 2, 0, 0] });
    }
    k.add('black', tube([[0, 0.45, -0.7], [0, 0.34, -1.55]], 0.028, 6, 4));
    g.add(k.build(DAY, { shadow: false }));
    g.visible = false;
    scene.add(g);
    return g;
  })();

  const rivalTeam = (() => {
    const g = new THREE.Group();
    // Depot sleigh painted in dark slate/wood (zero red!) + driver + 4 rival huskies in tandem
    const k = new Kit();
    for (const s of [1, -1]) {
      k.add('wood', tube([[s * 0.52, 0.08, -1.4], [s * 0.52, 0.08, 1.3], [s * 0.52, 0.42, 1.85]], 0.045, 10, 5));
      k.add('wood2', tube([[s * 0.48, 0.68, -1.2], [s * 0.48, 0.62, 1.2]], 0.04, 8, 5));
    }
    k.add('wood2', ex(arch(0.95, 0.62), 2.2, { bevel: 0.03, n: 6 }), { p: [0, 0.16, 0] });
    // Rival musher in dark charcoal coat & pale fur trim (no red!)
    k.add('coat', cyl(0.20, 0.28, 1.05, 8), { p: [0, 0.95, -0.85] });
    k.add('fur', ball(0.21, 8), { p: [0, 1.56, -0.82] });
    k.add('black', tube([[0, 0.42, 1.7], [0, 0.48, 6.9]], 0.022, 8, 4));
    g.add(k.build(DAY, { shadow: false }));
    // 4 rival dogs in 2 pairs ahead of the depot sleigh
    const rDogs = [];
    for (let i = 0; i < 4; i++) {
      const dm = get('dog', 'lo').build(DAY, { shadow: false });
      const side = (i % 2 === 0 ? -0.58 : 0.58);
      const row = Math.floor(i / 2);
      dm.position.set(side, 0.05, 3.6 + row * 2.1);
      g.add(dm);
      rDogs.push(dm);
    }
    g.visible = false;
    scene.add(g);
    return { group: g, dogs: rDogs };
  })();

  // Static Long Run corridor props + full-valley lamp network + streamed 120 m valley chunks
  const baseTrees = buildRunTrees();
  const baseRocks = buildRunRocks();
  const allLamps = buildAllLamps();

  const MAX_PINES = isPhone ? 115 : 220;
  const MAX_LAMPS = isPhone ? 46 : 78;
  const MAX_ROCKS = isPhone ? 28 : 48;

  const pineMesh = get('pine', 'lo').build(DAY, { count: MAX_PINES, shadow: !isPhone });
  const lampMesh = get('lampPost', 'lo').build(DAY, { count: MAX_LAMPS, shadow: false });
  const rockMesh = get('rock', 'lo').build(DAY, { count: MAX_ROCKS, shadow: false });
  scene.add(pineMesh, lampMesh, rockMesh);

  // Streamed chunk cache (builds at most ONE new chunk per frame — Section 5.2!)
  const chunkCache = new Map();
  const chunkQueue = [];
  let activeTrees = baseTrees;
  let lastStreamCX = null, lastStreamCZ = null;
  let poolDirty = true;

  function queueChunksAround(px, pz) {
    const cx = Math.floor(px / CHUNK_SIZE);
    const cz = Math.floor(pz / CHUNK_SIZE);
    if (cx === lastStreamCX && cz === lastStreamCZ) return;
    lastStreamCX = cx;
    lastStreamCZ = cz;
    poolDirty = true;
    // Queue 5x5 chunks (±240 m) in spiral order closest first so nothing ever pops within 60 m!
    const ringList = [];
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const key = `${cx + dx},${cz + dz}`;
        if (!chunkCache.has(key)) ringList.push({ cx: cx + dx, cz: cz + dz, key, d: dx * dx + dz * dz });
      }
    }
    ringList.sort((a, b) => a.d - b.d);
    for (const item of ringList) {
      if (!chunkQueue.some(q => q.key === item.key)) chunkQueue.push(item);
    }
  }

  function stepStreamBudget() {
    // Build at most ONE chunk per frame so longest pause never exceeds 50 ms
    if (chunkQueue.length > 0) {
      const next = chunkQueue.shift();
      if (!chunkCache.has(next.key)) {
        chunkCache.set(next.key, generateChunk(next.cx, next.cz));
        poolDirty = true;
      }
    }
  }

  function setPoolCount(group, n) {
    for (const c of group.children) c.count = n;
  }

  function refreshPools(px, pz) {
    const R = isPhone ? 195 : 260;
    const R2 = R * R;
    const nearTrees = [];
    const nearRocks = [];

    for (let i = 0; i < baseTrees.length; i++) {
      const tr = baseTrees[i];
      const d2 = (tr.x - px) * (tr.x - px) + (tr.z - pz) * (tr.z - pz);
      if (d2 <= R2) nearTrees.push({ tr, d2 });
    }
    for (let i = 0; i < baseRocks.length; i++) {
      const rk = baseRocks[i];
      const d2 = (rk.x - px) * (rk.x - px) + (rk.z - pz) * (rk.z - pz);
      if (d2 <= R2) nearRocks.push({ rk, d2 });
    }

    const cx = Math.floor(px / CHUNK_SIZE), cz = Math.floor(pz / CHUNK_SIZE);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const ch = chunkCache.get(`${cx + dx},${cz + dz}`);
        if (!ch) continue;
        for (const tr of ch.trees) {
          const d2 = (tr.x - px) * (tr.x - px) + (tr.z - pz) * (tr.z - pz);
          if (d2 <= R2) nearTrees.push({ tr, d2 });
        }
        for (const rk of ch.rocks) {
          const d2 = (rk.x - px) * (rk.x - px) + (rk.z - pz) * (rk.z - pz);
          if (d2 <= R2) nearRocks.push({ rk, d2 });
        }
      }
    }

    nearTrees.sort((a, b) => a.d2 - b.d2);
    const tCount = Math.min(MAX_PINES, nearTrees.length);
    for (let i = 0; i < tCount; i++) {
      const tr = nearTrees[i].tr;
      place(pineMesh, i, [tr.x, tr.y, tr.z], tr.ry, [tr.sx, tr.sy, tr.sx]);
    }
    setPoolCount(pineMesh, tCount);
    // Keep nearby collision trees accurate
    activeTrees = nearTrees.slice(0, tCount).map(o => o.tr);

    nearRocks.sort((a, b) => a.d2 - b.d2);
    const rCount = Math.min(MAX_ROCKS, nearRocks.length);
    for (let i = 0; i < rCount; i++) {
      const rk = nearRocks[i].rk;
      place(rockMesh, i, [rk.x, rk.y, rk.z], rk.ry, rk.s);
    }
    setPoolCount(rockMesh, rCount);

    const nearLamps = [];
    for (let i = 0; i < allLamps.length; i++) {
      const lp = allLamps[i];
      const d2 = (lp.x - px) * (lp.x - px) + (lp.z - pz) * (lp.z - pz);
      if (d2 <= R2) nearLamps.push({ lp, d2 });
    }
    nearLamps.sort((a, b) => a.d2 - b.d2);
    const lCount = Math.min(MAX_LAMPS, nearLamps.length);
    for (let i = 0; i < lCount; i++) {
      const lp = nearLamps[i].lp;
      place(lampMesh, i, [lp.x, lp.y, lp.z], lp.ry, 1);
    }
    setPoolCount(lampMesh, lCount);
    world.nearLamps = nearLamps;
  }

  // Layer 1 particles: snow spray, wind flakes, husky frost breath (Surprise #2), snow tracks (Surprise #1)
  // Part 14: Night/day chimney smoke uses ONE solid sculpted carved woodblock plume per source (as in settlement-night.jpg),
  // NEVER blurry round dots!
  const spray = specks(isPhone ? 120 : 220, DAY.colour('snow').clone());
  const wind = specks(isPhone ? 60 : 110, DAY.colour('snow').clone());
  const breath = specks(18, DAY.colour('snow').clone());
  const tracks = makeSnowTracks(scene, DAY, isPhone ? 36 : 56);
  scene.add(spray, wind, breath);

  // Sculpted solid carved chimney plumes (1 instanced draw call, clean billowing teardrop silhouette leaning downwind!)
  const MAX_PLUMES = 12;
  const plumeGeo = turned([
    [0.01, 0.00], [0.16, 0.06], [0.22, 0.18], [0.38, 0.34],
    [0.58, 0.50], [0.76, 0.66], [0.80, 0.78], [0.68, 0.89],
    [0.42, 0.96], [0.01, 1.00],
  ], isPhone ? 10 : 14);
  {
    // Carve an organic billowing S-curve downwind bend directly into the sculpted plume geometry!
    const pos = plumeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x0 = pos.getX(i), y0 = pos.getY(i), z0 = pos.getZ(i);
      const wave = Math.sin(y0 * Math.PI * 2.2) * 0.11 * y0;
      const swell = 1.0 + 0.14 * Math.sin(y0 * Math.PI * 4.0) * smooth(0.18, 0.85, y0);
      pos.setXYZ(i, x0 * swell + wave, y0, z0 * swell + Math.pow(y0, 1.55) * 0.62);
    }
    plumeGeo.computeVertexNormals();
  }
  const plumeMat = new THREE.MeshBasicMaterial({ color: '#f4eedf', fog: true });
  const plumeInst = new THREE.InstancedMesh(plumeGeo, plumeMat, MAX_PLUMES);
  plumeInst.layers.set(1); // Crisp solid carved paper-white silhouette without heavy Sobel blotches!
  plumeInst.frustumCulled = false;
  plumeInst.count = 0;
  scene.add(plumeInst);
  const plumeM = new THREE.Matrix4(), plumeQ = new THREE.Quaternion(), plumeE = new THREE.Euler(0, 0, 0, 'YXZ');
  const plumeP = V(), plumeS = V();

  // Active mood state (strictly Day, Night, or Storm — never a mixture!)
  let currentMood = 'day';
  let useCloudDome = false;
  function applyMood(mood) {
    const key = MOOD_STYLES[mood] ? mood : 'day';
    currentMood = key;
    const st = MOOD_STYLES[key];
    world.style = st;
    world.mood = key;
    const skyKey = (key === 'day' && useCloudDome) ? 'clouds' : key;
    domes.day.visible = skyKey === 'day';
    domes.clouds.visible = skyKey === 'clouds';
    domes.night.visible = skyKey === 'night';
    domes.storm.visible = skyKey === 'storm';
    sun.intensity = st.light.sunI;
    hemi.intensity = st.light.hemi;
    scene.fog.color.copy(domes[skyKey].userData.hor);
    if (key === 'day') { scene.fog.near = useCloudDome ? 620 : 480; scene.fog.far = useCloudDome ? 1900 : 1750; }
    else { scene.fog.near = st.light.fog[0]; scene.fog.far = st.light.fog[1]; }
  }
  function setCloudDome(on) {
    if (useCloudDome === on) return;
    useCloudDome = on;
    applyMood(currentMood);
  }

  const sunTarget = V();
  let lastPoolX = -1e9, lastPoolZ = -1e9;

  const world = {
    get scene() { return inSantaHall ? santaHall.scene : (activeBunker ? bunkerInterior.scene : scene); },
    outdoorScene: scene,
    camera,
    style: DAY,
    mood: 'day',
    get sunDir() { return inSantaHall ? santaHall.sunDir : domes[(currentMood === 'day' && useCloudDome) ? 'clouds' : currentMood].userData.dir; },
    get inside() { return !!(activeBunker || inSantaHall); },
    get activeBunker() { return activeBunker; },
    get bunkerHostHeadY() { return bunkerInterior.hostHeadY; },
    get bunkerHosts() { return bunkerInterior.hosts; },
    get inSantaHall() { return inSantaHall; },
    santaHall,
    interiorPlayer,
    get trees() { return activeTrees; },
    allLamps,
    nearLamps: [],
    campSheds: landmarks.campSheds,
    people,
    town,
    finishUniforms: { wake: 0, frost: 0, breakFlash: 0, goldAmt: 0, frostGap: [0.5, 0.52] },
    applyMood,
    setCloudDome,
    enterBunker(resident) {
      inSantaHall = false;
      activeBunker = resident;
      bunkerInterior.setResident(resident);
      interiorPlayer.x = 0;
      interiorPlayer.z = 3.6;
      interiorPlayer.yaw = Math.PI;
    },
    exitBunker() {
      const was = activeBunker;
      activeBunker = null;
      return was;
    },
    enterSantaHall(fromStart = true) {
      activeBunker = null;
      inSantaHall = true;
      interiorPlayer.x = 0.0;
      interiorPlayer.z = HALL_LANDMARKS.doorwayZ;
      interiorPlayer.yaw = Math.PI;
      santaHall.resetTour(fromStart);
      applyMood('day');
    },
    exitSantaHall() {
      const was = inSantaHall;
      inSantaHall = false;
      return was;
    },
    nearHallDoor(player) {
      if (player.mode !== 'terrace') return false;
      // Front face of the middle drum at world (0, 325, 620 - 16.0) = (0, 325, 604)
      return Math.hypot(player.x - CLOUD_DECK.cityX, player.z - (CLOUD_DECK.cityZ - 16.5)) < 6.2;
    },
    nearMailbox(player) {
      if (player.mode === 'flying' || player.mode === 'terrace') return false;
      return Math.hypot(player.x - (PLACES.settlement.x + 6.8), player.z - (PLACES.settlement.z - 5.5)) < 6.5;
    },
    nearestBunker(player, maxDist = 13.5) {
      let best = null, bestD = maxDist;
      for (const r of RESIDENTS) {
        const d = Math.hypot(player.x - r.bunker.x, player.z - r.bunker.z);
        if (d < bestD) { bestD = d; best = r; }
      }
      return best;
    },
    prewarmAround(x, z) {
      queueChunksAround(x, z);
      while (chunkQueue.length > 0) stepStreamBudget();
      refreshPools(x, z);
      lastPoolX = x; lastPoolZ = z;
      poolDirty = false;
    },
    precompile(renderer) {
      const sv = skyLayer.group.visible, rv = reindeerTeam.team.visible, lv = launchFX.root.visible;
      skyLayer.group.visible = true;
      reindeerTeam.team.visible = true;
      launchFX.root.visible = true;
      renderer.compile(scene, camera);
      renderer.compile(santaHall.scene, camera);
      skyLayer.group.visible = sv;
      reindeerTeam.team.visible = rv;
      launchFX.root.visible = lv;
    },
    sync(player, t, reducedMotion = false, rules = null, dt = 1 / 60, launch = null, speaker = null) {
      updateGround(player.x, player.z);
      queueChunksAround(player.x, player.z);
      stepStreamBudget();
      if (poolDirty || Math.hypot(player.x - lastPoolX, player.z - lastPoolZ) > 22) {
        refreshPools(player.x, player.z);
        lastPoolX = player.x;
        lastPoolZ = player.z;
        poolDirty = false;
      }

      const isFlying = player.mode === 'flying';
      const isTerrace = player.mode === 'terrace';
      const highAlt = player.y > 165 || isTerrace;
      const aboveClouds = player.y >= CLOUD_DECK.topY - 4 || isTerrace;
      setCloudDome(aboveClouds && currentMood === 'day');

      // Keep ground, wall, settlement, and camp visible through cloud holes; hide tiny roadside clutter high up
      pineMesh.visible = !highAlt;
      lampMesh.visible = !highAlt;
      rockMesh.visible = !highAlt;
      if (smallFindsMesh) smallFindsMesh.visible = !highAlt;
      skyLayer.update(t, player.y > 105 || isFlying || isTerrace, player, dt);
      const stormClimb = isFlying && !aboveClouds && player.y >= CLOUD_DECK.bottomY - 30;
      windFX.update({ player, t, dt, reducedMotion, inside: world.inside, aboveClouds, stormClimb });

      // Fix #8: Track sky dome Y with player elevation so the bright horizon band stays cleanly at eye level across every ridge!
      const skyKey = (currentMood === 'day' && useCloudDome) ? 'clouds' : currentMood;
      const activeDome = domes[skyKey];
      activeDome.position.set(player.x, (isFlying || isTerrace) ? player.y * 0.82 : player.y + 4, player.z);
      activeDome.material.uniforms.time.value = t;
      wall.userData.sweep(t);
      wall.userData.setGateOpen(!!rules?.gateUnlocked && player.z > 820, dt);
      sleighRibbon.visible = !!rules?.gateUnlocked;
      riderPin.visible = !!rules?.santaGiftReceived;
      footPin.visible = !!rules?.santaGiftReceived;
      people.update(player, t, speaker);
      if (rules) {
        town.update(t, dt, rules);
        landmarks.updateCampLamps(campLitLamps(rules));
        // Part 12: Visible towed whole pine behind sleigh (corwin-2)
        const towP = rules.errands?.prog?.['corwin-2'];
        const showTow = !!(rules.errands?.active?.includes('corwin-2') && towP?.hitched && !towP?.delivered && player.mode === 'sleigh' && !highAlt);
        towedPine.visible = showTow;
        if (showTow) {
          towedPine.position.set(player.x, player.y, player.z);
          towedPine.rotation.set(player.pitch * 0.7, player.yaw, player.roll * 0.5, 'YXZ');
        }
        // Part 12: Visible rival depot husky team along the Long Run (corwin-3)
        const raceP = rules.errands?.prog?.['corwin-3'];
        const showRival = !!(rules.errands?.active?.includes('corwin-3') && raceP && !raceP.won && !highAlt);
        rivalTeam.group.visible = showRival;
        if (showRival) {
          const rz = raceP.rivalZ ?? 14;
          const rx = raceP.rivalX ?? (runX(rz) + 4.8);
          const ry = h(rx, rz);
          const rNextX = runX(rz + 5) + 4.4 * Math.cos((rz + 5) * 0.01);
          const rYaw = Math.atan2(rNextX - rx, 5);
          rivalTeam.group.position.set(rx, ry, rz);
          rivalTeam.group.rotation.set(0, rYaw, 0, 'YXZ');
          const stride = (raceP.rivalSpeed || 0) > 1 ? Math.sin(t * 15) * 0.14 : 0;
          for (let i = 0; i < rivalTeam.dogs.length; i++) {
            rivalTeam.dogs[i].position.y = 0.05 + Math.abs(Math.sin(t * 14 + i * 1.4)) * (stride ? 0.18 : 0);
          }
        }
      }
      if (inSantaHall) {
        world.finishUniforms.wake = 0;
        world.finishUniforms.frost = 0;
        world.finishUniforms.breakFlash = 0;
        world.finishUniforms.goldAmt = 0;
        santaHall.update(t, dt, reducedMotion);
        return;
      }
      if (activeBunker) {
        world.finishUniforms.wake = 0;
        world.finishUniforms.frost = 0;
        world.finishUniforms.breakFlash = 0;
        world.finishUniforms.goldAmt = 0;
        bunkerInterior.host.rotation.y = speaker ? 0.28 : Math.atan2(interiorPlayer.x - 0.35, interiorPlayer.z + 2.0);
        return;
      }

      // Part 5 & 6 woodcut finishing uniforms (all strictly 0 in normal valley play!)
      const fu = world.finishUniforms;
      fu.wake = launch ? launch.wake : 0;
      fu.frost = launch ? (reducedMotion ? launch.frostMelt : launch.frostAmt) : 0;
      fu.breakFlash = (launch && !reducedMotion) ? launch.breakFlash : 0;
      // 5th ink (gold leaf #e3ac3a): ONLY above the clouds, NEVER on ground, people, or buttons!
      fu.goldAmt = (aboveClouds && !world.inside) ? clamp(launch ? launch.wake : 1, 0, 1) : 0.0;
      // Beat 4 (SILENCE): if the camp ridge is inside the camera view, the last clear frosted gap subtly frames it!
      let gapX = 0.5, gapY = 0.52;
      if (launch && launch.silenceAmt > 0.05) {
        campProj.set(PLACES.camp.x, h(PLACES.camp.x, PLACES.camp.z) + 12, PLACES.camp.z).project(camera);
        if (campProj.z < 1 && Math.abs(campProj.x) < 0.78 && campProj.y > -0.72 && campProj.y < 0.78) {
          gapX = mix(0.5, clamp(campProj.x * 0.5 + 0.5, 0.24, 0.76), launch.silenceAmt);
          gapY = mix(0.52, clamp(campProj.y * 0.5 + 0.5, 0.28, 0.74), launch.silenceAmt);
        }
      }
      fu.frostGap[0] = gapX;
      fu.frostGap[1] = gapY;

      // Shadow frustum tightly follows player (within 22m)
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      sunTarget.set(player.x + fx * 3, player.y, player.z + fz * 3);
      sun.target.position.copy(sunTarget);
      sun.position.copy(sunTarget).addScaledVector(sunVec, shadowR * 3);

      // Update Part 5 Launch build-up 3D visual choreography
      const lfx = launchFX.update({ launch, player, camera, reindeerTeam, t, reducedMotion, sunVec });

      // Bend nearby pines with the live global wind (Part 7), launch wind (Beat 2-5), and Beat 6 ground blast!
      const wPines = windAt(player.x, player.y, player.z, reducedMotion ? 0 : t);
      const ambientLean = (!reducedMotion && !highAlt) ? (0.045 + wPines.gust * 0.085) * (currentMood === 'storm' ? 1.85 : 1.0) : 0;
      if (lfx.pineBend > 0.01 || lfx.blastRadius > 0.1 || ambientLean > 0.01) {
        pinesBent = true;
        const nBend = Math.min(activeTrees.length, isPhone ? 44 : 74);
        const wLenP = Math.hypot(wPines.vx, wPines.vz) || 1;
        const ambAxisX = wPines.vz / wLenP, ambAxisZ = -wPines.vx / wLenP;
        const wAxisX = fz, wAxisZ = -fx;
        for (let i = 0; i < nBend; i++) {
          const tr = activeTrees[i];
          const dP = Math.hypot(tr.x - player.x, tr.z - player.z);
          let tilt = ambientLean * (0.75 + 0.35 * Math.sin(t * 2.1 + tr.x * 0.08 + tr.z * 0.06));
          let axX = ambAxisX, axZ = ambAxisZ;
          const launchTilt = lfx.pineBend * clamp(1 - dP / 72, 0, 1);
          if (launchTilt > tilt) { tilt = launchTilt; axX = wAxisX; axZ = wAxisZ; }
          if (lfx.blastOrigin && lfx.blastRadius > 0.5) {
            const dx = tr.x - lfx.blastOrigin.x, dz = tr.z - lfx.blastOrigin.z;
            const dB = Math.hypot(dx, dz) || 1;
            const waveProx = clamp(1 - Math.abs(dB - lfx.blastRadius) / 14, 0, 1) * clamp(1 - dB / 56, 0, 1);
            if (waveProx > 0.05) {
              axX = dz / dB; axZ = -dx / dB;
              tilt = Math.max(tilt, waveProx * 1.05);
            }
          }
          bendAxis.set(axX, 0, axZ).normalize();
          bendQ.setFromAxisAngle(bendAxis, tilt);
          bendQ2.setFromAxisAngle(UP, tr.ry);
          bendQ.multiply(bendQ2);
          bendM.compose(bendP.set(tr.x, tr.y, tr.z), bendQ, bendS.set(tr.sx, tr.sy, tr.sx));
          for (const c of pineMesh.children) c.setMatrixAt(i, bendM);
        }
        for (const c of pineMesh.children) c.instanceMatrix.needsUpdate = true;
      } else if (pinesBent) {
        pinesBent = false;
        poolDirty = true;
      }

      // Move the 4 white PointLights to the nearest lamps/fire at Night and Storm (OFF in Day!)
      const warm = world.style.light.warm || 0;
      if (warm <= 0) {
        for (const l of lampLights) l.intensity = 0;
      } else {
        const candidates = [];
        // Settlement campfire & built settlement windows cast glowing bare-paper pools at night!
        const dFire = Math.hypot(PLACES.settlement.x - player.x, PLACES.settlement.z - player.z);
        if (dFire < 75) {
          candidates.push({ x: PLACES.settlement.x, y: h(PLACES.settlement.x, PLACES.settlement.z) + 1.8, z: PLACES.settlement.z, d: dFire - 32, boost: 1.55 });
          for (const b of town.builtEntries) {
            const db = Math.hypot(b.data.x - player.x, b.data.z - player.z);
            candidates.push({ x: b.data.x, y: h(b.data.x, b.data.z) + 2.6, z: b.data.z, d: db - 16, boost: 1.35 });
          }
        }
        // Sleigh lantern (ONLY casts light at the sleigh — skis have NO lantern!)
        const slx = player.mode === 'sleigh' ? player.x + fx * 1.7 : player.sleigh.x + Math.sin(player.sleigh.yaw) * 1.7;
        const slz = player.mode === 'sleigh' ? player.z + fz * 1.7 : player.sleigh.z + Math.cos(player.sleigh.yaw) * 1.7;
        const dSled = Math.hypot(slx - player.x, slz - player.z);
        if (dSled < 40) {
          candidates.push({ x: slx, y: h(slx, slz) + 1.15, z: slz, d: dSled - 8, boost: 1.05 });
        }
        // Nearest roadside lamp posts (prioritise lamps slightly ahead along the path!)
        for (let i = 0; i < Math.min(10, world.nearLamps.length); i++) {
          const lp = world.nearLamps[i].lp;
          const dx = lp.x - player.x, dz = lp.z - player.z;
          const aheadBias = (dx * fx + dz * fz) > -4 ? -6 : 6;
          candidates.push({ x: lp.x, y: lp.y + 2.25, z: lp.z, d: Math.sqrt(world.nearLamps[i].d2) + aheadBias, boost: 1.18 });
        }
        candidates.sort((a, b) => a.d - b.d);
        for (let i = 0; i < lampLights.length; i++) {
          const c = candidates[i];
          if (c) {
            lampLights[i].position.set(c.x, c.y, c.z);
            lampLights[i].intensity = (36 * c.boost) * warm / 60;
          } else {
            lampLights[i].intensity = 0;
          }
        }
      }

      // Position husky sleigh & dogs (hidden while flying, on terrace, in Beat 5/6, OR during close outdoor portrait speech!)
      const hideForPortrait = !!speaker && !world.inside;
      const anchor = player.mode === 'sleigh' ? player : player.sleigh;
      const showHuskyTeam = !isFlying && !isTerrace && !hideForPortrait;
      sledGroup.visible = showHuskyTeam && !lfx.hideSled;
      ropes.setVisible(showHuskyTeam && !lfx.hideSled && !(launch && launch.changeAmt > 0.02));
      if (showHuskyTeam) {
        sledGroup.position.set(anchor.x, anchor.y + 0.02, anchor.z);
        sledGroup.rotation.set(anchor.pitch, anchor.yaw, anchor.roll, 'YXZ');
      }

      const onSleigh = player.mode === 'sleigh';
      riderMusher.visible = onSleigh && !lfx.hideSled && !hideForPortrait;
      skierGroup.visible = player.mode === 'skis' && !hideForPortrait;
      footGroup.visible = (player.mode === 'foot' || isTerrace) && !hideForPortrait;

      // Reindeer sleigh: visible when flying, parked on Sky City terrace, waiting in the snow, OR printing in Beat 5/6!
      if (!lfx.overrideDeer) {
        const deerReady = !!(rules?.reindeerArrived || rules?.gateUnlocked);
        const showDeer = isFlying || isTerrace || deerReady;
        reindeerTeam.team.visible = showDeer;
        if (showDeer) {
          reindeerTeam.setPartsVisible(true, true);
          if (isFlying) {
            reindeerTeam.team.position.set(player.x, player.y, player.z);
            reindeerTeam.team.rotation.set(player.pitch, player.yaw, player.roll * 0.55, 'YXZ');
            reindeerTeam.setRiderVisible(true);
            reindeerTeam.update(t, player.speed, player.roll, true, null, null, player.riverBlend || 0);
          } else if (isTerrace) {
            reindeerTeam.team.position.set(CLOUD_DECK.cityX + 9.5, CLOUD_DECK.cityY + 0.12, CLOUD_DECK.cityZ - 17.2);
            reindeerTeam.team.rotation.set(0, -1.05, 0, 'YXZ');
            reindeerTeam.setRiderVisible(false);
            reindeerTeam.update(t, 0, 0, false);
          } else {
            const rs = CLOUD_DECK.reindeerSpot;
            reindeerTeam.team.position.set(rs.x, h(rs.x, rs.z) + 0.05, rs.z);
            reindeerTeam.team.rotation.set(0, 0.45, 0, 'YXZ');
            reindeerTeam.setRiderVisible(false);
            reindeerTeam.update(t, 0, 0, false);
          }
        }
      }

      const rxPlayer = Math.cos(player.yaw), rzPlayer = -Math.sin(player.yaw);
      const windCross = clamp((wPines.vx * rxPlayer + wPines.vz * rzPlayer) / 14, -1.2, 1.2);
      if (onSleigh) {
        // Part 2 & Part 5 Beat 1: Musher crouches deeply into jump hold or launch gathering; scarf obeys wind!
        const gatherCrouch = launch ? launch.gatherAmt : 0;
        riderMusher.position.y = 0.06 - (player.crouch || 0) * 0.16 - gatherCrouch * 0.24;
        riderMusher.rotation.z = -player.steerVisual * 0.16;
        riderMusher.rotation.x = clamp(player.speed / 36, 0, 1) * 0.14 + (player.crouch || 0) * 0.24 + gatherCrouch * 0.42;
        updateRiderScarf(t, player.speed + (launch ? launch.windAmt * 22 : 0), player.steerVisual, player.grounded ? 0 : 1, windCross);
      } else if (player.mode === 'skis') {
        const hbRoll = player.herringbone > 0 && player.speed < 5 ? Math.sin(player.herringbone) * 0.12 : 0;
        const tuckPitch = player.tucking ? 0.24 : 0;
        skierGroup.position.set(player.x, player.y + 0.02, player.z);
        skierGroup.rotation.set(player.pitch + tuckPitch, player.yaw, player.roll + hbRoll, 'YXZ');
        updateSkierScarf(t, player.speed, player.steerVisual, 0, windCross);
      } else if (player.mode === 'foot' || isTerrace) {
        const bob = player.grounded ? Math.abs(Math.sin(player.walkCycle)) * 0.07 * clamp(player.speed / 3, 0, 1) : 0;
        footGroup.position.set(player.x, player.y + bob, player.z);
        footGroup.rotation.set(0, player.yaw, Math.sin(player.walkCycle) * 0.05 * clamp(player.speed / 3, 0, 1), 'YXZ');
        updateFootScarf(t, player.speed + 2, player.steerVisual, 0, windCross);
      }

      // Update instanced 6-husky pack + dynamic harness ropes (taut during Gathering, slack in jumps!)
      dogPack.setVisible(showHuskyTeam && !(launch && launch.breakAmt > 0.01));
      if (showHuskyTeam && !(launch && launch.breakAmt > 0.01)) {
        dogPack.update(player.dogs, player, t, lfx.dogOpts);
        const afx = Math.sin(anchor.yaw), afz = Math.cos(anchor.yaw);
        const bowX = anchor.x + afx * 1.72, bowY = anchor.y + 0.52, bowZ = anchor.z + afz * 1.72;
        const tautGather = launch && launch.gatherAmt > 0.05;
        const slackDip = tautGather ? -0.02 : (onSleigh ? (player.ropeSlack || 0) : 0) * 0.36;
        const spine = [[bowX, bowY, bowZ]];
        for (let row = 0; row < 3; row++) {
          const dA = player.dogs.find(d => d.row === row && d.side === 1);
          const dB = player.dogs.find(d => d.row === row && d.side === -1);
          const mx = (dA.x + dB.x) * 0.5, mz = (dA.z + dB.z) * 0.5;
          const my = (dA.y + dB.y) * 0.5 + 0.56 - slackDip * (row === 1 ? 1.15 : 0.75);
          spine.push([mx, my, mz]);
          ropes.set(row, spine[row][0], spine[row][1], spine[row][2], mx, my, mz);
          const baseIdx = 3 + row * 2;
          ropes.set(baseIdx, spine[row][0], spine[row][1], spine[row][2], dA.x, dA.y + 0.66, dA.z);
          ropes.set(baseIdx + 1, spine[row][0], spine[row][1], spine[row][2], dB.x, dB.y + 0.66, dB.z);
        }
        ropes.commit();
      }

      // Snow spray (runners or ski edges + big bare-paper landing burst; hidden while flying/terrace)
      const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      const spFactor = (player.mode === 'foot' || isFlying || isTerrace) ? 0 : clamp((player.speed - 3) / 24, 0, 1.4);
      const driftBoost = clamp(Math.abs(player.lateralSpeed) / 5.0 + (player.mode === 'skis' ? Math.abs(player.steerVisual) * 0.8 : 0), 0, 1.3);
      const landAmt = player.landingBurst;
      spray.fill((i, n) => {
        const ag = (t * (1.5 + spFactor * 0.9) + (i / n) * 7.3 + hash(i, 1)) % 1;
        const k = hash(i, 3);
        const side = i % 2 ? 1 : -1;
        if (landAmt > 0.05 && i % 2 === 0) {
          // Part 2: Carved symmetrical fan of bare-paper snow bursting outward to both sides of the runners!
          const sideSign = i % 4 === 0 ? 1 : -1;
          const fanSpread = (0.45 + k * 0.55) * sideSign;
          const backSweep = -0.35 - k * 1.8;
          const outDist = (0.7 + ag * 5.2) * landAmt;
          const ex = player.x + rx * (fanSpread * outDist) + fx * (backSweep * ag * landAmt);
          const ez = player.z + rz * (fanSpread * outDist) + fz * (backSweep * ag * landAmt);
          return [ex, player.y + (1.7 + k * 1.6) * ag * landAmt - 1.5 * ag * ag, ez, 0.34 + ag * 1.15 * landAmt, 0.88 * landAmt * (1 - ag)];
        }
        if (!player.grounded || (spFactor < 0.05 && landAmt <= 0.05)) {
          return [player.x, player.y - 40, player.z, 0, 0];
        }
        const fromDogs = onSleigh && (i % 5 === 0);
        const baseDist = fromDogs ? (2.5 + k * 4.5) : (player.mode === 'skis' ? -0.4 : -1.15 + k * 0.9);
        const width = player.mode === 'skis' ? 0.16 : (fromDogs ? 0.55 : 0.38);
        const bx = player.x + fx * baseDist + rx * (side * width);
        const bz = player.z + fz * baseDist + rz * (side * width);
        const kickLat = (hash(i, 4) - 0.5) * 1.8 - player.lateralSpeed * 0.28 * ag;
        const up = (0.55 + k * 0.95 + driftBoost * 0.7) * spFactor;
        const back = (3.5 + k * 5.0) * spFactor;
        return [bx - fx * back * ag + rx * kickLat * ag, player.y + up * ag - 1.45 * ag * ag, bz - fz * back * ag + rz * kickLat * ag, 0.1 + ag * (0.45 + driftBoost * 0.3), 0.62 * clamp(spFactor, 0, 1) * (1 - ag)];
      });

      // Sparse 3D rushing snow crystals (Beat 1: hangs then falls UPWARDS; Storm: rushing; calm above clouds; off in reduced motion)
      const inStorm = currentMood === 'storm';
      const upSnow = launch && launch.upSnowAmt > 0.02;
      const showWind = !reducedMotion && !aboveClouds && (player.speed > 9 || inStorm || upSnow);
      wind.fill(i => {
        if (!showWind) return [player.x, player.y - 40, player.z, 0, 0];
        if (upSnow) {
          const rise = smooth(0.55, 1.10, launch.tEff || 0);
          const ahead = (hash(i, 4) - 0.3) * 26;
          const across = (hash(i, 1) - 0.5) * 24;
          const upY = (hash(i, 2) * 8.5 + (launch.ribbonTime || 0) * rise * 3.8) % 8.5;
          return [player.x + fx * ahead + rx * across, player.y + 0.25 + upY, player.z + fz * ahead + rz * across, 0.08 + hash(i, 5) * 0.07, 0.88 * launch.upSnowAmt];
        }
        const span = 34;
        const spd = inStorm ? Math.max(18, player.speed + 8) : (player.speed + 4);
        const ahead = 26 - ((t * (spd + hash(i, 3) * 6) + hash(i, 4) * span) % span);
        const across = (hash(i, 1) - 0.5) * 32;
        return [player.x + fx * ahead + rx * across, player.y + 0.5 + hash(i, 2) * 7.5, player.z + fz * ahead + rz * across, 0.035 + hash(i, 5) * 0.05, inStorm ? 0.85 : clamp((player.speed - 9) / 14, 0, 0.72)];
      });

      // Surprise #1: Snow runner & ski tracks carved gently behind the player
      tracks.update(player);

      // Surprise #2: Gentle frost breath puffs rising from the six huskies' muzzles when stopped in the cold
      const showBreath = !reducedMotion && showHuskyTeam && (player.mode === 'sleigh' ? player.speed : player.sleigh.speed) < 2.2;
      breath.fill(i => {
        if (!showBreath) return [player.x, player.y - 40, player.z, 0, 0];
        const dog = player.dogs[i % player.dogs.length];
        const a = (t * 0.65 + (i / 18) + dog.phase) % 1;
        const dfx = Math.sin(dog.yaw), dfz = Math.cos(dog.yaw);
        return [
          dog.x + dfx * (0.92 + a * 0.35),
          dog.y + 0.92 + a * 0.62,
          dog.z + dfz * (0.92 + a * 0.35),
          0.08 + a * 0.24,
          0.52 * (1 - a) * smooth(0, 0.18, a),
        ];
      });

      // Part 14: One solid carved woodblock teardrop plume per chimney obeying global windAt() (matching settlement-night.jpg)!
      const smokeSources = [
        ...town.chimneySources.map(s => ({ x: s.x, y: s.y - 0.1, z: s.z, rise: 7.4, width: 1.55 })),
        ...landmarks.chimneys.map(([cx, cz]) => ({ x: cx, y: h(cx, cz) + 13.7, z: cz, rise: 11.2, width: 2.1 })),
      ];
      const windYaw = Math.atan2(wPines.vx, wPines.vz);
      const lean = clamp(0.18 + wPines.speed * 0.025, 0.16, 0.55);
      const pCount = Math.min(MAX_PLUMES, smokeSources.length);
      plumeInst.count = highAlt ? 0 : pCount;
      if (!highAlt) {
        for (let i = 0; i < pCount; i++) {
          const src = smokeSources[i];
          const sway = reducedMotion ? 0 : Math.sin(t * 0.85 + i * 1.9) * 0.06;
          const pulse = reducedMotion ? 1.0 : (1.0 + Math.sin(t * 1.1 + i * 2.3) * 0.045);
          plumeP.set(src.x, src.y, src.z);
          plumeE.set(lean * 0.45 + sway * 0.5, windYaw + sway, 0, 'YXZ');
          plumeQ.setFromEuler(plumeE);
          plumeS.set(src.width * pulse, src.rise * pulse, src.width * (1.0 + lean * 0.45));
          plumeM.compose(plumeP, plumeQ, plumeS);
          plumeInst.setMatrixAt(i, plumeM);
        }
        plumeInst.instanceMatrix.needsUpdate = true;
      }
    },
  };

  // Prewarm initial start area around Low Pass immediately so first frame is full and crisp
  world.prewarmAround(0, 4);
  return world;
}
