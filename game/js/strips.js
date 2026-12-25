// Torn-paper printed strips, ink-on-paper valley Map (M), and ink roller wipe.
// At most 3 items on screen while roaming; fades after 3 seconds of driving.

import { clamp } from '../../art-direction/js/kit.js';
import { VALLEY, PLACES, ALL_ROUTE_LIST, SMALL_FINDS, h } from './land.js';
import { MAP_COLS, MAP_ROWS, isExplored } from './rules.js';

const PAT_LINES = [
  'Biscuit leans into your glove.',
  'Admiral lets you do it once.',
  'Mum steadies her shoulder against your knee.',
  'Second Biscuit kicks snow onto your boot.',
  'Ledger watches the trees, never the hill.',
  'Gav thumps his tail twice and waits.',
];

const TIP_LINES = [
  'Admiral pretends he does not know you.',
  'Second Biscuit considers the snow satisfactory.',
  'Gav has already turned back towards the track.',
  'Mum waits without comment.',
];

const MOOD_ICONS = {
  day: `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="6.5" fill="#131112"/><path d="M16 2v5M16 25v5M2 16h5M25 16h5M6.1 6.1l3.6 3.6M22.3 22.3l3.6 3.6M25.9 6.1l-3.6 3.6M9.7 22.3l-3.6 3.6" stroke="#131112" stroke-width="2.4" stroke-linecap="square"/></svg><span>Day</span>`,
  night: `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M21 5a11 11 0 1 0 6 19.6A9 9 0 0 1 21 5z" fill="#131112"/></svg><span>Night</span>`,
  storm: `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 11h19a4 4 0 1 0-4-4M3 17h23a3.5 3.5 0 1 1-3.5 3.5M6 23h13" fill="none" stroke="#131112" stroke-width="2.6" stroke-linecap="square"/></svg><span>Storm</span>`,
};

