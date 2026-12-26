// Watch me play, part five: what happens. Each chapter stands alone, or runs on from the one named in "after".
// set() runs behind the curtain, play() is the playing. secs is how long play() takes, measured.

import { PLACES, ROUTES, BUNKERS, runX, h, CLOUD_DECK } from '../js/land.js';
import { WIND_RIVERS, SKY_CLOUDS, sampleRiver } from '../js/wind.js';
import { TOWN_CENTER, snapToRingGrid } from '../js/town.js';
import { BUILD_COSTS } from '../content/things.js';
import { line, curve } from './hands.js';
import { quiet, PRINTS } from './film2.js';

const TAU = Math.PI * 2;
const run = line(ROUTES.longRun), west = line(ROUTES.westLoop), east = line(ROUTES.eastLoop), north = line(ROUTES.northSpur);
const back = road => line([...road.pts].reverse());
// How far along a road is the place nearest to (x, z)?
const along = (road, x, z) => road.near(x, z, 0, road.length);
const onRun = z => along(run, runX(z), z);
const from = (road, a, b = road.length) => { const pts = []; for (let d = a; d < b; d += 9) { const p = road.at(d); pts.push([p.x, p.z]); } const e = road.at(b); pts.push([e.x, e.z]); return line(pts); };
const start = (road, d) => { const p = road.at(d); return { x: p.x, z: p.z, yaw: p.yaw }; };

// Where the nine buildings go: round the fire, with the hall behind it and the hill left in view. Angle in degrees from north.
const PLAN = [[36, 9.5], [180, 9.5], [67.5, 15.5], [202.5, 15.5], [247.5, 15.5], [16.4, 22], [49.1, 22], [288, 9.5], [252, 9.5]]
  .map(([deg, r]) => snapToRingGrid(TOWN_CENTER.x + Math.sin(deg / 360 * TAU) * r, TOWN_CENTER.z + Math.cos(deg / 360 * TAU) * r));

export function settle(rules, count) {
  const list = rules.settlement.buildings;
  while (list.length < Math.min(count, PLAN.length)) {
    const i = list.length, p = PLAN[i], def = BUILD_COSTS[i];
    list.push({ stepIndex: i, id: def.id, model: def.model, x: p.x, z: p.z, ry: +(Math.atan2(p.x - TOWN_CENTER.x, p.z - TOWN_CENTER.z) + Math.PI).toFixed(3) });
  }
}

// A stretch of a wind river, as points to fly through.
function river(id, s0, turns, lift = 0) {
  const r = WIND_RIVERS.find(v => v.id === id), out = [];
  const n = Math.max(4, Math.round(Math.abs(turns) * 40));
  for (let i = 0; i <= n; i++) { const p = sampleRiver(r, s0 + turns * i / n); out.push([p.x, p.z, p.y + lift]); }
  return out;
}

// Chop, fish or cut: press E, wait for the mark, press E again. good: false is a hurried one.
function* work(g, good = true) {
  g.act();
  if (!g.strips.isGathering()) return;
  const sweet = document.getElementById('gather-sweet'), needle = document.getElementById('gather-needle');
  const mark = parseFloat(sweet.style.left) + parseFloat(sweet.style.width) * (good ? 0.35 + g.rand() * 0.3 : -0.45);
  yield* g.until(() => !g.strips.isGathering() || parseFloat(needle.style.left) >= mark, 6);
  if (g.strips.isGathering()) g.act();
  yield* g.wait(1.1);
  g.strips.hideSpeech();
}

function* step(g, secs, turn) { if (turn) g.lens.turn(turn); yield* g.wait(secs); }

