// Core game rules (pure JS, Node-compatible, no browser APIs, no Math.random()).
// Milestone 2 adds 16-minute day/night/storm clock, valley exploration fog-of-war, and small finds.

import { clamp, hash } from '../../art-direction/js/kit.js';
import { VALLEY } from './land.js';

export const DAY_LENGTH = 960; // 16-minute full day (Section 9, Milestone 2)
export const MAP_COLS = 48;
export const MAP_ROWS = 32;

export const PRINT_MODES = [
  { id: 'full',   label: 'Full print',   lines: 1.0 },
  { id: 'softer', label: 'Softer print', lines: 0.5 },
  { id: 'none',   label: 'No lines',     lines: 0.0 },
];

export function createRulesState() {
  return {
    printModeIndex: 0,
    reducedMotion: false,
    bestRunTime: null,
    // 16-minute day clock starting in crisp morning light (0 = dawn, 600 = dusk, 960 = next dawn)
    worldTime: 120,
    dayNumber: 1,
    weatherOverride: null, // null | 'day' | 'night' | 'storm'
    currentMood: 'day',
    // Map exploration grid (0 = unseen, 1 = seen)
    explored: new Uint8Array(MAP_COLS * MAP_ROWS),
    discoveredFinds: new Set(),
    discoveredPlaces: new Set(['lowPass']),
  };
}

export function cyclePrintMode(rules) {
  rules.printModeIndex = (rules.printModeIndex + 1) % PRINT_MODES.length;
  return PRINT_MODES[rules.printModeIndex];
}

export function currentPrintMode(rules) {
  return PRINT_MODES[rules.printModeIndex] || PRINT_MODES[0];
}

// Deterministic mood schedule: 16-minute day (10m day, 6m night) + a storm roughly every 3rd day.
export function computeMood(worldTime, override = null) {
  if (override === 'day' || override === 'night' || override === 'storm') return override;
  const dayIndex = Math.floor(worldTime / DAY_LENGTH);
  const tod = ((worldTime % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  // Roughly one storm every third day (day 2, 5, 8... or seeded hash < 0.34, never on first few minutes of day 0)
  const isStormDay = dayIndex > 0 && ((dayIndex % 3 === 2) || hash(dayIndex + 1, 19) < 0.12);
  if (isStormDay && tod >= 340 && tod < 560) return 'storm';
  return tod < 600 ? 'day' : 'night';
}

export function advanceClock(rules, dt) {
  rules.worldTime += dt;
  rules.dayNumber = Math.floor(rules.worldTime / DAY_LENGTH) + 1;
  const nextMood = computeMood(rules.worldTime, rules.weatherOverride);
  const changed = nextMood !== rules.currentMood;
  rules.currentMood = nextMood;
  return changed ? nextMood : null;
}

// Mark valley cells explored within radius around (x, z) so the printed map reveals only where you've been.
export function revealMap(rules, x, z, radius = 165) {
  const spanX = VALLEY.xMax - VALLEY.xMin;
  const spanZ = VALLEY.zMax - VALLEY.zMin;
  const c0 = clamp(Math.floor(((x - radius - VALLEY.xMin) / spanX) * MAP_COLS), 0, MAP_COLS - 1);
  const c1 = clamp(Math.floor(((x + radius - VALLEY.xMin) / spanX) * MAP_COLS), 0, MAP_COLS - 1);
  const r0 = clamp(Math.floor(((z - radius - VALLEY.zMin) / spanZ) * MAP_ROWS), 0, MAP_ROWS - 1);
  const r1 = clamp(Math.floor(((z + radius - VALLEY.zMin) / spanZ) * MAP_ROWS), 0, MAP_ROWS - 1);
  const r2 = radius * radius;

  for (let r = r0; r <= r1; r++) {
    const cz = VALLEY.zMin + ((r + 0.5) / MAP_ROWS) * spanZ;
    for (let c = c0; c <= c1; c++) {
      const cx = VALLEY.xMin + ((c + 0.5) / MAP_COLS) * spanX;
      if ((cx - x) * (cx - x) + (cz - z) * (cz - z) <= r2) {
        rules.explored[r * MAP_COLS + c] = 1;
      }
    }
  }
}

export function isExplored(rules, x, z) {
  const c = clamp(Math.floor(((x - VALLEY.xMin) / (VALLEY.xMax - VALLEY.xMin)) * MAP_COLS), 0, MAP_COLS - 1);
  const r = clamp(Math.floor(((z - VALLEY.zMin) / (VALLEY.zMax - VALLEY.zMin)) * MAP_ROWS), 0, MAP_ROWS - 1);
  return rules.explored[r * MAP_COLS + c] === 1;
}
