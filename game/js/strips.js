// Torn-paper printed strips: roaming HUD (<=3 items), speech, gathering timing bar,
// Pack & Trades (Q), ink-on-paper Map (M), level-up line, pause menu, and ink roller wipe.

import { clamp } from '../../art-direction/js/kit.js';
import { VALLEY, PLACES, ALL_ROUTE_LIST, SMALL_FINDS, CLOUD_DECK, h } from './land.js';
import { ITEMS, TRADES } from '../content/things.js';
import { STATIONS } from '../content/talk.js';
import {
  MAP_COLS, MAP_ROWS, isExplored,
  tradeLevel, xpForLevel, nextUnlock, packCapacity, packUsed, countItem, nextBuildStep, hasCost,
  activeErrandTitle, currentPrintMode, currentTextSize, gatherConfig,
} from './rules.js';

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

const GATHER_PROMPTS = {
  timber:  { title: 'Split Pine',  hint: 'Press E when the blade meets the grain mark' },
  ice:     { title: 'Cut Ice',     hint: 'Press E on the clear black-ice vein' },
  fishing: { title: 'Kettle Hole', hint: 'Wait for the second dip, then press E' },
  cooking: { title: 'Iron Kettle', hint: 'Lift with E before the broth boils dry' },
  carving: { title: 'Pine Block',  hint: 'Draw the knife on the notch with E' },
};

