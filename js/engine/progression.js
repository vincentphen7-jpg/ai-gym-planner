// Progressive overload: double progression, e1RM, PRs (pure).
import { getExercise, isTimed } from '../data/exercises.js';
import { INC, clamp, roundLoad, sum } from './util.js';
import { isWorking, setVolume } from './volume.js';
import { isMain } from './work.js';

export function e1rm(weight, reps) {
  weight = +weight; reps = +reps;
  if (!weight || !reps) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 15) / 30); // Epley; less reliable past ~12 reps
}

const LOWER = new Set(['quads', 'hamstrings', 'glutes']);
// Smallest useful jump. Profile → "Weight steps" can set it per kind of equipment (kg).
export function increment(ex, profile) {
  const own = +profile?.increments?.[ex.load]; if (own > 0) return own;
  const base = INC[ex.load] || 0;
  if (ex.load === 'bb' && ex.mech === 'c' && ex.primary.some(m => LOWER.has(m))) return 5;
  if (ex.load === 'machine' && !ex.primary.some(m => LOWER.has(m))) return 2.5; // upper-body stacks: smaller jumps
  return base;
}

// The weight for a drop: about 20% lighter than the set before, on a step the equipment has. Assisted lifts get more help instead.
export function dropWeight(ex, weight, profile) {
  const w = +weight || 0, inc = increment(ex, profile); if (!w) return weight ?? '';
  if (!inc) return Math.round(w * 0.8 * 2) / 2;
  if (ex.load === 'abw') return Math.max(w + inc, Math.round(w * 1.25 / inc) * inc);
  const d = Math.min(w - inc, Math.round(w * 0.8 / inc) * inc);
  return d > 0 ? Math.round(d * 100) / 100 : w;
}
// Advice looks at the sets themselves. A drop is lighter and done tired, so it says nothing about the next weight.
const withoutDrops = h => { const m = h.sets.filter(isMain); return m.length ? { ...h, sets: m } : h; };

// Sessions (newest first) that contain working sets of this exercise.
export function exerciseHistory(exId, history) {
  return history.filter(h => h.endedAt && h.exercises?.some(e => e.exId === exId && e.sets?.some(isWorking)))
    .sort((a, b) => b.endedAt - a.endedAt)
    .map(h => ({ date: h.endedAt, sessionId: h.id, gymId: h.gymId || null, sets: h.exercises.filter(e => e.exId === exId).flatMap(e => e.sets.filter(isWorking)), item: h.exercises.find(e => e.exId === exId) }));
}

export function startingWeight(ex, profile) {
  if (ex.load === 'abw') return roundLoad((profile.weight || 75) * (profile.experience === 'beginner' ? 0.45 : 0.3), 'abw');
  if (ex.load === 'wbw') return 0;
  if (!ex.ratio || ['bw', 'band', 'time', 'cardio'].includes(ex.load)) return null;
  const exp = { beginner: 0.55, intermediate: 0.9, advanced: 1.2 }[profile.experience] ?? 0.7;
  const g = { female: 0.65, male: 1 }[profile.gender] ?? 0.8; // not said: in between
  return roundLoad(ex.ratio * (profile.weight || 75) * exp * g, ex.load);
}

const has = v => v !== '' && v != null && !isNaN(v);
const avg = l => l.length ? sum(l, Number) / l.length : null;
const effortOf = sets => { const l = sets.map(s => has(s.rpe) ? +s.rpe : has(s.rir) ? 10 - +s.rir : null).filter(x => x != null); return l.length ? { avg: avg(l), max: Math.max(...l) } : null; };
const bestOf = sets => Math.max(0, ...sets.map(s => e1rm(s.weight, s.reps)));

// Stacks and cables differ between gyms, so their numbers are only compared within one gym when that is known.
function comparable(ex, hist, gymId) {
  if (!gymId || !['machine', 'cable', 'abw'].includes(ex.load)) return { hist, other: false };
  const same = hist.filter(h => !h.gymId || h.gymId === gymId);
  return same.length ? { hist: same, other: false } : { hist, other: hist.length > 0 };
}
// Weeks in a row, up to now, with at least two workouts: used for the deload hint.
export function steadyWeeks(history, now = Date.now()) {
  let n = 0; for (; n < 26; n++) { const c = history.filter(h => h.endedAt && h.endedAt <= now - n * 7 * 864e5 && h.endedAt > now - (n + 1) * 7 * 864e5).length; if (c < 2) break; }
  return n;
}

