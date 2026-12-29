// Fit a plan, or what is left of a running workout, to a new amount of time. Pure.
import { getExercise, isCardio } from '../data/exercises.js';
import { capsFor, cooldownFor, eligible, gymEquipSet, warmupFor, fam, finishPlan, fitToDuration, generateWorkout, mkSet, setSeconds, transitionSeconds } from './generator.js';
import { clamp } from './util.js';
import { activeMs, doneSets, isDrop, isMain, isOpen, openSets } from './work.js';

const workOpen = it => openSets(it).filter(isMain);
const renumber = it => it.sets.forEach((s, i) => { s.n = i + 1; });

// Seconds still to go: only sets that are not done, with their rest and the walk to the next station.
export function pendingSec(a, custom = [], now = Date.now()) {
  let t = 0; const paired = new Set();
  for (const it of a.exercises) {
    const ex = getExercise(it.exId, custom), open = openSets(it); if (!ex || !open.length) continue;
    const started = doneSets(it).length > 0, second = it.supersetId && paired.has(it.supersetId);
    if (it.supersetId) paired.add(it.supersetId);
    open.forEach((s, i) => { t += setSeconds(ex, +s.targetReps || it.repMax) + (isDrop(s) ? 10 : i || started ? second ? 15 : s.type === 'warmup' ? 60 : it.rest || 0 : 0); });
    if (!started) t += second ? 30 : transitionSeconds(ex);
    if (it.dropSet && !it.sets.some(isDrop)) t += setSeconds(ex, it.repMax) + 15;
  }
  if (a.cooldownOn && a.actual?.cooldown == null) t += (a.cooldown?.minutes || 0) * 60;
  if (a.startedAt && a.actual?.warmup == null && !a.exercises.some(i => doneSets(i).length)) t += Math.max(0, (a.warmup?.minutes || 0) * 60 - activeMs(a, now) / 1000);
  return t;
}

// New exercises for the same muscles that do not repeat a movement already in the plan.
function moreExercises(plan, ctx, minutes) {
  const have = plan.exercises.map(i => getExercise(i.exId, ctx.custom)).filter(Boolean), fams = new Set(have.map(fam));
  if (plan.category === 'cardio' || !eligible(ctx).length) return [];
  const muscles = plan.muscles.filter(m => m !== 'cardio'); if (!muscles.length) return [];
  const p = generateWorkout({ ...ctx, minutes: clamp(Math.round(minutes) + 8, 15, 120), muscles, category: 'custom', cooldownOn: false, excludeIds: have.map(e => e.id), seed: 7 });
  return p.exercises.filter(i => { const e = getExercise(i.exId, ctx.custom); return !isCardio(e) && !fams.has(fam(e)); }).map(i => { i.sets = i.sets.filter(s => s.type !== 'warmup'); renumber(i); return i; });
}
const setsOf = (a, custom, m) => a.exercises.reduce((n, i) => n + (getExercise(i.exId, custom)?.primary.includes(m) ? doneSets(i).concat(openSets(i)).filter(isMain).length : 0), 0);
function room(a, it, ex, ctx) {
  const c = capsFor(ctx.profile), total = a.exercises.reduce((n, i) => n + doneSets(i).concat(openSets(i)).filter(isMain).length, 0);
  return total < c.total && ex.primary.every(m => setsOf(a, ctx.custom, m) < c.muscle(m));
}

// A plan that has not started: keep every exercise and edit where the time allows.
export function resizePlan(plan, minutes, ctx) {
  plan.minutes = minutes; delete plan.shortfall;
  if (!plan.prog) {
    const before = plan.mobility || 0, wm = warmupFor(minutes, plan.muscles, gymEquipSet(ctx.gym), ctx.profile), cd = cooldownFor(plan.muscles, ctx.profile, minutes);
    plan.warmup = wm; if (!before) plan.cooldown = cd;
  }
  fitToDuration(plan, ctx.custom, ctx.profile); finishPlan(plan, ctx);
  if (plan.shortfall && plan.exercises.length) {
    for (const it of moreExercises(plan, ctx, minutes - plan.estimate.totalMin)) {
      if (plan.estimate.totalMin > minutes * 0.95) break;
      const ex = getExercise(it.exId, ctx.custom); if (!room(plan, it, ex, ctx)) continue;
      plan.exercises.push(it); finishPlan(plan, ctx);
      if (plan.estimate.totalMin > minutes * 1.05) { plan.exercises.pop(); finishPlan(plan, ctx); }
    }
    fitToDuration(plan, ctx.custom, ctx.profile); finishPlan(plan, ctx);
  }
  return plan;
}

/**
 * Running workout: fit only what is left into `minutes`. Sets already done are never touched.
 * Less time: shorter rests, fewer sets, then later exercises are set aside. They are kept on the exercise
 * (`cut`, `cutAll`) and come back first when there is more time.
 */
