// Start, fixed-step main loop, keyboard/touch input, adaptive sharpness, and window.pf diagnostics.

import { THREE, clamp } from '../../art-direction/js/kit.js';
import { Painter, setup } from '../../art-direction/js/styles.js';
import { PLACES, h, runX } from './land.js';
import { createSleighState, stepPlayer, swapMode, mountSleigh, callDogs, resetRun, DT } from './travel.js';
import { createCameraState, updateCamera } from './camera.js';
import { createAutoState, startAutoTour, buildPlaceRoute, stepAuto } from './auto.js';
import { createWorld } from './world.js';
import { createStrips } from './strips.js';
import { createRulesState, cyclePrintMode, currentPrintMode, advanceClock, revealMap } from './rules.js';
import { PROPOSALS } from './open.js';
import { loadSave, writeSave } from './save.js';

const canvas = document.getElementById('game-canvas');
const isPhone = () => window.innerWidth < 700;

const errors = [];
window.addEventListener('error', e => errors.push(String(e.message || e.error || 'error')));
window.addEventListener('unhandledrejection', e => errors.push(String(e.reason || 'rejection')));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;
renderer.info.autoReset = false;
setup(renderer);
const painter = new Painter(renderer);

const rules = createRulesState();
rules.reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const saved = loadSave();
if (saved && typeof saved.printModeIndex === 'number') rules.printModeIndex = clamp(saved.printModeIndex, 0, 2);
if (saved && typeof saved.bestRunTime === 'number') rules.bestRunTime = saved.bestRunTime;
painter.lines = currentPrintMode(rules).lines;

const world = createWorld(isPhone());
const player = createSleighState(4);
const camState = createCameraState();
const auto = createAutoState();
const strips = createStrips();

revealMap(rules, player.x, player.z, 175);

function switchMood(nextMood, instant = false) {
  const useWipe = !instant && PROPOSALS.rollerWipe && !rules.reducedMotion;
  strips.triggerRoller(() => world.applyMood(nextMood), useWipe);
}

const held = new Set();
let patPressed = false;

const touch = {
  steer: 0, throttle: 0, burst: false, brake: false,
  camActive: false, camId: null, camLastX: 0, camLastY: 0, pinchDist: null,
  padId: null, padOriginX: 0, padOriginY: 0,
};

function handleActionKey() {
  if (strips.isSpeechOpen()) { strips.hideSpeech(); return; }
  const curio = strips.findNearbyCurio(player);
  if (curio && player.speed < 9.0) {
    rules.discoveredFinds.add(curio.id);
    strips.showSpeech('Found in the snow', curio.line, 4.5);
    return;
  }
  const dSleigh = Math.hypot(player.x - player.sleigh.x, player.z - player.sleigh.z);
  if (player.mode !== 'sleigh' && dSleigh < 9.0) {
    mountSleigh(player);
    return;
  }
  patPressed = true;
}

