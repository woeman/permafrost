// The same four scenes, whatever the style. Nothing here knows which look it is wearing,
// except that Wind-Up Tin puts a key in everybody's back.
import { THREE, TAU, Kit, place, clamp, mix, smooth, hash, noise, fbm, ball, cyl, ring, tube, ex, arch, turned } from './kit.js';
import { get } from './models.js';
import { sky, specks } from './styles.js';

export const SCENES = [
  { id: 'tundra', name: 'The tundra run', tell: 'The searchlights point inward, and the cracks in the ice are tally marks.' },
  { id: 'clouds', name: 'Above the clouds', tell: 'He offers a present to everyone who arrives. Fly round the back and he is holding the keys.' },
  { id: 'santa', name: 'Santa’s window', tell: 'His back is to the glass and his eyes are shut. His reflection is facing you, with its eyes open.' },
  { id: 'settlement', name: 'Your settlement', tell: 'Every lamp you light goes out in the camp on the hill.' },
];
export const BUILDS = ['A fire and one cabin', 'A kennel for the huskies', 'A workshop', 'A glasshouse', 'A second cabin', 'The great hall', 'A bell tower', 'The tree', 'Lamps down every path'];

const V = (...a) => new THREE.Vector3(...a);
const col = (style, k) => style.colour(k);

function base(style, id) {
  const scene = new THREE.Scene(), L = style.light, dome = sky(style, id); scene.add(dome);
  scene.fog = new THREE.Fog(dome.userData.hor, ...L.fog);
  const inside = id === 'santa', o = inside ? style.inside : L;
  scene.add(new THREE.HemisphereLight(L.sky, L.ground, o.hemi));
  const sun = new THREE.DirectionalLight(L.sun, o.sunI); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .05;
  sun.userData.dir = V(...L.dir).normalize(); scene.add(sun, sun.target);
  const w = { scene, sun, dome, style, inside, camera: new THREE.PerspectiveCamera(40, 1.6, .1, 900), sunDir: dome.userData.dir, lod: style.lod };
  w.shadow = (c, r) => {
    const s = sun.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = r * 6; s.updateProjectionMatrix();
    w.aim = p => { sun.target.position.copy(p); sun.position.copy(p).addScaledVector(sun.userData.dir, r * 3); }; w.aim(c);
  };
  w.put = (name, p = [0, 0, 0], ry = 0, s = 1, parent = scene) => { const g = get(name, w.lod).build(style); g.position.set(...p); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g); return g; };
  w.glow = (p, c, i, d) => { if (!L.warm) return null; const l = new THREE.PointLight(style.id === 'woodcut' ? '#ffffff' : c, i * L.warm / 60, d, 1.7); l.position.set(...p); scene.add(l); return l; };
  return w;
}

// ---------- animals and people that move ----------
function runner(w, kind, parent) {
  const deer = kind === 'deer', g = new THREE.Group(), rig = new THREE.Group(); g.add(rig); parent.add(g);
  w.put(kind, [0, 0, 0], 0, 1, rig); const legs = [];
  const H = deer ? .98 : .58, X = deer ? .13 : .088, F = deer ? .36 : .27, K = deer ? .42 : .24;
  for (const f of [1, -1]) for (const s of [1, -1]) {
    const up = new THREE.Group(), lo = new THREE.Group(); up.position.set(s * X, H, f * F); lo.position.y = -K; up.add(lo); rig.add(up);
    w.put(kind + 'Up', [0, 0, 0], 0, 1, up); w.put(kind + 'Lo', [0, 0, 0], 0, 1, lo); legs.push({ up, lo, f, s });
  }
  let key; if (w.style.keys) key = w.put('key', deer ? [0, 1.38, -.1] : [0, .8, -.05], 0, deer ? .75 : .5, rig);
  g.userData.run = (t, rate, amp = 1) => {
    const p = t * rate * TAU;
    for (const l of legs) {
      const a = p + (l.f > 0 ? 0 : 2.5) + (l.s > 0 ? 0 : .55);
      l.up.rotation.x = -Math.sin(a) * .85 * amp - (l.f > 0 ? .1 : -.1) * amp; l.lo.rotation.x = Math.max(0, Math.cos(a)) * 1.25 * amp;
    }
    rig.position.y = (deer ? .09 : .07) * Math.sin(p + .6) * amp; rig.rotation.x = .09 * Math.sin(p - .5) * amp; if (key) key.rotation.y = -t * 3;
  };
  return g;
}
function scarf(w, parent, at, len = 1.3) {
  const n = 14, g = new THREE.PlaneGeometry(1, 1, 1, n), c = col(w.style, 'red'), a = g.attributes.position, cs = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) cs.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  const m = new THREE.Mesh(g, w.style.material('solid')); m.position.set(...at); m.castShadow = true; m.frustumCulled = false; parent.add(m);
  return t => {
    for (let i = 0; i <= n; i++) {
      const u = i / n, y = .1 * u + Math.sin(u * 7 - t * 9) * .13 * u, x = Math.sin(u * 5 - t * 6.3) * .12 * u;
      for (let s = 0; s < 2; s++) a.setXYZ(i * 2 + s, x + (s ? .02 : -.02), y + (s ? .085 : -.085) * (1 - u * .2), -u * len);
    }
    a.needsUpdate = true; g.computeVertexNormals();
  };
}
const line = (w, key, pts, r = .014) => new Kit().add(key, tube(pts, r, Math.max(2, pts.length * 3), 5)).build(w.style);

// ---------- a rolling snowfield drawn as one moving sheet ----------
function ground(w, h, { x: X, z0, z1, dx, dz }) {
  const lo = w.lod === 'lo', xs = []; for (let x = 0, s = dx; x < X; s *= 1.09) { xs.push(x); x += s; }
  const row = [...xs.slice(1).reverse().map(v => -v), ...xs], nx = row.length, nz = Math.ceil((z1 - z0) / dz) + 1;
  const P = new Float32Array(nx * nz * 3), Cc = new Float32Array(nx * nz * 3), U = new Float32Array(nx * nz * 2), N = new Float32Array(nx * nz * 3), I = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; (i + j) % 2 ? I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1) : I.push(a, a + nx, a + nx + 1, a, a + nx + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, w.style.material('ground')); m.receiveShadow = true; m.frustumCulled = false; w.scene.add(m);
  const A = col(w.style, 'snow'), B = col(w.style, 'snowD'); let last = null;
  return z => {
    const b = Math.floor(z / dz); if (b === last) return; last = b;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, wz = (b + j) * dz + z0, jx = lo ? (hash(i, b + j) - .5) * dx * .8 * (Math.abs(row[i]) > 3 ? 1 : .3) : 0, x = row[i] + jx, y = h(x, wz), e = .5;
      P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = wz; U[k * 2] = x * .11; U[k * 2 + 1] = wz * .11;
      const gx = (h(x + e, wz) - h(x - e, wz)) / (2 * e), gz = (h(x, wz + e) - h(x, wz - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz);
      N[k * 3] = -gx * l; N[k * 3 + 1] = l; N[k * 3 + 2] = -gz * l;
      const s = clamp(.3 - y * .06 + Math.hypot(gx, gz) * .5); Cc[k * 3] = mix(A.r, B.r, s); Cc[k * 3 + 1] = mix(A.g, B.g, s); Cc[k * 3 + 2] = mix(A.b, B.b, s);
    }
    for (const n in g.attributes) g.attributes[n].needsUpdate = true;
  };
}

