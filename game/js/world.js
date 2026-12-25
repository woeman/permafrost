// Three-Block Print 3D world builder & per-frame updater (Milestone 1: the Long Run).
// Reuses art-direction/js/ models, Kit shapes, sky, specks, and Painter without modifying art-direction/.

import {
  THREE, TAU, Kit, place, clamp, mix, smooth, hash, noise,
  ball, cyl, ring, tube, ex, arch, turned, E, solid,
} from '../../art-direction/js/kit.js';
import { get } from '../../art-direction/js/models.js';
import { STYLES, sky, specks } from '../../art-direction/js/styles.js';
import {
  h, normalAt, pathDist, VALLEY, RUN_BUNKERS, RUN_CURIOS,
  buildRunTrees, buildRunLamps, buildRunRocks,
} from './land.js';

export const DAY = STYLES.find(s => s.id === 'woodcut');

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// Instanced 6-dog pack (3 draw calls total instead of 54!) preserving full articulated runner() gait.
function makeDogPack(scene, style, lod, count = 6) {
  const bodies = get('dog', lod).build(style, { count });
  const upLegs = get('dogUp', lod).build(style, { count: count * 4 });
  const loLegs = get('dogLo', lod).build(style, { count: count * 4 });
  scene.add(bodies, upLegs, loLegs);

  const legOffsets = [];
  for (const f of [1, -1]) {
    for (const s of [1, -1]) {
      legOffsets.push({ f, s, x: s * 0.088, y: 0.58, z: f * 0.27 });
    }
  }

  const mDog = new THREE.Matrix4();
  const mRig = new THREE.Matrix4();
  const mBody = new THREE.Matrix4();
  const mUp = new THREE.Matrix4();
  const mLo = new THREE.Matrix4();
  const qTmp = new THREE.Quaternion();
  const eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  const pTmp = V();
  const sOne = V(1, 1, 1);

  function setGroupMatrix(group, idx, mat) {
    for (const c of group.children) c.setMatrixAt(idx, mat);
  }

  return {
    update(dogs, player, t) {
      const gallopAmp = clamp(player.speed / 12, 0, 1.05);
      const scramble = !player.grounded ? 1.0 : (player.landingBurst > 0.2 ? 0.65 : 0);

      for (let i = 0; i < dogs.length; i++) {
        const d = dogs[i];
        const campAvoid = d.habit === 'avoidsCamp' ? 0.12 : 0;
        const lookYaw = d.lookBack * (d.side > 0 ? 1.85 : -1.85);
        const shakeRoll = d.shake * Math.sin(t * 36 + i) * 0.28;
        const rate = mix(0.8, 3.6, clamp(player.speed / 30, 0, 1)) * (d.habit === 'bouncy' ? 1.08 : 1.0);
        const amp = Math.max(gallopAmp, scramble * 0.85);
        const phase = (t + d.phase) * rate * TAU;

        const bobY = 0.07 * Math.sin(phase + 0.6) * amp + (player.patTimer > 0 && i === player.patDogIndex ? Math.abs(Math.sin(t * 14)) * 0.16 : 0);
        const pitchBob = 0.09 * Math.sin(phase - 0.5) * amp;

        eTmp.set(d.pitch, d.yaw + lookYaw + campAvoid, shakeRoll, 'YXZ');
        qTmp.setFromEuler(eTmp);
        mDog.compose(pTmp.set(d.x, d.y, d.z), qTmp, sOne);

        eTmp.set(pitchBob, 0, 0, 'YXZ');
        qTmp.setFromEuler(eTmp);
        mRig.compose(pTmp.set(0, bobY, 0), qTmp, sOne);
        mBody.multiplyMatrices(mDog, mRig);
        setGroupMatrix(bodies, i, mBody);

        for (let li = 0; li < 4; li++) {
          const l = legOffsets[li];
          const a = phase + (l.f > 0 ? 0 : 2.5) + (l.s > 0 ? 0 : 0.55);
          const upRot = -Math.sin(a) * (0.85 + scramble * 0.35) * amp - (l.f > 0 ? 0.1 : -0.1) * amp;
          const loRot = Math.max(0, Math.cos(a)) * (1.25 + scramble * 0.25) * amp;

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
  };
}

// Copied & adapted from art-direction/js/scenes.js: streaming red scarf (recorded in red.js).
// Uses MeshBasicMaterial-free vertex-lit solid with bright outward normals so it always prints bold crimson red.
function makeScarf(style, parent, at, len = 1.55) {
  const n = 14;
  const g = new THREE.PlaneGeometry(1, 1, 1, n);
  const c = style.colour('red');
  const a = g.attributes.position;
  const cs = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) cs.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  const m = new THREE.Mesh(g, style.material('solid'));
  m.position.set(...at);
  m.castShadow = true;
  m.frustumCulled = false;
  parent.add(m);
  return (t, speed, steer) => {
    const spd = clamp(speed / 24, 0.15, 1.5);
    const freq = 4.5 + spd * 7.5;
    const stretch = mix(0.75, 1.18, clamp(speed / 30, 0, 1));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const droop = (1 - clamp(speed / 12, 0, 1)) * -0.32 * u * u;
      const y = 0.08 * u + droop + Math.sin(u * 7 - t * freq) * (0.07 + 0.08 * spd) * u;
      const x = Math.sin(u * 5 - t * (freq * 0.72)) * (0.06 + 0.07 * spd) * u - steer * 0.3 * u * u;
      for (let s = 0; s < 2; s++) {
        // Slightly angled ribbon faces up-and-sunward so crimson red always catches light like tundra-woodcut.jpg
        a.setXYZ(i * 2 + s, x + (s ? 0.035 : -0.035), y + (s ? 0.095 : -0.095) * (1 - u * 0.18), -u * len * stretch);
      }
    }
    a.needsUpdate = true;
    g.computeVertexNormals();
  };
}

// Single seamless rolling snowfield sheet spanning right from the runners out to the ICE WALL & horizon.
// Snapped to coarse world increments so vertices never crawl when still; zero seams!
function makeGround(scene, style, isPhone) {
  const dx0 = isPhone ? 2.4 : 1.35;
  const dz0 = isPhone ? 3.2 : 1.8;
  const xs = [];
  for (let x = 0, s = dx0; x < 980; s *= x < 60 ? 1.12 : 1.24) { xs.push(x); x += s; }
  const xRow = [...xs.slice(1).reverse().map(v => -v), ...xs];
  const zs = [];
  for (let z = 0, s = dz0; z < 1050; s *= z < 110 ? 1.07 : 1.18) { zs.push(z); z += s; }
  const zBack = [];
  for (let z = dz0, s = dz0 * 1.15; z < 240; s *= 1.25) { zBack.push(-z); z += s; }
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

  const A = style.colour('snow'), B = style.colour('snowD');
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
        // Groomed Long Run prints clean bare paper; only steeper distant hills pick up soft slate shade
        const onPath = 1 - smooth(6.0, 14.0, pathDist(wx, wz));
        const slopeShade = clamp(0.05 + Math.hypot(gx, gz) * 0.5, 0, 0.42) * (1 - onPath);
        Cc[k * 3] = mix(A.r, B.r, slopeShade);
        Cc[k * 3 + 1] = mix(A.g, B.g, slopeShade);
        Cc[k * 3 + 2] = mix(A.b, B.b, slopeShade);
      }
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.normal.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
  };
}

