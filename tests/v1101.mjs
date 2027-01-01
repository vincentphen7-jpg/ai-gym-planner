// Correcting finished sets during the workout (1.10.1): numbers, type, drop sets, and sets that were not done after all.
import { chromium } from 'playwright';
let n = 0, fails = 0; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + JSON.stringify(info)}`); }, errs = [];
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1, serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
const act = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get().active))), sets = async (i = 0) => (await act()).exercises[i].sets, has = s => p.locator(s).count(), text = s => p.locator(s).first().innerText(), shot = async x => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${x}.png` }); };
const click = async s => { await p.locator(s).first().click(); await p.waitForTimeout(450); }, test = async (name, f) => { try { await f(); } catch (e) { ok(name, false, e.message.split('\n')[0]); } }, fill = (f, v) => p.locator(`#setEdit [name=${f}]`).fill(String(v)), save = () => click('#setEdit .btn.full');
await p.goto(process.env.APP_URL || 'http://localhost:8080/index.html'); await p.waitForFunction(() => window.__booted); await click('[data-a=wSkip]');
// Two exercises of two sets, without warm-up sets.
const start = (x = {}) => p.evaluate(async x => { (await import('./js/i18n.js')).setLang(x.lang || 'en'); const w = await import('./js/workflow.js'), st = window.__gym.store; st.update(s => { s.active = null; s.settings.lang = x.lang || 'en'; s.settings.units = x.units || 'kg'; }); w.generate({ minutes: 45, category: 'push', seed: 3 });
  st.update(s => { const d = s.draft; d.exercises = d.exercises.slice(0, 2); d.exercises.forEach(e => { e.supersetId = null; e.dropSet = false; e.rec = { ...e.rec, suggestedWeight: null }; e.sets = [1, 2].map(k => ({ n: k, type: 'working', weight: 50, targetReps: 10, reps: '', rpe: '', rir: '', done: false })); }); }); location.hash = 'plan'; }, x).then(() => p.waitForTimeout(200)).then(() => click('[data-a=startDraft]')).then(() => click('[data-a=paneGo][data-v="0"]'));

await test('numbers', async () => {
  await start(); ok('Nothing to correct before the first set', !await has('.fixbtn')); await p.locator('.now input').first().fill('500'); await click('.dome');
  ok('The rest screen shows what was logged', /500 × 10/.test(await text('.rctl .fixbtn')), await text('.rctl .fixbtn')); await shot('1-rest');
  ok('Everything fits', await p.evaluate(() => { const c = document.querySelector('.rctl'), r = c.getBoundingClientRect(); return [...c.children].every(x => { const q = x.getBoundingClientRect(); return q.top >= r.top - 1 && q.bottom <= r.bottom && q.height >= 44; }); }));
  await click('.rctl .fixbtn'); await shot('2-sheet'); await fill('weight', 55); await fill('reps', 8); await save(); let s = await sets();
  ok('Weight and repetitions are corrected, the set stays done', s[0].weight === 55 && s[0].reps === 8 && s[0].done, s[0]); ok('The next set no longer has the wrong weight', s[1].weight === 55, s[1]); ok('The rest goes on', !!(await act()).rest);
  await click('[data-a=restSkip]'); ok('Also on the Set page', /55 × 8/.test(await text('.stage .fixbtn'))); await shot('3-set');
  await click('.dome'); await click('[data-a=restSkip]'); ok('After moving on it is called Previous, and nothing needs scrolling', (await act()).cur === 1 && /Previous/.test(await text('.stage .fixbtn')) && await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)); await shot('4-next');
  await click('.stage .fixbtn'); await fill('reps', 9); await click('[data-a=editOther]'); await fill('reps', 7); await save(); s = await sets(); ok('Two sets in one go', s[1].reps === 9 && s[0].reps === 7, s); });

await test('drop', async () => {
  await start(); await click('.dome'); await click('[data-a=restSkip]'); await click('.dome'); await click('.rctl .fixbtn'); await p.locator('#setEdit [name=type]').selectOption('drop'); await save(); ok('A set can be made a drop set', (await sets())[1].type === 'drop');
  await click('.rctl .fixbtn'); await p.locator('#setEdit [name=type]').selectOption('working'); await save(); ok('And back', (await sets())[1].type === 'working');
  await click('.rctl .fixbtn'); await click('[data-a=editOther]'); ok('The first set cannot be a drop', !await has('#setEdit [value=drop]')); await click('[data-a=editDrop]'); let a = await act();
  ok('A forgotten drop after an earlier set', a.cur === 0 && !a.rest && a.exercises[0].sets.map(s => s.type).join() === 'working,drop,working' && /Drop set/i.test(await text('.setno b')), a.exercises[0].sets);
  await click('.dome'); a = await act(); ok('Logging it goes on with the next exercise', a.cur === 1 && a.exercises[0].sets.every(s => s.done));
  await click('.rctl .fixbtn'); await shot('5-drop'); await click('[data-a=editRemove]'); ok('A wrong drop set can be removed', (await sets()).map(s => s.type).join() === 'working,working'); await click('#toast button'); ok('Undo brings it back', (await sets()).map(s => s.type).join() === 'working,drop,working' && (await sets())[1].done); });

await test('pending drop', async () => { await start(); await click('.dome'); await click('.rctl [data-a=addDrop]'); await click('.stage .fixbtn'); await fill('weight', 100); await save(); const s = await sets(); ok('A drop still to do follows the corrected weight', s[1].weight === 80 && !s[1].done, s); });

await test('reopen', async () => { await start(); await click('.dome'); await click('[data-a=restSkip]'); await click('.dome'); await click('.rctl .fixbtn'); await click('[data-a=editReopen]'); const a = await act(); ok('Tapped Done by accident: the set is to do again', a.cur === 0 && !a.rest && !a.exercises[0].sets[1].done && a.exercises[0].sets[0].done && a.lastDoneAt === a.exercises[0].sets[0].completedAt, a); });

await test('pounds', async () => { await start({ units: 'lb' }); await click('.dome'); const was = (await sets())[0].weight; await click('.rctl .fixbtn'); await fill('reps', 6); await save(); ok('In pounds an untouched weight stays exactly the same', (await sets())[0].weight === was && (await sets())[0].reps === 6, [was, (await sets())[0]]); });

await test('edit page', async () => { await start({ lang: 'id' }); await click('.dome'); await click('[data-a=paneGo][data-v="1"]'); await shot('6-edit'); await click('.srow.done'); await shot('7-sheet-id'); await fill('reps', 4); await save(); ok('The whole row opens it on the Edit page', (await sets())[0].reps === 4); });

await test('small', async () => { await p.setViewportSize({ width: 320, height: 568 }); await start({ lang: 'id' }); await click('.dome'); await shot('8-small-rest'); await click('[data-a=restSkip]'); await shot('9-small-set'); ok('Small phone: no sideways scrolling', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await click('.dome'); await shot('10-small-rest2');
  ok('Small phone: the words stay clear of the buttons', await p.evaluate(() => document.querySelector('.rest>.rwords').lastElementChild.getBoundingClientRect().bottom <= document.querySelector('.rctl').firstElementChild.getBoundingClientRect().top + 1)); });
ok('No errors', !errs.length, errs); await b.close(); console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