export function createStrips() {
  const elErrand = document.getElementById('strip-errand');
  const elTime = document.getElementById('strip-time');
  const elAction = document.getElementById('strip-action');
  const elSpeech = document.getElementById('strip-speech');
  const elSpeechName = document.getElementById('speech-name');
  const elSpeechText = document.getElementById('speech-text');
  const elMenu = document.getElementById('strip-menu');
  const elMap = document.getElementById('strip-map');
  const mapCanvas = document.getElementById('map-canvas');
  const mapCtx = mapCanvas.getContext('2d');
  const elRoller = document.getElementById('ink-roller');
  const elMenuItems = [...document.querySelectorAll('#menu-list .menu-item')];

  let drivingQuiet = 0;
  let speechTimer = 0;
  let lastTipped = false;
  let lastPatTimer = 0;
  let lastFinished = false;
  let lastMoodShown = 'day';
  let menuOpen = false;
  let mapOpen = false;
  let menuIndex = 0;
  let tipCount = 0;
  let roller = null; // { t, duration, switched, onSwap }

  function showSpeech(name, line, secs = 3.6) {
    elSpeechName.textContent = name;
    elSpeechText.textContent = line;
    elSpeech.hidden = false;
    speechTimer = secs;
  }

  function hideSpeech() {
    elSpeech.hidden = true;
    speechTimer = 0;
  }

  function setMenuOpen(open) {
    menuOpen = open;
    if (open) setMapOpen(false);
    elMenu.hidden = !open;
    if (open) renderMenu();
  }

  function setMapOpen(open, player = null, rules = null) {
    mapOpen = open;
    if (open) { menuOpen = false; elMenu.hidden = true; }
    elMap.hidden = !open;
    if (open && player && rules) drawMap(player, rules);
  }

  function renderMenu() {
    elMenuItems.forEach((btn, i) => {
      btn.classList.toggle('selected', i === menuIndex);
      btn.setAttribute('aria-current', i === menuIndex ? 'true' : 'false');
    });
  }

  function moveMenu(dir) {
    menuIndex = (menuIndex + dir + elMenuItems.length) % elMenuItems.length;
    renderMenu();
  }

  function getSelectedAction() {
    return elMenuItems[menuIndex]?.dataset.action || 'resume';
  }

  // [P] 0.6-second ink roller wipe across the sheet when switching Day / Night / Storm.
  function triggerRoller(onSwap, useWipe = true) {
    if (!useWipe) {
      onSwap();
      return;
    }
    roller = { t: 0, duration: 0.6, switched: false, onSwap };
    elRoller.hidden = false;
    elRoller.style.transform = 'translateX(-110%)';
  }

  // Printed Three-Block map: ink & slate on cream paper, showing ONLY explored cells.
  function drawMap(player, rules) {
    const w = mapCanvas.width, hPx = mapCanvas.height;
    const ctx = mapCtx;
    ctx.fillStyle = '#f1e7d0';
    ctx.fillRect(0, 0, w, hPx);

    const spanX = VALLEY.xMax - VALLEY.xMin;
    const spanZ = VALLEY.zMax - VALLEY.zMin;
    // Facing north (+Z) up, West (+X) on left, East (-X) on right — matching Section 6 diagram!
    const toMX = x => ((VALLEY.xMax - x) / spanX) * (w - 48) + 24;
    const toMY = z => ((VALLEY.zMax - z) / spanZ) * (hPx - 56) + 34;

    // Subtle ink border frame
    ctx.strokeStyle = '#131112';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, hPx - 20);

    // Explored terrain wash & carved elevation contours (soft organic circles — never boxy grid squares)
    const cw = (w - 48) / MAP_COLS, ch = (hPx - 56) / MAP_ROWS;
    const rad = Math.max(cw, ch) * 0.88;
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        if (!rules.explored[r * MAP_COLS + c]) continue;
        const wx = VALLEY.xMin + ((c + 0.5) / MAP_COLS) * spanX;
        const wz = VALLEY.zMin + ((r + 0.5) / MAP_ROWS) * spanZ;
        const mx = toMX(wx), my = toMY(wz);
        const elev = h(wx, wz);
        ctx.fillStyle = elev > 40 ? '#b7c6bd' : elev > 24 ? '#d8decb' : '#ebe2cb';
        ctx.beginPath();
        ctx.arc(mx, my, rad, 0, Math.PI * 2);
        ctx.fill();
        if (Math.abs((elev % 14) - 7) < 0.9) {
          ctx.strokeStyle = '#526c6c';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(mx - cw * 0.35, my);
          ctx.quadraticCurveTo(mx, my - 1.5, mx + cw * 0.35, my);
          ctx.stroke();
        }
      }
    }

    // ICE WALL along the top edge (always visible on every horizon to the north)
    const wallY = toMY(VALLEY.wallZ);
    ctx.strokeStyle = '#131112';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, wallY);
    for (let x = 24; x <= w - 24; x += 18) {
      ctx.lineTo(x, wallY + ((x % 36 === 0) ? -3 : 2));
    }
    ctx.stroke();
    ctx.fillStyle = '#131112';
    ctx.font = 'italic 15px "IM Fell English", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('I C E   W A L L', w / 2, wallY - 7);

    // Lamp-lit routes — drawn ONLY through explored ground!
    ctx.strokeStyle = '#131112';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    for (const pts of ALL_ROUTE_LIST) {
      ctx.beginPath();
      let drawing = false;
      for (const [rx, rz] of pts) {
        if (isExplored(rules, rx, rz)) {
          const mx = toMX(rx), my = toMY(rz);
          if (!drawing) { ctx.moveTo(mx, my); drawing = true; }
          else ctx.lineTo(mx, my);
        } else {
          drawing = false;
        }
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Discovered place labels (the Camp is NEVER labelled on the map!)
    ctx.fillStyle = '#131112';
    ctx.font = '15px "IM Fell English", Georgia, serif';
    ctx.textAlign = 'center';
    for (const p of Object.values(PLACES)) {
      if (!p.mapVisible) continue;
      if (!isExplored(rules, p.x, p.z)) continue;
      const mx = toMX(p.x), my = toMY(p.z);
      ctx.beginPath();
      ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(p.name, mx, my - 8);
    }

    // Parked sleigh mark when on skis or on foot
    if (player.mode !== 'sleigh') {
      const sx = toMX(player.sleigh.x), sy = toMY(player.sleigh.z);
      ctx.strokeStyle = '#131112';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 4, sy - 4, 8, 8);
    }

    // Player chevron in bold ink
    const px = toMX(player.x), py = toMY(player.z);
    ctx.save();
    ctx.translate(px, py);
    // Heading on map: +Z is up (-Y), +X is left (-X)
    const mapAngle = Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw));
    ctx.rotate(mapAngle);
    ctx.fillStyle = '#131112';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Nearest inspectable small find within 7 m
  function findNearbyCurio(player) {
    for (const f of SMALL_FINDS) {
      if (Math.hypot(player.x - f.x, player.z - f.z) < 7.5) return f;
    }
    return null;
  }

  function update(player, auto, rules, dt, opts = {}) {
    // Advance ink roller wipe animation
    if (roller) {
      roller.t += dt;
      const u = clamp(roller.t / roller.duration, 0, 1);
      // Sweeps smoothly from -110% across the whole screen to +110%
      const pct = -110 + u * 220;
      elRoller.style.transform = `translateX(${pct}%)`;
      if (!roller.switched && u >= 0.5) {
        roller.switched = true;
        roller.onSwap();
      }
      if (u >= 1) {
        roller = null;
        elRoller.hidden = true;
      }
    }

    // Update carved sun/moon/storm icon
    if (rules.currentMood !== lastMoodShown) {
      lastMoodShown = rules.currentMood;
      elTime.innerHTML = MOOD_ICONS[rules.currentMood] || MOOD_ICONS.day;
      elTime.setAttribute('aria-label', rules.currentMood);
      drivingQuiet = 0; // briefly show the new time strip
    }

    if (mapOpen) drawMap(player, rules);

    if (player.tipped > 0 && !lastTipped) {
      showSpeech('The Team', TIP_LINES[tipCount++ % TIP_LINES.length], 2.2);
    }
    lastTipped = player.tipped > 0;

    if (player.patTimer > lastPatTimer) {
      const dog = player.dogs[player.patDogIndex];
      showSpeech(dog.displayName, PAT_LINES[player.patDogIndex % PAT_LINES.length], 2.6);
    }
    lastPatTimer = player.patTimer;

    if (player.finished && !lastFinished && !auto.active) {
      showSpeech('The Gate', `Down the Long Run in ${player.finishTime.toFixed(1)} seconds. Explore the valley or press R.`, 5.0);
    }
    lastFinished = player.finished;

    if (speechTimer > 0) {
      speechTimer = Math.max(0, speechTimer - dt);
      if (speechTimer === 0) hideSpeech();
    }

    const driving = player.speed > 5.0 && !menuOpen && !mapOpen && !player.finished;
    if (driving) drivingQuiet += dt;
    else drivingQuiet = 0;

    const fadeOut = auto.active || drivingQuiet > 3.0;

    // Errand strip (<= 6 words)
    if (auto.active) {
      elErrand.textContent = 'Watch me play';
      elErrand.classList.toggle('faded', drivingQuiet > 2.2);
    } else if (player.mode === 'skis') {
      elErrand.textContent = 'On skis across the valley';
      elErrand.classList.toggle('faded', fadeOut);
    } else if (player.mode === 'foot') {
      elErrand.textContent = 'On foot in the snow';
      elErrand.classList.toggle('faded', fadeOut);
    } else if (player.finished) {
      elErrand.textContent = 'Explore the valley';
      elErrand.classList.toggle('faded', fadeOut);
    } else {
      elErrand.textContent = 'Down the Long Run';
      elErrand.classList.toggle('faded', fadeOut);
    }

    elTime.classList.toggle('faded', fadeOut);

    // At most 1 contextual action prompt on screen
    const curio = findNearbyCurio(player);
    const dSleigh = Math.hypot(player.x - player.sleigh.x, player.z - player.sleigh.z);
    if (!auto.active && !menuOpen && !mapOpen && player.tipped <= 0) {
      if (curio && player.speed < 9.0) {
        elAction.textContent = 'E  Look closer';
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (player.mode !== 'sleigh' && dSleigh < 9.0) {
        elAction.textContent = 'E  Board sleigh';
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (player.mode === 'sleigh' && player.speed < 3.2) {
        const nextDog = player.dogs[(player.patDogIndex + 1) % player.dogs.length];
        elAction.textContent = `E  Pat ${nextDog.displayName}`;
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else {
        elAction.hidden = true;
      }
    } else {
      elAction.hidden = true;
    }

    if (menuOpen && opts.printModeLabel) {
      const pBtn = document.querySelector('#menu-list [data-action="lines"]');
      if (pBtn) pBtn.textContent = `Print lines: ${opts.printModeLabel}`;
      const aBtn = document.querySelector('#menu-list [data-action="auto"]');
      if (aBtn) aBtn.textContent = auto.active ? 'Stop watching' : 'Watch me play (P)';
      const mBtn = document.querySelector('#menu-list [data-action="mood"]');
      if (mBtn) mBtn.textContent = `Weather: ${rules.currentMood}`;
    }
  }

  return {
    update,
    showSpeech,
    hideSpeech,
    setMenuOpen,
    setMapOpen,
    moveMenu,
    getSelectedAction,
    triggerRoller,
    findNearbyCurio,
    isMenuOpen: () => menuOpen,
    isMapOpen: () => mapOpen,
    isSpeechOpen: () => !elSpeech.hidden,
  };
}