// Copied & adapted from wall() in art-direction/js/scenes.js — spanning the full northern horizon.
function makeWall(scene, style, isPhone) {
  const W = 960, H = 74;
  const nx = isPhone ? 84 : 180, ny = isPhone ? 10 : 20;
  const G = new THREE.Group();

  const face = (x, y) => {
    const v = y / H;
    const rib = Math.abs(Math.sin(x * 0.08 + noise(x * 0.025, 2) * 5)) * 6.2
              + Math.abs(Math.sin(x * 0.24 + 1.3 + v)) * 2.4
              + noise(x * 0.4, y * 0.06) * 2.4;
    return -(x * x * 0.00018) - rib - (1 - v) * 7 + noise(x * 0.04, y * 0.08) * 4;
  };
  const top = x => H * (0.86 + 0.18 * noise(x * 0.035, 9) + 0.12 * noise(x * 0.18, 4)) + smooth(180, 750, Math.abs(x)) * 28;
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
    // Bold vertical ice contrast so slate glacier ribs read clearly even from the Low Pass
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

  // The Gate: arched stonework, iron backing, gold bars, and the bell-with-keyhole emblem
  const gz = -13;
  const hollow = (sh, r, hh) => {
    const q = new THREE.Path();
    q.moveTo(-r, 0); q.lineTo(-r, hh); q.absarc(0, hh, r, Math.PI, 0, true); q.lineTo(r, 0);
    sh.holes.push(q);
  };
  k.add('stone', ex(sh => { arch(26, 30)(sh); hollow(sh, 9, 15); }, 9, { bevel: 0.6, n: 12 }), { p: [0, -2, gz] });
  k.add('iron', ex(arch(18, 24), 2, { n: 12 }), { p: [0, -2, gz + 2] });
  for (let i = -3; i < 4; i++) {
    k.add('gold', cyl(0.22, 0.22, 21, 6), { p: [i * 2.4, 7.6, gz + 0.6], s: [1, 1 - Math.abs(i) * 0.09, 1] });
  }
  k.add('gold', ring(9.3, 0.4, 24, Math.PI), { p: [0, 13, gz - 4.8] });
  k.add('gold', turned([[0, 4.2], [0.8, 4.1], [1.4, 2.8], [1.8, 1], [2.9, 0], [0, 0]], 14), { p: [0, 23.4, gz - 5], s: [1.1, 1.1, 0.5] });
  k.add('black', ball(0.55, 8), { p: [0, 25.6, gz - 6] });
  k.add('black', cyl(0.2, 0.55, 1.6, 7), { p: [0, 24.6, gz - 6.1] });
  for (const sgn of [1, -1]) {
    k.add('lamp', ball(1, 8), { p: [sgn * 11.6, 16, gz - 5.4] });
    k.add('iron', turned([[1.3, 0], [0.8, 0.8], [0, 1.6]], 8), { p: [sgn * 11.6, 16.7, gz - 5.4] });
  }

  // House-tall tally marks in fives carved across the ice face
  const tallies = [
    [-260, 29], [-200, 25], [-145, 31], [-98, 24], [-54, 26],
    [48, 25], [96, 30], [148, 24], [204, 28], [262, 25],
  ];
  tallies.forEach(([x, y], n) => {
    for (let i = 0; i < 4; i++) {
      k.add('iceD', new THREE.CapsuleGeometry(0.45, 11.5 + hash(i, n) * 2.2, 2, 5), {
        p: [x + i * 2.9, y + hash(n, i), f(x + i * 2.9, y)],
        r: [0, 0, (hash(i, n + 5) - 0.5) * 0.14],
      });
    }
    if (n % 3) {
      k.add('iceD', new THREE.CapsuleGeometry(0.45, 15.2, 2, 5), {
        p: [x + 4.2, y, f(x + 4.3, y) - 0.6],
        r: [0, 0, 1.02],
      });
    }
  });

  // Bell-roofed watchtowers crowning the wall
  const T = get('tower', 'lo');
  const spots = [-520, -340, -185, -88, -34, 34, 88, 185, 340, 520];
  for (const x of spots) {
    k.use(T, { p: [x, top(x) - 5, face(x, H) + 6], s: 2.3 });
  }
  G.add(k.build(style, { shadow: false }));

  // Searchlights sweeping inward (layer 1 so they are never outlined)
  const lc = style.colour('lamp').clone();
  lc.multiplyScalar(1 / Math.max(lc.r, lc.g, lc.b));
  const beamSpots = [-185, -88, -34, 34, 88, 185];
  const beams = beamSpots.map(x => {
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
  G.userData.sweep = t => beams.forEach((o, i) => {
    o.rotation.y = Math.sin(t * 0.22 + i * 1.7) * 0.52;
    o.rotation.x = -0.32 - 0.06 * Math.sin(t * 0.31 + i);
  });
  scene.add(G);
  return G;
}

// Two small inexplicable roadside curiosities (built strictly from Kit curved shapes — no cubes!).
function makeCurios(scene, style) {
  const k = new Kit();
  for (const c of RUN_CURIOS) {
    const y = h(c.x, c.z);
    if (c.id === 'mailbox') {
      const mk = new Kit();
      mk.add('wood', tube([[0, -0.3, 0], [0.03, 0.55, 0.02], [0.01, 1.25, 0]], 0.065, 8, 6));
      mk.add('wood2', ex(arch(0.36, 0.34), 0.62, { bevel: 0.03, n: 8 }), { p: [0.01, 1.22, 0] });
      mk.add('snow', ball(0.24, 8), { p: [0.01, 1.56, 0], s: [0.95, 0.32, 1.45] });
      mk.add('iron', tube([[0.21, 1.32, 0.1], [0.22, 1.72, 0.1]], 0.016, 4, 5));
      mk.add('gold', ex(arch(0.16, 0.14), 0.03, { n: 5 }), { p: [0.22, 1.66, 0.16], r: [0, Math.PI / 2, 0] });
      k.use(mk, { p: [c.x, y, c.z], r: [0, c.ry, 0] });
    } else {
      const sk = new Kit();
      sk.add('x', solid([
        E('snow', [0, 0.48, 0], [0.54, 0.48, 0.52]),
        E('snow', [0, 1.15, 0.02], [0.39, 0.36, 0.38]),
        E('snow', [0, 1.66, 0.04], [0.26, 0.25, 0.25]),
        E('black', [0.09, 1.7, 0.26], [0.03, 0.03, 0.025], { k: 0.005, pri: 0.015 }),
        E('black', [-0.09, 1.7, 0.26], [0.03, 0.03, 0.025], { k: 0.005, pri: 0.015 }),
      ], 0.07, 0.09));
      sk.add('wood', tube([[0.32, 1.2, 0], [0.68, 1.34, 0.08], [0.9, 1.45, 0.14]], 0.022, 6, 4));
      sk.add('wood', tube([[-0.32, 1.18, 0], [-0.66, 1.28, 0.05], [-0.88, 1.38, 0.1]], 0.022, 6, 4));
      k.use(sk, { p: [c.x, y, c.z], r: [0, c.ry, 0] });
    }
  }
  scene.add(k.build(style));
}

// Reusable dynamic rope cylinder between two world points (1 draw call for all 9 harness lines).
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
  };
}

