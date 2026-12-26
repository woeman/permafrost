// Full procedural Web Audio soundscape (Milestone 8) — 100% synthesized in code, zero audio files.
// Includes: runners/skis on snow, husky barks & panting, wind, bells (level-up, belfry, sky city),
// workshop hammering, gathering strikes, and a low choir that subtly turns out to be the machinery.

import { clamp, mix } from '../../art-direction/js/kit.js';

let ctx = null;
let muted = false;
let master = null;
let ambient = null; // continuous nodes lazily started on first audio unlock

function makeNoiseBuffer(c, seconds = 2.5) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const ch = buf.getChannelData(0);
  // Pink-ish smooth noise (deterministic LCG so audio never depends on Math.random)
  let seed = 0x51a7c3d1;
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    ch[i] = clamp((b0 + b1 + b2 + white * 0.14) * 0.9, -1, 1);
  }
  return buf;
}

function ensureAudio() {
  if (muted || typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.72;
      master.connect(ctx.destination);
    } catch { return null; }
  }
  if (ctx.state === 'suspended') {
    try { ctx.resume(); } catch {}
  }
  return ctx;
}

function ensureAmbient() {
  const c = ensureAudio();
  if (!c || !master) return null;
  if (ambient) return ambient;

  const noiseBuf = makeNoiseBuffer(c, 3.0);

  // 1) Runners / ski edges on snow: band-pass filtered crisp snow hiss
  const runSrc = c.createBufferSource();
  runSrc.buffer = noiseBuf;
  runSrc.loop = true;
  const runFilter = c.createBiquadFilter();
  runFilter.type = 'bandpass';
  runFilter.frequency.value = 1100;
  runFilter.Q.value = 1.1;
  const runGain = c.createGain();
  runGain.gain.value = 0.0001;
  runSrc.connect(runFilter);
  runFilter.connect(runGain);
  runGain.connect(master);
  runSrc.start();

  // 2) Valley & storm wind: deep sweeping band-pass howl
  const windSrc = c.createBufferSource();
  windSrc.buffer = noiseBuf;
  windSrc.loop = true;
  const windFilter = c.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 280;
  windFilter.Q.value = 2.4;
  const windGain = c.createGain();
  windGain.gain.value = 0.0001;
  windSrc.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(master);
  windSrc.start();

  // 3) Low choir that turns out to be the machinery:
  // Warm four-voice cathedral drone (A2-E3-A3-C#4) through a vowel formant filter,
  // smoothly cross-modulated by a 1.65 Hz industrial piston/conveyor pulse + metallic sawtooth harmonic
  // as you approach the camp chimneys, fly behind the statue, or pass the closed hall door!
  const choirGain = c.createGain();
  choirGain.gain.value = 0.0001;
  const choirFormant = c.createBiquadFilter();
  choirFormant.type = 'bandpass';
  choirFormant.frequency.value = 420;
  choirFormant.Q.value = 1.9;
  const choirPulseGain = c.createGain();
  choirPulseGain.gain.value = 1.0;

  const choirFreqs = [110.0, 164.81, 220.0, 277.18];
  const choirOscs = choirFreqs.map((f, i) => {
    const o = c.createOscillator();
    o.type = i % 2 === 0 ? 'sine' : 'triangle';
    o.frequency.value = f;
    const og = c.createGain();
    og.gain.value = i === 0 ? 0.36 : 0.22;
    o.connect(og);
    og.connect(choirFormant);
    o.start();
    return o;
  });

  // Industrial machinery layer sharing the EXACT same fundamental (55 Hz & 110 Hz sawtooth + 1.65 Hz piston LFO)
  const machOsc = c.createOscillator();
  machOsc.type = 'sawtooth';
  machOsc.frequency.value = 55.0;
  const machFilter = c.createBiquadFilter();
  machFilter.type = 'lowpass';
  machFilter.frequency.value = 260;
  const machGain = c.createGain();
  machGain.gain.value = 0.0001;

  const pistonLfo = c.createOscillator();
  pistonLfo.type = 'sine';
  pistonLfo.frequency.value = 1.65;
  const pistonDepth = c.createGain();
  pistonDepth.gain.value = 0.0;
  pistonLfo.connect(pistonDepth);
  pistonDepth.connect(choirPulseGain.gain);
  pistonLfo.start();

  machOsc.connect(machFilter);
  machFilter.connect(machGain);
  machGain.connect(choirPulseGain);
  choirFormant.connect(choirPulseGain);
  choirPulseGain.connect(choirGain);
  choirGain.connect(master);
  machOsc.start();

  // 4) Part 7 Wind River rising musical note (one pure sustained singing tone rising with river speed!)
  const riverOsc = c.createOscillator();
  riverOsc.type = 'sine';
  riverOsc.frequency.value = 293.66; // D4 rising cleanly toward A4/D5 in a Wind River!
  const riverGain = c.createGain();
  riverGain.gain.value = 0.0001;
  riverOsc.connect(riverGain);
  riverGain.connect(master);
  riverOsc.start();

  ambient = {
    runFilter, runGain,
    windFilter, windGain,
    choirGain, choirFormant, choirOscs, machGain, machFilter, pistonDepth,
    riverOsc, riverGain,
    pantTick: 0,
    breathTick: 0,
    skyBellTick: 0,
    // Six individual dogs' harness bell phases that start staggered and lock into unified rhythmic step during launch!
    dogBellPhases: [0.0, 0.19, 0.37, 0.53, 0.71, 0.86],
  };
  return ambient;
}