// ---------- the ICE WALL ----------
function wall(w, W = 330, H = 58) {
  const lo = w.lod === 'lo', nx = lo ? 90 : 260, ny = lo ? 11 : 34, G = new THREE.Group();
  const face = (x, y) => {
    const v = y / H, rib = Math.abs(Math.sin(x * .11 + noise(x * .03, 2) * 5)) * 5 + Math.abs(Math.sin(x * .31 + 1.3 + v)) * 2.2 + noise(x * .5, y * .06) * 2.4;
    return -(x * x * .0011) - rib - (1 - v) * 7 + noise(x * .05, y * .09) * 4;
  };
  const top = x => H * (.78 + .2 * noise(x * .06, 9) + .14 * noise(x * .4, 4)), a = col(w.style, 'ice'), b = col(w.style, 'iceD'), s = col(w.style, 'snow');
  const g = new THREE.PlaneGeometry(W * 2, 1, nx, ny + 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const ix = i % (nx + 1), j = Math.floor(i / (nx + 1)), x = -p.getX(i) + (lo ? (hash(ix, j) - .5) * 4 : 0), v = 1 - Math.max(0, j - 2) / ny, y = v * top(x); let z = face(x, y);
    if (j < 2) z += (2 - j) * 9;
    p.setXYZ(i, x, j < 2 ? top(x) + (j ? .5 : -1) : y - 6, z);
    const q = clamp(v * 1.05 + (noise(x * .2, y * .1) - .5) * .7), S = j <= 2 ? 1 : smooth(.9, 1, v) * .8;
    ['r', 'g', 'b'].forEach((n, k) => { c[i * 3 + k] = mix(mix(b[n], a[n], q), s[n], S); });
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, w.style.material('ice')); m.frustumCulled = false; G.add(m);
  const k = new Kit(), f = (x, y) => Math.min(face(x, y), face(x - 1.2, y), face(x + 1.2, y)) - .4;
  // a gate for people with the right name
  const gz = -13, hollow = (s, r, hh) => { const q = new THREE.Path(); q.moveTo(-r, 0); q.lineTo(-r, hh); q.absarc(0, hh, r, Math.PI, 0, true); q.lineTo(r, 0); s.holes.push(q); };
  k.add('stone', ex(s => { arch(26, 30)(s); hollow(s, 9, 15); }, 9, { bevel: .6, n: 14 }), { p: [0, -5, gz] });
  k.add('iron', ex(arch(18, 24), 2, { n: 14 }), { p: [0, -5, gz + 2] });
  for (let i = -3; i < 4; i++) k.add('gold', cyl(.22, .22, 21, 6), { p: [i * 2.4, 4.6, gz + .6], s: [1, 1 - Math.abs(i) * .09, 1] });
  k.add('gold', ring(9.3, .4, 30, Math.PI), { p: [0, 10, gz - 4.8] });
  k.add('gold', turned([[0, 4.2], [.8, 4.1], [1.4, 2.8], [1.8, 1], [2.9, 0], [0, 0]], 16), { p: [0, 20.4, gz - 5], s: [1.1, 1.1, .5] }); // the bell and keyhole
  k.add('black', ball(.55, 10), { p: [0, 22.6, gz - 6] }); k.add('black', cyl(.2, .55, 1.6, 8), { p: [0, 21.6, gz - 6.1] });
  for (const s of [1, -1]) { k.add('lamp', ball(1, 10), { p: [s * 11.6, 13, gz - 5.4] }); k.add('iron', turned([[1.3, 0], [.8, .8], [0, 1.6]], 9), { p: [s * 11.6, 13.7, gz - 5.4] }); }
  // tally marks, five by five, as tall as a house
  [[-118, 20], [-101, 23], [-83, 17], [-66, 25], [-49, 18], [44, 22], [61, 17], [79, 25], [97, 19], [113, 23]].forEach(([x, y], n) => {
    for (let i = 0; i < 4; i++) k.add('iceD', new THREE.CapsuleGeometry(.36, 9 + hash(i, n) * 2, 2, 5), { p: [x + i * 2.5, y + hash(n, i), f(x + i * 2.5, y)], r: [0, 0, (hash(i, n + 5) - .5) * .14] });
    if (n % 3) k.add('iceD', new THREE.CapsuleGeometry(.36, 12.5, 2, 5), { p: [x + 3.7, y, f(x + 4, y) - .5], r: [0, 0, 1.02] });
  });
  const T = get('tower', w.lod), spots = [-175, -88, -34, 34, 88, 175];
  for (const x of spots) k.use(T, { p: [x, top(x) - 5, face(x, H) + 6], s: 2.1 });
  G.add(k.build(w.style, { shadow: false }));
  const lc = col(w.style, 'lamp').clone(), id = w.style.id; lc.multiplyScalar(1 / Math.max(lc.r, lc.g, lc.b));
  const beams = spots.slice(1, 5).map(x => {
    const L = 150, q = new THREE.CylinderGeometry(.7, 11, L, 14, 1, true); q.translate(0, -L / 2, 0); q.rotateX(Math.PI / 2);
    const mm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: id === 'woodcut' ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { c: { value: lc }, k: { value: { woodcut: .3, gilded: .16 }[id] || .2 } },
      vertexShader: 'varying float v; varying vec3 n,e; void main(){ v=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying float v; varying vec3 n,e; void main(){ float f=pow(abs(dot(normalize(n),normalize(e))),1.6); gl_FragColor=vec4(c,k*f*v*v); }',
    });
    const o = new THREE.Mesh(q, mm); o.position.set(x, top(x) + 9, face(x, H) + 5); o.layers.set(1); o.frustumCulled = false; o.rotation.order = 'YXZ'; G.add(o); return o;
  });
  if (id === 'gilded') { const l = new THREE.PointLight('#ffb04a', 1400, 70, 1.7); l.position.set(0, 16, gz - 16); G.add(l); }
  G.userData.sweep = t => beams.forEach((o, i) => { o.rotation.y = Math.sin(t * .22 + i * 1.7) * .5; o.rotation.x = -.30 - .06 * Math.sin(t * .31 + i); });
  w.scene.add(G); return G;
}

