// Core game rules (expanded in Milestone 3+; Milestone 1 tracks run records & settings).
// Pure JS, Node-compatible, no browser APIs.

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
  };
}

export function cyclePrintMode(rules) {
  rules.printModeIndex = (rules.printModeIndex + 1) % PRINT_MODES.length;
  return PRINT_MODES[rules.printModeIndex];
}

export function currentPrintMode(rules) {
  return PRINT_MODES[rules.printModeIndex] || PRINT_MODES[0];
}
