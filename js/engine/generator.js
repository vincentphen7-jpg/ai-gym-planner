// Rule-based workout planning engine (pure, no DOM, no network).
import { allExercises, getExercise, canDo, MUSCLE_EXPAND, MUSCLE_SIZE, isCardio, isTimed } from '../data/exercises.js';
import { recommend } from './progression.js';
import { recoveryMap, weeklySets, suggestMuscles } from './recovery.js';
import { uid, clamp, localDate } from './util.js';
import { PROGRAMME } from '../data/programme.js';
import { nextProgrammeDay } from './programme.js';
import { limitedIds, softLimited, hasLimit, legsOut, armsOut, LEG_PARTS } from './limits.js';
export { limitedIds };

export const DURATIONS = [15, 20, 30, 45, 60, 75, 90, 120];

export const CATEGORIES = {
  push: { muscles: ['chest', 'upper_chest', 'front_delts', 'side_delts', 'triceps'], name: 'Push Day' },
  pull: { muscles: ['lats', 'back', 'rear_delts', 'biceps', 'traps'], name: 'Pull Day' },
  legs: { muscles: ['quads', 'hamstrings', 'glutes', 'calves'], name: 'Leg Day' },
  upper: { muscles: ['chest', 'lats', 'back', 'side_delts', 'upper_chest', 'triceps', 'biceps', 'rear_delts'], name: 'Upper Body' },
  lower: { muscles: ['quads', 'hamstrings', 'glutes', 'calves', 'abs'], name: 'Lower Body' },
  full: { muscles: ['quads', 'chest', 'back', 'hamstrings', 'lats', 'side_delts', 'glutes', 'biceps', 'triceps', 'abs'], name: 'Full Body' },
  chest_tri: { muscles: ['chest', 'upper_chest', 'triceps'], name: 'Chest & Triceps' },
  back_bi: { muscles: ['lats', 'back', 'biceps', 'rear_delts'], name: 'Back & Biceps' },
  shoulders_arms: { muscles: ['side_delts', 'front_delts', 'rear_delts', 'biceps', 'triceps'], name: 'Shoulders & Arms' },
  chest_back: { muscles: ['chest', 'lats', 'back', 'upper_chest'], name: 'Chest & Back' },
  cardio: { muscles: ['cardio'], name: 'Cardio' },
  custom: { muscles: [], name: 'Custom Workout' },
  ai: { muscles: [], name: 'AI Recommended Workout' },
};

const REP = {
  muscle: { c: [8, 12], i: [10, 15] }, recomp: { c: [8, 12], i: [10, 15] }, strength: { c: [4, 6], i: [8, 12] },
  fat_loss: { c: [10, 15], i: [12, 15] }, endurance: { c: [15, 20], i: [15, 20] }, general: { c: [8, 12], i: [12, 15] },
};
const REST = {
  muscle: { c: 120, i: 75 }, recomp: { c: 105, i: 60 }, strength: { c: 180, i: 90 },
  fat_loss: { c: 75, i: 45 }, endurance: { c: 60, i: 45 }, general: { c: 90, i: 60 },
};
// Well-established staple lifts get a small preference over niche variations.
export const STAPLES = new Set(['bb_bench', 'db_bench', 'incline_db_bench', 'incline_bb_bench', 'machine_chest_press', 'pec_deck', 'cable_fly', 'lat_pulldown', 'seated_cable_row', 'machine_row', 'db_row', 'chest_supported_db_row', 'pullup', 'assisted_pullup', 'back_squat', 'leg_press', 'hack_squat', 'goblet_squat', 'rdl', 'db_rdl', 'hip_thrust', 'db_hip_thrust', 'lying_leg_curl', 'seated_leg_curl', 'leg_ext', 'db_lateral', 'cable_lateral', 'cable_pushdown', 'rope_pushdown', 'overhead_cable_ext', 'db_curl', 'hammer_curl', 'ez_curl', 'cable_curl', 'ohp', 'seated_db_press', 'machine_shoulder_press', 'face_pull', 'reverse_pec_deck', 'standing_calf', 'seated_calf', 'cable_crunch', 'plank', 'hanging_knee_raise', 'pushup', 'db_shrug', 'overhead_db_ext', 'incline_db_curl', 'glute_bridge', 'dead_bug', 'db_reverse_lunge']);
const RPE = { low: [6, 7], moderate: [7, 8], high: [8, 9] };

export function expandMuscles(list) {
  const out = [];
  for (const m of list) for (const x of (MUSCLE_EXPAND[m] || [m])) if (!out.includes(x)) out.push(x);
  return out;
}

