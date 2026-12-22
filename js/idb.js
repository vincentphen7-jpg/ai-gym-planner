// The safety copy in IndexedDB. Every call resolves; `null` or `false` means it is not available.
// Stores: core (one record: everything except workouts) · sessions (one record per workout) · points (restore points)
const NAME = 'gym-planner', DB_VERSION = 1;
let opening = null;
export function open() {
  return opening ||= new Promise(res => {
    if (typeof indexedDB === 'undefined') return res(null);
    let r; const stop = setTimeout(() => res(null), 4000), end = v => { clearTimeout(stop); if (!v) opening = null; res(v); };
    try { r = indexedDB.open(NAME, DB_VERSION); } catch { return end(null); }
    r.onupgradeneeded = e => { // one block per database version, never deleting a store
      const db = r.result; if (e.oldVersion < 1) { db.createObjectStore('core'); db.createObjectStore('sessions', { keyPath: 'id' }); db.createObjectStore('points', { keyPath: 'id' }); }
    };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; r.result.onclose = () => { opening = null; }; end(r.result); };
    r.onerror = r.onblocked = () => end(null);
  });
}
// Runs fn(store(name)) in one transaction: all of it is saved, or nothing is.
async function tx(names, mode, fn) {
  const db = await open(); if (!db) return { ok: false };
  return new Promise(res => {
    try {
      const t = db.transaction(names, mode); let out;
      t.oncomplete = () => res({ ok: true, value: out?.result ?? out }); t.onerror = t.onabort = () => res({ ok: false, error: t.error });
      out = fn(n => t.objectStore(n));
    } catch (error) { res({ ok: false, error }); }
  });
}
export const writeAll = (core, put, del) => tx(['core', 'sessions'], 'readwrite', s => { s('core').put(core, 'main'); put.forEach(h => s('sessions').put(h)); del.forEach(id => s('sessions').delete(id)); });
export async function readAll() {
  const q = {}, r = await tx(['core', 'sessions'], 'readonly', s => { q.core = s('core').get('main'); q.sessions = s('sessions').getAll(); });
  return r.ok && q.core.result ? { core: q.core.result, sessions: q.sessions.result } : null;
}
export const readCore = async () => (await tx(['core'], 'readonly', s => s('core').get('main'))).value || null;
export const putPoint = p => tx(['points'], 'readwrite', s => { s('points').put(p); });
export const delPoint = id => tx(['points'], 'readwrite', s => { s('points').delete(id); });
export const points = async () => (await tx(['points'], 'readonly', s => s('points').getAll())).value || [];
export const clear = () => tx(['core', 'sessions', 'points'], 'readwrite', s => { ['core', 'sessions', 'points'].forEach(n => s(n).clear()); });