export const CHAPTERS = {
  // ---------------------------------------------------------------- the valley, by day
  pass: {
    title: 'The Low Pass', secs: 64,
    set(g) { g.place({ ...start(run, 3), weather: 'day', timed: true }); g.lens.still({ from: [runX(16) + 3.4, 0.8, 17], to: [runX(16) + 1.2, 1.5, 18.5], secs: 6.5, fov: 34 }); },
    *play(g) {
      const { hands, lens } = g;
      g.touch.brake = true;
      yield* g.wait(4.6);
      lens.snap({ yaw: -0.5, pitch: 0.02, zoom: 0.8 });
      yield* g.wait(0.8);
      g.act();                                                   // a pat for the lead dog
      yield* g.wait(2.4);
      g.strips.hideSpeech();
      yield* step(g, 2.6, { yaw: 0.25, pitch: -0.1, zoom: 1.5, slow: 1.6 });
      lens.rest(); g.touch.brake = false;
      const at = onRun;
      yield* hands.follow(run, {
        burst: s => s > at(120), stop: true, end: 6, cues: [
          [at(62), () => lens.beside({ yaw: 1.25, dist: 8.5, up: 0.9, fov: 44, max: 5.5, swing: 0.75 })],
          [at(206), () => hands.leap()],
          [at(186), () => lens.pass({ side: 1, ahead: 52, off: 5, up: 0.7, fov: 46 })],
          [at(300), () => lens.turn({ yaw: 0.34, pitch: 0.03, zoom: 1.12, slow: 1.4 })],
          [at(372), () => lens.rest()],
          [at(425), () => lens.pass({ side: -1, ahead: 40, off: 9, up: 1.6, fov: 34 })],
          [at(482), () => lens.beside({ yaw: -1.45, dist: 10, up: 0.9, fov: 40, max: 3.6 })],
          [at(590), () => lens.beside({ yaw: 0.42, dist: 12, up: 0.9, fov: 38, max: 4.6, swing: -0.5, lead: 4 })],
          [at(710), () => hands.leap()],
          [at(690), () => lens.pass({ side: 1, ahead: 48, off: 5.5, up: 0.6, fov: 48 })],
          [at(790), () => lens.turn({ yaw: 0.2, pitch: -0.22, zoom: 1.15, slow: 1.8 })],
        ],
      });
      lens.turn({ yaw: -0.3, pitch: -0.36, zoom: 1.5, slow: 2.4 });
      yield* g.wait(2.6); g.strips.hideSpeech(); yield* g.wait(4.4);
    },
  },

  woods: {
    title: 'Tally Woods', secs: 64,
    set(g) { g.place({ ...start(west, 70), speed: 15, weather: 'day' }); },
    *play(g) {
      const { hands, lens, player } = g, W = PLACES.tallyWoods, stop = along(west, W.x, W.z);
      lens.turn({ yaw: -0.3, zoom: 1.1 });
      yield* hands.follow(from(west, 40, stop - 16), { pace: 21, stop: true, cues: [
        [60, () => lens.pass({ side: 1, ahead: 36, off: 7, up: 1.2 })],
        [150, () => lens.beside({ yaw: 1.7, dist: 13, up: 2.6, fov: 34, max: 6, swing: -0.8 })],
        [235, () => lens.pass({ side: -1, ahead: 34, off: 6, up: 0.8, fov: 42 })],
      ] });
      lens.rest(); yield* g.wait(0.9);
      g.tap('f'); yield* g.wait(0.7);                            // skis on
      yield* hands.follow(line([[player.x, player.z], [W.x - 8, W.z - 12], [W.x - 1, W.z - 4]]), { pace: 7, stop: true });
      g.tap('f'); yield* g.wait(0.6);                            // and off
      yield* hands.follow(line([[player.x, player.z], [W.x - 2, W.z - 3]]), { pace: 3, stop: true });
      yield* hands.face(W.x + 1, W.z - 4);
      lens.turn({ yaw: 0.9, pitch: 0.06, zoom: 0.9, slow: 1.8 });
      yield* work(g, false);                                     // the first one is a bit eager
      lens.turn({ yaw: 1.7, pitch: -0.02, zoom: 0.8, slow: 2.6 });
      yield* work(g); yield* work(g);
      lens.rest(1.8);
      yield* hands.follow(curve([[player.x, player.z], [330, 351], [319.5, 351.5]], 3), { pace: 3.2, stop: true });
      yield* hands.face(324, 354);
      yield* g.use(5.6); g.strips.hideSpeech();
      yield* hands.follow(curve([[player.x, player.z], [312, 356], [309, 366]], 3), { pace: 3.2, stop: true });
      lens.turn({ yaw: 2.6, pitch: 0.02, zoom: 1.2, slow: 2.2 });
      g.host.callDogs(player);                                   // six heads lift
      yield* g.until(() => Math.hypot(player.x - player.sleigh.x, player.z - player.sleigh.z) < 7.5, 9);
      yield* g.wait(0.8);
      g.act(); lens.rest(); yield* g.wait(0.6);
      const on = from(west, along(west, player.x, player.z) + 4, stop + 150);
      yield* hands.follow(on, { pace: 24, cues: [[34, () => lens.pass({ side: 1, ahead: 34, off: 7, up: 2.2, fov: 34, tail: 2.6, max: 8 })]] });
    },
  },

  row: {
    title: 'Bunker Row', secs: 48,
    set(g) { g.rules.weatherOverride = null; g.rules.worldTime = 572; g.rules.currentMood = 'day'; g.host.switchMood('day', true); g.place({ ...start(west, along(west, 330, 520)), speed: 18 }); },
    *play(g) {
      const { hands, lens, player, world } = g, B = BUNKERS[2], s0 = along(west, 330, 520), stop = along(west, B.x, B.z) - 13;
      lens.turn({ yaw: 0.25, zoom: 1.2 });
      yield* hands.follow(from(west, s0, stop), { pace: 22, stop: true, cues: [
        [40, () => lens.beside({ yaw: -1.9, dist: 14, up: 3, fov: 34, max: 7, swing: 0.7 })],
        [110, () => lens.pass({ side: 1, ahead: 30, off: 7, up: 1 })],
      ] });
      lens.turn({ yaw: 0.5, pitch: -0.05, zoom: 1.1 });
      yield* g.wait(1.2);
      if (world.nearestBunker(player, 13.5)) {
        g.act(); lens.snap({ yaw: -0.5, zoom: 1.1 });
        yield* step(g, 6.2, { yaw: 0.55, pitch: 0.02, zoom: 0.9, slow: 5 });
        g.strips.hideSpeech();
        yield* step(g, 4.5, { yaw: 0.1, pitch: 0.16, zoom: 0.72, slow: 4 });
        world.exitBunker(); lens.snap({ yaw: 0.5, zoom: 1.1 });
      }
      yield* g.until(() => g.rules.currentMood === 'night', 14);
      yield* g.wait(1.6);
      lens.rest();
      const past = along(west, 222, 742);
      yield* hands.follow(line([...curve([[player.x, player.z], [player.x + 9, player.z + 7], [B.x + 13, B.z + 1], [B.x + 7, B.z + 17], [B.x - 6, B.z + 38]], 5), ...from(west, past, west.length - 60).pts]), { pace: s => (s < 34 ? 13 : 23), cues: [
        [14, () => lens.beside({ yaw: 2.2, dist: 11, up: 3.4, fov: 42, max: 6, swing: -1.1 })],
        [96, () => lens.pass({ side: -1, ahead: 32, off: 6, up: 1.1, fov: 40 })],
        [165, () => lens.beside({ yaw: 0.3, dist: 12, up: 1, fov: 40, max: 5, swing: 0.5, lead: 4 })],
        [235, () => lens.pass({ side: 1, ahead: 30, off: 5, up: 0.7, fov: 46 })],
      ] });
    },
  },

  lake: {
    title: 'Kettle Lake', secs: 61,
    set(g) { g.place({ x: -640, z: 452, yaw: 1.95, mode: 'skis', weather: 'day', sled: { x: -404, z: 392, yaw: 2.2 } }); g.lens.snap({ yaw: 0.7, pitch: 0.02, zoom: 1.5 }); },
    *play(g) {
      const { hands, lens, player } = g;
      yield* step(g, 3.4, { yaw: 0, pitch: -0.04, zoom: 1.7, slow: 3 });
      lens.rest(2);
      const down = curve([[-640, 452], [-606, 447], [-580, 420], [-552, 428], [-528, 398], [-500, 402], [-478, 376], [-452, 372], [-428, 352], [-414, 357]], 6);
      yield* hands.follow(down, { pace: 24, stop: true, weave: 0.02, cues: [
        [46, () => lens.pass({ side: 1, ahead: 34, off: 6, up: 0.7, fov: 40 })],
        [112, () => lens.beside({ yaw: 2.6, dist: 7, up: 1.1, fov: 52, max: 4.5, swing: -1.2 })],
        [166, () => lens.still({ from: [-438, 1.3, 372], to: [-430, 0.9, 368], secs: 7, fov: 42 })],
      ] });
      lens.turn({ yaw: 0.8, zoom: 1.1 });
      yield* g.wait(0.5);
      yield* work(g);
      lens.turn({ yaw: -0.9, pitch: 0.02, zoom: 1.7, slow: 4 });
      yield* work(g);
      yield* g.wait(2.5);                                        // the gusts cross the ice
      // Long easy turns over the whole lake, all the way to three stools set out in a row
      lens.turn({ yaw: 0.2, pitch: 0.3, zoom: 1.9, slow: 3 });
      yield* hands.follow(curve([[player.x, player.z], [-420, 334], [-446, 328], [-470, 346], [-462, 376], [-486, 388], [-508, 388]], 5), { pace: 9, stop: true, weave: 0.01, cues: [
        [58, () => lens.beside({ yaw: 1.2, dist: 6.5, up: 0.5, fov: 44, max: 6, swing: 0.9 })],
      ] });
      yield* g.use(4.4); g.strips.hideSpeech();
      lens.paint({ secs: 7, fov: 40, eye: t => { const x = -531 - t * 0.12, z = 401 - t * 0.25; return [x, h(x, z) + 1.7, z]; }, look: () => [-508, h(-508, 391) + 0.8, 391] });
      yield* g.wait(6.8);
    },
  },

  dusk: {
    title: 'Lamp Light', secs: 48,
    set(g) { g.settle(0); g.rules.weatherOverride = null; g.rules.worldTime = 588; g.rules.currentMood = 'day'; g.host.switchMood('day', true); g.place({ ...start(back(east), 60), speed: 16 }); },
    *play(g) {
      const { hands, lens } = g, road = back(east), stop = along(road, -196, 474);
      lens.turn({ yaw: -0.35, zoom: 1.2 });
      yield* hands.follow(from(road, 50, stop), { pace: 21, stop: true, cues: [
        [70, () => lens.beside({ yaw: 1.5, dist: 15, up: 2.2, fov: 32, max: 8, swing: 0.5 })],
        [235, () => lens.pass({ side: 1, ahead: 32, off: 5, up: 1.0, fov: 44 })],
        [330, () => lens.beside({ yaw: 0.35, dist: 11, up: 1.2, fov: 40, max: 7, swing: 0.5, lead: 4 })],
        [470, () => lens.pass({ side: -1, ahead: 36, off: 8, up: 3.4, fov: 34 })],
        [560, () => lens.beside({ yaw: 2.7, dist: 9, up: 3.6, fov: 48, max: 8, swing: 0.7 })],
      ] });
      yield* step(g, 5, { yaw: -0.3, pitch: -0.08, zoom: 1.5, slow: 2.4 });
    },
  },

  build: {
    title: 'Nine Roofs', secs: 58, after: 'ridge',
    set(g) { g.place({ x: -196, z: 474, yaw: 1.35, weather: 'night' }); },
    *play(g) {
      const { lens, rules, world, held } = g, cur = world.town.cursor;
      g.weather('night');
      yield* g.wait(0.6);
      g.host.build();
      lens.snap({ yaw: 0, pitch: 0.05, zoom: 1 });
      for (let i = rules.settlement.buildings.length; i < PLAN.length; i++) {
        const p = PLAN[i], want = Math.atan2(p.x - TOWN_CENTER.x, p.z - TOWN_CENTER.z) + Math.PI;
        lens.turn({ yaw: -0.55 + i * 0.17, pitch: 0.1 - i * 0.012, zoom: 0.98 - (i % 3) * 0.12, slow: 5 });
        yield* g.wait(i ? 0.5 : 1.4);
        for (let t = 0; t < 5; t += 1 / 60) {                    // carry it to its place
          const dx = p.x - cur.rawX, dz = p.z - cur.rawZ;
          for (const k of ['a', 'd', 'w', 's']) held.delete(k);
          if (Math.abs(dx) < 0.5 && Math.abs(dz) < 0.5) break;
          if (Math.abs(dx) > 0.4) held.add(dx > 0 ? 'a' : 'd');
          if (Math.abs(dz) > 0.4) held.add(dz > 0 ? 'w' : 's');
          yield;
        }
        for (const k of ['a', 'd', 'w', 's']) held.delete(k);
        for (let n = 0; n < 12; n++) {                           // turn its door to the fire
          let d = (want - cur.ry) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
          if (Math.abs(d) <= Math.PI / 12 + 0.01) break;
          world.town.rotateCursor(); yield* g.wait(0.16);
        }
        yield* g.wait(0.35);
        g.give(BUILD_COSTS[i].cost);
        g.act();
        yield* g.wait(i > 4 ? 2.2 : 1.6);
      }
      if (cur.active) world.town.closeBuildMode();
      // Look back at it, and up the hill
      lens.paint({ secs: 9, fov: 40, eye: t => { const x = -150 - t * 1.1, z = 443 + t * 0.5; return [x, h(x, z) + 3.2 + t * 0.25, z]; }, look: () => [-160, 23.5, 482] });
      yield* g.wait(8.8);
      lens.paint({ secs: 8, fov: 24, eye: () => [-150, 27, 452], look: t => [-168 - t * 5, 25 + t * 1.6, 500 + t * 7] });
      yield* g.wait(7.6);
    },
  },

  storm: {
    title: 'Weather Coming', secs: 36,
    set(g) { g.place({ ...start(back(north), 60), speed: 17, weather: 'day' }); },
    *play(g) {
      const { hands, lens } = g, road = back(north);
      lens.turn({ yaw: 0.3, zoom: 1.25 });
      yield* hands.follow(from(road, 50, 330), { pace: 24, cues: [
        [66, () => g.weather('storm')],
        [120, () => lens.beside({ yaw: 1.2, dist: 8, up: 0.8, fov: 46, max: 6, swing: 0.8 })],
        [225, () => lens.pass({ side: 1, ahead: 28, off: 5, up: 0.7, fov: 46 })],
      ] });
      const onto = curve([[g.player.x, g.player.z], [-70, 560], [-20, 520], [runX(470) + 4, 474], [runX(440), 440], [runX(400), 400], [runX(340), 340], [runX(280), 280]], 9);
      yield* hands.follow(onto, { pace: 25, burst: true, cues: [
        [40, () => lens.beside({ yaw: 2.8, dist: 7.5, up: 2.6, fov: 56, max: 7, swing: -0.8 })],
        [190, () => lens.pass({ side: -1, ahead: 30, off: 5, up: 0.9, fov: 42 })],
        [262, () => lens.turn({ yaw: -0.4, pitch: -0.03, zoom: 0.85 })],
      ] });
    },
  },

  // ---------------------------------------------------------------- up
  launch: {
    title: 'Hold F', secs: 31,
    set(g) { g.settle(9); g.launch.launchCount = 0; g.place({ x: -330, z: 236, yaw: 0.62, speed: 17, weather: 'day' }); },
    *play(g) {
      const { hands, lens, player, held } = g;
      yield* hands.follow(curve([[-330, 236], [-290, 292], [-262, 340], [-240, 390]], 8), { pace: 24, until: s => s > 62 });
      hands.stick(0, 0.6);
      lens.rest(0.9);
      held.add('f');
      yield* g.until(() => player.mode === 'flying', 9);
      held.delete('f');
      yield* climb(g);
    },
  },

  sky: {
    title: 'Above the Weather', secs: 114, after: 'launch',
    set(g) { g.settle(9); g.place({ mode: 'flying', x: -120, z: 200, y: 312, yaw: 0.2, speed: 34, awake: true }); },
    *play(g) {
      const { hands, lens, player, touch } = g;
      lens.turn({ yaw: 0.35, pitch: 0.06, zoom: 1.35, slow: 2.4 });
      // Calm first: over the shelf, and under the south arch
      const arch = SKY_CLOUDS.find(c => c.id === 'archSouth'), arch2 = SKY_CLOUDS.find(c => c.id === 'archNorth');
      yield* hands.fly(curve([[player.x, player.z, player.y], [-150, 250, 314], [-128, 300, 316], [arch.x, arch.z, 318], [-58, 396, 322], [-70, 450, 328]], 14), { slow: s => s > 20 && s < 190, cues: [
        [40, () => lens.rest(2.4)],
        [92, () => lens.paint({ secs: 7.5, fov: 48, eye: t => [arch.x + 34 - t * 0.8, 321 + t * 0.3, arch.z + 44], look: () => [player.x, player.y + 3, player.z] })],
      ] });
      // The settlement and the hill, down through the hole in the clouds
      lens.turn({ yaw: 0.6, pitch: 0.75, zoom: 1.5, slow: 2.4 });
      yield* hands.fly(curve([[player.x, player.z, player.y], [-120, 500, 330], [-190, 520, 330], [-236, 460, 328]], 14), { slow: s => s > 30 });
      lens.turn({ yaw: 0.2, pitch: 0.02, zoom: 1.2, slow: 2 });
      // Into the first river
      yield* ride(g, 'settlementLoop', 0.9, [[90, () => lens.beside({ yaw: 1.4, dist: 17, up: 1, fov: 46, max: 6.5, swing: 0.9 })], [560, () => lens.beside({ yaw: 0.25, dist: 22, up: 2, fov: 40, max: 5, swing: 0.5 })]]);
      // Skim the eastern shelf and skip off the top of it
      lens.turn({ yaw: 0.5, pitch: -0.02, zoom: 1.25 });
      const skip = () => { touch.jump = true; hands.jumpFor = 0.3; };
      yield* hands.fly(curve([[player.x, player.z, player.y], [-300, 430, 322], [-350, 480, 314], [-385, 540, 311], [-380, 600, 313]], 14), { slow: s => s > 60 && s < 120, cues: [[150, skip]] });
      skip(); lens.beside({ yaw: 1.7, dist: 20, up: -1, fov: 44, max: 5, swing: -0.5 });
      yield* g.wait(2.6); skip(); yield* g.wait(1.8);
      // Out past the lake, and round the anvil
      yield* ride(g, 'kettleSpiral', 0.8, [[60, () => lens.turn({ yaw: -0.5, pitch: 0.18, zoom: 1.7, slow: 2 })], [300, () => lens.beside({ yaw: 2.9, dist: 13, up: 3, fov: 62, max: 6, swing: 0.4 })], [620, () => lens.turn({ yaw: 0.4, pitch: -0.08, zoom: 1.2 })]]);
      yield* ride(g, 'highAnvil', 0.75, [[60, () => lens.turn({ yaw: 0.25, pitch: 0.1, zoom: 1.5 })], [330, () => lens.beside({ yaw: 2.7, dist: 15, up: 5, fov: 56, max: 7, swing: 0.8 })], [760, () => lens.beside({ yaw: -1.3, dist: 24, up: 2, fov: 38, max: 6, swing: -0.6 })], [1080, () => lens.turn({ yaw: -0.3, pitch: 0.02, zoom: 1.1 })]]);
      // Under the great north arch, slowly
      lens.turn({ yaw: -0.2, pitch: -0.06, zoom: 1.4, slow: 2.4 });
      const side = Math.hypot(player.x - arch2.x, player.z - (arch2.z - 90)) < Math.hypot(player.x - arch2.x, player.z - (arch2.z + 90)) ? -1 : 1;
      yield* hands.fly(curve([[player.x, player.z, player.y], [player.x + Math.sin(player.yaw) * 40, player.z + Math.cos(player.yaw) * 40, player.y], [arch2.x + 24 * side, arch2.z + 92 * side, 324], [arch2.x, arch2.z, 321], [arch2.x - 22 * side, arch2.z - 70 * side, 326]], 12), { slow: () => Math.hypot(player.x - arch2.x, player.z - arch2.z) < 75, until: () => false, cues: [] });
      lens.rest(2);
    },
  },

  city: {
    title: 'The City of Bells', secs: 50, after: 'sky',
    set(g) { g.settle(9); g.place({ mode: 'flying', x: -40, z: 380, y: 330, yaw: 0.1, speed: 34, awake: true }); },
    *play(g) {
      const { hands, lens, player, world } = g, C = CLOUD_DECK;
      lens.turn({ yaw: 0.12, pitch: -0.03, zoom: 1.4, slow: 2.4 });
      const ring = (a, r, y) => [C.cityX + Math.sin(a) * r, C.cityZ + Math.cos(a) * r, C.cityY + y];
      const eye = (a, r, y) => { const p = ring(a, r, y); return [p[0], p[2], p[1]]; };
      yield* hands.fly(curve([[player.x, player.z, player.y], [-70, 460, 336], ring(-2.5, 100, 12), ring(-2.0, 74, 18), ring(-1.4, 60, 24), ring(-0.8, 55, 30), ring(-0.1, 55, 33), ring(0.6, 58, 32), ring(1.3, 66, 26), ring(2.0, 84, 18), ring(2.6, 100, 10)], 12), { slow: s => s > 90 && s < 420, cues: [
        [70, () => lens.turn({ yaw: 0.55, pitch: 0, zoom: 1.6, slow: 2.6 })],
        [150, () => lens.paint({ secs: 7, fov: 46, eye: t => eye(-1.9 + t * 0.02, 26, 9), look: () => [player.x, player.y + 1, player.z] })],
        [232, () => lens.paint({ secs: 8, fov: 40, eye: t => eye(0.25 - t * 0.035, 88, 25 + t * 0.8), look: () => [player.x * 0.45 + C.cityX * 0.55, C.cityY + 24, player.z * 0.45 + C.cityZ * 0.55] })],
        [330, () => lens.turn({ yaw: 1.15, pitch: -0.06, zoom: 1.7, slow: 2 })],
        [430, () => lens.turn({ yaw: 0.4, pitch: 0, zoom: 1.2, slow: 2 })],
      ] });
      yield* hands.fly(curve([[player.x, player.z, player.y], [38, C.cityZ - 104, C.cityY + 8], [6, C.cityZ - 78, C.cityY + 6], [0, C.cityZ - 50, C.cityY + 5], [0, C.cityZ - 30, C.cityY + 4]], 8), { slow: true, until: () => Math.hypot(player.x - C.cityX, player.z - C.cityZ) < 45 });
      g.act();                                                   // land
      lens.snap({ yaw: 0.5, pitch: -0.02, zoom: 1.5 });
      yield* step(g, 5, { yaw: -0.2, pitch: -0.34, zoom: 1.7, slow: 4 }); // look up at him
      lens.turn({ yaw: 0.3, pitch: 0.05, zoom: 1.1, slow: 2 });
      const walk = (a, b, r = 21) => { const out = []; for (let i = 0; i <= 12; i++) { const t = a + (b - a) * i / 12; out.push([C.cityX + Math.sin(t) * r, C.cityZ + Math.cos(t) * r]); } return out; };
      yield* hands.follow(line(walk(Math.PI, Math.PI + 0.95, 22)), { pace: 3.2, stop: true, cues: [[6, () => lens.turn({ yaw: 1.1, pitch: 0.12, zoom: 1.5, slow: 3 })]] });
      yield* step(g, 4, { yaw: 1.5, pitch: 0.2, zoom: 1.7, slow: 3 });    // out over the edge
      lens.rest(2);
      yield* hands.follow(line([...walk(Math.PI + 0.9, Math.PI + 0.1, 20), [C.cityX, C.cityZ - 18]]), { pace: 3.2, stop: true });
      yield* hands.face(C.cityX, C.cityZ);
      yield* step(g, 1.6, { pitch: -0.1, zoom: 1 });
      world.nearHallDoor(player);
    },
  },

  hall: {
    title: 'His Hall', secs: 90, after: 'city',
    set(g) { g.settle(9); g.place({ mode: 'terrace', x: CLOUD_DECK.cityX, z: CLOUD_DECK.cityZ - 18.2, yaw: 0 }); },
    *play(g) {
      const { lens, held, world } = g, tour = world.santaHall.tour, ip = world.interiorPlayer;
      g.act();
      lens.snap({ yaw: 0.25, pitch: 0.05, zoom: 1.15 });
      const views = [{ yaw: 0, zoom: 1 }, { yaw: 0.35, zoom: 0.9 }, { yaw: -0.3, pitch: 0.05, zoom: 1.05 }, { yaw: 0.05, pitch: -0.02, zoom: 0.72 }, { yaw: -0.4, zoom: 1 }, { yaw: 0.3, pitch: 0.04, zoom: 1.1 }, { yaw: -0.2, zoom: 0.85 }, { yaw: 0.1, pitch: 0, zoom: 0.75 }];
      for (let i = 0; i < 8; i++) {
        lens.turn({ pitch: 0, ...views[i], slow: 4.5 });
        // Walk with him, a step behind
        for (let t = 0; t < (i === 5 ? 12.5 : 10.4); t += 1 / 60) {
          const d = tour.x * 0.62 - ip.x;
          held.delete('a'); held.delete('d');
          if (Math.abs(d) > 0.5) held.add(d > 0 ? 'd' : 'a');
          if (i === 4 && Math.abs(t - 6) < 0.02) { g.strips.hideSpeech(); }
          yield;
        }
        held.delete('a'); held.delete('d');
        if (i < 7) g.act();
      }
      g.strips.hideSpeech();
      yield* step(g, 3.5, { yaw: 0, pitch: 0.02, zoom: 0.62, slow: 4 });
      world.exitSantaHall();
    },
  },

  gold: {
    title: 'Gold Leaf', secs: 79,
    set(g) { g.settle(9); g.place({ mode: 'flying', x: 120, z: 300, y: 330, yaw: 0.5, speed: 36, weather: 'night', awake: true }); },
    *play(g) {
      const { hands, lens, player } = g;
      lens.turn({ yaw: 0.2, pitch: -0.12, zoom: 1.5, slow: 2.5 });
      yield* hands.fly(curve([[player.x, player.z, player.y], [170, 380, 332], [150, 450, 336], [115, 540, 334], [90, 600, 334]], 14), { cues: [[110, () => lens.beside({ yaw: 0.4, dist: 22, up: -1.5, fov: 48, max: 6.5, swing: 0.7, lead: 3 })]] });
      yield* ride(g, 'highAnvil', 0.6, [[80, () => lens.paint({ secs: 6, fov: 52, eye: () => [player.x + 34, player.y - 9, player.z - 20], look: () => [player.x, player.y + 6, player.z] })], [430, () => lens.turn({ yaw: 0.5, pitch: -0.16, zoom: 1.8, slow: 2.4 })]]);
      yield* ride(g, 'northArch', 0.9, [[70, () => lens.turn({ yaw: 0.3, pitch: -0.1, zoom: 1.3 })], [260, () => lens.beside({ yaw: 1.5, dist: 20, up: -2, fov: 46, max: 7, swing: 0.6 })], [560, () => lens.turn({ yaw: -0.5, pitch: -0.08, zoom: 1.6 })], [760, () => lens.beside({ yaw: 2.9, dist: 14, up: 1, fov: 60, max: 7, swing: -0.9 })]]);
      lens.turn({ yaw: 0.7, pitch: -0.05, zoom: 1.7, slow: 2.4 });
      yield* ride(g, 'cityReturn', 0.7, [[200, () => lens.beside({ yaw: -0.5, dist: 30, up: -3, fov: 44, max: 8, swing: -0.6 })], [540, () => lens.turn({ yaw: 0, pitch: -0.14, zoom: 1.4 })]]);
      // Hang there a while, with the city against the gold
      const C = CLOUD_DECK;
      yield* hands.fly(curve([[player.x, player.z, player.y], [player.x + Math.sin(player.yaw) * 60, player.z + Math.cos(player.yaw) * 60, player.y], [-60, 470, 338], [-130, 420, 340], [-190, 340, 336]], 14), { slow: s => s > 60, cues: [
        [70, () => lens.paint({ secs: 11, fov: 38, eye: t => [-150 + t * 1.5, 322 + t * 0.5, 330], look: () => [C.cityX * 0.6 + player.x * 0.4, C.cityY + 14, C.cityZ * 0.6 + player.z * 0.4] })],
      ] });
      yield* g.wait(1);
    },
  },

  home: {
    title: 'Down Again', secs: 56, after: 'gold',
    set(g) { g.settle(9); g.place({ mode: 'flying', x: -60, z: 250, y: 326, yaw: -0.4, speed: 34, weather: 'night', awake: true }); },
    *play(g) {
      const { hands, lens, player } = g, T = TOWN_CENTER;
      lens.turn({ yaw: 0.2, pitch: 0.2, zoom: 1.3, slow: 2 });
      let dark = false;
      const down = curve([[player.x, player.z, player.y], [player.x + Math.sin(player.yaw) * 90, player.z + Math.cos(player.yaw) * 90, 318], [-170, 300, 280], [-290, 330, 210], [-330, 430, 150], [-280, 520, 105], [-170, 560, 78], [-90, 490, 56], [-100, 400, 40], [-190, 388, 30]], 14);
      yield* hands.fly(down, { until: () => { if (!dark && player.y < 104) { dark = true; g.weather('night'); } return false; }, cues: [
        [150, () => lens.beside({ yaw: 0.8, dist: 18, up: 3, fov: 48, max: 6, swing: 0.8 })],
        [380, () => lens.turn({ yaw: 0.5, pitch: 0.4, zoom: 1.5, slow: 2 })],
        [560, () => lens.turn({ yaw: 0.2, pitch: 0.12, zoom: 1.2, slow: 2 })],
      ] });
      g.act();                                                   // back on the snow
      if (!dark) g.weather('night');
      lens.snap({ yaw: 0.3, zoom: 1.3 }); lens.rest(2.4);
      const road = back(east), s = along(road, player.x, player.z), end = along(road, T.x - 24, T.z - 6);
      const pts = curve([[player.x, player.z], [player.x - 22, player.z + 30], [-236, 440], [-206, 464], [T.x - 15, T.z - 13]], 8);
      yield* hands.follow(s < end ? line(pts) : line(pts), { pace: 17, stop: true, cues: [[40, () => lens.beside({ yaw: 0.5, dist: 10, up: 1.1, fov: 42, max: 5, swing: 0.6 })]] });
      yield* g.wait(1.4);
      lens.paint({ secs: 14, fov: 40, k: 4, eye: t => { const x = -182 - t * 1.5, z = 452 - t * 1.6; return [x, h(x, z) + 2.6 + t * 0.55, z]; }, look: t => [-164, 24 + t * 0.9, 486] });
      yield* g.wait(12.5);
    },
  },
};