export function prescription(ex, profile, short = false) {
  const goal = profile.goal || 'muscle';
  const mech = ex.mech === 'c' ? 'c' : 'i';
  let [repMin, repMax] = (REP[goal] || REP.muscle)[mech];
  let rest = (REST[goal] || REST.muscle)[mech];
  if (profile.experience === 'beginner' && goal === 'strength') { repMin = 6; repMax = 8; }
  if (short) rest = Math.round(rest * 0.75 / 5) * 5;
  if (ex.primary.some(m => ['abs', 'core', 'calves', 'forearms'].includes(m))) { repMin = Math.max(repMin, 10); repMax = Math.max(repMax, 15); rest = Math.min(rest, 60); }
  if (ex.load === 'time') { repMin = 20; repMax = 45; rest = 45; }
  if (ex.load === 'cardio') { repMin = repMax = 10; rest = 0; }
  if (profile.defaultRest) rest = profile.defaultRest;
  const base = { beginner: { c: 3, i: 2 }, intermediate: { c: 3, i: 3 }, advanced: { c: 4, i: 3 } }[profile.experience || 'intermediate'][mech];
  const [r1, r2] = RPE[profile.intensity || 'moderate'];
  const rpe = profile.experience === 'beginner' ? [Math.min(r1, 7), Math.min(r2, 8)] : [r1, r2];
  return { repMin, repMax, rest, sets: ex.load === 'cardio' ? 1 : base, rpe };
}

// ---- time model -------------------------------------------------------------
export function setSeconds(ex, reps) {
  if (ex.load === 'cardio') return (reps || 10) * 60;
  if (ex.load === 'time') return (reps || 30) + 10;
  const per = ex.mech === 'c' ? 3.5 : 3;
  const one = (reps || 10) * per + 10;
  return ex.uni ? one * 2 + 10 : one;
}
export function transitionSeconds(ex) {
  if (ex.load === 'bb') return 120;
  if (ex.load === 'cardio') return 60;
  return ex.load === 'machine' || ex.load === 'cable' ? 60 : 75;
}
export function itemSeconds(item, ex, partner = null, partnerEx = null) {
  if (item.skipped) return 0;
  const sets = item.sets.length ? item.sets : [];
  const reps = s => +s.targetReps || item.repMax || 10;
  let t = 0;
  const work = sets.filter(s => s.type !== 'warmup');
  const warm = sets.filter(s => s.type === 'warmup');
  t += warm.reduce((a, s) => a + setSeconds(ex, reps(s)) + 60, 0);
  if (partner && partnerEx) {
    const n = Math.max(work.length, partner.sets.filter(s => s.type !== 'warmup').length);
    t += n * (setSeconds(ex, reps(work[0] || {})) + setSeconds(partnerEx, reps(partner.sets[0] || {})) + 15) + Math.max(0, n - 1) * Math.max(item.rest, partner.rest);
    t += transitionSeconds(ex) + 30;
  } else {
    t += work.reduce((a, s) => a + setSeconds(ex, reps(s)), 0) + Math.max(0, work.length - 1) * (item.rest || 0);
    t += transitionSeconds(ex);
  }
  if (item.dropSet) t += setSeconds(ex, item.repMax) + 15;
  return t;
}

