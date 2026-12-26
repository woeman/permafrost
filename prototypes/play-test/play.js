// Plays the real game with real key presses and writes down what happened. ?scene=drive&w=1280&h=800
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1280), H = +(q.get('h') || 800);
const log = document.getElementById('log'), box = document.getElementById('box'), lines = [];
const say = (...a) => { lines.push(a.join(' ')); log.textContent = lines.join('\n'); };
// Drawing is off while the game plays, because a slow machine can take seconds a picture. It comes back on for the last one.
window.__skip = !q.has('draw');
const errs = []; let w, pf, frame;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function load() {
  const base = new URL('../../game/', location.href).href;
  let html = await (await fetch(base + 'index.html')).text();
  // ?next tries the new sound files in prototypes/next in place of the game's own, before they go in
  const at = d => new URL(d, location.href).href, map = q.has('next') ? `<script type="importmap">{"imports":{"${at('../../game/js/score.js')}":"${at('../next/score.js')}"}}<\/script>` : '';
  html = html.replace('<head>', `<head><base href="${base}">${map}<script>onerror=(m,s,l)=>{parent.__err(m+' '+s+':'+l)};onunhandledrejection=e=>parent.__err('promise '+(e.reason&&e.reason.message||e.reason));{const G=self.WebGL2RenderingContext&&WebGL2RenderingContext.prototype;if(G)for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','blitFramebuffer','clear']){const f=G[k];G[k]=function(...a){if(!parent.__skip)return f.apply(this,a)}}}{const r=requestAnimationFrame;self.__n=0;self.__ms=0;requestAnimationFrame=f=>r(t=>{const a=performance.now();f(t);self.__ms+=performance.now()-a;self.__n++})}{const c=console.error;console.error=(...a)=>{parent.__err(a.join(' ').slice(0,300));c(...a)}}<\/script>${q.has('no3d') ? `<script src="${new URL('./no3d.js', location.href).href}"><\/script>` : ''}`);
  window.__err = m => { if (/ANGLE_instanced_arrays/.test(m)) return; if (errs.length < 12) errs.push(m); say('ERROR', m); };
  frame?.remove(); frame = document.createElement('iframe'); frame.width = W; frame.height = H; frame.allow = 'autoplay'; frame.srcdoc = html; box.append(frame);
  await until('the game to start', () => frame.contentWindow?.pf?.state, 25);
  w = frame.contentWindow; pf = w.pf; w.focus();
  w.eval("import(new URL('./js/score.js', document.baseURI).href).then(m => window.__score = m.scoreState);import(new URL('./js/sfx.js', document.baseURI).href).then(m => window.__sfx = m.sfxState).catch(() => {})");
}
async function until(what, f, sec = 20) { const t = performance.now(); while (performance.now() - t < sec * 1000) { let v; try { v = f(); } catch {} if (v) return v; await sleep(40); } say('TIMED OUT waiting for', what); return null; }
const down = k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const up = k => w.dispatchEvent(new w.KeyboardEvent('keyup', { key: k, bubbles: true }));
const tap = async k => { down(k); await sleep(60); up(k); await sleep(120); };
const st = () => pf.state, snap = t => { const s = st(); say(t + ':', s.mode, s.mood, `speed ${s.speed}`, `x ${s.x} y ${s.y} z ${s.z}`, `${pf.fps} fps ${pf.calls} calls ${pf.tris} tris`, w.__score ? (z => `| music ${z.tune || '-'} ${z.level} at ${z.at}s${z.failed ? ' FAILED' : ''}`)(w.__score()) : '', w.meter ? 'loud ' + w.meter().join(' ') + ' dB' : '', w.__sfx ? JSON.stringify(w.__sfx()) : ''); };
const words = id => w.document.getElementById(id), open = id => !words(id).hidden;
const wide = () => w.document.documentElement.scrollWidth > w.innerWidth;
const top = async () => { w.document.querySelector('[data-action="restart"]').click(); await sleep(400); }; // Run from the Low Pass
const S = {
  async start() { snap('start'); },
  async foot() { await top(); await tap('f'); down('w'); await until('room to park', () => st().speed > 5, 8); await sleep(2500); up('w'); snap('skiing'); down('s'); await until('slow', () => st().speed < 3, 8); up('s'); await tap('f'); down('w'); for (let i = 0; i < 4; i++) { await sleep(1500); snap('walking'); } up('w'); },
  async wait() { for (let i = 0; i < 6; i++) { await sleep(3000); snap('listening'); } },
  async listen() { await top(); down('w'); for (let i = 0; i < 8; i++) { await sleep(2000); snap('driving'); } up('w'); await tap('Escape'); await sleep(3000); snap('paused'); await tap('Escape'); },
  async drive() {
    await top(); pf.setTimeScale(3); down('w'); await until('speed', () => st().speed > 14); snap('sleigh running');
    const y = st().y; down(' '); await until('a jump', () => !st().grounded, 6); up(' '); snap('in the air'); await until('landing', () => st().grounded, 10); snap('landed, jumps ' + st().jumpsCleared);
    down('a'); await sleep(1500); up('a'); snap('steered left'); up('w'); down('s'); await until('braking', () => st().speed < 4, 12); up('s'); snap('braked');
    await tap('f'); await until('skis', () => st().mode !== 'sleigh', 5); snap('tapped F'); await tap('c'); await tap('f'); await sleep(1500); snap('dogs called, tapped F');
  },
  async jump() { await top(); pf.setTimeScale(2); down('w'); await until('speed', () => st().speed > 16); down(' '); await until('a jump', () => !st().grounded, 8); up(' '); await sleep(+(q.get('ms') || 500)); snap('jumping'); },
  async camera() {
    const c = () => { const s = st(); return `yaw ${s.camYaw} pitch ${s.camPitch} zoom ${s.camZoom}`; }; say('camera at rest', c());
    for (const k of ['j', 'l', 'i', 'k', 'u', 'o']) { const a = c(); down(k); await sleep(1200); up(k); say('held', k.toUpperCase(), a, '->', c()); await sleep(200); }
    down('j'); await sleep(+(q.get('ms') || 2500)); up('j'); say('turned', c());
  },
  async launch() {
    const stop = q.get('beat'); await top(); pf.setTimeScale(+(q.get('ts') || 3)); down('w'); await until('speed', () => st().speed > 10); up('w'); snap('before'); down('f'); let last = '';
    const t = performance.now(); while (performance.now() - t < 45000) { const s = st(); if (s.launchBeat !== last) { last = s.launchBeat; snap('beat ' + last); if (last === stop) break; } if (s.mode === 'flying') break; await sleep(20); }
    if (stop) { pf.setTimeScale(1); await sleep(300); return; }
    up('f'); snap('flying'); say('wake', st().wake); down('i'); up('i');
    down('w'); await until('the clouds', () => st().brokeCloudsAt != null || st().y > 292, 40); snap('above the clouds'); up('w'); await sleep(1500); snap('gliding');
  },
  async river() {
    const id = q.get('id'); const m = await w.eval("import(new URL('./js/wind.js', document.baseURI).href)"); const r = m.WIND_RIVERS.find(r => r.id === id) || m.WIND_RIVERS[0];
    const p = m.sampleRiver(r, 0), p2 = m.sampleRiver(r, 0.02);
    pf.fly({ above: true, x: p.x, y: p.y, z: p.z, yaw: Math.atan2((p2.x - p.x), (p2.z - p.z)) }); pf.setTimeScale(2); down('w'); let best = 0, inside = null; const t = performance.now();
    while (performance.now() - t < 14000) { const s = st(); best = Math.max(best, s.speed); if (s.inRiver && !inside) { inside = s.inRiver; snap('caught ' + inside); } await sleep(40); } up('w'); snap('after the river, fastest ' + best); if (!inside) say('NOT caught by a river');
  },
  async menus() {
    await tap('Escape'); say('pause menu', open('strip-menu'), 'sideways scroll', wide()); await tap('Escape'); say('closed', !open('strip-menu'));
    await tap('m'); say('map', open('strip-map')); await tap('m'); await tap('q'); say('pack', open('strip-pack')); await tap('q'); await tap('Escape'); for (let i = 0; i < 7; i++) await tap('s'); await tap('e'); say('settings', open('strip-settings'), [...w.document.querySelectorAll('#settings-list .menu-item')].map(b => b.textContent).join(' | '));
    for (let i = 0; i < 4; i++) await tap('s'); say('selected', w.document.querySelector('#settings-list .selected')?.textContent); await tap('e'); say('music now', words('set-music').textContent); await tap('e'); say('then', words('set-music').textContent); await tap('e'); say('then', words('set-music').textContent);
    if (q.has('stay')) return; await tap('Escape'); await tap('Escape'); say('playing again', !open('strip-menu') && !open('strip-settings'));
  },
  async save() {
    pf.give('timber', 5); pf.setTimeScale(4); down('w'); await sleep(5000); up('w'); down('s'); await until('stop', () => st().speed < 1, 15); up('s'); await tap('Escape'); await tap('Escape'); await tap('Escape'); await tap('Escape'); await sleep(200);
    const a = st(); snap('before reload'); w.dispatchEvent(new w.Event('pagehide')); await load(); await sleep(1500); const b = st(); snap('after reload'); say('kept place', Math.hypot(a.x - b.x, a.z - b.z) < 6, 'kept pack', JSON.stringify(a.pack), JSON.stringify(b.pack));
  },
  async watch() { await top(); await tap('p'); say('watch me play on:', st().auto); pf.setTimeScale(8); const t = performance.now(), sec = +(q.get('sec') || 25); let far = 0, lx = st().x, lz = st().z, still = 0; while (performance.now() - t < sec * 1000) { await sleep(500); const s = st(), d = Math.hypot(s.x - lx, s.z - lz); far += d; still = d < .3 ? still + 1 : 0; if (still === 12) say('STUCK near', s.x, s.z); lx = s.x; lz = s.z; } snap('drove ' + Math.round(far) + ' m'); say('still on:', st().auto); },
  // still pictures of moments, for machines too slow to play up to them
  async beat() { const t = +(q.get('t') || 4.4); w.document.getElementById('strip-speech').hidden = true; pf.setLaunchBeat(t, true); await sleep(1500); pf.setLaunchBeat(t, true); snap('launch at ' + t + ' s, ' + st().launchBeat); },
  async cloudtop() { pf.fly({ above: true }); await sleep(2500); snap('above the clouds'); },
  async night() { pf.time('night', { instant: true }); await sleep(1500); snap('night'); },
  async storm() { pf.time('storm', { instant: true }); await sleep(1500); snap('storm'); },
  async town() { pf.go('settlement'); await sleep(2500); snap('settlement'); },
  async sky() { pf.go('skyCity'); await sleep(2500); snap('sky city'); },
  async hall() { pf.enterSantaHall(); await sleep(3000); snap("Santa's hall"); },
  async files() { // every tune: is it there, does it decode, how long and how loud
    const m = await w.eval("import(new URL('./js/score.js', document.baseURI).href)"), ids = [...new Set(m.TUNES.map(t => t.id))], c = new w.OfflineAudioContext(2, 44100, 44100);
    say(ids.length, 'tunes'); for (const id of ids) try { const t = performance.now(), b = await (await fetch(new URL('../../assets/audio/music/' + id + '.mp3', location.href))).arrayBuffer(), mb = b.byteLength / 1e6, a = await c.decodeAudioData(b); let k = 0; for (const v of a.getChannelData(0)) k = Math.max(k, Math.abs(v)); say(id, a.duration.toFixed(1) + ' s', mb.toFixed(2) + ' MB', 'peak ' + k.toFixed(2), Math.round(performance.now() - t) + ' ms'); } catch (e) { say('BROKEN', id, e.message); }
  },
  async bunker() { pf.enterBunker(q.get('id') || 'pat'); await sleep(9000); snap('bunker ' + st().insideBunker); },
  async indoors() { await sleep(9000); snap('indoors'); },
  async land() { pf.fly({ x: 0, y: 60, z: 300 }); pf.setTimeScale(3); await sleep(1500); await tap('e'); await until('landing', () => st().mode !== 'flying', 25); snap('landed'); await sleep(2500); snap('later'); },
};
try {
  await load(); say(`${W}x${H}`, q.has('no3d') ? 'fake 3D' : 'real 3D', navigator.userAgent.replace(/.*(Chrom\S+).*/, '$1')); await sleep(1500);
  if (q.has('sound')) { say('PRESS A KEY for sound'); await until('a real key', () => w.navigator.userActivation.hasBeenActive, 60); await sleep(500); }
  for (const s of (q.get('scene') || 'start').split(',')) { say('--', s); await S[s](); pf.setTimeScale(1); }
  const n = w.__n; say('frames', n, 'work per frame', (w.__ms / n).toFixed(1), 'ms without drawing');
  say('DONE. errors:', errs.length, 'game errors:', pf.errors, pf.errorList.join('; '), 'longest pause', pf.maxPauseMs, 'ms');
  window.__skip = false; const m = w.__n; await until('a picture', () => w.__n > m + 2, 60); say('drawn');
} catch (e) { say('TEST BROKE', e.message, e.stack?.split('\n')[1]); }