export function setMuted(m) {
  muted = !!m;
  if (master && ctx) {
    master.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.05);
  }
}

export function isMuted() { return muted; }

// Unlock audio cleanly on first keyboard or pointer gesture
export function unlockAudio() {
  if (!muted) ensureAmbient();
}

// Per-frame procedural soundscape update
export function updateSoundscape({
  speed = 0,
  lateralSpeed = 0,
  grounded = true,
  mode = 'sleigh',
  mood = 'day',
  altitude = 20,
  aboveClouds = false,
  inside = false,
  inSantaHall = false,
  nearCamp = 0,       // 0..1 proximity to the camp chimneys
  nearSkyCity = 0,    // 0..1 proximity to Sky City / Santa's Hall
  machineryReveal = 0,// 0..1 reveal factor (camp, back of statue, past closed hall door)
  launch = null,      // Part 5 & 8: Hold-F launch build-up state machine
  inRiver = 0,        // Part 7: 0..1 Wind River intensity -> one rising musical note!
  dt = 1 / 60,
}) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const amb = ensureAmbient();
  if (!amb) return;
  const now = ctx.currentTime;

  const launchActive = !!(launch && (launch.phase === 'charging' || launch.phase === 'committed'));
  const tEff = launchActive ? (launch.tEff || 0) : 0;
  const silenceCut = launchActive && tEff >= 3.58 && tEff < 4.00;
  if (silenceCut) {
    // Beat 4 (3.6..4.0 s): TRUE SILENCE — every continuous layer cuts dead!
    amb.runGain.gain.setTargetAtTime(0.0001, now, 0.018);
    amb.windGain.gain.setTargetAtTime(0.0001, now, 0.018);
    amb.choirGain.gain.setTargetAtTime(0.0001, now, 0.018);
    amb.machGain.gain.setTargetAtTime(0.0001, now, 0.018);
    amb.riverGain.gain.setTargetAtTime(0.0001, now, 0.018);
    return;
  }

  // 1) Runners / skis on snow (present in Beat 1 Gathering alongside breath, rising through Wind/Frost)
  const onSnow = !inside && grounded && (mode === 'sleigh' || mode === 'skis') && speed > 1.2;
  const slideAmt = onSnow ? clamp(speed / 30, 0, 1) : 0;
  const driftAmt = onSnow ? clamp(Math.abs(lateralSpeed) / 7, 0, 1) : 0;
  const gatherScale = launchActive ? mix(1.0, 0.72, launch.gatherAmt) : 1.0;
  const runVol = onSnow ? (0.018 + slideAmt * 0.085 + driftAmt * 0.075) * (mode === 'skis' ? 0.65 : 1.0) * gatherScale : 0.0001;
  amb.runGain.gain.setTargetAtTime(runVol, now, 0.07);
  amb.runFilter.frequency.setTargetAtTime(750 + slideAmt * 1150 + driftAmt * 650, now, 0.07);

  // 2) Wind: drains to hush during Beat 1 Gathering, swells powerfully 1.2..3.6 s,
  //    whisper-soft high air above the clouds (almost nothing but wind & small bells)!
  const stormAmt = (!inside && !aboveClouds && mood === 'storm') ? 1.0 : 0.0;
  const windSpd = (!inside && !aboveClouds) ? clamp((speed - 4) / 34, 0, 1) : 0;
  let windVol = inside
    ? 0.0001
    : aboveClouds
      ? (0.010 + clamp((speed - 24) / 50, 0, 1) * 0.018)
      : Math.max(0.004, windSpd * 0.07 + stormAmt * 0.14);
  if (launchActive) {
    const drain = 1 - launch.gatherAmt * (1 - launch.windAmt);
    windVol = Math.max(0.0003, windVol * drain + launch.windAmt * 0.145);
  }
  amb.windGain.gain.setTargetAtTime(windVol, now, 0.10);
  amb.windFilter.frequency.setTargetAtTime(
    aboveClouds ? (340 + clamp(speed / 75, 0, 1) * 260) : (210 + windSpd * 340 + stormAmt * 260 + (launchActive ? launch.windAmt * 420 : 0)),
    now, 0.14,
  );

  // 3) Low choir that is literally the SAME harmonic sound as the far-off camp machinery (nobody says so):
  //    Rises smoothly across Launch 2.0..3.6 s (and returns softly during Change 4.0..4.6 s),
  //    quietly absent in the open sky far from Sky City!
  const launchChoir = launchActive ? clamp((tEff - 2.0) / 1.5, 0, 1) * (tEff < 4.7 ? 1 : 0) : 0;
  const dronePresence = clamp(Math.max(nearSkyCity * 0.65, inSantaHall ? 0.62 : 0, nearCamp * 0.9, launchChoir * 0.85), 0, 1);
  const rev = clamp(machineryReveal, 0, 1);
  amb.choirGain.gain.setTargetAtTime(dronePresence > 0.02 ? 0.062 * dronePresence : 0.0001, now, 0.22);
  amb.choirFormant.frequency.setTargetAtTime(mix(440, 290, rev), now, 0.35);
  amb.machGain.gain.setTargetAtTime(dronePresence * rev * 0.16, now, 0.3);
  amb.machFilter.frequency.setTargetAtTime(mix(140, 380, rev), now, 0.3);
  amb.pistonDepth.gain.setTargetAtTime(rev * 0.42, now, 0.3);

  // 4) Part 7 Wind River: one clean rising musical note while riding a river (up to 75 m/s)
  const rAmt = (!inside && mode === 'flying') ? clamp(inRiver, 0, 1) : 0;
  const riverSpdFrac = clamp((speed - 35) / 40, 0, 1);
  amb.riverGain.gain.setTargetAtTime(rAmt > 0.02 ? 0.065 * rAmt : 0.0001, now, 0.18);
  amb.riverOsc.frequency.setTargetAtTime(mix(293.66, 440.0, riverSpdFrac), now, 0.22);

  // 5) Launch Layer 1 (Breath during Gathering 0.25..1.5 s) + Layer 3 (6 dogs' harness bells falling into step 1.2..3.58 s)!
  if (launchActive && tEff >= 0.25 && tEff < 1.5) {
    amb.breathTick += dt * 1.45;
    if (amb.breathTick >= 1.0) {
      amb.breathTick -= 1.0;
      playHeldBreath();
    }
  }
  if (launchActive && tEff >= 1.20 && tEff < 3.58) {
    const lockAmt = clamp((tEff - 1.35) / 1.95, 0, 1); // 0 = staggered 6 dogs, 1 = all 6 locked in step!
    const bellRate = mix(2.2, 4.4, lockAmt);
    const leadPhase = (amb.dogBellPhases[0] + dt * bellRate) % 1;
    for (let d = 0; d < 6; d++) {
      const prev = amb.dogBellPhases[d];
      let next = prev + dt * bellRate;
      if (d > 0 && lockAmt > 0.02) {
        // Gently pull each dog's bell phase into rhythmic lockstep with the lead dog!
        let diff = leadPhase - (next % 1);
        if (diff > 0.5) diff -= 1;
        if (diff < -0.5) diff += 1;
        next += diff * Math.min(1, lockAmt * 5.2 * dt);
      }
      if (Math.floor(next) > Math.floor(prev)) {
        playHarnessBell(d, mix(0.35, 0.92, lockAmt));
      }
      amb.dogBellPhases[d] = ((next % 1) + 1) % 1;
    }
  }

  // 6) Above the clouds: delicate small reindeer harness bells in the quiet sky!
  if (!inside && aboveClouds && mode === 'flying') {
    amb.skyBellTick += dt * mix(1.0, 2.2, clamp((speed - 18) / 55, 0, 1));
    if (amb.skyBellTick >= 1.0) {
      amb.skyBellTick -= 1.0;
      playHarnessBell(Math.floor(now * 3) % 6, 0.34);
    }
  }

  // 7) Subtle husky panting rhythm while pulling the sleigh at speed (quiet during launch!)
  if (!inside && !launchActive && mode === 'sleigh' && speed > 8 && grounded) {
    amb.pantTick += dt * (1.8 + speed * 0.06);
    if (amb.pantTick >= 1.0) {
      amb.pantTick -= 1.0;
      playPant();
    }
  }
}