export function warmupFor(minutes, targets, equip, profile) {
  const lim = (parts, level) => hasLimit(profile, parts, level);
  const wm = minutes <= 20 ? 3 : minutes <= 45 ? 5 : 8;
  const lower = targets.some(m => ['quads', 'hamstrings', 'glutes', 'calves'].includes(m));
  const upper = targets.some(m => !['quads', 'hamstrings', 'glutes', 'calves', 'abs', 'core', 'cardio'].includes(m));
  const items = [];
  const legsFull = lim(LEG_PARTS, 'full'), anyLeg = lim(LEG_PARTS), arms = lim(['shoulder', 'elbow', 'wrist', 'chest', 'upper_back', 'neck']), trunk = lim(['lower_back', 'abdomen']);
  if (!legsFull) {
    if (equip.has('cardio')) items.push(`${Math.max(2, wm - 3)} min easy cardio (${anyLeg || arms || trunk ? (arms || trunk ? 'seated bike' : 'seated bike or rower') : 'bike, rower or incline walk'})`);
    else if (!anyLeg) items.push(arms ? `${Math.max(1, wm - 3)} min easy walking` : `${Math.max(1, wm - 3)} min marching in place + arm swings`);
  }
  if (upper && !arms) items.push(equip.has('bands') ? 'Band pull-aparts × 15, band dislocates × 10' : 'Arm circles × 10 each way, scapular push-ups × 10');
  if (lower && !anyLeg && !trunk) items.push('Leg swings × 10 each leg, bodyweight squats × 10, hip circles × 8');
  if (!lower && !upper && !anyLeg && !arms && !trunk) items.push('Cat-cow × 8, world\'s greatest stretch × 4 each side');
  if (anyLeg || arms || trunk) items.push('Slow, small movements of the joints you will use, only where it does not hurt');
  items.push('First exercise: 1–2 light ramp-up sets before working sets');
  return { minutes: wm, items };
}
// Stretch for each muscle, with the body parts it would stress.
const STRETCH = (() => {
  const arm = ['shoulder', 'elbow', 'wrist'];
  const chest = ['Doorway chest stretch 30 s each side', [...arm, 'chest']], delts = ['Cross-body shoulder stretch 20 s each side', [...arm, 'upper_back']], cobra = ['Cobra stretch 30 s', ['wrist', 'elbow', 'shoulder', 'lower_back', 'abdomen', 'neck']];
  return { chest, upper_chest: chest, lats: ['Lat stretch on a post 30 s each side', [...arm, 'upper_back', 'lower_back']], back: ['Child\'s pose 45 s', ['knee', 'hip', 'ankle_foot', 'shoulder', 'upper_back', 'lower_back']],
    quads: ['Standing quad stretch 30 s each leg', ['knee', 'thigh', 'hip', 'ankle_foot', 'calf']], hamstrings: ['Seated hamstring stretch 30 s each leg', ['thigh', 'lower_back', 'hip']], glutes: ['Figure-four glute stretch 30 s each side', ['hip', 'knee', 'ankle_foot']],
    calves: ['Wall calf stretch 30 s each side', ['calf', 'ankle_foot']], triceps: ['Overhead triceps stretch 20 s each arm', arm], biceps: ['Wall biceps stretch 20 s each arm', arm], front_delts: delts, side_delts: delts, rear_delts: delts, abs: cobra, core: cobra,
    cardio: ['3 min easy walk, then calf and hip-flexor stretches', ['hip', 'thigh', 'knee', 'calf', 'ankle_foot']] };
})();
export function cooldownFor(targets, profile) {
  const items = [...new Set(targets.map(m => STRETCH[m]).filter(x => x && !hasLimit(profile, x[1])).map(x => x[0]))].slice(0, 4);
  if (!items.length) items.push(hasLimit(profile, LEG_PARTS) ? 'Sit or lie down and breathe deeply for 2 min' : 'Easy walk 2 min and deep breathing');
  return { minutes: 4, items };
}

export function estimatePlan(plan, custom = []) {
  const perItem = {};
  let work = 0, rest = 0, trans = 0;
  const items = plan.exercises.filter(i => !i.skipped);
  const done = new Set();
  for (let k = 0; k < items.length; k++) {
    const it = items[k]; if (done.has(it.uid)) continue;
    const ex = getExercise(it.exId, custom); if (!ex) continue;
    let partner = null, pex = null;
    if (it.supersetId) { partner = items.find(o => o !== it && o.supersetId === it.supersetId); pex = partner && getExercise(partner.exId, custom); if (partner) done.add(partner.uid); }
    const s = itemSeconds(it, ex, partner, pex);
    perItem[it.uid] = s; if (partner) perItem[partner.uid] = 0;
    const tr = transitionSeconds(ex);
    trans += tr;
    const restPart = (partner ? Math.max(it.rest, partner.rest) : it.rest) * Math.max(0, it.sets.filter(x => x.type !== 'warmup').length - 1);
    rest += restPart; work += s - tr - restPart;
  }
  const warm = (plan.warmup?.minutes || 0) * 60, cool = plan.cooldownOn ? (plan.cooldown?.minutes || 0) * 60 : 0;
  const total = warm + work + rest + trans + cool;
  return { totalMin: total / 60, warmMin: warm / 60, workMin: work / 60, restMin: rest / 60, transMin: trans / 60, coolMin: cool / 60, perItem };
}

// ---- candidate filtering ------------------------------------------------------
export function gymEquipSet(gym) {
  return new Set([...(gym?.equipment || []), ...(gym?.custom || []).map(c => c.id), 'bodyweight']);
}

export function eligible(ctx) {
  const { profile, gym, custom = [], excludeEquip = [], excludeIds = [] } = ctx;
  const equip = gymEquipSet(gym);
  excludeEquip.forEach(e => equip.delete(e));
  const avoid = limitedIds(profile, custom);
  const disliked = new Set(profile.disliked || []);
  const maxDiff = profile.experience === 'beginner' ? 2 : 3;
  return allExercises(custom).filter(ex => canDo(ex, equip) && !avoid.has(ex.id) && !disliked.has(ex.id) && !excludeIds.includes(ex.id) && ex.diff <= maxDiff
    && !(excludeEquip.length && ex.equip.some(g => g.every(o => excludeEquip.includes(o)))));
}

function softPenalty(profile) {
  const s = softLimited(profile);
  return id => s.has(id);
}