export function fitRemaining(a, minutes, ctx, now = Date.now()) {
  const custom = ctx.custom || [], target = Math.max(1, minutes) * 60, ex = it => getExercise(it.exId, custom);
  const sec = () => pendingSec(a, custom, now), open = () => a.exercises.filter(isOpen), before = sec();
  const report = { before: before / 60, target: minutes, removed: 0, added: 0, restored: 0, skipped: [], extra: [] };
  const cur = a.exercises[a.cur];
  const tune = () => {
    if (ctx.profile?.defaultRest) return;
    const l = open().filter(i => !i.manual && !i.ownRest && i.rest); l.forEach(i => { i.restBase ??= i.rest; i.rest = i.restBase; });
    const at = sec(), off = target - at; if (!l.length || Math.abs(off) < 20) return;
    l.forEach(i => { i.rest = i.restBase * 2; }); const slot = sec() - at;
    const f = slot > 0 ? clamp(1 + off / slot, 0.75, 1.35) : 1;
    l.forEach(i => { i.rest = clamp(Math.round(i.restBase * f / 5) * 5, Math.min(30, i.restBase), 240); });
  };
  const park = it => { const s = openSets(it).at(-1); it.sets.splice(it.sets.indexOf(s), 1); (it.cut = it.cut || []).unshift(s); renumber(it); report.removed++; };
  tune();
  // Bring back what an earlier "less time" put aside.
  for (const it of a.exercises) {
    if (it.cutAll && it.skipped) { it.skipped = false; if (sec() > target * 1.03) it.skipped = true; else { delete it.cutAll; report.restored++; } }
    while (!it.skipped && it.cut?.length) { it.sets.push(it.cut.shift()); if (sec() > target * 1.03) { it.cut.unshift(it.sets.pop()); break; } report.restored++; }
    if (it.cut && !it.cut.length) delete it.cut; renumber(it);
  }
  tune();
  for (let g = 0; g < 200 && sec() > target * 1.03; g++) {
    // From the back; the exercise you are on, and the ones you chose yourself, go last.
    const l = open().reverse().sort((x, y) => (x === cur) - (y === cur) || !!x.manual - !!y.manual), many = i => workOpen(i).length > (doneSets(i).length ? 1 : 2);
    const it = l.find(i => i !== cur && !i.manual && many(i) && ex(i)?.mech === 'i') || l.find(i => i !== cur && !i.manual && many(i)) || l.find(i => i !== cur && many(i));
    const bike = l.find(i => ex(i)?.load === 'cardio' && openSets(i)[0].targetReps > 5);
    if (it) park(it);
    else if (bike) { const s = openSets(bike)[0], over = Math.ceil((sec() - target) / 60); s.targetReps = Math.max(5, s.targetReps - over); }
    else if (l.length > 1) { const x = l[0]; x.skipped = true; x.cutAll = true; report.skipped.push(x.name); if (x.supersetId) a.exercises.forEach(o => { if (o.supersetId === x.supersetId) o.supersetId = null; }); }
    else if (a.cooldownOn && a.actual?.cooldown == null) a.cooldownOn = false;
    else if (l[0] && openSets(l[0]).length > 1) park(l[0]);
    else break;
    tune();
  }
  // More time: another useful set for what is left, then another movement for the same muscles.
  if (sec() < target * 0.95) {
    for (let g = 0, grew = true; grew && g < 4; g++) {
      grew = false;
      for (const it of open()) {
        const e = ex(it), c = capsFor(ctx.profile), n = it.sets.filter(isMain).length;
        if (!e || it.manual || isCardio(e) || n >= (e.mech === 'c' ? c.c : c.i) || !room(a, it, e, ctx) || sec() + setSeconds(e, it.repMax) + it.rest > target * 1.03) continue;
        const last = it.sets.filter(isMain).at(-1); it.sets.push(mkSet(it.sets.length + 1, last?.weight ?? '', last?.targetReps || it.repMax)); report.added++; grew = true;
      }
    }
    if (sec() < target * 0.9) for (const it of moreExercises(a, ctx, (target - sec()) / 60)) {
      if (sec() > target * 0.95) break;
      if (!room(a, it, ex(it), ctx)) continue;
      a.exercises.push(it); while (sec() > target * 1.03 && it.sets.length > 2) it.sets.pop();
      if (sec() > target * 1.03) a.exercises.pop(); else report.extra.push(it.name);
    }
    tune();
  }
  if (!isOpen(a.exercises[a.cur])) { const n = a.exercises.findIndex(isOpen); if (n >= 0) a.cur = n; }
  a.plannedMin ??= a.minutes; a.minutes = Math.round(activeMs(a, now) / 60000 + minutes);
  report.after = sec() / 60; report.short = report.after < minutes * 0.9;
  return report;
}
