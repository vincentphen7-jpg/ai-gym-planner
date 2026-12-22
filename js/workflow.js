// Workout lifecycle: draft → active session → history. Talks to the store.
import * as store from './store.js';
import { generateWorkout, estimatePlan, replaceInPlan, buildItem, mkSet, fitToDuration, justPlan, limitedIds, warmupFor, cooldownFor, gymEquipSet } from './engine/generator.js';
import { getExercise } from './data/exercises.js';
import { syncWeek } from './engine/weekly.js';
import { sessionStats, compareWithPrevious } from './engine/volume.js';
import { estimateSession } from './engine/calories.js';
import { detectPRs, recommend, e1rm, exerciseHistory } from './engine/progression.js';
import { recoveryMap, weeklySets } from './engine/recovery.js';
import { uid, deepClone, localDate } from './engine/util.js';
import { setWorkSec } from './engine/calories.js';
import { buildProgrammePlan, versionFor } from './engine/programme.js';

const S = () => store.get();
export function ctx(extra = {}) {
  const s = S();
  return { profile: s.profile, gym: store.activeGym(), history: s.history, custom: s.customExercises, prefs: s.replacementPrefs, recoveryInputs: s.recoveryInputs, weekPlan: s.weekPlan, ...extra };
}

// A chat message can protect body parts for one workout only. The plan carries that, so later swaps respect it too.
export function withLimits(profile, extra) {
  if (!extra?.injuries?.length) return profile;
  const add = extra.injuries.filter(k => !(profile.injuries || []).includes(k));
  return { ...profile, injuries: [...(profile.injuries || []), ...add], limitLevel: { ...profile.limitLevel, ...Object.fromEntries(add.map(k => [k, 'full'])) } };
}
export const profileFor = plan => withLimits(S().profile, plan?.protect);
export const planCtx = plan => ctx({ profile: profileFor(plan), plan });

export function generate(opts) {
  const s = S(), profile = withLimits(s.profile, opts.protect);
  if (opts.category === 'ai' && !opts.muscles?.length && !opts.excludeEquip?.length) {
    const jp = justPlan(ctx({ profile }));
    if (jp.prog) return programme(jp.prog, opts.minutes, opts.protect);
  }
  const plan = generateWorkout({ ...ctx({ profile }), cooldownOn: opts.cooldownOn ?? s.settings.cooldown ?? undefined, ...opts });
  if (opts.protect) plan.protect = opts.protect;
  store.update(st => { st.draft = plan; });
  return plan;
}
export function programme(day, minutes, protect) {
  const plan = buildProgrammePlan(day, versionFor(minutes), ctx({ profile: withLimits(S().profile, protect) }));
  if (protect) plan.protect = protect;
  store.update(st => { st.draft = plan; });
  return plan;
}
// Keep the week in step with the calendar and with what was really trained.
export let weekNotes = [];
export function syncWeekPlan() {
  const s = S(); if (!s.weekPlan) { weekNotes = []; return; }
  const copy = deepClone(s.weekPlan);
  const r = syncWeek(copy, s.history, localDate(), s.customExercises);
  if (r.notes.length) weekNotes = r.notes;
  if (r.changed) store.update(st => { st.weekPlan = copy; }, { silent: true });
}
export function recalc(plan) { plan.estimate = estimatePlan(plan, S().customExercises); return plan; }
export function setDraft(plan) { store.update(st => { st.draft = recalc(plan); }); }

export function adjustDuration(plan, minutes) {
  plan.minutes = minutes;
  const est = fitToDuration(plan, S().customExercises);
  if (est.totalMin < minutes * 0.8) { // much shorter now than allowed: regenerate with same targets
    const fresh = generateWorkout({ ...planCtx(plan), minutes, muscles: plan.muscles, category: plan.category, seed: 7 });
    if (plan.protect) fresh.protect = plan.protect;
    fresh.name = plan.prog ? fresh.name : plan.name; return recalc(fresh);
  }
  return recalc(plan);
}