// Seeded jitter so "regenerate" gives variety but tests are reproducible.
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

// ---- main generator ------------------------------------------------------------
export function generateWorkout(opts) {
  const { minutes = 45, category = 'custom', profile, gym, history = [], custom = [], prefs = {}, now = Date.now(), seed = Date.now(), cooldownOn } = opts;
  let targets = opts.muscles?.length ? expandMuscles(opts.muscles) : [...(CATEGORIES[category]?.muscles || [])];
  const notes = [];
  let name = CATEGORIES[category]?.name || 'Workout';
  if (category === 'ai' || (!targets.length && category !== 'cardio')) {
    const jp = justPlan({ ...opts, now });
    targets = jp.muscles; name = jp.name; notes.push(jp.why);
  }
  const rand = rng(seed);
  const rec = opts.recovery || recoveryMap(history, { custom, inputs: opts.recoveryInputs, now });
  const wk = weeklySets(history, custom, now);
  const equip = gymEquipSet(gym);
  const cool = cooldownOn ?? minutes >= 45;
  const warmup = warmupFor(minutes, targets, equip, profile);
  const cooldown = cooldownFor(targets, profile);
  const budget = minutes * 60 - warmup.minutes * 60 - (cool ? cooldown.minutes * 60 : 0);
  const short = minutes <= 30;
  const pool = eligible({ ...opts, profile, gym, custom });
  const soft = softPenalty(profile);
  const prefSet = new Set(profile.preferred || []);
  const prefTargets = new Set(Object.values(prefs || {}));
  const lastSession = history.filter(h => h.endedAt).sort((a, b) => b.endedAt - a.endedAt)[0];
  const lastIds = new Set(lastSession?.exercises?.map(e => e.exId) || []);
  const doneIds = new Set(history.flatMap(h => h.exercises?.map(e => e.exId) || []));

  if (category === 'cardio' || (targets.length === 1 && targets[0] === 'cardio')) return cardioPlan({ ...opts, minutes, pool, warmup, cooldown, cool, rec, name: CATEGORIES.cardio.name, budget, rand });

  const priority = {};
  for (const [i, m] of targets.entries()) {
    const r = rec[m];
    let p = (MUSCLE_SIZE[m] || 1) * (1 - i * 0.04);
    if (r && r.status === 'high') { p *= 0.35; notes.push(`${m.replace('_', ' ')} looks heavily loaded recently, so volume is reduced.`); }
    else if (r && r.status === 'fatigued') p *= 0.6;
    const target = profile.goal === 'strength' ? 8 : 12;
    if ((wk[m] || 0) >= target) p *= 0.7; // already near weekly volume
    priority[m] = Math.max(0.2, p);
  }
  const cover = Object.fromEntries(targets.map(m => [m, 0]));
  const chosen = [], usedPatterns = {};
  let used = 0;
  const maxEx = clamp(Math.round(minutes / (profile.experience === 'beginner' ? 9 : 8)), 2, 9);
  const explicit = new Set(opts.muscles?.length ? targets : []);
  const mustCover = m => explicit.has(m) || (MUSCLE_SIZE[m] || 1) >= 1.5;
  const hit = {}; // muscles that already have a primary-targeted exercise
  const family = {}; // pattern + main muscle + mechanics, to avoid near-duplicate exercises
  const patternCap = minutes >= 75 ? 3 : 2;
  let guard = 0;
  while (chosen.length < maxEx && guard++ < 40) {
    const remaining = budget - used;
    if (remaining < 150) break;
    const key = m => (mustCover(m) && !hit[m] ? 100 : 0) + priority[m] / (1 + cover[m]);
    const order = targets.filter(m => priority[m] > 0).sort((a, b) => key(b) - key(a));
    let picked = null;
    for (const m of order) {
      const cands = pool.filter(ex => ex.primary.includes(m) && !chosen.some(c => c.ex.id === ex.id) && (usedPatterns[ex.pattern] || 0) < patternCap && !family[fam(ex)] && !isCardio(ex) && !(ex.load === 'time' && !ex.pattern.startsWith('core')));
      if (!cands.length) continue;
      const scored = cands.map(ex => {
        let s = 10, why = [];
        const firstForM = cover[m] === 0;
        if (ex.mech === 'c' && firstForM && (MUSCLE_SIZE[m] || 1) >= 2) { s += 7; why.push(`Compound lift to build ${label(m)} first while you're fresh`); }
        else if (ex.mech === 'i' && !firstForM) { s += 3; why.push(`Isolation work to add focused ${label(m)} volume after the compound`); }
        else if (ex.mech === 'i' && (MUSCLE_SIZE[m] || 1) < 2) { s += 3; why.push(`Direct isolation for ${label(m)}, a smaller muscle`); }
        else why.push(hit[m] ? `Second ${label(m)} movement from a different angle for complete development` : `Targets ${label(m)}`);
        if (usedPatterns[ex.pattern]) s -= 9;
        if (STAPLES.has(ex.id)) s += 4;
        const nForM = chosen.filter(c => c.ex.primary.includes(m)).length;
        if (nForM >= 1 && (MUSCLE_SIZE[m] || 1) < 2) s -= 8; // small muscles rarely need two exercises per session
        if (nForM >= 2) s -= 6;
        if (prefSet.has(ex.id)) { s += 8; why.push('On your preferred list'); }
        if (prefTargets.has(ex.id)) { s += 5; why.push('You chose this as a replacement before'); }
        if (soft(ex.id)) { s -= 8; }
        if (doneIds.has(ex.id)) { s += 2; why.push('You have history on it, so progression can be tracked'); }
        if (lastIds.has(ex.id)) s -= 1.5;
        if (profile.experience === 'beginner') { s -= (ex.diff - 1) * 3; if (ex.load === 'machine' || ex.load === 'cable') s += 0.5; }
        const extra = ex.primary.concat(ex.secondary).filter(x => x !== m && targets.includes(x) && cover[x] < 1).length;
        s += extra * 0.8;
        const tired = ex.primary.concat(ex.secondary).filter(x => !targets.includes(x) && rec[x] && (rec[x].status === 'high' || rec[x].status === 'fatigued')).length;
        s -= tired * 2;
        if (ex.load === 'time') s -= 5; if (ex.load === 'band') s -= 2;
        s += rand() * 2.5;
        return { ex, s, why, m };
      }).sort((a, b) => b.s - a.s);
      if (scored[0].s < 5 && order.indexOf(m) < order.length - 1) continue; // weak fit: try the next muscle first
      for (const c of scored.slice(0, 4)) {
        const item = buildItem(c.ex, profile, history, short, c.why, c.m);
        let t = itemSeconds(item, c.ex);
        if (used + t > budget * 1.03 && item.sets.length > 2) { trimSets(item, 2); t = itemSeconds(item, c.ex); }
        if (used + t <= budget * 1.03) { picked = { ...c, item, t }; break; }
      }
      if (picked) break;
    }
    if (!picked) break;
    chosen.push(picked); used += picked.t;
    picked.ex.primary.forEach(x => hit[x] = true);
    family[fam(picked.ex)] = true;
    usedPatterns[picked.ex.pattern] = (usedPatterns[picked.ex.pattern] || 0) + 1;
    const setsN = picked.item.sets.filter(s => s.type !== 'warmup').length;
    picked.ex.primary.forEach(x => { if (x in cover) cover[x] += setsN / 3; });
    picked.ex.secondary.forEach(x => { if (x in cover) cover[x] += setsN / 6; });
  }
  // Fill spare time with extra sets on compounds (cap 5), round-robin.
  let spare = budget - used, loop = 0;
  while (spare > 0 && loop++ < 20) {
    let addedAny = false;
    for (const c of chosen.filter(c => c.ex.mech === 'c').concat(chosen.filter(c => c.ex.mech === 'i'))) {
      const work = c.item.sets.filter(s => s.type !== 'warmup');
      if (work.length >= (c.ex.mech === 'c' ? (profile.experience === 'beginner' ? 4 : 5) : 4)) continue;
      const add = setSeconds(c.ex, c.item.repMax) + c.item.rest;
      if (add > spare) continue;
      addSet(c.item); spare -= add; used += add; addedAny = true;
    }
    if (!addedAny) break;
  }
  // Order: compounds (bigger muscles first), then isolations, core/calves last.
  const rank = c => (c.ex.mech === 'c' ? 0 : 100) + (['abs', 'core', 'calves', 'forearms'].includes(c.ex.primary[0]) ? 200 : 0) - (MUSCLE_SIZE[c.ex.primary[0]] || 1) * 10 + chosen.indexOf(c) * 0.1;
  chosen.sort((a, b) => rank(a) - rank(b));
  // Warm-up ramp sets on the first loaded compound.
  const first = chosen.find(c => c.ex.mech === 'c' && ['bb', 'db', 'machine', 'db1'].includes(c.ex.load));
  if (first && first.item.sets[0]?.weight) addWarmupSets(first.item, first.ex, profile);

  if (!chosen.length) notes.push('No exercise fits these muscles with this gym and your limitations. Pick other muscles or another gym.');
  else if (chosen.length < 2 && profile.injuries?.length) notes.push('Your limitations leave few exercises for these muscles, so this workout is short.');
  const plan = {
    id: uid('plan'), name, category, muscles: targets, gymId: gym?.id, createdAt: now, minutes,
    warmup, cooldown, cooldownOn: cool, exercises: chosen.map(c => c.item), notes,
  };
  fitToDuration(plan, custom);
  plan.estimate = estimatePlan(plan, custom);
  return plan;
}

