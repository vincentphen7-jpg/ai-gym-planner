// The app's data, kept on this device only. Offline-first.
//
// localStorage ("gymplanner.v1") is written at once after every change and read at start.
// IndexedDB ("gym-planner") holds a second, checked copy and restore points. When localStorage is full, workouts live in
// IndexedDB and localStorage keeps the rest, the running workout included. Details: docs/DATA.md
import { EQUIPMENT } from './data/exercises.js';
import { deepClone, uid } from './engine/util.js';
import * as idb from './idb.js';
import { LISTS, repairValues, countState, isActive, isObj, isPlan, mergeStates, parseBackup as parse } from './engine/validate.js';
import { itemStatus } from './engine/work.js';
import { VERSION } from './version.js';
import { T, TN, deviceLang, getLang } from './i18n.js';

const KEY = 'gymplanner.v1';
const SCHEMA = 2; // 2: safety copy in IndexedDB, warm-up and cooldown as done, `rev` counter. Older versions can still read it.

export function defaultState() {
  const main = { id: 'gym_main', name: 'Main Gym', equipment: [...EQUIPMENT], custom: [] };
  return {
    schema: SCHEMA,
    profile: {
      // Neutral starting values. This file is public: never put anyone's real details here.
      name: '', age: 30, gender: 'na', height: 170, weight: 70,
      experience: 'beginner', freq: '3', goal: 'general', intensity: 'moderate', increments: {},
      injuries: [], limitLevel: {}, injuryNote: '', setup: false, preferred: [], disliked: [],
      sessionMin: 45, activeGymId: main.id, defaultRest: null, restFor: {}, // exercise id → own rest in seconds
    },
    settings: { lang: deviceLang(), units: 'kg', theme: 'light', look: 2, sound: true, vibrate: true, steps: [-5, -2.5, -1, 1, 2.5, 5], autoRest: true, restNotify: false, bigStep: null, cooldown: null, backupDays: 14, bar: null, plates: null },
    gyms: [
      main,
      { id: 'gym_office', name: 'Office Gym', equipment: ['dumbbells', 'adj_bench', 'cable', 'cardio', 'bands', 'pullup_bar', 'bodyweight'], custom: [] },
      { id: 'gym_hotel', name: 'Hotel Gym', equipment: ['dumbbells', 'flat_bench', 'cardio', 'bodyweight'], custom: [] },
      { id: 'gym_home', name: 'Home Gym', equipment: ['dumbbells', 'adj_bench', 'bands', 'pullup_bar', 'bodyweight'], custom: [] },
    ],
    customExercises: [],
    history: [],
    templates: [],
    weekPlan: null,
    bodyweightLog: [],
    measurements: [], // [{date, waist, arm}] in cm
    exNotes: {}, // exercise id → machine setup note, shown every time
    backup: { lastAt: null, count: 0, snoozeUntil: null },
    recoveryInputs: { soreness: {}, sleepHours: null, fatigue: null, energy: null, sore: null, date: null },
    replacementPrefs: {},
    draft: null,
    active: null,
    chat: [],
    createdAt: Date.now(),
  };
}

let state = null;
const subs = new Set();
let saveTimer = null, mirrorTimer = null, dirty = false;
let compact = false; // workouts did not fit in localStorage and live in IndexedDB
let needCopy = false; // localStorage was empty, damaged or compact, so ready() must look in IndexedDB
let locked = false; // workouts exist in IndexedDB but could not be read: never write a history without them
let copied = new Map(); // workout id → the object IndexedDB already has
let suspect = false; // some stored workouts were unreadable, so the safety copy may know more
let firstRaw = null; // what an older version had stored, for the restore point

// ---- is saving working? ----
const health = { local: true, copy: null, savedAt: null, error: null, notices: [] };
const hSubs = new Set();
export const onHealth = f => { hSubs.add(f); return () => hSubs.delete(f); };
const tell = () => hSubs.forEach(f => f(getHealth()));
// failing: the latest change is only in memory.
export const getHealth = () => ({ ...health, compact, failing: !health.local && health.copy !== true });
export const dismissNotices = () => { health.notices = []; tell(); };
const notice = n => { health.notices.push(n); };
function set(k, v, error = null) { const was = JSON.stringify([health.local, health.copy]); health[k] = v; if (error) health.error = String(error?.name || error); if (was !== JSON.stringify([health.local, health.copy])) tell(); }

