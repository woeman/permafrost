// Watch me play, part one: loaded before anything else in the game.
// ?watch=1 plays the game by itself. While it does, the player's save, settings and keys are out of reach:
// storage is a blank sheet held in memory, and any key or tap leaves for the ordinary game.

const query = new URLSearchParams(globalThis.location?.search || '');

export const WATCH = query.get('watch') === '1' ? {
  style: query.get('style') || '',
  chapter: query.get('chapter') || '',       // one chapter, or a few with commas between
  tv: query.get('tv') === '1',               // inside the channel: silent, no hints, keys belong to the channel
  seed: Number(query.get('seed')) || 0,
} : null;

export function leaveWatch() {
  const url = new URL(location.href);
  for (const k of ['watch', 'style', 'chapter', 'tv', 'seed']) url.searchParams.delete(k);
  location.replace(url.href);
}

if (WATCH) {
  const sheet = new Map(WATCH.tv ? [['permafrost-music', 'Off']] : []);
  const blank = {
    getItem: k => (sheet.has(String(k)) ? sheet.get(String(k)) : null),
    setItem: (k, v) => { sheet.set(String(k), String(v)); },
    removeItem: k => { sheet.delete(String(k)); },
    clear: () => sheet.clear(),
    key: i => [...sheet.keys()][i] ?? null,
    get length() { return sheet.size; },
  };
  Object.defineProperty(window, 'localStorage', { configurable: true, get: () => blank });

  const mine = e => {
    e.stopImmediatePropagation();
    if (WATCH.tv || !e.isTrusted) return;
    if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key))) return;
    leaveWatch();
  };
  for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, mine, { capture: true });
  for (const type of ['keyup', 'pointermove', 'pointerup']) window.addEventListener(type, e => e.stopImmediatePropagation(), { capture: true });
}
