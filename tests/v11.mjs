// Checks for version 1.1. Run like scenarios.mjs. Dates are fixed so week logic is repeatable.
import { openPage } from './pages.mjs';
import { chromium } from 'playwright';
import fs from 'fs';
const URL = process.env.APP_URL || 'http://localhost:8080/index.html', SHOTS = process.env.SHOTS;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const p = await ctx.newPage();
await p.clock.install({ time: new Date('2026-12-22T09:00:00') }); // a Tuesday
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
const res = []; const ok = (n, c, i = '') => res.push([c ? 'PASS' : 'FAIL', n, typeof i === 'string' ? i : JSON.stringify(i)]);
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
const tick = ms => p.clock.runFor(ms);
const click = async s => { await openPage(p, s); await p.locator(s).first().click(); await tick(100); };
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(60); await tick(100); };
const shot = async n => { if (SHOTS) { await tick(4000); await p.waitForTimeout(350); await p.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const test = async (n, f) => { try { await f(); } catch (e) { ok(n, false, 'threw: ' + e.message.split('\n')[0]); await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); } };

// Data saved by version 1.0 must survive the update.
const old = JSON.parse(fs.readFileSync(new globalThis.URL('fixtures/v1.0-state.json', import.meta.url)));
await p.goto(new globalThis.URL('manifest.webmanifest', URL).href); await p.evaluate(s => localStorage.setItem('gymplanner.v1', JSON.stringify(s)), old); await p.goto(URL); await p.waitForTimeout(400);
await test('upgrade', async () => { const s = await S(); ok('Upgrade keeps v1.0 data', s.history.length === old.history.length && s.templates.length === old.templates.length && s.history[0].summary.stats.totalVolume === old.history[0].summary.stats.totalVolume && Array.isArray(s.measurements) && !!s.backup, `${s.history.length} workouts, ${s.templates.length} template`);
  for (const r of ['home', 'summary', 'progress', 'review', 'templates', 'week', 'programme', 'profile', 'library', 'coach']) { await hash(r); if (await p.getByText('Something went wrong').count()) ok('screen ' + r, false); } });

const reset = async () => { await p.evaluate(() => { localStorage.clear(); window.__gym.store.reset(); window.__gym.store.update(s => { s.profile.setup = true; }); }); await hash('home'); };
await test('programme', async () => {
  await reset(); await shot('home'); await hash('programme'); await shot('programme');
  await click('[data-a=progFollow]'); let s = await S();
  ok('Programme becomes the weekly plan, Monday moved to today', s.weekPlan.split === 'programme' && s.weekPlan.sessions.filter(x => x.status === 'planned').map(x => x.prog).join() === 'upper_a,lower_a,upper_b,lower_b' && s.weekPlan.sessions.find(x => x.status === 'planned').date === '2026-12-22');
  await hash('home'); await shot('home-following'); await click('[data-a=progOpen][data-v="30"]'); s = await S();
  ok('30 min Upper A, 2 easy sets in week 1', s.draft.name === 'Upper A' && s.draft.exercises.map(i => i.exId).join() === 'machine_chest_press,lat_pulldown,seated_cable_row,seated_db_press' && s.draft.exercises.every(i => i.sets.filter(x => x.type !== 'warmup').length === 2) && s.draft.exercises[0].repMin === 6);
  await shot('plan'); });
await test('typing', async () => {
  await click('[data-a=startDraft]'); await shot('active');
  const w = p.locator('.now input').nth(0), r = p.locator('.now input').nth(1);
  await w.fill('22.5'); await r.fill('9'); await click('[data-a=addSet]');
  const a = [await w.inputValue(), await r.inputValue()];
  await click('[data-a=setMore]'); await click('.setmore [data-a=stepW][data-v="5"]'); await click('[data-a=togglePlanEdit]'); await click('[data-a=togglePlanEdit]');
  const c = await w.inputValue(); await p.reload(); await p.waitForTimeout(300);
  const d = [await w.inputValue(), await r.inputValue()];
  await click('[data-a=doneSet]'); const set = (await S()).active.exercises[0].sets[0];
  ok('Typed values survive Add set, +5 and a reload', a.join() === '22.5,9' && c === '27.5' && d.join() === '27.5,9' && set.weight === 27.5 && set.reps === 9 && !set.typed, { a, c, d, saved: [set.weight, set.reps] }); });
await test('rest', async () => {
  await shot('active-rest'); ok('Rest timer runs inside the workout', /^\d:\d\d$/.test(await p.locator('#resttile #restLeft').textContent()) && !(await p.locator('#restbar').count()));
  await p.locator('.now input').nth(1).fill('7');
  await hash('progress'); const box = await p.locator('#restbar').boundingBox(); ok('Rest timer is a small bar on other tabs', box.height < 80, `${Math.round(box.height)} px high`); await shot('progress-rest');
  await click('[data-a=restAdj][data-v="-15"]'); await tick(180000);
  ok('Alerts on another tab when rest ends', !(await S()).active.rest && (await p.locator('#restbar').count()) === 0 && (await p.locator('#toast').textContent()).includes('Rest is over'));
  await hash('active'); ok('Typing kept while the timer ran out', await p.locator('.now input').nth(1).inputValue() === '7'); });
await test('notes', async () => {
  await openPage(p, '[data-c=exSetup]'); await p.fill('[data-c=exSetup]', 'seat 4'); await p.locator('[data-c=exSetup]').blur();
  await click('[data-a=plates]'); await p.fill('#plTotal', '40'); await shot('warmup'); await click('.x'); });
await test('idle end', async () => {
  const last = (await S()).active.lastDoneAt; await tick(1000); await p.clock.fastForward(14 * 3600000); await tick(500);
  await click('[data-a=finishAsk]'); await shot('finish-idle'); await click('[data-a=finishGo]');
  const h = (await S()).history[0], min = (h.endedAt - h.startedAt) / 60000;
  ok('Workout left open 14 h ends at the last set', h.endedAt === last + 60000 && min < 10 && h.summary.calories.total < 100, `${min.toFixed(1)} min, ${Math.round(h.summary.calories.total)} kcal`); });
await test('ticks', async () => {
  let s = await S(); ok('Upper A ticked in the plan', s.weekPlan.sessions.find(x => x.status === 'done')?.prog === 'upper_a');
  await hash('home'); await click('[data-a=progOpen]'); s = await S(); ok('Next session is Lower A', s.draft.name === 'Lower A');
  await p.evaluate(async () => { const wf = await import('./js/workflow.js'); wf.generate({ minutes: 30, category: 'upper' }); wf.programme('upper_a', 30); }); await hash('home'); await hash('plan');
  ok('Machine note shows in the next plan', (await p.locator('.pcard').first().textContent()).includes('seat 4')); });
await test('zero', async () => {
  await click('[data-a=startDraft]'); const n = (await S()).history.length; await click('[data-a=finishAsk]'); await shot('finish-zero');
  const save = await p.locator('[data-a=finishGo]').count(); await click('[data-a=discardAsk]'); await click('[data-a=discardGo]');
  const s = await S(); ok('Empty workout cannot be saved', !save && s.history.length === n && !s.active); });
await test('cardio tick', async () => {
  await p.evaluate(async () => { const st = window.__gym.store; st.update(s => { s.history.push({ ...s.history[0], id: 'car', prog: undefined, name: 'Cardio', category: 'cardio', startedAt: Date.now() - 6e5, endedAt: Date.now(), exercises: [{ uid: 'c', exId: 'bike', name: 'Bike', repMin: 10, repMax: 10, rest: 0, sets: [{ n: 1, type: 'working', weight: '', reps: 10, targetReps: 10, done: true }] }], summary: null }); }); (await import('./js/workflow.js')).syncWeekPlan(); });
  const s = await S(); ok('Cardio does not tick off Lower A', s.weekPlan.sessions.filter(x => x.status === 'done').length === 1); });
await test('next week', async () => {
  await p.clock.fastForward(7 * 86400000); await hash('week'); const s = await S();
  ok('Plan continues next week from the next session', s.weekPlan.weekStart === '2026-12-28' && s.weekPlan.split === 'programme' && s.weekPlan.sessions.filter(x => x.status === 'planned').map(x => x.prog).join() === 'lower_a,upper_b,lower_b,upper_a', s.weekPlan.sessions.map(x => `${x.date.slice(5)} ${x.prog} ${x.status}`)); await shot('week'); });
await test('plates', async () => {
  await p.evaluate(async () => { const st = window.__gym.store; st.update(s => { s.profile.injuries = []; }); (await import('./js/workflow.js')).programme('lower_b', 60); }); await hash('plan');
  const u = (await S()).draft.exercises[0].uid; await click(`[data-a=toggleCard][data-uid="${u}"]`); await click(`[data-a=plates][data-uid="${u}"]`); await p.fill('#plTotal', '67.5'); await tick(50);
  const t = await p.locator('.platebox b').textContent(); await shot('plates'); await click('[data-a=plAdd]');
  const sets = (await S()).draft.exercises[0].sets; ok('Plates for 67.5 kg on a 20 kg bar', t === '20 + 2.5 + 1.25', t); ok('Warm-up sets added in front', sets[0].type === 'warmup' && sets[0].weight === 35 && sets[1].weight === 50, sets.map(x => x.weight)); });
await test('import', async () => {
  const before = await S(); const imp = async t => { await hash('profile'); await click('[data-a=impPaste]'); await p.fill('[name=t]', t); await click('.modal form .btn'); };
  const good = await p.evaluate(() => window.__gym.store.exportJSON()); let safe = true;
  for (const bad of ['{"profile":{},"history":[{}]}', good.slice(0, good.length / 2), '[]', 'null', '{}', good.replace(/"sets": \[/, '"setz": [')]) { await imp(bad); if (await p.locator('[data-a=impReplace]').count()) safe = false; await click('.modal .btn'); }
  const now = await S(); ok('Damaged backups are refused, data untouched', safe && JSON.stringify(now.history) === JSON.stringify(before.history));
  const o = JSON.parse(good); o.data.history = o.data.history.slice(0, 1); await imp(JSON.stringify(o)); await shot('import'); await click('[data-a=impReplace]'); await click('[data-a=impGo]'); const mid = (await S()).history.length;
  await click('#toast button'); ok('Good backup restores and can be undone', mid === 1 && (await S()).history.length === before.history.length, `${before.history.length} → ${mid} → ${(await S()).history.length}`); });
await test('backup', async () => {
  await p.evaluate(() => window.__gym.store.update(s => { s.backup = { lastAt: Date.now() - 20 * 86400000, count: 0, snoozeUntil: null }; })); await hash('home');
  const a = await p.locator('.backup').count(); await shot('backup'); const dl = p.waitForEvent('download', { timeout: 5000 }); await click('.backup [data-a=expJson]'); await dl; await click('.x');
  ok('Backup reminder shows, then clears after backup', a === 1 && await p.locator('.backup').count() === 0); });
await test('body', async () => {
  await hash('progress'); await p.fill('[name=waist]', '86'); await p.fill('[name=arm]', '33'); await click('[data-s=logBody] .btn'); await p.clock.fastForward(21 * 86400000); await hash('home'); await hash('progress');
  await p.fill('[name=waist]', '84'); await click('[data-s=logBody] .btn'); const s = await S(); const c = p.locator('.card', { has: p.locator('[data-s=logBody]') }); await c.scrollIntoViewIfNeeded(); await shot('body');
  ok('Waist and arm saved with a recomposition note', s.measurements.length === 2 && (await c.textContent()).includes('fits recomposition')); });
await test('review', async () => {
  await p.evaluate(() => { const st = window.__gym.store; st.update(s => { s.history[0].exercises[0].sets.forEach(x => { x.done = true; x.weight = 25; x.reps = 8; }); const h = JSON.parse(JSON.stringify(s.history[0])); h.id = 'rv'; h.startedAt = Date.now() - 18e5; h.endedAt = Date.now() - 1000; h.exercises[0].sets.forEach(x => { x.done = true; x.weight = 32.5; x.reps = 10; }); s.history.push(h); }); }); await hash('home'); await hash('review'); await shot('review');
  const t = await p.locator('#main').textContent(); ok('Weekly review shows improvement', t.includes('Machine Chest Press+') && t.includes('Focus')); });
await test('indonesian', async () => {
  await p.evaluate(() => { const st = window.__gym.store; st.update(s => { s.settings.lang = 'id'; s.profile.injuries = ['ankle_foot']; }); }); await p.reload(); await p.waitForTimeout(300); const left = {};
  for (const h of ['home', 'workout', 'plan', 'programme', 'week', 'review', 'summary', 'progress', 'profile', 'coach']) { await hash(h); await shot('id-' + h); const t = await p.evaluate(() => document.querySelector('#main').innerText); const hits = [...new Set(t.split('\n').filter(l => /\b(the|your|you|this|days|with|week|and|scheduled|Avoid|when|of|for|last|no|is|are|to|vs)\b/i.test(l)))]; if (hits.length) left[h] = hits; }
  ok('No English sentences left on Indonesian screens', !Object.keys(left).length, left); });

console.log(res.map(r => r.join(' | ')).join('\n')); console.log(errs.length ? 'PAGE ERRORS:\n' + [...new Set(errs)].join('\n') : 'No page errors');
await b.close(); process.exit(res.some(r => r[0] === 'FAIL') || errs.length ? 1 : 0);
