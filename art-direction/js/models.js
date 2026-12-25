// The cast and the buildings. One set of shapes, shared by every style.
import { THREE, TAU, E, C, T, mirror, solid, Kit, ball, cyl, ring, tube, lathe, turned, ex, arch, hash, mix } from './kit.js';

const cache = {};
export const get = (name, lod) => cache[name + lod] ||= make[name](lod === 'lo' ? { cell: 2.1, n: 7, lo: true } : { cell: 1, n: 16, lo: false });
const S = (L, prims, cell, k, e) => solid(prims, cell * L.cell, k, e);
const kit = (...raws) => { const k = new Kit(); raws.forEach(r => k.add('x', r)); return k; };

const make = {
  // ---------- huskies ----------
  dog: L => kit(S(L, [
    E('huskyD', [0, .63, .2], [.165, .19, .27]), E('huskyD', [0, .63, -.2], [.14, .165, .27]),
    E('huskyL', [0, .535, .14], [.135, .14, .3]), E('huskyL', [0, .56, .4], [.115, .16, .09]),
    C('huskyD', [0, .7, .34], [0, .93, .54], .125, .105), C('huskyL', [0, .62, .43], [0, .86, .61], .1, .085),
    E('huskyD', [0, .985, .6], [.12, .1, .13]), ...mirror([E('huskyL', [.055, .935, .665], [.062, .06, .07])]),
    C('huskyL', [0, .93, .7], [0, .905, .835], .058, .036), E('black', [0, .928, .872], [.024, .02, .02], { k: .01, pri: .012 }),
    ...mirror([C('huskyD', [.066, 1.06, .56], [.082, 1.18, .535], .046, .01, { k: .03 }), E('eye', [.05, .985, .712], [.019, .019, .015], { k: .004, pri: .012 }), E('huskyL', [.045, 1.035, .69], [.022, .014, .02], { k: .01, pri: .008 })]),
    C('huskyD', [0, .74, -.4], [0, .92, -.54], .055, .075), C('huskyD', [0, .92, -.54], [0, 1.07, -.44], .075, .07), C('huskyL', [0, 1.07, -.44], [0, 1.04, -.32], .062, .03),
    T('red', [0, .8, .42], .118, .018, { tilt: -.75, k: .008, pri: .015 }),
  ], .026, .055)),
  dogUp: L => kit(S(L, [C('huskyD', [0, 0, 0], [0, -.24, 0], .075, .042)], .024, .02)),
  dogLo: L => kit(S(L, [C('huskyL', [0, 0, 0], [0, -.26, 0], .036, .028), E('huskyL', [0, -.275, .025], [.04, .028, .058])], .02, .03)),

  // ---------- reindeer ----------
  deer: L => {
    const k = kit(S(L, [
      E('deer', [0, 1.12, .28], [.25, .29, .42]), E('deer', [0, 1.14, -.36], [.23, .27, .4]), E('deerL', [0, .97, 0], [.18, .17, .5]),
      C('deerL', [0, 1.15, .55], [0, 1.6, .86], .22, .15), E('deerL', [0, 1.16, .72], [.13, .24, .14]), C('deer', [0, 1.35, .5], [0, 1.68, .8], .14, .12),
      E('deer', [0, 1.74, .96], [.125, .125, .2]), C('deer', [0, 1.71, 1.04], [0, 1.6, 1.28], .1, .066), E('deerL', [0, 1.585, 1.3], [.068, .06, .06]), E('black', [0, 1.605, 1.352], [.036, .028, .022], { k: .01, pri: .012 }),
      ...mirror([C('deer', [.1, 1.8, .86], [.27, 1.83, .8], .035, .045, { k: .03 }), E('black', [.105, 1.765, 1.02], [.022, .026, .026], { k: .004, pri: .01 })]),
      C('deerL', [0, 1.22, -.72], [0, 1.1, -.82], .07, .03),
      T('red', [0, 1.33, .67], .225, .032, { tilt: -.9, k: .01, pri: .02 }),
    ], .042, .11));
    for (const s of [1, -1]) { // antlers sweep back, then up and forward
      const a = (...p) => p.map(q => [q[0] * s, q[1], q[2]]);
      k.add('antler', tube(a([.06, 1.84, .86], [.2, 2.05, .68], [.38, 2.4, .62], [.36, 2.74, .86]), .026, L.lo ? 7 : 14, L.lo ? 4 : 6));
      k.add('antler', tube(a([.12, 1.94, .77], [.13, 2.02, .98], [.1, 2.12, 1.14]), .02, 5, 4));
      k.add('antler', tube(a([.31, 2.24, .63], [.42, 2.38, .44], [.44, 2.52, .38]), .018, 5, 4));
      k.add('antler', tube(a([.38, 2.5, .66], [.5, 2.68, .72], [.52, 2.84, .82]), .017, 5, 4));
      k.add('antler', tube(a([.38, 2.6, .73], [.3, 2.78, .74], [.27, 2.9, .72]), .015, 5, 4));
    }
    for (let i = -2; i < 3; i++) k.add('gold', ball(.035, 7), { p: [Math.sin(i * .6) * .235, 1.33 - Math.cos(i * .6) * .17 + .05, .67 + Math.cos(i * .6) * .19] });
    return k;
  },
  deerUp: L => kit(S(L, [C('deer', [0, 0, 0], [0, -.42, 0], .13, .06)], .036, .03)),
  deerLo: L => kit(S(L, [C('deerL', [0, 0, 0], [0, -.48, 0], .05, .036), C('black', [0, -.5, .01], [0, -.56, .03], .045, .055)], .03, .03)),

  // ---------- people ----------
  musher: L => kit(S(L, [
    C('coat', [0, .92, 0], [0, 1.32, .06], .2, .19), C('coat', [0, .72, 0], [0, .95, 0], .235, .2), T('fur', [0, .68, 0], .19, .042, { k: .02 }),
    ...mirror([C('cloth', [.1, .7, 0], [.11, .38, .05], .095, .075), C('cloth', [.11, .38, .05], [.11, .1, -.01], .075, .06), E('leather', [.11, .06, .04], [.07, .065, .13]),
      C('coat', [.19, 1.36, .06], [.3, 1.12, .2], .085, .07), C('coat', [.3, 1.12, .2], [.27, 1.1, .47], .07, .06), E('leather', [.27, 1.11, .54], [.065, .06, .075], { k: .02 })]),
    E('coat', [0, 1.6, .06], [.17, .19, .17]), T('fur', [0, 1.6, .16], .115, .05, { tilt: 1.35, k: .03 }), E('skin', [0, 1.59, .17], [.095, .115, .07], { k: .01, pri: .01 }),
    E('black', [.038, 1.61, .24], [.014, .016, .01], { k: .002, pri: .012 }), E('black', [-.038, 1.61, .24], [.014, .016, .01], { k: .002, pri: .012 }),
    T('red', [0, 1.42, .09], .115, .05, { k: .02, pri: .02 }),
  ], .034, .06)),
  skier: L => {
    const k = kit(S(L, [
      C('coat2', [0, .72, -.12], [0, 1.02, .16], .19, .18), T('fur', [0, .64, -.18], .17, .036, { k: .02, tilt: -.7 }),
      ...mirror([C('cloth', [.1, .66, -.14], [.13, .42, .2], .1, .075), C('cloth', [.13, .42, .2], [.13, .13, -.04], .075, .058), E('leather', [.13, .09, .02], [.068, .07, .14]),
        C('coat2', [.19, 1.06, .16], [.36, .82, .18], .08, .066), C('coat2', [.36, .82, .18], [.34, .8, .46], .066, .055), E('leather', [.34, .8, .5], [.06, .06, .06], { k: .02 })]),
      E('coat2', [0, 1.28, .32], [.155, .17, .165]), T('fur', [0, 1.27, .42], .105, .045, { tilt: 1.25, k: .03 }), E('skin', [0, 1.26, .43], [.09, .105, .065], { k: .01, pri: .01 }),
    ], .034, .06));
    for (const s of [1, -1]) {
      k.add('wood', tube([[s * .13, .02, -.85], [s * .13, .015, .1], [s * .13, .03, .85], [s * .13, .2, 1.12]], .035, 12, 5), { s: [1, .55, 1] });
      k.add('steel', tube([[s * .36, .82, .5], [s * .52, .4, -.28], [s * .62, .12, -.8]], .012, 4, 4));
    }
    return k;
  },
  worker: L => kit(S(L, [
    C('worker', [0, .62, 0], [0, 1.12, .12], .21, .2), C('worker', [0, .3, 0], [0, .62, 0], .24, .21), ...mirror([C('workerD', [.1, .4, 0], [.1, .08, .02], .09, .075), C('worker', [.2, 1.12, .12], [.24, .82, .26], .08, .06)]),
    E('workerD', [0, 1.33, .22], [.13, .14, .13]), E('sack', [0, 1.12, -.26], [.27, .3, .23], { k: .03 }), C('sack', [0, 1.36, -.2], [.02, 1.5, -.14], .07, .05, { k: .05 }),
  ], .055, .08)),

  workerKey: L => new Kit().use(make.worker(L)).add('gold', ring(.13, .04, 9), { p: [.15, 1.62, -.3] }).add('gold', ring(.13, .04, 9), { p: [-.15, 1.62, -.3] }).add('gold', cyl(.04, .04, .4, 6), { p: [0, 1.5, -.28] }),

  // ---------- Santa ----------
  santaBody: L => {
    const k = kit(S(L, [
      C('red', [0, .2, 0], [0, 1.15, 0], .5, .36, { k: .1 }), E('red', [0, 1.05, .08], [.43, .4, .4], { k: .14 }), C('red', [-.2, 1.62, 0], [.2, 1.62, 0], .2, .2, { k: .16 }), E('red', [0, 1.4, .02], [.4, .34, .32], { k: .14 }),
      T('furw', [0, .1, 0], .5, .1, { k: .02 }), C('furw', [0, .15, .5], [0, .75, .465], .065, .06, { k: .02, pri: .02 }), C('furw', [0, .75, .465], [0, 1.4, .33], .06, .055, { k: .02, pri: .02 }),
      T('furw', [0, 1.74, .01], .2, .1, { k: .05 }),
      // right arm across the heart, left arm holding out the list
      C('red', [-.36, 1.6, 0], [-.6, 1.2, .1], .155, .135), C('red', [-.6, 1.2, .1], [-.26, 1.27, .42], .135, .11), T('furw', [-.26, 1.27, .42], .075, .058, { k: .02, tilt: 1.2 }), E('glove', [-.13, 1.31, .5], [.085, .1, .065], { k: .03 }),
      C('red', [.36, 1.6, 0], [.6, 1.22, .06], .155, .135), C('red', [.6, 1.22, .06], [.66, 1.36, .4], .135, .11), T('furw', [.665, 1.37, .43], .085, .058, { k: .02, tilt: 1.3 }), E('glove', [.665, 1.4, .56], [.085, .09, .085], { k: .03 }),
      T('leather', [0, 1.0, .06], .4, .055, { sy: 1.4, k: .01, pri: .03 }),
    ], .036, .07));
    // buckle: a bell with a keyhole in it, the emblem of the whole place
    k.add('gold', turned([[0, .1], [.03, .1], [.045, .07], [.06, -.02], [.095, -.06], [0, -.06]], L.n), { p: [0, 1.0, .53], s: [1.15, 1.15, .4] });
    k.add('black', ball(.014, 8), { p: [0, 1.02, .555] }); k.add('black', cyl(.006, .015, .045, 6), { p: [0, .99, .562] });
    // a ring of keys, half lost under the coat
    k.add('gold', ring(.07, .009, 16), { p: [-.4, .84, .3], r: [0, -.7, 0] });
    [-.3, 0, .28].forEach((a, i) => k.use(get('key', L.lo ? 'lo' : 'hi'), { p: [-.4 + a * .13, .69 + Math.abs(a) * .04, .31 + i * .012], r: [0, -.7, a], s: .17 }));
    // the list: it runs out of his hand, down and along the floor
    const pts = [], n = 26, w = .19;
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(t < .12 ? [.1 - t, 1.6 - t * .8, .62] : t < .7 ? [0, mix(1.52, .06, (t - .12) / .58), .66 + Math.sin(t * 9) * .03] : [Math.sin((t - .7) * 9) * .14, .035 + Math.abs(Math.sin((t - .7) * 16)) * .05, .66 + (t - .7) * 3.6]); }
    const g = new THREE.PlaneGeometry(1, 1, 1, n), a = g.attributes.position;
    for (let i = 0; i <= n; i++) for (let s = 0; s < 2; s++) a.setXYZ(i * 2 + s, .665 + pts[i][0] + (s ? w : -w), pts[i][1], pts[i][2]);
    g.computeVertexNormals(); k.add('paper', g);
    for (let i = 3; i < 17; i++) k.add('ink', new THREE.PlaneGeometry(.2 + hash(i) * .1, .013), { p: [.665 - .03, mix(1.5, .1, i / 17), .672 + Math.sin((.12 + i / 17 * .58) * 9) * .03 + .012] });
    return k;
  },
  santaHead: L => santaHead(L, false),
  santaHeadAwake: L => santaHead(L, true),

  // ---------- sleighs ----------
  sled: L => { // the player's: light, fast, all bent ash and rope
    const k = new Kit(), n = L.lo ? 12 : 26, m = L.lo ? 5 : 8;
    for (const s of [1, -1]) {
      k.add('wood', tube([[s * .36, .05, -1.35], [s * .36, .045, 0], [s * .36, .06, 1.1], [s * .33, .3, 1.62], [s * .2, .55, 1.72]], .036, n, m));
      k.add('steel', tube([[s * .36, .015, -1.35], [s * .36, .01, 0], [s * .36, .02, 1.05]], .018, 6, 4));
      for (const z of [-.75, -.1, .6]) k.add('wood', tube([[s * .36, .06, z], [s * .33, .3, z + .02], [s * .3, .44, z + .05]], .026, 4, 5));
      k.add('wood', tube([[s * .31, .45, -.95], [s * .31, .44, .3], [s * .27, .47, 1.1], [s * .2, .56, 1.7]], .028, n, 6));
      k.add('wood', tube([[s * .36, .06, -1.0], [s * .34, .62, -.92], [s * .32, 1.02, -.7], [s * .2, 1.12, -.64], [0, 1.14, -.62]], .03, n, m));
      k.add('wood', tube([[s * .34, .72, -.88], [s * .33, .7, -.2], [s * .31, .62, .45], [s * .28, .46, .95]], .02, n, 5));
      for (let i = 0; i < 6; i++) k.add('rope', tube([[s * .31, .45, -.7 + i * .27], [s * .335, .69 - i * .03, -.58 + i * .27]], .009, 2, 4));
    }
    for (let i = 0; i < 9; i++) k.add('wood2', new THREE.CapsuleGeometry(.028, .56, 2, 6), { p: [0, .455, -.9 + i * .24], r: [0, 0, Math.PI / 2] });
    k.add('x', S(L, [E('sack', [0, .62, -.35], [.24, .18, .3]), E('coat2', [.02, .62, .2], [.23, .15, .26], { k: .02 }), C('sack', [-.18, .56, .6], [.18, .56, .6], .09, .09, { k: .02 }), T('rope', [0, .62, -.35], .245, .014, { oz: .82, k: .004 })], .035, .05));
    k.use(get('lantern', L.lo ? 'lo' : 'hi'), { p: [0, .56, 1.76], s: .8 });
    return k;
  },
  sleigh: L => { // his gift: heavy, swan-backed, gilded, and lovely
    const k = new Kit(), side = s => { s.moveTo(-1.15, .55); s.bezierCurveTo(-1.45, .9, -1.55, 1.5, -1.2, 1.75); s.bezierCurveTo(-.95, 1.9, -.75, 1.6, -.62, 1.25); s.bezierCurveTo(-.4, .85, .1, .8, .5, .95); s.bezierCurveTo(.95, 1.12, 1.15, 1.45, 1.45, 1.4); s.bezierCurveTo(1.65, 1.35, 1.6, 1.12, 1.45, 1.15); s.bezierCurveTo(1.3, 1.0, 1.35, .6, .85, .45); s.lineTo(-.8, .42); s.quadraticCurveTo(-1.05, .44, -1.15, .55); };
    k.add('red', ex(side, .95, { bevel: .06, n: L.lo ? 4 : 12 }), { r: [0, -Math.PI / 2, 0] });
    k.add('redD', ball(.52, L.n), { p: [0, 1.1, -.1], s: [.8, .42, 1.1] });
    k.add('furw', ball(.42, L.n), { p: [0, 1.22, -.82], s: [1, .75, .35] });
    const rim = [[-1.15, .55], [-1.44, 1.0], [-1.42, 1.55], [-1.15, 1.78], [-.85, 1.65], [-.62, 1.25], [-.2, .9], [.5, .97], [1.0, 1.26], [1.4, 1.42], [1.58, 1.28], [1.42, 1.14]];
    for (const s of [1, -1]) {
      k.add('gold', tube(rim.map(p => [s * .545, p[1], p[0]]), .035, L.lo ? 22 : 60, L.lo ? 5 : 8));
      k.add('gold', tube([[s * .48, .12, -1.7], [s * .48, .06, -1.1], [s * .48, .05, .6], [s * .48, .16, 1.5], [s * .48, .62, 2.0], [s * .48, .95, 1.8], [s * .48, .85, 1.62], [s * .48, .72, 1.72]], .042, L.lo ? 24 : 60, L.lo ? 5 : 8));
      for (const z of [-.85, 0, .8]) k.add('gold', tube([[s * .48, .06, z - .22], [s * .52, .3, z - .05], [s * .5, .46, z]], .026, 6, 5)), k.add('gold', tube([[s * .48, .06, z + .22], [s * .52, .3, z + .05], [s * .5, .46, z]], .026, 6, 5));
      k.add('gold', ring(.16, .018, L.lo ? 10 : 20), { p: [s * .565, .78, .55], r: [0, Math.PI / 2, 0] }); k.add('gold', ring(.1, .016, L.lo ? 9 : 16), { p: [s * .565, .78, .55], r: [0, Math.PI / 2, 0] });
      k.use(get('lantern', L.lo ? 'lo' : 'hi'), { p: [s * .62, 1.5, 1.42] });
    }
    k.use(get('gift', 'lo'), { p: [.16, 1.5, -1.05], s: .8, r: [.1, .4, 0] }); k.use(get('gift', 'lo'), { p: [-.2, 1.46, -1.0], s: .62, r: [0, -.3, .1] });
    return k;
  },
  gift: L => {
    const k = new Kit(), q = s => { const a = .22, r = .05; s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a); };
    k.add('gift', ex(q, .34, { bevel: .03 }), { p: [0, .25, 0] }); k.add('gold', ring(.235, .02, 4, TAU, 5), { p: [0, .25, 0], r: [0, 0, Math.PI / 4], s: [1.36, 1.36, 2] });
    for (const s of [1, -1]) k.add('gold', ring(.07, .02, 9, TAU, 5), { p: [s * .07, .56, 0], r: [0, .5 * s, .5 * s] });
    return k;
  },
  lantern: L => new Kit().add('iron', turned([[.07, 0], [.075, .02], [.05, .03]], 8)).add('lamp', turned([[.045, .03], [.062, .1], [.045, .18]], 8)).add('iron', turned([[.075, .18], [.05, .22], [.012, .26], [0, .3]], 8)),
  lampPost: L => new Kit().add('iron', tube([[0, -.6, 0], [0, 1.6, 0], [.04, 2.3, 0], [.3, 2.55, 0], [.48, 2.4, 0]], .035, 14, 6)).use(get('lantern', L.lo ? 'lo' : 'hi'), { p: [.48, 1.95, 0], s: 1.6 }).add('snow', ball(.1, 7), { p: [.48, 2.42, 0], s: [1, .5, 1] }),
  key: L => new Kit().add('gold', ring(.16, .045, 14), { p: [.19, .55, 0] }).add('gold', ring(.16, .045, 14), { p: [-.19, .55, 0] }).add('gold', cyl(.045, .045, .6, 8), { p: [0, .22, 0] }).add('gold', ball(.07, 8), { p: [0, .46, 0] }),

  // ---------- land ----------
  pine: L => {
    const k = new Kit(), n = L.lo ? 7 : 14, tiers = 5; k.add('wood', cyl(.09, .16, 1.4, 7), { p: [0, .4, 0] });
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), R = mix(1.35, .36, t), h = mix(1.35, .95, t), y = .75 + i * .82;
      for (const [key, o, sc] of [['pine', 0, 1], ['snow', .27, .84]]) {
        const g = turned([[0, h], [R * .22, h * .62], [R * .62, h * .2], [R, -.16], [R * .55, -.04], [0, .02]], n), a = g.attributes.position;
        for (let v = 0; v < a.count; v++) { const an = Math.atan2(a.getZ(v), a.getX(v)), w = 1 + .16 * Math.sin(an * 5 + i * 2) + .08 * Math.sin(an * 9 + i); a.setX(v, a.getX(v) * w); a.setZ(v, a.getZ(v) * w); a.setY(v, a.getY(v) - (w - 1) * .35); }
        g.computeVertexNormals(); k.add(key, g, { p: [0, y + o, 0], s: [sc, key === 'snow' ? .92 : 1, sc] });
      }
    }
    return k;
  },
  rock: L => kit(S(L, [E('rock', [0, .1, 0], [1.1, .7, .8]), E('rock', [.7, .1, .2], [.7, .95, .6]), E('snow', [.1, .75, .05], [.95, .3, .7], { k: .1 })], .13, .1)),
  puffA: L => kit(S(L, puff(1), .13, .34)), puffB: L => kit(S(L, puff(2), .13, .34)), puffC: L => kit(S(L, puff(3), .13, .34)),
  bunker: L => { // a rich man's hole in the snow, with a view
    const k = new Kit(), n = L.lo ? 14 : 34;
    k.add('snow', turned([[0, 3.3], [2.2, 3.05], [4.2, 2.2], [5.9, .7], [7.4, -.6]], n)); k.add('stone', turned([[4.4, 2.35], [4.75, 2.2], [4.7, 1.0], [4.3, .9]], n), { p: [0, -.25, .35] });
    k.add('window', new THREE.CylinderGeometry(4.5, 4.45, .62, n, 1, true, -1.25, 2.5), { p: [0, 1.5, .55] });
    for (let i = -5; i < 6; i++) k.add('iron', cyl(.05, .05, .66, 5), { p: [Math.sin(i * .25) * 4.53, 1.5, .55 + Math.cos(i * .25) * 4.53] });
    k.add('gold', turned([[0, 1.1], [.06, .9], [.1, .5], [.3, .1], [.34, 0]], 8), { p: [0, 3.2, 0] });
    return k;
  },
  tower: L => { // bell-roofed tower, for the wall and the sky city
    const k = new Kit(), n = L.lo ? 10 : 24;
    k.add('marble', turned([[1.55, -3], [1.35, 0], [1.12, 1.2], [1.05, 5], [1.35, 5.4], [1.4, 5.8]], n)); k.add('gold', ring(1.42, .07, n), { p: [0, 5.8, 0], r: [Math.PI / 2, 0, 0] });
    k.add('window', cyl(.92, .92, 1.5, n, true), { p: [0, 6.5, 0] }); for (let i = 0; i < 8; i++) k.add('marble', cyl(.1, .13, 1.6, 6), { p: [Math.cos(i * TAU / 8) * 1.18, 6.6, Math.sin(i * TAU / 8) * 1.18] });
    k.add('roof', lathe([[1.75, 7.2], [1.4, 7.5], [.95, 8.3], [.78, 9.2], [.45, 9.9], [.05, 10.2]], n)); k.add('gold', lathe([[.05, 10.1], [.22, 10.5], [.06, 10.9], [.02, 12]], 8));
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .3; k.add('window', ex(arch(.36, .95), .08, { n: 5 }), { p: [Math.sin(a) * 1.08, 3 + (i % 2) * 1.0, Math.cos(a) * 1.08], r: [0, a, 0] }); }
    return k;
  },

  // ---------- settlement ----------
  cabin: L => house(L, 2.6, 1.35, 3.8, 2.5), hall: L => house(L, 4.2, 1.9, 7.2, 3.9, true), kennel: L => house(L, 1.5, .7, 1.9, 1.3),
  glasshouse: L => {
    const k = new Kit(), n = L.lo ? 12 : 26; k.add('stone', turned([[2.35, -.4], [2.4, .35], [2.2, .42], [2.15, 0]], n)); k.add('glass', new THREE.SphereGeometry(2.2, n, 8, 0, TAU, 0, Math.PI / 2), { p: [0, .35, 0] });
    for (let i = 0; i < 6; i++) k.add('iron', ring(2.22, .04, L.lo ? 10 : 20, Math.PI, 5), { p: [0, .35, 0], r: [0, i * Math.PI / 6, 0] });
    k.add('iron', ring(1.75, .035, n), { p: [0, 1.68, 0], r: [Math.PI / 2, 0, 0] }); k.add('gold', ball(.16, 8), { p: [0, 2.6, 0] });
    for (let i = 0; i < 9; i++) k.add(i % 3 ? 'leaf' : 'gift', ball(.45, 8), { p: [Math.cos(i * 2.4) * (.5 + i * .13), .55 + hash(i) * .5, Math.sin(i * 2.4) * (.5 + i * .13)], s: [1, 1.25, 1] });
    k.add('lamp', ball(.18, 8), { p: [0, 1.7, 0] }); return k;
  },
  workshop: L => { const k = house(L, 3.2, 1.7, 4.6, 2.6); k.add('wood', ring(1.0, .09, 14), { p: [1.95, 1.0, .6], r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 4; i++) k.add('wood', cyl(.05, .05, 2, 5), { p: [1.95, 1, .6], r: [i * Math.PI / 4, 0, 0] }); for (let i = 0; i < 7; i++) k.add('wood2', cyl(.17, .17, 1.6, 7), { p: [-2.3 + (i % 2) * .1, .15 + Math.floor(i / 3) * .3, -.4 + (i % 3) * .36], r: [0, 0, Math.PI / 2] }); return k; },
  belfry: L => {
    const k = new Kit(), n = L.lo ? 8 : 18; k.add('stone', turned([[1.5, -.5], [1.25, .5], [1.0, 3.4], [1.25, 3.7]], n)); for (let i = 0; i < 6; i++) k.add('wood', cyl(.09, .1, 1.5, 6), { p: [Math.cos(i * TAU / 6) * 1.0, 4.4, Math.sin(i * TAU / 6) * 1.0] });
    k.add('gold', turned([[0, .75], [.16, .74], [.26, .5], [.34, .15], [.52, 0]], n), { p: [0, 4.0, 0] }); k.add('roof', turned([[1.55, 5.0], [1.0, 5.5], [.6, 6.6], [.02, 8]], n)); k.add('snow', turned([[1.42, 5.24], [.92, 5.74], [.52, 6.8], [.02, 8.15]], n)); k.add('gold', ball(.13, 8), { p: [0, 8.2, 0] });
    k.add('wood2', ex(arch(.8, 1.5), .15, { n: 6 }), { p: [0, 0, 1.33] }); k.add('window', ex(arch(.35, .8), .1, { n: 5 }), { p: [0, 2.2, 1.13] }); return k;
  },
  fire: L => { const k = new Kit(); for (let i = 0; i < 10; i++) k.add('rock', ball(.2, 6), { p: [Math.cos(i * TAU / 10) * .95, .05, Math.sin(i * TAU / 10) * .95], s: [1, .8, 1] }); for (let i = 0; i < 6; i++) k.add('wood', cyl(.07, .09, 1.2, 6), { p: [Math.cos(i * 1.05) * .22, .4, Math.sin(i * 1.05) * .22], r: [Math.sin(i * 1.05) * .5, 0, -Math.cos(i * 1.05) * -.5] }); k.add('lamp', turned([[0, 0], [.3, .12], [.26, .5], [.1, .95], [0, 1.35]], 7), { p: [0, .1, 0] }); k.add('furnace', turned([[0, 0], [.42, .1], [.34, .4], [.12, .7], [0, .95]], 7), { p: [0, .06, 0] }); return k; },
  tree: L => { const k = new Kit().use(get('pine', L.lo ? 'lo' : 'hi'), { s: [1.9, 1.75, 1.9] }); for (let i = 0; i < 44; i++) { const t = i / 44, a = i * 2.4, r = mix(2.35, .35, t); k.add(i % 4 ? 'lamp' : 'gold', ball(i % 4 ? .085 : .15, 6), { p: [Math.cos(a) * r, 1.35 + t * 7, Math.sin(a) * r] }); } k.add('lamp', ball(.26, 8), { p: [0, 9.0, 0] }); return k; },
  shed: L => { // the camp: one shape, repeated, cold
    const k = new Kit(), n = L.lo ? 8 : 18; k.add('shed', new THREE.CylinderGeometry(1.5, 1.5, 9, n, 1, false, 0, Math.PI), { r: [0, 0, Math.PI / 2], s: [1.25, 1, 1] }); k.add('snow', new THREE.CylinderGeometry(1.6, 1.6, 8.7, 8, 1, false, Math.PI * .27, Math.PI * .46), { r: [0, 0, Math.PI / 2], s: [1.25, 1, 1] });
    for (let i = 0; i < 7; i++) k.add('campwin', ball(.17, 6), { p: [-3.6 + i * 1.2, .72, 1.36], s: [1.3, 1, .5] }); k.add('campwin', ball(.3, 7), { p: [4.5, .7, 0], s: [.3, 1.3, 1] }); k.add('shed', cyl(.2, .3, 2.8, 8), { p: [-3, 2.4, 0] }); return k;
  },
  colossus: L => { // his statue over the sky city: a present in one hand, and the keys behind his back
    const k = kit(S(L, [
      C('statue', [0, .5, 0], [0, 4.2, 0], 1.55, 1.2, { k: .4 }), C('statue', [-.7, 5.4, 0], [.7, 5.4, 0], .72, .72, { k: .6 }), E('statue', [0, 4.2, .15], [1.35, 1.6, 1.2], { k: .5 }),
      E('statue', [0, 6.7, .1], [.62, .72, .62], { k: .2 }), E('statue', [0, 5.85, .62], [.6, 1.1, .42], { k: .25 }), E('statue', [0, 4.95, .72], [.36, .7, .26], { k: .3 }), T('statue', [0, 7.1, .08], .6, .19, { k: .08, tilt: -.12 }), C('statue', [0, 7.2, 0], [0, 8.1, -.25], .52, .2, { k: .1 }), C('statue', [0, 8.1, -.25], [.1, 7.7, -.8], .2, .1, { k: .1 }), E('statue', [0, 6.68, .75], [.12, .13, .14], { k: .06 }),
      C('statue', [1.2, 5.4, 0], [2.0, 6.1, .7], .5, .42, { k: .25 }), C('statue', [2.0, 6.1, .7], [2.1, 7.6, 1.1], .42, .32, { k: .2 }), E('statue', [2.1, 7.95, 1.15], [.34, .3, .32], { k: .15 }),
      C('statue', [-1.2, 5.4, 0], [-1.75, 4.1, -.55], .5, .42, { k: .25 }), C('statue', [-1.75, 4.1, -.55], [-.5, 3.7, -1.45], .4, .3, { k: .2 }), E('statue', [-.35, 3.7, -1.5], [.32, .32, .28], { k: .15 }), T('statue', [0, .35, 0], 1.6, .3, { k: .1 }),
    ], .15, .3));
    k.use(get('gift', 'hi'), { p: [2.1, 8.15, 1.15], s: 2.4, r: [0, .4, 0] });
    k.add('gold', ring(.55, .07, 20), { p: [-.3, 3.15, -1.85] }); [-.55, 0, .55].forEach(a => k.use(get('key', 'hi'), { p: [-.3 + a * 1.9, 1.05 + Math.abs(a) * .75, -2.0 - Math.abs(a) * .2], r: [0, 0, a], s: 2 }));
    return k;
  },
};

