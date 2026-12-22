// Progressive overload: double progression, e1RM, PRs (pure).
import { getExercise, isTimed } from '../data/exercises.js';
import { INC, roundLoad, sum } from './util.js';
import { isWorking, setVolume } from './volume.js';

export function e1rm(weight, reps) {
  weight = +weight; reps = +reps;
  if (!weight || !reps) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 15) / 30); // Epley; less reliable past ~12 reps
}

const LOWER = new Set(['quads', 'hamstrings', 'glutes']);
export function increment(ex) {
  const base = INC[ex.load] || 0;
  if (ex.load === 'bb' && ex.mech === 'c' && ex.primary.some(m => LOWER.has(m))) return 5;
  if (ex.load === 'machine' && !ex.primary.some(m => LOWER.has(m))) return 2.5; // upper-body stacks: smaller jumps
  return base;
}

// Sessions (newest first) that contain working sets of this exercise.
export function exerciseHistory(exId, history) {
  return history.filter(h => h.endedAt && h.exercises?.some(e => e.exId === exId && e.sets?.some(isWorking)))
    .sort((a, b) => b.endedAt - a.endedAt)
    .map(h => ({ date: h.endedAt, sessionId: h.id, sets: h.exercises.filter(e => e.exId === exId).flatMap(e => e.sets.filter(isWorking)), item: h.exercises.find(e => e.exId === exId) }));
}

export function startingWeight(ex, profile) {
  if (ex.load === 'abw') return roundLoad((profile.weight || 75) * (profile.experience === 'beginner' ? 0.45 : 0.3), 'abw');
  if (ex.load === 'wbw') return 0;
  if (!ex.ratio || ['bw', 'band', 'time', 'cardio'].includes(ex.load)) return null;
  const exp = { beginner: 0.55, intermediate: 0.9, advanced: 1.2 }[profile.experience] ?? 0.7;
  const g = profile.gender === 'female' ? 0.65 : 1;
  return roundLoad(ex.ratio * (profile.weight || 75) * exp * g, ex.load);
}

/**
 * Recommendation for the next session.
 * Never changes weight on its own: `weight` is what to prefill (last used weight),
 * `suggestedWeight` is an optional change the user must confirm.
 */
export function recommend(ex, repMin, repMax, history, profile) {
  const hist = exerciseHistory(ex.id, history);
  const timed = isTimed(ex);
  if (!hist.length) {
    const w = startingWeight(ex, profile);
    return { action: 'new', weight: w, suggestedWeight: null, targetReps: repMax ? Math.round((repMin + repMax) / 2) : repMin, prev: null,
      reason: w ? 'Starting estimate. Pick a weight you can lift for the target reps with 2–3 reps left in the tank.' : 'No previous data yet. Use controlled form and log how it felt.' };
  }
  const last = hist[0].sets;
  // Assisted lifts are inverted: less assistance is harder.
  const assist = ex.load === 'abw';
  const topW = (assist ? Math.min : Math.max)(...last.map(s => +s.weight || 0));
  const lastTop = last.filter(s => (+s.weight || 0) === topW);
  const reps = lastTop.map(s => +s.reps || 0);
  const rpes = lastTop.map(s => s.rpe).filter(x => x != null && x !== '');
  const rirs = lastTop.map(s => s.rir).filter(x => x != null && x !== '');
  const avgRpe = rpes.length ? sum(rpes, Number) / rpes.length : null;
  const minRir = rirs.length ? Math.min(...rirs.map(Number)) : null;
  const allTop = reps.length && reps.every(r => r >= repMax);
  const effortOk = (avgRpe == null || avgRpe <= 9) && (minRir == null || minRir >= 1);
  const prev = { date: hist[0].date, sets: last.map(s => ({ weight: s.weight, reps: s.reps, rpe: s.rpe, rir: s.rir })) };
  const inc = increment(ex);

  if (timed) return { action: 'maintain', weight: topW || null, suggestedWeight: null, targetReps: Math.max(...reps) + (allTop ? 5 : 0), prev, reason: 'Try to add a few seconds or reps over last time.' };

  if (allTop && effortOk) {
    if (['bw', 'band'].includes(ex.load)) return { action: 'increase', weight: null, suggestedWeight: null, targetReps: repMax + 2, prev, reason: `You hit ${repMax}+ reps on every set. Add reps, slow the tempo, or try a harder variation.` };
    const consistent = hist[1] && hist[1].sets.length && hist[1].sets.every(s => +s.reps >= repMax);
    return { action: 'increase', weight: topW, suggestedWeight: assist ? Math.max(0, topW - inc) : Math.round((topW + inc) * 100) / 100, targetReps: repMin, prev,
      reason: `You reached the top of the ${repMin}–${repMax} range on all sets${consistent ? ' two sessions in a row' : ''} with reps to spare. Consider ${assist ? `${inc} kg less assistance` : `+${inc} kg`} (your confirmation needed).` };
  }
  const prevLow = hist[1] && hist[1].sets.length && hist[1].sets.every(s => +s.reps < repMin);
  const lastLow = reps.every(r => r < repMin);
  const grinding = avgRpe != null && avgRpe >= 9.5;
  if (topW > 0 && ((lastLow && prevLow) || (lastLow && grinding && reps.every(r => r < repMin - 1)))) {
    if (assist) return { action: 'decrease', weight: topW, suggestedWeight: topW + inc, targetReps: repMin, prev, reason: `Reps have dropped below ${repMin}. Consider ${inc} kg more assistance to rebuild.` };
    const dec = roundLoad(topW * 0.9, ex.load) || topW;
    return { action: 'decrease', weight: topW, suggestedWeight: dec < topW ? dec : null, targetReps: repMin, prev,
      reason: `Reps have dropped below ${repMin}${prevLow ? ' for two sessions' : ' with very high effort'}. Consider about 10% less weight to rebuild, or check sleep and recovery.` };
  }
  const best = Math.max(...reps);
  return { action: 'maintain', weight: topW || null, suggestedWeight: null, targetReps: Math.min(repMax, best + 1), prev,
    reason: `Keep ${topW ? topW + ' kg' : 'the same load'} and aim for one more rep than last time until you hit ${repMax} on every set.` };
}