// ====================== 1. The tundra run ======================
function tundra(style) {
  const w = base(style, 'tundra'), S = w.scene, lo = w.lod === 'lo', SPEED = 17;
  const px = z => Math.sin(z * .012) * 14 + Math.sin(z * .031) * 4;
  const h = (x, z) => {
    const d = Math.abs(x - px(z)), far = smooth(5, 46, d);
    return 1.25 * Math.sin(z * .05) + .5 * Math.sin(z * .13 + x * .05) + far * (fbm(x * .022, z * .022) * 15 - 4.2) + (lo ? 0 : .16 * Math.sin(x * .9 + Math.sin(z * .21) * 3 + z * .16) * smooth(1, 4, d));
  };
  w.floor = h;
  const sheet = ground(w, h, { x: 150, z0: -46, z1: 200, dx: lo ? 1.9 : .8, dz: lo ? 4 : 1.6 }), W = wall(w);
  // the team
  const team = new THREE.Group(); S.add(team); const sled = new THREE.Group(); team.add(sled); w.put('sled', [0, 0, 0], 0, 1, sled); w.put('musher', [0, .06, -1.12], 0, 1, sled);
  const sc = scarf(w, sled, [0, 1.42, -1.22]); if (style.keys) w.put('key', [0, 1.12, -1.4], 0, .6, sled).rotation.x = -Math.PI / 2;
  const dogs = []; for (let r = 0; r < 3; r++) for (const s of [1, -1]) { const d = runner(w, 'dog', team); d.userData.off = [s * .5, 3.5 + r * 1.75]; d.userData.ph = hash(r, s) * .4; dogs.push(d); }
  const gang = line(w, 'rope', [[0, .5, 0], [0, .52, 2.5], [0, .56, 5.6]]); team.add(gang);
  for (let r = 0; r < 3; r++) for (const s of [1, -1]) gang.add(line(w, 'rope', [[0, .52, 1.4 + r * 1.75], [s * .3, .6, 1.75 + r * 1.75], [s * .5, .72, 2.2 + r * 1.75]], .01));
  const ski = new THREE.Group(); S.add(ski); w.put('skier', [0, 0, 0], 0, 1, ski); const sc2 = scarf(w, ski, [0, 1.12, .12], 1); if (style.keys) w.put('key', [0, 1.05, -.1], 0, .55, ski).rotation.x = -.8;
  // things that go by
  const N = lo ? 150 : 170, pines = get('pine', w.lod).build(style, { count: N }), rocks = get('rock', w.lod).build(style, { count: 26 }), posts = get('lampPost', w.lod).build(style, { count: 20 }); S.add(pines, rocks, posts);
  const bunk = [0, 1, 2].map(() => w.put('bunker')), lights = [0, 1, 2].map(() => w.glow([0, 0, 0], '#ffb04a', 26, 16)), bl = bunk.map(() => w.glow([0, 0, 0], '#ffa840', 60, 26));
  let cell = null; const step = 236 / N;
  const stock = z0 => {
    for (let i = 0; i < N; i++) { const k = Math.floor((z0 - 40) / step) + i, z = k * step, s = hash(k, 1) > .5 ? 1 : -1, x = px(z) + s * ((s > 0 ? 9 : 19) + Math.pow(hash(k, 2), 1.5) * 70), big = .75 + hash(k, 3) * .9, ok = fbm(x * .03, z * .02) > .36 + (Math.abs(x - px(z)) < 14 ? .12 : 0); place(pines, i, ok ? [x, h(x, z) - .25, z] : [0, -90, z0], hash(k, 4) * 6, [big, big * (1 + hash(k, 5) * .25), big]); }
    for (let i = 0; i < 26; i++) { const k = Math.floor((z0 - 40) / 9) + i, z = k * 9 + hash(k, 8) * 6, x = px(z) + (hash(k, 6) > .5 ? 6 + hash(k, 7) * 26 : -18 - hash(k, 7) * 20); place(rocks, i, [x, h(x, z) - .1, z], hash(k, 9) * 6, .5 + hash(k, 10) * 1.1); }
    for (let i = 0; i < 20; i++) { const k = Math.floor((z0 - 30) / 13) + i, z = k * 13, s = k % 2 ? 1 : -1, x = px(z) + s * 3.3; place(posts, i, [x, h(x, z), z], s > 0 ? Math.PI : 0); }
  };
  const spray = specks(260, col(style, 'snow').clone().multiplyScalar(style.id === 'gilded' ? .7 : 1)), wind = specks(150, col(style, 'snow').clone()); S.add(spray, wind);
  w.shadow(V(), 13);
  w.update = t => {
    const z = t * SPEED + 200, y = (dz, x = px(z + dz)) => h(x, z + dz), c = Math.floor(z / 6); if (c !== cell) { cell = c; stock(c * 6); } sheet(z);
    const head = dz => Math.atan2(px(z + dz + .5) - px(z + dz - .5), 1), slope = dz => -Math.atan2(y(dz + .8) - y(dz - .8), 1.6);
    sled.position.set(px(z), y(0) + .03 + Math.abs(noise(t * 9, 1) - .5) * .05, z); sled.rotation.set(slope(0), head(0), Math.sin(t * .8) * .05, 'YXZ'); sc(t);
    for (const d of dogs) { const [ox, oz] = d.userData.off, a = head(oz); d.position.set(px(z + oz) + ox * Math.cos(a), y(oz), z + oz); d.rotation.set(slope(oz), a, 0, 'YXZ'); d.userData.run(t + d.userData.ph, 2.9); }
    gang.position.set(px(z + 1.7), y(1.7), z + 1.7); gang.rotation.set(-Math.atan2(y(7) - y(1.7), 5.3), Math.atan2(px(z + 7) - px(z + 1.7), 5.3), 0, 'YXZ');
    const q = t * 1.15, sx = px(z + 6) + 4.4 + Math.sin(q) * 1.5, lean = Math.cos(q); ski.position.set(sx, h(sx, z + 6), z + 6); ski.rotation.set(slope(6), head(6) + lean * .24, -lean * .42, 'YXZ'); sc2(t + 2);
    spray.fill((i, n) => {
      const ag = (t * 1.7 + i / n * 7.3 + hash(i)) % 1, who = i % 5, k = hash(i, 3), dz = who > 2 ? 5.6 : who ? -1.2 : 4 + k * 3.5, bx = who > 2 ? sx + lean * .3 : px(z + dz) + (i % 2 ? .36 : -.36), up = who > 2 ? 1.5 + k * 1.6 : .7 + k;
      return [bx + (hash(i, 4) - .5) * ag * 2.2 + (who > 2 ? lean * ag * 2 : 0), h(bx, z + dz) + up * ag - 1.6 * ag * ag, z + dz - ag * (5 + k * 6), .1 + ag * .5, .55 * (1 - ag)];
    });
    wind.fill(i => { const m = 34; return [px(z) + (hash(i, 1) - .5) * 40, sled.position.y + hash(i, 2) * 8, z + 24 - ((t * (SPEED + 5 + hash(i, 3) * 8) + hash(i, 4) * m) % m), .03 + hash(i, 5) * .05, .8]; });
    for (let i = 0; i < 3; i++) {
      const k = Math.floor((z - 20) / 62) + i, bz = k * 62 + 20, s = k % 2 ? -1 : 1, bx = px(bz) + s * 31;
      bunk[i].position.set(bx, h(bx, bz) - .5, bz); bunk[i].rotation.y = Math.PI + s * .75; if (bl[i]) bl[i].position.set(bx - s * 6, h(bx - s * 6, bz - 5) + 2, bz - 5);
      const lk = Math.floor((z + 2) / 13) + i, lz = lk * 13, ls = lk % 2 ? 1 : -1; if (lights[i]) lights[i].position.set(px(lz) + ls * 2.8, h(px(lz) + ls * 3.3, lz) + 2.1, lz);
    }
    W.position.set(px(z) * .4, -3, z + 178); W.userData.sweep(t); w.dome.position.z = z; w.aim(V(px(z + 3), y(3), z + 3));
    w.focus = V(px(z + 2.6), y(2.6) + 1.1, z + 2.6);
  };
  w.view = t => { const a = Math.sin(t * .13), b = Math.sin(t * .21 + 1); return { yaw: Math.PI + .4 + a * .26, pitch: .03 + b * .025, dist: 11.5, look: V(1.25, 1.75, 1.8) }; };
  w.tell = () => ({ yaw: Math.PI - .28, pitch: .02, dist: 5, look: V(26, 15, 40), fov: 21 });
  return w;
}