function puff(seed) {
  const p = []; for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, r = Math.sqrt(i / 9) * 1.5, s = mix(.85, .42, i / 9) * (.8 + hash(i, seed) * .45); p.push(E('cloud', [Math.cos(a) * r * 1.25, s * .5, Math.sin(a) * r], [s * 1.1, s * .95, s])); } p.push(E('cloudS', [0, -.05, 0], [2.1, .32, 1.6])); return p;
}
function santaHead(L, awake) {
  const k = kit(S(L, [
    E('skin', [0, .24, .03], [.185, .215, .19]), ...mirror([E('cheek', [.095, .2, .175], [.062, .052, .045], { k: .04 }), E('beard', [.17, .2, -.01], [.055, .17, .12], { k: .04 })]), E('beard', [0, .17, -.1], [.19, .2, .13], { k: .05 }),
    E('cheek', [0, .215, .235], [.045, .042, .048], { k: .02 }),
    // beard in heavy locks, down to the belt
    E('beard', [0, .02, .16], [.205, .17, .13], { k: .06 }), C('beard', [0, -.05, .2], [0, -.52, .3], .17, .07, { k: .06 }), ...mirror([C('beard', [.1, .02, .18], [.13, -.38, .27], .1, .045, { k: .035 }), C('beard', [.17, .08, .1], [.2, -.2, .2], .075, .035, { k: .035 }), C('beard', [.05, -.1, .27], [.055, -.62, .34], .065, .025, { k: .025 }),
      C('beard', [.02, .145, .25], [.13, .1, .235], .042, .04, { k: .02 }), C('beard', [.13, .1, .235], [.235, .145, .17], .038, .012, { k: .02 }), C('beard', [.045, .35, .205], [.14, .325, .165], .026, .012, { k: .012 })]),
    E('lip', [0, .098, .275], [.036, .011, .014], { k: .004, pri: .012 }),
    T('furw', [0, .4, .0], .165, .075, { k: .03, tilt: -.16 }), C('red', [0, .44, -.01], [0, .74, -.06], .175, .11, { k: .05 }), C('red', [0, .74, -.06], [-.1, .86, -.2], .11, .07, { k: .05 }), C('red', [-.1, .86, -.2], [-.24, .68, -.3], .07, .03, { k: .05 }),
  ], .02, .05));
  for (const s of [1, -1]) {
    if (awake) { k.add('eyewhite', ball(.034, 10), { p: [s * .073, .268, .19], s: [1.1, .75, .6] }); k.add('lamp', ball(.019, 8), { p: [s * .073, .266, .208] }); }
    else k.add('black', tube([[s * .038, .262, .218], [s * .055, .277, .224], [s * .078, .28, .216], [s * .105, .262, .198]], .0095, 8, 5)); // smiling, and shut
  }
  k.add('gold', turned([[0, .05], [.012, .05], [.02, .03], [.028, 0], [.045, -.02], [0, -.02]], L.n), { p: [-.25, .62, -.3], s: 1.3 });
  return k;
}
function house(L, w, h, l, rh, grand) {
  const k = new Kit(), logs = Math.round(h / .27), n = L.lo ? 6 : 9, r = h / logs / 2 * 1.08;
  for (let i = 0; i < logs; i++) for (const s of [1, -1]) { const y = r + i * h / logs, o = .06 * Math.sin(i * 2.1); k.add('wall', cyl(r, r, l + .35 + o, n), { p: [s * w / 2, y, 0], r: [Math.PI / 2, 0, 0] }); k.add('wall', cyl(r, r, w + .35 - o, n), { p: [0, y + r * .5, s * l / 2], r: [0, 0, Math.PI / 2] }); }
  const gable = s => { s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * .18, rh * .32, 0, rh * .96); s.quadraticCurveTo(w * .18, rh * .32, w / 2, 0); s.closePath(); };
  k.add('wood', ex(gable, l + .1, { n: 6 }), { p: [0, h, 0] });
  const e = w / 2 + .42, roof = (up, t, cut) => s => { s.moveTo(-e + cut, -.3 + up); s.quadraticCurveTo(-w * .2, rh * .34 + up, 0, rh + .06 + up); s.quadraticCurveTo(w * .2, rh * .34 + up, e - cut, -.3 + up); s.lineTo(e - cut + .03, -.3 + up + t); s.quadraticCurveTo(w * .22, rh * .36 + up + t * 1.2, 0, rh + .1 + up + t * 1.6); s.quadraticCurveTo(-w * .22, rh * .36 + up + t * 1.2, -e + cut - .03, -.3 + up + t); s.closePath(); };
  k.add('roof', ex(roof(0, .1, 0), l + .8, { n: 7, bevel: .02 }), { p: [0, h, 0] }); const lie = u => { const v = 1 - u; return [v * v * -e + 2 * v * u * -w * .2, v * v * -.3 + 2 * v * u * rh * .34 + u * u * (rh + .06)]; }; // a point on the roof, eave to ridge
  k.add('snow', ex(s => { const a = [], b = []; for (let i = 0; i <= 8; i++) { const u = .2 + i * .1, [x, y] = lie(u), f = i / 8; a.push([x, y + .12]); b.push([x, y + .2 + .2 * Math.sin(Math.min(1, f * 3) * 1.57)]); } const all = [...a, ...a.slice(0, -1).reverse().map(p => [-p[0], p[1]]), ...b.map(p => [-p[0], p[1]]), ...b.slice(0, -1).reverse()]; all.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); }, l + .3, { bevel: .05 }), { p: [0, h, 0] });
  for (const s of [1, -1]) { k.add('wood2', tube([[0, h + rh + .1, s * (l / 2 + .3)], [0, h + rh + .5, s * (l / 2 + .55)], [0, h + rh + .85, s * (l / 2 + .5)], [0, h + rh + .8, s * (l / 2 + .28)]], .06, 8, 5)); k.add('window', ex(arch(w * .16, rh * .34), .08, { n: 5 }), { p: [0, h + rh * .12, s * (l / 2 + .08)] }); }
  k.add('wood2', ex(arch(w * .27, h * .92), .1, { n: 6 }), { p: [0, 0, l / 2 + r + .03] }); k.add('red', ex(arch(w * .21, h * .82), .1, { n: 6 }), { p: [0, 0, l / 2 + r + .07] });
  const c = Math.max(1, Math.round(l / 2)); for (let i = 0; i < c; i++) for (const s of [1, -1]) k.add('window', ex(arch(.42, .62), .06, { n: 5 }), { p: [s * (w / 2 + r + .01), h * .34, (i - (c - 1) / 2) * 1.7], r: [0, Math.PI / 2, 0] });
  k.add('stone', cyl(.2, .27, rh * .9 + .5, 8), { p: [w * .24, h + rh * .62, -l * .2] }); k.add('snow', ball(.26, 7), { p: [w * .24, h + rh * 1.07 + .28, -l * .2], s: [1, .4, 1] });
  if (grand) { for (const s of [1, -1]) { k.add('gold', ring(.32, .05, 14), { p: [0, h + rh * .62, s * (l / 2 + .12)] }); k.use(get('lantern', 'lo'), { p: [s * .8, h * .6, l / 2 + .35], s: 1.3 }); } }
  return k;
}