// Through the storm and out of the top of it
function* climb(g) {
  const { hands, lens, player } = g;
  yield* g.wait(0.4);
  lens.turn({ yaw: 0.25, pitch: 0.12, zoom: 1.2, slow: 2 });
  const yaw = player.yaw, x = player.x, z = player.z;
  const far = d => [x + Math.sin(yaw) * d, z + Math.cos(yaw) * d];
  const mid = far(170), turn = [(-120 + mid[0]) / 2, (330 + mid[1]) / 2];
  const up = curve([[x, z, player.y], [...mid, 170], [turn[0] - 60, turn[1] + 60, 230], [-190, 330, 280], [-150, 240, 306], [-120, 200, 312]], 14);
  let out = false;
  yield* hands.fly(up, { until: () => {
    if (!out && player.y > CLOUD_DECK.topY) { out = true; lens.turn({ yaw: -0.2, pitch: -0.12, zoom: 1.6, slow: 2.2 }); }
    return false;
  }, cues: [[150, () => lens.beside({ yaw: 0.6, dist: 17, up: -2, fov: 52, max: 6, swing: 0.7 })]] });
  for (let t = 0; t < 12 && player.y < 304; t += 1 / 60) { hands.stick(0, 1); yield; } // never stop short of the light
  hands.stick(0, 0);
  yield* g.wait(2);
}