export function createWorld(isPhone) {
  const style = DAY;
  const lod = isPhone ? 'lo' : 'hi';
  const scene = new THREE.Scene();

  const dome = sky(style, 'tundra');
  scene.add(dome);
  // Generous day fog keeps the ICE WALL's slate ribs vivid right from the Low Pass
  scene.fog = new THREE.Fog(dome.userData.hor, 480, 1750);

  const hemi = new THREE.HemisphereLight(style.light.sky, style.light.ground, style.light.hemi);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(style.light.sun, style.light.sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isPhone ? 512 : 1024, isPhone ? 512 : 1024);
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.05;
  const sunVec = V(...style.light.dir).normalize();
  const shadowR = isPhone ? 18 : 22;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -shadowR;
  sc.right = sc.top = shadowR;
  sc.near = 1;
  sc.far = shadowR * 6;
  sc.updateProjectionMatrix();
  scene.add(sun, sun.target);

  const camera = new THREE.PerspectiveCamera(52, 1.6, 0.15, 1400);

  // Rolling continuous snowfield + full-horizon ICE WALL
  const updateGround = makeGround(scene, style, isPhone);
  const wall = makeWall(scene, style, isPhone);

  // Player sleigh + musher + streaming red scarf
  const sledGroup = new THREE.Group();
  scene.add(sledGroup);
  sledGroup.add(get('sled', lod).build(style));
  const musher = get('musher', lod).build(style);
  musher.position.set(0, 0.06, -1.12);
  sledGroup.add(musher);
  const updateScarf = makeScarf(style, musher, [0, 1.38, -0.1]);

  // Six huskies (instanced pack -> 3 draw calls total!) + dynamic rope traces (1 draw call!)
  const dogPack = makeDogPack(scene, style, lod, 6);
  const ropes = makeRopeRig(scene, style, 9);

  // Pines, lamps, rocks (instanced, lightweight on phones to stay well under 450k tris / 140 calls!)
  const allTrees = buildRunTrees();
  const lamps = buildRunLamps();
  const rocks = buildRunRocks();

  // Keep full collision list identical across desktop & phone for determinism;
  // on phone only hide far-flank distant background pines (> 45m from path) to stay well under 450k tris.
  const visTrees = isPhone ? allTrees.filter((_, i) => i % 3 !== 2) : allTrees;

  const pineMesh = get('pine', 'lo').build(style, { count: visTrees.length, shadow: !isPhone });
  visTrees.forEach((tr, i) => place(pineMesh, i, [tr.x, tr.y, tr.z], tr.ry, [tr.sx, tr.sy, tr.sx]));
  scene.add(pineMesh);

  const lampMesh = get('lampPost', 'lo').build(style, { count: lamps.length, shadow: false });
  lamps.forEach((lp, i) => place(lampMesh, i, [lp.x, lp.y, lp.z], lp.ry, 1));
  scene.add(lampMesh);

  const rockMesh = get('rock', 'lo').build(style, { count: rocks.length, shadow: false });
  rocks.forEach((rk, i) => place(rockMesh, i, [rk.x, rk.y, rk.z], rk.ry, rk.s));
  scene.add(rockMesh);

  // Two bunkers instanced in one group (minimal draw calls)
  const bunkerMesh = get('bunker', lod).build(style, { count: RUN_BUNKERS.length, shadow: false });
  RUN_BUNKERS.forEach((b, i) => place(bunkerMesh, i, [b.x, h(b.x, b.z) - 0.55, b.z], b.ry, 1));
  scene.add(bunkerMesh);

  // Subtle roadside curiosities combined in a single Kit (mailbox with flag up, snowman facing ICE WALL)
  makeCurios(scene, style);

  // Layer 1 snow spray (runners, dog paws, huge landing puff) + rushing 3D snow crystals
  const sprayCount = isPhone ? 130 : 240;
  const windCount = isPhone ? 60 : 120;
  const spray = specks(sprayCount, style.colour('snow').clone());
  const wind = specks(windCount, style.colour('snow').clone());
  scene.add(spray, wind);

  const sunTarget = V();
  const world = {
    scene,
    camera,
    style,
    sunDir: dome.userData.dir,
    inside: false,
    trees: allTrees,
    lamps,
    sync(player, t, reducedMotion = false) {
      updateGround(player.x, player.z);
      dome.position.set(player.x, 0, player.z);
      wall.userData.sweep(t);

      // Shadow frustum follows the sleigh tightly (within 22m, < 30m budget)
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      sunTarget.set(player.x + fx * 3, player.y, player.z + fz * 3);
      sun.target.position.copy(sunTarget);
      sun.position.copy(sunTarget).addScaledVector(sunVec, shadowR * 3);

      // Position sleigh & musher
      sledGroup.position.set(player.x, player.y + 0.02, player.z);
      sledGroup.rotation.set(player.pitch, player.yaw, player.roll, 'YXZ');
      musher.rotation.z = -player.steerVisual * 0.16;
      musher.rotation.x = clamp(player.speed / 36, 0, 1) * 0.14;
      updateScarf(t, player.speed, player.steerVisual);

      // Update instanced 6-husky pack + dynamic harness ropes
      dogPack.update(player.dogs, player, t);

      const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      const bowX = player.x + fx * 1.72, bowY = player.y + 0.52, bowZ = player.z + fz * 1.72;
      const spine = [[bowX, bowY, bowZ]];

      for (let row = 0; row < 3; row++) {
        const dA = player.dogs.find(d => d.row === row && d.side === 1);
        const dB = player.dogs.find(d => d.row === row && d.side === -1);
        const mx = (dA.x + dB.x) * 0.5;
        const mz = (dA.z + dB.z) * 0.5;
        const my = (dA.y + dB.y) * 0.5 + 0.56;
        spine.push([mx, my, mz]);
        ropes.set(row, spine[row][0], spine[row][1], spine[row][2], mx, my, mz);
        const baseIdx = 3 + row * 2;
        ropes.set(baseIdx, spine[row][0], spine[row][1], spine[row][2], dA.x, dA.y + 0.66, dA.z);
        ropes.set(baseIdx + 1, spine[row][0], spine[row][1], spine[row][2], dB.x, dB.y + 0.66, dB.z);
      }
      ropes.commit();

      // Snow spray from runners, dog paws, drift rooster-tail, and big bare-paper landing burst
      const spFactor = clamp((player.speed - 3) / 24, 0, 1.4);
      const driftBoost = clamp(Math.abs(player.lateralSpeed) / 5.0, 0, 1.3);
      const landAmt = player.landingBurst;
      spray.fill((i, n) => {
        const ag = (t * (1.5 + spFactor * 0.9) + (i / n) * 7.3 + hash(i, 1)) % 1;
        const k = hash(i, 3);
        const side = i % 2 ? 1 : -1;
        if (landAmt > 0.05 && i % 3 === 0) {
          const ang = hash(i, 6) * TAU;
          const rad = (0.5 + ag * 4.2) * landAmt;
          return [
            player.x + Math.cos(ang) * rad,
            player.y + (1.4 + k * 1.4) * ag * landAmt - 1.3 * ag * ag,
            player.z + Math.sin(ang) * rad,
            0.28 + ag * 0.95 * landAmt,
            0.8 * landAmt * (1 - ag),
          ];
        }
        if (!player.grounded || (spFactor < 0.05 && landAmt <= 0.05)) {
          return [player.x, player.y - 40, player.z, 0, 0];
        }
        const fromDogs = i % 5 === 0;
        const baseDist = fromDogs ? (2.5 + k * 4.5) : (-1.15 + k * 0.9);
        const bx = player.x + fx * baseDist + rx * (side * (fromDogs ? 0.55 : 0.38));
        const bz = player.z + fz * baseDist + rz * (side * (fromDogs ? 0.55 : 0.38));
        const kickLat = (hash(i, 4) - 0.5) * 1.8 - player.lateralSpeed * 0.28 * ag;
        const up = (0.55 + k * 0.95 + driftBoost * 0.7) * spFactor;
        const back = (3.5 + k * 5.0) * spFactor;
        const wx = bx - fx * back * ag + rx * kickLat * ag;
        const wz = bz - fz * back * ag + rz * kickLat * ag;
        const wy = player.y + up * ag - 1.45 * ag * ag;
        return [wx, wy, wz, 0.1 + ag * (0.45 + driftBoost * 0.3), 0.62 * clamp(spFactor, 0, 1) * (1 - ag)];
      });

      // Sparse 3D rushing air snow crystals (layer 1; disabled in reduced motion)
      const showWind = !reducedMotion && player.speed > 9;
      wind.fill(i => {
        if (!showWind) return [player.x, player.y - 40, player.z, 0, 0];
        const span = 34;
        const ahead = 26 - ((t * (player.speed + 4 + hash(i, 3) * 6) + hash(i, 4) * span) % span);
        const across = (hash(i, 1) - 0.5) * 32;
        const wx = player.x + fx * ahead + rx * across;
        const wz = player.z + fz * ahead + rz * across;
        const wy = player.y + 0.5 + hash(i, 2) * 7.5;
        return [wx, wy, wz, 0.03 + hash(i, 5) * 0.045, clamp((player.speed - 9) / 14, 0, 0.72)];
      });
    },
  };

  return world;
}