// ---- sessions ----
function toSession(plan) {
  const p = deepClone(plan);
  p.exercises.forEach(it => { it.sets.forEach(s => { delete s.typed; s.done = false; s.reps = ''; s.rpe = ''; s.rir = ''; }); });
  return { ...p, id: uid('ses'), planId: plan.id, startedAt: Date.now(), pausedMs: 0, pausedAt: null, endedAt: null, cur: 0, rest: null, lastDoneAt: null };
}
export function startFromDraft() {
  const s = S(); if (!s.draft) return null;
  if (s.active) return s.active;
  store.update(st => { st.active = toSession(st.draft); st.draft = null; }, { immediate: true });
  return S().active;
}
export function startPlan(plan) {
  store.update(st => { st.active = toSession(plan); }, { immediate: true });
  return S().active;
}
// Warm-up and stretches for an older plan, following today's limitations.
export function refreshWarmup(plan) {
  const { profile, gym } = planCtx(plan);
  plan.warmup = warmupFor(plan.minutes || 45, plan.muscles || [], gymEquipSet(gym), profile);
  plan.cooldown = cooldownFor(plan.muscles || [], profile);
  return plan;
}
export function repeatSession(h) {
  // Rebuild with fresh recommendations from latest history.
  const c = ctx();
  const plan = { ...deepClone(h), id: uid('plan'), createdAt: Date.now() };
  plan.exercises = h.exercises.map(old => {
    const e = getExercise(old.exId, c.custom); if (!e) return null;
    const it = buildItem(e, c.profile, c.history, false, ['Repeated from a previous workout'], old.target);
    if (old.repMin && old.repMax) { it.repMin = old.repMin; it.repMax = old.repMax; it.rest = old.rest ?? it.rest; it.rec = recommend(e, it.repMin, it.repMax, c.history, c.profile); it.sets = [mkSet(1, it.rec.weight, it.rec.targetReps || it.repMax)]; }
    const n = old.sets.filter(x => x.type !== 'warmup').length || it.sets.length;
    it.sets = Array.from({ length: n }, (_, k) => mkSet(k + 1, it.sets[0]?.weight, it.sets[0]?.targetReps));
    it.supersetId = old.supersetId; it.dropSet = old.dropSet;
    return it;
  }).filter(Boolean);
  delete plan.startedAt; delete plan.endedAt; delete plan.summary; delete plan.wearable; delete plan.pausedMs; delete plan.lastDoneAt;
  return recalc(refreshWarmup(plan));
}

export function mutateActive(fn, immediate = true) { store.update(st => { if (st.active) fn(st.active, st); }, { immediate }); }