const lsGet = k => { try { return localStorage.getItem(k); } catch { health.local = false; return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { health.error = e?.name || 'error'; return false; } };

/**
 * Bring any older state up to date. Values that exist are kept; new fields only fill gaps. Entries the app cannot
 * read are left out and listed in `issues`, and load() then keeps the original text aside.
 */
export function migrate(s, issues = []) {
  const d = defaultState();
  if (!isObj(s)) return d;
  const out = { ...d, ...s };
  out.profile = { ...d.profile, ...(isObj(s.profile) ? { setup: true, ...s.profile } : {}) };
  for (const k of ['injuries', 'preferred', 'disliked']) if (!Array.isArray(out.profile[k])) out.profile[k] = [];
  for (const k of ['limitLevel', 'increments', 'restFor']) if (!isObj(out.profile[k])) out.profile[k] = {};
  if (!(+out.profile.weight > 0)) out.profile.weight = d.profile.weight;
  out.settings = { ...d.settings, ...(isObj(s.settings) ? s.settings : {}) };
  repairValues(out.profile, out.settings, d);
  // The 1.5 look is made for light. Dark was the old default, so move it once; it can be chosen again in Profile.
  if (isObj(s.settings) && s.settings.look !== 2) { out.settings.look = 2; if (s.settings.theme === 'dark') out.settings.theme = 'light'; }
  out.recoveryInputs = { ...d.recoveryInputs, ...(isObj(s.recoveryInputs) ? s.recoveryInputs : {}) };
  if (!isObj(out.recoveryInputs.soreness)) out.recoveryInputs.soreness = {};
  for (const [k, ok] of Object.entries(LISTS)) {
    if (s[k] == null) { out[k] = d[k]; continue; }
    const good = Array.isArray(s[k]) ? s[k].filter(ok) : [];
    if (!Array.isArray(s[k]) || good.length < s[k].length) issues.push({ k, n: Array.isArray(s[k]) ? s[k].length - good.length : 1 });
    out[k] = good;
  }
  if (out.active != null && !isActive(out.active)) { issues.push({ k: 'active', n: 1 }); out.active = null; }
  if (out.draft != null && !isPlan(out.draft)) out.draft = null;
  if (out.weekPlan != null && !(isObj(out.weekPlan) && Array.isArray(out.weekPlan.sessions))) out.weekPlan = null;
  for (const k of ['exNotes', 'replacementPrefs']) if (!isObj(out[k])) out[k] = {};
  out.backup = { ...d.backup, ...(isObj(s.backup) ? s.backup : {}) };
  if (!out.gyms.length) out.gyms = d.gyms;
  out.rev = +s.rev || 0;
  out.schema = SCHEMA;
  delete out.historyIn;
  return out;
}

export function load() {
  const raw = lsGet(KEY); let parsed = null;
  needCopy = !raw; compact = false; locked = false;
  try { parsed = raw ? JSON.parse(raw) : null; if (raw && !isObj(parsed)) throw 0; } catch { keepDamaged(raw); needCopy = true; notice({ k: 'damaged' }); parsed = null; }
  if (parsed?.historyIn === 'idb') { compact = needCopy = true; }
  if (raw && parsed && (+parsed.schema || 1) < SCHEMA) firstRaw = raw;
  const issues = []; state = migrate(parsed, issues);
  if (issues.length) { suspect = true; keepDamaged(raw); notice({ k: 'entries', list: issues }); }
  dirty = false;
  return state;
}
// The original text is kept as it was, never overwritten by a repaired state.
function keepDamaged(raw) { if (!raw) return; lsSet(KEY + '.damaged', raw); idb.putPoint({ id: 'damaged', at: Date.now(), why: 'damaged', json: raw }); }
export const damagedText = () => lsGet(KEY + '.damaged');
export function dropDamaged() { try { localStorage.removeItem(KEY + '.damaged'); } catch {} idb.delPoint('damaged'); }

// Finish starting up: use the safety copy when localStorage cannot tell the whole story. Resolves quickly in the normal case.
export async function ready() {
  if (!state) load();
  if (!needCopy) { // a quick look: is the safety copy ahead, for instance after a failed save?
    const core = await Promise.race([idb.readCore(), new Promise(f => setTimeout(f, 1200))]);
    if (!((+core?.rev || 0) > state.rev)) return state;
  }
  const copy = await idb.readAll();
  if (copy) {
    const mine = state, sessions = copy.sessions, issues = [];
    if (compact && !((+copy.core?.rev || 0) > mine.rev)) { state = migrate({ ...mine, history: merged(sessions, mine.history) }, issues); }
    else if (sessions.length || copy.core?.profile) {
      state = migrate({ ...copy.core, history: sessions }, issues); state.history.sort((a, b) => a.endedAt - b.endedAt);
      if (mine.rev === 0 && (state.history.length || state.active)) notice({ k: 'recovered', n: state.history.length });
    }
    state.history.sort((a, b) => a.endedAt - b.endedAt);
    copied = new Map(state.history.map(h => [h.id, h]));
    if (!compact) { dirty = true; writeLocal(); }
  } else if (compact) { locked = true; notice({ k: 'locked' }); }
  needCopy = false; tell();
  return state;
}
const merged = (a, b) => { const m = new Map(a.map(h => [h.id, h])); b.forEach(h => m.set(h.id, h)); return [...m.values()]; };
export function get() { return state || load(); }

// ---- writing ----
function writeLocal() {
  state.rev = (state.rev || 0) + 1; state.savedAt = Date.now();
  let ok = false;
  if (!compact) ok = lsSet(KEY, JSON.stringify(state));
  if (!ok && (compact || copyIsCurrent())) { // full: workouts stay in IndexedDB, the rest and the running workout here
    ok = lsSet(KEY, JSON.stringify({ ...state, history: compact ? state.history.filter(h => copied.get(h.id) !== h) : [], historyIn: 'idb' }));
    if (ok) compact = true;
  }
  dirty = !ok; if (ok) health.savedAt = state.savedAt;
  set('local', ok);
  return ok;
}
const copyIsCurrent = () => health.copy === true && state.history.every(h => copied.get(h.id) === h);

let copying = null, again = false;
// Bring the safety copy up to date. Only workouts that changed are written. Workouts are removed there only when they were removed here.
export function mirror() {
  clearTimeout(mirrorTimer); mirrorTimer = null;
  if (locked || !state) return Promise.resolve(false);
  if (copying) { again = true; return copying; }
  copying = (async () => {
    const snap = state, { history, ...core } = snap, put = history.filter(h => copied.get(h.id) !== h), now = new Set(history.map(h => h.id)), del = [...copied.keys()].filter(id => !now.has(id));
    const r = await idb.writeAll(core, put, del);
    if (r.ok) { put.forEach(h => copied.set(h.id, h)); del.forEach(id => copied.delete(id)); if (!health.local) health.savedAt = Date.now(); }
    copying = null; set('copy', r.ok, r.error);
    if (r.ok && !health.local && !compact) writeLocal(); // make room now that the workouts are safe
    if (again) { again = false; return mirror(); }
    return r.ok;
  })();
  return copying;
}
export function save(immediate = false) {
  dirty = true; clearTimeout(saveTimer); saveTimer = null;
  if (immediate) writeLocal(); else saveTimer = setTimeout(writeLocal, 250);
  // The copy follows shortly after; at once when localStorage did not take it.
  if (!health.local) mirror(); else mirrorTimer ??= setTimeout(mirror, 2500);
}
// Nothing is written when nothing changed.
export function flush() { if (state && dirty) { clearTimeout(saveTimer); writeLocal(); } if (mirrorTimer || !health.local) mirror(); }
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  // The app open twice (tab and installed app): take over what the other one saved, so neither overwrites the other.
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue || !state) return;
    try {
      const n = JSON.parse(e.newValue); if ((+n.rev || 0) < (state.rev || 0)) return;
      const mine = state.history; state = migrate(n.historyIn === 'idb' ? { ...n, history: merged(mine, n.history || []) } : n);
      clearTimeout(saveTimer); dirty = false; subs.forEach(f => f(state, 'other'));
    } catch {}
  });
}
// Mutate state with a function, persist and notify.
export function update(fn, { immediate = false, silent = false } = {}) {
  fn(state);
  save(immediate);
  if (!silent) subs.forEach(f => f(state));
}
export function subscribe(f) { subs.add(f); return () => subs.delete(f); }
export function replaceAll(s) { state = migrate(s); save(true); mirror(); subs.forEach(f => f(state)); }
// Deletes everything on this device, the safety copy and restore points too.
export async function reset() {
  const { lang } = state.settings; state = defaultState(); state.settings.lang = lang; compact = locked = false; // starting over is no reason to change the language copied = new Map(); firstRaw = null; health.notices = [];
  try { for (const k of [KEY, KEY + '.damaged', KEY + '.before-1.6', 'gymplanner.theme']) localStorage.removeItem(k); } catch {}
  save(true); subs.forEach(f => f(state)); await copying; await idb.clear(); await mirror();
}

