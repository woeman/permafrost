// Watch me play, part four: the projector. Runs the chapters in film.js, draws the curtain and the one caption,
// and talks to the TV channel. main.js calls step() 60 times a second and shoot() once a picture.

import { WATCH, leaveWatch } from './guard.js';
import { createHands } from './hands.js';
import { createLens } from './lens.js';
import { CHAPTERS, STYLES, pickStyle, settle } from './film.js';
import { h } from '../js/land.js';

const HOME = 'https://woeman.github.io';
const DT = 1 / 60;

const CSS = `
#strip-errand, #strip-time, #strip-action, #strip-level, #strip-build, #touch-ui, #speech-hint, #gather-hint { display: none !important; }
#strip-speech { bottom: 3.6vh; width: max-content; max-width: 74vw; padding: 1.3vh 1.6vw; pointer-events: none; }
#speech-name { font-size: clamp(17px, 1.25vw, 26px); color: var(--deep); }
#speech-text { font-size: clamp(18px, 1.55vw, 32px); font-family: "IM Fell English", Georgia, serif; line-height: 1.25; }
#strip-gather { bottom: 7vh; pointer-events: none; }
body { cursor: none; }
#watch-curtain { position: fixed; inset: -2% -14%; background: var(--ink); z-index: 60; pointer-events: none; will-change: transform;
  clip-path: polygon(3% 0, 98% 0, 96.5% 9%, 98.4% 21%, 96.8% 34%, 98.2% 47%, 96.6% 61%, 98.5% 73%, 97% 88%, 98% 100%, 2% 100%, 3.4% 90%, 1.6% 77%, 3.2% 64%, 1.8% 50%, 3.4% 37%, 1.7% 24%, 3.3% 11%); }
#watch-caption { position: fixed; left: 4vw; bottom: 6vh; z-index: 61; pointer-events: none; opacity: 0; transition: opacity .7s ease;
  font: 400 clamp(24px, 2.5vw, 50px)/1 "IM Fell English", Georgia, serif; color: var(--ink); background: var(--paper); border: 2px solid var(--ink);
  box-shadow: inset 0 0 0 1.5px var(--ink); padding: .42em .8em .5em;
  clip-path: polygon(0 3%, 12% 0, 38% 3%, 62% 0, 88% 3%, 100% 0, 99.3% 40%, 100% 97%, 80% 100%, 52% 97%, 24% 100%, 0 97%, .8% 52%); }
#watch-caption.on { opacity: 1; }
@media (max-width: 700px) { #strip-speech { max-width: calc(100vw - 32px); width: calc(100vw - 32px); bottom: 4vh; } #watch-caption { bottom: 4vh; } }
`;

