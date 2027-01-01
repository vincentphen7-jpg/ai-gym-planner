// Turns the fixed programme into a normal plan the rest of the app understands. Pure.
import { CARDIO, DAYS, DEFAULT_PROGRAMME, PROGRAMMES, programmeOfDay } from '../data/programme.js';
import { getExercise, canDo } from '../data/exercises.js';
import { CATEGORIES, STAPLES, eligible, fam, alternatives, buildItem, estimatePlan, gymEquipSet, limitedIds, mkSet, prescription, rampSets, warmupFor, cooldownFor } from './generator.js';
import { softLimited } from './limits.js';
import { recommend, targetFor } from './progression.js';
import { startOfWeek, uid, DAY_MS } from './util.js';

const doneProg = (history, id) => history.filter(h => h.endedAt && PROGRAMMES[id].days[h.prog]).sort((a, b) => a.endedAt - b.endedAt);

// Week 1 is the week of the first session of that programme.
export function programmeWeek(history, now = Date.now(), id = DEFAULT_PROGRAMME) {
  const first = doneProg(history, id)[0];
  if (!first) return 1;
  return Math.max(1, Math.round((startOfWeek(new Date(now)) - startOfWeek(new Date(first.endedAt))) / (7 * DAY_MS)) + 1);
}

// "Missed a day? Just do the next session on your list."
export function nextProgrammeDay(history, id = DEFAULT_PROGRAMME) {
  const { order } = PROGRAMMES[id], last = doneProg(history, id).filter(h => order.includes(h.prog)).pop();
  return last ? order[(order.indexOf(last.prog) + 1) % order.length] : order[0];
}

/** The programme that suits this profile and gym best: what the gym has comes first, then the goal, then the days a week. */
export function suggestProgramme(profile, gym) {
  const equip = gymEquipSet(gym), days = parseInt(profile.freq) || 4;
  const fits = id => { const l = Object.values(PROGRAMMES[id].days).flatMap(d => d.short); return l.filter(i => canDo(getExercise(i.id), equip)).length / l.length; };
  if (profile.goal === 'strength' && profile.experience !== 'beginner' && fits('strength') > 0.6) return 'strength';
  if (profile.goal === 'fat_loss' && days >= 3 && fits('fat_loss') >= 0.6) return 'fat_loss';
  const id = days === 4 && ['muscle', 'recomp'].includes(profile.goal) ? 'growth' : days <= 2 ? 'busy' : days === 3 ? 'full_body' : days === 4 ? 'upper_lower' : 'five_day';
  return fits(id) < 0.6 && fits('dumbbell') > fits(id) ? 'dumbbell' : id;
}

export const versionFor = minutes => (minutes >= 45 ? 60 : 30);