// ====================== 2. Above the clouds ======================
function clouds(style) {
  const w = base(style, 'clouds'), S = w.scene, SPEED = 9, lo = w.lod === 'lo'; S.fog.near *= 1.1; S.fog.far *= 1.25;
  const team = new THREE.Group(); S.add(team);
  const sl = new THREE.Group(); team.add(sl); w.put('sleigh', [0, 0, 0], 0, 1, sl); w.put('musher', [0, .55, -.25], 0, 1, sl); const sc = scarf(w, sl, [0, 1.95, -.35], 1.6);
  if (style.keys) w.put('key', [0, 1.62, -.55], 0, .6, sl).rotation.x = -Math.PI / 2;
  const deer = []; for (let r = 0; r < 3; r++) for (const s of [1, -1]) { const d = runner(w, 'deer', team); d.userData.off = [s * .62, 4 + r * 2.3]; d.userData.ph = hash(r + 3, s) * .35; deer.push(d); }
  const gang = line(w, 'red', [[0, .8, 1.7], [0, .85, 4], [0, 1, 9]], .025); team.add(gang);
  for (let r = 0; r < 3; r++) for (const s of [1, -1]) gang.add(line(w, 'red', [[0, .9, 3 + r * 2.3], [s * .35, 1.1, 3.6 + r * 2.3], [s * .5, 1.3, 4.3 + r * 2.3]], .018));
  // the city: bells and terraces, held down by chains
  const city = new THREE.Group(); S.add(city); const k = new Kit(), T = get('tower', w.lod), n = lo ? 14 : 40;
  const drum = (pts, y, R, g) => { k.add('marble', turned(pts, n)); k.add('gold', ring(R, g, n * 2), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); };
  drum([[26, -9], [27, -3], [25, 0], [0, 0]], .1, 26.2, .35); drum([[16, 0], [16, 4], [15, 4.6], [0, 4.6]], 4.6, 15.6, .3); drum([[7, 4], [6.6, 9], [6, 9.6], [0, 9.6]], 9.6, 6.4, .25);
  k.use(get('colossus', w.lod), { p: [0, 9.4, 0], s: 3.7 });
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .35; if (Math.abs(a - Math.PI) < .4) continue; const R = i % 2 ? 21 : 12, y = i % 2 ? 0 : 4.6, s = i % 2 ? 1.3 : 1.45; k.use(T, { p: [Math.sin(a) * R, y + 3 * s, Math.cos(a) * R], s }); }
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12; k.add('window', ex(arch(1.5, 2.9), .2, { n: 6 }), { p: [Math.sin(a) * 16.05, .4, Math.cos(a) * 16.05], r: [0, a, 0] });
    k.add('marble', ex(s => { arch(4.6, 6)(s); const q = new THREE.Path(); q.moveTo(-1.6, 0); q.lineTo(-1.6, 3); q.absarc(0, 3, 1.6, Math.PI, 0, true); q.lineTo(1.6, 0); s.holes.push(q); }, .8, { n: 8 }), { p: [Math.sin(a + .26) * 25.6, -8, Math.cos(a + .26) * 25.6], r: [0, a + .26, 0] });
  }
  for (const a of [-.9, -.3, .35, .95, 2.4, 3.9]) for (let i = 0; i < 17; i++) k.add('iron', ring(1.15, .34, 9, TAU, 5), { p: [Math.sin(a) * (26 + i * 1.5), -4 - i * 1.75, Math.cos(a) * (26 + i * 1.5)], r: [i % 2 ? .7 : 0, a + (i % 2 ? Math.PI / 2 : 0), .7], s: [1, 1.5, 1] });
  city.add(k.build(style)); if (style.id === 'gilded') for (const a of [-.7, .7, 3.1]) { const l = w.glow([Math.sin(a) * 15, 12, Math.cos(a) * 15], '#ffb04a', 420, 60); city.add(l); } const C0 = [38, -15, 94];
  // cloud sea, with a hole in it
  const N = 96, puffs = ['puffA', 'puffB', 'puffC'].map(p => { const g = get(p, w.lod).build(style, { count: N / 3 }); g.children.forEach(m => m.castShadow = false); S.add(g); return g; });
  const hole = [62, 38], pit = new Kit();
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 3 + Math.sqrt(i) * 5.2, x = Math.cos(a) * r, z = Math.sin(a) * r; pit.use(get('shed', w.lod), { p: [x, 0, z], r: [0, i % 2 ? .3 : 1.9, 0], s: .75 });
    if (i % 3 === 0) { pit.add('shed', turned([[1.5, 0], [1.0, 5], [.85, 13], [1.05, 13.4]], 10), { p: [x + 3, 0, z] }); pit.add('furnace', cyl(.8, .8, .3, 10), { p: [x + 3, 13.4, z] }); }
  }
  for (let i = 0; i < 6; i++) pit.add('furnace', turned([[3.2, 0], [2, .1], [0, .15]], 14), { p: [Math.cos(i * 2.2) * 9, .2, Math.sin(i * 2.2) * 11], s: [1, 1, .5] });
  const P = new THREE.Group(); P.add(pit.build(style, { shadow: false })); P.position.set(hole[0], -46, hole[1]); S.add(P);
  const smoke = specks(150, col(style, 'cloudS').clone().multiplyScalar(style.id === 'gilded' ? .55 : .85)), motes = specks(90, new THREE.Color(style.id === 'gilded' ? '#ffcf80' : '#ffffff').multiplyScalar(style.id === 'gilded' ? 2 : 1)); S.add(smoke, motes);
  w.shadow(V(), 15);
  w.update = t => {
    const bob = Math.sin(t * .5) * .8, bank = Math.sin(t * .37) * .12; team.position.y = 4 + bob;
    sl.rotation.set(-.05 + Math.cos(t * .5) * .04, 0, bank, 'YXZ'); sl.position.y = Math.sin(t * .5 - .8) * .22; sc(t);
    for (const d of deer) { const [x, z] = d.userData.off; d.position.set(x, .35 + Math.sin(t * .5 + z * .12) * .35 + x * Math.sin(bank), z); d.rotation.set(-.07, 0, bank, 'YXZ'); d.userData.run(t + d.userData.ph, 1.45, .8); }
    city.position.set(C0[0], C0[1] + Math.sin(t * .3) * .3, C0[2]); city.rotation.y = Math.PI + .1;
    for (let i = 0; i < N; i++) {
      const L = 250, z = ((hash(i, 1) * L - t * SPEED * (i % 5 ? 1 : .6)) % L + L) % L - 45; let x = (hash(i, 2) - .5) * 190, y = -17 - hash(i, 3) * 6 - (Math.abs(x) < 22 ? 4 : 0), s = 5.5 + hash(i, 4) * 8;
      if (i % 8 === 0) { x = (x > 0 ? 1 : -1) * (34 + Math.abs(x) * .7); y = 3 + hash(i, 5) * 20; s *= .55; }
      const dh = Math.hypot(x - hole[0], z - hole[1]); if (y < 0 && dh < 26) x = hole[0] + (x - hole[0]) * 26 / Math.max(dh, 1);
      if (y > 0 && (z < 45 || (Math.abs(x - C0[0]) < 34 && z > 55))) y = -20;
      place(puffs[i % 3], i / 3 | 0, [x, y, z], hash(i, 6) * 6, [s, s * (y > 0 ? .95 : .62), s]);
    }
    smoke.fill(i => { const a = (t * .05 + hash(i, 1)) % 1, c = i % 9, q = c * 3 * 2.4, r = 3 + Math.sqrt(c * 3) * 5.2; return [hole[0] + Math.cos(q) * r + 3 + a * 7 + Math.sin(i + t * .3) * a * 5, -33 + a * 27, hole[1] + Math.sin(q) * r + (hash(i, 2) - .5) * a * 9, 2 + a * 11, .42 * (1 - a) * smooth(0, .08, a)]; });
    motes.fill(i => { const m = 40; return [(hash(i, 1) - .5) * 40, team.position.y - 4 + hash(i, 2) * 14, 30 - ((t * (SPEED + 4) + hash(i, 4) * m) % m), .05 + hash(i, 5) * .05, .8]; });
    w.focus = V(0, team.position.y + 1.4, 3.6); w.aim(V(0, team.position.y, 4));
  };
  w.view = t => ({ yaw: Math.PI + .62 + Math.sin(t * .11) * .26, pitch: .06 + Math.sin(t * .17) * .04, dist: 16, look: V(1.2, 1.0, 3.0) });
  w.tell = t => ({ yaw: .16 + Math.sin(t * .2) * .06, pitch: .1, dist: 44, at: V(C0[0], 9, C0[2]), fov: 34 });
  return w;
}

