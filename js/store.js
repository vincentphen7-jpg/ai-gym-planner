// Persistent local state (localStorage, with in-memory fallback). Offline-first.
import { EQUIPMENT } from './data/exercises.js';
import { uid } from './engine/util.js';

const KEY = 'gymplanner.v1';
const SCHEMA = 1;

export function defaultState() {
  const main = { id: 'gym_main', name: 'Main Gym', equipment: [...EQUIPMENT], custom: [] };
  return {
    schema: SCHEMA,
    profile: {
      // Neutral starting values. This file is public: never put anyone's real details here.
      name: '', age: 30, gender: 'male', height: 170, weight: 70,
      experience: 'beginner', freq: '3', goal: 'general', intensity: 'moderate',
      injuries: [], limitLevel: {}, injuryNote: '', setup: false, preferred: [], disliked: [],
      sessionMin: 45, activeGymId: main.id, defaultRest: null,
    },
    settings: { lang: 'en', units: 'kg', theme: 'light', look: 2, sound: true, vibrate: true, steps: [-5, -2.5, -1, 1, 2.5, 5], autoRest: true, cooldown: null, backupDays: 14, bar: null, plates: null },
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
    recoveryInputs: { soreness: {}, sleepHours: null, fatigue: null, date: null },
    replacementPrefs: {},
    draft: null,
    active: null,
    chat: [],
    createdAt: Date.now(),
  };
}

let mem = null;
let state = null;
const subs = new Set();
let saveTimer = null;
export let storageOk = true;

function readRaw() {
  try { return localStorage.getItem(KEY); } catch { storageOk = false; return mem; }
}
function writeRaw(s) {
  try { localStorage.setItem(KEY, s); storageOk = true; } catch { storageOk = false; mem = s; }
}

export function migrate(s) {
  const d = defaultState();
  if (!s || typeof s !== 'object') return d;
  const out = { ...d, ...s };
  // A saved profile keeps every value it has; new fields only fill the gaps.
  out.profile = { ...d.profile, ...(s.profile ? { setup: true, ...s.profile } : {}) };
  if (!isObj(out.profile.limitLevel)) out.profile.limitLevel = {};
  out.settings = { ...d.settings, ...(s.settings || {}) };
  // The 1.5 look is made for light. Dark was the old default, so move it once; it can be chosen again in Profile.
  if (s.settings && s.settings.look !== 2) { out.settings.look = 2; if (s.settings.theme === 'dark') out.settings.theme = 'light'; }
  out.recoveryInputs = { ...d.recoveryInputs, ...(s.recoveryInputs || {}) };
  for (const k of ['gyms', 'history', 'templates', 'customExercises', 'bodyweightLog', 'chat', 'measurements']) if (!Array.isArray(out[k])) out[k] = d[k];
  out.exNotes = s.exNotes && typeof s.exNotes === 'object' ? s.exNotes : {};
  out.backup = { ...d.backup, ...(s.backup || {}) };
  if (!out.gyms.length) out.gyms = d.gyms;
  out.schema = SCHEMA;
  return out;
}

// Flush pending writes when the app is hidden or closed (prevents data loss).
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => state && save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden && state) save(true); });
}
export function load() {
  const raw = readRaw();
  try { state = migrate(raw ? JSON.parse(raw) : null); }
  catch { try { localStorage.setItem(KEY + '.damaged', raw); } catch {} state = defaultState(); } // keep the unreadable copy instead of overwriting it
  return state;
}
export function get() { return state || load(); }

export function save(immediate = false) {
  clearTimeout(saveTimer);
  const doit = () => writeRaw(JSON.stringify(state));
  if (immediate) doit(); else saveTimer = setTimeout(doit, 250);
}
// Mutate state with a function, persist and notify.
export function update(fn, { immediate = false, silent = false } = {}) {
  fn(state);
  save(immediate);
  if (!silent) subs.forEach(f => f(state));
}
export function subscribe(f) { subs.add(f); return () => subs.delete(f); }
export function replaceAll(s) { state = migrate(s); save(true); subs.forEach(f => f(state)); }
export function reset() { state = defaultState(); save(true); subs.forEach(f => f(state)); }

export function activeGym() {
  const s = get();
  return s.gyms.find(g => g.id === s.profile.activeGymId) || s.gyms[0];
}

// ---- export / import ----
export function exportJSON() { return JSON.stringify({ app: 'ai-gym-planner', exportedAt: new Date().toISOString(), data: state }, null, 2); }
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const isPlan = p => isObj(p) && Array.isArray(p.exercises) && p.exercises.every(i => isObj(i) && typeof i.exId === 'string' && Array.isArray(i.sets) && i.sets.every(isObj));
// Reads a backup without changing anything. Throws if any part the app relies on is damaged.
export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('This file is damaged or incomplete.'); }
  const d = isObj(obj) && isObj(obj.data) ? obj.data : obj;
  if (!isObj(d) || !isObj(d.profile) || !Array.isArray(d.history)) throw new Error('This is not a Gym Planner backup.');
  const num = Number.isFinite;
  const ok = num(d.profile.weight) && num(d.profile.age)
    && d.history.every(h => isPlan(h) && typeof h.id === 'string' && num(h.startedAt) && num(h.endedAt))
    && (d.gyms == null || (Array.isArray(d.gyms) && d.gyms.every(g => isObj(g) && typeof g.id === 'string' && Array.isArray(g.equipment) && Array.isArray(g.custom))))
    && (d.templates == null || (Array.isArray(d.templates) && d.templates.every(isPlan)))
    && (d.customExercises == null || (Array.isArray(d.customExercises) && d.customExercises.every(e => isObj(e) && typeof e.id === 'string' && Array.isArray(e.primary) && Array.isArray(e.secondary) && Array.isArray(e.equip))))
    && ['injuries', 'preferred', 'disliked'].every(k => d.profile[k] == null || Array.isArray(d.profile[k]))
    && [d.draft, d.active].every(p => p == null || isPlan(p))
    && (d.weekPlan == null || (isObj(d.weekPlan) && typeof d.weekPlan.weekStart === 'string' && Array.isArray(d.weekPlan.sessions)))
    && [d.bodyweightLog, d.measurements].every(l => l == null || (Array.isArray(l) && l.every(x => isObj(x) && typeof x.date === 'string')));
  if (!ok) throw new Error('Part of this backup is damaged, so nothing was changed.');
  return { data: d, workouts: d.history.length, exportedAt: obj.exportedAt || null };
}
let beforeImport = null;
export function importJSON(text) { const b = parseBackup(text); beforeImport = JSON.stringify(state); replaceAll(b.data); return b; }
export function undoImport() { if (!beforeImport) return false; replaceAll(JSON.parse(beforeImport)); beforeImport = null; return true; }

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
export function exportCSV(getName) {
  const rows = [['date', 'workout', 'exercise', 'set', 'type', 'weight_kg', 'target_reps', 'reps', 'rpe', 'rir', 'rest_s', 'duration_s', 'completed']];
  for (const h of state.history) {
    const date = new Date(h.startedAt).toISOString();
    for (const it of h.exercises) for (const s of it.sets) rows.push([date, h.name, getName(it.exId) || it.name, s.n, s.type, s.weight, s.targetReps, s.reps, s.rpe, s.rir, s.restTaken || '', s.duration || '', s.done ? 1 : 0]);
  }
  return rows.map(r => r.map(v => { const x = String(v ?? ''); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(',')).join('\n');
}
export { uid };