/**
 * After the first screen: make or check the safety copy. The first time after an update from an older version the old data is
 * first stored untouched as a restore point, then copied, read back and compared. The old localStorage key stays in use, so
 * nothing is deleted and an older version of the app would still find its data.
 */
export async function checkCopy() {
  if (locked) return { ok: false };
  if (firstRaw) {
    const p = await idb.putPoint({ id: 'before-1.6', at: Date.now(), why: 'upgrade', workouts: state.history.length, json: firstRaw });
    if (!p.ok) lsSet(KEY + '.before-1.6', firstRaw);
  }
  const before = await idb.readAll();
  if (before) { // only write what differs
    const old = new Map(before.sessions.map(h => [h.id, JSON.stringify(h)])), here = new Map(state.history.map(h => [h.id, h]));
    copied = new Map(state.history.filter(h => old.get(h.id) === JSON.stringify(h)).map(h => [h.id, h]));
    const lost = before.sessions.filter(h => !here.has(h.id));
    if (suspect && lost.length) { // unreadable here, fine in the copy
      state.history = merged(state.history, migrate({ history: lost }).history).sort((x, y) => x.endedAt - y.endedAt);
      notice({ k: 'recovered', n: lost.length }); save(true); subs.forEach(f => f(state));
    } else lost.forEach(h => copied.set(h.id, null)); // deleted here
  }
  suspect = false;
  if (!await mirror()) { tell(); return { ok: false }; }
  const back = await idb.readAll(), a = countState({ ...state }), b = back && countState({ ...back.core, history: back.sessions });
  const ok = !!b && ['history', 'sets', 'templates', 'gyms', 'customExercises', 'bodyweightLog', 'measurements'].every(k => a[k] === b[k]);
  if (ok) firstRaw = null; else { copied = new Map(); set('copy', false, 'verify'); }
  if (ok) await autoPoint();
  tell(); return { ok, here: a, copy: b };
}

