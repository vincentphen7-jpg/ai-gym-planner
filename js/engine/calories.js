// Calorie estimates (estimates only, not a measurement). Pure.
// kcal = MET × 3.5 × body weight (kg) ÷ 200 × minutes, summed over a time ledger that never
// holds more than the real, unpaused length of the workout. Formulas: docs/CALCULATIONS.md
import { getExercise, isCardio } from '../data/exercises.js';
import { clamp, sum } from './util.js';
import { activeMs, isDone, pausedMsAt } from './work.js';
import { workSec } from './time.js';
import { e1rm, startingWeight } from './progression.js';

// Resistance values follow the 2024 Adult Compendium: 3.5 (8–15 reps, varied load), 5.0 (squats, deadlift), 6.0 (vigorous).
export const MET = { resting: 1, warmup: 3.5, rest: 1.8, transition: 2.0, cooldown: 2.3, light: 3.5, moderate: 5.0, vigorous: 6.0 };
export const CARDIO_MET = { treadmill_walk: 6.0, treadmill_run: 9.0, bike: 7.0, bike_intervals: 8.5, rower: 7.0, elliptical: 5.0, stair_climber: 9.0, assault_bike: 9.0, jump_rope: 10.0, burpee: 8.0, jumping_jack: 7.7, high_knees: 8.0, mountain_climber: 8.0 };
const MAX_MET = 7.5; // vigorous circuit training

export const kcal = (met, kg, min) => met * 3.5 * kg / 200 * min;
const DEFAULT_RPE = { low: 6, moderate: 7.5, high: 8.5 }; // the intensity chosen in Profile

export function classifyIntensity(rpe) { return rpe == null || isNaN(rpe) ? 'moderate' : rpe < 6.5 ? 'light' : rpe < 8 ? 'moderate' : 'vigorous'; }
// Effort → MET: 5 → 3.5, 7.5 → 5, 9 and up → 6, straight lines between.
export function metForEffort(rpe) {
  const r = clamp(rpe, 5, 9);
  return r <= 7.5 ? MET.light + (r - 5) / 2.5 * (MET.moderate - MET.light) : MET.moderate + (r - 7.5) / 1.5 * (MET.vigorous - MET.moderate);
}

const has = v => v !== '' && v != null && !isNaN(v);
export const loggedRpe = s => has(s.rpe) ? clamp(+s.rpe, 1, 10) : has(s.rir) ? clamp(10 - +s.rir, 1, 10) : null;

// Strength before a given moment: best estimated 1RM per exercise in the last 180 days.
export function strengthIndex(history = []) {
  const map = new Map();
  for (const h of history) if (h.endedAt) for (const it of h.exercises || []) for (const s of it.sets || []) {
    if (!s.done || s.type === 'warmup') continue;
    const v = e1rm(s.weight, s.reps); if (!v) continue;
    if (!map.has(it.exId)) map.set(it.exId, []);
    map.get(it.exId).push({ t: h.endedAt, v, id: h.id });
  }
  return (exId, before = Infinity, skipId = null) => (map.get(exId) || []).reduce((m, x) => x.t < before && x.id !== skipId && before - x.t < 180 * 864e5 || (before === Infinity && x.id !== skipId) ? Math.max(m, x.v) : m, 0);
}

const LOADED = new Set(['bb', 'db', 'db1', 'machine', 'cable']); // for these the logged weight says something about effort

/**
 * How hard one set was, as RPE plus a small correction. Each fact is used once:
 *  - RPE or RIR logged: that is the effort. The load only corrects it, by at most ±10% (±5% when the person's
 *    strength is a guess from body weight), and only where it disagrees with what that RPE at those reps implies.
 *  - nothing logged but strength known: effort comes from the load, with no further correction.
 *  - otherwise: the usual intensity from Profile, with the small guess-based correction.
 */
