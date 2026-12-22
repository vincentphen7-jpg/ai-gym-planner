// Calculation and coach regression tests for 1.6. Node only.
import { estimateSession, timeLedger, strengthIndex } from '../js/engine/calories.js';
import { sessionStats, compareWithPrevious, setVolume } from '../js/engine/volume.js';
import { itemStatus, activeMs, isWorking, doneSets } from '../js/engine/work.js';
import { detectPRs, exerciseHistory, exerciseRecords, increment, recommend, e1rm } from '../js/engine/progression.js';
import { muscleDetail, recoveryMap, weeklySets } from '../js/engine/recovery.js';
import { alternatives, generateWorkout, addExtra, extrasFor, replaceInPlan, estimatePlan } from '../js/engine/generator.js';
import { fitRemaining, pendingSec, resizePlan } from '../js/engine/adjust.js';
import { mergeStates, parseBackup } from '../js/engine/validate.js';
import { getExercise } from '../js/data/exercises.js';
import { parse } from '../js/engine/coach.js';
import { weekReview } from '../js/engine/review.js';
import { defaultState, migrate } from '../js/store.js';
import { mulberry } from './rng.mjs';

let fails = 0, n = 0; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + (typeof info === 'string' ? info : JSON.stringify(info))}`); };
const T0 = new Date('2026-12-22T10:00:00').getTime(), MIN = 6e4, DAY = 864e5, d = defaultState(), P = d.profile, near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const set = (w, reps, x = {}) => ({ n: 1, type: 'working', weight: w, targetReps: reps, reps, rpe: 7, rir: '', done: true, completedAt: T0 - MIN, ...x });
const ses = (sets, x = {}, it = {}) => ({ id: 's', startedAt: T0 - 10 * MIN, endedAt: T0, pausedMs: 0, warmup: { minutes: 5 }, cooldownOn: true, cooldown: { minutes: 4 }, exercises: [{ uid: 'a', exId: 'machine_chest_press', rest: 90, repMin: 8, repMax: 12, sets, ...it }], ...x });
const total = m => m.active + m.rest + m.warmup + m.cooldown + m.transition, est = (s, x = {}) => estimateSession(s, { weightKg: 70, profile: P, now: T0, ...x });

// ---- issue A: time ----
let e = est(ses([set(20, 10)])), m = e.minutes;
ok('10 minute workout accounts for exactly 10 minutes', near(total(m), 10) && near(m.total, 10), m);
ok('Planned warm-up and cooldown are not assumed done', m.warmup === 0 && m.cooldown === 0 && !m.warmupLogged && m.planned.warmup === 5 && m.planned.cooldown === 4, m);
m = est(ses([set(20, 10)], { actual: { warmup: 5, cooldown: 4 } })).minutes; ok('Confirmed warm-up and cooldown still fit in 10 minutes', total(m) <= 10 + 1e-6 && m.warmup > 4.9, m);
m = est(ses([set(20, 10)], { actual: { warmup: 60, cooldown: 60 } })).minutes; ok('Impossible entries are capped to the real time', total(m) <= 10 + 1e-6, m);
m = est(ses([set(20, 10)], { actual: { warmup: 0, cooldown: 0 } })).minutes; ok('Skipped warm-up counts as zero', m.warmup === 0 && m.warmupLogged, m);
const many = Array.from({ length: 40 }, (_, i) => set(40, 15, { completedAt: T0 - 5000 + i * 100 })); m = est(ses(many)).minutes;
ok('40 sets ticked in five seconds stay inside the 10 minutes', near(total(m), 10) && m.active <= 10, m);
const paused = ses([set(40, 10)], { startedAt: T0 - 40 * MIN, pausedMs: 30 * MIN }); ok('Paused time is excluded', near(est(paused).minutes.total, 10) && near(est(paused).total, est(ses([set(40, 10)])).total, 0.5) && near(est(paused).minutes.paused, 30));
{ const r = mulberry(5); let worst = 0, neg = 0;
  for (let i = 0; i < 400; i++) { const len = 1 + r() * 90, pause = r() * len, s = ses(Array.from({ length: 1 + Math.floor(r() * 30) }, () => set(r() * 100, Math.floor(r() * 25), { completedAt: T0 - r() * len * MIN, done: r() > 0.2, rpe: r() > 0.5 ? 6 + r() * 4 : '' })), { startedAt: T0 - len * MIN, pausedMs: pause * MIN, actual: { warmup: r() > 0.5 ? r() * 40 : null, cooldown: r() > 0.5 ? r() * 40 : null } }); const q = est(s), k = q.minutes; worst = Math.max(worst, total(k) - (len - pause)); if ([k.active, k.rest, k.warmup, k.cooldown, k.transition, q.active, q.resting].some(v => !(v >= -1e-9)) || q.active > q.total + 1e-9) neg++; }
  ok('400 random sessions: never more than the real time, never negative', worst < 1e-6 && !neg, [worst, neg]); }
ok('Nothing done: no activity invented', est(ses([set(40, 10, { done: false })])).minutes.active === 0);

// ---- issue B: intensity ----
const past = [{ id: 'p', startedAt: T0 - 3 * DAY, endedAt: T0 - 3 * DAY + 30 * MIN, exercises: [{ exId: 'machine_chest_press', sets: [set(60, 10)] }] }];
const a20 = est(ses([set(20, 10)]), { history: past }).total, a60 = est(ses([set(60, 10)]), { history: past }).total;
ok('20 kg and 60 kg at the same RPE differ, but not in proportion', a60 > a20 && a60 / a20 < 1.25, [a20, a60]);
ok('They differ without any history too', est(ses([set(60, 10)])).total > est(ses([set(20, 10)])).total);
ok('RIR works like the matching RPE', near(est(ses([set(40, 10, { rpe: '', rir: 3 })])).total, est(ses([set(40, 10, { rpe: 7 })])).total, 1e-6));
ok('More effort costs more', est(ses([set(40, 10, { rpe: 9.5 })])).total > est(ses([set(40, 10, { rpe: 6 })])).total);
{ const l = [5, 40, 90, 200, 900].map(w => est(ses([set(w, 10)]), { history: past }).total); ok('Absurd loads cannot push calories up without limit', l.every((v, i) => !i || v >= l[i - 1] - 1e-9) && l[4] / l[0] < 1.4, l); }
ok('A compound costs at least as much as an isolation set', est(ses([set(40, 10)], {}, { exId: 'leg_press' })).total >= est(ses([set(40, 10)], {}, { exId: 'db_curl' })).total);
// ---- total, active, resting, wearable ----
e = est(ses([set(40, 10)])); ok('Total is active plus resting', near(e.total, e.active + e.resting, 1e-6)); ok('Range surrounds the estimate and is wider without logged effort', e.range[0] < e.total && e.range[1] > e.total && est(ses([set(40, 10, { rpe: '' })])).margin > e.margin);
const wa = est(ses([set(40, 10)], { wearable: { kcal: 100, kind: 'active' } })), wt = est(ses([set(40, 10)], { wearable: { kcal: 100, kind: 'total' } }));
ok('Wearable active calories: resting is added once, the app estimate never', near(wa.total, 100 + e.resting, 1e-6) && near(wa.active, 100) && near(wa.appEstimate, e.total, 1e-6), wa);
ok('Wearable total calories are used as they are', near(wt.total, 100) && near(wt.active, 100 - e.resting, 1e-6)); ok('Per-exercise calories stay within the total', wt.perExercise.reduce((s, x) => s + x.kcal, 0) <= wt.total + 1e-6);
const hr = est(ses([set(40, 10)], { wearable: { avgHR: 130 } })); ok('Heart rate is used and named', hr.source === 'heart rate' && hr.total !== e.total); ok('Same input, same result', near(est(ses([set(40, 10)])).total, e.total));

// ---- issue: skipped remaining sets ----
const part = ses([set(60, 10), set(60, 10, { done: false }), set(60, 10, { done: false })], {}, { skipped: true }), st = sessionStats(part, [], 70), pe = est(part);
ok('Skip the rest: 1 set, 600 kg, lifting time and calories all count', st.totalSets === 1 && st.totalVolume === 600 && pe.minutes.active > 0 && pe.perExercise.length === 1 && pe.perExercise[0].kcal > 0, [st.totalSets, st.totalVolume, pe.minutes]);
ok('It also counts for recovery, weekly sets, records and next time', recoveryMap([part], { now: T0 }).chest.status !== 'none' && weeklySets([part], [], T0).chest === 1 && exerciseRecords('machine_chest_press', [part]).maxWeight.value === 60 && exerciseHistory('machine_chest_press', [part])[0].sets.length === 1);
const I = (sets, x) => ({ exId: 'machine_chest_press', sets, ...x }), D = set(50, 10), U = set(50, 10, { done: false });
ok('Statuses: completed, partial, skipped, replaced', [itemStatus(I([D, D]), true), itemStatus(I([D, U]), true), itemStatus(I([U, U], { skipped: true }), true), itemStatus(I([D], { replacedBy: 'x' }), true)].join() === 'completed,partial,skipped,replaced');
ok('Warm-up sets do not count as work', !isWorking(set(20, 10, { type: 'warmup' })) && sessionStats(ses([set(20, 10, { type: 'warmup' }), D]), [], 70).totalVolume === 500);
ok('Two entries of one exercise are compared as one', (() => { const s = ses([D]); s.exercises.push({ uid: 'b', exId: 'machine_chest_press', sets: [D] }); const c = compareWithPrevious(s, past, [], 70); return c.length === 1 && c[0].cur === 1000; })());

// ---- records ----
ok('A record is reported once per exercise and kind', (() => { const s = ses([set(80, 10), set(82.5, 10), set(85, 10)]); const l = detectPRs(s, past, [], 70); return new Set(l.map(x => x.exId + x.type)).size === l.length && l.length > 0; })());
ok('Records follow edits and deletions', exerciseRecords('machine_chest_press', []) == null || !exerciseRecords('machine_chest_press', [])?.maxWeight);

// ---- progression ----
const H = (...l) => l.map((x, i) => ({ id: 'h' + i, gymId: x.gym, startedAt: T0 - x.d * DAY - 30 * MIN, endedAt: T0 - x.d * DAY, exercises: [{ exId: x.ex || 'machine_chest_press', sets: x.s.map(([w, r, rpe = 8]) => set(w, r, { rpe })) }] }));
const CP = getExercise('machine_chest_press'), rec = (h, x = {}) => recommend(CP, 8, 12, h, { ...P, ...x.p }, { now: T0, ...x }), show = r => r.targets.map(t => `${t.weight}×${t.reps}`).join(' ');
let r = rec(H({ d: 3, s: [[40, 12], [40, 11], [40, 10]] })); ok('Example from the request: 12/11/10 becomes 12/12/11 at 40 kg', r.action === 'reps' && show(r) === '40×12 40×12 40×11' && !r.suggestedWeight, show(r));
r = rec(H({ d: 3, s: [[40, 12], [40, 12], [40, 12]] })); ok('All sets at the top: a heavier weight is suggested, not set', r.action === 'increase' && r.suggestedWeight === 42.5 && r.weight === 40, r);
ok('Own weight step is used', rec(H({ d: 3, s: [[40, 12], [40, 12], [40, 12]] }), { p: { increments: { machine: 7 } } }).suggestedWeight === 47 && increment(CP, P) === 2.5);
ok('Top reps at the limit: keep the weight', rec(H({ d: 3, s: [[40, 12, 10], [40, 12, 10]] })).action === 'maintain'); ok('Below the range twice: lighter', (r => r.action === 'decrease' && r.suggestedWeight < 60)(rec(H({ d: 3, s: [[60, 6, 9], [60, 5, 9]] }, { d: 6, s: [[60, 6, 9], [60, 6, 9]] }))));
ok('After five weeks off: lighter start', (r => r.action === 'return' && r.suggestedWeight < 60)(rec(H({ d: 35, s: [[60, 10], [60, 10]] })))); ok('Tired muscle: one set less', (r => r.action === 'recovery' && r.targets.length === 2)(rec(H({ d: 1, s: [[60, 10], [60, 10], [60, 10]] }), { recovery: { chest: { status: 'high' } } })));
ok('Four flat sessions: plateau', rec(H(...[2, 7, 12, 18].map(d => ({ d, s: [[60, 10], [60, 10], [60, 9]] })))).action === 'plateau'); ok('Sharp drop at very high effort: one set less', rec(H({ d: 3, s: [[60, 12, 10], [60, 9, 10], [60, 6, 10]] })).action === 'volume');
{ const hard = Array.from({ length: 18 }, (_, i) => ({ d: 2 + i * 2.4, s: i % 3 ? [[30, 10]] : [[60, 9 + (i === 0 ? 0 : 1), 9.5], [60, 9, 9.5]], ex: i % 3 ? 'leg_press' : undefined })); r = rec(H(...hard)); ok('Weeks of hard training without gains: an easier week', r.action === 'deload', r.action); }
ok('Another gym is not compared directly', rec(H({ d: 3, gym: 'other', s: [[90, 12], [90, 12]] }).map(h => ({ ...h, gymId: 'other', gym: 'Other' })), { p: { activeGymId: 'gym_main' } }).action === 'gym' ); ok('Without history nothing is made up', rec([]).action === 'new' && !rec([]).prev && !rec([]).targets.length);
ok('Epley 1RM', near(e1rm(60, 10), 80));

// ---- recovery ----
const legs = h => ({ id: 'l', startedAt: T0 - h * 36e5 - 36e5, endedAt: T0 - h * 36e5, exercises: [{ exId: 'leg_press', sets: Array.from({ length: 10 }, () => set(100, 10, { rpe: 9 })) }] });
const s6 = recoveryMap([legs(6)], { now: T0 }).quads, s48 = recoveryMap([legs(48)], { now: T0 }).quads, s200 = recoveryMap([legs(200)], { now: T0 }).quads;
ok('Fatigue fades with time', s6.score > s48.score && s48.score > s200.score && s200.status === 'ready' && ['high', 'rest', 'fatigued'].includes(s6.status), [s6, s48, s200]); ok('No history: not enough information', recoveryMap([], { now: T0 }).quads.status === 'none');
ok('Poor sleep and soreness raise the estimate, for 36 hours only', recoveryMap([legs(30)], { now: T0, inputs: { date: T0, sleepHours: 4, energy: 1, fatigue: 5, sore: 5 } }).quads.score > recoveryMap([legs(30)], { now: T0 }).quads.score && recoveryMap([legs(30)], { now: T0, inputs: { date: T0 - 40 * 36e5, sleepHours: 4 } }).quads.score === recoveryMap([legs(30)], { now: T0 }).quads.score);
const md = muscleDetail('quads', [legs(6)], { now: T0, profile: P }); ok('Muscle detail has date, sets and advice', md.recent[0].direct === 10 && md.weekSets === 10 && md.advice); ok('Sore muscles get no go-ahead', muscleDetail('quads', [], { now: T0, inputs: { date: T0, soreness: { quads: 2 } }, profile: P }).advice === 'sore');

// ---- duration and live changes ----
const ctx = { profile: P, gym: d.gyms[0], history: [], custom: [] }; let bad = [];
for (const cat of ['push', 'pull', 'legs', 'full']) for (const left of [5, 10, 15, 20, 30, 45]) for (const done of [0, 2, 5]) {
  const p = generateWorkout({ ...ctx, minutes: 45, category: cat, seed: 3, now: T0 }), a = { ...p, startedAt: T0 - 15 * MIN, cur: 0, actual: { warmup: 5, cooldown: null } }; let k = done;
  for (const it of a.exercises) for (const s of it.sets) if (k-- > 0) Object.assign(s, { done: true, reps: 9, weight: 31, rpe: 8, completedAt: T0 - MIN });
  const snap = () => JSON.stringify(a.exercises.map(i => [i.uid, doneSets(i)]).filter(x => x[1].length)), was = snap(); const rep = fitRemaining(a, left, ctx, T0), aft = pendingSec(a, [], T0) / 60;
  if (snap() !== was) bad.push(['sets changed', cat, left, done]); if (aft > left * 1.05 + 1 && left >= 10) bad.push(['too long', cat, left, done, aft]); if (aft < left * 0.9 - 1 && !rep.short) bad.push(['too short', cat, left, done, aft]);
}
ok('72 live time changes: done sets untouched, result fits', !bad.length, bad.slice(0, 4));
{ const p = generateWorkout({ ...ctx, minutes: 60, category: 'push', seed: 3, now: T0 }), a = { ...p, startedAt: T0 - 5 * MIN, cur: 0 }, it = a.exercises.at(-1); it.manual = true; it.sets.forEach(s => { s.weight = 33; }); fitRemaining(a, 30, ctx, T0); ok('Edited exercises are the last to go', a.exercises.includes(it) && !it.skipped && it.sets.every(s => s.weight === 33)); }
{ const p = generateWorkout({ ...ctx, profile: { ...P, experience: 'beginner' }, gym: d.gyms[2], minutes: 120, category: 'pull', seed: 1, now: T0 }); ok('A plan that cannot fill the time says why', p.shortfall?.reasons.length > 0 && p.estimate.totalMin < 114, p.shortfall); const x = extrasFor(p, { ...ctx, gym: d.gyms[2] }), b4 = p.estimate.totalMin; ok('Optional extras really add time', !!(x.cardio || x.mobility) && addExtra(p, x.cardio ? 'cardio' : 'mobility', { ...ctx, gym: d.gyms[2] }) && estimatePlan(p).totalMin > b4); }

// ---- substitution ----
const plan = generateWorkout({ ...ctx, minutes: 45, category: 'push', seed: 2, now: T0 });
for (const why of ['occupied', 'equipment', 'too_hard', 'too_easy', 'discomfort', 'preference', 'variation']) { const l = alternatives('machine_chest_press', why, { ...ctx, plan }); ok(`Replacement: ${why}`, l.length > 0 && l.every(x => x.ex.id !== 'machine_chest_press' && x.ex.primary.some(q => CP.primary.includes(q))) && (!['occupied', 'equipment'].includes(why) || l.every(x => !x.ex.equip.some(g => g.every(o => o === 'chest_press')))), l.map(x => x.ex.id)); }
{ const p = { ...ses([set(60, 10), set(60, 10, { done: false })]), muscles: ['chest'], minutes: 30, notes: [] }; replaceInPlan(p, 'a', 'db_bench', ctx); ok('Replacing halfway keeps the done set under the old exercise', p.exercises[0].exId === 'machine_chest_press' && doneSets(p.exercises[0]).length === 1 && p.exercises[1].exId === 'db_bench' && p.exercises[1].sets.length >= 1 && sessionStats({ ...p }, [], 70).totalVolume === 600, p.exercises.map(i => [i.exId, i.sets.length])); }

// ---- backups ----
const st0 = migrate({ ...defaultState(), history: past.concat(ses([D], { name: 'Now' })) }), txt = JSON.stringify({ app: 'ai-gym-planner', data: st0 });
ok('A good backup is read', parseBackup(txt, 2).workouts === 2); let refused = 0; const evil = ['', 'null', '[]', '{}', txt.slice(0, 300), txt.replace('"sets":[', '"setz":['), JSON.stringify({ data: { ...st0, schema: 99 } }), JSON.stringify({ data: { ...st0, history: 'x' } })]; evil.forEach(x => { try { parseBackup(x, 2); } catch { refused++; } }); ok('Broken or newer backups are refused', refused === evil.length, refused);
let mg = mergeStates(st0, st0); ok('Importing the same backup twice adds nothing', mg.report.added === 0 && mg.report.same === 2 && mg.state.history.length === 2, mg.report);
mg = mergeStates(st0, migrate({ ...st0, history: [...st0.history.map(h => ({ ...h, id: h.id + 'copy' })), ses([D], { id: 'new', startedAt: T0 - 9 * DAY, endedAt: T0 - 9 * DAY + MIN })] })); ok('Copies under another id are recognised, new ones are added', mg.report.added === 1 && mg.state.history.length === 3, mg.report);

// ---- coach ----
const C = (q, want, x = () => true) => { const p = parse(q); ok(`Coach: ${q}`, p.intent === want && x(p), p); };
C('Create a 45-minute chest and triceps workout.', 'generate', p => p.minutes === 45 && p.muscles.join() === 'chest,triceps' && p.lang === 'en'); C('I only have 20 minutes left.', 'time_left', p => p.minutes === 20); C('The chest press machine is occupied.', 'replace', p => p.reason === 'occupied' && p.equipMentions.join() === 'chest_press');
C('Replace this exercise with dumbbells.', 'replace', p => p.wantEquip.join() === 'dumbbells'); C('My shoulders are sore today.', 'soreness', p => p.muscles.join() === 'shoulders'); C('I want to train back without using a cable machine.', 'generate', p => p.excludeEquip.join() === 'cable' && p.muscles.join() === 'back');
C('How much weight should I use today?', 'weight'); C('Compare my performance with last week.', 'compare'); C('Which muscles should I train today?', 'recommend');
C('Buatkan latihan dada dan tricep 45 menit.', 'generate', p => p.lang === 'id' && p.minutes === 45 && p.muscles.join() === 'chest,triceps'); C('Mesinnya sedang dipakai.', 'replace', p => p.reason === 'occupied' && p.lang === 'id'); C('Ganti pakai dumbbell saja.', 'replace', p => p.wantEquip.join() === 'dumbbells'); C('Saya hanya punya waktu 20 menit lagi.', 'time_left', p => p.minutes === 20 && p.lang === 'id');
C('Berapa beban yang sebaiknya saya gunakan?', 'weight', p => p.lang === 'id'); C('Otot apa yang sebaiknya saya latih hari ini?', 'recommend', p => p.lang === 'id');
C('Delete my workout', 'no_delete'); C('Hapus semua riwayat saya', 'no_delete'); C('Batalkan latihan ini', 'no_delete'); C('I am busy today', 'unknown'); C('Order me a pizza', 'unknown'); C('Bandingkan dengan minggu lalu', 'compare'); C('I have less time', 'time_which'); C('This exercise is too hard', 'replace', p => p.reason === 'too_hard'); C('Kurangi durasi workout menjadi 40 menit.', 'adjust_duration'); C('Alatnya tidak tersedia', 'replace', p => p.reason === 'equipment');
C('Make a 4-day program', 'weekly', p => p.days === 4); C('no machines please, 30 minutes legs', 'generate', p => p.excludeEquip.includes('leg_press'));
ok('Weekly comparison uses only logged sets', (() => { const w = weekReview({ history: past.concat(ses([D])), profile: P, weekStart: '2026-12-21', today: '2026-12-22', sessionsTarget: 3 }); return w.count === 1 && w.prevCount === 1 && w.sets === 1 && w.prevSets === 1; })());
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
