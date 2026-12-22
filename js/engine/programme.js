// Turns the fixed programme into a normal plan the rest of the app understands. Pure.
import { PROGRAMME } from '../data/programme.js';
import { getExercise, canDo } from '../data/exercises.js';
import { CATEGORIES, alternatives, buildItem, estimatePlan, gymEquipSet, limitedIds, mkSet, prescription, rampSets, warmupFor, cooldownFor } from './generator.js';
import { recommend } from './progression.js';
import { startOfWeek, uid, DAY_MS } from './util.js';

const doneProg = history => history.filter(h => h.endedAt && PROGRAMME.days[h.prog]).sort((a, b) => a.endedAt - b.endedAt);

// Week 1 is the week of the first programme session.
export function programmeWeek(history, now = Date.now()) {
  const first = doneProg(history)[0];
  if (!first) return 1;
  return Math.max(1, Math.round((startOfWeek(new Date(now)) - startOfWeek(new Date(first.endedAt))) / (7 * DAY_MS)) + 1);
}

// "Missed a day? Just do the next session on your list."
export function nextProgrammeDay(history) {
  const last = doneProg(history).filter(h => PROGRAMME.order.includes(h.prog)).pop();
  if (!last) return PROGRAMME.order[0];
  return PROGRAMME.order[(PROGRAMME.order.indexOf(last.prog) + 1) % PROGRAMME.order.length];
}

export const versionFor = minutes => (minutes >= 45 ? 60 : 30);

export function buildProgrammePlan(day, version, ctx) {
  const d = PROGRAMME.days[day];
  const { profile, gym, history = [], custom = [], now = Date.now() } = ctx;
  const equip = gymEquipSet(gym), avoid = limitedIds(profile, custom), disliked = new Set(profile.disliked || []);
  const week = programmeWeek(history, now), easy = week <= 2;
  const usable = id => { const e = getExercise(id, custom); return e && canDo(e, equip) && !avoid.has(id) && !disliked.has(id); };
  const notes = [], swaps = [], limitSwaps = [], exercises = [], used = new Set(), groups = {};
  if (easy) notes.push(`Week ${week} of your programme: 2 easy sets per exercise while you learn the movements.`);
  else if (week % 8 === 0) notes.push(`Week ${week}: a good time for a deload. Do about half the sets at the same weights.`);
  for (const spec of version === 60 ? d.short.concat(d.long) : d.short) {
    const orig = getExercise(spec.id, custom);
    let id = [spec.id, ...spec.alt].find(x => usable(x) && !used.has(x));
    const isCalf = orig.primary.includes('calves');
    if (!id && !isCalf) id = alternatives(spec.id, 'equipment', { ...ctx, plan: { exercises: [...used].map(exId => ({ exId })) } }, 1)[0]?.ex.id;
    if (!id) { notes.push(avoid.has(spec.id) ? `${orig.name} left out because of the limitation in your profile.` : `${orig.name} left out: nothing suitable at this gym.`); continue; }
    if (id !== spec.id) (avoid.has(spec.id) ? limitSwaps : swaps).push(`${orig.name} → ${getExercise(id, custom).name}`);
    used.add(id);
    const e = getExercise(id, custom);
    const it = buildItem(e, profile, history, false, ['Part of your Upper/Lower programme'], e.primary[0]);
    // A swap may be a different kind of exercise (e.g. timed), so only keep the rep range when units match.
    if ((e.load === 'time') === (orig.load === 'time') && e.load !== 'cardio') { it.repMin = spec.repMin; it.repMax = spec.repMax; }
    it.rest = spec.rest;
    it.rec = recommend(e, it.repMin, it.repMax, history, profile);
    const n = easy ? Math.min(2, spec.sets) : spec.sets;
    it.sets = Array.from({ length: n }, (_, k) => mkSet(k + 1, it.rec.weight, it.rec.targetReps || it.repMax));
    if (spec.ss) { groups[spec.ss] = groups[spec.ss] || []; groups[spec.ss].push(it); }
    exercises.push(it);
  }
  if (limitSwaps.length) notes.push(`Swapped because of your limitation: ${limitSwaps.join(', ')}.`);
  if (!exercises.length) notes.push('No exercise fits these muscles with this gym and your limitations. Pick other muscles or another gym.');
  if (swaps.length) notes.push(`Adjusted to this gym: ${swaps.join(', ')}.`);
  Object.values(groups).filter(g => g.length === 2).forEach(g => { const id = uid('ss'); g.forEach(it => { it.supersetId = id; }); });
  const first = exercises[0], fe = first && getExercise(first.exId, custom);
  if (first && +first.sets[0].weight > 0 && fe.load !== 'abw') first.sets = rampSets(+first.sets[0].weight, fe.load).concat(first.sets).map((s, i) => ({ ...s, n: i + 1 }));
  const muscles = CATEGORIES[d.category].muscles.filter(m => m !== 'calves' || exercises.some(i => getExercise(i.exId, custom).primary.includes('calves')));
  const plan = {
    id: uid('plan'), name: d.name, category: d.category, prog: day, version, muscles, gymId: gym?.id, createdAt: now, minutes: version,
    warmup: warmupFor(30, muscles, equip, profile), cooldown: cooldownFor(muscles, profile), cooldownOn: false, exercises, notes,
  };
  plan.estimate = estimatePlan(plan, custom);
  return plan;
}
