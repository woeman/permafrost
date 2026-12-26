// More chapters for Watch me play: the quiet ones, the fast ones, and the picture book.
// Same shape as film.js: set() behind the curtain, play() in front of it.

import { PLACES, ROUTES, runX, h, CLOUD_DECK } from '../js/land.js';
import { TOWN_CENTER } from '../js/town.js';
import { CAMP_WORKERS } from '../content/talk.js';
import { line, curve } from './hands.js';

const run = line(ROUTES.longRun), west = line(ROUTES.westLoop);
const onRun = z => run.near(runX(z), z, 0, run.length);
const piece = (road, a, b) => { const pts = []; for (let d = a; d < b; d += 9) { const p = road.at(d); pts.push([p.x, p.z]); } const e = road.at(b); pts.push([e.x, e.z]); return line(pts); };

const snow = (x, up, z) => [x, h(x, z) + up, z];
const FAR = { x: -160, z: 466, yaw: 1.3 }; // the dogs wait by the fire

export function quiet({ climb, ride }) {
  return {
    // ---------------------------------------------------------------- on skis and on foot
    slopes: {
      title: 'First Tracks', secs: 40,
      set(g) { g.place({ x: -600, z: -120, yaw: 0.9, mode: 'skis', weather: 'day', sled: FAR }); g.lens.snap({ yaw: -0.6, pitch: -0.02, zoom: 1.9 }); },
      *play(g) {
        const { hands, lens } = g;
        g.lens.turn({ yaw: 0.25, pitch: 0, zoom: 1.5, slow: 3.6 });
        yield* g.wait(3.4);
        lens.rest(2);
        const down = curve([[-600, -120], [-572, -96], [-560, -62], [-520, -48], [-506, -8], [-466, 4], [-452, 44], [-410, 52], [-396, 92], [-352, 98], [-330, 136], [-288, 140], [-262, 176], [-222, 186]], 6);
        yield* hands.follow(down, { pace: 27, weave: 0.02, stop: true, cues: [
          [62, () => lens.pass({ side: 1, ahead: 40, off: 7, up: 0.7, fov: 36 })],
          [132, () => lens.beside({ yaw: 2.75, dist: 6, up: 0.9, fov: 58, max: 6, swing: -1.5 })],
          [225, () => lens.pass({ side: -1, ahead: 42, off: 12, up: 1.6, fov: 30 })],
          [255, () => { g.touch.jump = true; hands.jumpFor = 0.15; }],
          [310, () => lens.turn({ yaw: 0.4, pitch: 0.02, zoom: 0.85 })],
          [365, () => lens.beside({ yaw: 0.5, dist: 9, up: 0.6, fov: 44, max: 6, swing: 0.8, lead: 3 })],
          [440, () => lens.pass({ side: 1, ahead: 38, off: 6, up: 0.6, fov: 40 })],
        ] });
        yield* g.wait(1.2);
      },
    },

    finds: {
      title: 'Small Things', secs: 47,
      set(g) { const z = 548; g.place({ x: runX(z) + 34, z, yaw: -0.4, mode: 'skis', weather: 'day', sled: FAR }); g.lens.snap({ yaw: 0.5, zoom: 1.4 }); },
      *play(g) {
        const { hands, lens, player } = g;
        function* look(x, z, from, view, secs = 5) {
          yield* hands.follow(curve([[player.x, player.z], ...from], 4), { pace: 9, stop: true, weave: 0.01 });
          yield* g.wait(0.5);
          for (let i = 1; i < 8 && !lens.clear(x + view.dx, h(x + view.dx, z + view.dz) + view.up, z + view.dz, x, h(x, z) + 1, z); i++) { // a pine in the way: step round it
            const a = Math.atan2(view.dx, view.dz) + 0.42, r = Math.hypot(view.dx, view.dz);
            view.dx = Math.sin(a) * r; view.dz = Math.cos(a) * r;
          }
          lens.paint({ secs: secs + 1.5, fov: view.fov ?? 34, eye: t => { const ex = x + view.dx + (view.sx || 0) * t, ez = z + view.dz + (view.sz || 0) * t; return [ex, h(ex, ez) + view.up, ez]; }, look: () => [x + (view.lx || 0), h(x, z) + (view.ly ?? 1), z + (view.lz || 0)] });
          g.hush();                                              // one thing to read at a time
          yield* g.wait(1.2);
          yield* g.use(secs); g.strips.hideSpeech();
        }
        const S = [runX(578) + 12.2, 578];
        yield* look(...S, [[S[0] + 12, S[1] - 20], [S[0] + 3.4, S[1] - 6]], { dx: 4.5, dz: -11, up: 1.0, sx: -0.35, ly: 2.6 });   // it faces the wall
        yield* g.cut(() => { g.place({ x: -300, z: 520, yaw: 0, mode: 'skis', weather: 'night', sled: FAR }); lens.snap({ yaw: -0.4, zoom: 1.4 }); });
        yield* look(-310, 515, [[-303, 527], [-310, 519.5]], { dx: -7, dz: -9, up: 1.2, sx: 0.3, lx: 3, lz: 6, fov: 40 });          // lanterns, pointing at the hill
        yield* g.cut(() => { g.place({ x: -86, z: 625, yaw: 0.5, mode: 'skis', weather: 'storm', sled: FAR }); lens.snap({ yaw: 0.4, zoom: 1.3 }); });
        yield* look(-65, 650, [[-75, 640], [-68.5, 644]], { dx: -3.5, dz: -9.5, up: 1.1, sx: 0.3, ly: 1.7, fov: 38 });              // both arms point north
        yield* g.cut(() => { g.place({ x: runX(270) - 18, z: 276, yaw: -0.2, mode: 'skis', weather: 'day', sled: FAR }); lens.snap({ yaw: 0.4, zoom: 1.3 }); });
        const M = [runX(308) - 11.5, 308];
        yield* look(...M, [[M[0] - 6, M[1] - 14], [M[0] - 3, M[1] - 5]], { dx: 6, dz: -8, up: 0.9, sx: -0.3, ly: 1.2 });            // the flag is up
      },
    },

    ridge: {
      title: 'The Hill', secs: 45,
      set(g) { g.place({ x: -392, z: 604, yaw: 1.75, mode: 'skis', weather: 'night', sled: { x: -190, z: 470, yaw: 1.3 } }); g.lens.snap({ yaw: 0.4, zoom: 1.5 }); },
      *play(g) {
        const { hands, lens, player } = g, W = CAMP_WORKERS[2];
        lens.turn({ yaw: -0.2, pitch: -0.05, zoom: 1.4, slow: 3 });
        yield* hands.follow(curve([[-392, 604], [-350, 600], [-310, 596], [-272, 578], [-258, 560]], 6), { pace: 11, stop: true, weave: 0.02, cues: [
          [26, () => lens.beside({ yaw: 2.4, dist: 13, up: 1.6, fov: 40, max: 7, swing: -0.5 })],
          [96, () => lens.turn({ yaw: 0.35, pitch: -0.08, zoom: 1.3, slow: 2.4 })],
        ] });
        lens.paint({ secs: 9, fov: 34, eye: t => { const x = -268 + t * 0.5, z = 541 + t * 0.2; return [x, h(x, z) + 1.5, z]; }, look: () => [-214, 42.5, 590] });
        yield* g.wait(6.5);
        yield* hands.follow(curve([[player.x, player.z], [-240, 549], [W.x - 5, W.z - 3.5]], 4), { pace: 7, stop: true, weave: 0.01 });
        g.act();
        lens.paint({ secs: 6.4, fov: 36, eye: t => snow(W.x + 1.9 + t * 0.05, 1.5, W.z - 3.1), look: () => snow(W.x, 1.45, W.z) });
        yield* g.wait(6.2); g.strips.hideSpeech();
        lens.turn({ yaw: 0.2, pitch: 0.06, zoom: 1.3, slow: 2 });
        // Down to the one fire in the valley
        yield* hands.follow(curve([[player.x, player.z], [-206, 546], [-196, 530], [-184, 518], [-176, 503], [-172, 494]], 5), { pace: 17, stop: true, weave: 0.015, cues: [
          [18, () => lens.beside({ yaw: 2.9, dist: 8, up: 2.6, fov: 48, max: 5, swing: 0.3, lead: 6 })],
        ] });
        lens.rest(2);
        yield* g.wait(1.6);
      },
    },

    // ---------------------------------------------------------------- fast
    gate: {
      title: 'Lights on the Run', secs: 42,
      set(g) { g.settle(9); g.place({ x: runX(440), z: 440, yaw: Math.atan2(runX(450) - runX(440), 10), speed: 14, weather: 'night' }); g.lens.snap({ yaw: 0.3, zoom: 1.3, pitch: 0.02 }); },
      *play(g) {
        const { hands, lens } = g, at = onRun;
        yield* hands.follow(piece(run, at(434), at(872)), { pace: 17, weave: 0.02, stop: true, cues: [
          [at(478), () => lens.pass({ side: 1, ahead: 40, off: 5.5, up: 0.8, fov: 40, max: 8 })],
          [at(545), () => lens.beside({ yaw: 1.3, dist: 9, up: 1.2, fov: 42, max: 7, swing: 0.7 })],
          [at(622), () => { const p = run.at(at(672)); lens.still({ from: [p.x + 16, 9, p.z - 6], to: [p.x + 11, 6.5, p.z + 4], secs: 7, fov: 40 }); }],
          [at(706), () => hands.leap()],
          [at(716), () => lens.beside({ yaw: 0.4, dist: 10, up: 0.9, fov: 42, max: 6, swing: -0.6, lead: 3 })],
          [at(790), () => lens.turn({ yaw: -0.3, pitch: -0.2, zoom: 1.4, slow: 2.4 })],
        ] });
        lens.turn({ yaw: 0.4, pitch: -0.34, zoom: 1.6, slow: 3.4 });
        yield* g.wait(3.4); g.strips.hideSpeech();
        const p = g.player; // the whole wall, and one small lamp under it
        lens.paint({ secs: 12, fov: 50, eye: t => { const z = p.z - 30 - t * 1.6, x = p.x + 9; return [x, h(x, z) + 1.6 + t * 0.35, z]; }, look: t => [p.x * 0.7, p.y + 9 + t * 0.3, p.z + 20] });
        yield* g.wait(10);
      },
    },

    dash: {
      title: 'Flat Out', secs: 42,
      set(g) { g.place({ x: runX(20), z: 20, yaw: Math.atan2(runX(30) - runX(20), 10), speed: 26, weather: 'day' }); g.lens.snap({ yaw: 0.3, zoom: 0.85, pitch: 0.02 }); },
      *play(g) {
        const { hands, lens } = g, at = onRun, leap = () => hands.leap();
        yield* hands.follow(piece(run, 10, at(878)), { pace: 38, burst: true, weave: 0.02, cues: [
          [at(70), () => lens.beside({ yaw: 2.6, dist: 6, up: 0.4, fov: 66, max: 4.5, swing: -0.9 })],
          [at(150), () => lens.pass({ side: -1, ahead: 52, off: 5.5, up: 0.5, fov: 50 })],
          [at(202), leap],
          [at(262), () => lens.beside({ yaw: -0.35, dist: 8.5, up: 0.5, fov: 56, max: 4, swing: 0.7, lead: 4 })],
          [at(350), () => lens.turn({ yaw: -0.5, pitch: 0.04, zoom: 0.9, slow: 0.9 })],
          [at(420), () => lens.pass({ side: 1, ahead: 74, off: 4.5, up: 0.6, fov: 48 })],
          [at(520), () => lens.beside({ yaw: 1.57, dist: 6.5, up: 0.5, fov: 58, max: 4.5, swing: 0.25 })],
          [at(640), () => lens.pass({ side: -1, ahead: 44, off: 3.4, up: 0.45, fov: 58 })],
          [at(706), leap],
          [at(712), () => lens.beside({ yaw: 2.2, dist: 8, up: 0.2, fov: 54, max: 3.2, swing: 0.5 })],
          [at(790), () => lens.turn({ yaw: 0.35, pitch: -0.14, zoom: 1.25, slow: 1.2 })],
        ], stop: true });
        yield* g.wait(1);
      },
    },

    vault: {
      title: 'Off the Edge', secs: 33,
      set(g) { g.launch.launchCount = 0; g.settle(9); g.place({ x: -480, z: 40, yaw: 0.75, mode: 'skis', speed: 14, weather: 'night' }); },
      *play(g) {
        const { hands, lens, player, held } = g;
        yield* hands.follow(curve([[-480, 40], [-440, 76], [-400, 104], [-350, 128], [-300, 150], [-240, 180]], 7), { pace: 27, until: s => s > 92, cues: [[24, () => lens.beside({ yaw: 2.5, dist: 6.5, up: 0.7, fov: 56, max: 3, swing: -0.6 })]] });
        lens.back(); lens.rest(0.8);
        held.add('f');                                           // the dogs come out of the dark
        yield* g.until(() => player.mode === 'flying', 10);
        held.delete('f');
        yield* climb(g);
      },
    },

    rapids: {
      title: 'The Fast Water', secs: 60, after: 'vault',
      set(g) { g.settle(9); g.place({ mode: 'flying', x: 60, z: 180, y: 322, yaw: -0.5, speed: 50, awake: true }); },
      *play(g) {
        const { lens } = g;
        yield* ride(g, 'cityReturn', 0.85, [[60, () => lens.turn({ yaw: 0.2, pitch: -0.05, zoom: 0.8 })], [260, () => lens.beside({ yaw: 2.95, dist: 9, up: 2, fov: 74, max: 5, swing: 0.4 })], [620, () => lens.beside({ yaw: 0.3, dist: 14, up: 1, fov: 58, max: 5, swing: 0.7 })]]);
        yield* ride(g, 'westShelf', 0.8, [[50, () => lens.turn({ yaw: -0.4, pitch: 0.12, zoom: 1 })], [250, () => lens.beside({ yaw: 1.6, dist: 11, up: -1.5, fov: 64, max: 5, swing: -0.8 })], [560, () => lens.beside({ yaw: 2.6, dist: 10, up: 4, fov: 70, max: 5, swing: 0.6 })]]);
        yield* ride(g, 'northArch', 0.95, [[40, () => lens.turn({ yaw: 0.35, pitch: -0.04, zoom: 0.75 })], [300, () => lens.beside({ yaw: -2.8, dist: 8, up: 1.6, fov: 76, max: 5.5, swing: -0.5 })], [700, () => lens.turn({ yaw: -0.3, pitch: -0.1, zoom: 1.3 })]]);
      },
    },

    plunge: {
      title: 'All the Way Down', secs: 38, after: 'rapids',
      set(g) { g.settle(9); g.place({ mode: 'flying', x: 150, z: 500, y: 322, yaw: 2.6, speed: 48, awake: true }); },
      *play(g) {
        const { hands, lens, player } = g;
        g.rules.weatherOverride = null;
        lens.turn({ yaw: 0.15, pitch: 0.28, zoom: 0.9, slow: 1.6 });
        const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
        const down = curve([[player.x, player.z, player.y], [player.x + fx * 90, player.z + fz * 90, 292], [120, 150, 190], [20, 90, 120], [-60, 170, 74], [-40, 300, 62], [runX(420), 420, 44], [runX(520), 520, 26], [runX(640), 640, 21], [runX(740), 740, 17]], 14);
        yield* hands.fly(down, { burst: true, cues: [
          [170, () => lens.beside({ yaw: 0.5, dist: 13, up: 4, fov: 60, max: 5, swing: 0.6 })],
          [520, () => lens.turn({ yaw: -0.3, pitch: 0.06, zoom: 0.9 })],
          [760, () => lens.beside({ yaw: 2.5, dist: 10, up: 1.5, fov: 68, max: 5, swing: -0.7 })],
        ] });
        g.act();                                                 // touch down at speed, in front of the wall
        lens.snap({ yaw: 0.4, pitch: -0.1, zoom: 1.2 });
        yield* hands.follow(piece(run, Math.min(onRun(player.z), onRun(850)), onRun(872)), { pace: 26, stop: true, cues: [[onRun(player.z) + 14, () => lens.pass({ side: 1, ahead: 40, off: 5, up: 0.6, fov: 50 })]] });
        lens.turn({ yaw: -0.2, pitch: -0.4, zoom: 1.5, slow: 2.2 });
        yield* g.wait(4);
      },
    },
  };
}

