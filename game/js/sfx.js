// Recorded-style sound effects, on top of the game's own procedural sound (sound.js): paws and breath, runners, wind, footsteps,
// snow and magic. The files are in assets/audio/sfx. score.js calls updateSfx() once a frame. The Sound setting turns them off.

const BASE = new URL('../../assets/audio/sfx/', import.meta.url);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Loops are saved with 0.4 s of themselves at each end, so playing from 0.2 for exactly this long never clicks, whatever the MP3 decoder adds.
export const LOOPS = { 'huskies-run': 4.6, runners: 7, 'fly-wind': 14, 'valley-air': 18 };

// ---------- how loud each loop should be, and how fast it plays (pure, so the tests can check it)
export function loopMix({ player, world, rules, launch = null, paused = false, cloudTop = 292 }) {
  const mix = { 'huskies-run': [0, 1], runners: [0, 1], 'fly-wind': [0, 1], 'valley-air': [0, 1] };
  if (rules?.soundOn === false || paused || world?.inSantaHall || world?.activeBunker || world?.inside) return mix;
  const v = player.speed || 0, phase = launch?.phase;
  const launching = phase === 'charging' || phase === 'committed' || phase === 'summon';
  if (launching) return mix; // the launch has its own sound, and its own silence
  if (player.mode === 'flying') {
    const high = player.y >= cloudTop;
    mix['fly-wind'] = [clamp(0.2 + (v - 12) / 80, 0.2, 0.8) * (high ? 0.8 : 1), 0.86 + clamp(v / 75) * 0.34];
    return mix;
  }
  const slide = player.grounded && v > 1.2 && player.mode !== 'foot' && player.mode !== 'terrace' ? clamp(v / 28) : 0;
  if (slide) {
    if (player.mode === 'sleigh') mix['huskies-run'] = [0.14 + 0.32 * clamp((v - 1.2) / 16), 0.62 + clamp(v / 40) * 0.5];
    mix.runners = [slide * (player.mode === 'skis' ? 0.36 : 0.38), (player.mode === 'skis' ? 1.08 : 0.88) + slide * 0.2];
  }
  const storm = rules?.currentMood === 'storm';
  mix['valley-air'] = [(storm ? 1 : 0.6) * (1 - slide * 0.6), storm ? 1.12 : 1];
  return mix;
}

// ---------- which single sounds start this frame, from what has changed since the last one (pure)
export function shotsFor(now, was) {
  const out = [];
  if (!was) return out;
  if (now.lifting && !was.lifting) out.push(['magic-lift', 0.55]);
  else if (now.flying && !was.flying && !was.lifting && !was.above) out.push(['magic-lift', 0.5]);
  if (now.flying && now.above && !was.above && was.flying) out.push(['magic-clouds', 0.6]);
  if (!now.flying && was.flying && !now.terrace) out.push(['magic-land', 0.5]);
  if (now.finds > was.finds) out.push(['magic-find', 0.6]);
  if (now.burst > was.burst + 0.25 && now.grounded) out.push(['snow-spray', 0.35 + now.burst * 0.4]);
  else if (now.side > 5 && was.side <= 5 && now.grounded && !now.foot) out.push(['snow-spray', 0.32]);
  if (now.foot && now.moving && now.stride !== was.stride) out.push(['step', 0.55]);
  return out;
}

const PICKS = { step: 5, 'snow-spray': 3 };
const buffers = new Map(), loops = {};
let bus = null, was = null, lastPick = {}, howl = 40, sprayWait = 0;

function load(ctx, name) {
  if (buffers.has(name)) return buffers.get(name);
  buffers.set(name, null); // on its way
  fetch(new URL(name + '.mp3', BASE)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
    .then(b => buffers.set(name, b)).catch(() => {});
  return null;
}

function shot(ctx, name, vol) {
  if (PICKS[name]) {
    let n; do n = 1 + Math.floor(Math.random() * PICKS[name]); while (n === lastPick[name]);
    lastPick[name] = n; name += '-' + n;
  }
  const buf = load(ctx, name);
  if (!buf) return;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf;
  if (/^(step|snow)/.test(name)) src.playbackRate.value = 0.93 + Math.random() * 0.14;
  g.gain.value = vol;
  src.connect(g); g.connect(bus); src.start();
  src.onended = () => { try { g.disconnect(); } catch {} };
}

function setLoop(ctx, name, vol, rate) {
  let l = loops[name];
  if (!l) {
    if (vol <= 0.001) return;
    const buf = load(ctx, name);
    if (!buf) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = 0.2; src.loopEnd = 0.2 + LOOPS[name];
    g.gain.value = 0; src.connect(g); g.connect(bus); src.start(0, 0.2 + Math.random() * LOOPS[name] * 0.9);
    l = loops[name] = { src, g, vol: 0, rate: 1 };
  }
  if (Math.abs(vol - l.vol) > 0.004 || (vol === 0 && l.vol !== 0)) { l.vol = vol; l.g.gain.setTargetAtTime(vol, ctx.currentTime, vol < 0.01 ? 0.12 : 0.22); }
  if (vol > 0 && Math.abs(rate - l.rate) > 0.01) { l.rate = rate; l.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.3); }
}

export function updateSfx(ctx, s) {
  if (!ctx || ctx.state !== 'running') return;
  if (!bus) {
    bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(ctx.destination);
    for (const n of ['step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'snow-spray-1', 'snow-spray-2', 'snow-spray-3']) load(ctx, n);
  }
  const { player: p, rules, launch, dt = 1 / 60, cloudTop = 292 } = s;
  const mix = loopMix(s);
  for (const name in mix) setLoop(ctx, name, mix[name][0], mix[name][1]);
  const now = {
    flying: p.mode === 'flying', terrace: p.mode === 'terrace', foot: p.mode === 'foot' || p.mode === 'terrace', grounded: !!p.grounded,
    above: (p.mode === 'flying' && p.y >= cloudTop) || p.mode === 'terrace',
    lifting: launch?.phase === 'committed', finds: rules.discoveredFinds?.size || 0, burst: p.landingBurst || 0,
    side: Math.abs(p.lateralSpeed || 0), moving: p.speed > 0.4, stride: Math.floor((p.walkCycle || 0) / Math.PI),
  };
  if (launch?.phase === 'charging') load(ctx, 'magic-lift');
  if (now.flying) { load(ctx, 'magic-clouds'); load(ctx, 'magic-land'); }
  sprayWait -= dt;
  const quiet = rules.soundOn === false || s.paused;
  if (!quiet) for (const [name, vol] of shotsFor(now, was)) {
    if (name === 'snow-spray') { if (sprayWait > 0) continue; sprayWait = 0.9; }
    shot(ctx, name, vol);
  }
  was = now;
  // now and then, at night in the open, one of somebody's dogs a long way off
  if (!quiet && rules.currentMood === 'night' && !now.above && !now.flying && !s.world?.inside && !s.world?.activeBunker) {
    howl -= dt;
    if (howl < 8) load(ctx, 'howl-far');
    if (howl <= 0) { howl = 80 + Math.random() * 90; shot(ctx, 'howl-far', 0.6); }
  }
}

export const sfxState = () => ({ loops: Object.fromEntries(Object.entries(loops).map(([k, l]) => [k, +l.vol.toFixed(2)])), loaded: [...buffers].filter(b => b[1]).length });
