// Estimated muscle recovery (NOT a medical measurement). Pure.
import { getExercise, MUSCLE_RECOVERY_H } from '../data/exercises.js';
import { clamp } from './util.js';
import { isWorking, setVolume } from './volume.js';
import { countSets, isDrop } from './work.js';

export const REGIONS = ['chest', 'upper_chest', 'back', 'lats', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'core', 'quads', 'hamstrings', 'glutes', 'calves', 'adductors'];
// 'rest' = recovery recommended, 'none' = not enough information.
export const STATUS_COLORS = { ready: '#3ddc84', recent: '#ffd23f', fatigued: '#ff9f1c', high: '#a87bff', rest: '#5a2ea6', none: 'var(--st-none)' };
export const STATUS_LABEL = { ready: 'Ready', recent: 'Mostly recovered', fatigued: 'Moderate fatigue', high: 'High fatigue', rest: 'Recovery recommended', none: 'Not enough information' };
export const CHECKIN_MS = 36 * 3600000;

const has = v => v !== '' && v != null && !isNaN(v);
function effortFactor(s) {
  const rpe = has(s.rpe) ? +s.rpe : has(s.rir) ? 10 - +s.rir : null;
  return rpe == null ? 1 : clamp(rpe / 8, 0.7, 1.25);
}

/**
 * Fatigue left in each muscle, 0–100. Each working set adds one unit (half for a secondary muscle), scaled by effort
 * (RPE/RIR; a drop counts for half) and, a little, by how its volume compares with the person's usual set of that exercise. It fades with
 * time, slower for large muscles and for muscles trained on three or more of the last seven days.
 * A check-in (sleep, energy, fatigue, soreness) shifts the score for 36 hours. An estimate, not a measurement.
 */
export function recoveryMap(history, { custom = [], inputs = {}, now = Date.now() } = {}) {
  const load = {}, last = {}, days = {}, usual = {}, rows = [];
  for (const h of history) {
    if (!h.endedAt || h.endedAt > now + 60000) continue;
    const hrs = Math.max(0, (now - h.endedAt) / 3600000);
    for (const it of h.exercises || []) {
      const ex = getExercise(it.exId, custom), work = (it.sets || []).filter(isWorking); if (!ex || !work.length) continue;
      for (const m of ex.primary.concat(ex.secondary)) last[m] = Math.min(last[m] ?? Infinity, hrs);
      if (hrs > 90 * 24) continue;
      const u = usual[it.exId] ||= { v: 0, n: 0 };
      for (const s of work) if (!isDrop(s)) { u.v += setVolume(ex, s, 75); u.n++; }
      if (hrs <= 240) rows.push({ ex, work, hrs, id: it.exId });
      if (hrs <= 168) ex.primary.forEach(m => (days[m] ||= new Set()).add(Math.floor(h.endedAt / 864e5)));
    }
  }
  for (const { ex, work, hrs, id } of rows) {
    const mean = usual[id].n ? usual[id].v / usual[id].n : 0;
    const f = work.reduce((a, s) => a + (isDrop(s) ? 0.5 : 1) * effortFactor(s) * (mean > 0 ? clamp(Math.sqrt(setVolume(ex, s, 75) / mean), 0.85, 1.15) : 1), 0);
    const add = (m, k) => { const tau = (MUSCLE_RECOVERY_H[m] || 40) * 0.8 * (1 + 0.1 * Math.max(0, (days[m]?.size || 0) - 2)); load[m] = (load[m] || 0) + f * k * Math.exp(-hrs / tau); };
    ex.primary.forEach(m => add(m, 1)); ex.secondary.forEach(m => add(m, 0.5));
  }
  const fresh = !!inputs.date && now - inputs.date < CHECKIN_MS;
  const n = k => fresh && has(inputs[k]) ? +inputs[k] : null;
  const sleep = n('sleepHours'), fatigue = n('fatigue'), energy = n('energy'), soreAll = n('sore');
  const adj = (sleep ? (sleep < 6 ? 10 : sleep < 7 ? 5 : 0) : 0) + (fatigue != null ? (fatigue - 3) * 5 : 0) + (energy != null ? (3 - energy) * 3 : 0) + (soreAll != null ? Math.max(0, soreAll - 2) * 4 : 0);
  const out = {};
  for (const m of REGIONS) {
    let score = 100 * (1 - Math.exp(-(load[m] || 0) / 6));
    const sore = fresh ? (inputs.soreness?.[m] || 0) : 0;
    score = clamp(score + sore * 15 + (score > 5 ? adj : 0), 0, 100);
    const hrs = last[m];
    const status = hrs == null && !sore ? 'none' : score < 25 ? 'ready' : score < 50 ? 'recent' : score < 72 ? 'fatigued' : score < 88 ? 'high' : 'rest';
    out[m] = { score: Math.round(score), readiness: Math.round(100 - score), status, hoursSince: hrs ?? null, soreness: sore };
  }
  return out;
}