export function setEffort(set, ex, { known = 0, profile = {}, fallback = 7.5 } = {}) {
  const w = +set.weight || 0, reps = +set.reps || +set.targetReps || 0, rpe = loggedRpe(set);
  const loaded = LOADED.has(ex.load) && w > 0 && reps > 0;
  if (rpe == null && set.type === 'drop') return { rpe: 9, factor: 1, basis: 'load' }; // tired from the set before, so the light weight says nothing
  if (rpe == null && loaded && known > 0) {
    const maxReps = clamp(30 * (known / w - 1), 0, 40);
    return { rpe: clamp(10 - (maxReps - Math.min(reps, 15)), 5, 10), factor: 1, basis: 'load' };
  }
  const effort = rpe ?? fallback, basis = rpe != null ? 'logged' : 'default';
  if (!loaded) return { rpe: effort, factor: 1, basis };
  const guess = startingWeight(ex, profile), ref = known || (guess ? guess * (1 + 12.5 / 30) : 0);
  if (!ref) return { rpe: effort, factor: 1, basis };
  const expected = 1 / (1 + (Math.min(reps, 15) + 10 - effort) / 30);
  return { rpe: effort, factor: 1 + (known ? 0.1 : 0.05) * clamp((w / ref / expected - 1) / 0.5, -1, 1), basis };
}

function setMet(ex, item, effort) {
  if (isCardio(ex)) return CARDIO_MET[ex.id] ?? (ex.pattern === 'cardio_bw' ? 8 : 7);
  let m = metForEffort(effort.rpe);
  if (ex.mech === 'c' && ['squat', 'hinge', 'lunge'].includes(ex.pattern)) m += 0.5; // large lower-body lifts cost more
  if (ex.mech === 'i' && m > MET.light) m = Math.max(MET.light, m - 0.5);
  if (item?.supersetId) m += 0.8; // supersets and circuits: the next set starts before recovery
  return clamp(m * effort.factor, 2.5, MAX_MET);
}

// Seconds of work in a set, from what was logged.
export const setWorkSec = (set, ex) => Math.round(workSec(ex, set.reps === '' || set.reps == null ? set.targetReps : set.reps));

/**
 * Where the minutes went. The parts always add up to the real unpaused time, never more:
 * logged sets first, then the warm-up and cooldown the person confirmed, then rest; what is left is moving and setup.
 * A planned warm-up or cooldown that was not confirmed is not assumed.
 */
export function timeLedger(session, { custom = [], now = Date.now() } = {}) {
  const total = activeMs(session, now) / 60000;
  const rows = [];
  let work = 0, rest = 0;
  for (const it of session.exercises || []) {
    const ex = getExercise(it.exId, custom), sets = (it.sets || []).filter(isDone); if (!ex || !sets.length) continue;
    const w = sum(sets, s => setWorkSec(s, ex)) / 60, r = sum(sets, s => Math.max(0, +s.restTaken || 0)) / 60;
    rows.push({ it, ex, sets, work: w, rest: r }); work += w; rest += r;
  }
  let left = total;
  const take = want => { const got = Math.min(left, Math.max(0, want)); left -= got; return got; };
  const said = k => { const v = session.actual?.[k]; return v == null || isNaN(v) ? null : Math.max(0, +v); };
  const active = take(work), warmup = take(said('warmup') || 0), cooldown = take(said('cooldown') || 0), resting = take(rest);
  return {
    total, active, warmup, cooldown, rest: resting, transition: left,
    paused: pausedMsAt(session, session.endedAt || now) / 60000,
    warmupLogged: said('warmup') != null, cooldownLogged: said('cooldown') != null,
    planned: { total: session.plannedMin ?? session.minutes ?? null, warmup: session.warmup?.minutes ?? 0, cooldown: session.cooldownOn ? session.cooldown?.minutes ?? 0 : 0 },
    workScale: work ? active / work : 1, restScale: rest ? resting / rest : 1, rows,
  };
}
function planLedger(session, custom) {
  const e = session.estimate, rows = [];
  let work = 0, rest = 0;
  for (const it of session.exercises || []) {
    const ex = getExercise(it.exId, custom); if (!ex || it.skipped) continue;
    const w = sum(it.sets, s => setWorkSec({ ...s, reps: s.targetReps || it.repMax }, ex)) / 60, r = Math.max(0, it.sets.length - 1) * (it.rest || 0) / 60;
    rows.push({ it, ex, sets: it.sets, work: w, rest: r }); work += w; rest += r;
  }
  const warmup = session.warmup?.minutes ?? 0, cooldown = session.cooldownOn ? session.cooldown?.minutes ?? 0 : 0, parts = work + rest + warmup + cooldown;
  const total = Math.max(parts, e?.totalMin ?? parts);
  return { total, active: work, rest, warmup, cooldown, transition: total - parts, paused: 0, workScale: 1, restScale: 1, rows, planned: { total, warmup, cooldown } };
}