export function fam(ex) { return ex.pattern + ':' + ex.primary[0] + ':' + ex.mech; }
function label(m) { return m.replace('_', ' '); }

export function buildItem(ex, profile, history, short, why = [], m = null) {
  const p = prescription(ex, profile, short);
  const r = recommend(ex, p.repMin, p.repMax, history, profile);
  const reason = [...why];
  if (r.prev) reason.push(`Last time: ${r.prev.sets.map(s => `${s.weight ? s.weight + 'kg×' : ''}${s.reps}`).join(', ')}`);
  const sets = Array.from({ length: p.sets }, (_, i) => mkSet(i + 1, r.weight, r.targetReps || p.repMax));
  return {
    uid: uid('it'), exId: ex.id, name: ex.name, repMin: p.repMin, repMax: p.repMax, rest: p.rest, rpe: p.rpe,
    sets, supersetId: null, dropSet: false, skipped: false, notes: '', reason, target: m, rec: r,
  };
}
export function mkSet(n, weight, targetReps, type = 'working') {
  return { n, type, weight: weight ?? '', targetReps, reps: '', rpe: '', rir: '', done: false };
}
function addSet(item) {
  const work = item.sets.filter(s => s.type !== 'warmup');
  const last = work[work.length - 1];
  item.sets.push(mkSet(item.sets.length + 1, last?.weight, last?.targetReps || item.repMax));
}
function trimSets(item, n) {
  const warm = item.sets.filter(s => s.type === 'warmup');
  const work = item.sets.filter(s => s.type !== 'warmup').slice(0, n);
  item.sets = warm.concat(work).map((s, i) => ({ ...s, n: i + 1 }));
}
// Ramp for the first exercise of the day: about 50% × 10, then 75% × 5.
export function rampSets(weight, load) {
  const step = load === 'db' || load === 'db1' ? 2 : 2.5;
  const seen = new Set([weight]);
  return [[0.5, 10], [0.75, 5]].map(([f, r]) => [Math.round(weight * f / step) * step, r])
    .filter(([w]) => w > 0 && !seen.has(w) && seen.add(w)).map(([w, r], i) => mkSet(i + 1, w, r, 'warmup'));
}
function addWarmupSets(item, ex, profile) {
  const w = +item.sets[0].weight; if (!w) return;
  const n = profile.experience === 'beginner' || w < 30 ? 1 : 2;
  const ws = n === 1 ? [0.5] : [0.4, 0.7];
  const ramp = ws.map((f, i) => mkSet(i + 1, Math.max(0, Math.round(w * f / 2.5) * 2.5), i === 0 ? 10 : 5, 'warmup'));
  item.sets = ramp.concat(item.sets).map((s, i) => ({ ...s, n: i + 1 }));
}

