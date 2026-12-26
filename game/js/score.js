// The music. Each place has its own tunes, made in Cadence and played from assets/audio/music.
// A tune plays once, to its own ending, then the valley gets its quiet back for a while before the next one starts.
// main.js calls updateScore() once a frame, which also runs the sound effects (sfx.js), and nothing else here touches the game. If anything goes wrong the music
// stops and the game carries on.

import { updateSfx } from './sfx.js';
import { DAY_LENGTH } from './rules.js';

const BASE = new URL('../../assets/audio/music/', import.meta.url);

// place: where a tune belongs. Leaving that place fades it out. when: the moments that start it. mood: only in this light, if it says so.
export const TUNES = [
  { id: 'the-low-pass',           place: 'valley', when: ['run'] },
  { id: 'six-dogs-one-road',      place: 'valley', when: ['run'] },
  { id: 'slipstream',             place: 'valley', when: ['run'], mood: ['night', 'dusk'] },
  { id: 'kettle-lake',            place: 'valley', when: ['walk', 'home'] },
  { id: 'paper-snow',             place: 'valley', when: ['walk'], mood: ['day'] },
  { id: 'the-harp-under-the-ice', place: 'valley', when: ['walk', 'home'], mood: ['night', 'dusk'] },
  { id: 'every-lamp-you-light',   place: 'valley', when: ['home'], mood: ['night', 'dusk'] },
  { id: 'last-of-the-light',      place: 'valley', when: ['run', 'walk', 'home'], mood: ['dusk'] },
  { id: 'eleven-below',           place: 'valley', when: ['storm'], mood: ['storm'] },
  { id: 'above-the-weather',      place: 'sky',    when: ['sky'] },
  { id: 'slipstream',             place: 'sky',    when: ['sky'] },
  { id: 'the-good-chairs',        place: 'bunker', when: ['bunker'] },
  { id: 'tea-at-the-window',      place: 'hall',   when: ['hall'] },
];

const LEVEL = { On: 0.6, Quiet: 0.27, Off: 0 }; // the Music setting
const STEPS = ['On', 'Quiet', 'Off'];
const FIRST_WAIT = 2.5;      // seconds from the first tap or key to the first tune
const REST = [24, 48];       // seconds of quiet after a tune has ended by itself
const MOVE_WAIT = 2.5;       // seconds of quiet after a change of place
const KEY = 'permafrost-music';

// ---------- where are we? (pure, so the tests can check it)
export function momentOf(state) { return { ...spot(state), mood: lightOf(state.rules) }; }
// day, storm, night, or the two minutes either side of the light going
function lightOf(r) {
  const mood = r?.currentMood || 'day', t = r?.worldTime % DAY_LENGTH;
  return mood !== 'storm' && !r?.weatherOverride && t > 500 && t < 690 ? 'dusk' : mood;
}
function spot({ player, world, rules, launch = null, cloudTop = 292, home = null }) {
  if (world?.inSantaHall) return { place: 'hall', when: 'hall' };
  if (world?.activeBunker) return { place: 'bunker', when: 'bunker' };
  const phase = launch?.phase;
  if (phase === 'charging' || phase === 'committed') return { place: 'launch', when: 'launch' };
  if (player.mode === 'terrace' || (player.mode === 'flying' && player.y >= cloudTop)) return { place: 'sky', when: 'sky' };
  if (player.mode === 'flying') return { place: 'air', when: 'air' };
  if (rules?.currentMood === 'storm') return { place: 'valley', when: 'storm' };
  if (home && Math.hypot(player.x - home.x, player.z - home.z) < 60 && player.speed < 9) return { place: 'valley', when: 'home' };
  return { place: 'valley', when: player.mode === 'sleigh' ? 'run' : 'walk' };
}

// The next tune for a moment: one written for it if there is one, never the same tune twice running if there's another to play.
export function nextTune(moment, last = null, roll = Math.random(), tunes = TUNES) {
  const here = tunes.filter(t => t.place === moment.place && (!t.mood || t.mood.includes(moment.mood || 'day')));
  const fits = here.filter(t => t.when.includes(moment.when));
  let pool = fits.filter(t => t.id !== last);
  if (!pool.length && fits.length) pool = here.filter(t => t.id !== last);
  if (!pool.length) pool = fits;
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(roll * pool.length))] : null;
}

// ---------- playing
let ctx = null, el = null, gain = null, failed = false, unlocked = false, sfxFailed = false;
let now = null;              // the tune playing
let last = null, wait = FIRST_WAIT, leaving = 0, level = 0, retry = 0;
let setting = readSetting();

function readSetting() {
  try { const s = localStorage.getItem(KEY); return STEPS.includes(s) ? s : 'On'; } catch { return 'On'; }
}

