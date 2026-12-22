// Estimated muscle recovery (NOT a medical measurement). Pure.
import { getExercise, MUSCLE_RECOVERY_H } from '../data/exercises.js';
import { clamp } from './util.js';
import { isWorking } from './volume.js';

export const REGIONS = ['chest', 'upper_chest', 'back', 'lats', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'core', 'quads', 'hamstrings', 'glutes', 'calves', 'adductors'];
export const STATUS_COLORS = { ready: '#3ddc84', recent: '#ffd23f', fatigued: '#ff9f1c', high: '#ff4d4d', none: 'var(--st-none)' };

function rpeFactor(s) {
  if (s.rpe != null && s.rpe !== '') return clamp(+s.rpe / 8, 0.7, 1.25);
  if (s.rir != null && s.rir !== '') return clamp((10 - +s.rir) / 8, 0.7, 1.25);
  return 1;
}

export function recoveryMap(history, { custom = [], inputs = {}, now = Date.now() } = {}) {
  const load = {}, last = {};
  for (const h of history) {
    if (!h.endedAt || now - h.endedAt > 10 * 86400000) continue;
    const hrs = (now - h.endedAt) / 3600000;
    for (const it of h.exercises || []) {
      const ex = getExercise(it.exId, custom); if (!ex) continue;
      const work = (it.sets || []).filter(isWorking);
      if (!work.length) continue;
      const f = work.reduce((a, s) => a + rpeFactor(s), 0);
      const add = (m, k) => {
        const tau = (MUSCLE_RECOVERY_H[m] || 40) * 0.8;
        load[m] = (load[m] || 0) + f * k * Math.exp(-hrs / tau);
        last[m] = Math.min(last[m] ?? Infinity, hrs);
      };
      ex.primary.forEach(m => add(m, 1));
      ex.secondary.forEach(m => add(m, 0.5));
    }
  }
  const fresh = inputs.date && now - inputs.date < 36 * 3600000;
  const sleepAdj = fresh && inputs.sleepHours ? (inputs.sleepHours < 6 ? 10 : inputs.sleepHours < 7 ? 5 : 0) : 0;
  const fatAdj = fresh && inputs.fatigue ? (inputs.fatigue - 3) * 5 : 0;
  const out = {};
  for (const m of REGIONS) {
    let score = 100 * (1 - Math.exp(-(load[m] || 0) / 6));
    const sore = fresh ? (inputs.soreness?.[m] || 0) : 0;
    score = clamp(score + sore * 15 + (score > 5 ? sleepAdj + fatAdj : 0), 0, 100);
    const hrs = last[m];
    let status;
    if ((hrs == null || hrs > 24 * 7) && score < 10 && !sore) status = 'none';
    else if (score < 25) status = 'ready';
    else if (score < 50) status = 'recent';
    else if (score < 75) status = 'fatigued';
    else status = 'high';
    out[m] = { score: Math.round(score), readiness: Math.round(100 - score), status, hoursSince: hrs ?? null, soreness: sore };
  }
  return out;
}

export function weeklySets(history, custom = [], now = Date.now(), days = 7) {
  const sets = {};
  for (const h of history) {
    if (!h.endedAt || now - h.endedAt > days * 86400000) continue;
    for (const it of h.exercises || []) {
      const ex = getExercise(it.exId, custom); if (!ex) continue;
      const n = (it.sets || []).filter(isWorking).length;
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
