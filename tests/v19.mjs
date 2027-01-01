// What 1.9 fixed: warm-ups and first weights named, no weight, coach questions, one advice on Home, quiet Progress, focus, finger-sized buttons, hostile backups.
import { chromium } from 'playwright';
const URL_ = process.env.APP_URL || 'http://localhost:8080/index.html', b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let n = 0, fails = 0; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + JSON.stringify(info)}`); }, errs = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get()))), has = s => p.locator(s).count(), text = s => p.locator(s).first().innerText();
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(120); }, click = async s => { await p.locator(s).first().click(); await p.waitForTimeout(120); };
const test = async (name, f) => { try { await f(); } catch (e) { ok(name, false, e.message.split('\n')[0]); await p.keyboard.press('Escape'); } };
await p.goto(URL_); await p.waitForFunction(() => window.__booted); await click('[data-a=wSkip]');

await test('home', async () => {
  await hash('home'); ok('Home has one workout to start', await has('main .dome') === 1 && await has('main [data-a=progOpen]') === 0 && await has('main .mins') === 1);
  ok('Everything else is one tap away', await has('.others a[href="#workout"]') === 1 && await has('.others a[href^="#programme"]') === 1);
  await hash('progress'); ok('Progress without workouts: one message, weight and measurements, no empty charts', await has('.empty-state') === 1 && await has('main section') <= 3, await has('main section')); });

await test('active', async () => {
  await p.evaluate(async () => { const w = await import('./js/workflow.js'); w.generate({ minutes: 45, category: 'legs', seed: 3 }); }); await hash('plan'); ok('A first weight is marked as an estimate', /Estimated weight/.test(await text('main')));
  await click('[data-a=startDraft]'); await p.waitForTimeout(300); const s = await S(), it = s.active.exercises[s.active.cur];
  ok('A warm-up set is called a warm-up', it.sets[0].type === 'warmup' ? /Warm-up/i.test(await text('.stage, main')) : true, it.sets[0].type);
  await p.locator('.now input').first().fill(''); await click('.dome'); ok('An empty weight is questioned, nothing saved', /No weight filled in/.test(await text('.modal')) && !(await S()).active.exercises[s.active.cur].sets[0].done);
  ok('The sheet takes the focus and the page behind it rests', await p.evaluate(() => document.querySelector('.modal').contains(document.activeElement) && document.querySelector('#main').inert && document.querySelector('.sheet').getAttribute('aria-labelledby') === document.querySelector('.sheet h2').id));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok('Closing gives it back', await p.evaluate(() => !document.querySelector('#main').inert && document.activeElement !== document.body));
  await p.locator('.now input').first().fill('21.25'); await click('.dome'); const done = (await S()).active.exercises[s.active.cur].sets[0]; ok('21.25 kg stays 21.25 kg', done.done && done.weight === 21.25, done);
  ok('The whole page is not read out on every change', !await p.evaluate(() => document.querySelector('#main').hasAttribute('aria-live')));
  await p.evaluate(() => { window.__gym.store.update(s => { s.active = null; }); }); });

await test('coach', async () => {
  const ask = async q => { const before = (await S()).draft?.id; await p.fill('.composer input', q); await p.keyboard.press('Enter'); await p.waitForTimeout(100); const s = await S(), a = s.chat.filter(m => m.role !== 'user').pop(); return { changed: s.draft?.id !== before, text: a.text, card: a.card?.type }; };
  await p.evaluate(async () => { const w = await import('./js/workflow.js'); w.generate({ minutes: 45, category: 'legs' }); }); await hash('coach');
  for (const [q, re] of [['boleh latihan setiap hari?', /setiap hari tidak perlu/], ['sebaiknya makan apa sebelum latihan?', /karbohidrat/], ['kenapa otot saya tidak membesar?', /empat hal/], ['minum air berapa banyak', /Minum cukup/], ['apa itu RPE?', /^RPE/], ['can I train chest twice a week?', /^Two sessions/], ['berapa lama istirahat antar set?', /2–3 menit/], ['saya demam boleh latihan?', /^Istirahat/], ['apakah latihan dada 3 kali seminggu bagus?', /^Dua kali/]]) { const r = await ask(q); ok(`Answers, and leaves the plan alone: ${q}`, !r.changed && re.test(r.text) && !r.card, r); }
  let r = await ask('pakai alat apa untuk dada?'); ok('A question without an answer offers, it does not replace', !r.changed && r.card === 'offer', r); const old = (await S()).draft.id; await click('[data-a=offerGo]'); ok('The offer makes the workout after a tap', (await S()).draft.id !== old);
  const was = (await S()).draft.id; r = await ask('Buatkan latihan dada 30 menit'); ok('Asked for a workout, it makes one', r.changed && r.card === 'plan', r); await click('#toast button'); ok('And the earlier plan can come back', (await S()).draft.id === was);
  r = await ask('RPE 8'); ok('Unclear language: the language of the app', /^RPE says/.test(r.text), r); });

await test('sizes', async () => {
  await p.evaluate(async () => { const w = await import('./js/workflow.js'); w.generate({ minutes: 45, category: 'push' }); }); const small = [];
  for (const r of ['home', 'workout', 'plan', 'week', 'library', 'programme', 'progress', 'coach', 'profile', 'review', 'templates']) { await hash(r); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    ok(`One main heading on ${r}`, await has('main h1') === 1, await has('main h1'));
    small.push(...await p.evaluate(r => [...document.querySelectorAll('main button, main .btn, main summary, #nav a, #nav button')].filter(e => e.offsetParent && !e.closest('svg')).filter(e => { const b = e.getBoundingClientRect(), h = Math.max(b.height, parseFloat(getComputedStyle(e, '::after').height) || 0); return h < 43.5; }).map(e => `${r}: ${e.className || e.dataset.a} ${Math.round(e.getBoundingClientRect().height)}`), r)); }
  ok('Every button is at least 44 px high', !small.length, [...new Set(small)]); });

await test('backup', async () => {
  const evil = '"><i class=pwn></i>', st = await p.evaluate(() => JSON.parse(window.__gym.store.exportJSON())), d = st.data || st; const put = (o, k = '') => { if (typeof o === 'string') return ['date', 'lang', 'units', 'theme', 'weekStart', 'exId', 'status', 'type', 'load', 'role'].includes(k) ? o : o + evil; if (Array.isArray(o)) return o.map(x => put(x, k)); if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([a, x]) => [a, put(x, a)])); return o; };
  d.history = [{ ...d.draft, id: 'h1', startedAt: Date.now() - 9e7, endedAt: Date.now() - 86e6, pausedMs: 0, bodyweight: 70 }]; d.templates = [{ ...d.draft, id: 't1' }]; d.customExercises = [{ id: 'c1', name: 'Mine', primary: ['chest'], secondary: [], equip: [['dumbbells']], pattern: 'h_push', mech: 'c', diff: 1, load: 'db', cues: ['a'], ratio: .2 }];
  const bad = put(d); bad.settings = d.settings; bad.lastSummaryId = 'h1'; bad.exNotes = { ['leg_press' + evil]: evil };
  await hash('profile'); await click('[data-a=impPaste]'); await p.fill('.modal [name=t]', JSON.stringify({ ...st, data: bad })); await click('.modal form .btn'); await click('[data-a=impReplace]'); await click('[data-a=impGo]'); const got = await S();
  ok('The file was taken in', got.history.length === 1 && /pwn/.test(got.history[0].name)); const broken = [];
  for (const r of ['home', 'workout', 'plan', 'week', 'library', 'templates', 'programme', 'review', 'summary', 'progress', 'coach', 'profile']) { await hash(r); if (await has('.pwn')) broken.push(r); }
  ok('Nothing in the file becomes part of the page', !broken.length, broken); });
ok('No errors', !errs.length, errs); await b.close(); console.log(`\n${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