// Make sure the plan fits the time: trim isolation sets, then drop the last exercises; add sets if far under.
export function fitToDuration(plan, custom = []) {
  const target = plan.minutes;
  let est = estimatePlan(plan, custom), guard = 0;
  while (est.totalMin > target * 1.03 && guard++ < 50) {
    const iso = [...plan.exercises].reverse().find(i => !i.skipped && i.sets.filter(s => s.type !== 'warmup').length > 2 && getExercise(i.exId, custom)?.mech === 'i')
      || [...plan.exercises].reverse().find(i => !i.skipped && i.sets.filter(s => s.type !== 'warmup').length > 2);
    if (iso) trimSets(iso, iso.sets.filter(s => s.type !== 'warmup').length - 1);
    else if (plan.exercises.length > 1) plan.exercises.pop();
    else break;
    est = estimatePlan(plan, custom);
  }
  return est;
}

function cardioPlan({ minutes, pool, warmup, cooldown, cool, profile, gym, name, budget, rand, history }) {
  const machines = pool.filter(e => e.pattern === 'cardio');
  const bw = pool.filter(e => e.pattern === 'cardio_bw');
  const exercises = [];
  let remaining = budget;
  const list = machines.length ? machines : bw;
  const pick = [...list].sort(() => rand() - 0.5).slice(0, minutes >= 45 ? 2 : 1);
  if (!pick.length) return { id: uid('plan'), name, category: 'cardio', muscles: ['cardio'], gymId: gym?.id, createdAt: Date.now(), minutes, warmup, cooldown, cooldownOn: cool, exercises: [], notes: ['No cardio equipment or safe bodyweight cardio available.'], estimate: { totalMin: 0 } };
  pick.forEach((ex, i) => {
    const share = Math.floor((remaining - 60) / 60 / (pick.length - i));
    const isMachine = ex.load === 'cardio';
    const item = {
      uid: uid('it'), exId: ex.id, name: ex.name, repMin: share, repMax: share, rest: isMachine ? 0 : 30, rpe: [6, 7], sets: [], supersetId: null, dropSet: false, skipped: false, notes: '',
      reason: [isMachine ? `Steady cardio on equipment available at ${gym?.name || 'your gym'}` : 'Bodyweight conditioning (no cardio machine available)'], target: 'cardio', rec: { action: 'new', reason: 'Keep an effort where you can speak in short sentences.' },
    };
    if (isMachine) item.sets = [mkSet(1, '', share)];
    else { const rounds = Math.max(2, Math.floor(share * 60 / 75)); item.sets = Array.from({ length: rounds }, (_, k) => mkSet(k + 1, '', 40)); item.repMin = item.repMax = 40; }
    remaining -= share * 60 + 60;
    exercises.push(item);
  });
  const plan = { id: uid('plan'), name, category: 'cardio', muscles: ['cardio'], gymId: gym?.id, createdAt: Date.now(), minutes, warmup, cooldown, cooldownOn: cool, exercises, notes: [] };
  plan.estimate = estimatePlan(plan);
  return plan;
}