export function completeSet(itemUid, idx, vals = {}) {
  let restInfo = null;
  mutateActive(a => {
    const it = a.exercises.find(i => i.uid === itemUid); if (!it) return;
    const set = it.sets[idx]; if (!set) return;
    const e = getExercise(it.exId, S().customExercises);
    Object.assign(set, vals); delete set.typed;
    if (set.reps === '' || set.reps == null) set.reps = set.targetReps;
    const now = Date.now();
    set.done = true; set.completedAt = now;
    set.duration = Math.round(setWorkSec(set, e));
    if (a.lastDoneAt && now - a.lastDoneAt < 15 * 60000) set.restTaken = Math.max(0, Math.round((now - a.lastDoneAt) / 1000 - set.duration));
    a.lastDoneAt = now; a.pausedAtLast = a.pausedMs || 0;
    // Supersets: go to partner without rest if it still has sets; rest after the pair.
    const partner = it.supersetId ? a.exercises.find(o => o !== it && o.supersetId === it.supersetId && !o.skipped) : null;
    const partnerPending = partner && partner.sets.some(s => !s.done && s.type !== 'warmup');
    const mineLeft = it.sets.some(s => !s.done);
    if (partner && partnerPending && a.exercises.indexOf(partner) > a.exercises.indexOf(it)) {
      a.cur = a.exercises.indexOf(partner);
    } else if (partner && partnerPending && mineLeft) {
      a.cur = a.exercises.indexOf(partner);
      restInfo = Math.max(it.rest, partner.rest);
    } else {
      if (!mineLeft) { const next = a.exercises.findIndex((o, i) => i > a.exercises.indexOf(it) && !o.skipped && o.sets.some(s => !s.done)); if (next >= 0) a.cur = next; }
      if (set.type !== 'warmup' || it.sets.some(s => !s.done)) restInfo = set.type === 'warmup' ? 60 : (it.rest || 90);
      if (!a.exercises.some(o => !o.skipped && o.sets.some(s => !s.done))) restInfo = null;
    }
    if (restInfo && S().settings.autoRest) a.rest = { endsAt: now + restInfo * 1000, total: restInfo };
  });
  return restInfo;
}
export function undoLastSet() {
  let undone = null;
  mutateActive(a => {
    let best = null;
    for (const it of a.exercises) it.sets.forEach((s, i) => { if (s.done && (!best || s.completedAt > best.s.completedAt)) best = { it, s, i }; });
    if (!best) return;
    best.s.done = false; delete best.s.completedAt; delete best.s.restTaken;
    a.cur = a.exercises.indexOf(best.it); a.rest = null;
    const prev = a.exercises.flatMap(i => i.sets).filter(s => s.done).sort((x, y) => y.completedAt - x.completedAt)[0];
    a.lastDoneAt = prev?.completedAt || null;
    undone = best;
  });
  return undone;
}
export function togglePause() {
  mutateActive(a => {
    const now = Date.now();
    if (a.pausedAt) { a.pausedMs += now - a.pausedAt; if (a.rest) a.rest.endsAt += now - a.pausedAt; a.pausedAt = null; }
    else a.pausedAt = now;
  });
}
export function elapsedMs(a, now = Date.now()) { return Math.max(0, (a.pausedAt || now) - a.startedAt - (a.pausedMs || 0)); }

export function remainingSec(a) {
  const custom = S().customExercises;
  const pending = { ...a, exercises: a.exercises.map(it => ({ ...it, sets: it.sets.filter(s => !s.done) })).filter(it => it.sets.length && !it.skipped), warmup: { minutes: 0 } };
  return estimatePlan(pending, custom).totalMin * 60;
}

export function replaceActive(itemUid, newExId, remember, reason) {
  mutateActive(a => {
    const old = a.exercises.find(i => i.uid === itemUid);
    replaceInPlan(a, itemUid, newExId, planCtx(a));
    a.cur = a.exercises.findIndex(i => i.exId === newExId);
    if (remember && old) rememberPref(old.exId, newExId, reason);
  });
}
export function rememberPref(fromId, toId, reason) {
  store.update(st => {
    st.replacementPrefs[fromId] = toId;
    if (!st.profile.preferred.includes(toId)) st.profile.preferred.push(toId);
    if (reason === 'preference' || reason === 'discomfort') { if (!st.profile.disliked.includes(fromId)) st.profile.disliked.push(fromId); st.profile.preferred = st.profile.preferred.filter(x => x !== fromId); }
  });
}

// ---- finish ----
export const doneCount = a => a.exercises.reduce((n, i) => n + i.sets.filter(s => s.done).length, 0);
export const IDLE_MS = 45 * 60000;
// If the workout was left open long after the last set, the real end is about a minute after that set.
export function likelyEnd(a, now = Date.now()) { return a.lastDoneAt && now - a.lastDoneAt > IDLE_MS ? a.lastDoneAt + 60000 : null; }
export function finish(extra = {}, endAt = null) {
  const s = S(); if (!s.active || !doneCount(s.active)) return null;
  const a = deepClone(s.active);
  const now = endAt || Date.now();
  if (endAt) a.pausedMs = a.pausedAtLast ?? a.pausedMs;
  else if (a.pausedAt) a.pausedMs += now - a.pausedAt;
  a.pausedAt = null; a.endedAt = now; a.rest = null;
  Object.assign(a, extra); delete a.protect;
  a.exercises = a.exercises.filter(it => it.sets.some(x => x.done) || !it.skipped);
  a.summary = buildSummary(a, s.history);
  store.update(st => {
    st.history.push(a);
    st.active = null;
    st.lastSummaryId = a.id;
    if (st.weekPlan) syncWeek(st.weekPlan, st.history, localDate(), st.customExercises);
  }, { immediate: true });
  return a;
}
export function discardActive() { store.update(st => { st.active = null; }, { immediate: true }); }

