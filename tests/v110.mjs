// Drop sets (1.10): logging one during the workout, undo, planned ones, adding one afterwards, and what they count for.
import { chromium } from 'playwright';
import { dropWeight, recommend } from '../js/engine/progression.js';
import { sessionStats } from '../js/engine/volume.js';
import { recoveryMap, weeklySets } from '../js/engine/recovery.js';
import { getExercise as E } from '../js/data/exercises.js';
let n = 0, fails = 0; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + JSON.stringify(info)}`); }, errs = [];

// ---- rules, no browser ----
const press = E('machine_chest_press'), now = Date.now(), set = (weight, reps, type = 'working') => ({ weight, reps, type, done: true, rpe: '', rir: '' });
const ses = (sets, id = 'a', ago = 2) => ({ id, startedAt: now - ago * 864e5 - 36e5, endedAt: now - ago * 864e5, exercises: [{ uid: 'u', exId: press.id, sets }] });
ok('A drop is about 20% lighter, on a step the machine has', dropWeight(press, 50, {}) === 40, dropWeight(press, 50, {}));
ok('Always lighter, also for small dumbbells', dropWeight(E('lateral_raise') || { load: 'db' }, 4, {}) === 2);
ok('Never zero or negative', dropWeight({ load: 'db', primary: [] }, 2, {}) === 2);
ok('Assisted lifts get more help', dropWeight({ load: 'abw', primary: [] }, 30, {}) > 30);
ok('No weight stays no weight', dropWeight({ load: 'bw', primary: [] }, '', {}) === '');
const plain = ses([set(50, 12), set(50, 12), set(50, 12)]), dropped = ses([set(50, 12), set(50, 12), set(50, 12), set(40, 6, 'drop'), set(30, 5, 'drop')]), a = sessionStats(plain), b = sessionStats(dropped);
ok('Volume and repetitions include the drops', b.totalVolume - a.totalVolume === 40 * 6 + 30 * 5 && b.totalReps - a.totalReps === 11, [a.totalVolume, b.totalVolume]);
ok('They are not sets of their own', b.workingSets === 3 && b.perExercise[0].sets === 3 && weeklySets([dropped]).chest === 3, [b.workingSets, weeklySets([dropped])]);
ok('They add some fatigue', recoveryMap([dropped]).chest.score > recoveryMap([plain]).chest.score);
const ra = recommend(press, 8, 12, [plain]), rb = recommend(press, 8, 12, [dropped]);
ok('The advice for the next weight is the same', ra.action === 'increase' && ra.action === rb.action && ra.suggestedWeight === rb.suggestedWeight && rb.targets.length === ra.targets.length, [ra, rb]);
const twice = recommend(press, 8, 12, [ses([set(50, 12), set(40, 6, 'drop')], 'b', 2), ses([set(50, 12), set(40, 6, 'drop')], 'c', 5)]);
ok('Also over two sessions', /two sessions in a row/.test(twice.reason), twice.reason);

// ---- in the app ----
const b_ = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), ctx = await b_.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1, serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get()))), has = s => p.locator(s).count(), text = s => p.locator(s).first().innerText(), shot = async x => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${x}.png` }); };
const click = async s => { await p.locator(s).first().click(); await p.waitForTimeout(450); }, test = async (name, f) => { try { await f(); } catch (e) { ok(name, false, e.message.split('\n')[0]); } };
await p.goto(process.env.APP_URL || 'http://localhost:8080/index.html'); await p.waitForFunction(() => window.__booted); await click('[data-a=wSkip]');
// Two exercises of two sets, without warm-up sets.
const start = (x = {}) => p.evaluate(async x => { (await import('./js/i18n.js')).setLang(x.lang || 'en'); const w = await import('./js/workflow.js'), st = window.__gym.store; st.update(s => { s.active = null; s.settings.lang = x.lang || 'en'; s.settings.autoRest = x.autoRest ?? true; }); const pl = w.generate({ minutes: 45, category: 'push', seed: 3 });
  st.update(s => { const d = s.draft; d.exercises = d.exercises.slice(0, 2); d.exercises.forEach((e, i) => { e.supersetId = null; e.dropSet = !!x.planned && i === 0; e.rec = { ...e.rec, suggestedWeight: null }; e.sets = [1, 2].map(k => ({ n: k, type: 'working', weight: 50, targetReps: 10, reps: '', rpe: '', rir: '', done: false })); }); }); location.hash = 'plan'; }, x).then(() => p.waitForTimeout(200)).then(() => click('[data-a=startDraft]')).then(() => click('[data-a=paneGo][data-v="0"]'));
const it0 = async () => (await S()).active.exercises[0];