// Find a river, get into it, and let it have the reindeer.
function* ride(g, id, turns, cues = []) {
  const { hands, player } = g, r = WIND_RIVERS.find(v => v.id === id);
  let best = 0, score = 1e9;
  for (let i = 0; i < 80; i++) {
    const p = sampleRiver(r, i / 80), dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz) || 1;
    const facing = (dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw)) / d, flow = (dx * p.tx + dz * p.tz) / d;
    const cost = Math.abs(d - 95) + (1 - facing) * 90 + (1 - flow) * 110;
    if (cost < score) { score = cost; best = i / 80; }
  }
  const [a, b] = [sampleRiver(r, best), sampleRiver(r, best + 0.03)];
  yield* hands.fly(curve([[player.x, player.z, player.y], [player.x + Math.sin(player.yaw) * 30, player.z + Math.cos(player.yaw) * 30, (player.y + a.y) / 2], [a.x, a.z, a.y], [b.x, b.z, b.y]], 12));
  yield* hands.fly(river(id, best + 0.03, turns), { ahead: 0.9, cues });
}

Object.assign(CHAPTERS, quiet({ climb, ride }));
for (const p of PRINTS) CHAPTERS[p.id] = p;

export const STYLES = {
  // The marathon: a day, a night, and the sky
  long: { title: 'The Long Way Up', chapters: ['pass', 'woods', 'slopes', 'row', 'lake', 'finds', 'dusk', 'ridge', 'build', 'gate', 'storm', 'launch', 'sky', 'city', 'hall', 'gold', 'home'] },
  fast: { title: 'Flat Out', chapters: ['dash', 'vault', 'rapids', 'plunge'] },
  quiet: { title: 'Quiet Feet', chapters: ['slopes', 'finds', 'lake', 'ridge'] },
  prints: { title: 'The Picture Book', chapters: PRINTS.map(p => p.id) },
};

export function pickStyle(id, rand) {
  if (STYLES[id]) return id;
  if (CHAPTERS[id]) return 'long';
  const ids = Object.keys(STYLES);
  return ids[Math.floor(rand() * ids.length)];
}