export function createStrips() {
  const elErrand = document.getElementById('strip-errand');
  const elTime = document.getElementById('strip-time');
  const elAction = document.getElementById('strip-action');
  const elSpeech = document.getElementById('strip-speech');
  const elSpeechName = document.getElementById('speech-name');
  const elSpeechText = document.getElementById('speech-text');
  const elSpeechHint = document.getElementById('speech-hint');
  const elLevel = document.getElementById('strip-level');
  const elGather = document.getElementById('strip-gather');
  const elGatherTitle = document.getElementById('gather-title');
  const elGatherHint = document.getElementById('gather-hint');
  const elGatherNeedle = document.getElementById('gather-needle');
  const elGatherSweet = document.getElementById('gather-sweet');
  const elBuild = document.getElementById('strip-build');
  const elBuildName = document.getElementById('build-name');
  const elBuildCost = document.getElementById('build-cost');
  const elMenu = document.getElementById('strip-menu');
  const elSettings = document.getElementById('strip-settings');
  const elMap = document.getElementById('strip-map');
  const elPack = document.getElementById('strip-pack');
  const elPackItems = document.getElementById('pack-items');
  const elPackTrades = document.getElementById('pack-trades');
  const elPackCap = document.getElementById('pack-cap');
  const mapCanvas = document.getElementById('map-canvas');
  const mapCtx = mapCanvas.getContext('2d');
  const elRoller = document.getElementById('ink-roller');
  const elMenuItems = [...document.querySelectorAll('#menu-list .menu-item')];
  const elSettingItems = [...document.querySelectorAll('#settings-list .menu-item')];
  const elSetLines = document.getElementById('set-lines');
  const elSetMotion = document.getElementById('set-motion');
  const elSetText = document.getElementById('set-text');
  const elSetSound = document.getElementById('set-sound');
  const elTouchCtx = document.getElementById('touch-ctx');
  const elTouchSkis = document.getElementById('touch-skis');
  const elTouchJump = document.getElementById('touch-jump');
  const elTouchBurst = document.getElementById('touch-burst');
  const elTouchAct = document.getElementById('touch-act');
  const elMenuKeys = document.getElementById('menu-keys');
  const elSettingsKeys = document.getElementById('settings-keys');
  const elMapCloseHint = document.getElementById('map-close-hint');
  const elPackKeys = document.getElementById('pack-keys');
  const elSetBackKey = document.getElementById('set-back-key');

  let touchMode = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  function setTouchMode(on) {
    touchMode = !!on;
    if (typeof document !== 'undefined') document.body.classList.toggle('touch-mode', touchMode);
  }
  if (touchMode) setTouchMode(true);
  // Translate keyboard key hints into on-screen touch button names whenever touchMode is active!
  function fmtPrompt(kbText, touchText) { return touchMode ? touchText : kbText; }

  let drivingQuiet = 0;
  let speechTimer = 0;
  let levelTimer = 0;
  let speaker = null;
  let lastTipped = false;
  let lastPatTimer = 0;
  let lastFinished = false;
  let lastMoodShown = 'day';
  let menuOpen = false;
  let settingsOpen = false;
  let mapOpen = false;
  let packOpen = false;
  let menuIndex = 0;
  let settingsIndex = 0;
  let packIndex = 0;
  let tipCount = 0;
  let roller = null;
  let gather = null; // { kind, elapsed, duration, sweetCenter, sweetHalf, pos }

  let pendingErrandOffer = null; // { resident, errand }
  let pendingTradeOffer = null;  // { neighbour, offer }
  let pendingBoardOffer = false; // Part 13: neutral noticeboard offer (accept or walk away without comment)

  function showSpeech(name, line, secs = 4.2, speakerObj = null, hint = null) {
    elSpeechName.textContent = name;
    elSpeechText.textContent = line;
    const hTxt = hint ?? fmtPrompt('E to continue', 'Tap Act to continue');
    if (elSpeechHint) elSpeechHint.textContent = hTxt;
    elSpeech.hidden = false;
    speechTimer = secs;
    speaker = speakerObj;
  }

  function showErrandOffer(resident, errand) {
    pendingTradeOffer = null;
    pendingErrandOffer = { resident, errand };
    showSpeech(
      resident.name,
      errand.offer,
      999,
      null,
      fmtPrompt(`E accept "${errand.title}" · Esc decline`, `Tap Act to accept "${errand.title}" · Tap Decline`),
    );
  }

  function clearErrandOffer() {
    const p = pendingErrandOffer;
    pendingErrandOffer = null;
    return p;
  }

  function showTradeOffer(neighbour, offer) {
    pendingErrandOffer = null;
    pendingTradeOffer = { neighbour, offer };
    const wantName = ITEMS[offer.wants.item]?.name || offer.wants.item;
    const giveName = ITEMS[offer.gives.item]?.name || offer.gives.item;
    showSpeech(
      neighbour.name,
      offer.line,
      999,
      neighbour,
      fmtPrompt(
        `E trade ${offer.wants.count} ${wantName} for ${offer.gives.count} ${giveName} · Esc say no`,
        `Tap Act to trade ${offer.wants.count} ${wantName} for ${offer.gives.count} ${giveName} · Tap Decline`,
      ),
    );
  }

  function clearTradeOffer() {
    const p = pendingTradeOffer;
    pendingTradeOffer = null;
    return p;
  }

  function showBoardOffer() {
    pendingErrandOffer = null;
    pendingTradeOffer = null;
    pendingBoardOffer = true;
    showSpeech(
      'Noticeboard',
      'Hands available. Two pairs of gloves, no wages asked.',
      999,
      null,
      fmtPrompt('E accept · Esc walk away', 'Tap Act to accept · Tap Decline to walk away'),
    );
  }

  function clearBoardOffer() {
    const p = pendingBoardOffer;
    pendingBoardOffer = false;
    return p;
  }

  function hideSpeech() {
    elSpeech.hidden = true;
    speechTimer = 0;
    speaker = null;
    pendingErrandOffer = null;
    pendingTradeOffer = null;
    pendingBoardOffer = false;
  }

  function showLevelUp(ev) {
    const tail = ev.unlock ? ` · ${ev.unlock}` : '';
    elLevel.textContent = `${ev.name} — Level ${ev.level}${tail}`;
    elLevel.hidden = false;
    elLevel.classList.remove('faded');
    levelTimer = 3.6;
  }

  function closeAllOverlays() {
    menuOpen = settingsOpen = mapOpen = packOpen = false;
    elMenu.hidden = elSettings.hidden = elMap.hidden = elPack.hidden = true;
  }

  function setMenuOpen(open) {
    if (open) closeAllOverlays();
    menuOpen = open;
    elMenu.hidden = !open;
    if (open) renderMenu();
  }

  function setSettingsOpen(open, rules = null) {
    if (open) closeAllOverlays();
    settingsOpen = open;
    elSettings.hidden = !open;
    if (open) renderSettings(rules);
  }

  function renderSettings(rules = null) {
    elSettingItems.forEach((btn, i) => {
      btn.classList.toggle('selected', i === settingsIndex);
      btn.setAttribute('aria-current', i === settingsIndex ? 'true' : 'false');
    });
    if (rules) {
      if (elSetLines) elSetLines.textContent = currentPrintMode(rules).label;
      if (elSetMotion) elSetMotion.textContent = rules.reducedMotion ? 'On' : 'Off';
      if (elSetText) elSetText.textContent = currentTextSize(rules).label;
      if (elSetSound) elSetSound.textContent = rules.soundOn !== false ? 'On' : 'Muted';
    }
    if (elSetBackKey) elSetBackKey.textContent = fmtPrompt('Esc', 'Tap');
  }

  function moveSettings(dir, rules = null) {
    settingsIndex = (settingsIndex + dir + elSettingItems.length) % elSettingItems.length;
    renderSettings(rules);
  }

  function getSelectedSetting() {
    return elSettingItems[settingsIndex]?.dataset.setting || 'back';
  }

  function applyTextScale(rules) {
    const ts = currentTextSize(rules);
    document.documentElement.style.setProperty('--text-scale', String(ts.scale));
  }

  function setMapOpen(open, player = null, rules = null) {
    if (open) closeAllOverlays();
    mapOpen = open;
    elMap.hidden = !open;
    if (open && player && rules) drawMap(player, rules);
  }

  function setPackOpen(open, rules = null) {
    if (open) closeAllOverlays();
    packOpen = open;
    elPack.hidden = !open;
    if (open && rules) renderPack(rules);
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

  // Pack & Eight Trades sheet (Q): 100% keyboard with W/S, E to eat edible items, Q/Esc to close.
  // Never mentions the ninth trade (Noticing).
  function packEntries(rules) {
    return Object.values(ITEMS)
      .map(it => ({ ...it, count: countItem(rules, it.id) }))
      .filter(it => it.count > 0);
  }

  function renderPack(rules) {
    elPackCap.textContent = `${packUsed(rules)} / ${packCapacity(rules)}`;
    const list = packEntries(rules);
    if (packIndex >= list.length) packIndex = Math.max(0, list.length - 1);

    if (list.length === 0) {
      elPackItems.innerHTML = '<div class="pack-empty">Your pack is light. Split pine at Tally Woods or fish Kettle Lake.</div>';
    } else {
      elPackItems.innerHTML = list.map((it, i) => `
        <button class="pack-row${i === packIndex ? ' selected' : ''}" data-item="${it.id}">
          <span>${it.name}${touchMode ? (it.edible ? ' (Tap to use)' : ' (Tap to put down)') : (it.edible ? ' (E eat · X put down)' : ' (E put down)')}</span>
          <strong>${it.count}</strong>
        </button>`).join('');
    }

    elPackTrades.innerHTML = TRADES.map(t => {
      const xp = rules.xp[t.id] || 0;
      const lvl = tradeLevel(rules, t.id);
      const lo = xpForLevel(lvl), hi = xpForLevel(Math.min(40, lvl + 1));
      const pct = lvl >= 40 ? 100 : clamp(((xp - lo) / Math.max(1, hi - lo)) * 100, 0, 100);
      const next = nextUnlock(t.id, lvl);
      return `<div class="trade-row">
        <div class="trade-head"><span>${t.name}</span><strong>Lv ${lvl}</strong></div>
        <div class="trade-bar"><i style="width:${pct.toFixed(0)}%"></i></div>
        <div class="trade-next">${next ? `Lv ${next.level}: ${next.text}` : ''}</div>
      </div>`;
    }).join('');
  }

  function movePack(dir, rules) {
    const list = packEntries(rules);
    if (!list.length) return;
    packIndex = (packIndex + dir + list.length) % list.length;
    renderPack(rules);
  }

  function selectedPackItem(rules) {
    const list = packEntries(rules);
    return list[packIndex]?.id || null;
  }

  // Gathering timing bar driven by real trade unlocks in gatherConfig() (sweet spot width & speed!)
  function startGather(kind, lvl = 1) {
    const info = GATHER_PROMPTS[kind] || { title: kind, hint: 'Press E at the mark' };
    const cfg = gatherConfig(kind, lvl);
    const sweetHalf = cfg.sweetHalf;
    const sweetCenter = kind === 'fishing' ? 0.72 : 0.56;
    gather = { kind, elapsed: 0, duration: cfg.duration, sweetCenter, sweetHalf, pos: 0 };
    elGatherTitle.textContent = info.title;
    elGatherHint.textContent = touchMode ? info.hint.replace(/Press E|with E/g, 'Tap Act') : info.hint;
    elGatherSweet.style.left = `${(sweetCenter - sweetHalf) * 100}%`;
    elGatherSweet.style.width = `${sweetHalf * 200}%`;
    elGatherNeedle.style.left = '0%';
    elGather.hidden = false;
    hideSpeech();
  }

  function strikeGather() {
    if (!gather) return null;
    const g = gather;
    const clean = Math.abs(g.pos - g.sweetCenter) <= g.sweetHalf;
    gather = null;
    elGather.hidden = true;
    return { kind: g.kind, clean };
  }

  function cancelGather() {
    gather = null;
    elGather.hidden = true;
  }

  function triggerRoller(onSwap, useWipe = true) {
    if (!useWipe) { onSwap(); return; }
    roller = { t: 0, duration: 0.6, switched: false, onSwap };
    elRoller.hidden = false;
    elRoller.style.transform = 'translateX(-110%)';
  }

  function drawMap(player, rules, mapView = null) {
    const w = mapCanvas.width, hPx = mapCanvas.height;
    const ctx = mapCtx;
    ctx.fillStyle = '#f1e7d0';
    ctx.fillRect(0, 0, w, hPx);

    const mz = mapView?.zoom || 1;
    const mpx = mapView?.panX || 0;
    const mpy = mapView?.panY || 0;
    ctx.save();
    ctx.translate(w / 2 + mpx, hPx / 2 + mpy);
    ctx.scale(mz, mz);
    ctx.translate(-w / 2, -hPx / 2);

    const spanX = VALLEY.xMax - VALLEY.xMin;
    const spanZ = VALLEY.zMax - VALLEY.zMin;
    const toMX = x => ((VALLEY.xMax - x) / spanX) * (w - 48) + 24;
    const toMY = z => ((VALLEY.zMax - z) / spanZ) * (hPx - 56) + 34;

    ctx.strokeStyle = '#131112';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, hPx - 20);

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

    const wallY = toMY(VALLEY.wallZ);
    ctx.strokeStyle = '#131112';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, wallY);
    for (let x = 24; x <= w - 24; x += 18) ctx.lineTo(x, wallY + ((x % 36 === 0) ? -3 : 2));
    ctx.stroke();
    ctx.fillStyle = '#131112';
    ctx.font = 'italic 15px "IM Fell English", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('I C E   W A L L', w / 2, wallY - 7);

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

    // Part 14: Collision-free map label layout so place names NEVER overlap at any zoom or viewport!
    const placedBoxes = [
      // Reserve the ICE WALL heading box at the top of the sheet
      { x0: w / 2 - 72, y0: wallY - 22, x1: w / 2 + 72, y1: wallY + 4 },
    ];
    const visiblePlaces = Object.values(PLACES).filter(p => p.mapVisible && isExplored(rules, p.x, p.z));
    // Reserve small boxes around every place dot first so text never prints over another landmark dot
    for (const p of visiblePlaces) {
      const mx = toMX(p.x), my = toMY(p.z);
      ctx.fillStyle = '#131112';
      ctx.beginPath();
      ctx.arc(mx, my, 3.8, 0, Math.PI * 2);
      ctx.fill();
      placedBoxes.push({ x0: mx - 6, y0: my - 6, x1: mx + 6, y1: my + 6 });
    }
    const overlapsAny = box => placedBoxes.some(b =>
      box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0
    );

    ctx.font = '15px "IM Fell English", Georgia, serif';
    ctx.textAlign = 'center';
    for (const p of visiblePlaces) {
      const mx = toMX(p.x), my = toMY(p.z);
      const tw = ctx.measureText(p.name).width;
      const bw = tw + 10, bh = 18;
      const candidates = [
        [0, -16], [0, 18], [tw * 0.5 + 11, 4], [-(tw * 0.5 + 11), 4],
        [tw * 0.35 + 6, -16], [-(tw * 0.35 + 6), -16], [tw * 0.35 + 6, 18], [-(tw * 0.35 + 6), 18],
        [0, -32], [0, 34], [tw * 0.55 + 14, -14], [-(tw * 0.55 + 14), -14],
        [tw * 0.55 + 14, 20], [-(tw * 0.55 + 14), 20], [0, -48], [0, 50],
      ];
      let chosen = null;
      for (const [ox, oy] of candidates) {
        const cx = clamp(mx + ox, 16 + bw * 0.5, w - 16 - bw * 0.5);
        const cy = clamp(my + oy, 26, hPx - 18);
        const box = { x0: cx - bw * 0.5, y0: cy - bh * 0.72, x1: cx + bw * 0.5, y1: cy + bh * 0.28 };
        if (!overlapsAny(box)) { chosen = { cx, cy, box }; break; }
      }
      if (!chosen) {
        const cx = clamp(mx, 16 + bw * 0.5, w - 16 - bw * 0.5);
        let cy = clamp(my - 16, 26, hPx - 18);
        let box = { x0: cx - bw * 0.5, y0: cy - bh * 0.72, x1: cx + bw * 0.5, y1: cy + bh * 0.28 };
        for (let step = 0; step < 12 && overlapsAny(box); step++) {
          cy = clamp(cy + (step % 2 ? 18 : -18) * Math.ceil((step + 1) / 2), 26, hPx - 18);
          box = { x0: cx - bw * 0.5, y0: cy - bh * 0.72, x1: cx + bw * 0.5, y1: cy + bh * 0.28 };
        }
        chosen = { cx, cy, box };
      }
      placedBoxes.push(chosen.box);
      // Subtle bare-paper backing so dashed trails stay crisp behind printed ink letters
      ctx.fillStyle = '#f1e7d0';
      ctx.fillRect(chosen.box.x0 + 1, chosen.box.y0 + 1, bw - 2, bh - 2);
      ctx.fillStyle = '#131112';
      ctx.fillText(p.name, chosen.cx, chosen.cy);
    }

    if (player.mode !== 'sleigh') {
      const sx = toMX(player.sleigh.x), sy = toMY(player.sleigh.z);
      ctx.strokeStyle = '#131112';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 4, sy - 4, 8, 8);
    }

    const px = toMX(player.x), py = toMY(player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw)));
    ctx.fillStyle = '#131112';
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function findNearbyCurio(player) {
    for (const f of SMALL_FINDS) {
      if (Math.hypot(player.x - f.x, player.z - f.z) < 7.5) return f;
    }
    return null;
  }

  function findNearbyStation(player) {
    let best = null, bestD = 1e9;
    for (const st of STATIONS) {
      const d = Math.hypot(player.x - st.x, player.z - st.z);
      if (d < st.r && d < bestD) { bestD = d; best = st; }
    }
    return best;
  }

  function update(player, auto, rules, dt, opts = {}) {
    if (roller) {
      roller.t += dt;
      const u = clamp(roller.t / roller.duration, 0, 1);
      elRoller.style.transform = `translateX(${-110 + u * 220}%)`;
      if (!roller.switched && u >= 0.5) { roller.switched = true; roller.onSwap(); }
      if (u >= 1) { roller = null; elRoller.hidden = true; }
    }

    if (gather) {
      gather.elapsed += dt;
      const u = clamp(gather.elapsed / gather.duration, 0, 1);
      // Fishing dips slightly on nibble (0.35), then surges deep on the 2nd dip (0.72)
      gather.pos = gather.kind === 'fishing'
        ? clamp(u + Math.sin(u * Math.PI * 2.5) * 0.06, 0, 1)
        : u;
      elGatherNeedle.style.left = `${gather.pos * 100}%`;
      if (gather.elapsed >= gather.duration) {
        const res = strikeGather();
        if (opts.onGatherFinish && res) opts.onGatherFinish(res);
      }
    }

    if (rules.currentMood !== lastMoodShown) {
      lastMoodShown = rules.currentMood;
      elTime.innerHTML = MOOD_ICONS[rules.currentMood] || MOOD_ICONS.day;
      elTime.setAttribute('aria-label', rules.currentMood);
      drivingQuiet = 0;
    }

    if (mapOpen) {
      drawMap(player, rules, opts.mapView);
      if (elMapCloseHint) elMapCloseHint.textContent = fmtPrompt('M or Esc to close', 'Tap map to close');
    }
    if (packOpen) {
      renderPack(rules);
      if (elPackKeys) elPackKeys.textContent = fmtPrompt('W S select · E use or put down · X put down · Q or Esc close', 'Tap item to use or put down · Tap Menu to close');
    }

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
      showSpeech('The Gate', `Down the Long Run in ${player.finishTime.toFixed(1)} seconds. Visit Tally Woods or Kettle Lake.`, 5.0);
    }
    lastFinished = player.finished;

    if (speechTimer > 0) {
      speechTimer = Math.max(0, speechTimer - dt);
      if (speechTimer === 0) hideSpeech();
    }

    if (levelTimer > 0) {
      levelTimer = Math.max(0, levelTimer - dt);
      if (levelTimer < 0.6) elLevel.classList.add('faded');
      if (levelTimer === 0) elLevel.hidden = true;
    }

    const overlay = menuOpen || settingsOpen || mapOpen || packOpen;
    const driving = player.speed > 5.0 && !overlay && !player.finished && !gather;
    if (driving) drivingQuiet += dt;
    else drivingQuiet = 0;

    const fadeOut = auto.active || drivingQuiet > 3.0;

    // Errand strip (<= 6 words). During Watch Me Play (auto.active), total visible words stay <= 6 at all times!
    const activeTitle = activeErrandTitle(rules);
    if (auto.active) {
      elErrand.textContent = auto.label || 'Watch me play';
      elErrand.classList.remove('faded');
      // Hide speech, level-up, action, gather & build overlays so strictly <= 6 words ever appear on screen!
      if (!elSpeech.hidden) hideSpeech();
      elLevel.hidden = true;
      elAction.hidden = true;
      elBuild.hidden = true;
      elGather.hidden = true;
    } else if (opts.inSantaHall) {
      elErrand.textContent = 'The great hall';
      elErrand.classList.remove('faded');
    } else if (player.mode === 'flying') {
      elErrand.textContent = player.y >= CLOUD_DECK.topY ? 'Above the clouds' : 'Climbing through the storm';
      elErrand.classList.toggle('faded', fadeOut);
    } else if (player.mode === 'terrace') {
      elErrand.textContent = 'The city of bells';
      elErrand.classList.toggle('faded', fadeOut);
    } else if (opts.insideBunker) {
      elErrand.textContent = opts.insideBunker.name;
      elErrand.classList.remove('faded');
    } else if (activeTitle) {
      elErrand.textContent = activeTitle;
      elErrand.classList.toggle('faded', fadeOut);
    } else if (rules.gateUnlocked) {
      elErrand.textContent = 'The gate stands open';
      elErrand.classList.toggle('faded', fadeOut);
    } else if (rules.helpedNeighbours.size < 3 && player.finished) {
      elErrand.textContent = 'Visit Bunker Row or neighbours';
      elErrand.classList.toggle('faded', fadeOut);
    } else if (player.mode === 'skis') {
      elErrand.textContent = 'On skis across the valley';
      elErrand.classList.toggle('faded', fadeOut);
    } else if (player.mode === 'foot') {
      elErrand.textContent = 'On foot in the snow';
      elErrand.classList.toggle('faded', fadeOut);
    } else {
      elErrand.textContent = 'Down the Long Run';
      elErrand.classList.toggle('faded', fadeOut);
    }

    elTime.classList.toggle('faded', fadeOut && !opts.insideBunker && !opts.inSantaHall);

    // Build-mode bottom strip (shows current build step & supply costs; no red warnings; hidden in Watch Me Play)
    const buildActive = !!opts.buildCursor?.active;
    if (buildActive && !auto.active) {
      const next = nextBuildStep(rules);
      if (next) {
        const parts = Object.entries(next.cost).map(([id, qty]) => {
          const have = countItem(rules, id);
          return `${ITEMS[id]?.name || id} ${have}/${qty}`;
        });
        const affordable = hasCost(rules, next.cost);
        const status = !opts.buildCursor.valid
          ? 'Move to clear snow'
          : (affordable
            ? fmtPrompt('E place · R turn · B leave', 'Tap Act to place · Tap Turn · Menu to leave')
            : fmtPrompt('Need more supplies · B leave', 'Need more supplies · Menu to leave'));
        elBuildName.textContent = `${next.stepIndex + 1}/9  ${next.name}`;
        elBuildCost.textContent = `${parts.join(' · ')} — ${status}`;
        elBuild.hidden = false;
      } else {
        elBuild.hidden = true;
      }
    } else {
      elBuild.hidden = true;
    }

    // At most 1 contextual action prompt
    const nearNpc = opts.nearNeighbour || null;
    const nearWorker = opts.nearWorker || null;
    const nearBunker = opts.nearBunker || null;
    const nearBoard = !!opts.nearNoticeboard;
    const station = findNearbyStation(player);
    const curio = findNearbyCurio(player);
    const dSleigh = Math.hypot(player.x - player.sleigh.x, player.z - player.sleigh.z);
    // Part 4: One hint shown once ever: "Hold F" (briefly after a few seconds outdoors on first play)
    const showHoldFHint = opts.showHoldFHint && !overlay && !gather && !buildActive && !opts.inSantaHall && !opts.insideBunker && player.mode === 'sleigh';
    if (!auto.active && !overlay && !gather && !buildActive && player.tipped <= 0 && !opts.launchActive) {
      if (opts.inSantaHall) {
        const atDoor = (opts.interiorPlayer?.z || 0) > 6.6;
        // Coat on hook (x = +5.8, OPEN.chair = null): pressing E does nothing & shows no prompt!
        const nearCoat = Math.hypot((opts.interiorPlayer?.x || 0) - 5.8, (opts.interiorPlayer?.z || 0) - (-2.6)) < 2.2;
        if (atDoor) {
          elAction.textContent = fmtPrompt('E  Step onto terrace', 'Tap Act — Step onto terrace');
          elAction.hidden = false;
          elAction.classList.remove('faded');
        } else if (nearCoat) {
          elAction.hidden = true;
        } else {
          elAction.textContent = fmtPrompt('E  Continue · C ask about camp · B leave', 'Tap Act to continue · Tap Ask about camp');
          elAction.hidden = false;
          elAction.classList.remove('faded');
        }
      } else if (opts.insideBunker) {
        const atDoor = (opts.interiorPlayer?.z || 0) > 4.2;
        const first = opts.insideBunker.name.split(' ')[0];
        elAction.textContent = atDoor
          ? fmtPrompt('E  Step outside', 'Tap Act — Step outside')
          : fmtPrompt(`E  Speak with ${first} · B leave`, `Tap Act — Speak with ${first} · Tap Leave`);
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (player.mode === 'flying') {
        const dCity = Math.hypot(player.x - CLOUD_DECK.cityX, player.z - CLOUD_DECK.cityZ);
        if (dCity < 55 && player.y > CLOUD_DECK.topY - 25) {
          elAction.textContent = fmtPrompt('E  Land on terrace', 'Tap Act — Land on terrace');
          elAction.hidden = false;
          elAction.classList.remove('faded');
        } else if (player.y < CLOUD_DECK.bottomY + 15) {
          elAction.textContent = fmtPrompt('E  Land in the valley', 'Tap Act — Land in the valley');
          elAction.hidden = false;
          elAction.classList.remove('faded');
        } else {
          elAction.hidden = true;
        }
      } else if (player.mode === 'terrace') {
        const dSled = Math.hypot(player.x - (CLOUD_DECK.cityX + 9.5), player.z - (CLOUD_DECK.cityZ - 17.2));
        if (opts.nearHallDoor) {
          elAction.textContent = fmtPrompt('E  Enter the hall', 'Tap Act — Enter the hall');
          elAction.hidden = false;
          elAction.classList.remove('faded');
        } else if (dSled < 7.5) {
          elAction.textContent = fmtPrompt('E  Take off in red sleigh', 'Tap Act — Take off in red sleigh');
          elAction.hidden = false;
          elAction.classList.remove('faded');
        } else {
          elAction.hidden = true;
        }
      } else if (opts.nearMailbox && player.speed < 6.0) {
        elAction.textContent = fmtPrompt('E  Read mailbox card', 'Tap Act — Read mailbox card');
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (opts.nearReindeer && player.speed < 8.0) {
        elAction.textContent = fmtPrompt('E  Board reindeer sleigh', 'Tap Act — Board reindeer sleigh');
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (nearBunker && player.speed < 8.0) {
        const bFirst = nearBunker.name.split(' ')[0];
        elAction.textContent = fmtPrompt(`E  Enter ${bFirst}’s bunker`, `Tap Act — Enter ${bFirst}’s bunker`);
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (nearWorker && player.speed < 6.0) {
        elAction.textContent = fmtPrompt('E  Talk', 'Tap Act — Talk');
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (nearBoard && player.speed < 6.0) {
        elAction.textContent = fmtPrompt('E  Hands available', 'Tap Act — Hands available');
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (station && player.speed < 6.5) {
        // Part 1: Work comes first! At a stump, kettle, or carving block, E always does the work.
        elAction.textContent = fmtPrompt(`E  ${station.label}`, `Tap Act — ${station.label}`);
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (nearNpc && player.speed < 6.0) {
        elAction.textContent = fmtPrompt(`E  Talk to ${nearNpc.name}`, `Tap Act — Talk to ${nearNpc.name}`);
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (curio && player.speed < 9.0) {
        elAction.textContent = fmtPrompt('E  Look closer', 'Tap Act — Look closer');
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (player.mode !== 'sleigh' && dSleigh < 9.0) {
        elAction.textContent = fmtPrompt('E  Board sleigh', 'Tap Act — Board sleigh');
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (player.mode === 'sleigh' && player.speed < 3.2) {
        const nextDog = player.dogs[(player.patDogIndex + 1) % player.dogs.length];
        elAction.textContent = fmtPrompt(`E  Pat ${nextDog.displayName}`, `Tap Act — Pat ${nextDog.displayName}`);
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else if (showHoldFHint) {
        elAction.textContent = fmtPrompt('Hold F', 'Hold Skis');
        elAction.hidden = false;
        elAction.classList.remove('faded');
      } else {
        elAction.hidden = true;
      }
    } else {
      elAction.hidden = true;
    }

    // Part 10: Update touch buttons cleanly (all >= 44 px, contextual 2nd button ONLY shown when it has a job!)
    const outdoors = !opts.inSantaHall && !opts.insideBunker && !buildActive && !overlay && !gather;
    if (elTouchSkis) {
      elTouchSkis.hidden = !outdoors || player.mode === 'flying' || player.mode === 'terrace';
      elTouchSkis.textContent = player.mode === 'skis' ? 'Sleigh' : 'Skis';
    }
    if (elTouchJump) {
      elTouchJump.hidden = !outdoors || player.mode === 'terrace';
    }
    if (elTouchBurst) {
      elTouchBurst.hidden = !outdoors;
    }
    if (elTouchAct) {
      elTouchAct.hidden = overlay;
      elTouchAct.textContent = buildActive ? 'Place' : ((pendingErrandOffer || pendingBoardOffer) ? 'Accept' : (pendingTradeOffer ? 'Trade' : 'Act'));
    }
    if (elTouchCtx) {
      let ctxJob = null;
      if (!overlay) {
        if (pendingErrandOffer || pendingTradeOffer || pendingBoardOffer) ctxJob = 'Decline';
        else if (buildActive) ctxJob = 'Turn';
        else if (opts.inSantaHall) ctxJob = (opts.interiorPlayer?.z || 0) > 6.2 ? 'Leave' : 'Ask about camp';
        else if (opts.insideBunker) ctxJob = 'Leave';
      }
      elTouchCtx.hidden = !ctxJob;
      if (ctxJob) elTouchCtx.textContent = ctxJob;
    }

    if (menuOpen) {
      const aBtn = document.querySelector('#menu-list [data-action="auto"]');
      if (aBtn) aBtn.textContent = auto.active ? 'Stop watching' : fmtPrompt('Watch me play (P)', 'Watch me play');
      const mBtn = document.querySelector('#menu-list [data-action="mood"]');
      if (mBtn) mBtn.textContent = `Weather: ${rules.currentMood}`;
      const bBtn = document.querySelector('#menu-list [data-action="build"]');
      if (bBtn) bBtn.textContent = buildActive ? 'Leave build mode' : (opts.inSantaHall || opts.insideBunker ? 'Step outside' : fmtPrompt('Build settlement (B)', 'Build settlement'));
      const sBtn = document.querySelector('#menu-list [data-action="swap"]');
      if (sBtn) sBtn.textContent = player.mode === 'skis' ? fmtPrompt('Switch to sleigh (F)', 'Switch to sleigh') : fmtPrompt('Switch to skis (F)', 'Switch to skis');
      const cBtn = document.querySelector('#menu-list [data-action="call"]');
      if (cBtn) cBtn.textContent = fmtPrompt('Call the dogs (C)', 'Call the dogs');
      const pBtn = document.querySelector('#menu-list [data-action="pack"]');
      if (pBtn) pBtn.textContent = fmtPrompt('Pack & trades (Q)', 'Pack & trades');
      const mpBtn = document.querySelector('#menu-list [data-action="map"]');
      if (mpBtn) mpBtn.textContent = fmtPrompt('Open map (M)', 'Open map');
      if (elMenuKeys) elMenuKeys.textContent = fmtPrompt('W S select · E choose · Esc close', 'Tap an option');
    }
    if (settingsOpen) {
      renderSettings(rules);
      if (elSettingsKeys) elSettingsKeys.textContent = fmtPrompt('W S select · E change · Esc back', 'Tap a setting');
    }
  }

  return {
    update,
    showSpeech,
    showErrandOffer,
    clearErrandOffer,
    hasErrandOffer: () => !!pendingErrandOffer,
    showTradeOffer,
    clearTradeOffer,
    hasTradeOffer: () => !!pendingTradeOffer,
    showBoardOffer,
    clearBoardOffer,
    hasBoardOffer: () => !!pendingBoardOffer,
    hideSpeech,
    showLevelUp,
    setMenuOpen,
    setSettingsOpen,
    setMapOpen,
    setPackOpen,
    moveMenu,
    moveSettings,
    movePack,
    selectedPackItem,
    getSelectedAction,
    getSelectedSetting,
    applyTextScale,
    setTouchMode,
    isTouchMode: () => touchMode,
    startGather,
    strikeGather,
    cancelGather,
    triggerRoller,
    findNearbyCurio,
    findNearbyStation,
    isGathering: () => !!gather,
    getSpeaker: () => speaker,
    isMenuOpen: () => menuOpen,
    isSettingsOpen: () => settingsOpen,
    isMapOpen: () => mapOpen,
    isPackOpen: () => packOpen,
    isSpeechOpen: () => !elSpeech.hidden,
  };
}
