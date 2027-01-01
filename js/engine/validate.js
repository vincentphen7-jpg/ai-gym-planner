// Checks for stored data and backup files. Pure.
import { CATEGORIES } from './generator.js';
import { SPLITS } from './weekly.js';
import { DAYS, PROGRAMMES } from '../data/programme.js';
export const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const num = Number.isFinite, strs = l => Array.isArray(l) && l.every(x => typeof x === 'string');
export const isPlan = p => isObj(p) && Array.isArray(p.exercises) && p.exercises.every(i => isObj(i) && typeof i.exId === 'string' && Array.isArray(i.sets) && i.sets.every(isObj));
export const isSession = h => isPlan(h) && typeof h.id === 'string' && num(h.startedAt) && num(h.endedAt);
export const isActive = a => isPlan(a) && typeof a.id === 'string' && num(a.startedAt);
export const isGym = g => isObj(g) && typeof g.id === 'string' && strs(g.equipment) && Array.isArray(g.custom) && g.custom.every(isObj);
export const isCustomEx = e => isObj(e) && typeof e.id === 'string' && strs(e.primary) && strs(e.secondary) && Array.isArray(e.equip) && e.equip.every(Array.isArray);
export const isDated = x => isObj(x) && typeof x.date === 'string';
export const LISTS = { history: isSession, templates: isPlan, gyms: isGym, customExercises: isCustomEx, bodyweightLog: isDated, measurements: isDated, chat: isObj };

// Sensible limits for numbers a person can type, in kg, cm, minutes, seconds.
export const RANGE = { age: [13, 100], height: [100, 250], weight: [25, 350], sessionMin: [10, 180], defaultRest: [15, 600], waist: [30, 250], arm: [10, 80] };
/** A number inside the limits, or null when nothing usable was typed. */
export function inRange(k, v) { if (v === '' || v == null || typeof v === 'boolean' || !num(+v)) return null; const [lo, hi] = RANGE[k]; return Math.max(lo, Math.min(hi, +v)); }
const SETTING = { lang: v => ['en', 'id'].includes(v), units: v => ['kg', 'lb'].includes(v), theme: v => ['light', 'dark', 'amoled', 'system'].includes(v), steps: v => Array.isArray(v) && v.length > 0 && v.every(num) };
/** Values the app cannot work with make way for the starting value; everything else is left as it was. */
export function repairValues(profile, settings, start) {
  for (const k of ['age', 'height', 'weight', 'sessionMin', 'defaultRest']) if (profile[k] != null) profile[k] = inRange(k, profile[k]) ?? start.profile[k];
  for (const [k, ok] of Object.entries(SETTING)) if (!ok(settings[k])) settings[k] = start.settings[k];
  for (const k of ['name', 'injuryNote']) if (typeof profile[k] !== 'string') profile[k] = '';
}

// What a state holds, to compare before and after a migration or a restore.
export function countState(s) {
  const n = k => Array.isArray(s?.[k]) ? s[k].length : 0, done = l => (Array.isArray(l) ? l : []).reduce((t, h) => t + (h?.exercises || []).reduce((a, i) => a + (i?.sets || []).filter(x => x?.done).length, 0), 0);
  return { ...Object.fromEntries(Object.keys(LISTS).map(k => [k, n(k)])), sets: done(s?.history), active: s?.active ? done([s.active]) + 1 : 0 };
}