// ---------------------------------------------------------------- the picture book
// Each picture: where the player starts, how the view is composed, what crosses it, and for how long.
export const PRINTS = [
  { id: 'print-dogs', title: 'Six Dogs', secs: 12, *play(g) {
    yield* g.wait(6.4);
    g.touch.brake = false;
    yield* g.hands.follow(piece(run, onRun(16), onRun(150)), { pace: 22, until: s => s > 58 });
  }, set(g) { g.place({ x: runX(16), z: 16, yaw: Math.atan2(runX(26) - runX(16), 10), weather: 'day' }); g.touch.brake = true;
    g.lens.paint({ secs: 14, fov: 32, eye: t => snow(runX(31) + 3.6 - t * 0.09, 0.75 + t * 0.02, 31.5), look: () => snow(runX(22), 0.95, 22.5) }); } },
  { id: 'print-sun', title: 'Into the Sun', secs: 9, *play(g) { // the sun sits low in the north, all day
    const x = runX(392) + 4.2;
    yield* g.hands.follow(curve([[x + 40, 404], [x + 22, 409], [x, 411], [x - 22, 411], [x - 60, 414]], 6), { pace: 8, weave: 0.01, until: s => s > 64 });
  }, set(g) { const x = runX(392) + 4.2; g.place({ x: x + 40, z: 404, yaw: -1.3, speed: 10, weather: 'day' });
    g.lens.paint({ secs: 15, fov: 44, k: 2.2, eye: t => snow(x, 0.7 + t * 0.05, 392), look: () => [x + (g.player.x - x) * 0.28, h(x, 392) + 4.6, 412] }); } },
  { id: 'print-pines', title: 'Between the Pines', secs: 20, *play(g) {
    yield* g.hands.follow(curve([[395, 250], [378, 282], [352, 300], [338, 326], [312, 338], [282, 336], [240, 326]], 7), { pace: 15, weave: 0.02 });
  }, set(g) { g.place({ x: 395, z: 250, yaw: -0.5, mode: 'skis', speed: 9, weather: 'day' });
    g.lens.paint({ secs: 16, fov: 44, k: 2.5, eye: t => [336 - t * 0.5, h(336, 300) + 17, 278 + t * 0.6], look: () => [g.player.x, g.player.y, g.player.z] }); } },
  { id: 'print-wall', title: 'The Wall', secs: 16, *play(g) {
    yield* g.hands.follow(curve([[110, 838], [60, 868], [10, 880], [-40, 868], [-96, 846], [-150, 820]], 8), { pace: 19 });
  }, set(g) { g.place({ x: 110, z: 838, yaw: -1.1, speed: 17, weather: 'day' });
    g.lens.paint({ secs: 16, fov: 52, eye: t => snow(-6 + t * 0.4, 1.4, 815), look: () => [2, 34, 930] }); } },
  { id: 'print-ice', title: 'On the Ice', secs: 11, *play(g) {
    yield* g.hands.follow(curve([[-414, 356], [-428, 359], [-442, 357], [-456, 360], [-470, 357], [-490, 360]], 5), { pace: 4.6, weave: 0.01, until: s => s > 58 });
  }, set(g) { g.place({ x: -414, z: 356, yaw: -1.3, mode: 'skis', speed: 6, weather: 'day', sled: FAR });
    g.lens.paint({ secs: 16, fov: 38, k: 2, eye: t => [-440 - t * 0.5, 18.7 + t * 0.04, 346], look: () => [-440 + (g.player.x + 440) * 0.4, 20.6, 358] }); } },
  { id: 'print-lamps', title: 'Lamps', secs: 14, *play(g) {
    yield* g.hands.follow(piece(run, onRun(520), onRun(860)), { pace: 19, until: s => s > 250 });
  }, set(g) { const z = 526; g.place({ x: runX(z), z, yaw: Math.atan2(runX(z + 10) - runX(z), 10), speed: 17, weather: 'night' });
    g.lens.paint({ secs: 16, fov: 40, k: 2, eye: t => [runX(620) + 30, h(runX(620), 620) + 22 + t * 0.3, 590], look: () => [g.player.x, g.player.y, g.player.z + 7] }); } },
  { id: 'print-storm', title: 'White Out', secs: 10, *play(g) {
    yield* g.hands.follow(piece(run, onRun(120), onRun(330)), { pace: 14, until: s => s > 128 });
  }, set(g) { const z = 126; g.place({ x: runX(z), z, yaw: Math.atan2(runX(z + 10) - runX(z), 10), speed: 17, weather: 'storm' });
    const z1 = 214, ex = runX(z1) + 2.6; g.lens.paint({ secs: 16, fov: 22, k: 4, eye: () => snow(ex, 1.3, z1), look: () => [g.player.x, g.player.y + 1, g.player.z] }); } },
  { id: 'print-home', title: 'Home', secs: 13, *play(g) {
    yield* g.hands.follow(curve([[-86, 452], [-110, 452], [-132, 460], [-146, 471], [-151, 476]], 6), { pace: 9, stop: true, weave: 0.01 });
    yield* g.wait(4);
  }, set(g) { g.settle(9); g.place({ x: -86, z: 452, yaw: -1.5, speed: 12, weather: 'night' });
    const T = TOWN_CENTER; g.lens.paint({ secs: 20, fov: 38, eye: t => [T.x - 26 + t * 0.6, 26.5 + t * 0.15, T.z - 42], look: () => [T.x + 4, 25.5, T.z + 6] }); } },
  { id: 'print-over', title: 'Something Overhead', secs: 8, *play(g) {
    const T = TOWN_CENTER;
    yield* g.hands.fly(curve([[T.x + 70, T.z - 150, 62], [T.x + 34, T.z - 70, 47], [T.x, T.z + 6, 43], [T.x - 40, T.z + 90, 56], [T.x - 90, T.z + 190, 88]], 10), { until: () => g.player.z > T.z + 58 });
  }, set(g) { g.settle(9); const T = TOWN_CENTER; g.place({ mode: 'flying', x: T.x + 70, z: T.z - 150, y: 62, yaw: -0.4, speed: 30, weather: 'night', awake: true });
    g.lens.paint({ secs: 16, fov: 56, k: 3, eye: () => snow(T.x - 8, 1.5, T.z - 26), look: () => [g.player.x * 0.5 + T.x * 0.5, g.player.y * 0.55 + 12, g.player.z * 0.6 + (T.z + 12) * 0.4] }); } },
  { id: 'print-arch', title: 'A Door in the Sky', secs: 14, *play(g) {
    yield* g.hands.fly(curve([[-190, 230, 312], [-140, 292, 315], [-95, 345, 317], [-52, 400, 322], [0, 470, 330]], 12), { slow: s => s > 60 });
  }, set(g) { g.place({ mode: 'flying', x: -190, z: 230, y: 312, yaw: 0.68, speed: 32, weather: 'day', awake: true });
    g.lens.paint({ secs: 17, fov: 50, k: 2, eye: t => [-34 - t * 0.6, 318 + t * 0.5, 418], look: () => [g.player.x * 0.55 - 95 * 0.45, 325, g.player.z * 0.55 + 345 * 0.45] }); } },
  { id: 'print-city', title: 'The City at Night', secs: 18, *play(g) {
    yield* g.hands.fly(curve([[-150, 520, 336], [-80, 545, 344], [-10, 540, 350], [70, 552, 346], [140, 590, 340], [190, 660, 338]], 12), { slow: true });
  }, set(g) { g.place({ mode: 'flying', x: -150, z: 520, y: 336, yaw: 1.2, speed: 24, weather: 'night', awake: true });
    g.lens.paint({ secs: 24, fov: 40, k: 2, eye: t => [18 - t * 0.9, 318 + t * 0.5, 478], look: () => [CLOUD_DECK.cityX, 345, CLOUD_DECK.cityZ] }); } },
];
