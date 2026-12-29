// End-to-end checks of the 9 required scenarios in real headless Chrome.
// Run: npx http-server -p 8080 -c-1 . & node tests/scenarios.mjs
import { openPage } from './pages.mjs';
import { chromium } from 'playwright';
const URL = process.env.APP_URL || 'http://localhost:8080/index.html';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
const results = [];
const ok = (name, cond, info = '') => { results.push([cond ? 'PASS' : 'FAIL', name, info]); };
const S = () => p.evaluate(() => window.__gym.store.get());
const click = async sel => { await openPage(p, sel); await p.locator(sel).first().click(); await p.waitForTimeout(120); };
const hash = async h => { await p.evaluate(h => location.hash = h, h); await p.waitForTimeout(200); };

await p.goto(URL); await p.waitForTimeout(800);
await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(600);

async function genVia(minutes, cat) {
  await hash('workout');
  await click(`[data-a=genPick][data-name=minutes][data-v="${minutes}"]`);
  await click(`[data-a=genPick][data-name=category][data-v="${cat}"]`);
  await click('[data-a=genGo]');
  return (await S()).draft;
}
const exOf = async ids => p.evaluate(ids => ids.map(id => window.__ex(id)), ids);
await p.evaluate(async () => { const m = await import('./js/data/exercises.js'); window.__ex = id => m.getExercise(id); });

