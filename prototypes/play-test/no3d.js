// Lets the sound check run on a machine with no 3D: a stand-in for the graphics card that accepts everything and draws nothing.
// Loaded before the game's own script, and only used when the real thing is missing.
(() => {
  const real = HTMLCanvasElement.prototype.getContext;
  let ok = false;
  try { ok = !!real.call(document.createElement('canvas'), 'webgl2'); } catch {}
  window.NO3D = !ok;
  if (ok) return;
  const P = { 7938: 'WebGL 2.0', 35724: 'WebGL GLSL ES 3.00', 7936: 'none', 7937: 'none', 3088: [0, 0, 1, 1], 2978: [0, 0, 1, 1], 35661: 32, 34930: 16, 35660: 16, 3379: 8192, 34076: 8192, 34921: 16, 36347: 1024, 36348: 30, 36349: 1024, 36183: 4, 34024: 8192, 35375: 24, 36203: 1e6 };
  const make = canvas => new Proxy({}, { get(t, k) {
    if (k in t) return t[k];
    if (k === 'canvas') return canvas;
    if (k === 'drawingBufferWidth') return canvas.width; if (k === 'drawingBufferHeight') return canvas.height;
    if (typeof k !== 'string') return undefined;
    if (k === k.toUpperCase()) return t[k] = ({ VERSION: 7938, SHADING_LANGUAGE_VERSION: 35724, SCISSOR_BOX: 3088, VIEWPORT: 2978, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 35661, MAX_TEXTURE_IMAGE_UNITS: 34930, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 35660, MAX_TEXTURE_SIZE: 3379, MAX_CUBE_MAP_TEXTURE_SIZE: 34076, MAX_VERTEX_ATTRIBS: 34921, MAX_VERTEX_UNIFORM_VECTORS: 36347, MAX_VARYING_VECTORS: 36348, MAX_FRAGMENT_UNIFORM_VECTORS: 36349, MAX_SAMPLES: 36183, FRAMEBUFFER_COMPLETE: 36053 })[k] ?? (Object.keys(t).length + 40000);
    return t[k] = {
      getParameter: p => P[p] ?? 0, getExtension: () => null, getSupportedExtensions: () => [], getContextAttributes: () => ({ alpha: false, antialias: false }), isContextLost: () => false,
      getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }), getProgramParameter: (p, n) => n === t.ACTIVE_UNIFORMS || n === t.ACTIVE_ATTRIBUTES ? 0 : true, getShaderParameter: () => true,
      getProgramInfoLog: () => '', getShaderInfoLog: () => '', getError: () => 0, checkFramebufferStatus: () => 36053, getUniformLocation: () => null, getAttribLocation: () => -1, getUniformBlockIndex: () => 0, clientWaitSync: () => 37149,
    }[k] || (() => (k.startsWith('create') || k === 'fenceSync' ? {} : undefined));
  } });
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
    if (/webgl/.test(kind)) return this.__gl ||= make(this);
    let c = null; try { c = real.call(this, kind, ...a); } catch {} return c;
  };
})();
// ?hush plays everything at no volume. Either way the readout shows how loud the page really is, measured just before the speakers.
(() => {
  const meters = window.METERS = []; if (!window.AudioNode) return;
  const connect = AudioNode.prototype.connect, hush = location.search.includes('hush');
  AudioNode.prototype.connect = function (to, ...a) {
    if (to !== this.context.destination || this.__meter) return connect.call(this, to, ...a);
    const c = this.context, m = c.createAnalyser(), g = c.createGain(); g.__meter = true; g.gain.value = hush ? 0 : 1; m.fftSize = 8192;
    connect.call(this, m); connect.call(m, g); g.connect(c.destination); meters.push(m); return to;
  };
  window.meter = () => meters.map(m => { const d = new Float32Array(m.fftSize); m.getFloatTimeDomainData(d); return Math.round(10 * Math.log10(d.reduce((s, x) => s + x * x, 0) / d.length + 1e-9)); });
})();