// What the recovery map can say about one muscle: facts from the log, then a suggestion.
export function muscleDetail(m, history, { custom = [], inputs = {}, now = Date.now(), profile = {} } = {}) {
  const r = recoveryMap(history, { custom, inputs, now })[m], recent = [];
  for (const h of [...history].filter(h => h.endedAt && h.endedAt <= now).sort((a, b) => b.endedAt - a.endedAt)) {
    let direct = 0, indirect = 0; const names = new Set();
    for (const it of h.exercises || []) { const ex = getExercise(it.exId, custom), n = countSets(it.sets || []); if (!ex || !n) continue; if (ex.primary.includes(m)) { direct += n; names.add(ex.name); } else if (ex.secondary.includes(m)) indirect += n; }
    if (direct || indirect) recent.push({ date: h.endedAt, direct, indirect, names: [...names] });
    if (recent.length === 3) break;
  }
  const sets = weeklySets(history, custom, now)[m] || 0, high = profile.experience === 'beginner' ? 14 : 20;
  const advice = r.soreness >= 2 ? 'sore' : r.status === 'none' ? 'none' : r.status === 'rest' || r.status === 'high' ? 'rest' : r.status === 'fatigued' ? 'light' : sets >= high ? 'enough' : r.status === 'recent' ? 'normal' : 'go';
  return { ...r, recent, weekSets: sets, advice };
}

export function weeklySets(history, custom = [], now = Date.now(), days = 7) {
  const sets = {};
  for (const h of history) {
    if (!h.endedAt || now - h.endedAt > days * 86400000) continue;
    for (const it of h.exercises || []) {
      const ex = getExercise(it.exId, custom); if (!ex) continue;
      const n = countSets(it.sets || []);
      ex.primary.forEach(m => sets[m] = (sets[m] || 0) + n);
      ex.secondary.forEach(m => sets[m] = (sets[m] || 0) + n * 0.5);
    }
  }
  return sets;
}

// Group-level readiness used by "Just plan my workout" and the coach.
export const GROUPS = {
  chest: ['chest', 'upper_chest'], back: ['back', 'lats'], shoulders: ['front_delts', 'side_delts', 'rear_delts'],
  arms: ['biceps', 'triceps'], legs: ['quads', 'hamstrings', 'glutes'], core: ['abs', 'core'], calves: ['calves'],
};
export function groupReadiness(rec) {
  const out = {};
  for (const [g, ms] of Object.entries(GROUPS)) {
    const r = ms.map(m => rec[m]);
    out[g] = { readiness: Math.round(r.reduce((a, x) => a + x.readiness, 0) / r.length), hoursSince: Math.min(...r.map(x => x.hoursSince ?? 999)) };
  }
  return out;
}

export function suggestMuscles(rec) {
  const g = groupReadiness(rec);
  return Object.entries(g).filter(([k]) => k !== 'calves' && k !== 'core')
    .sort((a, b) => (b[1].readiness + Math.min(b[1].hoursSince, 168) / 4) - (a[1].readiness + Math.min(a[1].hoursSince, 168) / 4))
    .filter(([, v]) => v.readiness >= 60).map(([k]) => k);
}