await test('log', async () => {
  await start(); ok('No drop set before the first set', !await has('[data-a=addDrop]'));
  await click('.dome'); await click('[data-a=restSkip]'); await click('.dome'); let s = await S();
  ok('After the last set the app is at the next exercise, resting', s.active.cur === 1 && !!s.active.rest);
  const btn = await text('.rctl [data-a=addDrop]'); ok('The rest screen offers a drop set and says for which exercise', btn.includes(s.active.exercises[0].name), btn); await shot('1-rest');
  ok('It fits without covering anything', await p.evaluate(() => { const c = document.querySelector('.rctl'), r = c.getBoundingClientRect(); return [...c.children].every(b => { const x = b.getBoundingClientRect(); return x.top >= r.top - 1 && x.bottom <= r.bottom && x.left >= 0 && x.right <= innerWidth && x.height >= 44; }); }));
  await click('.rctl [data-a=addDrop]'); s = await S(); const d = s.active.exercises[0].sets[2];
  ok('Back at that exercise, no rest, 20% lighter', s.active.cur === 0 && !s.active.rest && d.type === 'drop' && d.weight < 50 && d.weight >= 37.5, d); ok('It is called a drop set', /^Drop set$/i.test(await text('.setno b')), await text('.setno b')); await shot('2-drop');
  await p.locator('.now input').nth(1).fill('7'); await click('.dome'); s = await S(); ok('Logged, then the normal rest', s.active.exercises[0].sets[2].done && s.active.exercises[0].sets[2].reps === 7 && !!s.active.rest);
  await click('.rctl [data-a=addDrop]'); s = await S(); ok('A second drop is lighter again', s.active.exercises[0].sets[3].weight < d.weight && /2/.test(await text('.setno b')), s.active.exercises[0].sets[3]);
  await click('[data-a=dropCancel]'); s = await S(); ok('And can be cancelled', s.active.exercises[0].sets.length === 3);
  await click('.stage [data-a=addDrop]'); ok('Also offered where all sets are done', (await it0()).sets.length === 4); await click('[data-a=dropCancel]');
  ok('The finished drop is in the list', /D/.test(await p.locator('.setlist .sn.t-drop').first().innerText())); });

await test('middle', async () => {
  await start(); await click('.dome'); await click('.rctl [data-a=addDrop]'); let i = await it0(); ok('After the first set the drop comes before set 2', i.sets.map(s => s.type).join() === 'working,drop,working');
  await click('.dome'); await click('[data-a=restSkip]'); ok('Then set 2 of 2, at its own weight', /2 of 2/.test(await text('.setno b')) && +await p.locator('.now input').first().inputValue() === 50, await text('.setno b')); ok('Copy takes the set, not the drop', /50/.test(await text('.copyset')));
  await click('[data-a=paneGo][data-v="1"]'); await click('[data-a=undoSet]'); i = await it0(); ok('Undo opens the drop again', !i.sets[1].done && i.sets.length === 3); await click('[data-a=undoSet]'); i = await it0(); ok('Undo of its set takes the drop away', i.sets.length === 2 && !i.sets[0].done, i.sets); });

await test('planned', async () => {
  await start({ planned: true }); await click('.dome'); await click('[data-a=restSkip]'); await click('.dome'); const s = await S(); ok('A planned drop set comes by itself after the last set', s.active.cur === 0 && !s.active.rest && s.active.exercises[0].sets[2]?.type === 'drop');
  await click('.dome'); ok('Only once', (await S()).active.cur === 1 && (await it0()).sets.length === 3); });

await test('no timer', async () => { await start({ autoRest: false }); await click('.dome'); await click('.dome'); ok('Without the rest timer the button is on the next exercise', (await S()).active.cur === 1 && await has('.stage [data-a=addDrop]') === 1); });

await test('afterwards', async () => {
  await start({ lang: 'id' }); await click('.dome'); await click('[data-a=restSkip]'); await click('.dome'); await shot('3-istirahat'); await click('.rctl [data-a=addDrop]'); await shot('4-drop-id'); await click('[data-a=dropCancel]');
  await p.evaluate(async () => { const w = await import('./js/workflow.js'); w.finish(); location.hash = 'summary'; }); await p.waitForTimeout(200); const v = await p.evaluate(async () => (await import('./js/workflow.js')).summaryOf(window.__gym.store.get().history.at(-1)).stats.totalVolume);
  await click('[data-a=histEdit]'); await click('[data-a=histDrop]'); ok('Editing a finished workout: the weight is filled in', +await p.locator('[name=nw-0]').inputValue() === 40, await p.locator('[name=nw-0]').inputValue());
  await p.locator('[name=nr-0]').fill('8'); await click('[data-a=histDrop]'); ok('A second one is lighter', +await p.locator('[name=nw-0]').nth(1).inputValue() < 40); await shot('5-edit');
  await click('[data-s=histSave] .btn.full'); const h = (await S()).history.at(-1), sets = h.exercises[0].sets; ok('Saved after the last set; an empty one is left out', sets.length === 3 && sets[2].type === 'drop' && sets[2].reps === 8 && sets[2].done && sets[2].n === 3, sets);
  ok('And the volume is worked out again', h.summary.stats.totalVolume > v && h.summary.stats.workingSets === 2, [v, h.summary.stats.totalVolume]); ok('The summary marks it', /↓ 40×8/.test(await text('.exsum')), await text('.exsum')); });