// ---- restore points ----
export async function points() { return (await idb.points()).map(({ json, ...p }) => p).sort((a, b) => b.at - a.at); }
export const pointText = async id => (await idb.points()).find(p => p.id === id)?.json || null;
async function addPoint(why, st = state) { return (await idb.putPoint({ id: `${why}-${Date.now()}`, at: Date.now(), why, workouts: st.history.length, json: JSON.stringify(st) })).ok; }
async function autoPoint(now = Date.now()) { // one a week, the last two are kept
  if (now - (state.autoAt || 0) < 7 * 864e5) return;
  state.autoAt = now; save();
  const all = await points(), auto = all.filter(p => p.why === 'auto');
  if (state.history.length) { await addPoint('auto'); for (const p of auto.slice(1)) await idb.delPoint(p.id); }
  for (const p of all.filter(p => p.why === 'import').slice(3)) await idb.delPoint(p.id);
}
// How much room is used, when the browser tells.
export async function space() { try { const e = await navigator.storage.estimate(); return { used: e.usage, quota: e.quota }; } catch { return null; } }

export function activeGym() {
  const s = get();
  return s.gyms.find(g => g.id === s.profile.activeGymId) || s.gyms[0];
}

// ---- export / import ----
export function exportJSON() { return JSON.stringify({ app: 'ai-gym-planner', version: VERSION, exportedAt: new Date().toISOString(), workouts: state.history.length, data: state }, null, 2); }
export const parseBackup = text => parse(text, SCHEMA);
let beforeImport = null;
export const previewMerge = text => mergeStates(state, migrate(parseBackup(text).data)).report;
/** mode 'merge' adds what is missing and changes nothing else; 'replace' puts the backup in the place of everything here. */
export function importJSON(text, mode = 'replace') {
  const b = parseBackup(text), was = JSON.stringify(state); let report = null;
  addPoint('import', deepClone(state)); beforeImport = was;
  if (mode === 'merge') { const m = mergeStates(state, migrate(b.data)); report = m.report; replaceAll({ ...m.state, rev: state.rev }); }
  else replaceAll({ ...b.data, rev: state.rev });
  return { ...b, report };
}
export function undoImport() { if (!beforeImport) return false; replaceAll({ ...JSON.parse(beforeImport), rev: state.rev }); beforeImport = null; return true; }