function bindKeyboard() {
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();

    if (k === 'escape') {
      e.preventDefault();
      if (strips.isMapOpen()) strips.setMapOpen(false);
      else if (strips.isMenuOpen()) strips.setMenuOpen(false);
      else if (strips.isSpeechOpen()) strips.hideSpeech();
      else strips.setMenuOpen(true);
      return;
    }

    if (k === 'm' && !strips.isMenuOpen()) {
      e.preventDefault();
      strips.setMapOpen(!strips.isMapOpen(), player, rules);
      return;
    }

    if (strips.isMenuOpen()) {
      if (k === 'w' || k === 'arrowup') { e.preventDefault(); strips.moveMenu(-1); }
      else if (k === 's' || k === 'arrowdown') { e.preventDefault(); strips.moveMenu(1); }
      else if (k === 'e' || k === 'enter' || k === ' ') { e.preventDefault(); activateMenu(strips.getSelectedAction()); }
      return;
    }

    if (k === 'p') {
      e.preventDefault();
      if (auto.active) {
        auto.active = false;
        auto.targetPlace = null;
      } else {
        strips.hideSpeech();
        strips.setMapOpen(false);
        startAutoTour(auto, player);
      }
      return;
    }
    if (k === 'r') {
      e.preventDefault();
      auto.active = false;
      resetRun(player);
      world.prewarmAround(player.x, player.z);
      camState.initialized = false;
      strips.hideSpeech();
      return;
    }
    if (k === 'f' && !strips.isMapOpen()) {
      e.preventDefault();
      auto.active = false;
      swapMode(player);
      return;
    }
    if (k === 'c' && !strips.isMapOpen()) {
      e.preventDefault();
      if (callDogs(player)) strips.showSpeech('The Team', 'Six heads lift across the snow and turn towards you.', 2.6);
      return;
    }
    if (k === 'e' && !strips.isMapOpen()) {
      e.preventDefault();
      handleActionKey();
      return;
    }

    if (['w', 'a', 's', 'd', 'i', 'j', 'k', 'l', 'u', 'o', 'shift', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      held.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    }
  });

  window.addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  document.querySelectorAll('#menu-list .menu-item').forEach(btn => {
    btn.addEventListener('click', () => activateMenu(btn.dataset.action));
  });
}

function activateMenu(action) {
  if (action === 'resume') {
    strips.setMenuOpen(false);
  } else if (action === 'map') {
    strips.setMapOpen(true, player, rules);
  } else if (action === 'restart') {
    auto.active = false;
    resetRun(player);
    world.prewarmAround(player.x, player.z);
    camState.initialized = false;
    strips.setMenuOpen(false);
    strips.hideSpeech();
  } else if (action === 'auto') {
    strips.setMenuOpen(false);
    if (auto.active) auto.active = false;
    else startAutoTour(auto, player);
  } else if (action === 'mood') {
    const order = ['day', 'night', 'storm'];
    const next = order[(order.indexOf(rules.currentMood) + 1) % order.length];
    rules.weatherOverride = next;
    rules.currentMood = next;
    switchMood(next);
  } else if (action === 'lines') {
    const mode = cyclePrintMode(rules);
    painter.lines = mode.lines;
    writeSave({ printModeIndex: rules.printModeIndex, bestRunTime: rules.bestRunTime });
  }
}

function bindTouch() {
  const pad = document.getElementById('touch-pad');
  const knob = document.getElementById('touch-knob');
  const btnAct = document.getElementById('touch-act');
  const btnBurst = document.getElementById('touch-burst');

  pad.addEventListener('pointerdown', e => {
    touch.padId = e.pointerId;
    const r = pad.getBoundingClientRect();
    touch.padOriginX = r.left + r.width / 2;
    touch.padOriginY = r.top + r.height / 2;
    pad.setPointerCapture(e.pointerId);
    updatePad(e.clientX, e.clientY);
  });
  pad.addEventListener('pointermove', e => {
    if (e.pointerId !== touch.padId) return;
    updatePad(e.clientX, e.clientY);
  });
  const endPad = e => {
    if (e.pointerId !== touch.padId) return;
    touch.padId = null;
    touch.steer = 0;
    touch.throttle = 0;
    knob.style.transform = 'translate(-50%, -50%)';
  };
  pad.addEventListener('pointerup', endPad);
  pad.addEventListener('pointercancel', endPad);

  function updatePad(cx, cy) {
    const maxR = 44;
    const dx = clamp((cx - touch.padOriginX) / maxR, -1, 1);
    const dy = clamp((cy - touch.padOriginY) / maxR, -1, 1);
    touch.steer = -dx;
    touch.throttle = -dy;
    knob.style.transform = `translate(calc(-50% + ${dx * 28}px), calc(-50% + ${dy * 28}px))`;
  }

  btnAct.addEventListener('pointerdown', e => { e.preventDefault(); handleActionKey(); });
  btnBurst.addEventListener('pointerdown', e => { e.preventDefault(); touch.burst = true; });
  const endBurst = () => { touch.burst = false; };
  btnBurst.addEventListener('pointerup', endBurst);
  btnBurst.addEventListener('pointercancel', endBurst);

  const pointers = new Map();
  canvas.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      touch.camId = e.pointerId;
      touch.camLastX = e.clientX;
      touch.camLastY = e.clientY;
      touch.camActive = true;
    } else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      touch.pinchDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      if (touch.pinchDist) camState.userZoom = clamp(camState.userZoom * (touch.pinchDist / Math.max(20, d)), 0.55, 1.9);
      touch.pinchDist = d;
    } else if (e.pointerId === touch.camId) {
      camState.userYaw -= (e.clientX - touch.camLastX) * 0.006;
      camState.userPitch = clamp(camState.userPitch + (e.clientY - touch.camLastY) * 0.004, -0.28, 1.05);
      camState.idleTime = 0;
      touch.camLastX = e.clientX;
      touch.camLastY = e.clientY;
    }
  });
  const endCam = e => {
    pointers.delete(e.pointerId);
    if (e.pointerId === touch.camId) { touch.camId = null; touch.camActive = false; }
    if (pointers.size < 2) touch.pinchDist = null;
  };
  canvas.addEventListener('pointerup', endCam);
  canvas.addEventListener('pointercancel', endCam);
}