// A backup is a file from outside, so it is cleaned before it is used. Only what a person types may hold < > or quotes: those texts are escaped when shown.
const TYPED = new Set(['name', 'notes', 'note', 'injuryNote', 'text']);
const KNOWN = { category: v => !!CATEGORIES[v], prog: v => Object.hasOwn(DAYS, v), programme: v => Object.hasOwn(PROGRAMMES, v), split: v => !!SPLITS[v] };
export function cleanInput(x, key = '', typed = false) {
  if (typeof x === 'string') return typed || TYPED.has(key) ? x : x.replace(/[<>"`]/g, '');
  if (Array.isArray(x)) return x.map(v => cleanInput(v, key, typed));
  if (!isObj(x)) return x;
  const out = {};
  for (const [k, v] of Object.entries(x)) {
    const name = k.replace(/[<>"'&`]/g, ''); if (name === '__proto__') continue;
    if (KNOWN[k] && v != null && !KNOWN[k](v)) { if (k === 'category') out[k] = 'custom'; continue; }
    out[name] = cleanInput(v, name, typed || key === 'exNotes');
  }
  return out;
}

// Reads a backup without changing anything. Throws if any part the app relies on is damaged.
export function parseBackup(text, schema) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('This file is damaged or incomplete.'); }
  const d = cleanInput(isObj(obj) && isObj(obj.data) ? obj.data : obj);
  if (!isObj(d) || !isObj(d.profile) || !isObj(d.settings) || !Array.isArray(d.history)) throw new Error('This is not a Gym Planner backup.');
  if (+d.schema > schema) throw new Error('This backup was made by a newer version of the app. Update the app first.');
  const ok = ['weight', 'age', 'height'].every(k => d.profile[k] == null || num(d.profile[k]))
    && Object.entries(LISTS).every(([k, f]) => d[k] == null || (Array.isArray(d[k]) && d[k].every(f)))
    && ['injuries', 'preferred', 'disliked'].every(k => d.profile[k] == null || strs(d.profile[k]))
    && (d.draft == null || isPlan(d.draft)) && (d.active == null || isActive(d.active))
    && (d.weekPlan == null || (isObj(d.weekPlan) && typeof d.weekPlan.weekStart === 'string' && Array.isArray(d.weekPlan.sessions)));
  if (!ok) throw new Error('Part of this backup is damaged, so nothing was changed.');
  const ids = new Set(), history = d.history.filter(h => !ids.has(h.id) && ids.add(h.id)); // the same workout twice in one file
  return { data: { ...d, history }, workouts: history.length, exportedAt: cleanInput(obj.exportedAt) || null };
}

// Two records of the same workout, also when an id was lost on the way.
const mark = h => [h.startedAt, h.endedAt, h.name, (h.exercises || []).map(i => i.exId + ':' + i.sets.filter(s => s.done).map(s => `${s.weight}x${s.reps}`).join(',')).join(';')].join('|');
/**
 * Merge: everything here stays as it is; only what is missing comes in.
 * Returns the new state and what happened, so the person can see it before and after.
 */
export function mergeStates(cur, inc) {
  const out = JSON.parse(JSON.stringify(cur)), add = JSON.parse(JSON.stringify(inc)), rep = { added: 0, same: 0, kept: 0, templates: 0, other: 0 };
  const byId = new Map(out.history.map(h => [h.id, h])), marks = new Set(out.history.map(mark));
  for (const h of add.history || []) {
    const mine = byId.get(h.id);
    if (mine) { if (mark(mine) === mark(h)) rep.same++; else rep.kept++; continue; }
    if (marks.has(mark(h))) { rep.same++; continue; }
    out.history.push(h); byId.set(h.id, h); marks.add(mark(h)); rep.added++;
  }
  out.history.sort((a, b) => a.endedAt - b.endedAt);
  if (rep.added) out.history.forEach(h => { delete h.summary; }); // records depend on everything before them
  const shape = t => t.name + '|' + t.exercises.map(i => i.exId + i.sets.length).join(), tpl = new Set(out.templates.flatMap(t => [t.id, shape(t)]));
  for (const t of add.templates || []) if (!tpl.has(t.id) && !tpl.has(shape(t))) { out.templates.push(t); tpl.add(shape(t)); rep.templates++; }
  for (const [k, key] of [['customExercises', 'id'], ['gyms', 'id'], ['bodyweightLog', 'date'], ['measurements', 'date']]) {
    const have = new Set((out[k] ||= []).map(x => x[key]));
    for (const x of add[k] || []) if (!have.has(x[key])) { out[k].push(x); have.add(x[key]); rep.other++; }
  }
  for (const k of ['bodyweightLog', 'measurements']) out[k].sort((a, b) => a.date < b.date ? -1 : 1);
  for (const k of ['exNotes', 'replacementPrefs']) out[k] = { ...add[k], ...out[k] };
  out.weekPlan ||= add.weekPlan || null;
  if (!out.active && add.active && !byId.has(add.active.id)) out.active = add.active;
  if (cur.profile?.setup === false && add.profile) { out.profile = { ...out.profile, ...add.profile }; out.settings = { ...out.settings, ...add.settings }; }
  return { state: out, report: rep };
}