// ---- "Just plan my workout" -------------------------------------------------------
const CAT_GROUPS = { legs: ['legs', 'calves'], push: ['chest', 'shoulders', 'arms'], pull: ['back', 'arms'], upper: ['chest', 'back', 'shoulders', 'arms'], shoulders_arms: ['shoulders', 'arms'] };
const GROUP_ID = { chest: 'dada', back: 'punggung', shoulders: 'bahu', arms: 'lengan', legs: 'kaki', core: 'core', calves: 'betis' };
export function justPlan({ profile, history = [], custom = [], recoveryInputs, now = Date.now(), weekPlan, lang = 'en' }) {
  const id = lang === 'id';
  const day = localDate(new Date(now));
  const today = weekPlan?.sessions?.find(s => s.date === day && s.status === 'planned');
  if (weekPlan?.split === 'programme') {
    const s = today || weekPlan.sessions.find(x => x.status === 'planned' && x.date >= day);
    const key = s?.prog || nextProgrammeDay(history), d = PROGRAMME.days[key];
    const doneToday = weekPlan.sessions.some(x => x.date === day && x.status === 'done');
    return { muscles: CATEGORIES[d.category].muscles, name: d.name, category: d.category, prog: key, rest: !today,
      why: today ? (id ? 'Sesi hari ini dari program Upper/Lower kamu.' : "Today's session from your Upper/Lower programme.")
        : doneToday ? (id ? 'Latihan hari ini sudah selesai. Ini sesi berikutnya di programmu.' : "Today's session is done. This one is next in your programme.")
        : (id ? 'Hari ini jadwal istirahat. Kalau tetap mau latihan, ini sesi berikutnya.' : "Today is a rest day in your programme. If you still want to train, this session is next.") };
  }
  if (today) return { muscles: CATEGORIES[today.category]?.muscles || today.muscles, name: CATEGORIES[today.category]?.name || 'Planned workout', category: today.category, why: id ? `Sesi hari ini dari jadwal mingguan kamu: ${CATEGORIES[today.category]?.name}.` : `Today's session from your weekly plan: ${CATEGORIES[today.category]?.name}.` };
  const rec = recoveryMap(history, { custom, inputs: recoveryInputs, now });
  const ready = suggestMuscles(rec);
  const noLegs = legsOut(profile), noArms = armsOut(profile);
  const has = g => ready.includes(g) && !(g === 'legs' ? noLegs : noArms); // skip groups that a limitation rules out
  const last = history.filter(h => h.endedAt).sort((a, b) => b.endedAt - a.endedAt)[0];
  if (!history.length && !noLegs && !noArms) return { muscles: CATEGORIES.full.muscles, name: 'Full Body', category: 'full', why: id ? 'Belum ada riwayat latihan, jadi sesi seluruh tubuh yang seimbang adalah awal terbaik.' : 'No history yet, so a balanced full-body session is the best start.' };
  let cat;
  if (noArms && !noLegs && has('legs')) cat = 'legs';
  else if (has('legs') && (!last || !['legs', 'lower', 'full'].includes(last.category))) cat = 'legs';
  else if (has('chest') && has('shoulders')) cat = 'push';
  else if (has('back')) cat = 'pull';
  else if (has('chest') || has('back')) cat = 'upper';
  else if (has('arms') || has('shoulders')) cat = 'shoulders_arms';
  else cat = noLegs && !noArms ? 'upper' : 'cardio';
  // Only name what this workout trains, and only claim what the history shows.
  const names = ready.filter(g => has(g) && CAT_GROUPS[cat]?.includes(g)).map(g => id ? GROUP_ID[g] || g : g).join(', ');
  const fresh = last && last.category !== cat;
  return { muscles: CATEGORIES[cat].muscles, name: CATEGORIES[cat].name, category: cat, why: cat === 'cardio' ? (id ? 'Sebagian besar otot masih terlihat lelah, jadi disarankan kardio ringan dan pemulihan.' : 'Most muscle groups still look fatigued, so light cardio and recovery is suggested.') : (id ? `Berdasarkan estimasi pemulihan, ${names || 'otot-otot ini'} terlihat siap${fresh ? ' dan bukan fokus sesi terakhirmu' : ''}.` : `Based on recovery estimates, ${names || 'these muscles'} look ready${fresh ? ", and this wasn't your last session" : ''}.`) };
}

