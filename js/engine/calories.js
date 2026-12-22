// MET-based calorie estimates (estimates only). Pure.
// kcal = MET × 3.5 × bodyweight(kg) ÷ 200 × minutes
import { getExercise, isCardio } from '../data/exercises.js';
import { sum } from './util.js';

export const MET = {
  warmup: 3.5, rest: 1.8, transition: 2.0, cooldown: 2.3,
  light: 3.5, moderate: 5.0, vigorous: 6.0, superset: 6.5, circuit: 8.0,
};
export const CARDIO_MET = { treadmill_walk: 6.0, treadmill_run: 9.0, bike: 7.0, bike_intervals: 8.5, rower: 7.0, elliptical: 5.0, stair_climber: 9.0, assault_bike: 9.0, jump_rope: 10.0, burpee: 8.0, jumping_jack: 7.7, high_knees: 8.0, mountain_climber: 8.0 };

export const kcal = (met, kg, min) => met * 3.5 * kg / 200 * min;

export function classifyIntensity(avgRpe, fallback = 'moderate') {
  if (avgRpe == null || isNaN(avgRpe)) return fallback;
  return avgRpe < 6.5 ? 'light' : avgRpe < 8 ? 'moderate' : 'vigorous';
}

function exerciseMet(ex, intensity, item) {
  if (isCardio(ex)) return CARDIO_MET[ex.id] ?? (ex.pattern === 'cardio_bw' ? 8 : 7);
  if (item?.supersetId) return MET.superset;
  let m = MET[intensity] ?? MET.moderate;
  if (ex.mech === 'c' && ['squat', 'hinge', 'lunge'].includes(ex.pattern)) m += 0.5; // big lower-body compounds cost more
  if (ex.mech === 'i' && m > MET.light) m -= 0.5;
  return m;
}

// Seconds of actual work in a set (logged, or estimated from reps).
export function setWorkSec(set, ex) {
  if (set.duration) return set.duration;
  if (ex.load === 'time' || ex.load === 'cardio') return (+set.reps || 30) * (ex.load === 'cardio' ? 60 : 1);
  return Math.max(15, (+set.reps || 10) * (ex.mech === 'c' ? 3.5 : 3));
}

/**
 * Estimate for a session. Works for a plan (mode "plan": uses targets) or a live/finished session (uses logged sets).
 */
export function estimateSession(session, { weightKg = 75, custom = [], intensity = 'moderate', avgHR = null, age = 25, gender = 'male', wearableKcal = null, now = Date.now() } = {}) {
  const parts = [], perExercise = [];
  const planMode = !session.startedAt;
  const warmMin = session.warmup?.minutes ?? 0;
  const coolMin = session.cooldownOn ? (session.cooldown?.minutes ?? 0) : 0;
  const rpes = [];
  let activeMin = 0, restMin = 0;
  for (const it of session.exercises || []) {
    const ex = getExercise(it.exId, custom); if (!ex || it.skipped) continue;
    const sets = planMode ? it.sets : it.sets.filter(s => s.done);
    sets.forEach(s => { if (s.rpe) rpes.push(+s.rpe); else if (s.rir !== '' && s.rir != null) rpes.push(10 - +s.rir); });
    const inten = classifyIntensity(rpes.length ? sum(rpes) / rpes.length : null, intensity);
    const met = exerciseMet(ex, inten, it);
    const work = sum(sets, s => setWorkSec({ ...s, reps: s.reps || s.targetReps }, ex)) / 60;
    const rest = planMode ? Math.max(0, sets.length - 1) * (it.rest || 90) / 60 : sum(sets, s => s.restTaken || 0) / 60;
    const k = kcal(met, weightKg, work) + kcal(MET.rest, weightKg, rest);
    activeMin += work; restMin += rest;
    perExercise.push({ uid: it.uid, name: ex.name, kcal: k, met, minutes: work + rest });
  }
  const avgRpe = rpes.length ? sum(rpes) / rpes.length : null;
  const inten = classifyIntensity(avgRpe, intensity);
  let totalMin;
  if (planMode) totalMin = session.estimate?.totalMin ?? (warmMin + activeMin + restMin + coolMin);
  else {
    const end = session.endedAt || now;
    totalMin = Math.max(0, (end - session.startedAt - (session.pausedMs || 0)) / 60000);
  }
  const exKcal = sum(perExercise, e => e.kcal);
  const warmK = kcal(MET.warmup, weightKg, planMode ? warmMin : Math.min(warmMin, totalMin));
  const coolK = kcal(MET.cooldown, weightKg, coolMin && (planMode || session.endedAt) ? coolMin : 0);
  const accounted = activeMin + restMin + (planMode ? warmMin + coolMin : Math.min(warmMin, totalMin));
  const transMin = Math.max(0, totalMin - accounted);
  const transK = kcal(MET.transition, weightKg, transMin);
  let total = exKcal + warmK + coolK + transK;
  let method = 'MET';
  if (avgHR && totalMin > 0) {
    const perMin = gender === 'female'
      ? (-20.4022 + 0.4472 * avgHR - 0.1263 * weightKg + 0.074 * age) / 4.184
      : (-55.0969 + 0.6309 * avgHR + 0.1988 * weightKg + 0.2017 * age) / 4.184;
    if (perMin > 0) { total = perMin * totalMin; method = 'heart rate'; }
  }
  const resting = kcal(1, weightKg, totalMin);
  const primary = wearableKcal ? { total: wearableKcal, source: 'wearable' } : { total, source: method };
  return {
    total: primary.total, source: primary.source, appEstimate: total,
    active: Math.max(0, primary.total - resting),
    range: [primary.total * 0.8, primary.total * 1.2],
    perMin: totalMin ? primary.total / totalMin : 0,
    perExercise, intensity: inten, avgRpe,
    minutes: { total: totalMin, active: activeMin, rest: restMin, warmup: warmMin, cooldown: coolMin, transition: transMin },
  };
}
