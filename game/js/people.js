// Part 9: Bespoke rounded-Kit characters with unmistakable silhouettes, bare-paper faces,
// visible hands, headwear/hair, and tools/props. Zero cubes/boxes.
// Camp workers (Petra, Tomas, Sora) are drawn with the highest care and reused as distinct settlement hands.
// Five Bunker Row residents wear bespoke indoor clothes with no hoods.
// Three neighbours (Maren, Olav, Bram) have individual faces, headwear, and builds (not everyone wears red).

import {
  THREE, TAU, Kit, E, C, T, mirror, solid,
  ball, cyl, ring, tube, turned, ex, arch,
} from '../../art-direction/js/kit.js';
import { get } from '../../art-direction/js/models.js';
import { h, PLACES } from './land.js';
import { NEIGHBOURS, CAMP_WORKERS } from '../content/talk.js';

// Shared high-contrast crisp ink facial marks on a clean bare-paper sculpted head.
// Every face prints pure bare paper (`skin` = #f2f2f2) with dark ink eyes, brows, nose shadow, and mouth!
export function makeFaceMarks(style, y = 1.62, z = 0.255, opts = {}) {
  const k = new Kit();
  const eyeY = y + (opts.eyeOff || 0);
  const eyeX = opts.eyeSpan || 0.052;
  const eyeR = opts.eyeR || 0.017;
  // Crisp ink pupils + upper eyelids
  for (const s of [1, -1]) {
    k.add('black', ball(eyeR, 8), { p: [s * eyeX, eyeY, z] });
    // Expressive brow line (tired/steady/arched/stern per character)
    const browTilt = (opts.browTilt || 0) * s;
    k.add('black', tube([
      [s * (eyeX - 0.028), eyeY + 0.036 - browTilt, z - 0.006],
      [s * eyeX, eyeY + 0.044, z - 0.002],
      [s * (eyeX + 0.028), eyeY + 0.034 + browTilt, z - 0.012],
    ], 0.007, 5, 4));
    // Subtle tired under-eye crease for adult camp workers
    if (opts.tired) {
      k.add('ink', tube([
        [s * (eyeX - 0.022), eyeY - 0.024, z - 0.008],
        [s * (eyeX + 0.018), eyeY - 0.028, z - 0.012],
      ], 0.0045, 4, 4));
    }
  }
  // Sculpted bare-paper nose bridge & tip shadow
  k.add('skin', ball(0.024, 7), { p: [0, eyeY - 0.032, z + 0.018], s: [0.85, 1.35, 1.1] });
  k.add('ink', ball(0.011, 6), { p: [0, eyeY - 0.052, z + 0.014], s: [1.3, 0.55, 0.7] });

  // Mouth (calm, wry, stern, warm)
  const mCurve = opts.mouthCurve ?? -0.006;
  const mW = opts.mouthW || 0.042;
  k.add('black', tube([
    [-mW, eyeY - 0.095, z - 0.006],
    [0, eyeY - 0.095 + mCurve, z + 0.006],
    [mW, eyeY - 0.095, z - 0.006],
  ], 0.0075, 6, 4));

  // Optional moustache / monocle / spectacles
  if (opts.moustache) {
    for (const s of [1, -1]) {
      k.add('black', tube([
        [0, eyeY - 0.072, z + 0.012],
        [s * 0.042, eyeY - 0.074, z + 0.008],
        [s * 0.078, eyeY - 0.088, z - 0.012],
      ], 0.014, 6, 5));
    }
  }
  if (opts.monocle) {
    k.add('gold', ring(0.034, 0.006, 12), { p: [eyeX, eyeY, z + 0.016] });
    k.add('gold', tube([[eyeX + 0.034, eyeY, z + 0.016], [eyeX + 0.055, eyeY - 0.14, z - 0.01]], 0.004, 5, 4));
  }
  if (opts.spectacles) {
    for (const s of [1, -1]) k.add('iron', ring(0.034, 0.006, 12), { p: [s * eyeX, eyeY, z + 0.016] });
    k.add('iron', cyl(0.004, 0.004, eyeX * 1.1, 5), { p: [0, eyeY + 0.004, z + 0.016], r: [0, 0, Math.PI / 2] });
  }
  return k.build(style, { shadow: false });
}