// ====================== 3. Santa's window ======================
function santa(style) {
  const w = base(style, 'santa'), S = w.scene, lo = w.lod === 'lo', n = lo ? 9 : 26, k = new Kit(), gil = style.id === 'gilded'; S.fog.near = 60; S.fog.far = 330;
  // the room
  const R = 3.05, spring = 4.1, Z = -3.2;
  k.add('wall', ex(s => { s.moveTo(-13, -.1); s.lineTo(-13, 12); s.lineTo(13, 12); s.lineTo(13, -.1); s.closePath(); const q = new THREE.Path(); q.moveTo(-R, .85); q.lineTo(-R, spring); q.absarc(0, spring, R, Math.PI, 0, true); q.lineTo(R, .85); q.closePath(); s.holes.push(q); }, .5, { n }), { p: [0, 0, Z - .25] });
  k.add('gold', ring(R + .12, .11, n * 2, Math.PI), { p: [0, spring, Z + .05] });
  for (const s of [1, -1]) k.add('gold', cyl(.11, .11, spring - .85, 9), { p: [s * (R + .12), (spring + .85) / 2, Z + .05] });
  k.add('wood', new THREE.CapsuleGeometry(.16, R * 2 + .7, 3, 8), { p: [0, .85, Z + .12], r: [0, 0, Math.PI / 2] });
  for (const r of [1.05, 2.05]) k.add('iron', ring(r, .035, n * 2, Math.PI, 5), { p: [0, spring, Z] });
  for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 8; k.add('iron', tube([[Math.cos(a) * .35, spring + Math.sin(a) * .35, Z], [Math.cos(a) * R, spring + Math.sin(a) * R, Z]], .035, 2, 5)); }
  k.add('iron', ring(.35, .05, 14, Math.PI, 5), { p: [0, spring, Z] });
  for (let i = -2; i < 3; i++) k.add('iron', cyl(.035, .035, spring - .85, 5), { p: [i * R / 2.5, (spring + .85) / 2, Z] });
  for (const y of [1.95, 3.05, spring]) k.add('iron', cyl(.035, .035, R * 2, 5), { p: [0, y, Z], r: [0, 0, Math.PI / 2] });
  // floor boards, a rug, columns, garland, candles, presents
  for (let i = 0; i < 26; i++) k.add(i % 2 ? 'wood' : 'wood2', new THREE.CapsuleGeometry(.5, 22, 2, 7), { p: [-10 + i * .8, -.06, 4], r: [Math.PI / 2, 0, 0], s: [.92, 1, .12] });
  k.add('red', cyl(2.3, 2.3, .05, n * 2), { p: [.5, .025, .7], s: [1.25, 1, 1] }); k.add('gold', ring(2.1, .035, n * 2, TAU, 5), { p: [.5, .055, .7], r: [Math.PI / 2, 0, 0], s: [1.25, 1, 1] });
  for (const s of [1, -1]) { k.add('stone', turned([[.62, 0], [.62, .2], [.46, .35], [.42, .5], [.36, 4.6], [.5, 4.85], [.6, 5.1], [.6, 5.4], [0, 5.4]], n), { p: [s * 4.4, 0, Z + .7] }); k.add('gold', ring(.4, .06, n), { p: [s * 4.4, 4.65, Z + .7], r: [Math.PI / 2, 0, 0] }); }
  for (let i = 0; i <= 46; i++) {
    const u = i / 46 * 2 - 1, x = u * 4.2, y = 7.55 - Math.pow(Math.cos(u * Math.PI * 1.5), 2) * .5 - Math.abs(u) * 2.35, z = Z + .55;
    k.add('pine', new THREE.ConeGeometry(.24, .55, 6), { p: [x, y, z], r: [hash(i) * 2 - 1, hash(i, 2) * 6, 1.4 + hash(i, 3)] }); k.add('pine', new THREE.ConeGeometry(.2, .5, 6), { p: [x + .07, y - .08, z + .1], r: [hash(i, 5) * 2 + .5, 0, -1 + hash(i, 6)] });
    if (i % 4 === 0) k.add(i % 8 ? 'gold' : 'red', ball(.11, 9), { p: [x, y - .16, z + .22] }); if (i % 4 === 2) k.add('lamp', ball(.045, 7), { p: [x, y + .02, z + .26] });
  }
  for (const s of [1, -1]) {
    k.add('gold', turned([[.3, 0], [.28, .06], [.07, .16], [.045, .4], [.08, .8], [.04, 1.2], [.05, 1.75], [.16, 1.85]], n), { p: [s * 3.3, 0, -1.4] });
    for (let i = -1; i < 2; i++) { k.add('gold', tube([[0, 1.6, 0], [i * .16 + .001, 1.55, 0], [i * .28, 1.85, 0]], .025, 6, 5), { p: [s * 3.3, 0, -1.4] }); k.add('paper', cyl(.035, .04, .3, 8), { p: [s * 3.3 + i * .28, 2.02, -1.4] }); k.add('lamp', turned([[0, 0], [.03, .03], [.018, .09], [0, .14]], 7), { p: [s * 3.3 + i * .28, 2.19, -1.4] }); }
  }
  [[-2.2, 0, -1.7, 1.7, .3], [-2.95, 0, -2.2, 2.2, -.2], [-2.35, .82, -1.85, 1.2, .8], [-1.6, 0, -2.1, 1.1, .1], [2.45, 0, -2.0, 1.8, -.3], [2.5, .87, -2.0, 1.1, .5], [-3.1, 1.05, -2.2, 1.1, .4]].forEach(([x, y, z, s, r]) => k.use(get('gift', 'lo'), { p: [x, y, z], s, r: [0, r, 0] }));
  S.add(k.build(style));
  // the man
  const him = new THREE.Group(), head = new THREE.Group(); him.position.set(.55, .05, .25); S.add(him); w.put('santaBody', [0, 0, 0], 0, 1, him); head.position.set(0, 1.78, .06); him.add(head); w.put('santaHead', [0, 0, 0], 0, 1.12, head);
  // and the other one
  const ghost = new THREE.Group(), op = { gilded: .2, postcard: .34, woodcut: .6, tin: .36 }[style.id]; ghost.position.set(1.62, .15, Z - .9);
  const gb = get('santaBody', w.lod).build(style, { shadow: false }), gh = get('santaHeadAwake', w.lod).build(style, { shadow: false }); gh.position.set(0, 1.78, .06); gh.scale.setScalar(1.12); ghost.add(gb, gh);
  for (const part of [gb, gh]) for (const m of [...part.children]) {
    const depth = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, side: 2, transparent: true })); depth.renderOrder = 20; depth.layers.set(1); part.add(depth);
    m.material = m.name === 'glow' ? new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9 }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: 2, transparent: true, opacity: op, fog: false }); m.renderOrder = 21; m.layers.set(1);
  }
  S.add(ghost);
  const ps = new THREE.Shape(); ps.moveTo(-R, .85); ps.lineTo(-R, spring); ps.absarc(0, spring, R, Math.PI, 0, true); ps.lineTo(R, .85);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(ps), new THREE.MeshBasicMaterial({ color: gil ? '#6f86d8' : '#ffffff', transparent: true, opacity: style.id === 'woodcut' ? 0 : .07, depthWrite: false })); pane.position.z = Z; pane.layers.set(1); pane.renderOrder = 30; S.add(pane);
  // what he isn't looking at
  const h = (x, z) => -2.3 + fbm(x * .02 + 3, z * .02) * 3 + smooth(-34, -150, z) * 9 + smooth(-150, -240, z) * 14 + smooth(40, 110, Math.abs(x)) * 8;
  ground(w, h, { x: 170, z0: -270, z1: -6, dx: lo ? 3 : 1.6, dz: lo ? 7 : 3 })(0);
  const camp = new Kit(); for (let r = 0; r < 7; r++) for (let c = -3; c < 4; c++) {
    if ((r + c) % 5 === 4) continue; const x = c * 13.5 + (r % 2) * 5, z = -46 - r * 17; camp.use(get('shed', w.lod), { p: [x, h(x, z), z], r: [0, .04 * c, 0], s: 1.05 });
    if ((r * 3 + c) % 4 === 0) { camp.add('shed', turned([[1.3, 0], [.95, 6], [.8, 15], [1.0, 15.4]], 10), { p: [x + 7, h(x, z), z - 5] }); camp.add('furnace', cyl(.75, .75, .3, 9), { p: [x + 7, h(x, z) + 15.4, z - 5] }); }
  }
  S.add(camp.build(style, { shadow: false }));
  const NW = 46, men = get(style.keys ? 'workerKey' : 'worker', 'lo').build(style, { count: NW }); men.children.forEach(m => m.castShadow = false); S.add(men);
  const W = wall(w, 300, 60); W.position.set(0, -4, -200); W.rotation.y = Math.PI; W.userData.sweep(3);
  const smoke = specks(90, col(style, 'cloudS').clone().multiplyScalar(gil ? .6 : .9)), snow = specks(120, col(style, 'snow').clone()); S.add(smoke, snow);
  const wi = [34, 34, gil ? 34 : 16], warm = [w.glow([-3.3, 2.5, -.6], '#ffb35a', 34, 14), w.glow([3.3, 2.5, -.6], '#ffb35a', 34, 14), w.glow([-1.4, 3.6, 4.2], '#ffc98a', wi[2], 18)];
  w.sun.userData.dir = V(-.55, .75, .95).normalize(); w.shadow(V(.4, 1.2, 0), 7); w.sunDir = V(0, .35, -1).normalize();
  w.update = t => {
    him.rotation.y = -.2 + Math.sin(t * .35) * .02; him.position.y = .05 + Math.sin(t * 1.1) * .006; const away = Math.pow(Math.max(0, Math.sin(t * .26)), 6); head.rotation.set(-.05 + Math.sin(t * .5) * .02, -.06 - away * .4, .02, 'YXZ');
    ghost.rotation.y = -.42 + Math.sin(t * .1) * .03;
    for (let i = 0; i < NW; i++) { const u = (i / NW + t * .0045) % 1, x = mix(-52, 52, u), z = -31 - (i % 2) * 2.6 - Math.sin(x * .07) * 3; place(men, i, [x, h(x, z) + Math.abs(Math.sin(t * 2.4 + i)) * .08, z], Math.PI / 2, 1.25); }
    smoke.fill(i => { const a = (t * .045 + hash(i, 1)) % 1, c = i % 6, x = [-34, -7, 20, -20, 12, 40][c] + a * 12, z = [-50, -84, -68, -102, -52, -90][c]; return [x + Math.sin(i + t * .2) * a * 3, 15 + a * 22, z, 1.5 + a * 9, .4 * (1 - a) * smooth(0, .1, a)]; });
    snow.fill(i => [(hash(i, 1) - .5) * 26 + Math.sin(t * .4 + i) * .6, 9 - ((t * (.7 + hash(i, 3)) + hash(i, 4) * 12) % 12), -5 - hash(i, 2) * 16, .05 + hash(i, 5) * .05, .85]);
    warm.forEach((l, i) => { if (l) l.intensity = wi[i] * style.light.warm / 60 * (1 + Math.sin(t * 9 + i * 3) * .04 + Math.sin(t * 13.7 + i) * .03); });
    w.focus = V(.5, 1.55, .2);
  };
  w.view = t => ({ yaw: -.32 + Math.sin(t * .16) * .16, pitch: -.03 + Math.sin(t * .23) * .025, dist: 7.2, look: V(.05, .28, 0) });
  w.tell = t => ({ yaw: -.62 + Math.sin(t * .3) * .05, pitch: -.02, dist: 5.4, look: V(.9, .42, -2.6), fov: 27 });
  return w;
}