// ---- substitutions ------------------------------------------------------------------
export const REPLACE_REASONS = ['equipment', 'occupied', 'too_hard', 'too_easy', 'discomfort', 'preference'];
const GENERIC = new Set(['bodyweight', 'flat_bench', 'adj_bench', 'dumbbells', 'barbell', 'bands', 'squat_rack', 'kettlebell']);

export function alternatives(exId, reason, ctx, limit = 6) {
  const { custom = [], profile, plan } = ctx;
  const orig = getExercise(exId, custom); if (!orig) return [];
  const inPlan = new Set((plan?.exercises || []).map(i => i.exId));
  const blocked = (reason === 'equipment' || reason === 'occupied') ? orig.equip.flat().filter(e => !GENERIC.has(e) || orig.equip.length === 1 && orig.equip[0].length === 1 && e !== 'bodyweight') : [];
  let pool = eligible({ ...ctx, excludeIds: [exId] }).filter(e => !inPlan.has(e.id));
  if (blocked.length) pool = pool.filter(e => !e.equip.some(g => g.every(o => blocked.includes(o))));
  const scored = pool.map(e => {
    let s = 0;
    const sharedP = e.primary.filter(m => orig.primary.includes(m)).length;
    if (!sharedP) return null;
    s += sharedP * 10;
    if (e.pattern === orig.pattern) s += 12;
    if (e.mech === orig.mech) s += 4;
    s += e.secondary.filter(m => orig.secondary.includes(m)).length * 1.5;
    if (reason === 'too_hard') s += (orig.diff - e.diff) * 5 + (['machine', 'cable'].includes(e.load) ? 3 : 0);
    if (reason === 'too_easy') s += (e.diff - orig.diff) * 5 + (['bb', 'db', 'wbw'].includes(e.load) ? 2 : 0);
    if (reason === 'discomfort') { s += (['machine', 'cable', 'band'].includes(e.load) ? 4 : 0) - (e.pattern === orig.pattern ? 6 : 0) + (orig.diff - e.diff) * 2; }
    if ((profile?.preferred || []).includes(e.id)) s += 6;
    if (isTimed(e) !== isTimed(orig)) s -= 10;
    return { ex: e, s, note: altNote(orig, e, reason) };
  }).filter(Boolean).sort((a, b) => b.s - a.s);
  return scored.slice(0, limit);
}
function altNote(o, e, reason) {
  const bits = [];
  bits.push(e.pattern === o.pattern ? 'Same movement pattern' : 'Similar muscles, different angle');
  if (reason === 'too_hard' && e.diff < o.diff) bits.push('easier to learn');
  if (reason === 'too_easy' && e.diff > o.diff) bits.push('more challenging');
  if ((reason === 'occupied' || reason === 'equipment')) bits.push('uses different equipment');
  if (reason === 'discomfort' && ['machine', 'cable'].includes(e.load)) bits.push('guided path, often more joint-friendly');
  return bits.join(' · ');
}

export function replaceInPlan(plan, itemUid, newExId, ctx) {
  const i = plan.exercises.findIndex(x => x.uid === itemUid); if (i < 0) return plan;
  const old = plan.exercises[i];
  const ex = getExercise(newExId, ctx.custom || []);
  const item = buildItem(ex, ctx.profile, ctx.history || [], plan.minutes <= 30, [`Replacement for ${old.name}`], old.target);
  const doneSets = old.sets.filter(s => s.done);
  const work = old.sets.filter(s => s.type !== 'warmup' && !s.done).length || 3;
  item.sets = Array.from({ length: work }, (_, k) => mkSet(k + 1, item.sets[0]?.weight, item.sets[0]?.targetReps));
  item.supersetId = old.supersetId;
  item.replacedFrom = old.exId;
  if (doneSets.length) { old.sets = doneSets; old.supersetId = null; plan.exercises.splice(i + 1, 0, item); }
  else plan.exercises[i] = item;
  plan.estimate = estimatePlan(plan, ctx.custom);
  return plan;
}
