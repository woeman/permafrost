// Procedural Web Audio sound engine (expanded into the full soundscape in Milestone 8).
// Milestone 3 provides the single low carved bell on new trade levels (Section 8.1).

let ctx = null;
let muted = false;

function ensureAudio() {
  if (muted || typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try { ctx = new AC(); } catch { return null; }
  }
  if (ctx.state === 'suspended') {
    try { ctx.resume(); } catch {}
  }
  return ctx;
}

export function setMuted(m) { muted = !!m; }
export function isMuted() { return muted; }

// One low, unhurried carved bell when a trade reaches a new level. No fireworks.
export function playLowBell() {
  const c = ensureAudio();
  if (!c) return;
  const now = c.currentTime;
  const freqs = [196.0, 392.4, 587.2]; // warm low G3 bell + gentle bronze overtones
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
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 2.5);
  });
}

// Soft rhythmic workshop hammering heard nearby once the workshop is built.
export function playHammer() {
  const c = ensureAudio();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
  g.gain.setValueAtTime(0.055, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}
// Soft woodblock click when a gathering strike lands cleanly.
export function playStrike(clean = true) {
  const c = ensureAudio();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(clean ? 320 : 185, now);
  osc.frequency.exponentialRampToValueAtTime(clean ? 140 : 95, now + 0.09);
  g.gain.setValueAtTime(0.11, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}