// 1
let d = await genVia(30, 'chest_tri');
let exs = await exOf(d.exercises.map(i => i.exId));
ok('1. 30-min chest & triceps', d.estimate.totalMin <= 31.5 && exs.some(e => e.primary.includes('chest') || e.primary.includes('upper_chest')) && exs.some(e => e.primary.includes('triceps')), `${d.estimate.totalMin.toFixed(1)} min: ${exs.map(e => e.name).join(', ')}`);
// 2
d = await genVia(45, 'back_bi');
exs = await exOf(d.exercises.map(i => i.exId));
ok('2. 45-min back & biceps', d.estimate.totalMin <= 46.5 && d.estimate.totalMin >= 38 && exs.some(e => e.primary.some(m => ['back', 'lats'].includes(m))) && exs.some(e => e.primary.includes('biceps')), `${d.estimate.totalMin.toFixed(1)} min: ${exs.map(e => e.name).join(', ')}`);
// 3 dumbbells-only gym
await p.evaluate(() => window.__gym.store.update(st => { st.gyms.push({ id: 'g_db', name: 'DB only', equipment: ['dumbbells', 'bodyweight'], custom: [] }); st.profile.activeGymId = 'g_db'; }));
d = await genVia(45, 'full');
exs = await exOf(d.exercises.map(i => i.exId));
const dbOnly = exs.every(e => e.equip.every(g => g.some(o => ['dumbbells', 'bodyweight'].includes(o))));
ok('3. Full body, dumbbells only', dbOnly && exs.length >= 4, exs.map(e => e.name).join(', '));
await p.evaluate(() => window.__gym.store.update(st => { st.profile.activeGymId = 'gym_main'; }));
// 4 replace when machine occupied
d = await genVia(30, 'chest_tri');
await hash('plan');
let target = d.exercises.find(i => true);
const before = (await exOf([target.exId]))[0];
await click(`[data-a=toggleCard][data-uid="${target.uid}"]`);
await click(`[data-a=replace][data-uid="${target.uid}"]`);
await click('[data-a=repReason][data-v=occupied]');
const altName = await p.locator('[data-a=repPick] b').first().textContent();
await click('[data-a=repPick]');
d = (await S()).draft;
const after = (await exOf([d.exercises[0].exId]))[0];
const machineIds = ['smith', 'chest_press', 'pec_deck', 'lat_pulldown', 'seated_row', 'shoulder_press', 'leg_press', 'leg_ext', 'leg_curl', 'hack_squat', 'cable'];
const blocked = before.equip.flat().filter(e => machineIds.includes(e));
ok('4. Replace exercise (machine occupied)', after.name === altName && after.id !== before.id && !after.equip.some(g => g.every(o => blocked.includes(o))) && Math.abs(d.estimate.totalMin) > 0, `${before.name} → ${after.name}; duration recalculated ${d.estimate.totalMin.toFixed(1)} min`);
// 5 modify during active session
await click('[data-a=startDraft]');
await p.waitForTimeout(200);
await click('[data-a=doneSet]');
await click('[data-a=restSkip]').catch(() => {});
let a = (await S()).active;
const n0 = a.exercises.length;
await click('[data-a=togglePlanEdit]');
await click('[data-a=addEx][data-mode=active]');
await p.fill('#addQ', 'face pull'); await p.waitForTimeout(150);
await click('[data-a=addPick]');
a = (await S()).active;
const added = a.exercises.length === n0 + 1;
const lastUid = a.exercises[a.exercises.length - 1].uid;
await click(`[data-a=move][data-uid="${lastUid}"][data-d="-1"]`);
a = (await S()).active;
const moved = a.exercises[a.exercises.length - 2].uid === lastUid;
const third = a.exercises[2];
await click(`[data-a=toggleCard][data-uid="${third.uid}"]`);
await click(`[data-a=removeEx][data-uid="${third.uid}"]`);
a = (await S()).active;
ok('5. Modify workout during active session', added && moved && !a.exercises.some(i => i.uid === third.uid) && a.exercises[0].sets.some(s => s.done), `added, reordered, removed; ${a.exercises.length} exercises`);
await click('[data-a=togglePlanEdit]');
// 8 resume interrupted (reload mid-session)
await p.reload(); await p.waitForTimeout(600);
await hash('home');
const resumeShown = await p.locator('[data-a=goActive]').count();
await click('[data-a=goActive]');
a = (await S()).active;
ok('8. Resume interrupted workout', resumeShown > 0 && a && a.exercises[0].sets.some(s => s.done) && (await p.locator('.srow.done').count()) >= 1, 'state restored after reload');
// 9 offline: service worker cached, go offline, reload, log a set
await p.waitForTimeout(1500);
const swReady = await p.evaluate(async () => !!(await navigator.serviceWorker?.getRegistration()));
await ctx.setOffline(true);
await p.reload(); await p.waitForTimeout(800);
const loaded = await p.locator('.atop').count();
const doneBefore = (await S()).active.exercises.flatMap(i => i.sets).filter(s => s.done).length;
await click('[data-a=doneSet]');
await click('[data-a=restSkip]').catch(() => {});
const doneAfter = (await S()).active.exercises.flatMap(i => i.sets).filter(s => s.done).length;
ok('9. Core tracker works offline', swReady && loaded > 0 && doneAfter === doneBefore + 1, `service worker ${swReady ? 'active' : 'missing'}, set logged offline`);
await ctx.setOffline(false);
// 6 complete workout & save: log remaining sets with values
await p.evaluate(() => { const st = window.__gym.store.get(); st.active.exercises.forEach(it => it.sets.forEach(s => { if (!s.done) { s.done = true; s.reps = s.targetReps; s.rpe = 8; s.weight = s.weight === '' ? '' : s.weight; s.completedAt = Date.now(); s.restTaken = 90; } })); st.active.startedAt = Date.now() - 32 * 60000; window.__gym.store.save(true); });
await p.reload(); await p.waitForTimeout(500);
await hash('active');
await click('[data-a=finishAsk]');
await click('[data-a=finishGo]');
await p.waitForTimeout(300);
let st = await S();
const sumOk = st.history.length === 1 && !st.active && (await p.locator('.sum-hero').count()) === 1;
ok('6. Complete workout and save results', sumOk, `history=${st.history.length}, volume=${Math.round(st.history[0]?.summary.stats.totalVolume)} kg, kcal≈${Math.round(st.history[0]?.summary.calories.total)}`);
// 7 next workout uses previous performance: make last session hit top of range → expect increase suggestion
await p.evaluate(() => { const st = window.__gym.store.get(); const h = st.history[0]; h.exercises.forEach(it => it.sets.forEach(s => { if (s.type !== 'warmup') { s.reps = it.repMax; s.rpe = 8; if (s.weight === '' || s.weight == null) s.weight = ''; } })); h.endedAt = Date.now() - 3 * 86400000; h.startedAt = h.endedAt - 30 * 60000; window.__gym.store.save(true); });
await p.reload(); await p.waitForTimeout(400);
d = await genVia(30, 'chest_tri');
st = await S();
const prevIds = new Set(st.history[0].exercises.map(i => i.exId));
const withPrev = d.exercises.filter(i => i.rec?.prev);
const inc = d.exercises.filter(i => i.rec?.action === 'increase');
const prefilledSame = withPrev.every(i => i.rec.weight == null || i.sets.filter(s => s.type !== 'warmup').every(s => +s.weight === +i.rec.weight));
ok('7. Next workout uses previous performance', withPrev.length > 0 && inc.length > 0 && prefilledSame, `${withPrev.length} exercises with history, ${inc.length} increase suggestions (prefill keeps last weight until you accept)`);

console.log(results.map(r => r.join(' | ')).join('\n'));
console.log(errs.length ? 'PAGE ERRORS:\n' + errs.join('\n') : 'No page errors');
await b.close();
process.exit(results.some(r => r[0] === 'FAIL') ? 1 : 0);
