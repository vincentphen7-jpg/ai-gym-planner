// Checks for version 1.11: the ready-made programmes. Run like scenarios.mjs.
import { chromium } from 'playwright';
import { DAYS, PROGRAMMES, followedId } from '../js/data/programme.js';
import { getExercise, canDo } from '../js/data/exercises.js';
import { buildProgrammePlan, nextProgrammeDay, programmeWeek, suggestProgramme } from '../js/engine/programme.js';
import { programmeWeekPlan, syncWeek } from '../js/engine/weekly.js';
import { CATEGORIES, gymEquipSet, limitedIds } from '../js/engine/generator.js';
import { LIMITS } from '../js/engine/limits.js';
import { cleanInput } from '../js/engine/validate.js';
import { defaultState } from '../js/store.js';
let n = 0, fails = 0; const ok = (t, c, i = '') => { n++; if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', t, c ? '' : JSON.stringify(i)); };
const d = defaultState(), now = new Date('2027-01-06T10:00').getTime(), DAY = 864e5, ids = Object.keys(PROGRAMMES);
const did = (prog, ago) => ({ id: prog + ago, prog, category: DAYS[prog].category, startedAt: now - ago * DAY - 3e6, endedAt: now - ago * DAY, exercises: [{ exId: 'plank', sets: [{ done: true, type: 'working', reps: 10 }] }] });

// ---- content ----
const specs = Object.values(DAYS).flatMap(x => [...x.short, ...x.long]);
ok('Every exercise and swap exists', specs.every(i => [i.id, ...i.alt].every(x => getExercise(x))), specs.flatMap(i => [i.id, ...i.alt]).filter(x => !getExercise(x)));
ok('Day keys are unique', Object.keys(DAYS).length === ids.reduce((a, k) => a + Object.keys(PROGRAMMES[k].days).length, 0));
ok('Every day has a known kind and a free weekday', ids.every(k => { const l = Object.values(PROGRAMMES[k].days); return l.every(x => CATEGORIES[x.category]) && new Set(l.map(x => x.weekday)).size === l.length; }));
const floor = new Set(['dumbbells', 'bodyweight']); ok('The dumbbell programme needs only dumbbells', Object.values(PROGRAMMES.dumbbell.days).every(x => [...x.short, ...x.long].every(i => [i.id, ...i.alt].some(y => canDo(getExercise(y), floor)))));

// ---- every session in every gym, with every limitation ----
const bad = [], own = []; let sessions = 0;
for (const gym of d.gyms) for (const day of Object.keys(DAYS)) for (const v of [30, 60]) for (const part of [null, ...Object.keys(LIMITS)]) {
  const profile = { ...d.profile, experience: 'intermediate', injuries: part ? [part] : [], limitLevel: part ? { [part]: 'full' } : {} };
  const p = buildProgrammePlan(day, v, { profile, gym, now, history: [did(day, 30)] }), l = p.exercises.map(i => i.exId), no = limitedIds(profile), eq = gymEquipSet(gym); sessions++;
  if (!l.length || new Set(l).size < l.length || l.some(x => no.has(x) || !canDo(getExercise(x), eq)) || p.estimate.totalMin > (v === 60 ? 62 : 42)) bad.push([gym.name, day, v, part, Math.round(p.estimate.totalMin), l.join()]);
  if (!part && gym === d.gyms[0] && l.join() !== [...DAYS[day].short, ...(v === 60 ? DAYS[day].long : [])].map(i => i.id).concat(DAYS[day].cardio ? 'bike' : []).join()) own.push([day, l.join()]);
}
ok(`${sessions} sessions: filled, nothing repeated, limited or missing at the gym, and in time`, !bad.length, bad.slice(0, 6));
ok('A full gym gets every day as written', !own.length, own);

// ---- order, weeks and switching ----
ok('Each programme keeps its own place', nextProgrammeDay([did('full_a', 3), did('upper_a', 2)], 'full_body') === 'full_b' && nextProgrammeDay([did('full_a', 3), did('upper_a', 2)]) === 'lower_a' && nextProgrammeDay([did('upper_a', 2)], 'strength') === 'str_a');
ok('And its own week', programmeWeek([did('upper_a', 30)], now, 'strength') === 1 && programmeWeek([did('upper_a', 28)], now) === 5);
for (const id of ids) {
  const start = new Date('2027-01-04T00:00'), plan = programmeWeekPlan(false, start, [], id), { order } = PROGRAMMES[id];
  const fresh = JSON.parse(JSON.stringify(plan)); syncWeek(fresh, [did(order[0], 2)], '2027-01-11');
  ok(`${id}: a week in order, and the next one goes on where it stopped`, plan.sessions.map(s => s.prog).join() === order.join() && followedId(fresh) === id && fresh.weekStart === '2027-01-11' && fresh.sessions[0].prog === order[1 % order.length], fresh);
}
ok('A plan from before 1.11 is Upper/Lower', followedId({ split: 'programme' }) === 'upper_lower' && followedId({ split: 'ppl' }) === null && followedId(null) === null);
ok('A backup with an unknown programme is cleaned', followedId(cleanInput({ split: 'programme', programme: 'constructor' })) === 'upper_lower' && cleanInput({ programme: 'busy' }).programme === 'busy');
const sug = (p, g = 0) => suggestProgramme({ ...d.profile, ...p }, d.gyms[g]);
ok('The suggestion follows days, goal and gym', [sug({ freq: '2' }), sug({ freq: '3' }), sug({ freq: '4-5' }), sug({ freq: '5' }), sug({ freq: '3' }, 2), sug({ goal: 'strength', experience: 'intermediate' }), sug({ goal: 'strength' })].join() === 'busy,full_body,upper_lower,five_day,dumbbell,strength,full_body');

// ---- in the app ----
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), SHOTS = process.env.SHOTS;
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' }), p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.clock.install({ time: new Date('2027-01-04T09:00') }); // a Monday
await p.goto(process.env.APP_URL || 'http://localhost:8080/index.html'); await p.waitForTimeout(400);
await p.evaluate(() => window.__gym.store.update(s => { s.profile.setup = true; }));
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(80); await p.clock.runFor(100); }, tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(80); await p.clock.runFor(100); };
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get()))), shot = async f => { if (SHOTS) { await p.clock.runFor(4000); await p.waitForTimeout(350); await p.screenshot({ path: `${SHOTS}/${f}.png` }); } };
await hash('home'); await tap('.others a[href="#programmes"]');
ok('Home opens the list, the suggestion first', await p.locator('[data-a=progView]').count() === ids.length && /Suggested/.test(await p.locator('[data-a=progView][data-id=full_body]').innerText()) && await p.locator('[data-a=progView]').first().getAttribute('data-id') === 'full_body'); await shot('list');
await tap('[data-id=full_body]'); ok('A programme opens with its days', await p.locator('.exlines').count() === 3 && await p.locator('[data-c=progExtra]').count() === 0); await shot('full-body');
await p.goBack(); await p.waitForTimeout(100); ok('Back returns to the list', await p.locator('[data-a=progView]').count() === ids.length); await tap('[data-id=full_body]');
await tap('[data-a=progFollow]'); let s = await S(); ok('Following it makes the week', followedId(s.weekPlan) === 'full_body' && s.weekPlan.sessions.map(x => x.prog).join() === 'full_a,full_b,full_c');
await hash('home'); ok('Home shows today\'s session', /Full Body A/.test(await p.locator('.hero h1').innerText()) && /Full Body programme/.test(await p.locator('.hero .why').innerText())); await shot('home');
await hash('week'); ok('The week names the programme', /Full Body programme/.test(await p.locator('#main').innerText()));
await hash('home'); await tap('[data-a=progOpen]'); s = await S(); ok('Start opens that plan', s.draft.prog === 'full_a' && s.draft.exercises.length === 4); await shot('plan');
await hash('programmes'); ok('The followed one is marked and first', /Your programme/.test(await p.locator('[data-a=progView]').first().innerText())); await tap('[data-id=dumbbell]'); await tap('[data-a=progFollow]');
ok('Switching asks first and names the old one', /Full Body programme/.test(await p.locator('.modal').first().innerText())); await tap('[data-a=progFollowGo]'); ok('Then switches', followedId((await S()).weekPlan) === 'dumbbell');
await p.reload(); await p.waitForTimeout(400); await hash('programme'); ok('Still followed after a reload', /Dumbbell programme/.test(await p.locator('h2').first().innerText()) && await p.locator('[data-a=progStop]').count() === 1);
await tap('[data-a=progStop]'); ok('Stop following keeps the page open', !(await S()).weekPlan && /Dumbbell programme/.test(await p.locator('h2').first().innerText()));
await p.evaluate(() => window.__gym.store.update(s => { s.settings.lang = 'id'; })); await p.reload(); await p.waitForTimeout(400); await hash('programmes'); ok('In Indonesian too', /Program siap pakai/.test(await p.locator('h2').first().innerText())); await shot('list-id');
for (const w of [320, 430]) { await p.setViewportSize({ width: w, height: 800 }); for (const r of ['programmes', 'programme']) { await hash(r); ok(`${r} fits ${w} px`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); } }
ok('No errors', !errs.length, errs);
await b.close(); console.log(`\n${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