// ====================== 4. Your settlement ======================
function settlement(style) {
  const w = base(style, 'settlement'), S = w.scene, lo = w.lod === 'lo', gil = style.id === 'gilded';
  const h = (x, z) => { const d = Math.hypot(x, z); return smooth(13, 60, d) * (fbm(x * .03 + 5, z * .03) * 9 - 2.5) + smooth(24, 78, -z + Math.abs(x) * .1) * 17 + (lo ? 0 : .07 * Math.sin(x * 1.1 + Math.sin(z * .4) * 2) * smooth(6, 14, d)); };
  w.floor = h; ground(w, h, { x: 120, z0: -150, z1: 34, dx: lo ? 1.5 : .8, dz: lo ? 2.8 : 1.4 })(0); S.fog.near = 60; S.fog.far = 260;
  const step = [], at = (i, name, x, z, ry, s = 1) => { const g = w.put(name, [x, h(x, z) - .05, z], ry, s); (step[i] ||= []).push(g); return g; };
  at(0, 'fire', 0, 0, 0); at(0, 'cabin', -6.4, -1.8, .95); at(1, 'kennel', -4.6, 5.2, 2.1); at(1, 'kennel', -7.2, 4.2, 1.8); at(2, 'workshop', 7.6, -.6, -1.15); at(3, 'glasshouse', 5.6, 6.6, 0); at(4, 'cabin', -10.4, 1.4, 1.35, .95); at(5, 'hall', -.6, -9.2, 0, 1.05); at(6, 'belfry', 7.4, -8.4, -.4, 1.15); at(7, 'tree', -7.6, -8.4, 0, .82);
  [[2.6, 3.2], [-2.7, 3], [3.6, -2.8], [-3.2, -4.4], [1.4, 7.6], [9.6, 3.4], [-9.6, -3.6], [4.2, -6]].forEach(([x, z], i) => at(8, 'lampPost', x, z, i * .9));
  const pits = [[0, 1.4, 0, 0], [-4.7, 1.6, -.4, 0], [5.6, 1.6, .4, 2], [5.6, 2.4, 6.6, 3], [-.6, 2.4, -4.4, 5], [-6.8, 3.4, -6.4, 7], [2.4, 2.6, 3.6, 8]].map(([x, y, z, i], q) => ({ i, l: w.glow([x, h(x, z) + y, z], '#ffac48', q ? 34 : 46, q ? 13 : 17), b: q ? 34 : 46 }));
  // trees, sleigh, dogs, neighbours
  const k = new Kit(); for (let i = 0; i < 90; i++) { const a = i * 2.4, r = 17 + Math.pow(hash(i, 3), .7) * 62, x = Math.cos(a) * r, z = Math.sin(a) * r * .9 - 12, s = .8 + hash(i, 1) * .9; if (z > 20 || (z < -46 && Math.abs(x) < 30) || Math.hypot(x, z) < 15 || (x > 9 && x < 24 && z < 0)) continue; k.use(get('pine', w.lod), { p: [x, h(x, z) - .25, z], r: [0, i, 0], s }); } S.add(k.build(style));
  w.put('sled', [2.9, h(2.9, 10) + .02, 9.6], -.9); const dogs = []; for (const [x, z, r] of [[-3.0, 7.4, .6], [-1.8, 8.1, -.5], [.9, 4.6, 2.6]]) { const d = runner(w, 'dog', S); d.position.set(x, h(x, z), z); d.rotation.y = r; dogs.push(d); }
  const folk = [[1.9, 1.9, 3.9, 0], [-2.0, 1.2, 1.9, 0], [4.7, 2.2, -.6, 2], [-1.6, -4.2, .3, 5], [6.4, 3.4, 2.4, 3]].map(([x, z, r, i]) => { const g = at(i, 'musher', x, z, r); if (style.keys) w.put('key', [0, 1.12, -.22], 0, .55, g).rotation.x = -Math.PI / 2; return g; });
  // the camp on the hill
  const camp = new Kit(), glow = []; for (let r = 0; r < 3; r++) for (let c = -2; c < 3; c++) { const x = c * 11.5 + r * 3 + 1, z = -62 - r * 10; camp.use(get('shed', w.lod), { p: [x, h(x, z) + .2, z], r: [0, .55, 0], s: 1.05 }); }
  const cg = camp.build(style, { shadow: false }); S.add(cg); cg.children.forEach(m => { if (m.name === 'camp') { m.material = m.material.clone(); glow.push(m.material); } });
  const ski = new THREE.Group(); S.add(ski); w.put('skier', [0, 0, 0], 0, 1.15, ski); const sc = scarf(w, ski, [0, 1.2, .1]);
  const smoke = specks(110, col(style, 'cloud').clone().multiplyScalar(gil ? .35 : .9)), snow = specks(170, col(style, 'snow').clone()), sparks = specks(26, new THREE.Color('#ffb050').multiplyScalar(gil ? 5 : 1.4)); S.add(smoke, snow, sparks);
  w.shadow(V(0, 0, -1), 19); const grown = step.map(() => 0); let was = null;
  w.update = (t, st) => {
    const dt = was === null ? 9 : clamp(t - was, 0, .3); was = t; const n = st?.built ?? 6;
    step.forEach((gs, i) => { grown[i] = clamp(grown[i] + (i < n ? dt * 1.5 : -dt * 2.5)); const u = grown[i], s = u <= 0 ? 0 : 1 + 2.1 * Math.pow(u - 1, 3) + 1.1 * Math.pow(u - 1, 2); gs.forEach(g => { g.visible = u > .01; g.userData.s ??= g.scale.x; g.scale.setScalar(Math.max(.001, g.userData.s * s)); }); });
    pits.forEach((p, i) => { if (p.l) p.l.intensity = p.b * style.light.warm / 60 * grown[p.i] * (1 + Math.sin(t * 8 + i * 2) * .05 + Math.sin(t * 13 + i) * .04); });
    const lit = 1 - grown.reduce((a, b) => a + b, 0) / grown.length; glow.forEach(m => m.color.setScalar(gil ? .03 + lit * 1.6 : style.id === 'woodcut' ? (lit > .35 ? 1 : lit * 2) : .12 + lit * 1.1));
    dogs.forEach((d, i) => { d.visible = grown[i > 1 ? 0 : 1] > .5; d.userData.run(t * .5 + i, .35, .12); }); folk.forEach((g, i) => { g.rotation.y += Math.sin(t * .7 + i * 2) * .002; });
    const u = (t * .055) % 1, zz = mix(-52, 7, u), xx = 16 + Math.sin(u * 22) * 3.2 - smooth(.7, 1, u) * 4, c = Math.cos(u * 22); ski.position.set(xx, h(xx, zz), zz); ski.rotation.set(.12, c * .6, -c * .4, 'YXZ'); sc(t);
    smoke.fill(i => { const a = (t * .11 + hash(i, 1)) % 1, q = i % 4, on = grown[[0, 2, 5, 4][q]], x = [-5.6, 7.9, .4, -9.7][q], z = [-1.8, .2, -10.6, 1.0][q], y = [3.9, 4.6, 6.6, 3.9][q]; return [x + a * 2.4 + Math.sin(i + t) * a * .5, y + a * 5.5, z, .35 + a * 1.7, on * .5 * (1 - a) * smooth(0, .1, a)]; });
    snow.fill(i => [(hash(i, 1) - .5) * 44 + Math.sin(t * .5 + i) * .6, 15 - ((t * (1 + hash(i, 3)) + hash(i, 4) * 16) % 16), (hash(i, 2) - .5) * 44, .07 + hash(i, 5) * .06, .8]);
    sparks.fill(i => { const a = (t * .5 + hash(i, 1)) % 1; return [Math.sin(i * 7 + t) * .3 * a + (hash(i, 2) - .5) * .5, .5 + a * 3.4, Math.cos(i * 5 + t) * .3 * a, .06, grown[0] * (1 - a)]; });
    w.focus = V(0, 1.6, -1.6);
  };
  w.view = t => ({ yaw: -.42 + Math.sin(t * .1) * .3, pitch: .19 + Math.sin(t * .14) * .03, dist: 38, look: V(.6, 4.4, -3) });
  w.tell = t => ({ yaw: .02 + Math.sin(t * .1) * .1, pitch: .115, dist: 52, look: V(1, 4.6, -14), fov: 27 });
  return w;
}

export const MAKE = { tundra, clouds, santa, settlement };

// Camera: a gentle film move by default, plus whatever I J K L have added.
export function shoot(w, t, user = {}, tell = 0) {
  const a = w.view(t), b = w.tell(t), e = tell * tell * (3 - 2 * tell), M = (x, y) => mix(x, y, e), asp = w.camera.aspect, wide = asp < 1 ? mix(w.inside ? 1.4 : 2.6, 1, asp) : 1;
  const yaw = M(a.yaw, b.yaw) + (user.yaw || 0), pitch = clamp(M(a.pitch, b.pitch) + (user.pitch || 0), w.inside ? -.12 : -.04, 1.35), dist = M(a.dist * wide, b.dist) * (user.zoom || 1);
  const look = a.look.clone().add(w.focus).lerp(b.at || b.look.clone().add(w.focus), e);
  const p = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(look);
  if (w.inside) { p.z = Math.max(p.z, -1.9); p.y = Math.max(p.y, .25); }
  if (w.floor) p.y = Math.max(p.y, w.floor(p.x, p.z) + .9); // never under the snow
  w.camera.fov = M(40, b.fov || 40); w.camera.position.copy(p); w.camera.lookAt(look);
}
