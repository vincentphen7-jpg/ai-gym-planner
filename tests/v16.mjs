// The 28 functional checks for 1.6 that need a browser, plus regression tests. Real clicks, Chromium only.
// Serve the folder on :8080, then: node tests/v16.mjs   (offline, updates and full storage: tests/v16-offline.mjs)
import { openPage } from './pages.mjs';
import { chromium } from 'playwright';
import fs from 'node:fs';
const URL_ = process.env.APP_URL || 'http://localhost:8080/index.html';
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let n = 0, fails = 0; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + (typeof info === 'string' ? info : JSON.stringify(info))}`); };
const errs = []; let ctx, p;
const open = async (state, time = '2026-12-22T10:00:00') => {
  await ctx?.close(); ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); p = await ctx.newPage(); watch(p);
  await p.clock.install({ time: new Date(time) });
  if (state) { await p.goto(new URL('manifest.webmanifest', URL_).href); await p.evaluate(s => localStorage.setItem('gymplanner.v1', typeof s === 'string' ? s : JSON.stringify(s)), state); }
  await p.goto(URL_); await p.waitForFunction(() => window.__booted);
};
const watch = q => { q.on('pageerror', e => errs.push(e.message)); q.on('console', m => m.type() === 'error' && !/ERR_/.test(m.text()) && errs.push(m.text())); };
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get()))), tick = ms => p.clock.runFor(ms), click = async (s, i = 0) => { await openPage(p, s); await p.locator(s).nth(i).click(); await tick(120); };
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(40); await tick(120); }, text = s => p.locator(s).first().innerText(), has = s => p.locator(s).count();
const test = async (name, f) => { try { await f(); } catch (e) { ok(name, false, 'threw: ' + e.message.split('\n')[0]); await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); } };
const doSet = async (w, r) => { await openPage(p, '.dome'); if (w != null) await p.locator('.now input').nth(0).fill(String(w)); if (r != null) await p.locator('.now input').nth(1).fill(String(r)); await tick(500); await click('[data-a=doneSet]'); };
const gen = (cat, min = 45) => p.evaluate(([category, minutes]) => import('./js/workflow.js').then(w => { w.generate({ category, minutes, seed: 3 }); }), [cat, min]);
const done = s => s.exercises.map(i => [i.exId, i.sets.filter(x => x.done)]).filter(x => x[1].length);
const finish = async () => { await click('[data-a=finishAsk]'); await click('[data-a=finishGo]'); };

await open();
await test('start and log', async () => {
  await gen('push'); await hash('plan'); await click('[data-a=startDraft]'); let s = await S();
  ok('1 Start a workout', !!s.active && /#active/.test(p.url()));
  ok('Warm-up is asked, not assumed', await has('[data-a=warmDone]') === 2 && s.active.actual.warmup === null);
  await click('[data-a=warmDone]'); ok('Warm-up can be confirmed', (await S()).active.actual.warmup > 0 && !await has('[data-a=warmDone]'));
  await tick(5 * 60e3); await doSet(40, 10); await tick(100e3); await doSet(40, 9); s = await S();
  ok('2 Complete multiple sets', done(s.active)[0][1].map(x => [x.weight, x.reps].join('×')).join() === '40×10,40×9', done(s.active)); });
await test('double tap', async () => {
  await tick(60e3); const before = done((await S()).active)[0][1].length; await openPage(p, '.dome'); await p.locator('[data-a=doneSet]').first().dblclick(); await tick(200);
  ok('26 A double tap on Set done logs one set', done((await S()).active).reduce((a, x) => a + x[1].length, 0) === before + 1);
  await click('[data-a=undoSet]'); ok('11 Undo a completed set', done((await S()).active)[0][1].length === before); });
await open();
await test('replace flow', async () => {
  await gen('push'); await hash('plan'); await click('[data-a=startDraft]'); await tick(3e5); await doSet(40, 10); const s0 = await S(), old = s0.active.exercises[s0.active.cur], was = JSON.stringify(done(s0.active));
  await click('[data-a=replace]'); await tick(200); const reasons = await p.locator('.modal .chip').allInnerTexts();
  ok('All seven reasons are offered', ['occupied', 'unavailable', 'difficult', 'easy', 'pain', 'preference', 'variation'].every(x => reasons.join('|').toLowerCase().includes(x)), reasons);
  await p.locator('.modal .chip', { hasText: 'Equipment unavailable' }).click(); await tick(200); ok('Unavailable is for this workout only', /this workout only/.test(await text('.modal')) && !await has('.modal [data-c=repRemember]'));
  await click('.modal [data-a=repPick]'); const s = await S();
  ok('3 Replace halfway keeps the done set', JSON.stringify(done(s.active)) === was && s.active.exercises[s.active.cur].exId !== old.exId, [was, done(s.active)]);
  ok('Gym and preferences stay as they were', JSON.stringify(s.gyms) === JSON.stringify(s0.gyms) && JSON.stringify(s.profile) === JSON.stringify(s0.profile) && s.active.unavailable?.length > 0, s.active.unavailable); });
await test('skip', async () => {
  await tick(90e3); await doSet(30, 12); const s0 = await S(), it = s0.active.exercises[s0.active.cur]; const all = done(s0.active).reduce((a, x) => a + x[1].length, 0);
  await click('[data-a=skipCur]'); const s = await S(); ok('4 Skip remaining sets keeps the done ones', s.active.exercises.find(i => i.uid === it.uid).skipped && done(s.active).reduce((a, x) => a + x[1].length, 0) === all); });
await test('time', async () => {
  const before = JSON.stringify(done((await S()).active)); await click('[data-a=timeLeft]'); const t = await text('.modal'); ok('Time choices', ['10', '15', '20', '30'].every(m => t.includes(`I have ${m} minutes left`)) && t.includes('I have more time') && /Custom remaining time/.test(t), t);
  await click('[data-a=timeGo][data-v="10"]'); let s = await S(); const left = await p.evaluate(() => import('./js/workflow.js').then(w => w.remainingSec(window.__gym.store.get().active) / 60));
  ok('5 Change duration: about 10 minutes left, done sets unchanged', left > 7 && left < 11 && JSON.stringify(done(s.active)) === before, left);
  await click('#toast button'); s = await S(); ok('The change can be undone', await p.evaluate(() => import('./js/workflow.js').then(w => w.remainingSec(window.__gym.store.get().active) / 60)) > left + 3 && JSON.stringify(done(s.active)) === before);
  await click('[data-a=timeLeft]'); await p.fill('.modal [name=m]', '25'); await click('.modal form .btn'); ok('Custom time works', Math.abs(await p.evaluate(() => import('./js/workflow.js').then(w => w.remainingSec(window.__gym.store.get().active) / 60)) - 25) < 2.5); });
await test('pause', async () => {
  const el = () => p.evaluate(() => import('./js/workflow.js').then(w => w.elapsedMs(window.__gym.store.get().active))); const a = await el(); await click('[data-a=pause], [data-a=togglePause]'); await tick(20 * 60e3); const c = await el(); await click('[data-a=pause], [data-a=togglePause]'); await tick(60e3); const e = await el();
  ok('6 Pause and resume: 20 paused minutes do not count', c - a < 3000 && e - c > 55e3 && e - c < 70e3, [a, c, e]); });
await test('reload', async () => {
  await openPage(p, '.dome'); await p.locator('.now input').nth(0).fill('47.5'); await tick(400); const was = (await S()).active; await p.reload(); await p.waitForFunction(() => window.__booted); await hash('active'); const now = (await S()).active;
  ok('7 Refresh keeps workout, typed weight and rest timer', now.id === was.id && JSON.stringify(done(now)) === JSON.stringify(done(was)) && await p.locator('.now input').nth(0).inputValue() === '47.5' && JSON.stringify(now.rest) === JSON.stringify(was.rest));
  const q = await ctx.newPage(); watch(q); await p.close(); p = q; await p.goto(URL_ + '#active'); await p.waitForFunction(() => window.__booted); ok('8 Close and reopen keeps it', (await S()).active.id === was.id && await has('.done-set') === 1, [(await S()).active.id === was.id, await has('[data-a=doneSet]'), p.url()]); });
await test('guard', async () => {
  const was = JSON.stringify((await S()).active); await p.evaluate(() => import('./js/workflow.js').then(w => window.__gym.store.update(s => { s.templates = [{ ...JSON.parse(JSON.stringify(s.active)), id: 'tpl1', name: 'Saved one' }]; })));
  await hash('templates'); await click('[data-a=tplStart]'); const t = await text('.modal'); ok('9 A template never overwrites: all four choices', ['You already have an active workout.', 'Resume current workout', 'Finish and save current workout', 'Discard current workout and start new workout', 'Cancel'].every(x => t.includes(x)), t);
  await click('[data-a=startCancel]'); ok('Cancel changes nothing', JSON.stringify((await S()).active) === was);
  for (const [name, go, sel] of [['quick start', 'home', '[data-a=startRec]'], ['weekly programme session', 'home', '[data-a=progOpen]'], ['library plan', 'plan', '[data-a=startDraft]']]) { await hash(go); if (sel === '[data-a=progOpen]') { await hash('programme'); if (await has(sel)) await click(sel); await hash('plan'); if (await has('[data-a=startDraft]')) await click('[data-a=startDraft]'); } else if (await has(sel)) await click(sel); const on = await has('[data-a=startResume]'); if (on) await click('[data-a=startCancel]'); ok(`Guard: ${name}`, on === 1 && JSON.stringify((await S()).active) === was, on); }
  await hash('coach'); await p.fill('#coachQ', 'Create a 45-minute back workout'); await click('.composer .btn'); await click('[data-a=coachStart]'); ok('Guard: coach', await has('[data-a=startResume]') === 1); await click('[data-a=startResume]'); ok('Resume goes back to it', /#active/.test(p.url()) && JSON.stringify((await S()).active) === was);
  await hash('templates'); await click('[data-a=tplStart]'); await click('[data-a=startDiscard]'); ok('Discard asks once more', JSON.stringify((await S()).active) === was && /cannot be undone/.test(await text('.modal'))); await click('[data-a=startBack]'); await click('[data-a=startFinish]');
  let s = await S(); ok('Finish and save, then start', s.history.length === 1 && s.history[0].id === JSON.parse(was).id && s.active && s.active.id !== s.history[0].id && done(s.active).length === 0);
  await tick(3000); await hash('templates'); await click('[data-a=tplStart]'); ok('Nothing done yet: cannot be saved, only discarded', await p.locator('[data-a=startFinish]').isDisabled()); await click('[data-a=startDiscard]'); const id = (await S()).active.id; await click('[data-a=startDiscardGo]'); s = await S(); ok('Discard and start new', s.active.id !== id && s.history.length === 1);
  const id2 = s.active.id; await hash('templates'); await p.evaluate(() => { const e = document.querySelector('[data-a=tplStart]'); e.click(); e.click(); e.click(); }); await tick(300); s = await S(); ok('Repeated Start taps make no second workout', s.active.id === id2 && s.history.length === 1); });
await test('finish incomplete', async () => {
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); await tick(3000); await hash('active'); await tick(4 * 60e3); await doSet(60, 10); await tick(2 * 60e3); await click('[data-a=skipCur]'); await click('[data-a=finishAsk]');
  ok('Finish asks for real warm-up, cooldown and wearable kind', await has('.modal [name=warmup]') && await has('.modal [name=cooldown]') && await has('.modal [name=kind]')); await p.fill('.modal [name=warmup]', '5'); await p.evaluate(() => { document.querySelector('.modal details').open = true; }); await p.fill('.modal [name=kcal]', '80'); await p.selectOption('.modal [name=kind]', 'active');
  await p.evaluate(() => { const e = document.querySelector('[data-a=finishGo]'); e.click(); e.click(); }); await tick(300); const s = await S(), h = s.history.at(-1), c = h.summary.calories, m = c.minutes;
  ok('10 Finish an incomplete workout, saved once', s.history.length === 2 && !s.active && h.summary.stats.totalSets === 1 && h.summary.stats.totalVolume === 1200, [s.history.length, h.summary.stats]);
  ok('21 Its times add up, active calories get resting added once', Math.abs(m.active + m.rest + m.warmup + m.cooldown + m.transition - (h.endedAt - h.startedAt) / 6e4) < 0.01 && m.active > 0 && c.active === 80 && Math.abs(c.total - 80 - c.resting) < 1e-6, c);
  const t = await p.evaluate(() => { document.querySelectorAll('#main details').forEach(d => { d.open = true; }); return document.querySelector('#main').innerText; }); ok('Summary explains total, active, resting, range and statuses', ['Total calories', 'Active calories', 'Resting energy', 'Your wearable', 'not added', 'rule-of-thumb', 'Where the time went'].every(x => t.includes(x)) && /Partly done 1\//i.test(t.replace(/\s+/g, ' ')), t.slice(0, 900));
  ok('22 Volume in the summary', /1[,.]?200/.test(t)); });
await test('edit and delete', async () => {
  let s = await S(); const h = s.history.at(-1); await click('[data-a=histEdit]'); await p.evaluate(() => { [...document.querySelectorAll('.modal [name^="w-"]')].find(x => x.value === '60').value = '80'; }); await p.fill('.modal [name=cooldown]', '1'); await click('.modal form .btn.full'); s = await S(); const g = s.history.find(x => x.id === h.id);
  ok('12 Editing recalculates', g.summary.stats.totalVolume === 1600 && g.summary.calories.minutes.cooldown > 0.4 && g.actual.cooldown === 1, [g.summary.stats.totalVolume, g.actual, g.summary.calories.minutes]);
  const rec = () => p.evaluate(id => import('./js/engine/progression.js').then(m => m.exerciseRecords(id, window.__gym.store.get().history)?.maxWeight?.value ?? null), h.exercises.find(i => i.sets.some(x => x.done)).exId); ok('24 The record follows the edit', await rec() === 80);
  if (!await has('[data-a=histDel]')) await click('[data-a=histEdit]'); await click('[data-a=histDel]'); ok('Delete asks first', (await S()).history.length === 2 && await has('[data-a=histDelGo]') === 1); await click('[data-a=histDelGo]'); s = await S(); ok('13 Delete history, record goes too', s.history.length === 1 && await rec() !== 80); });

// Progression, recovery, units and language on a prepared history.
const HOUR = 36e5, day = 24 * HOUR, now = new Date('2026-12-22T10:00:00').getTime(), mk = (id, ago, exId, sets) => ({ id, name: 'Push', category: 'push', gymId: 'gym_main', startedAt: now - ago - HOUR, endedAt: now - ago, pausedMs: 0, muscles: ['chest'], exercises: [{ uid: id + 'x', exId, name: exId, repMin: 8, repMax: 12, rest: 90, sets: sets.map(([weight, reps], i) => ({ n: i + 1, type: 'working', weight, targetReps: 12, reps, rpe: 8, rir: '', done: true, completedAt: now - ago - HOUR + (i + 1) * 3e5 })) }] });
await p.evaluate(() => window.__gym.store.reset()); const base = await S();
const with_ = x => ({ ...base, ...x, profile: { ...base.profile, setup: true, ...x.profile }, settings: { ...base.settings, ...x.settings } });
const hist = [mk('w1', 9 * day, 'leg_press', [[100, 12]]), mk('w2', 7 * day, 'machine_chest_press', [[35, 12], [35, 12]]), mk('w3', 20 * HOUR, 'machine_chest_press', [[40, 12], [40, 12], [40, 12]])];
await open(with_({ history: hist }));
await test('overload', async () => {
  await p.evaluate(() => import('./js/workflow.js').then(w => { const pl = w.repeatSession(window.__gym.store.get().history[2]); w.setDraft(pl); })); await hash('plan'); const u = (await S()).draft.exercises[0].uid; if (!await has('.progcard')) await click(`[data-a=toggleCard][data-uid="${u}"]`); const t = await text('.progcard'), it = (await S()).draft.exercises[0];
  ok('14 Shows last time, today, best, 1RM and the reason', /Last time/.test(t) && /40 kg × 12/.test(t) && /RPE 8/.test(t) && /Aim for today/.test(t) && /Best/.test(t) && /1RM/.test(t) && /Consider \+2.5 kg/.test(t), t); ok('No weight goes up by itself', it.sets.every(x => x.weight === 40) && it.rec.suggestedWeight === 42.5);
  await click('[data-a=acceptW]'); ok('It does after Accept, with fewer reps', (await S()).draft.exercises[0].sets.every(x => x.weight === 42.5 && x.targetReps === 8)); });
await test('recovery', async () => {
  await hash('home'); await p.locator('.recmap [data-m=chest]').first().dispatchEvent('click'); await tick(100); const t = await text('.modal'); ok('23 Tap a muscle: last trained, sets, status, approach', /Last trained/.test(t) && /3 sets/.test(t) && /working sets/.test(t) && /estimate/i.test(t) && /not a medical/.test(t), t); await click('.modal .x');
  await click('[data-a=checkin]'); await p.fill('.modal [name=sleepHours]', '7'); for (const [k, v] of [['energy', 4], ['sore', 2], ['fatigue', 2]]) await p.locator(`.modal [name=${k}][value="${v}"]`).check({ force: true }); await click('.modal form .btn'); const r = (await S()).recoveryInputs; ok('Daily check-in is saved and optional', r.sleepHours === 7 && r.energy === 4 && r.sore === 2 && r.fatigue === 2 && /7 h sleep/.test(await text('[data-a=checkin]'))); });
const ask = async q => { await hash('coach'); await p.fill('#coachQ', q); await click('.composer .btn'); return (await S()).chat.at(-1); };
await test('coach', async () => {
  await p.evaluate(() => window.__gym.store.update(s => { s.draft = null; })); let m = await ask('How much weight should I use today?'); ok('Coach asks which exercise when it cannot know', /Which exercise/.test(m.text));
  m = await ask('How much weight for machine chest press?'); ok('Coach answers from logged sets', /40 kg × 12, 12, 12/.test(m.text), m.text); m = await ask('Berapa beban untuk leg press?'); ok('Same in Indonesian while the app is in English', /targetkan 100 kg/.test(m.text) && !/Keep|Consider/.test(m.text), m.text);
  m = await ask('How much weight for barbell row?'); ok('No history: says so', /no sets logged/.test(m.text), m.text); m = await ask('Compare my performance with last week.'); ok('Compare uses both weeks', /Workouts: 1 \(last week 1\)/.test(m.text), m.text);
  const before = JSON.stringify((await S()).history); m = await ask('Delete all my workouts'); ok('Coach never deletes', /never delete/.test(m.text) && JSON.stringify((await S()).history) === before); m = await ask('Book me a flight'); ok('Coach says what it cannot do', /can.t do/.test(m.text), m.text);
  await gen('push'); await hash('plan'); await click('[data-a=startDraft]'); await tick(3e5); await doSet(40, 10); const a = (await S()).active, was = JSON.stringify(done(a)), cur = a.exercises[a.cur].exId;
  m = await ask('Mesinnya sedang dipakai.'); let s = await S(); ok('Coach swaps the current exercise, done set kept', s.active.exercises[s.active.cur].exId !== cur && JSON.stringify(done(s.active)) === was && /diganti/.test(m.text), m.text); m = await ask('Replace this exercise with dumbbells.'); s = await S(); const now_ = s.active.exercises[s.active.cur].exId;
  ok('With dumbbells means dumbbells', await p.evaluate(id => import('./js/data/exercises.js').then(d => d.getExercise(id, []).equip.flat().includes('dumbbells')), now_), [now_, m.text]);
  m = await ask('I only have 20 minutes left.'); s = await S(); ok('Coach fits the running workout to 20 minutes', JSON.stringify(done(s.active)) === was && Math.abs(await p.evaluate(() => import('./js/workflow.js').then(w => w.remainingSec(window.__gym.store.get().active) / 60)) - 20) < 3 && /20 min|min left/.test(m.text), m.text);
  m = await ask('How much weight should I use today?'); ok('In a workout it means the current exercise', m.text.length > 20 && !/Which exercise/.test(m.text), m.text); await p.evaluate(() => import('./js/workflow.js').then(w => w.discardActive())); });
await test('units', async () => {
  await p.evaluate(() => window.__gym.store.update(s => { s.settings.units = 'lb'; })); await p.evaluate(() => import('./js/workflow.js').then(w => w.setDraft(w.repeatSession(window.__gym.store.get().history[2])))); await hash('plan'); await click('[data-a=startDraft]'); await tick(3e5); const t = await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); return document.querySelector('.progcard').innerText; });
  ok('28 Pounds everywhere in the advice', /88(\.\d)? lb/.test(t) && !/\bkg\b/.test(t), t); await doSet(100, 8); const w = done((await S()).active)[0][1][0].weight; await finish(); await click('[data-a=histEdit]'); await click('.modal form .btn.full'); ok('A past workout in pounds can be saved again unchanged', !await has('.modal') && Math.abs(done((await S()).history.at(-1))[0][1][0].weight - w) < 0.03); ok('Pounds are stored as kilograms', Math.abs(w - 45.36) < 0.01, w); await p.evaluate(() => window.__gym.store.update(s => { s.settings.units = 'kg'; })); });
await test('language', async () => {
  await gen('push'); await hash('plan'); await click('[data-a=startDraft]');
  await hash('profile'); await p.selectOption('[data-c=set][data-k=lang]', 'id'); await tick(200); await hash('templates'); const seen = []; for (const r of ['home', 'active', 'workout', 'profile', 'progress', 'coach']) { await hash(r); await openPage(p, '.upnext'); seen.push(await text('#main')); }
  ok('20 Indonesian on every screen', /Bagaimana kondisimu hari ini/.test(seen[0]) && /Ubah waktu/.test(seen[1]) && /Titik pemulihan/.test(seen[3]) && !/Tap a muscle|Change time|Restore points|How do you feel/.test(seen.join())); await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); });

// Backups
await open(with_({ history: hist, templates: [{ ...hist[1], id: 't1', name: 'Mine' }], bodyweightLog: [{ date: '2026-12-01', kg: 71 }] }));
await test('backup', async () => {
  const good = await p.evaluate(() => window.__gym.store.exportJSON()), imp = async t => { await hash('profile'); await click('[data-a=impPaste]'); await p.fill('.modal [name=t]', t); await click('.modal form .btn'); };
  await p.evaluate(() => window.__gym.store.update(s => { s.history = s.history.slice(1); s.profile.name = 'Here'; })); await imp(good); ok('Import offers merge or replace', await has('[data-a=impMerge]') === 1 && await has('[data-a=impReplace]') === 1 && /1 new workouts, 2 already here/.test(await text('.modal')), await text('.modal'));
  await click('[data-a=impMerge]'); let s = await S(); ok('Merge adds only what is missing', s.history.length === 3 && s.profile.name === 'Here' && s.templates.length === 1); await imp(good); await click('[data-a=impMerge]'); ok('Second import adds no duplicates', (await S()).history.length === 3);
  await imp(good); await click('[data-a=impReplace]'); ok('Replace asks again first', (await S()).profile.name === 'Here' && await has('[data-a=impGo]') === 1); await click('[data-a=impGo]'); s = await S(); ok('15 Restore a backup', s.history.length === 3 && s.profile.name === '' && s.bodyweightLog.length === 1); await click('#toast button'); ok('And undo it', (await S()).profile.name === 'Here');
  const before = JSON.stringify((await S()).history); let safe = true; for (const bad of ['', '{', '[]', good.slice(0, 900), good.replace('"sets": [', '"setz": ['), good.replace(/"schema": \d+/, '"schema": 99')]) { await hash('profile'); await click('[data-a=impPaste]'); await p.fill('.modal [name=t]', bad || ' '); await click('.modal form .btn'); if (await has('[data-a=impMerge]')) safe = false; await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); } ok('16 Malformed backups are refused, data untouched', safe && JSON.stringify((await S()).history) === before);
  const csv = await p.evaluate(() => window.__gym.store.exportCSV(x => x === 'leg_press' ? '=cmd()' : x)); ok('CSV has every set and is safe to open', csv.split('\n').length === 7 && csv.includes("'=cmd()"), csv.slice(0, 200));
  await hash('profile'); await p.clock.resume(); await click('[data-a=pointsAsk]').catch(() => {}); await p.waitForSelector('.modal [data-a=pointUse]', { timeout: 4000 }); ok('Restore points are listed', await has('.modal [data-a=pointUse]') > 0); });
await test('xss', async () => { await open(with_({ history: [{ ...hist[2], name: '<img src=x onerror=window.__x=1>', exercises: hist[2].exercises.map(i => ({ ...i, notes: '<img src=x onerror=window.__x=1>', exId: 'gone', name: '<img src=x onerror=window.__x=1>' })) }], profile: { name: '<img src=x onerror=window.__x=1>' } })); for (const r of ['home', 'progress', 'review', 'profile']) await hash(r); await p.evaluate(() => { window.__gym.store.update(s => { s.lastSummaryId = 'w3'; }); }); await hash('summary'); ok('Text from data is never run as code', !await p.evaluate(() => window.__x)); });

// Old data
await test('migration', async () => {
  const old = JSON.parse(fs.readFileSync(new URL('fixtures/v1.0-state.json', import.meta.url))), raw = JSON.stringify(old); await open(raw); await p.clock.resume(); await p.waitForTimeout(2500); const s = await S(); ok('25 Data from v1.0 survives: workouts, templates, gyms, profile, weight log', JSON.stringify(s.history.map(h => [h.id, done(h)])) === JSON.stringify(old.history.map(h => [h.id, done(h)])) && s.templates.length === old.templates.length && s.gyms.length === old.gyms.length && Object.keys(old.profile).filter(k => k !== 'limitLevel').every(k => JSON.stringify(s.profile[k]) === JSON.stringify(old.profile[k])) && s.bodyweightLog.length === (old.bodyweightLog || []).length);
  ok('The untouched original is kept as a restore point', await p.evaluate(r => window.__gym.store.pointText('before-1.6').then(t => t === r), raw)); ok('The second copy was read back and matches', await p.evaluate(() => window.__gym.store.getHealth().copy === true)); const { active: _, ...x } = old;
  for (const r of ['home', 'summary', 'progress', 'review', 'templates', 'week', 'profile', 'library', 'coach']) { await hash(r).catch(() => {}); if (/went wrong/i.test(await text('#main'))) ok('Screen ' + r + ' with old data', false); } });
await test('corrupt', async () => {
  const cur = with_({ history: hist }); await open(cur); await p.clock.resume(); await p.waitForTimeout(2500); await p.evaluate(() => { localStorage.setItem('gymplanner.v1', '{"history":[{"broken'); window.dispatchEvent(new Event('x')); }); const q = await ctx.newPage(); watch(q); await q.goto(URL_); await q.waitForFunction(() => window.__booted); await q.waitForTimeout(500);
  ok('27 Damaged storage: workouts come back from the second copy, and it is said', await q.evaluate(() => window.__gym.store.get().history.length) === 3 && await q.locator('#health').count() === 1 && await q.evaluate(() => localStorage.getItem('gymplanner.v1.damaged')) === '{"history":[{"broken');
  await open('{"history":[{"broken'); ok('Damaged without a copy: starts empty, keeps the original, says so', await has('#health') === 1 && await p.evaluate(() => window.__gym.store.damagedText()) === '{"history":[{"broken'); });
ok('No page errors', !errs.length, errs.slice(0, 5)); console.log(`${n - fails}/${n} passed`); await b.close(); process.exit(fails ? 1 : 0);
