// Part 7: Woodblock-print Wind & Cloud-Reaction visuals obeying game/js/wind.js.
// Ground: low snow-drift snakes, Kettle Lake crossing gusts, wind-streaming flags.
// Sky: families of 3-7 long tapering woodblock wind ribbons curling/splitting round clouds,
// 6 sweeping Wind River currents, curling cloud-top skim wakes, and paper-white hoof curls.
// Zero cubes, zero little white dashes, zero soft glows — pure flat ink & paper ribbons.

import {
  THREE, TAU, clamp, mix, smooth, hash,
} from '../../art-direction/js/kit.js';
import { h, PLACES, CLOUD_DECK } from './land.js';
import { WIND_RIVERS, SKY_CLOUDS, windAt, sampleRiver } from './wind.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Shared dynamic carved-ribbon pool: 3 vertices wide (dark carved ink border / flat paper or slate body / dark ink border).
function makeWoodblockRibbonPool(count, segs, { palette = 'mixed', layer = 0 } = {}) {
  const vpr = (segs + 1) * 3;
  const pos = new Float32Array(count * vpr * 3);
  const col = new Float32Array(count * vpr * 3);
  const idx = [];
  for (let r = 0; r < count; r++) {
    const base = r * vpr;
    let body;
    if (palette === 'paper') body = [1.0, 1.0, 1.0];
    else if (palette === 'goldRiver') body = (r % 5 === 0) ? [1.0, 0.90, 0.16] : (r % 2 === 0 ? [1.0, 1.0, 1.0] : [0.58, 0.58, 0.58]);
    else body = (r % 3 === 1) ? [0.58, 0.58, 0.58] : [1.0, 1.0, 1.0];
    const ink = [0.06, 0.06, 0.06];
    for (let i = 0; i <= segs; i++) {
      const vi = base + i * 3;
      col.set(ink, vi * 3);
      col.set(body, (vi + 1) * 3);
      col.set(ink, (vi + 2) * 3);
      if (i < segs) {
        const a = vi, b = vi + 3;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
        idx.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.layers.set(layer);
  return { mesh, geo, pos, count, segs, vpr };
}

// Write one curved tapered ribbon point triple into a pool
function writeRibbonSlice(pos, vi, wx, wy, wz, bx, by, bz) {
  pos[vi]     = wx - bx; pos[vi + 1] = wy - by; pos[vi + 2] = wz - bz;
  pos[vi + 3] = wx;      pos[vi + 4] = wy;      pos[vi + 5] = wz;
  pos[vi + 6] = wx + bx; pos[vi + 7] = wy + by; pos[vi + 8] = wz + bz;
}

// Sculpted paper-white curling wave scroll for cloud-top hoof kicks (zero cubes!)
function makeCurlGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(-0.35, 0);
  sh.quadraticCurveTo(-0.22, 0.34, 0.12, 0.36);
  sh.quadraticCurveTo(0.38, 0.34, 0.34, 0.14);
  sh.quadraticCurveTo(0.28, 0.02, 0.12, 0.10);
  sh.quadraticCurveTo(0.16, 0.22, 0.02, 0.22);
  sh.quadraticCurveTo(-0.14, 0.18, -0.35, 0);
  const g = new THREE.ShapeGeometry(sh, 8);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([1, 1, 1], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function createWindFX(scene, style, isPhone) {
  // ---- 1) GROUND: Low snakes of drifting snow running along the drifts (1 draw call!) ----
  const snakeCount = isPhone ? 10 : 16;
  const snakes = makeWoodblockRibbonPool(snakeCount, 12, { palette: 'mixed', layer: 1 });
  scene.add(snakes.mesh);

  // ---- 2) GROUND: Visible gust bands sweeping across Kettle Lake ice (1 draw call!) ----
  const lakeCount = isPhone ? 6 : 9;
  const lakeGusts = makeWoodblockRibbonPool(lakeCount, 10, { palette: 'paper', layer: 1 });
  scene.add(lakeGusts.mesh);

  // ---- 3) GROUND: Crisp wind-streaming pennants at Settlement & Kettle Lake pier (1 draw call!) ----
  const flagAnchors = [
    { x: PLACES.settlement.x - 5.5, z: PLACES.settlement.z + 6.5, hOff: 3.1, len: 1.85 },
    { x: PLACES.kettleLake.x + 48,  z: PLACES.kettleLake.z + 2.2, hOff: 2.5, len: 1.55 },
  ];
  const flags = makeWoodblockRibbonPool(flagAnchors.length, 8, { palette: 'mixed', layer: 0 });
  scene.add(flags.mesh);

  // ---- 4) SKY: Families of 3-7 long tapering woodblock wind ribbons swelling & splitting round clouds (1 draw call!) ----
  const skyRibbonCount = isPhone ? 16 : 26;
  const skyRibbons = makeWoodblockRibbonPool(skyRibbonCount, isPhone ? 14 : 20, { palette: 'mixed', layer: 0 });
  skyRibbons.mesh.visible = false;
  scene.add(skyRibbons.mesh);

  // ---- 5) SKY: 6 Wind Rivers — each drawn as a family of 4 sweeping carved currents (1 draw call!) ----
  const ribbonsPerRiver = isPhone ? 3 : 4;
  const riverRibbonCount = WIND_RIVERS.length * ribbonsPerRiver;
  const riverRibbons = makeWoodblockRibbonPool(riverRibbonCount, isPhone ? 24 : 34, { palette: 'goldRiver', layer: 0 });
  riverRibbons.mesh.visible = false;
  scene.add(riverRibbons.mesh);

  // ---- 6) SKY: Cloud-top skim wakes (2 curling scrolls behind the sleigh that slowly close, 1 draw call!) ----
  const wakeMax = 36;
  const wakeTrail = []; // ring of { x, y, z, rx, rz, age }
  const cloudWake = makeWoodblockRibbonPool(2, wakeMax - 1, { palette: 'paper', layer: 0 });
  cloudWake.mesh.visible = false;
  scene.add(cloudWake.mesh);

  // ---- 7) SKY: Paper-white hoof curls kicked up when skimming cloud tops (1 InstancedMesh = 1 draw call!) ----
  const curlCount = isPhone ? 18 : 28;
  const curlMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const hoofCurls = new THREE.InstancedMesh(makeCurlGeo(), curlMat, curlCount);
  hoofCurls.frustumCulled = false;
  hoofCurls.layers.set(0);
  hoofCurls.visible = false;
  scene.add(hoofCurls);

  const mTmp = new THREE.Matrix4(), qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  const pTmp = V(), sTmp = V();
  let wakeTimer = 0;

  return {
    update({ player, t, dt, reducedMotion, inside, aboveClouds, stormClimb }) {
      if (inside) {
        snakes.mesh.visible = false;
        lakeGusts.mesh.visible = false;
        flags.mesh.visible = false;
        skyRibbons.mesh.visible = false;
        riverRibbons.mesh.visible = false;
        cloudWake.mesh.visible = false;
        hoofCurls.visible = false;
        return;
      }

      const isFlying = player.mode === 'flying';
      const isTerrace = player.mode === 'terrace';
      const onGround = !isFlying && !isTerrace;
      const animT = reducedMotion ? 0 : t;

      // ---- GROUND WIND SNAKES, LAKE GUSTS, AND FLAGS ----
      snakes.mesh.visible = onGround;
      if (onGround) {
        const wHere = windAt(player.x, player.y, player.z, animT);
        const wLen = Math.hypot(wHere.vx, wHere.vz) || 1;
        const wxDir = wHere.vx / wLen, wzDir = wHere.vz / wLen;
        const wRightX = wzDir, wRightZ = -wxDir;
        const { pos, count, segs, vpr } = snakes;

        for (let r = 0; r < count; r++) {
          const base = r * vpr;
          const span = 54;
          const travel = ((animT * (wHere.speed * 0.95 + (r % 4) * 1.4) + hash(r, 71) * span) % span) - span * 0.45;
          const lat = (hash(r, 72) - 0.5) * 48;
          const snakeLen = 7.5 + hash(r, 73) * 8.5;
          const maxW = (0.14 + wHere.gust * 0.16) * (0.7 + hash(r, 74) * 0.5);

          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const along = travel + (u - 0.5) * snakeLen;
            const wiggle = Math.sin(u * Math.PI * 2.5 - animT * 3.4 + r * 1.7) * (0.55 + wHere.gust * 0.65);
            const sx = player.x + wxDir * along + wRightX * (lat + wiggle);
            const sz = player.z + wzDir * along + wRightZ * (lat + wiggle);
            const sy = h(sx, sz) + 0.14 + Math.sin(u * Math.PI) * 0.16;
            const wid = Math.pow(Math.sin(u * Math.PI), 0.7) * maxW;
            writeRibbonSlice(pos, (base + i * 3) * 3, sx, sy, sz, wRightX * wid, 0.04 * wid, wRightZ * wid);
          }
        }
        snakes.geo.attributes.position.needsUpdate = true;
      }

      // Kettle Lake visible gusts sweeping across the open ice before they reach you!
      const dLake = Math.hypot(player.x - PLACES.kettleLake.x, player.z - PLACES.kettleLake.z);
      const showLake = onGround && dLake < 280;
      lakeGusts.mesh.visible = showLake;
      if (showLake) {
        const wl = windAt(PLACES.kettleLake.x, 20, PLACES.kettleLake.z, animT);
        const wLen = Math.hypot(wl.vx, wl.vz) || 1;
        const wxDir = wl.vx / wLen, wzDir = wl.vz / wLen;
        const wRightX = wzDir, wRightZ = -wxDir;
        const { pos, count, segs, vpr } = lakeGusts;
        for (let r = 0; r < count; r++) {
          const base = r * vpr;
          const phase = ((animT * (14 + r * 1.2) + hash(r, 81) * 110) % 110) - 55;
          const across = (hash(r, 82) - 0.5) * 95;
          const len = 14 + hash(r, 83) * 14;
          const widBase = (0.35 + wl.gust * 0.45);
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const s = phase + (u - 0.5) * len;
            const curl = Math.sin(u * Math.PI * 2 + r) * 1.6;
            const lx = PLACES.kettleLake.x + wxDir * s + wRightX * (across + curl);
            const lz = PLACES.kettleLake.z + wzDir * s + wRightZ * (across + curl);
            const ly = h(lx, lz) + 0.16 + Math.sin(u * Math.PI) * 0.25;
            const wid = Math.pow(Math.sin(u * Math.PI), 0.65) * widBase;
            writeRibbonSlice(pos, (base + i * 3) * 3, lx, ly, lz, wRightX * wid, 0.06, wRightZ * wid);
          }
        }
        lakeGusts.geo.attributes.position.needsUpdate = true;
      }

      // Ground flags streaming cleanly along windAt()!
      flags.mesh.visible = onGround;
      if (onGround) {
        const { pos, segs, vpr } = flags;
        for (let f = 0; f < flagAnchors.length; f++) {
          const fa = flagAnchors[f];
          const fy = h(fa.x, fa.z) + fa.hOff;
          const wf = windAt(fa.x, fy, fa.z, animT);
          const wl = Math.hypot(wf.vx, wf.vz) || 1;
          const dx = wf.vx / wl, dz = wf.vz / wl;
          const rx = dz, rz = -dx;
          const base = f * vpr;
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const snap = Math.sin(u * 6.5 - animT * (4.5 + wf.speed * 0.4) + f) * 0.18 * u;
            const px = fa.x + dx * (u * fa.len) + rx * snap;
            const pz = fa.z + dz * (u * fa.len) + rz * snap;
            const py = fy - 0.08 * u * u + Math.sin(u * 4 - animT * 3) * 0.04 * u;
            const wid = 0.22 * (1 - u * 0.78);
            writeRibbonSlice(pos, (base + i * 3) * 3, px, py, pz, 0, wid, 0);
          }
        }
        flags.geo.attributes.position.needsUpdate = true;
      }

      // ---- SKY: LONG TAPERING WOODBLOCK RIBBONS (FAMILIES OF 3-7) + 6 WIND RIVERS ----
      const inSkyVis = isFlying || isTerrace || player.y > 110;
      skyRibbons.mesh.visible = inSkyVis;
      if (inSkyVis) {
        const wSky = windAt(player.x, player.y, player.z, animT);
        const wLen = Math.hypot(wSky.vx, wSky.vz) || 1;
        const wxDir = wSky.vx / wLen, wzDir = wSky.vz / wLen;
        const wRightX = wzDir, wRightZ = -wxDir;
        const { pos, count, segs, vpr } = skyRibbons;

        // Organize sky ribbons into natural woodblock families of 4-5 parallel curling ribbons!
        const famSize = isPhone ? 4 : 5;
        for (let r = 0; r < count; r++) {
          const fam = Math.floor(r / famSize);
          const idxInFam = r % famSize;
          const famOffset = (idxInFam - (famSize - 1) * 0.5);
          const base = r * vpr;

          const span = stormClimb ? 120 : 210;
          const flowSpd = stormClimb ? 64 : (wSky.speed * 1.15 + (player.inRiver ? 36 : 0));
          const progress = ((animT * flowSpd + hash(fam, 91) * span) % span) - span * 0.45;
          const famLat = (hash(fam, 92) - 0.5) * (stormClimb ? 70 : 195);
          const famAlt = stormClimb
            ? (hash(fam, 93) - 0.45) * 44
            : (hash(fam, 93) - 0.38) * 58;
          const ribLen = stormClimb ? 52 : (48 + hash(fam, 94) * 42);
          const ribW = (stormClimb ? 0.45 : 0.62) * (1 - Math.abs(famOffset) * 0.14);

          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const along = progress + (u - 0.5) * ribLen;
            // Swell & curl like Hokusai wind lines, and split gracefully around nearby clouds!
            const curl = Math.sin(u * Math.PI * 2.2 + fam * 1.9 + animT * 0.6) * (stormClimb ? 3.5 : 8.5);
            const vertCurl = Math.cos(u * Math.PI * 1.8 + fam + idxInFam * 0.35) * (stormClimb ? 2.2 : 5.2);
            let px = player.x + wxDir * along + wRightX * (famLat + famOffset * 3.2 + curl);
            let pz = player.z + wzDir * along + wRightZ * (famLat + famOffset * 3.2 + curl);
            let py = player.y + famAlt + famOffset * 1.9 + vertCurl;

            // Split smoothly around nearby monumental clouds!
            if (aboveClouds) {
              for (let ci = 0; ci < SKY_CLOUDS.length; ci++) {
                const cl = SKY_CLOUDS[ci];
                const cr = (cl.rx || cl.span * 0.5) + 14;
                const dx = px - cl.x, dz = pz - cl.z;
                const d = Math.hypot(dx, dz);
                if (d < cr && Math.abs(py - cl.y) < (cl.ry || cl.height) + 12) {
                  const push = (cr - d) * 0.65;
                  const sgn = idxInFam % 2 === 0 ? 1 : -1;
                  px += (dx / (d || 1)) * push + wRightX * sgn * push * 0.45;
                  pz += (dz / (d || 1)) * push + wRightZ * sgn * push * 0.45;
                  py += push * 0.25;
                }
              }
            }

            const wid = Math.pow(Math.sin(u * Math.PI), 0.72) * ribW * (0.75 + 0.45 * Math.sin(u * Math.PI * 3 + r));
            writeRibbonSlice(pos, (base + i * 3) * 3, px, py, pz, wRightX * wid * 0.35, wid, wRightZ * wid * 0.35);
          }
        }
        skyRibbons.geo.attributes.position.needsUpdate = true;
      }

      // ---- 6 GREAT LOOPING WIND RIVERS ABOVE THE CLOUDS ----
      const showRivers = aboveClouds && (isFlying || isTerrace);
      riverRibbons.mesh.visible = showRivers;
      if (showRivers) {
        const { pos, segs, vpr } = riverRibbons;
        let idxR = 0;
        for (let ri = 0; ri < WIND_RIVERS.length; ri++) {
          const rv = WIND_RIVERS[ri];
          const isPlayerIn = player.inRiver === rv.id;
          for (let lane = 0; lane < ribbonsPerRiver; lane++) {
            const base = (idxR++) * vpr;
            const angOff = (lane / ribbonsPerRiver) * TAU;
            const laneRad = 6.5 + (lane % 2) * 5.2;
            const sHead = (animT * 0.055 + lane * 0.24 + ri * 0.17) % 1;
            const arcFrac = isPlayerIn ? 0.56 : 0.46; // sweeping majestic half-loop currents!
            const ribW = isPlayerIn ? 1.55 : 1.15;

            for (let i = 0; i <= segs; i++) {
              const u = i / segs;
              const s = sHead + u * arcFrac;
              const pt = sampleRiver(rv, s);
              // Cross vector perpendicular to river tangent
              const sideX = pt.tz, sideZ = -pt.tx;
              const sl = Math.hypot(sideX, sideZ) || 1;
              const sx = sideX / sl, sz = sideZ / sl;
              const twist = angOff + u * Math.PI * 3.0 + animT * 0.7;
              const ox = Math.cos(twist) * laneRad;
              const oy = Math.sin(twist) * laneRad * 0.58;

              const wx = pt.x + sx * ox;
              const wy = pt.y + oy;
              const wz = pt.z + sz * ox;
              const wid = Math.pow(Math.sin(u * Math.PI), 0.65) * ribW;
              writeRibbonSlice(pos, (base + i * 3) * 3, wx, wy, wz, sx * wid * 0.4, wid * 0.92, sz * wid * 0.4);
            }
          }
        }
        riverRibbons.geo.attributes.position.needsUpdate = true;
      }

      // ---- CLOUD-TOP SKIMMING WAKE & PAPER-WHITE HOOF CURLS ----
      const skimming = isFlying && !!player.cloudSkim;
      if (skimming) {
        wakeTimer += dt;
        if (wakeTimer >= 0.055) {
          wakeTimer = 0;
          const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
          wakeTrail.unshift({ x: player.x, y: player.cloudTopY + 0.6, z: player.z, rx, rz, age: 0 });
          if (wakeTrail.length > wakeMax) wakeTrail.pop();
        }
      }
      for (let i = wakeTrail.length - 1; i >= 0; i--) {
        wakeTrail[i].age += dt;
        if (wakeTrail[i].age > 4.2) wakeTrail.splice(i, 1);
      }

      const showWake = isFlying && wakeTrail.length >= 2;
      cloudWake.mesh.visible = showWake;
      if (showWake) {
        const { pos, segs, vpr } = cloudWake;
        for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
          const sgn = sideIdx === 0 ? 1 : -1;
          const base = sideIdx * vpr;
          for (let i = 0; i <= segs; i++) {
            const pt = wakeTrail[Math.min(i, wakeTrail.length - 1)];
            const u = i / segs;
            const life = clamp(1 - pt.age / 4.2, 0, 1);
            // Wake curls outward then slowly closes back together as it ages!
            const spread = (1.6 + Math.sin(u * Math.PI * 0.85) * 4.8) * life;
            const curlUp = Math.sin(u * Math.PI) * 1.4 * life;
            const wx = pt.x + pt.rx * (sgn * spread);
            const wz = pt.z + pt.rz * (sgn * spread);
            const wy = pt.y + curlUp;
            const wid = Math.pow(Math.sin(u * Math.PI), 0.6) * 0.72 * life;
            writeRibbonSlice(pos, (base + i * 3) * 3, wx, wy, wz, pt.rx * wid * 0.5, wid, pt.rz * wid * 0.5);
          }
        }
        cloudWake.geo.attributes.position.needsUpdate = true;
      }

      // Hoof curls kicked up behind the 6 reindeer while skimming cloud tops!
      hoofCurls.visible = skimming && !reducedMotion;
      if (hoofCurls.visible) {
        const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
        const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
        for (let i = 0; i < curlCount; i++) {
          const age = (animT * 2.2 + hash(i, 101)) % 1;
          const pair = i % 3;
          const side = i % 2 === 0 ? 1 : -1;
          const forwardOff = 3.5 + pair * 2.2 - age * 7.5;
          const latOff = side * (0.65 + age * 2.6 + hash(i, 102) * 0.8);
          const wx = player.x + fx * forwardOff + rx * latOff;
          const wz = player.z + fz * forwardOff + rz * latOff;
          const wy = (player.cloudTopY || player.y - 1.5) + 0.35 + Math.sin(age * Math.PI) * 2.2;
          const sc = (0.75 + hash(i, 103) * 0.9) * Math.sin(age * Math.PI);
          eTmp.set(0, player.yaw + side * 0.5, age * 2.8 * side, 'YXZ');
          qTmp.setFromEuler(eTmp);
          mTmp.compose(pTmp.set(wx, wy, wz), qTmp, sTmp.set(sc, sc, sc));
          hoofCurls.setMatrixAt(i, mTmp);
        }
        hoofCurls.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