function playHeldBreath() {
  if (muted || !ctx || ctx.state !== 'running' || !master) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filt = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(86, now + 0.36);
  filt.type = 'lowpass';
  filt.frequency.value = 340;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.038, now + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
  osc.connect(filt);
  filt.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + 0.45);
}

// Crisp small metallic harness bell for one of the 6 dogs (or small sky reindeer bells above the clouds)
function playHarnessBell(dogIndex = 0, volScale = 0.6) {
  if (muted || !ctx || ctx.state !== 'running' || !master) return;
  const now = ctx.currentTime;
  const pitches = [1318.5, 1480.0, 1568.0, 1760.0, 1975.5, 2093.0]; // bright hexatonic sleigh-bell cluster
  const base = pitches[dogIndex % pitches.length];
  for (let h = 0; h < 2; h++) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(h === 0 ? base : base * 2.02, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime((h === 0 ? 0.028 : 0.011) * volScale, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (h === 0 ? 0.14 : 0.08));
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}

// Huge deep low bronze bell for THE BREAK (4.7 s) — one resonant strike shattering the silence!
export function playBreakBell() {
  const c = ensureAudio();
  if (!c || !master) return;
  const now = c.currentTime;
  const freqs = [98.0, 196.2, 294.6, 392.8, 588.0];
  const gains = [0.28, 0.14, 0.075, 0.04, 0.02];
  freqs.forEach((f, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gains[i], now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (i === 0 ? 4.8 : 2.6 - i * 0.3));
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 4.9);
  });
}

