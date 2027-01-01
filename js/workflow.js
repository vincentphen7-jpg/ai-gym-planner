// Workout lifecycle: draft → active session → history. Talks to the store.
import * as store from './store.js';
import { generateWorkout, estimatePlan, replaceInPlan, buildItem, mkSet, justPlan, limitedIds, warmupFor, cooldownFor, gymEquipSet, finishPlan, fitToDuration, addExtra, alternatives, keyEquipment } from './engine/generator.js';
import { fitRemaining, pendingSec, resizePlan } from './engine/adjust.js';
import { activeMs, doneSets, isDrop, isMain, isOpen, openSets, workingSets } from './engine/work.js';
import { getExercise, isTimed } from './data/exercises.js';
import { syncWeek } from './engine/weekly.js';
import { sessionStats, compareWithPrevious } from './engine/volume.js';
import { estimateSession } from './engine/calories.js';
import { detectPRs, dropWeight, recommend, targetFor, e1rm, exerciseHistory } from './engine/progression.js';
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
// Equipment marked as not available counts for this plan or workout only, never for the gym itself.
export const planCtx = plan => ctx({ profile: profileFor(plan), plan, excludeEquip: [...new Set([...(plan?.avoid || []), ...(plan?.unavailable || [])])] });

export function generate(opts) {
  const s = S(), profile = withLimits(s.profile, opts.protect);
  if (opts.category === 'ai' && !opts.muscles?.length && !opts.excludeEquip?.length) {
    const jp = justPlan(ctx({ profile }));
    if (jp.prog) return programme(jp.prog, opts.minutes, opts.protect, true);
  }
  const plan = generateWorkout({ ...ctx({ profile }), cooldownOn: opts.cooldownOn ?? s.settings.cooldown ?? undefined, ...opts });
  if (opts.protect) plan.protect = opts.protect;
  if (opts.excludeEquip?.length) plan.avoid = [...opts.excludeEquip];
  store.update(st => { st.draft = plan; });
  return plan;
}
// `exact` fits the programme session to the minutes the person asked for; otherwise the 30 or 60 minute version is kept as written.
export function programme(day, minutes, protect, exact = false) {
  const plan = buildProgrammePlan(day, versionFor(minutes), ctx({ profile: withLimits(S().profile, protect) }));
  if (protect) plan.protect = protect;
  if (exact && minutes && plan.exercises.length) { plan.minutes = minutes; plan.exact = true; fitToDuration(plan, S().customExercises, profileFor(plan)); finishPlan(plan, planCtx(plan)); }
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

export function adjustDuration(plan, minutes) { return resizePlan(plan, minutes, planCtx(plan)); }
// Optional cardio, mobility or accessory work for a plan that is shorter than asked.
export function addExtraTo(kind) { let ok = false; store.update(st => { ok = !!st.draft && addExtra(st.draft, kind, planCtx(st.draft)); }); return ok; }

// ---- sessions ----
function toSession(plan) {
  const p = deepClone(plan);
  p.exercises.forEach(it => { delete it.cut; delete it.cutAll; delete it.replacedBy; it.sets.forEach(s => { delete s.typed; s.done = false; s.reps = ''; s.rpe = ''; s.rir = ''; }); });
  return { ...p, id: uid('ses'), planId: plan.id, plannedMin: Math.round(plan.estimate?.totalMin || plan.minutes || 0) || null, actual: { warmup: null, cooldown: null }, pauses: [], startedAt: Date.now(), pausedMs: 0, pausedAt: null, endedAt: null, cur: 0, rest: null, lastDoneAt: null };
}
/**
 * The only way a workout starts. While another one is running it does nothing and says so, so nothing can be overwritten;
 * js/ui/start.js then asks the person what to do. Returns { status: 'started' | 'blocked' | 'empty', session }.
 */
export function start(plan) {
  const running = S().active; if (running) return { status: 'blocked', session: running };
  if (!plan?.exercises?.some(i => !i.skipped && i.sets?.length)) return { status: 'empty', session: null };
  store.update(st => { st.active = toSession(plan); if (st.draft?.id === plan.id) st.draft = null; }, { immediate: true });
  return { status: 'started', session: S().active };
}
export const startFromDraft = () => start(S().draft).session;
export const startPlan = plan => { const r = start(plan); return r.status === 'started' ? r.session : null; };
// Warm-up and stretches for an older plan, following today's limitations.
export function refreshWarmup(plan) {
  const { profile, gym } = planCtx(plan);
  plan.warmup = warmupFor(plan.minutes || 45, plan.muscles || [], gymEquipSet(gym), profile);
  plan.cooldown = cooldownFor(plan.muscles || [], profile, plan.minutes);
  return plan;
}
export function repeatSession(h) {
  // Rebuild with fresh recommendations from latest history.
  const c = ctx();
  const plan = { ...deepClone(h), id: uid('plan'), createdAt: Date.now() };
  const kept = h.exercises.filter(i => !(i.skipped && !doneSets(i).length) && !i.replacedBy);
  plan.exercises = (kept.length ? kept : h.exercises).map(old => {
    const e = getExercise(old.exId, c.custom); if (!e) return null;
    const it = buildItem(e, c.profile, c.history, false, ['Repeated from a previous workout'], old.target);
    if (old.repMin && old.repMax) { it.repMin = old.repMin; it.repMax = old.repMax; if (!it.ownRest) it.rest = it.restBase = old.rest ?? it.rest; it.rec = recommend(e, it.repMin, it.repMax, c.history, c.profile); }
    const n = old.sets.filter(isMain).length + (old.cut || []).filter(isMain).length || it.sets.length;
    it.sets = Array.from({ length: n }, (_, k) => mkSet(k + 1, it.rec.weight, targetFor(it.rec, k, it.repMax)));
    it.supersetId = old.supersetId; it.dropSet = old.dropSet || old.sets.some(x => x.done && isDrop(x));
    return it;
  }).filter(Boolean);
  delete plan.startedAt; delete plan.endedAt; delete plan.summary; delete plan.wearable; delete plan.pausedMs; delete plan.lastDoneAt; for (const k of ['pausedAt', 'pausedAtLast', 'pauses', 'actual', 'plannedMin', 'planId', 'bodyweight', 'unavailable', 'shortfall', 'rest', 'cur']) delete plan[k];
  return recalc(refreshWarmup(plan));
}

export function mutateActive(fn, immediate = true) { if (!S().active) return; store.update(st => { if (st.active) fn(st.active, st); }, { immediate }); }

export function completeSet(itemUid, idx, vals = {}) {
  let restInfo = null;
  mutateActive(a => {
    const it = a.exercises.find(i => i.uid === itemUid); if (!it) return;
    const set = it.sets[idx]; if (!set || set.done) return; // a second tap on the same set changes nothing
    if (a.pausedAt) resume(a);
    const e = getExercise(it.exId, S().customExercises);
    Object.assign(set, vals); delete set.typed;
    if (set.reps === '' || set.reps == null) set.reps = set.targetReps;
    const now = Date.now();
    set.done = true; set.completedAt = now;
    set.duration = Math.round(setWorkSec(set, e));
    // Time since the previous set, without pauses and without this set itself. A long gap is not rest.
    const gap = a.lastDoneAt ? now - a.lastDoneAt - pausedSince(a, a.lastDoneAt) : 0;
    if (a.lastDoneAt && gap < 15 * 60000) set.restTaken = Math.max(0, Math.round(gap / 1000 - set.duration));
    a.lastDoneAt = now;
    // Planned in advance: the drop comes by itself after the last set.
    if (it.dropSet && set.type !== 'warmup' && !it.sets.some(s => !s.done || isDrop(s)) && canDrop(e)) insertDrop(it, idx, e);
    // A drop follows at once, so there is no rest and no walk to the next exercise.
    const drop = it.sets[idx + 1]; if (drop && isDrop(drop) && !drop.done) { a.cur = a.exercises.indexOf(it); a.rest = null; return; }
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
// ---- drop sets ---- stored as sets of type "drop", right after the set they belong to.
export const canDrop = e => !!e && !isTimed(e) && e.load !== 'cardio';
export function dropAfter(it, k, e) {
  const from = it.sets[k]; return mkSet(k + 2, dropWeight(e, from?.weight, S().profile), Math.max(1, Math.min(+from?.reps || it.repMin || 8, it.repMin || 8)), 'drop');
}
function insertDrop(it, k, e) { it.sets.splice(k + 1, 0, dropAfter(it, k, e)); it.sets.forEach((s, i) => { s.n = i + 1; }); }
// The set a drop can be added to: the last one finished, of this exercise or of the whole workout.
export const dropTarget = (a, itemUid = null) => droppable(lastDone(a, itemUid));
// The set finished last, of this exercise or of the whole workout: { it, s, k }.
export function lastDone(a, itemUid = null) {
  let best = null;
  for (const it of a?.exercises || []) if (!itemUid || it.uid === itemUid) it.sets.forEach((s, k) => { if (s.done && (!best || (s.completedAt || 0) >= (best.s.completedAt || 0))) best = { it, s, k }; });
  return best;
}
export function droppable(t) {
  if (!t?.s?.done || t.s.type === 'warmup' || t.it.skipped || !canDrop(getExercise(t.it.exId, S().customExercises))) return null;
  const next = t.it.sets[t.k + 1]; return next && isDrop(next) && !next.done ? null : t;
}
// After the last finished set, or after the finished set `k`.
export function addDrop(itemUid, k = null) {
  let ok = false;
  mutateActive(a => {
    const it = a.exercises.find(i => i.uid === itemUid), t = k == null ? dropTarget(a, itemUid) : it && droppable({ it, s: it.sets[k], k }); if (!t) return;
    insertDrop(t.it, t.k, getExercise(t.it.exId, S().customExercises)); a.cur = a.exercises.indexOf(t.it); a.rest = null; ok = true;
  });
  return ok;
}
export function cancelDrop(itemUid, k) {
  mutateActive(a => { const it = a.exercises.find(i => i.uid === itemUid), s = it?.sets[k]; if (!s || s.done || !isDrop(s)) return; it.sets.splice(k, 1); it.sets.forEach((x, i) => { x.n = i + 1; }); });
}
const syncLastDone = a => { a.lastDoneAt = lastDone(a)?.s.completedAt || null; };
// A finished set becomes one to do again, with its numbers still filled in.
function reopen(a, { it, s, k }) {
  s.done = false; delete s.completedAt; delete s.restTaken; delete s.duration;
  // A drop that was waiting for this set goes away with it.
  if (!isDrop(s)) while (it.sets[k + 1] && isDrop(it.sets[k + 1]) && !it.sets[k + 1].done) it.sets.splice(k + 1, 1);
  it.sets.forEach((x, i) => { x.n = i + 1; });
  if (it.skipped && !it.cutAll) it.skipped = false;
  a.cur = a.exercises.indexOf(it); a.rest = null; syncLastDone(a);
}
export function undoLastSet() {
  let undone = null;
  mutateActive(a => { const t = lastDone(a); if (t) { reopen(a, t); undone = t; } });
  return undone;
}
// ---- correcting a finished set during the workout ----
const doneAt = (a, itemUid, k) => { const it = a.exercises.find(i => i.uid === itemUid), s = it?.sets[k]; return s?.done ? { it, s, k } : null; };
export function reopenSet(itemUid, k) { let ok = false; mutateActive(a => { const t = doneAt(a, itemUid, k); if (t) { reopen(a, t); ok = true; } }); return ok; }
export function editDoneSet(itemUid, k, vals) {
  mutateActive(a => {
    const t = doneAt(a, itemUid, k); if (!t) return; const { it, s } = t, old = s.weight, type = s.type, e = getExercise(it.exId, S().customExercises);
    Object.assign(s, vals); s.duration = Math.round(setWorkSec(s, e));
    if (s.weight === old) return;
    // The wrong weight was carried to the sets still to do, so the right one is too.
    it.sets.forEach((x, j) => { if (j > k && !x.done && !isDrop(x) && x.type === type && x.weight === old) x.weight = s.weight; });
    const d = it.sets[k + 1]; if (d && isDrop(d) && !d.done) d.weight = dropWeight(e, s.weight, S().profile);
  });
}
// Takes out a drop that was never done. Returns a function that puts it back.
export function removeDoneDrop(itemUid, k) {
  let gone = null;
  const renumber = (a, it) => { it.sets.forEach((x, i) => { x.n = i + 1; }); syncLastDone(a); };
  mutateActive(a => { const t = doneAt(a, itemUid, k); if (!t || !isDrop(t.s) || t.it.sets.length < 2) return; gone = deepClone(t.s); t.it.sets.splice(k, 1); renumber(a, t.it); });
  return gone && (() => mutateActive(a => { const it = a.exercises.find(i => i.uid === itemUid); if (it) { it.sets.splice(k, 0, gone); renumber(a, it); } }));
}
// Paused time after a moment, from the logged pauses.
const pausedSince = (a, t) => (a.pauses || []).reduce((n, [from, to]) => n + Math.max(0, to - Math.max(from, t)), 0);
function resume(a, now = Date.now()) {
  const ms = Math.max(0, now - a.pausedAt); a.pausedMs = (a.pausedMs || 0) + ms;
  (a.pauses ||= []).push([a.pausedAt, now]); if (a.rest) a.rest.endsAt += ms; a.pausedAt = null;
}
// ---- rest timer ---- { endsAt, total, held? }. `held` = milliseconds left while only the timer is paused.
export const restLeftMs = (a, now = Date.now()) => !a?.rest ? 0 : a.rest.held ?? a.rest.endsAt - (a.pausedAt || now);
export function toggleRestHold() {
  mutateActive(a => {
    if (!a.rest) return; const now = a.pausedAt || Date.now();
    if (a.rest.held != null) { a.rest.endsAt = now + a.rest.held; delete a.rest.held; } else a.rest.held = Math.max(0, a.rest.endsAt - now);
  });
}
export function adjustRest(sec) {
  mutateActive(a => { if (!a.rest) return; const ms = sec * 1000; if (a.rest.held != null) a.rest.held = Math.max(0, a.rest.held + ms); else a.rest.endsAt += ms; a.rest.total = Math.max(1, a.rest.total + sec); });
}
// Rest after an exercise: for this workout, or remembered for every next time (seconds; 0 forgets it).
export function setRestFor(itemUid, sec, remember) {
  const v = Math.max(15, Math.min(600, Math.round(sec) || 90));
  mutateActive((a, st) => { const it = a.exercises.find(i => i.uid === itemUid); if (!it) return; it.rest = it.restBase = v; it.ownRest = true; if (remember) st.profile.restFor[it.exId] = v; else delete st.profile.restFor[it.exId]; recalc(a); });
}
// The set that "copy" takes over: the last finished one of this exercise, else the same set last time.
export function copySource(it, k) {
  if (isDrop(it.sets[k])) return null; // its weight is already worked out from the set before
  const mine = it.sets.slice(0, k).filter(s => s.done && isMain(s)).at(-1); if (mine) return { weight: mine.weight, reps: mine.reps, today: true };
  const n = it.sets.slice(0, k).filter(isMain).length, l = it.rec?.prev?.sets || [], p = l[Math.min(n, l.length - 1)];
  return p && it.sets[k]?.type !== 'warmup' ? { weight: p.weight, reps: p.reps, today: false } : null;
}
export function togglePause() { mutateActive(a => { if (a.pausedAt) resume(a); else a.pausedAt = Date.now(); }); }
export const elapsedMs = activeMs;
export const remainingSec = a => pendingSec(a, S().customExercises);

// Warm-up and cooldown as really done, in minutes: 0 = skipped, null = not said.
export function setActual(kind, minutes) { mutateActive(a => { (a.actual ||= {})[kind] = minutes == null || isNaN(minutes) ? null : Math.max(0, Math.min(120, +minutes)); }); }

// "I have X minutes left": only sets that are not done yet can change.
let beforeFit = null;
export function timeLeft(minutes) {
  const a = S().active; if (!a) return null;
  beforeFit = { id: a.id, last: a.lastDoneAt, copy: deepClone(a) };
  let rep; mutateActive(x => { rep = fitRemaining(x, minutes, planCtx(x)); recalc(x); });
  return rep;
}
export function undoTimeLeft() {
  const a = S().active, b = beforeFit; beforeFit = null;
  if (!a || !b || b.id !== a.id || b.last !== a.lastDoneAt) return false; // sets were logged since, so leave everything as it is
  mutateActive(x => { x.exercises = b.copy.exercises; x.cur = b.copy.cur; x.minutes = b.copy.minutes; x.cooldownOn = b.copy.cooldownOn; }); return true;
}

// Equipment that is missing for this workout only.
export function markUnavailable(plan, exId) { const e = getExercise(exId, S().customExercises); if (e) plan.unavailable = [...new Set([...(plan.unavailable || []), ...keyEquipment(e)])]; }
export function usesUnavailable(plan) {
  const no = new Set(plan?.unavailable || []); if (!no.size) return [];
  return plan.exercises.filter(i => isOpen(i) && getExercise(i.exId, S().customExercises)?.equip.some(g => g.every(o => no.has(o))));
}
export function swapUnavailable(plan) {
  let n = 0; for (const it of usesUnavailable(plan)) { const alt = alternatives(it.exId, 'equipment', planCtx(plan))[0]; if (alt) { replaceInPlan(plan, it.uid, alt.ex.id, planCtx(plan)); n++; } }
  return n;
}

export function replaceActive(itemUid, newExId, remember, reason) {
  mutateActive(a => {
    const old = a.exercises.find(i => i.uid === itemUid);
    replaceInPlan(a, itemUid, newExId, planCtx(a));
    a.cur = Math.max(0, a.exercises.findIndex(i => i.exId === newExId && isOpen(i)));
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
export function likelyEnd(a, now = Date.now()) { return a?.lastDoneAt && (a.pausedAt || now) - a.lastDoneAt > IDLE_MS ? a.lastDoneAt + 60000 : null; }
export function finish(extra = {}, endAt = null) {
  const s = S(); if (!s.active || !doneCount(s.active)) return null; // also what a second tap on Finish gets
  const a = deepClone(s.active), now = Date.now();
  if (endAt) { // it was left open: end after the last set, plus the cooldown the person says they did
    endAt = Math.min(now, endAt + (+(extra.actual ?? a.actual)?.cooldown || 0) * 60000);
    a.pausedMs = a.pauses ? Math.max(0, (a.pausedMs || 0) - pausedSince(a, endAt)) : a.pausedAtLast ?? a.pausedMs ?? 0; delete a.pausedAtLast;
  } else if (a.pausedAt) resume(a, now);
  a.pausedAt = null; a.endedAt = Math.max(a.startedAt, endAt || now); a.rest = null;
  a.exercises.forEach(it => it.sets.forEach(x => { delete x.typed; }));
  Object.assign(a, extra); delete a.protect; delete a.unavailable; delete a.shortfall;
  a.bodyweight = s.profile.weight;
  a.summary = buildSummary(a, s.history);
  store.update(st => {
    if (!st.history.some(h => h.id === a.id)) st.history.push(a);
    st.active = null;
    st.lastSummaryId = a.id;
    if (st.weekPlan) syncWeek(st.weekPlan, st.history, localDate(), st.customExercises);
  }, { immediate: true });
  return a;
}
export function discardActive() { store.update(st => { st.active = null; }, { immediate: true }); }

// Body weight at the time: saved with the workout since 1.6, else the closest earlier entry in the weight log.
export function weightAt(sess) {
  if (sess.bodyweight) return sess.bodyweight;
  const day = localDate(new Date(sess.endedAt || Date.now())), log = S().bodyweightLog.filter(b => b.kg).sort((a, b) => a.date < b.date ? -1 : 1);
  return (log.filter(b => b.date <= day).pop() || log[0])?.kg || S().profile.weight;
}
export function calories(sess, x = {}) {
  const s = S(); return estimateSession(sess, { weightKg: weightAt(sess), custom: s.customExercises, intensity: s.profile.intensity, profile: s.profile, history: x.strength ? null : s.history, ...x });
}
const SUMMARY = 3; // raise when the maths behind a summary changes; older ones are then worked out again from the logged sets
export function summaryOf(h) {
  if (h.summary?.v !== SUMMARY) h.summary = buildSummary(h, S().history.filter(x => x.id !== h.id && x.endedAt < h.endedAt));
  return h.summary;
}
export function buildSummary(sess, historyBefore) {
  const s = S();
  const bw = weightAt(sess);
  const custom = s.customExercises;
  const stats = sessionStats(sess, custom, bw);
  const cal = calories(sess, { history: historyBefore });
  const prs = detectPRs(sess, historyBefore, custom, bw);
  const cmp = compareWithPrevious(sess, historyBefore, custom, bw);
  const all = historyBefore.concat([sess]);
  const rec = recoveryMap(all, { custom, now: sess.endedAt });
  const improved = [], declined = [];
  for (const c of cmp) {
    if (c.prev == null) continue;
    const assisted = getExercise(c.exId, custom)?.load === 'abw'; // logged weight is assistance
    const curE = assisted ? 0 : bestE1rm(sess, c.exId), prevE = assisted ? 0 : bestE1rmHist(c.exId, historyBefore);
    c.e1Delta = prevE > 0 && curE > 0 ? (curE - prevE) / prevE : null;
    if ((c.delta ?? 0) > 0.03 || curE > prevE * 1.01) improved.push(c.name);
    else if ((c.delta ?? 0) < -0.1 && (assisted || curE < prevE * 0.97)) declined.push(c.name);
  }
  const next = sess.exercises.filter((it, i, l) => workingSets(it).length && l.findIndex(o => o.exId === it.exId && workingSets(o).length) === i).map(it => {
    const e = getExercise(it.exId, custom); if (!e) return null;
    const r = recommend(e, it.repMin, it.repMax, all, s.profile, { now: sess.endedAt });
    return { name: e.name, action: r.action, weight: r.weight, suggested: r.suggestedWeight, reason: r.reason };
  }).filter(Boolean);
  const wk = weeklySets(all, custom, sess.endedAt);
  const volRecs = [];
  for (const m of sess.muscles || []) {
    const n = Math.round(wk[m] || 0);
    if (m === 'cardio' || (m === 'calves' && limitedIds(s.profile).has('standing_calf'))) continue;
    if (n < 8) volRecs.push({ m, n, msg: 'below' });
    else if (n > 20) volRecs.push({ m, n, msg: 'above' });
  }
  const nextWorkout = justPlan({ profile: s.profile, history: all, custom, recoveryInputs: s.recoveryInputs, weekPlan: s.weekPlan, now: sess.endedAt });
  const avgInt = cal.intensity;
  return { v: SUMMARY, stats, calories: cal, prs, compare: cmp, improved, declined, next, volRecs, nextWorkout: { name: nextWorkout.name, why: nextWorkout.why, category: nextWorkout.category }, recovery: rec, avgIntensity: avgInt };
}
function bestE1rm(sess, exId) { return Math.max(0, ...sess.exercises.filter(i => i.exId === exId).flatMap(i => i.sets.filter(s => s.done && s.type !== 'warmup')).map(s => e1rm(s.weight, s.reps))); }
function bestE1rmHist(exId, hist) { const h = exerciseHistory(exId, hist)[0]; return h ? Math.max(0, ...h.sets.map(s => e1rm(s.weight, s.reps))) : 0; }

// A change in the past can change records and comparisons after it, so later summaries are worked out again when opened.
const staleAfter = (st, t) => { st.history = st.history.map(h => { if (h.endedAt < t || !h.summary) return h; const { summary, ...rest } = h; return rest; }); };
export function saveEditedHistory(sess) {
  store.update(st => {
    const i = st.history.findIndex(h => h.id === sess.id); if (i < 0) return;
    sess.exercises.forEach(it => { const e = getExercise(it.exId, st.customExercises); it.sets.forEach(x => { if (e && x.done) x.duration = Math.round(setWorkSec(x, e)); }); });
    staleAfter(st, Math.min(st.history[i].endedAt, sess.endedAt));
    delete sess.summary; st.history[i] = sess;
    summaryOf(sess);
  }, { immediate: true });
}
export function deleteHistory(id) {
  store.update(st => { const h = st.history.find(x => x.id === id); if (!h) return; st.history = st.history.filter(x => x.id !== id); staleAfter(st, h.endedAt); if (st.lastSummaryId === id) st.lastSummaryId = null; }, { immediate: true });
}