/**
 * Calories for a plan (no startedAt: uses the targets) or a running or finished session (uses logged sets only).
 * `wearable` = { avgHR, kcal, kind: 'active' | 'total' }. A wearable number replaces the app's own, never adds to it.
 */
export function estimateSession(session, { weightKg = 75, custom = [], intensity = 'moderate', profile = {}, history = null, strength = null, now = Date.now(), wearable = session.wearable } = {}) {
  const kg = +weightKg > 0 ? +weightKg : 75;
  const planMode = !session.startedAt, L = planMode ? planLedger(session, custom) : timeLedger(session, { custom, now });
  const lookup = strength || (history ? strengthIndex(history) : () => 0);
  const fallback = DEFAULT_RPE[intensity] ?? 7.5, before = session.endedAt || Infinity;
  const perExercise = [], efforts = [];
  let logged = 0, nSets = 0;
  for (const r of L.rows) {
    const known = lookup(r.ex.id, before, session.id);
    let k = 0, mets = 0;
    for (const s of r.sets) {
      const reps = s.reps === '' || s.reps == null ? s.targetReps : s.reps;
      const eff = setEffort({ ...s, reps }, r.ex, { known, profile: { ...profile, weight: kg }, fallback }), met = setMet(r.ex, r.it, eff);
      k += kcal(met, kg, setWorkSec({ ...s, reps }, r.ex) / 60 * L.workScale); mets += met; nSets++;
      if (eff.basis !== 'default') logged++;
      if (s.type !== 'warmup' && !isCardio(r.ex)) efforts.push(eff);
    }
    k += kcal(MET.rest, kg, r.rest * L.restScale);
    perExercise.push({ uid: r.it.uid, name: r.ex.name, kcal: k, met: mets / r.sets.length || 0, minutes: r.work * L.workScale + r.rest * L.restScale });
  }
  const met = sum(perExercise, e => e.kcal) + kcal(MET.warmup, kg, L.warmup) + kcal(MET.cooldown, kg, L.cooldown) + kcal(MET.transition, kg, L.transition);
  const resting = kcal(MET.resting, kg, L.total);
  let app = met, source = 'activity';
  const hr = +wearable?.avgHR || 0;
  if (hr >= 60 && hr <= 220 && L.total > 0) {
    const age = +profile.age || 30;
    const f = (-20.4022 + 0.4472 * hr - 0.1263 * kg + 0.074 * age) / 4.184, m = (-55.0969 + 0.6309 * hr + 0.1988 * kg + 0.2017 * age) / 4.184;
    const perMin = { female: f, male: m }[profile.gender] ?? (f + m) / 2; // not said: the average of both
    const byHR = perMin * L.total;
    // The heart-rate formula was made for steady cardio. Evidence for lifting is mixed, so there it only shares the estimate.
    if (byHR > resting) { app = L.rows.length && L.rows.every(r => isCardio(r.ex)) ? byHR : (byHR + met) / 2; source = 'heart rate'; }
  }
  const wk = +wearable?.kcal || 0;
  const total = wk ? (wearable.kind === 'active' ? wk + resting : wk) : app;
  const active = wk ? (wearable.kind === 'active' ? wk : Math.max(0, wk - resting)) : Math.max(0, app - resting);
  if (wk) source = 'wearable';
  // A rule-of-thumb margin: wider when effort was not logged or a large part of the time is unexplained.
  const margin = 0.2 + (wk || (nSets && logged / nSets >= 0.5) ? 0 : 0.05) + (!wk && !planMode && L.total && L.transition / L.total > 0.5 ? 0.05 : 0);
  const scale = met ? total / met : 1, realEffort = efforts.filter(e => e.basis !== 'default');
  const avgRpe = realEffort.length ? sum(realEffort, e => e.rpe) / realEffort.length : null;
  const { rows, workScale, restScale, ...minutes } = L;
  return {
    total, active, resting, source, margin, range: [Math.max(resting, total * (1 - margin)), total * (1 + margin)],
    appEstimate: app, appActive: Math.max(0, app - resting), wearable: wk ? { kcal: wk, kind: wearable.kind === 'active' ? 'active' : 'total' } : null,
    perMin: L.total ? total / L.total : 0, perExercise: perExercise.map(e => ({ ...e, kcal: e.kcal * scale })),
    intensity: classifyIntensity(avgRpe ?? fallback), avgRpe, minutes,
  };
}