function build() {
  if (el || failed) return;
  try {
    el = new Audio();
    el.preload = 'none';
    el.addEventListener('ended', () => { if (!now) return; last = now.id; now = null; wait = REST[0] + Math.random() * (REST[1] - REST[0]); });
    el.addEventListener('error', () => { if (now) { last = now.id; now = null; wait = 45; } });
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      ctx = new AC();
      gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain);
      gain.connect(ctx.destination);
    }
  } catch { failed = true; }
}

// Browsers only allow sound after a tap or a key. The first one also starts and stops the player on a moment of silence,
// which is what lets an iPhone start tunes later without another tap.
const hush = () => 'data:audio/wav;base64,' + btoa('RIFF\xb4\x01\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x90\x01\0\0' + '\x80'.repeat(400));
function unlock() {
  build();
  if (failed || !el) return;
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
  if (unlocked) return;
  unlocked = true;
  if (!now) { el.src = hush(); el.play().catch(() => {}); }
}

function setLevel(v) {
  level = v;
  if (gain) gain.gain.setTargetAtTime(v, ctx.currentTime, 0.04);
  else if (el) el.volume = v;
}

function start(tune) {
  now = tune;
  leaving = 0;
  el.src = new URL(tune.id + '.mp3', BASE).href;
  setLevel(0);
  el.play().catch(() => { retry = 2; });
}

function stop() {
  if (now) last = now.id;
  now = null;
  if (el) { el.pause(); el.removeAttribute('src'); el.load(); }
}

// Once a frame. dt in seconds.
export function updateScore(state) {
  if (failed || !unlocked || !el) return;
  try { step(state); } catch { failed = true; try { el.pause(); } catch {} }
  if (!sfxFailed) try { updateSfx(ctx, state); } catch { sfxFailed = true; }
}

function step({ player, world, rules, launch = null, paused = false, dt = 1 / 60, cloudTop, home }) {
  const want = rules.soundOn === false ? 0 : LEVEL[setting];
  const m = momentOf({ player, world, rules, launch, cloudTop, home });

  if (want === 0) {
    if (now) { setLevel(Math.max(0, level - dt * 1.5)); if (level === 0) { stop(); wait = 1.5; } }
    return;
  }
  if (now) {
    if (el.paused && !el.ended && !document.hidden) { retry -= dt; if (retry <= 0) { retry = 2; el.play().catch(() => {}); } }
    // a new place fades the tune out: slowly as a rule, at once when the launch holds its breath
    if (m.place !== now.place && m.place !== 'air') leaving = m.place === 'launch' ? 0.9 : 3.5;
    else if (m.place === now.place) leaving = 0;
    if (leaving) {
      setLevel(Math.max(0, level - dt * want / leaving));
      if (level === 0) { stop(); wait = MOVE_WAIT; }
      return;
    }
    const goal = want * (paused ? 0.5 : 1);
    if (Math.abs(goal - level) > 0.002) setLevel(level + Math.sign(goal - level) * Math.min(Math.abs(goal - level), dt * 0.35));
    return;
  }
  if (paused) return;
  wait -= dt;
  if (wait > 0) return;
  const tune = nextTune(m, last);
  if (tune) start(tune);
  else wait = 1; // nothing written for here: look again in a second
}

export function scoreState() {
  return { tune: now?.id || null, level: +level.toFixed(3), wait: +wait.toFixed(1), setting, unlocked, failed, at: el ? +(el.currentTime || 0).toFixed(1) : 0 };
}

// ---------- the Music line in Settings. It's added here, before the settings are read, so no other file has to change.
function cycle() {
  setting = STEPS[(STEPS.indexOf(setting) + 1) % STEPS.length];
  try { localStorage.setItem(KEY, setting); } catch {}
  label();
}
function label() { const e = document.getElementById('set-music'); if (e) e.textContent = setting; }

if (typeof document !== 'undefined') {
  const after = document.querySelector('#settings-list [data-setting="sound"]');
  if (after && !document.getElementById('set-music')) {
    const row = document.createElement('button');
    row.className = 'menu-item';
    row.dataset.setting = 'music';
    row.innerHTML = '<span>Music</span><strong id="set-music"></strong>';
    after.after(row);
    row.addEventListener('click', cycle);
    label();
    window.addEventListener('keydown', e => {
      if (!['e', 'enter', ' '].includes(e.key.toLowerCase()) || e.repeat) return;
      const box = document.getElementById('strip-settings');
      if (box && !box.hidden && row.classList.contains('selected')) { e.preventDefault(); cycle(); }
    }, true);
  }
  for (const type of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(type, unlock, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!el || !now) return;
    if (document.hidden) el.pause(); else el.play().catch(() => { retry = 1; });
  });
}