bindKeyboard();
bindTouch();

let W = 0, H = 0, q = 1.0;
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cap = Math.min(1, 1920 / Math.max(1, vw * dpr));
  const w = Math.max(2, Math.round(vw * dpr * cap * q / 2) * 2);
  const hPx = Math.max(2, Math.round(vh * dpr * cap * q / 2) * 2);
  if (w !== W || hPx !== H) { W = w; H = hPx; renderer.setSize(W, H, false); }
}
window.addEventListener('resize', resize);
resize();

let avgMs = 16.6, slowTicks = 0, frameCount = 0;
let lastCalls = 0, lastTris = 0, maxPauseMs = 0;
let lastNow = performance.now();
let acc = 0;

function readPlayerInput() {
  const throttle = (held.has('w') || held.has('arrowup') ? 1 : 0)
                 - (held.has('s') || held.has('arrowdown') ? 1 : 0)
                 + touch.throttle;
  const steer = (held.has('a') || held.has('arrowleft') ? 1 : 0)
              - (held.has('d') || held.has('arrowright') ? 1 : 0)
              + touch.steer;
  const input = {
    throttle: clamp(throttle, -1, 1),
    steer: clamp(steer, -1, 1),
    brake: held.has(' ') || touch.brake,
    burst: held.has('shift') || touch.burst,
    pat: patPressed,
  };
  patPressed = false;
  return input;
}

function readCameraControls() {
  return {
    camUp: held.has('i'), camDown: held.has('k'),
    camLeft: held.has('j'), camRight: held.has('l'),
    zoomIn: held.has('u'), zoomOut: held.has('o'),
    touchCamActive: touch.camActive,
  };
}