export function buildSummary(sess, historyBefore) {
  const s = S();
  const bw = s.profile.weight;
  const custom = s.customExercises;
  const stats = sessionStats(sess, custom, bw);
  const cal = estimateSession(sess, { weightKg: bw, custom, intensity: s.profile.intensity, avgHR: sess.wearable?.avgHR, age: s.profile.age, gender: s.profile.gender, wearableKcal: sess.wearable?.kcal });
  const prs = detectPRs(sess, historyBefore, custom, bw);
  const cmp = compareWithPrevious(sess, historyBefore, custom, bw);
  const all = historyBefore.concat([sess]);
  const rec = recoveryMap(all, { custom });
  const improved = [], declined = [];
  for (const c of cmp) {
    if (c.prev == null) continue;
    const assisted = getExercise(c.exId, custom)?.load === 'abw'; // logged weight is assistance
    const curE = assisted ? 0 : bestE1rm(sess, c.exId), prevE = assisted ? 0 : bestE1rmHist(c.exId, historyBefore);
    c.e1Delta = prevE > 0 && curE > 0 ? (curE - prevE) / prevE : null;
    if ((c.delta ?? 0) > 0.03 || curE > prevE * 1.01) improved.push(c.name);
    else if ((c.delta ?? 0) < -0.1 && (assisted || curE < prevE * 0.97)) declined.push(c.name);
  }
  const next = sess.exercises.filter(it => it.sets.some(x => x.done && x.type !== 'warmup')).map(it => {
    const e = getExercise(it.exId, custom); if (!e) return null;
    const r = recommend(e, it.repMin, it.repMax, all, s.profile);
    return { name: e.name, action: r.action, weight: r.weight, suggested: r.suggestedWeight, reason: r.reason };
  }).filter(Boolean);
  const wk = weeklySets(all, custom);
  const volRecs = [];
  for (const m of sess.muscles || []) {
    const n = Math.round(wk[m] || 0);
    if (m === 'cardio' || (m === 'calves' && limitedIds(s.profile).has('standing_calf'))) continue;
    if (n < 8) volRecs.push({ m, n, msg: 'below' });
    else if (n > 20) volRecs.push({ m, n, msg: 'above' });
  }
  const nextWorkout = justPlan({ profile: s.profile, history: all, custom, recoveryInputs: s.recoveryInputs, weekPlan: s.weekPlan });
  const avgInt = cal.intensity;
  return { stats, calories: cal, prs, compare: cmp, improved, declined, next, volRecs, nextWorkout: { name: nextWorkout.name, why: nextWorkout.why, category: nextWorkout.category }, recovery: rec, avgIntensity: avgInt };
}
function bestE1rm(sess, exId) { return Math.max(0, ...sess.exercises.filter(i => i.exId === exId).flatMap(i => i.sets.filter(s => s.done && s.type !== 'warmup')).map(s => e1rm(s.weight, s.reps))); }
function bestE1rmHist(exId, hist) { const h = exerciseHistory(exId, hist)[0]; return h ? Math.max(0, ...h.sets.map(s => e1rm(s.weight, s.reps))) : 0; }

// Editing a past workout recalculates its stored summary; dashboards always recompute from raw sets.
export function saveEditedHistory(sess) {
  store.update(st => {
    const i = st.history.findIndex(h => h.id === sess.id); if (i < 0) return;
    const before = st.history.filter(h => h.id !== sess.id && h.endedAt < sess.endedAt);
    st.history[i] = sess;
    sess.summary = buildSummary(sess, before);
  });
}
