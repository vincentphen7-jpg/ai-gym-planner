// What is new in 1.7, with real clicks in Chromium: first start, gyms, quick logging, rest timer, progress, privacy and reports.
import { openPage } from './pages.mjs';
import { chromium } from 'playwright';
const URL_ = process.env.APP_URL || 'http://localhost:8080/index.html', b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let n = 0, fails = 0, ctx, p; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + JSON.stringify(info)}`); }, errs = [];
const open = async (state, x = {}, time = '2026-12-22T10:00:00') => {
  await ctx?.close(); ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...x }); p = await ctx.newPage(); p.setDefaultTimeout(6000);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_/.test(m.text()) && !/favicon/.test(m.location().url) && errs.push(m.text() + ' ' + m.location().url)); if (time) await p.clock.install({ time: new Date(time) });
  if (state) { await p.goto(new URL('manifest.webmanifest', URL_).href); await p.evaluate(s => localStorage.setItem('gymplanner.v1', JSON.stringify(s)), state); }
  await p.goto(URL_); await p.waitForFunction(() => window.__booted);
};
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get()))), tick = ms => p.clock.runFor(ms), click = async (s, i = 0) => { await openPage(p, s); await p.locator(s).nth(i).click(); await tick(120); }, text = s => p.locator(s).first().innerText(), has = s => p.locator(s).count();
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(40); await tick(120); }, test = async (name, f) => { try { await f(); } catch (e) { ok(name, false, 'threw: ' + e.message.split('\n').slice(0, 4).join(' ')); await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); } };

// ---- first start ----
await open();
await test('first start', async () => {
  ok('A new person starts with the setup, without the menu', /#welcome/.test(p.url()) && !await p.locator('#nav').isVisible());
  ok('Where the data stays is said first', /stay on this device/.test(await text('.welcome')));
  await click('[data-a=wSet][data-v=id]'); ok('Language changes at once', /Selamat datang/.test(await text('.welcome'))); await click('[data-a=wSet][data-v=en]'); await click('[data-a=wSet][data-v=lb]'); await click('.wbar .big');
  ok('Boxes start empty', await p.inputValue('[name=weight]') === '' && await p.inputValue('[name=age]') === '');
  await p.fill('[name=weight]', '9999'); await click('.wbar .big'); ok('An impossible weight is refused', await has('[name=weight]') === 1 && (await S()).profile.weight === 70);
  await p.fill('[name=weight]', '165'); await p.fill('[name=name]', '<b>Al</b>'); await click('.wbar .big'); let s = await S(); ok('Weight in lb is stored in kg and logged', s.profile.weight === 74.8 && s.bodyweightLog.length === 1 && s.profile.age === 30 && s.profile.gender === 'na', s.profile);
  await p.reload(); await p.waitForFunction(() => window.__booted); ok('A reload stays at the same question', await has('[name=goal]') === 6);
  await p.locator('.pick', { hasText: 'Strength training' }).click(); await click('.wbar .ghost'); await click('.wbar .big'); ok('Going back keeps the answers', await p.locator('[name=goal]:checked').inputValue() === 'strength' && (await S()).bodyweightLog.length === 1);
  await click('.wbar .big'); await click('[data-a=wGym][data-id=gym_home]'); await p.locator('.welcome summary').click(); await p.locator('[data-c=gymEq][data-e=bands]').uncheck(); await click('.wbar .big'); await click('[data-a=pfInj][data-v=knee]'); await click('.wbar .big');
  ok('Typed text is shown as text', /<b>Al<\/b>/.test(await text('.welcome h2')), await text('.welcome h2')); await click('.wbar .big'); s = await S();
  ok('Ends with a first workout for that gym and knee', /#plan/.test(p.url()) && s.profile.setup && s.draft.exercises.length > 0 && s.profile.activeGymId === 'gym_home' && !s.gyms.find(g => g.id === 'gym_home').equipment.includes('bands') && s.profile.injuries.join() === 'knee', [p.url(), s.profile]);
  await hash('home'); ok('It is not asked again', await has('.welcome') === 0 && await has('.hero') === 1); });
await open(); await test('skip', async () => { await click('[data-a=wSkip]'); const s = await S(); await p.waitForSelector('.hero'); ok('Everything can be skipped', /#home/.test(p.url()) && s.profile.setup && s.bodyweightLog.length === 0 && await has('.hero') === 1); });
const base = await S(), D = 864e5, now = new Date('2026-12-22T10:00:00').getTime();
const ses = (id, ago, w, reps = [10, 10], x = {}) => ({ id, name: 'Push Day', category: 'push', muscles: ['chest'], gymId: 'gym_main', startedAt: now - ago * D - 36e5, endedAt: now - ago * D, pausedMs: 0, bodyweight: 70, exercises: [{ uid: 'u' + id, exId: 'machine_chest_press', name: 'Machine Chest Press', repMin: 8, repMax: 12, rest: 90, notes: '', sets: reps.map((r, k) => ({ n: k + 1, type: 'working', weight: w, targetReps: 10, reps: r, rpe: 8, rir: '', done: true, completedAt: now - ago * D - 18e5 + k * 12e4 })) }], ...x });
const trained = { ...base, profile: { ...base.profile, name: 'Alex', weight: 70, setup: true }, backup: { ...base.backup, snoozeUntil: now + 9e9 }, history: [ses('a', 200, 30), ses('b', 100, 35), ses('c', 35, 40), ses('d', 8, 40, [10, 10, 10]), ses('e', 3, 45), ses('f', 1, 45, [6, 6])] };
await open(trained); await test('existing', async () => {
  const s = await S(); ok('Someone with data never sees the setup', await has('.welcome') === 0 && JSON.stringify(s.history.map(h => h.exercises)) === JSON.stringify(trained.history.map(h => h.exercises)));
  await hash('profile'); const was = (await S()).profile; await click('[data-a=setupAgain]'); await click('.wbar .big'); ok('Opened again it shows what is saved', await p.inputValue('[name=name]') === 'Alex' && await p.inputValue('[name=weight]') === '70'); for (let i = 0; i < 4; i++) await click('.wbar .big'); await click('.welcome > .ghost'); const q = await S();
  ok('Going through without changes changes nothing', JSON.stringify(q.profile) === JSON.stringify(was) && q.bodyweightLog.length === s.bodyweightLog.length, [was, q.profile]); });

// ---- gyms and settings ----
await test('gyms', async () => {
  await hash('profile'); await click('[data-a=gymEdit][data-id=gym_hotel]'); await click('[data-a=gymCopy]'); let s = await S(), g = s.gyms.find(x => x.name === 'Hotel Gym (copy)'); ok('Duplicate a gym', s.gyms.length === 5 && g.equipment.join() === s.gyms.find(x => x.id === 'gym_hotel').equipment.join() && g.id !== 'gym_hotel');
  await p.locator('[data-c=gymEq][data-e=flat_bench]').uncheck(); s = await S(); ok('The copy is on its own', s.gyms.find(x => x.id === 'gym_hotel').equipment.includes('flat_bench') && !s.gyms.find(x => x.id === g.id).equipment.includes('flat_bench'));
  await click('[data-a=gymDel]'); ok('Deleted', (await S()).gyms.length === 4); await click('#toast button'); ok('And brought back with Undo', (await S()).gyms.some(x => x.id === g.id));
  await p.fill('[data-c=pf][data-k=age]', '900'); await p.keyboard.press('Tab'); await tick(100); ok('Too high an age is brought down, and said', (await S()).profile.age === 100 && /Changed to 100/.test(await text('#toast')));
  await click('[data-a=stepsAsk]'); await click('[data-a=stepBig][data-v="5"]'); await click('[data-a=stepPick][data-v="1"]'); s = await S(); ok('Weight buttons can be chosen', s.settings.bigStep === 5 && s.settings.steps.join() === '-5,-2.5,2.5,5', s.settings.steps); await click('.modal .btn.full'); });

// ---- during a set ----
const pick = () => p.evaluate(() => import('./js/workflow.js').then(w => { w.generate({ category: 'push', minutes: 45, seed: 3 }); const st = window.__gym.store; st.update(s => { const i = s.draft.exercises.findIndex(x => x.exId === 'machine_chest_press'); if (i > 0) s.draft.exercises.unshift(...s.draft.exercises.splice(i, 1)); s.draft.exercises.forEach(x => { x.supersetId = null; }); }); }));
const w = () => p.locator('.now input').nth(0), r = () => p.locator('.now input').nth(1);
await open(trained); await test('sets', async () => {
  await pick(); await hash('plan'); await click('[data-a=startDraft]'); const it = (await S()).active.exercises[0]; ok('The exercise with history comes first', it.exId === 'machine_chest_press' && !!it.rec.prev); ok('A warm-up set has nothing to copy', it.sets[0].type === 'warmup' && await has('[data-a=copySet]') === 0); await tick(500); await click('[data-a=doneSet]'); await tick(500);
  await click('[data-a=copySet]'); ok('Copy last time', await w().inputValue() === '45' && await r().inputValue() === '6'); await w().fill('42.5'); await r().fill('11'); await tick(500); await click('[data-a=doneSet]');
  await click('[data-a=copySet]'); ok('Copy the set before', await w().inputValue() === '42.5' && await r().inputValue() === '11'); await p.reload(); await p.waitForFunction(() => window.__booted); ok('Copied values survive a reload', await r().inputValue() === '11');
  await click('.now [data-a=stepW]', 1); ok('Big plus uses the normal step', await w().inputValue() === '45'); ok('The next exercise is shown in the plan', await has('.upnext li') > 1);
  const k = (await S()).active.exercises[0].sets.length; await click('[data-a=delSet]'); await tick(100); const s = await S(); ok('Remove a set that is not done', s.active.exercises[0].sets.length === k - 1 && s.active.exercises[0].sets[1].done); });
await test('rest', async () => {
  await tick(500); await click('[data-a=doneSet]'); await tick(5000); await click('[data-a=restHold]'); const t = await text('#restLeft'); await tick(60000); ok('Pausing only the rest holds its time, the workout runs on', await text('#restLeft') === t, [t, await text('#restLeft')]);
  await click('[data-a=restAdj][data-v="15"]'); await hash('progress'); await tick(1000); const held = await text('#restLeft'); await p.reload(); await p.waitForFunction(() => window.__booted); ok('It stays paused on other tabs and after a reload', held !== t && await text('#restLeft') === held, [t, held]);
  await click('#restbar [data-a=restHold]'); await tick(10000); const sec = x => x.split(':').reduce((a, y) => a * 60 + +y, 0); ok('It goes on from there', Math.abs(sec(held) - 10 - sec(await text('#restLeft'))) <= 1, [held, await text('#restLeft')]);
  await hash('active'); const g = await S(); await click('[data-a=pause]'); await tick(30000); await click('[data-a=pause]'); const h = await S(); ok('Pausing the workout still pauses the rest', Math.abs(h.active.rest.endsAt - g.active.rest.endsAt - 30000) < 700, h.active.rest.endsAt - g.active.rest.endsAt);
  await p.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => true, configurable: true })); await p.clock.setFixedTime(new Date((await S()).active.rest.endsAt + 5 * 6e4)); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(100);
  ok('Back after a long time: says how long ago the rest ended', /ended 5:0\d ago/.test(await text('#toast')) && !(await S()).active.rest, await text('#toast')); });
await open(trained); await test('own rest', async () => {
  await pick(); await hash('plan'); await click('[data-a=startDraft]'); await click('[data-a=restAsk]'); await click('[data-a=restPick][data-v="150"]'); await p.check('[name=keep]'); await click('.modal .btn.full'); let s = await S(); ok('Rest for this exercise, remembered', s.active.exercises[0].rest === 150 && s.profile.restFor.machine_chest_press === 150 && /2:30/.test(await text('#resttile')));
  await click('[data-a=doneSet]'); await tick(500); await click('[data-a=doneSet]'); ok('The timer uses it', (await S()).active.rest.total === 150); await hash('profile'); await click('[data-a=restForget]'); ok('And can be forgotten in Profile', !Object.keys((await S()).profile.restFor).length); });
await test('keyboard', async () => {
  await hash('active'); await openPage(p, '.notes'); await p.locator('.notes').focus(); await p.evaluate(() => { window.scrollTo(0, 0); Object.defineProperty(visualViewport, 'height', { get: () => 480, configurable: true }); visualViewport.dispatchEvent(new Event('resize')); }); await tick(300); await p.waitForTimeout(100);
  const box = await p.locator('.notes').boundingBox(); ok('With a phone keyboard the field is moved into view', box.y > 40 && box.y + box.height < 480 && await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--kb')) === '364px', box);
  await click('[data-a=timeLeft]'); await p.locator('#timeM').focus(); await tick(300); const f = await p.locator('#timeM').boundingBox(); ok('Also inside a sheet', f.y + f.height < 480, f); await p.keyboard.press('Escape'); });

// ---- progress ----
await open(trained); await test('progress', async () => {
  await hash('progress'); const kp = () => p.locator('.filters-card + .card .kpis b').first().innerText(), at = async v => { await p.selectOption('[data-c=pRange]', v); await tick(100); return kp(); };
  const got = []; for (const v of ['7', '30', '90', '182', '365', 'all']) got.push(await at(v)); ok('Six filters count the right workouts', got.join() === '2,3,4,5,6,6', got);
  await at('30'); const c = await text('.filters-card + .card details'); ok('Compared with the 30 days before', /Workouts/.test(await p.locator('.filters-card + .card details').evaluate(e => { e.open = true; return e.innerText; })) && /1 → 3/.test(await text('.filters-card + .card details')), c);
  ok('Weeks on target', /\d+ of \d+ weeks on target/.test(await text('#main')) && await has('.wkdots i') > 3); ok('Workouts per month', /Workouts per month/.test(await text('#main')));
  ok('Last time is judged in words', /Went down/.test(await text('.vline')), await text('.vline')); await click('[data-a=exHist]'); const t = await p.locator('.exh li').allInnerTexts();
  ok('The whole history of an exercise', t.length === 6 && /Went down/.test(t[0]) && /More weight/.test(t[1]) && /More volume/.test(t[2]) && !/weight|strength/i.test(t[2]) && /First time/.test(t[5]), t); ok('With its records', /45 kg × 10/.test(await text('.modal .facts')), await text('.modal .facts'));
  await click('[data-a=exhOpen]', 1); ok('A line opens that workout', /#summary/.test(p.url()) && (await S()).lastSummaryId === 'e'); await click('.exsum [data-a=exHist]'); ok('Also from a workout', await has('.exh li') === 6); await p.keyboard.press('Escape');
  await hash('progress'); await p.fill('[name=w]', '9000'); await p.locator('[data-s=logBw] .btn').click(); ok('Body weight stays inside limits', (await S()).profile.weight === 350); });

// ---- privacy, reports, safety ----
await open({ ...trained, profile: { ...trained.profile, name: 'SecretName', injuries: ['knee'], injuryNote: 'SecretNote' }, templates: [{ ...trained.history[0], id: 't1', name: 'My template', minutes: 45, savedAt: now }] }, { permissions: ['clipboard-read', 'clipboard-write'] }); await test('report', async () => {
  const out = []; p.on('request', q => { if (!q.url().startsWith(new URL('.', URL_).href) && !/^(data|blob):/.test(q.url())) out.push(q.url()); });
  await hash('profile'); ok('Privacy is explained in Profile', /Sent by the app: nothing/.test(await p.innerText('#main'))); await click('[data-a=report]'); await p.fill('#repWhat', 'The timer stopped'); const d = await p.locator('#repDetails').textContent(); await click('[data-a=repCopy]'); const c = await p.evaluate(() => navigator.clipboard.readText());
  ok('A report has the text and technical details, nothing personal', /The timer stopped/.test(c) && /App: 1\.\d/.test(c) && !/Secret|knee|70/.test(d.replace(/Browser:.*|Screen:.*/g, '')), c); await p.uncheck('#repTech'); await click('[data-a=repCopy]'); ok('Details can be left out', await p.evaluate(() => navigator.clipboard.readText()) === 'The timer stopped'); ok('Nothing was sent', !out.length, out); await p.keyboard.press('Escape');
  await hash('templates'); await click('[data-a=tplDel]'); ok('A deleted template can be brought back', (await S()).templates.length === 0); await click('#toast button'); ok('Undo works', (await S()).templates.length === 1);
  ok('Foreign or inline scripts cannot run', await p.evaluate(() => new Promise(f => { window.__x = 0; const a = document.createElement('div'); a.innerHTML = '<img src="data:," onerror="window.__x=1">'; document.body.append(a); const s = document.createElement('script'); s.textContent = 'window.__x=2'; document.body.append(s); setTimeout(() => f(window.__x), 200); setTimeout(() => {}, 0); })).catch(() => null).then(async x => x === 0) || await p.evaluate(() => window.__x) === 0);
  errs.splice(0, errs.length, ...errs.filter(e => !/Content Security Policy|inline/i.test(e)));
  await hash('profile'); await click('[data-a=resetAsk]'); await click('[data-a=resetGo]'); await p.waitForTimeout(400); const s = await S(), raw = await p.evaluate(() => JSON.stringify(localStorage)); ok('Reset removes everything and starts anew', !s.history.length && !/Secret/.test(raw) && await has('.welcome') === 1, p.url()); });
await test('restore on a new phone', async () => {
  await p.setInputFiles('.welcome input[type=file]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'ai-gym-planner', data: trained })) }); await p.waitForTimeout(200); await click('[data-a=impMerge]'); await p.waitForTimeout(200); const s = await S(); ok('A backup can be restored from the first screen', s.history.length === 6 && s.profile.name === 'Alex' && /#home/.test(p.url()) && await has('.hero') === 1, [s.history.length, p.url()]); });

// ---- message when the rest is over (real clock and service worker) ----
await open({ ...trained, settings: { ...trained.settings, restNotify: true } }, { serviceWorkers: 'allow', permissions: ['notifications'] }, null); if (await p.evaluate(() => Notification.permission) !== 'granted') console.log('SKIP  Rest message: this browser build refuses notifications (set CHROME to a full Chrome or Chromium)'); else await test('notification', async () => {
  await p.evaluate(() => navigator.serviceWorker.ready); const run = hide => p.evaluate(async hide => { const w = await import('./js/workflow.js'); if (!window.__gym.store.get().active) { w.generate({ category: 'push', minutes: 30, seed: 3 }); w.startFromDraft(); } Object.defineProperty(document, 'hidden', { get: () => hide, configurable: true }); w.mutateActive(a => { a.rest = { endsAt: Date.now() + 1200, total: 60 }; }); await new Promise(f => setTimeout(f, 3200)); const l = await (await navigator.serviceWorker.getRegistration()).getNotifications(); return l.map(x => x.title); }, hide);
  ok('On screen: no message', (await run(false)).length === 0); const l = await run(true); ok('Off screen: one message', l.join() === 'Rest is over', l); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300); ok('Gone when the app is back', await p.evaluate(async () => (await (await navigator.serviceWorker.getRegistration()).getNotifications()).length) === 0); });
ok('No page errors', !errs.length, errs); console.log(`${n - fails}/${n} passed`); await b.close(); process.exit(fails ? 1 : 0);
