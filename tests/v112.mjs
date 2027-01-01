// Checks for version 1.12: the muscle growth and fat loss programmes. Run like scenarios.mjs.
import { chromium } from 'playwright';
import { DAYS, PROGRAMMES } from '../js/data/programme.js';
import { getExercise } from '../js/data/exercises.js';
import { buildProgrammePlan, suggestProgramme } from '../js/engine/programme.js';
import { defaultState } from '../js/store.js';
let n = 0, fails = 0; const ok = (t, c, i = '') => { n++; if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', t, c ? '' : JSON.stringify(i)); };
const d = defaultState(), now = Date.now();
const plan = (day, v, gym = d.gyms[0], profile = d.profile) => buildProgrammePlan(day, v, { profile, gym, now, history: [{ id: 'x', prog: day, startedAt: now - 30 * 864e5, endedAt: now - 30 * 864e5, exercises: [] }] });
// Weekly sets, counted like the app does: half a set for muscles that only help.
const week = (id, v) => { const s = {}; for (const k of PROGRAMMES[id].order) for (const it of plan(k, v).exercises) { const e = getExercise(it.exId), c = it.sets.filter(x => x.type !== 'warmup').length, add = (m, x) => { s[m] = (s[m] || 0) + x; }; e.primary.forEach(m => add(m, c)); e.secondary.forEach(m => add(m, c / 2)); } s.chest = (s.chest || 0) + (s.upper_chest || 0); return s; };
const g = week('growth', 60), BIG = ['chest', 'lats', 'back', 'quads', 'hamstrings', 'glutes', 'biceps', 'triceps'];
console.log('growth 60', JSON.stringify(g)); console.log('fat loss 60', JSON.stringify(week('fat_loss', 60)), '30', JSON.stringify(week('fat_loss', 30)));
ok('Muscle growth: 10 or more sets a week for every big muscle', BIG.every(m => g[m] >= 10), BIG.filter(m => !(g[m] >= 10)).map(m => [m, g[m]]));
ok('And not far too many', BIG.every(m => g[m] <= 20), g);
for (const k of ['growth', 'fat_loss']) for (const v of [30, 60]) { const t = PROGRAMMES[k].order.map(x => Math.round(plan(x, v).estimate.totalMin)); console.log(k, v, t.join(' ')); ok(`${k}: the ${v} minute version fits`, t.every(x => x <= (v === 60 ? 60 : 37)), t); }
ok('Fat loss ends with 10 or 15 minutes of cardio', PROGRAMMES.fat_loss.order.every(k => [30, 60].every((v, i) => { const l = plan(k, v).exercises.at(-1); return l.exId === 'bike' && l.sets.length === 1 && l.repMax === [10, 15][i] && l.sets[0].targetReps === [10, 15][i]; })));
const home = plan('cut_upper_a', 30, d.gyms[3]); ok('No cardio machine: a walk is suggested, no jumping', home.notes.some(x => /walk briskly for 10/.test(x)) && home.exercises.every(i => !getExercise(i.exId).pattern.startsWith('cardio')), home.notes);
const sug = (p, i = 0) => suggestProgramme({ ...d.profile, ...p }, d.gyms[i]);
ok('Suggested by goal', [sug({ goal: 'recomp', freq: '4-5' }), sug({ goal: 'muscle', freq: '4' }), sug({ goal: 'fat_loss', freq: '4' }), sug({ goal: 'fat_loss', freq: '2' }), sug({ goal: 'muscle', freq: '3' }), sug({ goal: 'fat_loss', freq: '4' }, 2)].join() === 'growth,growth,fat_loss,busy,full_body,dumbbell', [sug({ goal: 'fat_loss', freq: '4' }, 2)]);

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), SHOTS = process.env.SHOTS;
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' }), p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(process.env.APP_URL || 'http://localhost:8080/index.html'); await p.waitForTimeout(400);
await p.evaluate(() => window.__gym.store.update(s => { Object.assign(s.profile, { setup: true, goal: 'fat_loss', freq: '4' }); }));
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(80); }, tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(80); }, shot = async f => { if (SHOTS) { await p.waitForTimeout(3500); await p.screenshot({ path: `${SHOTS}/${f}.png` }); } };
await hash('programmes'); ok('Fat loss is suggested first', await p.locator('[data-a=progView]').first().getAttribute('data-id') === 'fat_loss'); await shot('p-list');
await tap('[data-id=fat_loss]'); const t = await p.locator('#main').innerText(); ok('It explains why, and shows the cardio', /Why this works/.test(t) && /10 \/ 15 min/.test(t)); await shot('p-fat');
await tap('[data-a=progOpen][data-v="60"]'); await tap('[data-a=startDraft]'); ok('A session with cardio starts', await p.evaluate(() => window.__gym.store.get().active?.exercises.at(-1).repMax) === 15);
await p.evaluate(() => window.__gym.store.update(s => { s.active = null; })); await hash('programmes'); await tap('[data-id=growth]'); await shot('p-growth');
await p.setViewportSize({ width: 320, height: 800 }); ok('Fits 320 px', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
ok('No errors', !errs.length, errs); await b.close(); console.log(`\n${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
