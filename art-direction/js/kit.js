// Shape tools. Everything in these studies is built in code from smooth blended shapes,
// lathes, tubes and curved extrusions, so nothing comes out as a cube.
import * as THREE from '../vendor/three.module.min.js';

// ---------- small maths ----------
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 3) * .17;

// ---------- colour keys: a shape says "snow" or "coat", a style says what colour that is ----------
const ids = {}, names = [];
export const keyId = k => { if (!(k in ids)) { ids[k] = names.length; names.push(k); } return ids[k]; };
export const keyName = i => names[i];
const CLASS = { lamp: 'glow', window: 'glow', campwin: 'camp', furnace: 'glow', gold: 'metal', iron: 'metal', steel: 'metal', glass: 'glass', ice: 'ice', snow: 'snow', cloud: 'snow' };

// ---------- blended solids ----------
export const E = (key, c, r, o = {}) => ({ t: 0, key, c, r, ...o });          // ellipsoid
export const C = (key, a, b, ra, rb = ra, o = {}) => ({ t: 1, key, a, b, ra, rb, ...o }); // tapered capsule
export const T = (key, c, R, r, o = {}) => ({ t: 2, key, c, R, r, sy: o.sy || 1, ...o }); // ring lying flat
export const mirror = list => list.flatMap(p => {
  const f = v => v && [-v[0], v[1], v[2]];
  return [p, { ...p, c: f(p.c), a: f(p.a), b: f(p.b) }];
});
function dist(p, x, y, z) {
  if (p.t === 0) {
    let dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
    if (p.tilt) { const c = Math.cos(p.tilt), s = Math.sin(p.tilt); [dy, dz] = [dy * c + dz * s, dz * c - dy * s]; }
    const a = dx / p.r[0], b = dy / p.r[1], c = dz / p.r[2], k0 = Math.hypot(a, b, c);
    const k1 = Math.hypot(a / p.r[0], b / p.r[1], c / p.r[2]);
    return k1 < 1e-9 ? -Math.min(...p.r) : k0 * (k0 - 1) / k1;
  }
  if (p.t === 1) {
    const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2], L = bx * bx + by * by + bz * bz || 1e-9;
    const h = clamp(((x - p.a[0]) * bx + (y - p.a[1]) * by + (z - p.a[2]) * bz) / L);
    return Math.hypot(x - p.a[0] - bx * h, y - p.a[1] - by * h, z - p.a[2] - bz * h) - mix(p.ra, p.rb, h);
  }
  let dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
  if (p.tilt) { const c = Math.cos(p.tilt), s = Math.sin(p.tilt); [dy, dz] = [dy * c + dz * s, dz * c - dy * s]; }
  return Math.hypot(Math.hypot(dx, dz * (p.oz || 1)) - p.R, dy / p.sy) - p.r;
}
function field(prims, k0, x, y, z) {
  let d = 1e9;
  for (const p of prims) {
    const e = dist(p, x, y, z), k = p.k ?? k0;
    if (d > 1e8) { d = e; continue; }
    const h = Math.max(k - Math.abs(d - e), 0) / (k || 1);
    d = Math.min(d, e) - h * h * k / 4;
  }
  return d;
}
// Turns blended solids into triangles (naive surface nets).
export function solid(prims, cell, k = .06, edge = cell * .8) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of prims) {
    const pts = p.t === 1 ? [[p.a, p.ra], [p.b, p.rb]] : [[p.c, p.t ? p.R + p.r : Math.max(...p.r)]];
    for (const [c, r] of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - r); hi[i] = Math.max(hi[i], c[i] + r); }
  }
  const pad = cell * 2 + k * .3, n = [];
  for (let i = 0; i < 3; i++) { lo[i] -= pad; n[i] = Math.ceil((hi[i] + pad - lo[i]) / cell) + 1; }
  const [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), at = (i, j, l) => i + nx * (j + ny * l), B = 4;
  for (let c = 0; c < nz; c += B) for (let b = 0; b < ny; b += B) for (let a = 0; a < nx; a += B) {
    const m = (B - 1) / 2, d = field(prims, k, lo[0] + (a + m) * cell, lo[1] + (b + m) * cell, lo[2] + (c + m) * cell);
    const far = Math.abs(d) > cell * B * 1.5 + k * .5;
    for (let l = c; l < Math.min(nz, c + B); l++) for (let j = b; j < Math.min(ny, b + B); j++) for (let i = a; i < Math.min(nx, a + B); i++)
      V[at(i, j, l)] = far ? d : field(prims, k, lo[0] + i * cell, lo[1] + j * cell, lo[2] + l * cell);
  }
  const vid = new Int32Array(V.length).fill(-1), P = [];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const cut = (i0, j0, l0, i1, j1, l1) => {
      const p = V[at(i0, j0, l0)], q = V[at(i1, j1, l1)];
      if (p < 0 === q < 0) return;
      const t = p / (p - q); sx += mix(i0, i1, t); sy += mix(j0, j1, t); sz += mix(l0, l1, t); c++;
    };
    for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) {
      cut(i, j + u, l + v, i + 1, j + u, l + v); cut(i + u, j, l + v, i + u, j + 1, l + v); cut(i + u, j + v, l, i + u, j + v, l + 1);
    }
    if (c) { vid[at(i, j, l)] = P.length / 3; P.push(lo[0] + sx / c * cell, lo[1] + sy / c * cell, lo[2] + sz / c * cell); }
  }
  const count = P.length / 3, N = new Float32Array(count * 3), KA = new Uint8Array(count), KB = new Uint8Array(count), M = new Float32Array(count), e = cell * .5;
  for (let v = 0; v < count; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    const g = new THREE.Vector3(field(prims, k, x + e, y, z) - field(prims, k, x - e, y, z), field(prims, k, x, y + e, z) - field(prims, k, x, y - e, z), field(prims, k, x, y, z + e) - field(prims, k, x, y, z - e)).normalize();
    N.set([g.x, g.y, g.z], v * 3);
    let da = 1e9, db = 1e9, a = 0, b = 0;
    for (const p of prims) {
      const d = dist(p, x, y, z) - (p.pri || 0), id = keyId(p.key);
      if (d < da) { if (id !== a) { db = da; b = a; } da = d; a = id; } else if (id !== a && d < db) { db = d; b = id; }
    }
    KA[v] = a; KB[v] = db > 1e8 ? a : b; M[v] = db > 1e8 ? 0 : .5 * (1 - clamp((db - da) / edge));
  }
  const I = [];
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[at(i, j, l)] < 0;
    if (s !== V[at(i + 1, j, l)] < 0) quad(vid[at(i, j - 1, l - 1)], vid[at(i, j, l - 1)], vid[at(i, j, l)], vid[at(i, j - 1, l)], s);
    if (s !== V[at(i, j + 1, l)] < 0) quad(vid[at(i - 1, j, l - 1)], vid[at(i - 1, j, l)], vid[at(i, j, l)], vid[at(i, j, l - 1)], s);
    if (s !== V[at(i, j, l + 1)] < 0) quad(vid[at(i - 1, j - 1, l)], vid[at(i, j - 1, l)], vid[at(i, j, l)], vid[at(i - 1, j, l)], s);
  }
  const m = I.length, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), a = new Uint8Array(m), b = new Uint8Array(m), w = new Float32Array(m);
  I.forEach((v, q) => { for (let c = 0; c < 3; c++) { pos[q * 3 + c] = P[v * 3 + c]; nor[q * 3 + c] = N[v * 3 + c]; } a[q] = KA[v]; b[q] = KB[v]; w[q] = M[v]; });
  return { pos, nor, a, b, w };
}

