// One save slot in localStorage ('permafrost-1'), safely wrapped in try/catch.

const KEY = 'permafrost-1';

export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(data, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify({ v: 1, ...data }));
    return true;
  } catch {
    return false;
  }
}