// Personal records across all history for one exercise.
export function exerciseRecords(exId, history, custom = [], bw = 75) {
  const ex = getExercise(exId, custom); if (!ex) return null;
  const rec = { maxWeight: null, maxE1rm: null, maxReps: null, maxVolume: null };
  if (ex.load === 'abw') return rec; // the logged weight is assistance, so "heaviest" would be backwards
  for (const h of exerciseHistory(exId, history)) {
    for (const s of h.sets) {
      const w = +s.weight || 0, r = +s.reps || 0;
      if (w > 0 && (!rec.maxWeight || w > rec.maxWeight.value)) rec.maxWeight = { value: w, reps: r, date: h.date };
      const e = e1rm(w, r);
      if (e > 0 && (!rec.maxE1rm || e > rec.maxE1rm.value)) rec.maxE1rm = { value: e, date: h.date };
      if (!rec.maxReps || r > rec.maxReps.value) rec.maxReps = { value: r, weight: w, date: h.date };
    }
    const v = sum(h.sets, s => setVolume(ex, { ...s, done: true }, bw));
    if (v > 0 && (!rec.maxVolume || v > rec.maxVolume.value)) rec.maxVolume = { value: v, date: h.date };
  }
  return rec;
}

// New PRs set in `session` compared with everything before it.
export function detectPRs(session, history, custom = [], bw = 75) {
  const before = history.filter(h => h.id !== session.id && h.endedAt && h.endedAt < (session.endedAt || Date.now()));
  const prs = [];
  for (const it of session.exercises || []) {
    const ex = getExercise(it.exId, custom); if (!ex || isTimed(ex)) continue;
    const work = (it.sets || []).filter(isWorking); if (!work.length) continue;
    const old = exerciseRecords(it.exId, before, custom, bw);
    const hadHistory = old && (old.maxWeight || old.maxReps);
    if (!hadHistory) continue; // first time doing it is a baseline, not a PR
    const w = Math.max(...work.map(s => +s.weight || 0));
    const e = Math.max(...work.map(s => e1rm(s.weight, s.reps)));
    const r = Math.max(...work.map(s => +s.reps || 0));
    if (w > 0 && old.maxWeight && w > old.maxWeight.value) prs.push({ exId: ex.id, name: ex.name, type: 'weight', value: w });
    else if (e > 0 && old.maxE1rm && e > old.maxE1rm.value + 0.01) prs.push({ exId: ex.id, name: ex.name, type: 'e1rm', value: Math.round(e * 10) / 10 });
    else if (!w && old.maxReps && r > old.maxReps.value) prs.push({ exId: ex.id, name: ex.name, type: 'reps', value: r });
  }
  return prs;
}

export function allRecentPRs(history, custom, bw, limit = 5) {
  const sorted = history.filter(h => h.endedAt).sort((a, b) => a.endedAt - b.endedAt);
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    for (const p of detectPRs(sorted[i], sorted.slice(0, i), custom, bw)) out.push({ ...p, date: sorted[i].endedAt });
  }
  return out.reverse().slice(0, limit);
}