// ---------- kits: parts in, one mesh per material class out ----------
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
export class Kit {
  constructor() { this.parts = []; }
  add(key, geo, o = {}) {
    const s = o.s ?? 1, S = Array.isArray(s) ? s : [s, s, s];
    m4.compose(new THREE.Vector3(...(o.p || [0, 0, 0])), q4.setFromEuler(e4.set(...(o.r || [0, 0, 0]))), new THREE.Vector3(...S));
    if (geo.isBufferGeometry) {
      const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, id = keyId(key);
      geo = { pos: g.attributes.position.array, nor: g.attributes.normal.array, a: new Uint8Array(n).fill(id), b: new Uint8Array(n).fill(id), w: new Float32Array(n) };
    }
    this.parts.push({ g: geo, m: m4.clone() });
    return this;
  }
  use(kit, o = {}) { // place another kit inside this one
    const s = o.s ?? 1, S = Array.isArray(s) ? s : [s, s, s];
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...S));
    for (const q of kit.parts) this.parts.push({ g: q.g, m: M.clone().multiply(q.m) });
    return this;
  }
  geometry() {
    if (this.done) return this.done;
    const by = {}, p = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const { g, m } of this.parts) {
      nm.getNormalMatrix(m); const flip = m.determinant() < 0;
      for (let t = 0; t < g.a.length; t += 3) {
        const c = by[CLASS[keyName(g.a[t])] || 'solid'] ||= { pos: [], nor: [], a: [], b: [], w: [] };
        for (const o of flip ? [0, 2, 1] : [0, 1, 2]) {
          const i = t + o;
          p.fromArray(g.pos, i * 3).applyMatrix4(m); c.pos.push(p.x, p.y, p.z);
          p.fromArray(g.nor, i * 3).applyMatrix3(nm).normalize(); c.nor.push(p.x, p.y, p.z);
          c.a.push(g.a[i]); c.b.push(g.b[i]); c.w.push(g.w[i]);
        }
      }
    }
    return this.done = by;
  }
  build(style, o = {}) {
    const G = new THREE.Group(), by = this.geometry();
    for (const cls in by) {
      const c = by[cls], known = (this.made ||= {})[style.id + cls]; let g = known;
      if (!g) {
      const n = c.a.length, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const A = style.colour(keyName(c.a[i])), B = c.w[i] ? style.colour(keyName(c.b[i])) : A, w = c.w[i];
        col[i * 3] = mix(A.r, B.r, w); col[i * 3 + 1] = mix(A.g, B.g, w); col[i * 3 + 2] = mix(A.b, B.b, w);
      }
      if (style.flat) for (let i = 0; i < n * 3; i += 9) for (let k = 0; k < 3; k++) { const v = (col[i + k] + col[i + 3 + k] + col[i + 6 + k]) / 3; col[i + k] = col[i + 3 + k] = col[i + 6 + k] = v; }
      g = this.made[style.id + cls] = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      const mat = style.material(cls);
      const mesh = o.count ? new THREE.InstancedMesh(g, mat, o.count) : new THREE.Mesh(g, mat);
      const lit = cls !== 'glow' && cls !== 'camp' && cls !== 'glass';
      mesh.castShadow = lit && o.shadow !== false; mesh.receiveShadow = lit; mesh.name = cls;
      if (o.count) mesh.frustumCulled = false;
      G.add(mesh);
    }
    return G;
  }
}
export function place(group, i, p, ry = 0, s = 1, rx = 0) { // set one copy of an instanced kit
  const S = Array.isArray(s) ? s : [s, s, s];
  m4.compose(new THREE.Vector3(...p), q4.setFromEuler(e4.set(rx, ry, 0)), new THREE.Vector3(...S));
  for (const c of group.children) { c.setMatrixAt(i, m4); c.instanceMatrix.needsUpdate = true; }
}

// ---------- curved shapes ----------
const v3 = p => new THREE.Vector3(...p);
export const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.max(5, n * .7 | 0));
export const cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const ring = (R, r, n = 20, arc = TAU, m = 7) => new THREE.TorusGeometry(R, r, m, n, arc);
export const tube = (pts, r, n = 24, m = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3)), n, r, m);
export const lathe = (pts, n = 24) => { const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(pts.length * 3), n); return g; };
export const turned = (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export function ex(draw, depth, o = {}) { // curved outline pushed into a solid, centred on z
  const s = new THREE.Shape(); draw(s);
  const g = new THREE.ExtrudeGeometry(s, { depth, curveSegments: o.n || 10, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: o.bs || 2, steps: o.steps || 1 });
  g.translate(0, 0, -depth / 2); return g;
}
export const arch = (w, h) => s => { s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath(); };
export { THREE };