function tick(now) {
  requestAnimationFrame(tick);
  const gap = now - lastNow;
  lastNow = now;
  if (document.hidden) return;
  if (frameCount > 12 && gap < 500 && gap > maxPauseMs) maxPauseMs = gap;

  const dt = Math.min(0.05, gap / 1000);
  const paused = strips.isMenuOpen() || strips.isMapOpen();

  if (!paused) {
    acc += dt;
    while (acc >= DT) {
      const inp = auto.active ? stepAuto(auto, player, world.trees, DT) : readPlayerInput();
      stepPlayer(player, inp, world.trees, DT);
      const changedMood = advanceClock(rules, DT);
      if (changedMood) switchMood(changedMood);
      acc -= DT;
    }
    if (frameCount % 12 === 0) revealMap(rules, player.x, player.z, 175);
    if (player.finished && (rules.bestRunTime === null || player.finishTime < rules.bestRunTime)) {
      rules.bestRunTime = player.finishTime;
      writeSave({ printModeIndex: rules.printModeIndex, bestRunTime: rules.bestRunTime });
    }
  }

  updateCamera(world.camera, camState, player, readCameraControls(), dt, { reducedMotion: rules.reducedMotion });
  world.sync(player, player.t, rules.reducedMotion);
  strips.update(player, auto, rules, dt, { printModeLabel: currentPrintMode(rules).label });

  resize();
  frameCount++;
  renderer.shadowMap.needsUpdate = !isPhone() || (frameCount % 2 === 0);

  renderer.info.reset();
  painter.draw(world, world.style, [0, 0, W, H], player.t);
  lastCalls = renderer.info.render.calls;
  lastTris = renderer.info.render.triangles;

  if (gap > 0 && gap < 300) {
    avgMs = avgMs * 0.94 + gap * 0.06;
    if (++slowTicks > 90 && avgMs > 34 && q > 0.6) {
      q = Math.max(0.6, +(q - 0.1).toFixed(2));
      slowTicks = 0;
      avgMs = 20;
    }
  }
}

window.pf = {
  get fps() { return Math.round(1000 / Math.max(1, avgMs)); },
  get calls() { return lastCalls; },
  get tris() { return lastTris; },
  get q() { return q; },
  get maxPauseMs() { return Math.round(maxPauseMs); },
  get errors() { return errors.length; },
  get errorList() { return [...errors]; },
  get state() {
    return {
      milestone: 2,
      mode: player.mode,
      mood: rules.currentMood,
      dayNumber: rules.dayNumber,
      x: +player.x.toFixed(2),
      y: +player.y.toFixed(2),
      z: +player.z.toFixed(2),
      speed: +player.speed.toFixed(2),
      grounded: player.grounded,
      runTime: +player.runTime.toFixed(2),
      finished: player.finished,
      finishTime: player.finishTime,
      jumpsCleared: player.jumpsCleared,
      auto: auto.active,
      mapOpen: strips.isMapOpen(),
      finds: rules.discoveredFinds.size,
      camYaw: +camState.userYaw.toFixed(3),
      camPitch: +camState.userPitch.toFixed(3),
      camZoom: +camState.userZoom.toFixed(3),
      lines: painter.lines,
    };
  },
  go(place) {
    const p = PLACES[place];
    if (!p) return false;
    player.x = p.x;
    player.z = p.z;
    player.y = h(p.x, p.z);
    player.vx = 0; player.vy = 0; player.vz = 0;
    player.speed = 0;
    player.grounded = true;
    player.yaw = place === 'lowPass' ? Math.atan2(runX(10) - p.x, 10) : 0;
    player.dogYaw = player.yaw;
    player.sleigh.x = p.x; player.sleigh.z = p.z; player.sleigh.y = player.y;
    player.sleigh.yaw = player.yaw; player.sleigh.dogYaw = player.yaw;
    world.prewarmAround(p.x, p.z);
    revealMap(rules, p.x, p.z, 175);
    camState.initialized = false;
    return true;
  },
  driveTo(place) {
    if (!PLACES[place]) return false;
    // Find nearest place to start from
    let near = 'lowPass', best = 1e9;
    for (const p of Object.values(PLACES)) {
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < best) { best = d; near = p.id; }
    }
    auto.targetPlace = place;
    startAutoTour(auto, player, buildPlaceRoute(near, place));
    return true;
  },
  time(kind, opts = {}) {
    if (kind === 'auto') {
      rules.weatherOverride = null;
      return rules.currentMood;
    }
    if (!['day', 'night', 'storm'].includes(kind)) return rules.currentMood;
    rules.weatherOverride = kind;
    rules.currentMood = kind;
    switchMood(kind, !!opts.instant);
    return kind;
  },
};

requestAnimationFrame(tick);