export function buildProgrammePlan(day, version, ctx) {
  const d = DAYS[day], progId = programmeOfDay(day);
  const { profile, gym, history = [], custom = [], now = Date.now() } = ctx;
  const equip = gymEquipSet(gym), avoid = limitedIds(profile, custom), disliked = new Set(profile.disliked || []);
  const week = programmeWeek(history, now, progId), easy = week <= 2;
  const usable = id => { const e = getExercise(id, custom); return e && canDo(e, equip) && !avoid.has(id) && !disliked.has(id); };
  const notes = [], swaps = [], limitSwaps = [], exercises = [], used = new Set(), groups = {};
  if (easy) notes.push(`Week ${week} of your programme: 2 easy sets per exercise while you learn the movements.`);
  else if (week % 8 === 0) notes.push(`Week ${week}: a good time for a deload. Do about half the sets at the same weights.`);
  const specs = version === 60 ? d.short.concat(d.long) : d.short, fams = new Set();
  const get = id => getExercise(id, custom);
  const take = id => { used.add(id); fams.add(fam(get(id))); return id; };
  const isNew = id => !used.has(id) && !fams.has(fam(get(id)));
  // First what was written for the day, then swaps, so a swap never repeats a movement that is already in the session.
  const picks = specs.map(spec => { const id = [spec.id, ...spec.alt].find(x => usable(x) && isNew(x)); return id ? take(id) : null; });
  specs.forEach((spec, i) => {
    if (picks[i] || get(spec.id).primary.includes('calves')) return;
    const alt = alternatives(spec.id, 'equipment', { ...ctx, plan: { exercises: [...used].map(exId => ({ exId })) } }, 40).map(a => a.ex.id);
    const id = alt.find(isNew) || (avoid.has(spec.id) ? null : [spec.id, ...spec.alt].find(x => usable(x) && !used.has(x)) || alt[0]);
    if (id) picks[i] = take(id);
  });
  const out = specs.filter((spec, i) => !picks[i]);
  const ordered = specs.map((spec, i) => ({ spec, id: picks[i] })).filter(x => x.id);
  // Limitations can empty a day: fill the gaps with other movements for the same half of the body, then core.
  const added = [];
  if (out.some(x => avoid.has(x.id) && !get(x.id).primary.includes('calves'))) {
    const soft = softLimited(profile), pool = eligible(ctx).filter(e => usable(e.id) && (e.pattern.startsWith('core') || !['cardio', 'time'].includes(e.load)));
    const want = [...CATEGORIES[d.category].muscles.filter(m => m !== 'calves'), 'glutes', 'abs', 'core'].filter((m, i, l) => l.indexOf(m) === i && (m !== 'glutes' || d.category === 'lower'));
    const load = m => ordered.filter(x => get(x.id).primary.includes(m)).length;
    while (ordered.length < specs.length) {
      const best = pool.filter(e => isNew(e.id) && e.primary.some(m => want.includes(m))).map(e => {
        const m = e.primary.find(x => want.includes(x));
        return { e, s: -8 * load(m) - want.indexOf(m) * 0.5 - (soft.has(e.id) ? 8 : 0) - e.diff * 3 + (STAPLES.has(e.id) ? 4 : 0) + (e.pattern.startsWith('core') && load('abs') + load('core') > 1 ? -20 : 0) };
      }).sort((x, y) => y.s - x.s)[0];
      if (!best || best.s < -20) break;
      const e = best.e, small = e.mech === 'i';
      ordered.push({ id: take(e.id), spec: { id: e.id, sets: small ? 2 : 3, repMin: null, rest: small ? 60 : 90 } }); added.push(e.name);
    }
    if (added.length) ordered.sort((x, y) => get(x.id).pattern.startsWith('core') - get(y.id).pattern.startsWith('core')); // core last
  }
  for (const spec of out) notes.push(avoid.has(spec.id) ? `${get(spec.id).name} left out because of the limitation in your profile.` : `${get(spec.id).name} left out: nothing suitable at this gym.`);
  if (added.length) notes.push(`Added to keep the session balanced: ${added.join(', ')}.`);
  for (const { spec, id } of ordered) {
    const orig = get(spec.id);
    if (id !== spec.id) (avoid.has(spec.id) ? limitSwaps : swaps).push(`${orig.name} → ${get(id).name}`);
    const e = getExercise(id, custom);
    const it = buildItem(e, profile, history, false, [progId === DEFAULT_PROGRAMME ? 'Part of your Upper/Lower programme' : `Part of your programme: ${PROGRAMMES[progId].name}`], e.primary[0]);
    // A swap may be a different kind of exercise (e.g. timed), so only keep the rep range when units match.
    if (spec.repMin && (e.load === 'time') === (orig.load === 'time') && e.load !== 'cardio') { it.repMin = spec.repMin; it.repMax = spec.repMax; }
    if (!it.ownRest) it.rest = it.restBase = spec.rest;
    it.rec = recommend(e, it.repMin, it.repMax, history, profile, { now });
    const n = easy ? Math.min(2, spec.sets) : spec.sets;
    it.sets = Array.from({ length: n }, (_, k) => mkSet(k + 1, it.rec.weight, targetFor(it.rec, k, it.repMax)));
    if (spec.ss) { groups[spec.ss] = groups[spec.ss] || []; groups[spec.ss].push(it); }
    exercises.push(it);
  }
  if (d.cardio) { // after the weights, so the lifting does not suffer
    const min = d.cardio[version === 60 ? 1 : 0], id = CARDIO.find(x => usable(x) && !used.has(x));
    if (id) exercises.push(Object.assign(buildItem(get(id), profile, history, false, ['Easy cardio after the weights, to burn more without hurting your lifting'], 'cardio'), { repMin: min, repMax: min, rest: 0, restBase: 0, sets: [mkSet(1, '', min)], rpe: [4, 6] }));
    else notes.push(`No suitable cardio machine: walk briskly for ${min} minutes afterwards if you can.`);
  }
  // Still short because little is allowed: one more set each, up to four.
  if (out.length && exercises.length) for (const it of exercises) {
    const plan = { exercises, warmup: { minutes: 5 }, cooldownOn: false };
    if (estimatePlan(plan, custom).totalMin >= version * 0.7 || get(it.exId).load === 'cardio') break;
    const n = it.sets.length; if (n < (easy ? 3 : 4)) it.sets.push(mkSet(n + 1, it.sets[0].weight, it.sets[0].targetReps));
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