// Helper: build a clean adult figure from sculpted Kit primitives (zero cubes!) with crisp bare-paper face & visible hands.
function makeCharacterKit(id, lo = false) {
  const k = new Kit();
  const n = lo ? 8 : 14;
  const cell = lo ? 0.062 : 0.036;
  const addBody = (prims) => k.add('x', solid(prims, cell, 0.022));
  // Crisp sculpted bare-paper head + ears + chin built separately from torso so neck/jawlines stay razor-sharp!
  const addHead = (headY, rx = 0.122, ry = 0.145, rz = 0.132, zOff = 0.04, extraPrims = []) => {
    k.add('x', solid([
      E('skin', [0, headY, zOff], [rx, ry, rz]),
      E('skin', [0, headY - ry * 0.62, zOff + rz * 0.22], [rx * 0.62, ry * 0.42, rz * 0.62], { k: 0.018 }), // sculpted chin/jaw
      ...mirror([E('skin', [rx * 0.96, headY - 0.01, zOff - 0.01], [0.026, 0.042, 0.024], { k: 0.008 })]),  // ears
      ...extraPrims,
    ], lo ? 0.044 : 0.024, 0.014));
  };

  let headY = 1.62;
  let faceZ = 0.19;
  let faceOpts = {};

  if (id === 'petra' || id === 'handA') {
    // PETRA (Woodcarver — 1.72 m, upright slender adult, apron, coiled hair bun + braid, holding carved toy & chisel!)
    headY = 1.60; faceZ = 0.18;
    faceOpts = { tired: true, browTilt: 0.004, mouthCurve: 0.002 };
    const coatKey = id === 'handA' ? 'coat2' : 'coat';
    addBody([
      C(coatKey, [0, 0.96, 0], [0, 1.38, 0.02], 0.155, 0.148),
      C('wall', [0, 0.42, 0.02], [0, 0.96, 0.02], 0.24, 0.168),
      C('skin', [0, 1.38, 0.02], [0, 1.49, 0.03], 0.052, 0.048),
      ...mirror([
        C('cloth', [0.09, 0.46, 0], [0.09, 0.08, 0], 0.068, 0.054),
        E('leather', [0.09, 0.06, 0.05], [0.06, 0.055, 0.12]),
      ]),
      // Left arm extended cleanly holding half-carved wooden toy horse; right hand holding woodcarving chisel!
      C(coatKey, [-0.18, 1.34, 0.02], [-0.32, 1.08, 0.14], 0.062, 0.052),
      C(coatKey, [-0.32, 1.08, 0.14], [-0.38, 1.14, 0.28], 0.052, 0.044),
      E('skin', [-0.40, 1.16, 0.34], [0.048, 0.042, 0.058]),
      C(coatKey, [0.18, 1.34, 0.02], [0.30, 1.08, 0.12], 0.062, 0.052),
      C(coatKey, [0.30, 1.08, 0.12], [0.24, 1.04, 0.32], 0.052, 0.044),
      E('skin', [0.23, 1.04, 0.38], [0.048, 0.042, 0.058]),
    ]);
    addHead(headY, 0.122, 0.146, 0.132, 0.04, [
      E('black', [0, headY + 0.068, -0.015], [0.134, 0.105, 0.142]),
      E('black', [-0.075, headY + 0.082, 0.06], [0.072, 0.042, 0.068]), // parted hair sweep
      E('black', [0.075, headY + 0.082, 0.06], [0.072, 0.042, 0.068]),
      E('black', [0, headY - 0.02, -0.155], [0.095, 0.088, 0.092]),    // prominent low chignon bun
    ]);
    // Kerchief headband + trailing side braid over left shoulder!
    k.add('wall', ring(0.136, 0.020, n), { p: [0, headY + 0.048, 0.01], r: [0.45, 0, 0] });
    k.add('black', tube([[-0.11, headY - 0.04, -0.04], [-0.16, headY - 0.18, 0.05], [-0.15, headY - 0.34, 0.11]], 0.028, 7, 5));
    // Half-carved wooden toy horse held clearly out in left hand + long steel chisel in right hand!
    k.add('wood2', ball(0.095, 8), { p: [-0.42, 1.27, 0.36], s: [0.75, 0.9, 1.6] });
    k.add('wood2', cyl(0.038, 0.048, 0.20, 7), { p: [-0.42, 1.40, 0.44], r: [0.35, 0, 0] });
    k.add('wood', cyl(0.02, 0.022, 0.22, 6), { p: [0.24, 1.05, 0.40], r: [0.4, 0.5, 0.9] });
    k.add('steel', cyl(0.01, 0.018, 0.22, 5), { p: [0.14, 1.10, 0.44], r: [0.4, 0.5, 1.2] });

  } else if (id === 'tomas' || id === 'handB') {
    // TOMAS (Joiner/Tinker — 1.88 m, tall broad-shouldered adult, peaked cap, heavy open tool vest, hand saw!)
    headY = 1.74; faceZ = 0.20;
    faceOpts = { tired: true, browTilt: -0.004, mouthCurve: -0.004, moustache: id === 'tomas' };
    addBody([
      C('coat', [0, 1.02, 0], [0, 1.36, 0.02], 0.215, 0.225),
      C('cloth', [0, 0.68, 0], [0, 1.04, 0], 0.195, 0.215),
      C('skin', [0, 1.44, 0.02], [0, 1.60, 0.04], 0.068, 0.062),
      ...mirror([
        C('cloth', [0.11, 0.68, 0], [0.11, 0.10, 0], 0.092, 0.072),
        E('leather', [0.11, 0.07, 0.06], [0.075, 0.065, 0.145]),
      ]),
      C('coat', [-0.26, 1.45, 0], [-0.32, 1.12, 0.06], 0.082, 0.070),
      C('skin', [-0.32, 1.12, 0.06], [-0.28, 0.92, 0.22], 0.056, 0.048),
      E('skin', [-0.26, 0.88, 0.27], [0.056, 0.050, 0.068]),
      C('coat', [0.26, 1.45, 0], [0.35, 1.16, 0.14], 0.082, 0.070),
      C('skin', [0.35, 1.16, 0.14], [0.30, 1.06, 0.34], 0.056, 0.048),
      E('skin', [0.29, 1.06, 0.40], [0.056, 0.050, 0.068]),
    ]);
    addHead(headY, 0.132, 0.152, 0.142, 0.05, [
      E('cloth', [0, headY + 0.118, 0.025], [0.162, 0.072, 0.178]), // flat worker's cap crown
      ...mirror([E('black', [0.125, headY + 0.02, 0.01], [0.025, 0.055, 0.055])]), // sideburns
    ]);
    k.add('iron', ex(arch(0.25, 0.20), 0.024, { n: 8 }), { p: [0, headY + 0.085, 0.17], r: [Math.PI / 2 + 0.12, 0, 0] });
    if (id === 'tomas') {
      k.add('wood', ring(0.065, 0.018, 10), { p: [0.30, 1.06, 0.42], r: [0, Math.PI / 2, 0] });
      k.add('steel', ex(arch(0.15, 0.78), 0.014, { n: 5 }), { p: [0.32, 0.74, 0.56], r: [0.55, Math.PI / 2, 0] });
    } else {
      k.add('wood', cyl(0.022, 0.025, 0.55, 6), { p: [0.30, 1.18, 0.42], r: [0.2, 0, -0.25] });
      k.add('wood2', cyl(0.065, 0.065, 0.22, 8), { p: [0.36, 1.44, 0.46], r: [0, 0, Math.PI / 2 - 0.25] });
    }

  } else if (id === 'sora') {
    // SORA (Painter/Glazier — 1.60 m, compact build, tilted knit beret, short bob hair, belted smock, paint pot & brush!)
    headY = 1.49; faceZ = 0.18;
    faceOpts = { tired: true, eyeR: 0.019, browTilt: 0.006, mouthCurve: -0.002 };
    addBody([
      C('coat2', [0, 0.88, 0], [0, 1.28, 0.02], 0.158, 0.150),
      C('coat2', [0, 0.48, 0], [0, 0.90, 0], 0.26, 0.165),
      T('leather', [0, 0.92, 0], 0.168, 0.026, { k: 0.01 }),
      C('skin', [0, 1.29, 0.02], [0, 1.38, 0.03], 0.050, 0.048),
      ...mirror([
        C('cloth', [0.085, 0.48, 0], [0.085, 0.07, 0], 0.066, 0.052),
        E('leather', [0.085, 0.055, 0.045], [0.058, 0.05, 0.115]),
      ]),
      C('coat2', [-0.18, 1.24, 0], [-0.30, 0.92, 0.04], 0.062, 0.050),
      E('skin', [-0.34, 0.82, 0.08], [0.046, 0.042, 0.052]),
      C('coat2', [0.18, 1.24, 0], [0.28, 1.06, 0.16], 0.062, 0.050),
      C('coat2', [0.28, 1.06, 0.16], [0.26, 1.18, 0.34], 0.050, 0.042),
      E('skin', [0.26, 1.21, 0.38], [0.046, 0.042, 0.052]),
    ]);
    addHead(headY, 0.122, 0.140, 0.130, 0.04, [
      E('black', [0, headY + 0.025, -0.028], [0.148, 0.128, 0.142]),
      E('black', [-0.122, headY - 0.045, 0.005], [0.042, 0.095, 0.082]),
      E('black', [0.122, headY - 0.045, 0.005], [0.042, 0.095, 0.082]),
    ]);
    k.add('cloth', turned([[0, 0.11], [0.17, 0.09], [0.20, 0.03], [0.13, 0], [0, 0]], n), { p: [0.05, headY + 0.115, 0.02], r: [-0.1, 0, -0.34] });
    k.add('iron', ring(0.085, 0.012, 10, Math.PI), { p: [-0.36, 0.72, 0.08] });
    k.add('steel', cyl(0.095, 0.088, 0.22, 10), { p: [-0.36, 0.60, 0.08] });
    k.add('wood', cyl(0.012, 0.016, 0.42, 6), { p: [0.28, 1.32, 0.42], r: [0.3, 0, -0.22] });
    k.add('paper', turned([[0, 0.12], [0.035, 0.04], [0.018, 0], [0, 0]], 7), { p: [0.32, 1.52, 0.48], r: [0.3, 0, -0.22] });

  } else if (id === 'corwin') {
    // CORWIN ASHBY-THRALE (Bunker 1 — 1.96 m, tallest, barrel-chested, smoking-jacket lapel collar BELOW chin, monocle, wineglass!)
    headY = 1.82; faceZ = 0.21;
    faceOpts = { monocle: true, browTilt: -0.008, mouthCurve: 0.006, moustache: true };
    addBody([
      C('cloth', [0, 0.68, 0], [0, 1.40, 0.02], 0.265, 0.255),
      T('gold', [0, 1.02, 0.02], 0.275, 0.035, { k: 0.01 }),
      C('skin', [0, 1.52, 0.02], [0, 1.67, 0.04], 0.072, 0.068),
      ...mirror([
        C('black', [0.12, 0.68, 0], [0.12, 0.09, 0], 0.095, 0.072),
        E('leather', [0.12, 0.06, 0.06], [0.075, 0.06, 0.14]),
      ]),
      C('cloth', [-0.29, 1.48, 0], [-0.34, 1.14, 0.12], 0.092, 0.078),
      E('skin', [-0.22, 1.06, 0.26], [0.055, 0.05, 0.065]),
      C('cloth', [0.29, 1.48, 0], [0.46, 1.24, 0.14], 0.092, 0.078),
      C('cloth', [0.46, 1.24, 0.14], [0.54, 1.38, 0.26], 0.078, 0.066),
      E('skin', [0.56, 1.42, 0.30], [0.055, 0.05, 0.065]),
    ]);
    addHead(headY, 0.140, 0.160, 0.146, 0.05, [
      E('stone', [0, headY + 0.115, 0.0], [0.148, 0.105, 0.165]), // swept silver pompadour
      ...mirror([E('stone', [0.135, headY + 0.02, -0.02], [0.048, 0.085, 0.082])]),
    ]);
    // Smoking-jacket shawl collar cleanly around the SHOULDERS (y = 1.40..1.58, well below chin at 1.66!)
    k.add('wall', turned([[0.18, 0], [0.34, 0.12], [0.36, 0.17], [0.22, 0.06]], n), { p: [0, 1.42, -0.03] });
    k.add('glass', turned([[0.055, 0], [0.012, 0.02], [0.012, 0.16], [0.085, 0.24], [0.072, 0.36], [0.065, 0.36]], 10), { p: [0.58, 1.38, 0.32] });

  } else if (id === 'philippa') {
    // PHILIPPA VOSS (Bunker 2 — 1.76 m, poised tall sculpted hair bun with attached gold hairpin, wide evening shawl, floor-length gown!)
    headY = 1.64; faceZ = 0.185;
    faceOpts = { browTilt: 0.010, mouthCurve: 0.008 };
    addBody([
      C('coat', [0, 0.05, 0], [0, 1.02, 0], 0.42, 0.158),
      C('coat', [0, 1.02, 0], [0, 1.39, 0.02], 0.162, 0.180),
      C('skin', [0, 1.40, 0.02], [0, 1.51, 0.03], 0.048, 0.046),
      ...mirror([
        C('wall', [0.24, 1.34, 0], [0.38, 1.08, 0.10], 0.092, 0.082),
        C('coat', [0.34, 1.06, 0.12], [0.10, 1.02, 0.26], 0.058, 0.048),
      ]),
      E('skin', [0, 1.02, 0.29], [0.072, 0.044, 0.058]),
    ]);
    addHead(headY, 0.120, 0.145, 0.132, 0.04, [
      E('black', [0, headY + 0.078, -0.02], [0.135, 0.102, 0.138]),
      E('black', [0, headY + 0.215, -0.04], [0.102, 0.112, 0.102]), // towering chignon updo!
    ]);
    k.add('wall', turned([[0.16, 0.22], [0.44, 0.15], [0.46, 0.0], [0.36, -0.04]], n), { p: [0, 1.18, 0.02], s: [1.18, 1, 0.65] });
    // Long gold hairpin cleanly piercing top bun with pearl knob seated RIGHT ON the pin end!
    const pinAng = 1.18;
    const pinL = 0.24;
    k.add('gold', cyl(0.01, 0.01, pinL * 2, 6), { p: [0, headY + 0.22, -0.04], r: [0, 0, pinAng] });
    k.add('gold', ball(0.036, 8), { p: [-Math.sin(pinAng) * pinL, headY + 0.22 + Math.cos(pinAng) * pinL, -0.04] });
    k.add('paper', ring(0.11, 0.018, 14), { p: [0, 1.43, 0.05], r: [1.25, 0, 0] });

  } else if (id === 'dunstan') {
    // DUNSTAN OAKE (Bunker 3 — 1.60 m, short & wide round build, smooth domed bald head + crisp side ear-tufts, cardigan, teacup!)
    headY = 1.48; faceZ = 0.205;
    faceOpts = { browTilt: -0.006, mouthCurve: -0.008 };
    addBody([
      E('wood2', [0, 0.88, 0.02], [0.34, 0.36, 0.30]),
      C('cloth', [0, 1.12, 0.02], [0, 1.32, 0.02], 0.22, 0.145), // crisp turtleneck collar
      ...mirror([
        C('cloth', [0.14, 0.54, 0], [0.14, 0.08, 0], 0.105, 0.082),
        E('leather', [0.14, 0.06, 0.05], [0.085, 0.06, 0.135]),
      ]),
      C('wood2', [-0.32, 1.12, 0.02], [-0.38, 0.84, 0.04], 0.092, 0.078),
      E('skin', [-0.38, 0.78, 0.08], [0.054, 0.048, 0.058]),
      C('wood2', [0.32, 1.12, 0.02], [0.40, 0.96, 0.18], 0.092, 0.078),
      E('skin', [0.36, 0.96, 0.34], [0.054, 0.048, 0.058]),
    ]);
    addHead(headY, 0.142, 0.156, 0.145, 0.05, [
      ...mirror([E('stone', [0.158, headY - 0.005, 0.005], [0.052, 0.056, 0.076])]),
    ]);
    k.add('paper', cyl(0.11, 0.07, 0.02, 12), { p: [0.38, 0.99, 0.38] });
    k.add('paper', turned([[0.04, 0], [0.065, 0.07], [0.06, 0.08]], 10), { p: [0.38, 1.00, 0.38] });

  } else if (id === 'harriet') {
    // HARRIET PENN (Bunker 4 — 1.82 m, tall & angular, sculpted wave coiffure, round spectacles, asymmetric capelet, tall cane!)
    headY = 1.70; faceZ = 0.185;
    faceOpts = { spectacles: true, browTilt: 0.008, mouthCurve: -0.003 };
    addBody([
      C('cloth', [0, 0.92, 0], [0, 1.45, 0.01], 0.152, 0.172),
      C('skin', [0, 1.46, 0.02], [0, 1.58, 0.03], 0.050, 0.048),
      ...mirror([
        C('iron', [0.085, 0.92, 0], [0.085, 0.08, 0], 0.070, 0.050),
        E('leather', [0.085, 0.055, 0.05], [0.058, 0.05, 0.125]),
      ]),
      C('cloth', [-0.20, 1.42, 0], [-0.34, 1.16, 0.02], 0.062, 0.052),
      C('cloth', [-0.34, 1.16, 0.02], [-0.20, 0.98, 0.08], 0.052, 0.044),
      E('skin', [-0.18, 0.96, 0.10], [0.046, 0.042, 0.055]),
      C('cloth', [0.20, 1.42, 0], [0.34, 1.16, 0.06], 0.062, 0.052),
      C('cloth', [0.34, 1.16, 0.06], [0.42, 1.02, 0.12], 0.052, 0.044),
      E('skin', [0.44, 1.00, 0.14], [0.046, 0.044, 0.055]),
    ]);
    addHead(headY, 0.118, 0.148, 0.130, 0.04, [
      E('black', [-0.045, headY + 0.095, 0.005], [0.155, 0.088, 0.150]), // crisp asymmetric wave coiffure above brow
    ]);
    k.add('wall', turned([[0.15, 0.34], [0.32, 0.14], [0.38, 0.0], [0.20, 0.04]], n), { p: [-0.04, 1.14, 0.0], r: [0, 0, 0.18] });
    k.add('wood', cyl(0.018, 0.014, 1.04, 7), { p: [0.48, 0.50, 0.14], r: [0, 0, -0.05] });
    k.add('gold', ball(0.048, 9), { p: [0.50, 1.03, 0.14] });

  } else if (id === 'alastair') {
    // ALASTAIR GORSE (Bunker 5 — 1.88 m, very narrow gaunt scholarly frame, swallowtail coat, dangling brass pocket watch!)
    headY = 1.74; faceZ = 0.215;
    faceOpts = { browTilt: 0.005, mouthCurve: 0.002 };
    addBody([
      C('iron', [0, 0.98, 0], [0, 1.49, 0.05], 0.148, 0.152),
      C('skin', [0, 1.50, 0.06], [0, 1.62, 0.08], 0.048, 0.046),
      ...mirror([
        C('iron', [0.08, 0.98, 0], [0.08, 0.08, 0], 0.060, 0.046),
        E('leather', [0.08, 0.055, 0.05], [0.055, 0.05, 0.125]),
      ]),
      C('iron', [-0.18, 1.46, 0.05], [-0.20, 1.08, 0.04], 0.056, 0.046),
      E('skin', [-0.20, 0.96, 0.06], [0.045, 0.044, 0.052]),
      C('iron', [0.18, 1.46, 0.05], [0.34, 1.28, 0.14], 0.056, 0.046),
      C('iron', [0.34, 1.28, 0.14], [0.48, 1.44, 0.22], 0.046, 0.040),
      E('skin', [0.50, 1.48, 0.24], [0.045, 0.044, 0.050]),
    ]);
    addHead(headY, 0.114, 0.152, 0.130, 0.08, [
      E('stone', [0, headY + 0.092, 0.04], [0.124, 0.078, 0.136]),
      E('stone', [-0.085, headY + 0.122, 0.06], [0.058, 0.042, 0.058]),
    ]);
    // Crisp high white collar points framing gaunt neck
    k.add('paper', ring(0.085, 0.018, 12), { p: [0, 1.54, 0.07], r: [1.3, 0, 0] });
    for (const s of [1, -1]) {
      k.add('iron', ex(arch(0.14, 0.72), 0.035, { n: 6 }), { p: [s * 0.11, 0.34, -0.18], r: [-0.24, s * 0.18, s * 0.08] });
    }
    k.add('gold', tube([[0.50, 1.46, 0.24], [0.54, 1.26, 0.24]], 0.008, 4, 4));
    k.add('gold', cyl(0.075, 0.075, 0.026, 12), { p: [0.54, 1.18, 0.24], r: [Math.PI / 2, 0, 0] });

  } else if (id === 'maren') {
    // MAREN (Neighbour 1 — 1.66 m, quilted winter coat, tall knit bobble hat with big pom-pom, coil of rope on shoulder! NO red!)
    headY = 1.56; faceZ = 0.19;
    faceOpts = { browTilt: 0.006, mouthCurve: 0.009 };
    addBody([
      C('coat2', [0, 0.56, 0], [0, 1.34, 0.02], 0.25, 0.20),
      T('fur', [0, 1.36, 0.03], 0.155, 0.046, { k: 0.012 }),
      C('skin', [0, 1.38, 0.03], [0, 1.46, 0.04], 0.052, 0.050),
      ...mirror([
        C('cloth', [0.10, 0.58, 0], [0.10, 0.08, 0], 0.080, 0.064),
        E('leather', [0.10, 0.06, 0.05], [0.068, 0.06, 0.13]),
        C('coat2', [0.22, 1.28, 0.02], [0.30, 0.96, 0.08], 0.074, 0.060),
        E('glove', [0.30, 0.88, 0.12], [0.054, 0.050, 0.062]),
      ]),
    ]);
    addHead(headY, 0.126, 0.144, 0.134, 0.05);
    k.add('wall', turned([[0.15, 0], [0.145, 0.07], [0.11, 0.19], [0.03, 0.26], [0, 0.27]], n), { p: [0, headY + 0.075, 0.03] });
    k.add('furw', ball(0.074, 9), { p: [0, headY + 0.365, 0.02] });
    k.add('rope', ring(0.24, 0.042, 14), { p: [0.22, 1.26, 0.02], r: [0.2, 0.65, 0.35] });

  } else if (id === 'olav') {
    // OLAV (Neighbour 2 — 1.84 m, tall weathered fisherman, distinct ear-flap trapper hat, fishing rod, ONE red depot neck scarf!)
    headY = 1.72; faceZ = 0.20;
    faceOpts = { browTilt: -0.005, mouthCurve: 0.004 };
    addBody([
      C('coat', [0, 0.58, 0], [0, 1.35, 0.02], 0.22, 0.205),
      T('red', [0, 1.51, 0.04], 0.122, 0.038, { k: 0.012 }), // Olav's red depot neck scarf (recorded in red.js)
      C('skin', [0, 1.50, 0.04], [0, 1.60, 0.04], 0.058, 0.055),
      ...mirror([
        C('cloth', [0.11, 0.62, 0], [0.11, 0.09, 0], 0.086, 0.068),
        E('leather', [0.11, 0.065, 0.055], [0.072, 0.062, 0.14]),
      ]),
      C('coat', [-0.24, 1.44, 0], [-0.28, 1.06, 0.05], 0.078, 0.066),
      E('glove', [-0.28, 0.96, 0.08], [0.056, 0.052, 0.064]),
      C('coat', [0.24, 1.44, 0], [0.34, 1.14, 0.14], 0.078, 0.066),
      E('glove', [0.36, 1.08, 0.22], [0.056, 0.052, 0.064]),
    ]);
    addHead(headY, 0.130, 0.150, 0.138, 0.05);
    // Distinct fur ushanka crown & crisp twin hanging ear-flaps separated cleanly from cheeks!
    k.add('fur', turned([[0.165, 0], [0.175, 0.08], [0.14, 0.18], [0, 0.20]], n), { p: [0, headY + 0.065, 0.03] });
    for (const s of [1, -1]) {
      k.add('fur', new THREE.CapsuleGeometry(0.048, 0.19, 3, 7), { p: [s * 0.175, headY - 0.02, 0.02], r: [0, 0, s * 0.24] });
    }
    k.add('wood', tube([[0.36, 0.85, 0.22], [0.46, 1.75, 0.24], [0.64, 2.48, 0.34], [0.84, 2.52, 0.44]], 0.022, 10, 5));

  } else {
    // BRAM (Neighbour 3 — 1.76 m, burly woodsman, tall fur drum cap, crisp sculpted spade beard BELOW mouth, timber axe! NO red!)
    headY = 1.65; faceZ = 0.20;
    faceOpts = { browTilt: -0.008, mouthCurve: -0.002 };
    addBody([
      C('wood', [0, 0.64, 0], [0, 1.30, 0.02], 0.265, 0.235),
      T('fur', [0, 1.44, 0.02], 0.175, 0.046, { k: 0.014 }), // heavy fur collar (NO red scarf!)
      C('skin', [0, 1.44, 0.03], [0, 1.54, 0.04], 0.064, 0.060),
      ...mirror([
        C('cloth', [0.12, 0.64, 0], [0.12, 0.09, 0], 0.096, 0.076),
        E('leather', [0.12, 0.065, 0.055], [0.078, 0.065, 0.145]),
      ]),
      C('wood', [-0.28, 1.36, 0], [-0.34, 1.02, 0.04], 0.090, 0.076),
      E('glove', [-0.34, 0.94, 0.08], [0.060, 0.054, 0.066]),
      C('wood', [0.28, 1.36, 0], [0.36, 1.24, 0.12], 0.090, 0.076),
      E('glove', [0.34, 1.38, 0.22], [0.060, 0.054, 0.066]),
    ]);
    addHead(headY, 0.138, 0.152, 0.142, 0.05);
    // Crisp sculpted spade beard sitting cleanly BELOW his bare-paper cheeks & mouth!
    k.add('black', turned([[0, 0], [0.07, 0.05], [0.115, 0.14], [0.125, 0.19], [0, 0.16]], n), { p: [0, headY - 0.34, 0.09], s: [1.0, 1.0, 0.72] });
    // Tall cylindrical fur Cossack drum cap cleanly above his brows!
    k.add('fur', cyl(0.165, 0.175, 0.21, n), { p: [0, headY + 0.19, 0.03] });
    k.add('wood2', cyl(0.024, 0.028, 1.05, 7), { p: [0.34, 1.56, 0.08], r: [-0.45, 0, -0.18] });
    k.add('iron', ex(arch(0.24, 0.28), 0.045, { n: 6 }), { p: [0.42, 1.98, -0.14], r: [-0.45, Math.PI / 2, -0.18] });
  }

  return { kit: k, headY, faceZ, faceOpts };
}