function playPant() {
  if (muted || !ctx || ctx.state !== 'running' || !master) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(175, now);
  osc.frequency.exponentialRampToValueAtTime(125, now + 0.055);
  g.gain.setValueAtTime(0.014, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
  osc.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + 0.07);
}

// Husky bark when braking hard, calling dogs (C), or patting a dog (E)
export function playBark(pitchScale = 1.0) {
  const c = ensureAudio();
  if (!c || !master) return;
  const now = c.currentTime;
  for (let b = 0; b < 2; b++) {
    const t0 = now + b * 0.16;
    const osc = c.createOscillator();
    const filt = c.createBiquadFilter();
    const g = c.createGain();
    osc.type = 'sawtooth';
    const base = (b === 0 ? 330 : 370) * pitchScale;
    osc.frequency.setValueAtTime(base * 0.78, t0);
    osc.frequency.exponentialRampToValueAtTime(base * 1.42, t0 + 0.032);
    osc.frequency.exponentialRampToValueAtTime(base * 0.65, t0 + 0.11);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(780 * pitchScale, t0);
    filt.Q.value = 2.1;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.095, t0 + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    osc.connect(filt);
    filt.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + 0.13);
  }
}

// One low, unhurried carved bell when a trade reaches a new level. No fireworks.
export function playLowBell() {
  const c = ensureAudio();
  if (!c || !master) return;
  const now = c.currentTime;
  const freqs = [196.0, 392.4, 587.2];
  const gains = [0.16, 0.06, 0.025];
  freqs.forEach((f, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gains[i], now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (i === 0 ? 2.4 : 1.1));
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 2.5);
  });
}

// Deep bronze shift-change bell from the Sky City (also echoes faintly down in the valley at dusk!)
export function playCityBell(volScale = 1.0) {
  const c = ensureAudio();
  if (!c || !master) return;
  const now = c.currentTime;
  const freqs = [146.83, 293.66, 352.0, 441.5];
  const gains = [0.18, 0.075, 0.04, 0.022];
  freqs.forEach((f, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gains[i] * volScale, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (i === 0 ? 3.8 : 1.9));
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 3.9);
  });
}

// Soft rhythmic workshop hammering heard nearby once the workshop is built.
export function playHammer() {
  const c = ensureAudio();
  if (!c || !master) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
  g.gain.setValueAtTime(0.055, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
  osc.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + 0.09);
}

// Soft woodblock click when a gathering strike lands cleanly.
export function playStrike(clean = true) {
  const c = ensureAudio();
  if (!c || !master) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(clean ? 320 : 185, now);
  osc.frequency.exponentialRampToValueAtTime(clean ? 140 : 95, now + 0.09);
  g.gain.setValueAtTime(0.11, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
  osc.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + 0.12);
}

// Crisp snow landing crunch + taut rope snap when touching down from a jump (Part 2).
export function playLandingThud(clean = false) {
  const c = ensureAudio();
  if (!c || !master) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(clean ? 135 : 105, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
  g.gain.setValueAtTime(0.14, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + 0.17);
}
