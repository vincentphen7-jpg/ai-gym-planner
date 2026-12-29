// Training volume calculations (pure).
import { getExercise, PATTERNS, isTimed } from '../data/exercises.js';
import { sum } from './util.js';
import { countSets, isDone, isDrop, isWorking, itemStatus } from './work.js';
export { isWorking };

export const LOAD_CLASS = { bb: 'free', db: 'free', db1: 'free', machine: 'machine', cable: 'machine', bw: 'bodyweight', wbw: 'bodyweight', abw: 'bodyweight', band: 'other', time: 'other', cardio: 'other' };

export function bwFactor(ex) { return ex.bw ?? PATTERNS[ex.pattern]?.bw ?? 0.6; }

// Load actually moved per rep, in kg, accounting for equipment convention.
export function effectiveLoad(ex, weight, bodyweight) {
  const w = +weight || 0;
  switch (ex.load) {
    case 'bb': case 'machine': case 'cable': case 'db1': return w;
    case 'db': return ex.uni ? w : w * 2; // dumbbell weight is per hand
    case 'bw': return bodyweight * bwFactor(ex);
    case 'wbw': return bodyweight * bwFactor(ex) + w;
    case 'abw': return Math.max(0, bodyweight * bwFactor(ex) - w);
    default: return 0;
  }
}

export function setVolume(ex, set, bodyweight) {
  if (!isWorking(set) || isTimed(ex)) return 0;
  const reps = +set.reps || 0;
  return effectiveLoad(ex, set.weight, bodyweight) * reps * (ex.uni ? 2 : 1);
}

// Full session statistics.
export function sessionStats(session, custom = [], bodyweight = 75) {
  const perEx = [], perMuscle = {}, setsPerMuscle = {}, byClass = { free: 0, machine: 0, bodyweight: 0, other: 0 };
  const statuses = { completed: 0, partial: 0, skipped: 0, replaced: 0, open: 0 };
  let totalVol = 0, totalReps = 0, workSets = 0, totalSets = 0, wSum = 0, wN = 0, restSum = 0, restN = 0;
  for (const it of session.exercises || []) {
    const ex = getExercise(it.exId, custom);
    if (!ex) continue;
    const done = (it.sets || []).filter(isDone), status = itemStatus(it, !!session.endedAt || !session.startedAt);
    statuses[status]++;
    const work = done.filter(isWorking), nSets = countSets(done);
    const vol = sum(work, s => setVolume(ex, s, bodyweight));
    const reps = sum(work, s => +s.reps);
    totalVol += vol; totalReps += reps; workSets += nSets; totalSets += done.length;
    byClass[LOAD_CLASS[ex.load] || 'other'] += vol;
    for (const s of work) {
      if (+s.weight > 0) { wSum += +s.weight; wN++; }
      if (s.restTaken && !isDrop(s)) { restSum += s.restTaken; restN++; }
    }
    for (const m of ex.primary) { perMuscle[m] = (perMuscle[m] || 0) + vol; setsPerMuscle[m] = (setsPerMuscle[m] || 0) + nSets; }
    for (const m of ex.secondary) setsPerMuscle[m] = (setsPerMuscle[m] || 0) + nSets * 0.5;
    const best = work.reduce((b, s) => (+s.weight > (b?.weight ?? -1) ? s : b), null);
    perEx.push({ uid: it.uid, exId: ex.id, name: ex.name, volume: vol, sets: nSets, reps, best, status, removedSets: it.removedSets || 0, loadClass: LOAD_CLASS[ex.load] });
  }
  const durMin = session.endedAt && session.startedAt ? Math.max(1, (session.endedAt - session.startedAt - (session.pausedMs || 0)) / 60000) : null;
  return {
    totalVolume: totalVol, totalReps, workingSets: workSets, totalSets, perExercise: perEx, perMuscle, setsPerMuscle, byClass,
    avgWeight: wN ? wSum / wN : 0, avgRest: restN ? restSum / restN : 0,
    volumePerMin: durMin ? totalVol / durMin : 0,
    exercisesCompleted: new Set(perEx.filter(e => e.sets > 0).map(e => e.exId)).size, statuses,
  };
}

// Compare exercise-specific volume vs. the previous session containing that exercise.
// An exercise can appear twice in one session (swapped away and back), so its sets are added up.
export function compareWithPrevious(session, history, custom, bodyweight) {
  const out = [];
  const prior = history.filter(h => h.id !== session.id && h.endedAt && h.endedAt < (session.endedAt || Date.now())).sort((a, b) => b.endedAt - a.endedAt);
  const setsOf = (h, id) => (h.exercises || []).filter(e => e.exId === id).flatMap(e => (e.sets || []).filter(isWorking));
  for (const id of new Set((session.exercises || []).map(i => i.exId))) {
    const ex = getExercise(id, custom), sets = setsOf(session, id); if (!ex || !sets.length) continue;
    const vol = l => sum(l, s => setVolume(ex, s, bodyweight)), cur = vol(sets);
    const prevSess = prior.find(h => setsOf(h, id).length);
    const prev = prevSess ? vol(setsOf(prevSess, id)) : null;
    out.push({ exId: ex.id, name: ex.name, cur, prev, delta: prev ? (cur - prev) / prev : null });
  }
  return out;
}