/**
 * Recommendation for the next session, from what was really logged for this exercise.
 * Never changes weight on its own: `weight` is what to prefill (last used weight), `suggestedWeight` is an optional
 * change the user must confirm. `targets` holds the reps to aim for in each set at `weight`.
 * action: new · increase · reps · maintain · decrease · volume · recovery · return · deload · plateau · gym
 */
export function recommend(ex, repMin, repMax, history, profile = {}, { now = Date.now(), recovery = null } = {}) {
  const found = exerciseHistory(ex.id, history).filter(h => h.date <= now).map(withoutDrops), { hist, other } = comparable(ex, found, profile.activeGymId);
  const timed = isTimed(ex);
  if (!hist.length) {
    const w = startingWeight(ex, profile), target = repMax ? Math.round((repMin + repMax) / 2) : repMin;
    return { action: 'new', weight: w, suggestedWeight: null, targetReps: target, targets: [], prev: null,
      reason: w ? 'Starting estimate. Pick a weight you can lift for the target reps with 2–3 reps left in the tank.' : 'No previous data yet. Use controlled form and log how it felt.' };
  }
  const last = hist[0].sets, assist = ex.load === 'abw'; // assisted lifts are inverted: less assistance is harder
  const top = sets => (assist ? Math.min : Math.max)(...sets.map(s => +s.weight || 0));
  const topW = top(last), lastTop = last.filter(s => (+s.weight || 0) === topW), reps = lastTop.map(s => +s.reps || 0);
  const effort = effortOf(lastTop), inc = increment(ex, profile), days = Math.floor((now - hist[0].date) / 864e5);
  const allTop = reps.every(r => r >= repMax), effortOk = !effort || (effort.avg <= 9 && effort.max < 9.5);
  const prev = { date: hist[0].date, sets: last.map(s => ({ weight: s.weight, reps: s.reps, rpe: s.rpe, rir: s.rir })) };
  const w = topW || null, plan = (action, reason, x = {}) => {
    const targets = x.targets || lastTop.map(s => ({ weight: w, reps: +s.reps || repMin }));
    return { action, weight: w, suggestedWeight: null, prev, reason, targetReps: Math.max(...targets.map(t => t.reps)), ...x, targets };
  };
  const oneMore = lastTop.map(s => ({ weight: w, reps: clamp((+s.reps || 0) + 1, Math.min(repMin, (+s.reps || 0) + 1), Math.max(repMax, +s.reps || 0)) }));

  if (timed) return plan(allTop ? 'maintain' : 'reps', 'Try to add a few seconds or reps over last time.', { targets: lastTop.map(s => ({ weight: w, reps: (+s.reps || 0) + (allTop && ex.load === 'time' ? 5 : 0) })) });
  if (other) return plan('gym', 'Last time was at another gym. Machines and cables differ, so find the weight that feels the same there first.');

  const hasLoad = topW > 0 && !assist;
  // Back after a break.
  if (days >= 21) {
    const less = days >= 60 ? 0.8 : 0.9, sw = hasLoad ? roundLoad(topW * less, ex.load) : null;
    return plan('return', `It has been ${days} days since you did this. Start about ${Math.round((1 - less) * 100)}% lighter and build back over a few sessions.`,
      { suggestedWeight: sw && sw < topW ? sw : assist ? topW + inc : null, targets: lastTop.map(() => ({ weight: w, reps: repMin })) });
  }
  // The muscle is still loaded from recent training.
  const tired = ex.primary.find(m => ['high', 'rest'].includes(recovery?.[m]?.status));
  if (tired) return plan('recovery', `Your ${tired.replace('_', ' ')} still looks tired. Keep the weight, do one set less and stop well before failure.`, { targets: lastTop.slice(0, Math.max(1, lastTop.length - 1)).map(s => ({ weight: w, reps: Math.min(+s.reps || repMin, repMax) })) });

  const prevSets = hist[1]?.sets || [], prevLow = prevSets.length > 0 && prevSets.every(s => +s.reps < repMin), lastLow = reps.every(r => r < repMin);
  const grinding = !!effort && effort.avg >= 9.5;
  if (allTop && effortOk) {
    if (['bw', 'band'].includes(ex.load) || !inc) return plan('increase', `You hit ${repMax}+ reps on every set. Add reps, slow the tempo, or try a harder variation.`, { weight: null, targets: lastTop.map(s => ({ weight: null, reps: Math.max(repMax + 2, +s.reps || 0) })) });
    const twice = prevSets.length && prevSets.every(s => +s.reps >= repMax);
    return plan('increase', `You reached the top of the ${repMin}–${repMax} range on all sets${twice ? ' two sessions in a row' : ''} with reps to spare. Consider ${assist ? `${inc} kg less assistance` : `+${inc} kg`} (your confirmation needed).`,
      { suggestedWeight: assist ? Math.max(0, topW - inc) : Math.round((topW + inc) * 100) / 100, targets: lastTop.map(() => ({ weight: w, reps: repMax })) });
  }
  if (allTop) return plan('maintain', 'You reached the target reps, but it was close to your limit. Repeat this weight until it leaves a rep or two in reserve.', { targets: lastTop.map(() => ({ weight: w, reps: repMax })) });
  if (topW > 0 && lastLow && (prevLow || (grinding && reps.every(r => r < repMin - 1)))) {
    if (assist) return plan('decrease', `Reps have dropped below ${repMin}. Consider ${inc} kg more assistance to rebuild.`, { suggestedWeight: topW + inc, targets: lastTop.map(() => ({ weight: w, reps: repMin })) });
    const dec = roundLoad(topW * 0.9, ex.load) || topW;
    return plan('decrease', `Reps have dropped below ${repMin}${prevLow ? ' for two sessions' : ' with very high effort'}. Consider about 10% less weight to rebuild, or check sleep and recovery.`,
      { suggestedWeight: dec < topW ? dec : null, targets: lastTop.map(() => ({ weight: w, reps: repMin })) });
  }
  if (reps.length >= 3 && reps.at(-1) < repMin && reps.at(-1) <= reps[0] * 0.65 && effort?.avg >= 9) return plan('volume', 'Your last sets fell off sharply at very high effort. One set less, done well, is more useful today.', { targets: lastTop.slice(0, -1).map(s => ({ weight: w, reps: Math.max(repMin, Math.min(+s.reps || 0, repMax)) })) });
  // Trends need the same lift over several sessions.
  const e = hist.slice(0, 4).map(h => bestOf(h.sets)), span = hist[3] ? (hist[0].date - hist[3].date) / 864e5 : 0;
  if (hasLoad && e[2] > 0) {
    const falling = e[0] < e[1] * 0.98 && e[1] < e[2] * 0.98, hard = [hist[0], hist[1]].every(h => (effortOf(h.sets)?.avg || 0) >= 9);
    if ((falling || hard) && steadyWeeks(history, now) >= 5) return plan('deload', 'You have trained steadily for weeks and this lift is wearing you down. Consider an easier week: about half the sets at the same weight.', { targets: lastTop.slice(0, Math.max(1, Math.ceil(lastTop.length / 2))).map(s => ({ weight: w, reps: Math.min(+s.reps || repMin, repMax) })) });
    if (e.length === 4 && span >= 14 && Math.max(e[0], e[1], e[2]) <= e[3] * 1.01) return plan('plateau', 'This lift has not moved in your last four sessions. Try one more set, a different rep range, or another variation for a few weeks.', { targets: oneMore });
  }
  const text = `Keep ${topW ? topW + ' kg' : 'the same load'} and aim for one more rep than last time until you hit ${repMax} on every set.`;
  return plan('reps', text, { targets: oneMore });
}
// Reps to aim for in set k of n: sets beyond last time's count copy its last set.
export const targetFor = (rec, k, fallback) => rec?.targets?.length ? rec.targets[Math.min(k, rec.targets.length - 1)].reps : rec?.targetReps || fallback;

// Personal records across all history for one exercise.
export function exerciseRecords(exId, history, custom = [], bw = 75) {
  const ex = getExercise(exId, custom); if (!ex) return null;
  const rec = { maxWeight: null, maxE1rm: null, maxReps: null, maxVolume: null };
  if (ex.load === 'abw') return rec; // the logged weight is assistance, so "heaviest" would be backwards
  for (const h of exerciseHistory(exId, history)) {
    for (const s of h.sets) {
      const w = +s.weight || 0, r = +s.reps || 0;
      if (w > 0 && (!rec.maxWeight || w > rec.maxWeight.value || (w === rec.maxWeight.value && r > rec.maxWeight.reps))) rec.maxWeight = { value: w, reps: r, date: h.date };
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
  for (const id of new Set((session.exercises || []).map(i => i.exId))) {
    const ex = getExercise(id, custom); if (!ex || isTimed(ex)) continue;
    const work = session.exercises.filter(i => i.exId === id).flatMap(i => (i.sets || []).filter(isWorking)); if (!work.length) continue;
    const old = exerciseRecords(id, before, custom, bw);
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