export function createWatch(host) {
  if (!WATCH) return null;
  const { player, rules, world, strips, launch, auto } = host;
  host.log = globalThis.__watchLog; // set by a test, nobody else
  let seed = WATCH.seed || Math.floor(Math.random() * 1e9) + 1;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const hands = createHands(host, rand);
  const lens = createLens(host, hands);
  if (WATCH.tv) host.hush();
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const curtain = Object.assign(document.createElement('div'), { id: 'watch-curtain' });
  const label = Object.assign(document.createElement('div'), { id: 'watch-caption' });
  document.body.append(curtain, label);

  // ---------- talking to the channel
  const targets = [...new Set([HOME, location.origin])];
  const say = msg => { for (const t of targets) { try { window.parent.postMessage({ app: 'watch', ...msg }, t); } catch { /* nobody there */ } } };
  let paused = false, over = false, failed = false;
  window.addEventListener('message', e => {
    if (!targets.includes(e.origin) || e.data?.app !== 'watch') return;
    if (e.data.do === 'pause') paused = true;
    if (e.data.do === 'play') paused = false;
  });
  const fail = reason => { if (failed) return; failed = true; say({ event: 'failed', reason: String(reason).slice(0, 200) }); };
  document.getElementById('game-canvas').addEventListener('webglcontextlost', () => fail('The picture was lost'));

  // ---------- curtain: an inked roller, left to right. 0 covers the sheet, 1 has rolled off.
  let roll = 0, covered = true, captionLeft = 0;
  const g = {
    host, player, rules, world, strips, launch, hands, lens, rand, touch: host.touch, held: host.held, h,
    pick: list => list[Math.floor(rand() * list.length)],
    *wait(secs) { for (let t = 0; t < secs; t += DT) yield; },
    *until(test, max = 30) { for (let t = 0; t < max && !test(); t += DT) yield; },
    caption(text, secs = 4.2) { label.textContent = text; label.classList.add('on'); captionLeft = secs; },
    hush() { label.classList.remove('on'); captionLeft = 0; },
    act: host.act,
    // E, and then a moment to look at what it did
    *use(secs = 0.5) { host.act(); yield* g.wait(secs); },
    tap(key) { hands.press(key, 0.1); },
    weather(kind, instant = false) { rules.weatherOverride = kind; if (rules.currentMood !== kind) { rules.currentMood = kind; host.switchMood(kind, instant); } },
    // Put the player somewhere new. Only ever done behind the curtain.
    place({ x, z, yaw = 0, mode = 'sleigh', speed = 0, weather = null, y = null, sled = null, awake = false, timed = false }) {
      if (world.inSantaHall) world.exitSantaHall();
      if (world.activeBunker) world.exitBunker();
      if (world.town.cursor.active) world.town.closeBuildMode();
      strips.hideSpeech(); strips.cancelGather(); strips.setMapOpen(false);
      auto.active = false;
      hands.drop(); lens.snap();
      host.resetLaunch(launch);
      launch.wake = awake ? 1 : 0;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      if (mode === 'flying') {
        host.startFlying(player, { x, y, z, yaw });
        player.speed = speed || 34; player.vy = 0; player.pitch = 0;
        host.setZone(y);
        g.weather(weather || 'day', true);
      } else if (mode === 'terrace') {
        Object.assign(player, { mode, x, z, y: host.CLOUD_DECK.cityY + 0.1, yaw, vx: 0, vy: 0, vz: 0, speed: 0, pitch: 0, roll: 0, grounded: true });
        host.setZone(400);
        g.weather('day', true);
      } else {
        host.setZone(0);
        Object.assign(player, { mode, x, z, y: h(x, z), yaw, dogYaw: yaw, vx: fx * speed, vy: 0, vz: fz * speed, speed, grounded: true, airTime: 0, tipped: 0,
          autoCruise: speed > 3, lateralSpeed: 0, steerVisual: 0, roll: 0, pitch: 0, herringbone: 0, finished: !timed, finishTime: timed ? null : 0, runTime: 0, burstFuel: 1, landingBurst: 0, crouch: 0, jumpCharge: 0 });
        const s = mode === 'sleigh' ? { x, z, yaw } : { x: x - 6, z: z - 9, yaw, ...sled };
        Object.assign(player.sleigh, s, { y: h(s.x, s.z), dogYaw: s.yaw, speed: mode === 'sleigh' ? speed : 0, calling: false });
        if (weather) g.weather(weather, true);
      }
      world.prewarmAround(x, z);
    },
    // Stock the pack and put up what the story says is already there.
    settle(count) { settle(rules, count); host.rebuilt(); },
    give(items) { for (const [k, n] of Object.entries(items)) rules.pack[k] = n; },
  };

  function* close(secs = 0.42) {
    if (covered) return;
    label.classList.remove('on');
    for (let t = 0; t < secs; t += DT) { const u = t / secs; roll = -1 + u * u * (3 - 2 * u); yield; }
    roll = 0; covered = true;
    yield; yield;
  }
  function* open(secs = 0.55) {
    for (let t = 0; t < secs; t += DT) { const u = t / secs; roll = u * u * (3 - 2 * u); yield; }
    roll = 1; covered = false;
  }

  // A cut to another place inside a chapter
  g.cut = function* cut(fn) {
    yield* close();
    fn();
    for (let i = 0; i < 20; i++) yield;
    strips.hideSpeech();
    yield* open();
  };

  const style = pickStyle(WATCH.style, rand);
  const wanted = WATCH.chapter ? WATCH.chapter.split(',').filter(id => CHAPTERS[id]) : [];
  const list = wanted.length ? wanted : STYLES[style].chapters;
  const seconds = Math.round(list.reduce((sum, id) => sum + CHAPTERS[id].secs, 0));
  g.style = style;

  function* film() {
    let before = null, first = true;
    for (const id of list) {
      const ch = CHAPTERS[id];
      const flows = ch.after && ch.after === before;
      if (!flows) {
        yield* close();
        ch.set(g);
        for (let i = 0; i < 20; i++) yield;
        strips.hideSpeech();
      }
      say({ event: 'chapter', title: ch.title, id });
      if (host.log) host.log('chapter', id, ch.title);
      if (first) { say({ event: 'ready', game: 'Permafrost', style, seconds }); first = false; }
      if (!flows) { const o = open(); for (const _ of o) { ch.roll?.(g); yield; } }
      if (ch.label !== false) g.caption(ch.title);
      yield* ch.play(g);
      before = id;
    }
    label.classList.remove('on');
    yield* g.wait(1.2);
    say({ event: 'ended' });
    over = true;
  }

  const reel = film();
  curtain.style.transform = 'translateX(0)';
  if (!WATCH.tv) {
    const pads = setInterval(() => {
      for (const p of navigator.getGamepads?.() || []) if (p && (p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > 0.6))) { clearInterval(pads); leaveWatch(); }
    }, 250);
  }

  return {
    get paused() { return paused || over; },
    style, seconds, chapters: list, hands, lens,
    step(dt) {
      if (over || failed) return;
      try { reel.next(); } catch (err) { console.error(err); fail(err.message); hands.drop(); return; }
      hands.step(dt);
      lens.step(dt);
      if (captionLeft > 0 && ((captionLeft -= dt) <= 0 || strips.isSpeechOpen())) label.classList.remove('on');
    },
    shoot(camera) {
      lens.shoot(camera);
      curtain.style.visibility = roll >= 1 ? 'hidden' : 'visible';
      curtain.style.transform = `translateX(${(roll * 100).toFixed(2)}%)`;
    },
  };
}