// ---- backup reminder ----
export function markBackup() { update(s => { s.backup = { lastAt: Date.now(), count: s.history.length, snoozeUntil: null }; }); }
export function backupDue(now = Date.now()) {
  const s = get(), b = s.backup, days = +s.settings.backupDays;
  if (!days || s.active || (b.snoozeUntil && now < b.snoozeUntil)) return null;
  const fresh = s.history.filter(h => h.endedAt > (b.lastAt || 0)).length;
  if (!fresh) return null;
  const since = b.lastAt || Math.min(...s.history.map(h => h.endedAt));
  // Never backed up: ask after 3 workouts, or once the period has passed.
  return now - since >= days * 86400000 || (!b.lastAt && fresh >= 3) ? { fresh, never: !b.lastAt, days: Math.floor((now - since) / 86400000) } : null;
}
const CSV_ID = { date: 'tanggal', workout: 'latihan', exercise: 'gerakan', type: 'tipe', weight_kg: 'beban_kg', target_reps: 'target_repetisi', reps: 'repetisi', rest_s: 'istirahat_dtk', duration_s: 'durasi_dtk', completed: 'selesai', exercise_status: 'status_gerakan', warmup: 'pemanasan', working: 'kerja', drop: 'drop', failure: 'gagal', backoff: 'back-off', skipped: 'dilewati', partial: 'sebagian', swapped: 'diganti', replaced: 'diganti', planned: 'terjadwal', pending: 'belum' };
export function exportCSV(getName) {
  const id = getLang() === 'id', word = x => id ? CSV_ID[x] || x : x, rows = [['date', 'workout', 'exercise', 'set', 'type', 'weight_kg', 'target_reps', 'reps', 'rpe', 'rir', 'rest_s', 'duration_s', 'completed', 'exercise_status'].map(word)];
  for (const h of state.history) {
    const date = new Date(h.startedAt).toISOString();
    for (const it of h.exercises) for (const s of it.sets) rows.push([date, TN(h.name), getName(it.exId) || it.name, s.n, word(s.type), s.weight, s.targetReps, s.reps, s.rpe, s.rir, s.restTaken || '', s.duration || '', s.done ? 1 : 0, word(itemStatus(it))]);
  }
  return rows.map(r => r.map(v => { let x = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t]/.test(x)) x = "'" + x; /* a spreadsheet must not run it */ return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(',')).join('\n');
}
export { uid };