// Build a complete named character Group with crisp bare-paper face marks & portrait metadata (`userData.headY`).
export function buildCharacter(id, style, lod = 'hi') {
  const { kit, headY, faceZ, faceOpts } = makeCharacterKit(id, lod === 'lo');
  const g = kit.build(style, { shadow: lod !== 'lo' });
  const marks = makeFaceMarks(style, headY + 0.015, faceZ, faceOpts);
  g.add(marks);
  g.userData.charId = id;
  g.userData.headY = headY;
  return g;
}

// Camp details: carved toy workbench, shift bell, tally slate, and locked boots (zero violence, zero cubes).
function makeCampDetails(style) {
  const k = new Kit();
  const bx = PLACES.camp.x - 4, bz = PLACES.camp.z - 14, by = h(bx, bz);
  k.add('wood2', new THREE.CapsuleGeometry(0.18, 2.2, 2, 7), { p: [bx, by + 0.85, bz], r: [0, 0, Math.PI / 2], s: [1, 1, 2.2] });
  for (const s of [1, -1]) k.add('wood', cyl(0.06, 0.07, 0.85, 6), { p: [bx + s * 0.9, by + 0.42, bz] });
  k.use(get('gift', 'lo'), { p: [bx - 0.5, by + 1.0, bz], s: 0.42 });
  k.add('wood', ball(0.11, 8), { p: [bx + 0.35, by + 1.1, bz], s: [1.3, 0.9, 0.8] });

  const sx = bx + 5.5, sz = bz - 1.5, sy = h(sx, sz);
  k.add('wood', tube([[sx, sy, sz], [sx, sy + 2.3, sz], [sx + 0.7, sy + 2.45, sz]], 0.06, 8, 6));
  k.add('gold', turned([[0, 0.48], [0.12, 0.46], [0.22, 0.22], [0.34, 0], [0, 0]], 10), { p: [sx + 0.65, sy + 1.9, sz] });

  const tx = bx - 5.2, tz = bz - 1.2, ty = h(tx, tz);
  k.add('stone', ex(arch(0.95, 1.35), 0.1, { n: 7 }), { p: [tx, ty + 0.1, tz], r: [-0.12, 0.3, 0] });
  k.add('iron', cyl(0.025, 0.025, 2.2, 6), { p: [tx + 2.2, ty + 0.14, tz + 0.4], r: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 4; i++) {
    k.add('leather', ball(0.12, 7), { p: [tx + 1.45 + i * 0.48, ty + 0.1, tz + 0.4], s: [0.8, 0.9, 1.6] });
  }
  return k.build(style, { shadow: false });
}

export function createPeople(scene, style, isPhone) {
  const lod = isPhone ? 'lo' : 'hi';
  const group = new THREE.Group();
  scene.add(group);

  // Three valley neighbours (Maren, Olav, Bram) — bespoke faces, headwear, builds, props!
  const actors = NEIGHBOURS.map(n => {
    const mesh = buildCharacter(n.id, style, lod);
    const y = h(n.x, n.z);
    mesh.position.set(n.x, y, n.z);
    mesh.rotation.y = n.ry;
    n.headY = mesh.userData.headY;
    group.add(mesh);
    return { data: n, mesh, baseY: y, baseYaw: n.ry };
  });

  // Three camp workers (Petra, Tomas, Sora) — best-drawn adults, tired, skilled, dignified!
  const workers = CAMP_WORKERS.map(w => {
    const mesh = buildCharacter(w.id, style, lod);
    const y = h(w.x, w.z);
    mesh.position.set(w.x, y, w.z);
    mesh.rotation.y = w.ry;
    w.headY = mesh.userData.headY;
    group.add(mesh);
    return { data: w, mesh, baseY: y, baseYaw: w.ry };
  });

  group.add(makeCampDetails(style));

  // Unmarked ridge supply sleigh: goes over the ridge full of crates and comes back empty!
  const supplySleigh = new THREE.Group();
  supplySleigh.add(get('sled', 'lo').build(style, { shadow: false }));
  const cargo = get('gift', 'lo').build(style, { shadow: false });
  cargo.position.set(0, 0.72, -0.1);
  cargo.scale.setScalar(1.3);
  supplySleigh.add(cargo);
  group.add(supplySleigh);

  // Sunlit face orientation during outdoor conversation so the directional sun (-0.85, 0.5, 0.05) hits their bare-paper face cleanly!
  const LIT_FACE_YAW = Math.atan2(-0.82, 0.57);

  return {
    actors,
    workers,
    update(player, t, speaker = null) {
      const spId = speaker?.id || null;
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        const dx = player.x - a.data.x, dz = player.z - a.data.z;
        const dist = Math.hypot(dx, dz);
        const targetYaw = spId === a.data.id ? LIT_FACE_YAW : (dist < 11 ? Math.atan2(dx, dz) : a.baseYaw + Math.sin(t * 0.55 + i * 2.1) * 0.06);
        let diff = targetYaw - a.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.mesh.rotation.y += diff * (spId === a.data.id ? 0.35 : 0.08);
      }
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        const dx = player.x - w.data.x, dz = player.z - w.data.z;
        const dist = Math.hypot(dx, dz);
        const targetYaw = spId === w.data.id ? LIT_FACE_YAW : (dist < 10 ? Math.atan2(dx, dz) : w.baseYaw + Math.sin(t * 0.4 + i * 1.9) * 0.05);
        let diff = targetYaw - w.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        w.mesh.rotation.y += diff * (spId === w.data.id ? 0.35 : 0.08);
      }

      const cyc = (t * 0.012) % 2;
      const goingNorth = cyc < 1;
      const u = goingNorth ? cyc : (2 - cyc);
      const sx = -210 + u * 175 + Math.sin(u * Math.PI) * 18;
      const sz = 585 + u * 245;
      supplySleigh.position.set(sx, h(sx, sz) + 0.05, sz);
      supplySleigh.rotation.y = Math.atan2(goingNorth ? 175 : -175, goingNorth ? 245 : -245);
      cargo.visible = goingNorth;
    },
    nearest(player, maxDist = 7.5) {
      let best = null, bestD = maxDist;
      for (const a of actors) {
        const d = Math.hypot(player.x - a.data.x, player.z - a.data.z);
        if (d < bestD) { bestD = d; best = a.data; }
      }
      return best;
    },
    nearestWorker(player, maxDist = 7.5) {
      let best = null, bestD = maxDist;
      for (const w of workers) {
        const d = Math.hypot(player.x - w.data.x, player.z - w.data.z);
        if (d < bestD) { bestD = d; best = w.data; }
      }
      return best;
    },
  };
}
