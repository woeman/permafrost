// Part 5: All 6 woodblock-poster visual beats of the Hold-F Launch build-up.
// Zero cubes, zero soft glows/bloom, zero gradients: flat paper, glacier slate, carved ink, and intact red collars.
// Completely hidden during normal play (0 extra draw calls when launch is idle).

import {
  THREE, TAU, Kit, clamp, mix, smooth, hash, ex, ring, tube,
} from '../../art-direction/js/kit.js';
import { get } from '../../art-direction/js/models.js';
import { h, normalAt } from './land.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Create a crisp flat single-tone woodblock style proxy for Pass 1 (Slate) or Pass 2 (Slate+Ink, no Red).
function makePassStyle(baseStyle, pass) {
  const slateCol = new THREE.Color('#707070');
  const darkInk = new THREE.Color('#141214');
  return {
    ...baseStyle,
    colour(key) {
      if (pass === 'slate') return slateCol;
      // Pass 2 (Ink block): print everything except red (red stays dark ink until Pass 3 stamps crimson!)
      if (key === 'red' || key === 'redD' || key === 'furnace') return darkInk;
      return baseStyle.colour(key);
    },
  };
}

// Sculpted tapered angular shard/crystal geometry (zero cubes — extruded kite/triangle polygon!)
function makeCrystalShardGeo() {
  const g = ex(sh => {
    sh.moveTo(0, 0.42);
    sh.lineTo(0.18, 0.06);
    sh.lineTo(0.09, -0.36);
    sh.lineTo(-0.15, -0.18);
    sh.lineTo(-0.20, 0.14);
    sh.closePath();
  }, 0.025, { bevel: 0.008, n: 3 });
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([1, 1, 1], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Tapered sharp diamond cut-line geometry for streaming streaks and carved printer gouges.
function makeGougeGeo(len = 1.0, wid = 0.09) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -len * 0.5);
  sh.quadraticCurveTo(wid, 0, 0, len * 0.5);
  sh.quadraticCurveTo(-wid, 0, 0, -len * 0.5);
  const g = new THREE.ShapeGeometry(sh, 5);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([1, 1, 1], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Beat 1 (THE GATHERING) upward-rising snow motif: sleek rounded paper-white snow drop on TOP with a
// fine carved tail tapering DOWNWARD toward the snowfield — reads unmistakably as gravity reversing UPWARDS!
function makeUpSnowFlakeGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.78); // fine tail tip trailing below
  sh.quadraticCurveTo(0.022, -0.22, 0.078, 0.22);
  sh.quadraticCurveTo(0.095, 0.39, 0.0, 0.46); // crisp snow drop crest at top!
  sh.quadraticCurveTo(-0.095, 0.39, -0.078, 0.22);
  sh.quadraticCurveTo(-0.022, -0.22, 0, -0.78);
  const g = new THREE.ShapeGeometry(sh, 6);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = g.attributes.position.getY(i);
    const c = y > 0.04 ? 1.0 : 0.62;
    col.set([c, c, c], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Flat carved ink silhouette of a running husky/stag body lying in the XZ plane (y = 0, facing +Z).
function makeShadowBodyGeo() {
  const sh = new THREE.Shape();
  // Organic elongated running body + neck + head + stretched stride legs (drawn in XY, then rotated flat into XZ)
  sh.moveTo(0.0, 0.96);      // nose tip
  sh.quadraticCurveTo(0.14, 0.88, 0.15, 0.65);  // head/neck right
  sh.quadraticCurveTo(0.24, 0.48, 0.52, 0.68);  // outstretched front leg
  sh.lineTo(0.45, 0.50);
  sh.quadraticCurveTo(0.26, 0.34, 0.24, 0.05);  // flank
  sh.quadraticCurveTo(0.28, -0.30, 0.55, -0.70);// outstretched hind leg
  sh.lineTo(0.36, -0.78);
  sh.quadraticCurveTo(0.14, -0.45, 0.06, -0.58);// tail sweep
  sh.lineTo(0.0, -0.86);
  sh.lineTo(-0.08, -0.56);
  sh.quadraticCurveTo(-0.22, -0.46, -0.38, -0.76);
  sh.lineTo(-0.52, -0.66);
  sh.quadraticCurveTo(-0.26, -0.26, -0.23, 0.08);
  sh.quadraticCurveTo(-0.26, 0.36, -0.46, 0.58);
  sh.lineTo(-0.50, 0.72);
  sh.quadraticCurveTo(-0.20, 0.50, -0.14, 0.68);
  sh.quadraticCurveTo(-0.12, 0.88, 0.0, 0.96);
  const g = new THREE.ShapeGeometry(sh, 6);
  g.rotateX(Math.PI / 2); // XY -> XZ plane, +Y becomes +Z (forward)!
  return g;
}

// Dramatic flat carved ink BRANCHING REINDEER ANTLER RACK lying in XZ plane, growing right out of the shadow head!
function makeShadowAntlerGeo() {
  const geos = [];
  for (const s of [1, -1]) {
    const sh = new THREE.Shape();
    // Main sweeping antler beam curving outward and forward with 4 unmistakable forked tines!
    sh.moveTo(s * 0.04, 0.0);
    sh.quadraticCurveTo(s * 0.28, 0.18, s * 0.52, 0.46);
    // Tine 1 (brow tine forward)
    sh.lineTo(s * 0.34, 0.78);
    sh.lineTo(s * 0.46, 0.80);
    sh.lineTo(s * 0.60, 0.54);
    // Main beam continuing wide
    sh.quadraticCurveTo(s * 0.86, 0.68, s * 1.18, 0.96);
    // Tine 2 (upper forward fork)
    sh.lineTo(s * 1.02, 1.32);
    sh.lineTo(s * 1.16, 1.34);
    sh.lineTo(s * 1.30, 1.04);
    // Crown tip (Tine 3)
    sh.lineTo(s * 1.56, 1.24);
    sh.lineTo(s * 1.64, 1.12);
    sh.lineTo(s * 1.38, 0.90);
    // Tine 4 (outer back tine)
    sh.lineTo(s * 1.58, 0.72);
    sh.lineTo(s * 1.48, 0.62);
    sh.lineTo(s * 1.18, 0.78);
    // Underside of sweeping beam back to head
    sh.quadraticCurveTo(s * 0.78, 0.48, s * 0.42, 0.22);
    sh.quadraticCurveTo(s * 0.18, 0.04, s * 0.02, -0.08);
    sh.closePath();
    const g = new THREE.ShapeGeometry(sh, 5);
    g.rotateX(Math.PI / 2);
    geos.push(g);
  }
  // Merge left & right antler racks into one crisp BufferGeometry
  const posArr = [];
  const idxArr = [];
  let base = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) posArr.push(p.getX(i), p.getY(i), p.getZ(i));
    const idx = g.index;
    if (idx) {
      for (let i = 0; i < idx.count; i++) idxArr.push(idx.getX(i) + base);
    } else {
      for (let i = 0; i < p.count; i++) idxArr.push(i + base);
    }
    base += p.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  merged.setIndex(idxArr);
  merged.computeVertexNormals();
  return merged;
}

// Sculpted billowing carved ground snow-blast ring (Beat 6 THE BREAK).
function makeSnowBlastRingGeo(segs = 44) {
  const ringPts = 9;
  const pos = [];
  const col = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * TAU;
    const ca = Math.cos(a), sa = Math.sin(a);
    const wave = 1.0 + 0.14 * Math.sin(a * 7) + 0.08 * Math.cos(a * 13);
    const hWave = 1.0 + 0.28 * Math.sin(a * 5 + 0.6) + 0.16 * Math.sin(a * 11);
    for (let j = 0; j < ringPts; j++) {
      const v = j / (ringPts - 1); // 0 = inner snow edge, 0.55 = curled crest, 1 = outer snow edge
      const rad = (0.76 + v * 0.38) * wave;
      const y = Math.sin(v * Math.PI) * (0.28 + 0.22 * smooth(0.3, 0.8, v)) * hWave;
      pos.push(ca * rad, y, sa * rad);
      // Pure bare paper on the upper curl, crisp mid-slate under the inner wave curl!
      const shade = v < 0.28 ? 0.56 : 1.0;
      col.push(shade, shade, shade);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ringPts - 1; j++) {
      const a = i * ringPts + j;
      const b = (i + 1) * ringPts + j;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Dynamic merged mesh of N carved woodblock wind ribbons (3 vertices wide: ink edge / flat paper or slate body / ink edge).
function makeCarvedRibbonPool(count = 12, segs = 22) {
  const vertsPerRibbon = (segs + 1) * 3;
  const pos = new Float32Array(count * vertsPerRibbon * 3);
  const col = new Float32Array(count * vertsPerRibbon * 3);
  const idx = [];
  for (let r = 0; r < count; r++) {
    const base = r * vertsPerRibbon;
    const isPaper = r % 3 !== 1; // 2/3 bare paper, 1/3 rich slate (turns glacier blue as wake rises!)
    const bodyCol = isPaper ? [1.0, 1.0, 1.0] : [0.56, 0.56, 0.56];
    const inkCol = [0.06, 0.06, 0.06];
    for (let i = 0; i <= segs; i++) {
      const vi = base + i * 3;
      col.set(inkCol, vi * 3);
      col.set(bodyCol, (vi + 1) * 3);
      col.set(inkCol, (vi + 2) * 3);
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
  mesh.layers.set(0); // Layer 0 so edgeM prints crisp carved outlines around every ribbon!
  return { mesh, geo, pos, count, segs, vertsPerRibbon };
}

// Sculpted upright swirling Ring of Wind for Beat 5 (THE CHANGE) — sleek open calligraphic arcs so animals shine through!
function makeWindRingMesh() {
  const pool = makeCarvedRibbonPool(6, 20);
  const { pos, segs, vertsPerRibbon } = pool;
  for (let r = 0; r < 6; r++) {
    const base = r * vertsPerRibbon;
    const radBase = 2.65 + (r % 3) * 0.42;
    const startAng = (r / 6) * TAU;
    const arcSpan = 2.45 + (r % 2) * 0.65;
    const zOff = ((r % 3) - 1) * 0.22;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = startAng + u * arcSpan;
      const rad = radBase + Math.sin(u * Math.PI * 2 + r) * 0.20;
      const w = Math.pow(Math.sin(u * Math.PI), 0.78) * (0.12 + (r % 2) * 0.06);
      const cx = Math.cos(a) * rad;
      const cy = Math.sin(a) * rad + 1.75;
      const cz = zOff + Math.sin(u * Math.PI * 3 + r) * 0.18;
      const nx = Math.cos(a), ny = Math.sin(a);
      const vi = (base + i * 3) * 3;
      pos[vi]     = cx - nx * w; pos[vi + 1] = cy - ny * w; pos[vi + 2] = cz;
      pos[vi + 3] = cx;          pos[vi + 4] = cy;          pos[vi + 5] = cz + 0.025;
      pos[vi + 6] = cx + nx * w; pos[vi + 7] = cy + ny * w; pos[vi + 8] = cz;
    }
  }
  pool.geo.attributes.position.needsUpdate = true;
  pool.geo.computeVertexNormals();
  return pool.mesh;
}

export function createLaunchFX(scene, style, isPhone, lod) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // 1) Beat 1 (THE GATHERING): Crisp ink-edged snow teardrops lifting UPWARDS off the snowfield!
  const upSnowCount = isPhone ? 36 : 56;
  const upSnowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const upSnowMesh = new THREE.InstancedMesh(makeUpSnowFlakeGeo(), upSnowMat, upSnowCount);
  upSnowMesh.frustumCulled = false;
  upSnowMesh.layers.set(0); // Layer 0 gives every lifting snow teardrop a razor-sharp woodcut ink outline!
  root.add(upSnowMesh);

  // 2) Beats 2-4 & 6: 8 clean sweeping carved woodblock wind ribbons (1 draw call!)
  const ribbonPool = makeCarvedRibbonPool(isPhone ? 6 : 8, isPhone ? 18 : 24);
  root.add(ribbonPool.mesh);

  // 3) Beat 3-4: Streaming snow cut lines shooting straight at the camera (suppressed in reduced motion!)
  const streakCount = isPhone ? 20 : 28;
  const streakMesh = new THREE.InstancedMesh(makeGougeGeo(0.9, 0.020), upSnowMat, streakCount);
  streakMesh.frustumCulled = false;
  streakMesh.layers.set(0);
  root.add(streakMesh);

  // 4) Beats 3-4 (THE WONDER): Flat carved ink husky shadows + growing branching ANTLER shadows on the snow!
  const shadowInkMat = new THREE.MeshBasicMaterial({ color: '#100e10', side: THREE.DoubleSide });
  const bodyShadowMesh = new THREE.InstancedMesh(makeShadowBodyGeo(), shadowInkMat, 6);
  bodyShadowMesh.frustumCulled = false;
  bodyShadowMesh.layers.set(1); // Flat solid ink on snow without double outline bloat
  const antlerShadowMesh = new THREE.InstancedMesh(makeShadowAntlerGeo(), shadowInkMat, 6);
  antlerShadowMesh.frustumCulled = false;
  antlerShadowMesh.layers.set(1);
  root.add(bodyShadowMesh, antlerShadowMesh);

  // 5) Beat 5 (THE CHANGE): Ring of Wind + Carved Printer Gouges + Intact Red Collars + Slate/Ink Print Passes!
  const changeGroup = new THREE.Group();
  changeGroup.visible = false;
  root.add(changeGroup);

  const windRing = makeWindRingMesh();
  changeGroup.add(windRing);

  const printLineCount = isPhone ? 56 : 84;
  const printLineMat = new THREE.MeshBasicMaterial({ color: '#111011', side: THREE.DoubleSide });
  const printLineMesh = new THREE.InstancedMesh(makeGougeGeo(1.0, 0.065), printLineMat, printLineCount);
  printLineMesh.frustumCulled = false;
  printLineMesh.layers.set(0);
  changeGroup.add(printLineMesh);

  // Intact red collars carried directly across the transformation (recorded in red.js: husky/reindeer collars)
  const collarGeo = ring(0.20, 0.036, 14);
  const redCol = style.colour('red');
  const collarMat = new THREE.MeshBasicMaterial({ color: redCol, side: THREE.DoubleSide });
  const collarMesh = new THREE.InstancedMesh(collarGeo, collarMat, 6);
  collarMesh.frustumCulled = false;
  collarMesh.layers.set(0);
  changeGroup.add(collarMesh);

  // Pass 1 (SLATE BLOCK) & Pass 2 (INK BLOCK) instanced reindeer & sleighs
  const slateStyle = makePassStyle(style, 'slate');
  const inkStyle = makePassStyle(style, 'ink');
  const deerSlate = get('deer', 'lo').build(slateStyle, { count: 6, shadow: false });
  const deerInk = get('deer', 'lo').build(inkStyle, { count: 6, shadow: false });
  const sledSlate = get('sleigh', 'lo').build(slateStyle, { shadow: false });
  const sledInk = get('sleigh', 'lo').build(inkStyle, { shadow: false });
  changeGroup.add(deerSlate, deerInk, sledSlate, sledInk);

  // 6) Beat 6 (THE BREAK): Shattering paper shards past camera + Ground Snow Blast Ring
  const shardCount = isPhone ? 24 : 36;
  const shardMesh = new THREE.InstancedMesh(makeCrystalShardGeo(), upSnowMat, shardCount);
  shardMesh.frustumCulled = false;
  shardMesh.layers.set(0);
  root.add(shardMesh);

  const blastMesh = new THREE.Mesh(makeSnowBlastRingGeo(isPhone ? 32 : 44), style.material('solid'));
  blastMesh.frustumCulled = false;
  blastMesh.layers.set(0);
  blastMesh.visible = false;
  root.add(blastMesh);

  // Reusable scratch objects (zero per-frame allocations!)
  const mTmp = new THREE.Matrix4(), qTmp = new THREE.Quaternion(), qNorm = new THREE.Quaternion();
  const eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  const pTmp = V(), sTmp = V(), nTmp = V(), dirTmp = V(), camRight = V(), camUp = V(), camFwd = V();
  const sZero = V(0, 0, 0), sOne = V(1, 1, 1);
  const mZero = new THREE.Matrix4().compose(V(0, -500, 0), new THREE.Quaternion(), sZero);

  function setGroupInst(group, idx, mat) {
    for (const c of group.children) c.setMatrixAt(idx, mat);
  }
  function commitGroupInst(group) {
    for (const c of group.children) c.instanceMatrix.needsUpdate = true;
  }

  // Helper returning per-pair transformation progress k in [0, 1]:
  // Front pair (row 2, slots 4 & 5) transforms FIRST; middle (row 1, 2 & 3) second; rear (row 0, 0 & 1) third; sleigh LAST!
  function pairProgress(changeAmt, row) {
    const start = (2 - row) * 0.22; // row 2: 0.00, row 1: 0.22, row 0: 0.44
    return clamp((changeAmt - start) / 0.36, 0, 1);
  }

  return {
    root,
    update({ launch, player, camera, reindeerTeam, t, reducedMotion, sunVec }) {
      const active = !!launch && (launch.phase === 'charging' || launch.phase === 'committed' || launch.phase === 'unwinding' || launch.charge > 0.002);
      root.visible = active;
      if (!active) {
        return {
          dogOpts: null,
          hideSled: false,
          overrideDeer: false,
          pineBend: 0,
          blastOrigin: null,
          blastRadius: 0,
        };
      }

      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      const tEff = launch.tEff || 0;
      const rTime = launch.ribbonTime || 0;

      // Extract live camera basis for screen-facing streaks & shattering paper shards
      camera.matrixWorld.extractBasis(camRight, camUp, dirTmp);
      camFwd.copy(dirTmp).negate();

      // ---- BEAT 1 (0.25..1.2 s): UPWARD-RISING CARVED WOODBLOCK SNOW FLAKES ----
      const showUpSnow = launch.upSnowAmt > 0.02 && !reducedMotion;
      upSnowMesh.visible = showUpSnow;
      if (showUpSnow) {
        // First 0.25..0.55 s: snow hangs suspended in stillness; 0.55..1.20 s: lifts UPWARDS off the snow!
        const riseProgress = smooth(0.48, 1.08, tEff);
        const riseRate = riseProgress * 4.8;
        for (let i = 0; i < upSnowCount; i++) {
          // Compose across the whole foreground/midground framing both sides of the crouched team without cluttering faces!
          const side = (i % 2 === 0 ? 1 : -1);
          const latDist = 1.65 + Math.pow(hash(i, 12), 0.75) * 14.0;
          const fwdDist = -2.0 + hash(i, 13) * 20.0;
          const x = player.x + rx * side * latDist + fx * fwdDist;
          const z = player.z + rz * side * latDist + fz * fwdDist;
          const groundY = h(x, z);
          const cycle = (hash(i, 14) * 6.8 + rTime * riseRate) % 6.8;
          const y = groundY + 0.35 + cycle;
          // Hang round at 0.35 s, stretch into sleek upward lifting teardrops by 0.9 s!
          const stretchY = mix(0.42, 1.48, riseProgress) * (0.78 + hash(i, 16) * 0.58);
          const scX = (0.68 + hash(i, 15) * 0.56) * smooth(0.02, 0.28, launch.upSnowAmt);
          eTmp.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), (hash(i, 17) - 0.5) * 0.06, 'YXZ');
          qTmp.setFromEuler(eTmp);
          mTmp.compose(pTmp.set(x, y, z), qTmp, sTmp.set(scX, scX * stretchY, scX));
          upSnowMesh.setMatrixAt(i, mTmp);
        }
        upSnowMesh.instanceMatrix.needsUpdate = true;
      }

      // ---- BEAT 2-4 & 6: GRACEFUL CARVED SPIRALLING WIND RIBBONS (yield cleanly to Ring of Wind in Beat 5!) ----
      const ribbonFade = launch.windAmt * (1 - smooth(0.0, 0.22, launch.changeAmt) * (1 - smooth(0.0, 0.12, launch.breakAmt)));
      const showRibbons = ribbonFade > 0.02;
      ribbonPool.mesh.visible = showRibbons;
      if (showRibbons) {
        const { pos, count, segs, vertsPerRibbon } = ribbonPool;
        const spiralTight = smooth(1.25, 2.9, tEff);
        const shadowClear = launch.antlerShadowAmt * (1 - launch.changeAmt);
        const isBreak = launch.breakAmt > 0.01;
        const speedWave = rTime * 4.0;
        for (let r = 0; r < count; r++) {
          const base = r * vertsPerRibbon;
          const laneAngle = (r / count) * TAU + 0.45;
          const laneZEnd = 10.5 + (r % 4) * 2.2;
          const ribWidth = (0.16 + (r % 3) * 0.06) * smooth(0.0, 0.25, ribbonFade);
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const zLocal = isBreak
              ? mix(-16.0, 4.5, u)
              : mix(-14.0, laneZEnd, u) + Math.sin(speedWave + r) * 0.9;
            // During Beat 3-4, arch all ribbons cleanly overhead & around the flanks so the sled + antler shadows stay 100% unobstructed!
            const coneRad = isBreak
              ? mix(3.8, 1.4, u)
              : mix(6.0, mix(3.0, 2.3, spiralTight) + shadowClear * 2.2, smooth(0.0, 0.92, u));
            const rawTwist = laneAngle + u * (isBreak ? 0.85 : mix(1.6, 3.1, spiralTight)) + rTime * (isBreak ? 0.5 : 1.55);
            const lx = Math.cos(rawTwist) * coneRad;
            const sinT = Math.sin(rawTwist);
            const archY = shadowClear > 0.05 ? Math.abs(sinT) * coneRad * 0.55 + 2.8 : sinT * coneRad * 0.48 + 2.15;
            const ly = Math.max(0.55 + shadowClear * 2.2, archY + (isBreak ? (u - 1) * 4.5 : 0));

            const wx = player.x + fx * zLocal + rx * lx;
            const wz = player.z + fz * zLocal + rz * lx;
            const wy = isBreak ? (player.y + ly - (1 - u) * 5.2) : (Math.max(h(wx, wz) + 0.55 + shadowClear * 1.9, player.y + ly));

            const taper = Math.pow(Math.sin(u * Math.PI), 0.78) * ribWidth;
            const bx = -Math.sin(rawTwist) * rx * taper;
            const by = Math.cos(rawTwist) * taper * 0.72;
            const bz = -Math.sin(rawTwist) * rz * taper;

            const vi = (base + i * 3) * 3;
            pos[vi]     = wx - bx; pos[vi + 1] = wy - by; pos[vi + 2] = wz - bz;
            pos[vi + 3] = wx;      pos[vi + 4] = wy;      pos[vi + 5] = wz;
            pos[vi + 6] = wx + bx; pos[vi + 7] = wy + by; pos[vi + 8] = wz + bz;
          }
        }
        ribbonPool.geo.attributes.position.needsUpdate = true;
      }

      // ---- BEAT 3-4: STREAMING SNOW CUT LINES AT CAMERA (0 IN REDUCED MOTION) ----
      const showStreaks = !reducedMotion && launch.frostAmt > 0.08 && launch.changeAmt < 0.15;
      streakMesh.visible = showStreaks;
      if (showStreaks) {
        const fade = smooth(0.08, 0.30, launch.frostAmt) * (1 - smooth(0.0, 0.15, launch.changeAmt));
        for (let i = 0; i < streakCount; i++) {
          const ang = (i / streakCount) * TAU + hash(i, 31) * 0.22;
          const depthCycle = (rTime * (2.4 + hash(i, 32) * 1.2) + hash(i, 33)) % 1;
          const zCam = mix(11.0, 1.35, depthCycle);
          const rad = mix(1.35, 3.8, depthCycle) * (0.82 + hash(i, 34) * 0.42);
          pTmp.copy(camera.position)
            .addScaledVector(camFwd, zCam)
            .addScaledVector(camRight, Math.cos(ang) * rad * 1.35)
            .addScaledVector(camUp, Math.sin(ang) * rad * 0.85);
          dirTmp.set(0, 0, 0)
            .addScaledVector(camRight, Math.cos(ang) * 0.85)
            .addScaledVector(camUp, Math.sin(ang) * 0.55)
            .addScaledVector(camFwd, -1.6)
            .normalize();
          qTmp.setFromUnitVectors(UP, dirTmp);
          const len = (1.0 + depthCycle * 1.8) * fade;
          mTmp.compose(pTmp, qTmp, sTmp.set(0.8 * fade, len, 0.8 * fade));
          streakMesh.setMatrixAt(i, mTmp);
        }
        streakMesh.instanceMatrix.needsUpdate = true;
      }

      // ---- BEAT 3-4 (THE WONDER): HUGE CRISP ANTLERED SHADOWS ON OPEN SNOW BESIDE UNCHANGED HUSKIES ----
      const showShadows = launch.antlerShadowAmt > 0.01 && launch.breakAmt < 0.01;
      bodyShadowMesh.visible = showShadows;
      antlerShadowMesh.visible = showShadows;
      if (showShadows) {
        // Cast bold long low-sun shadows onto the wide-open snow clearly visible beside the team!
        const sLen = Math.hypot(-sunVec.x, -sunVec.z) || 1;
        const shX = (-sunVec.x / sLen);
        const shZ = (-sunVec.z / sLen);
        const grow = smooth(0.0, 0.82, launch.antlerShadowAmt);
        const fadeOut = 1 - smooth(0.0, 0.25, launch.changeAmt);
        for (let i = 0; i < player.dogs.length; i++) {
          const d = player.dogs[i];
          // Spread shadows clearly across the bright snowfield beside the team so each branching antler rack reads cleanly!
          const rowSpread = 2.45 + (d.side > 0 ? 1.85 : 0.0);
          const zShift = (d.side > 0 ? 0.35 : -0.35);
          const sx = d.x + shX * rowSpread + fx * zShift;
          const sz = d.z + shZ * rowSpread + fz * zShift;
          const sy = h(sx, sz) + 0.11;
          const [nx0, ny0, nz0] = normalAt(sx, sz, 0.5);
          nTmp.set(nx0, ny0, nz0).normalize();
          qNorm.setFromUnitVectors(UP, nTmp);
          qTmp.setFromAxisAngle(UP, d.yaw + 0.16);
          qNorm.multiply(qTmp);

          const bodyScale = (1.15 + 0.12 * grow) * fadeOut;
          mTmp.compose(pTmp.set(sx, sy, sz), qNorm, sTmp.set(bodyScale, 1, bodyScale * 1.15));
          bodyShadowMesh.setMatrixAt(i, mTmp);

          // Dramatic multi-tined reindeer antlers unfurling right out of each husky shadow's head!
          const dfx = Math.sin(d.yaw + 0.16), dfz = Math.cos(d.yaw + 0.16);
          const ax = sx + dfx * (1.02 * bodyScale);
          const az = sz + dfz * (1.02 * bodyScale);
          const ay = h(ax, az) + 0.12;
          const antScale = 1.55 * grow * fadeOut;
          mTmp.compose(pTmp.set(ax, ay, az), qNorm, sTmp.set(antScale, 1, antScale));
          antlerShadowMesh.setMatrixAt(i, mTmp);
        }
        bodyShadowMesh.instanceMatrix.needsUpdate = true;
        antlerShadowMesh.instanceMatrix.needsUpdate = true;
      }

      // ---- BEAT 5 (4.0..4.7 s): THE CHANGE — RING OF WIND + THREE-PASS WOODBLOCK PRINTER ----
      const inChange = launch.changeAmt > 0.001 && launch.breakAmt < 0.001;
      const inBreak = launch.breakAmt >= 0.001;
      changeGroup.visible = inChange;

      const hideHuskySlots = [false, false, false, false, false, false];
      const huskyLeapY = [0, 0, 0, 0, 0, 0];
      const huskyLeapPitch = [0, 0, 0, 0, 0, 0];
      const deerPass3Mask = [false, false, false, false, false, false];
      const deerLeapY = [0, 0, 0, 0, 0, 0];
      let hideSled = inBreak;
      let showPass3Sled = inBreak;

      if (inChange) {
        const ch = launch.changeAmt;
        // Anchor changeGroup cleanly to the sleigh's world frame!
        changeGroup.position.set(player.x, player.y, player.z);
        changeGroup.rotation.set(player.pitch, player.yaw, player.roll * 0.4, 'YXZ');

        // Ring of Wind sweeps front-to-back from z = +10.2 m (front leaders) down to z = -1.6 m (sleigh)!
        const ringZ = mix(10.2, -1.6, ch);
        windRing.position.set(0, 0.25, ringZ);
        windRing.rotation.z = ch * TAU * 1.4;
        const ringScale = 0.92 + 0.18 * Math.sin(ch * Math.PI);
        windRing.scale.set(ringScale, ringScale, 1);

        let lineIdx = 0;
        let slateCount = 0;
        let inkCount = 0;
        let collarCount = 0;

        // Transform the 6 dogs in pairs: front (row 2) -> middle (row 1) -> rear (row 0)!
        for (let i = 0; i < 6; i++) {
          const row = Math.floor(i / 2); // 0=rear, 1=mid, 2=front (matches deerSlots & dogs ordering!)
          const side = i % 2 === 0 ? 1 : -1;
          const k = pairProgress(ch, row);
          const slot = reindeerTeam.deerSlots[i];
          const leapArc = Math.sin(clamp(k * 1.25, 0, 1) * Math.PI) * 1.95;

          if (k < 0.10) {
            // Approaching & leaping UP into the Ring of Wind as a husky!
            huskyLeapY[i] = Math.sin(clamp((ch - Math.max(0, (2 - row) * 0.22 - 0.12)) / 0.22, 0, 1) * Math.PI * 0.5) * 1.15;
            huskyLeapPitch[i] = -huskyLeapY[i] * 0.26;
          } else if (k < 0.42) {
            // STAGE A: At the wind ring, the dog BREAKS into carved horizontal/contour woodcut lines
            // that stretch upward & rearrange into the reindeer outline — keeping its intact RED COLLAR!
            hideHuskySlots[i] = true;
            const u = (k - 0.10) / 0.32;
            const yBase = 0.2 + leapArc;
            // Intact crimson collar leaping right through the stretched ink lines!
            eTmp.set(-0.75, 0, 0, 'YXZ');
            qTmp.setFromEuler(eTmp);
            const colSc = mix(0.62, 1.08, u);
            mTmp.compose(pTmp.set(slot.ox, yBase + mix(0.82, 1.34, u), slot.oz + mix(0.38, 0.66, u)), qTmp, sTmp.set(colSc, colSc, colSc));
            collarMesh.setMatrixAt(collarCount++, mTmp);

            // 11 carved ink gouge lines per animal stretching from husky silhouette to tall antlered silhouette!
            for (let g = 0; g < 11 && lineIdx < printLineCount; g++, lineIdx++) {
              const gu = g / 10;
              const isAntler = g >= 8;
              const lx = slot.ox + (isAntler ? (g === 8 ? -0.34 : g === 9 ? 0.34 : 0) * u : (hash(i * 13 + g, 41) - 0.5) * mix(0.32, 0.56, u));
              const ly = yBase + mix(0.45 + gu * 0.65, isAntler ? 2.15 + (g - 8) * 0.28 : 0.72 + gu * 1.15, u);
              const lz = slot.oz + (hash(i * 13 + g, 42) - 0.5) * mix(0.85, 1.55, u) + (isAntler ? 0.75 : 0);
              const tilt = isAntler ? (g === 8 ? 0.45 : -0.45) : (Math.PI / 2 + (hash(g, 43) - 0.5) * 0.28);
              eTmp.set(0, 0, tilt, 'YXZ');
              qTmp.setFromEuler(eTmp);
              const len = mix(0.75, 1.65, Math.sin(u * Math.PI)) * (isAntler ? 0.95 : 1.15);
              mTmp.compose(pTmp.set(lx, ly, lz), qTmp, sTmp.set(1.1, len, 1.1));
              printLineMesh.setMatrixAt(lineIdx, mTmp);
            }
          } else if (k < 0.66) {
            // PASS 1 — SLATE BLOCK: reindeer prints first in flat glacier slate with crisp registration offset!
            hideHuskySlots[i] = true;
            const u = (k - 0.42) / 0.24;
            const slipX = side * mix(0.28, 0.08, u);
            const slipY = mix(0.12, 0.02, u);
            eTmp.set(-0.22 * (1 - u), 0, 0, 'YXZ');
            qTmp.setFromEuler(eTmp);
            mTmp.compose(pTmp.set(slot.ox + slipX, leapArc + slipY, slot.oz), qTmp, sOne);
            setGroupInst(deerSlate, slateCount++, mTmp);
            // Keep a few trailing carved ink registration lines around it
            for (let g = 0; g < 4 && lineIdx < printLineCount; g++, lineIdx++) {
              eTmp.set(0, 0, Math.PI / 2, 'YXZ');
              qTmp.setFromEuler(eTmp);
              mTmp.compose(pTmp.set(slot.ox, leapArc + 0.8 + g * 0.45, slot.oz + (g - 1.5) * 0.4), qTmp, sTmp.set(0.8, 1.2 * (1 - u), 0.8));
              printLineMesh.setMatrixAt(lineIdx, mTmp);
            }
          } else if (k < 0.86) {
            // PASS 2 — INK BLOCK: dark key-block ink & antlers lock into crisp registration on top of slate!
            hideHuskySlots[i] = true;
            const u = (k - 0.66) / 0.20;
            // Subtle fading slate under-slip right beside the snapped ink block
            if (u < 0.6) {
              eTmp.set(-0.14 * (1 - u), 0, 0, 'YXZ');
              qTmp.setFromEuler(eTmp);
              mTmp.compose(pTmp.set(slot.ox + side * 0.10 * (1 - u), leapArc + 0.05 * (1 - u), slot.oz), qTmp, sOne);
              setGroupInst(deerSlate, slateCount++, mTmp);
            }
            eTmp.set(-0.14 * (1 - u), 0, 0, 'YXZ');
            qTmp.setFromEuler(eTmp);
            mTmp.compose(pTmp.set(slot.ox, leapArc, slot.oz), qTmp, sOne);
            setGroupInst(deerInk, inkCount++, mTmp);
          } else {
            // PASS 3 — RED BLOCK: full completed antlered reindeer with vivid crimson collar stamped cleanly!
            hideHuskySlots[i] = true;
            deerPass3Mask[i] = true;
            deerLeapY[i] = leapArc;
          }
        }
        // Compact instance counts so zero hidden scale-0 reindeer waste GPU triangles during Beat 5!
        for (const c of deerSlate.children) c.count = slateCount;
        for (const c of deerInk.children) c.count = inkCount;
        collarMesh.count = collarCount;

        // SLEIGH TRANSFORMS LAST OF ALL (changeAmt 0.62 -> 1.00) using the EXACT same 3 printer passes!
        const ks = clamp((ch - 0.62) / 0.38, 0, 1);
        sledSlate.visible = false;
        sledInk.visible = false;
        if (ks >= 0.08 && ks < 0.36) {
          // Ash sled breaks into curved swan-sleigh woodcut contour arcs stretching upward!
          hideSled = true;
          const u = (ks - 0.08) / 0.28;
          for (let g = 0; g < 16 && lineIdx < printLineCount; g++, lineIdx++) {
            const gu = g / 15;
            const side = g % 2 ? 1 : -1;
            const zCurve = mix(-1.45, 1.65, gu);
            const yArch = 0.28 + mix(0.6, 1.45, u) * (0.35 + 0.65 * Math.pow(Math.cos(gu * Math.PI), 2));
            eTmp.set(Math.sin(gu * Math.PI) * 0.45, 0, Math.PI / 2, 'YXZ');
            qTmp.setFromEuler(eTmp);
            mTmp.compose(pTmp.set(side * mix(0.42, 0.62, u), yArch, zCurve), qTmp, sTmp.set(1.0, 1.45, 1.0));
            printLineMesh.setMatrixAt(lineIdx, mTmp);
          }
        } else if (ks >= 0.36 && ks < 0.66) {
          // Pass 1: Slate swan sleigh with printer slip
          hideSled = true;
          const u = (ks - 0.38) / 0.28;
          sledSlate.visible = true;
          sledSlate.position.set(mix(0.32, 0.06, u), mix(0.16, 0.02, u), 0);
        } else if (ks >= 0.66 && ks < 0.88) {
          // Pass 2: Ink swan sleigh locked into registration
          hideSled = true;
          sledInk.visible = true;
          sledInk.position.set(0, 0, 0);
        } else if (ks >= 0.88) {
          // Pass 3: Full Red Lacquer Swan Sleigh stamped!
          hideSled = true;
          showPass3Sled = true;
        }

        // Zero out any unused print-line instances cleanly
        for (; lineIdx < printLineCount; lineIdx++) printLineMesh.setMatrixAt(lineIdx, mZero);
        printLineMesh.instanceMatrix.needsUpdate = true;
        collarMesh.instanceMatrix.needsUpdate = true;
        commitGroupInst(deerSlate);
        commitGroupInst(deerInk);

        // Sync Pass-3 reindeerTeam right over the sleigh during Beat 5!
        reindeerTeam.team.visible = true;
        reindeerTeam.team.position.set(player.x, player.y, player.z);
        reindeerTeam.team.rotation.set(player.pitch, player.yaw, player.roll * 0.4, 'YXZ');
        reindeerTeam.setRiderVisible(showPass3Sled);
        reindeerTeam.setPartsVisible(showPass3Sled, showPass3Sled);
        reindeerTeam.update(t, player.speed, player.roll, false, deerPass3Mask, deerLeapY);
      } else if (inBreak) {
        // BEAT 6 (THE BREAK): Full 6-reindeer team + Red Swan Sleigh tearing UPWARDS at 40 degrees!
        reindeerTeam.team.visible = true;
        reindeerTeam.team.position.set(player.x, player.y, player.z);
        reindeerTeam.team.rotation.set(player.pitch, player.yaw, player.roll * 0.4, 'YXZ');
        reindeerTeam.setRiderVisible(true);
        reindeerTeam.setPartsVisible(true, true);
        reindeerTeam.update(t, player.speed, player.roll, true, null, null);
      }

      // ---- BEAT 6 (4.7..5.5 s): SHATTERING PAPER SHARDS + GROUND SNOW BLAST RING ----
      const showShards = !reducedMotion && launch.shardsAmt > 0.01;
      shardMesh.visible = showShards;
      if (showShards) {
        const u = clamp((tEff - 4.70) / 0.72, 0, 1);
        for (let i = 0; i < shardCount; i++) {
          const ang = (i / shardCount) * TAU + (hash(i, 61) - 0.5) * 0.18;
          // Start right on the frosted ring periphery (0.95..1.55) and explode dramatically outward past camera edges!
          const startR = 0.92 + (i % 3) * 0.36;
          const expR = startR + Math.pow(u, 0.72) * (2.6 + hash(i, 62) * 2.2);
          const zCam = mix(3.4 + hash(i, 63) * 0.9, 0.85, Math.pow(u, 0.78));
          pTmp.copy(camera.position)
            .addScaledVector(camFwd, zCam)
            .addScaledVector(camRight, Math.cos(ang) * expR * 1.35)
            .addScaledVector(camUp, Math.sin(ang) * expR * 0.85 - u * u * 0.35);
          eTmp.set(
            hash(i, 64) * TAU + u * 5.2,
            hash(i, 65) * TAU + u * 4.1,
            ang + u * 3.0,
            'YXZ',
          );
          qTmp.setFromEuler(eTmp);
          const sc = (0.55 + hash(i, 66) * 0.72) * (1 - smooth(0.68, 1.0, u));
          mTmp.compose(pTmp, qTmp, sTmp.set(sc, sc * 1.25, sc));
          shardMesh.setMatrixAt(i, mTmp);
        }
        shardMesh.instanceMatrix.needsUpdate = true;
      }

      // Ground snow blast ring expanding violently from breakOrigin across the valley snow!
      const showBlast = inBreak && !!launch.breakOrigin;
      blastMesh.visible = showBlast;
      let blastRadius = 0;
      if (showBlast) {
        const u = clamp((tEff - 4.70) / 0.78, 0, 1);
        blastRadius = mix(4.2, 42.0, Math.pow(u, 0.62));
        const heightSc = mix(4.2, 6.8, Math.sin(u * Math.PI)) * (1 - smooth(0.78, 1.0, u));
        blastMesh.position.set(launch.breakOrigin.x, launch.breakOrigin.y + 0.08, launch.breakOrigin.z);
        blastMesh.scale.set(blastRadius, Math.max(0.1, heightSc), blastRadius);
      }

      // Pine bending amount (Beat 2-5 forward wind bend + Beat 6 radial blast flattening!)
      const pineBend = launch.windAmt * 0.48;

      return {
        dogOpts: {
          gatherAmt: launch.gatherAmt,
          hideSlots: inChange || inBreak ? (inBreak ? [true, true, true, true, true, true] : hideHuskySlots) : null,
          leapY: inChange ? huskyLeapY : null,
          leapPitch: inChange ? huskyLeapPitch : null,
        },
        hideSled,
        overrideDeer: inChange || inBreak,
        pineBend,
        blastOrigin: showBlast ? launch.breakOrigin : null,
        blastRadius,
      };
    },
  };
}
