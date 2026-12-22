// Workout generation over many combinations. Prints the measured numbers. Node only. node tests/v16-generate.mjs [--json file]
import fs from 'node:fs';
import { DURATIONS, estimatePlan, gymEquipSet, eligible, generateWorkout, limitedIds, extrasFor } from '../js/engine/generator.js';
import { getExercise, canDo } from '../js/data/exercises.js';
import { PARTS } from '../js/engine/limits.js';
import { defaultState } from '../js/store.js';
import { isWorking } from '../js/engine/work.js';
import { mulberry } from './rng.mjs';

const NOW = new Date('2026-12-22T18:00:00').getTime(), base = defaultState(), pick = (r, l) => l[Math.floor(r() * l.length)];
const only = { id: 'g_bw', name: 'Bodyweight only', equipment: ['bodyweight'], custom: [] }, odd = { id: 'g_odd', name: 'Leg press only', equipment: ['bodyweight', 'leg_press'], custom: [] };
const gyms = [...base.gyms, only, odd], cats = ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'cardio', 'ai', 'custom'], groups = [['chest'], ['back'], ['biceps', 'triceps'], ['shoulders', 'abs'], ['quads', 'glutes'], ['chest', 'triceps'], ['calves']];
const goals = ['muscle', 'fat_loss', 'recomp', 'strength', 'general', 'endurance'], limits = [[], [], ['knee'], ['shoulder'], ['lower_back'], ['wrist', 'elbow'], ['ankle', 'knee']].map(l => l.filter(k => PARTS.includes(k)));
const past = (seed, days, gym, n) => Array.from({ length: n }, (_, i) => {
  const at = NOW - (days + i * 2) * 864e5, p = generateWorkout({ minutes: 45, category: ['push', 'pull', 'legs'][i % 3], profile: base.profile, gym, history: [], seed: seed + i, now: at });
  p.exercises.forEach(x => x.sets.forEach(s => { s.done = true; s.reps = x.repMin; s.weight = 20; s.rpe = 8; }));
  return { ...p, id: `h${seed}_${i}`, startedAt: at - 27e5, endedAt: at, pausedMs: 0 };
});
const N = 1200, r = mulberry(16), out = [], bad = { equipment: [], injury: [], duplicate: [], muscle: [], invalid: [], silent: [], disliked: [] };
for (let i = 0; i < N; i++) {
  const minutes = i % 9 === 0 ? 5 + Math.floor(r() * 116) : DURATIONS[i % DURATIONS.length], gym = gyms[Math.floor(i / DURATIONS.length) % gyms.length];
  const inj = pick(r, limits), level = pick(r, ['full', 'light']), experience = pick(r, ['beginner', 'intermediate', 'advanced']);
  const profile = { ...base.profile, experience, goal: pick(r, goals), intensity: pick(r, ['low', 'moderate', 'high']), injuries: inj, limitLevel: Object.fromEntries(inj.map(k => [k, level])), disliked: r() < 0.2 ? ['lat_pulldown', 'machine_chest_press', 'goblet_squat'] : [] };
  const history = pick(r, [[], past(i, 0.5, gym, 1), past(i, 1, gym, 6), past(i, 40, gym, 3)]), category = pick(r, cats), muscles = category === 'custom' ? pick(r, groups) : [];
  const recoveryInputs = r() < 0.3 ? { date: NOW - 36e5, sleepHours: 5, energy: 2, fatigue: 4, sore: 4, soreness: { chest: 2 } } : {}, exclude = r() < 0.15 ? ['cable'] : [];
  const ctx = { profile, gym, history, recoveryInputs, excludeEquip: exclude, custom: [], now: NOW }, tag = JSON.stringify({ i, minutes, gym: gym.name, category, muscles, inj, level, experience, exclude });
  let p; try { p = generateWorkout({ ...ctx, minutes, category, muscles, seed: i * 7919 }); } catch (e) { bad.invalid.push(tag + ' threw ' + e.message); continue; }
  const est = estimatePlan(p).totalMin, equip = gymEquipSet(gym); exclude.forEach(e => equip.delete(e));
  const no = limitedIds(profile), ids = p.exercises.map(x => x.exId), exs = ids.map(id => getExercise(id));
  if (exs.some(e => !e || !canDo(e, equip))) bad.equipment.push(tag); if (ids.some(id => no.has(id))) bad.injury.push(tag); if (new Set(ids).size < ids.length) bad.duplicate.push(tag); if (ids.some(id => profile.disliked.includes(id))) bad.disliked.push(tag);
  if (p.exercises.some(x => !x.sets.some(s => s.type !== 'warmup') || !(x.repMin > 0) || !(x.repMax >= x.repMin) || !(x.rest >= 0) || x.sets.some(s => Number.isNaN(+s.weight)))) bad.invalid.push(tag);
  const off = est / minutes - 1, near = Math.abs(off) <= 0.0501 || Math.abs(est - minutes) <= 1;
  if (!p.exercises.length) { if (!p.notes.length) bad.silent.push(tag); out.push({ empty: true, minutes, gym: gym.name }); continue; }
  if (off < -0.05 && !near && !p.shortfall) bad.silent.push(tag + ' est ' + est.toFixed(1));
  if (p.shortfall) extrasFor(p, ctx);
  out.push({ minutes, est, off, near, short: !!p.shortfall, reasons: p.shortfall?.reasons || [], gym: gym.name, experience, sets: p.exercises.reduce((n, x) => n + x.sets.filter(s => s.type !== 'warmup').length, 0) });
}
const made = out.filter(o => !o.empty), full = made.filter(o => !o.short), pct = (a, b) => +(100 * a / b).toFixed(1), avg = l => +(100 * l.reduce((n, o) => n + Math.abs(o.off), 0) / l.length).toFixed(2), max = l => +(100 * Math.max(...l.map(o => Math.abs(o.off)))).toFixed(1);
const rep = {
  combinations: N, generated: made.length, explainedEmpty: out.length - made.length, successRate: pct(out.length, N), workoutRate: pct(made.length, N),
  all: { avgDeviation: avg(made), maxDeviation: max(made), within5: pct(made.filter(o => o.near).length, made.length) },
  feasible: { n: full.length, avgDeviation: avg(full), maxDeviation: max(full), within5: pct(full.filter(o => o.near).length, full.length) },
  explainedShorter: made.length - full.length, over: made.filter(o => o.off > 0.05 && !o.near).length,
  byMinutes: Object.fromEntries(DURATIONS.map(m => { const l = made.filter(o => o.minutes === m); return [m, { n: l.length, within5: pct(l.filter(o => o.near).length, l.length), avgOff: +(100 * l.reduce((n, o) => n + o.off, 0) / l.length).toFixed(1) }]; })),
  violations: Object.fromEntries(Object.entries(bad).map(([k, l]) => [k, l.length])),
};
console.log(JSON.stringify(rep, null, 1)); const jf = process.argv.indexOf('--json'); if (jf > 0) fs.writeFileSync(process.argv[jf + 1], JSON.stringify(rep, null, 2));
for (const [k, l] of Object.entries(bad)) l.slice(0, 4).forEach(x => console.log('  ', k, x));
const worst = [...full].sort((a, b) => Math.abs(b.off) - Math.abs(a.off)).slice(0, 5); console.log('worst full-length plans', worst.map(o => `${o.minutes} → ${o.est.toFixed(1)} (${o.gym})`).join(', '));
const fail = Object.values(bad).some(l => l.length) || rep.feasible.within5 < 95 || rep.over;
console.log(fail ? 'FAIL generation' : 'PASS generation'); process.exit(fail ? 1 : 0);