// ---- three pages: swipe with a real touch ----
await test('swipe', async () => {
  const c = await b_.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: process.env.SHOTS ? 2 : 1, serviceWorkers: 'block' }), q = await c.newPage(); q.setDefaultTimeout(5000); q.on('pageerror', e => errs.push(e.message));
  await q.goto(process.env.APP_URL || 'http://localhost:8080/index.html'); await q.waitForFunction(() => window.__booted); await q.tap('[data-a=wSkip]'); await q.evaluate(async () => { (await import('./js/i18n.js')).setLang('id'); const w = await import('./js/workflow.js'); window.__gym.store.update(s => { s.settings.lang = 'id'; }); w.generate({ minutes: 45, category: 'push', seed: 3 }); location.hash = 'plan'; }); await q.waitForTimeout(200); await q.tap('[data-a=startDraft]'); await q.waitForTimeout(300); await q.tap('[data-a=warmDone]'); await q.waitForTimeout(200);
  const cdp = await c.newCDPSession(q), swipe = async (x0, x1, y0 = 400, y1 = y0) => { const at = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await at('touchStart', x0, y0); for (let i = 1; i <= 6; i++) { await at("touchMove", x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6); await q.waitForTimeout(16); } await at("touchEnd"); await q.waitForTimeout(300); };
  const pane = () => q.locator('.active').getAttribute('data-pane'), see = s => q.locator(s).first().isVisible(), sets = () => q.evaluate(() => window.__gym.store.get().active.exercises.flatMap(e => e.sets).filter(s => s.done).length);
  ok('The set page needs no scrolling', await q.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), await q.evaluate(() => document.documentElement.scrollHeight)); if (process.env.SHOTS) await q.screenshot({ path: `${process.env.SHOTS}/7-set.png` });
  await swipe(300, 80); ok('Swipe left: edit this exercise', await pane() === '1' && await see('[data-a=addSet]') && !await see('.stage')); if (process.env.SHOTS) await q.screenshot({ path: `${process.env.SHOTS}/8-edit.png` });
  await swipe(300, 80); ok('Again: the plan', await pane() === '2' && await see('.upnext') && !await see('[data-a=addSet]')); if (process.env.SHOTS) await q.screenshot({ path: `${process.env.SHOTS}/9-plan.png` });
  await swipe(300, 80); ok('No page after the last', await pane() === '2'); await swipe(80, 300); await swipe(80, 300); ok('Swipe right: back to the set', await pane() === '0' && await see('.dome'));
  await swipe(200, 180, 600, 300); ok('Up and down does not change the page', await pane() === '0'); await swipe(5, 250); ok('The edge is left to the phone', await pane() === '0'); await swipe(300, 80, 780); ok('Swiping over the Done button does not log a set', await pane() === '1' && await sets() === 0, await sets()); await swipe(80, 300);
  await q.locator('.now input').first().fill('33'); await swipe(300, 80); ok('A typed weight stays, also on the edit page', /33/.test(await q.locator('.nowrow').innerText())); await swipe(80, 300);
  await q.tap('.dome'); await q.waitForTimeout(450); ok('Swiping works while resting', await see('.rest')); await swipe(300, 80, 300); ok('The timer moves to the bottom of the other pages', await see('#restbar') && await pane() === '1' && !await q.evaluate(() => document.body.classList.contains('rest-on'))); if (process.env.SHOTS) await q.screenshot({ path: `${process.env.SHOTS}/10-edit-rest.png` });
  await q.tap('#restbar .rl'); await q.waitForTimeout(300); ok('Tapping it goes back', await pane() === '0' && await see('.rest') && !await q.locator('#restbar').count());
  await q.tap('.panes [data-v="2"]'); await q.waitForTimeout(300); await q.tap('.upnext li:nth-child(3) button'); await q.waitForTimeout(300); ok('Picking an exercise in the plan opens its set', await pane() === '0' && (await q.evaluate(() => window.__gym.store.get().active.cur)) === 2);
  await c.close(); });

await test('small', async () => { await p.setViewportSize({ width: 320, height: 568 }); await start({ lang: 'id' }); await click('.dome'); await click('[data-a=restSkip]'); await click('.dome'); await shot('6-kecil');
  ok('Small phone: nothing overlaps', await p.evaluate(() => { const w = document.querySelector('.rest>.rwords').lastElementChild.getBoundingClientRect(), c = document.querySelector('.rctl [data-a=addDrop]').getBoundingClientRect(); return w.bottom <= c.top + 1 && document.documentElement.scrollWidth <= innerWidth; })); });
ok('No errors', !errs.length, errs); await b_.close(); console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
