// Checks for version 1.3 (limitations, neutral defaults). Run like scenarios.mjs.
import { chromium } from 'playwright';
import fs from 'fs';
import { EXERCISES, EX_BY_ID } from '../js/data/exercises.js';
import { LIMITS, PARTS, limitedIds } from '../js/engine/limits.js';
import { generateWorkout, alternatives, CATEGORIES } from '../js/engine/generator.js';
import { buildProgrammePlan } from '../js/engine/programme.js';
import { defaultState } from '../js/store.js';
const URL = process.env.APP_URL || 'http://localhost:8080/index.html', SHOTS = process.env.SHOTS;
const res = []; const ok = (n, c, i = '') => res.push([c ? 'PASS' : 'FAIL', n, typeof i === 'string' ? i : JSON.stringify(i)]);

const d = defaultState();
ok('Defaults hold no personal details', d.profile.name === '' && !d.profile.injuries.length && !d.profile.injuryNote && !d.bodyweightLog.length);
const pats = new Set(EXERCISES.map(e => e.pattern));
ok('Limitation lists use real exercises and patterns', PARTS.every(p => { const l = LIMITS[p]; return [...l.avoid, ...l.soft, ...l.full.ids, ...(l.full.keep || [])].every(i => EX_BY_ID[i]) && l.full.pat.every(q => pats.has(q)); }));
let n = 0; const viol = [];
for (const lv of ['light', 'full']) for (const part of PARTS) {
  const profile = { ...d.profile, injuries: [part], limitLevel: { [part]: lv } }, bad = limitedIds(profile);
  const check = (what, ids) => { n++; if (ids.some(i => bad.has(i))) viol.push([lv, part, what]); };
  for (const gym of d.gyms) {
    for (const c of Object.keys(CATEGORIES).filter(c => c !== 'custom')) for (const minutes of [30, 60]) check(c, generateWorkout({ profile, gym, minutes, category: c, seed: n }).exercises.map(i => i.exId));
    for (const day of ['upper_a', 'lower_a', 'upper_b', 'lower_b', 'extra']) check(day, buildProgrammePlan(day, 60, { profile, gym }).exercises.map(i => i.exId));
    for (const id of ['bb_bench', 'leg_press', 'lat_pulldown']) check('swap ' + id, alternatives(id, 'preference', { profile, gym }).map(a => a.ex.id));
  }
}
ok('No plan, programme day or swap uses a limited exercise', !viol.length, viol.length ? viol.slice(0, 5) : `${n} checked`);
const custom = [{ ...EX_BY_ID.leg_press, id: 'cx', name: 'My squat machine', custom: true }];
ok('Custom exercises follow the limitation too', limitedIds({ injuries: ['knee'], limitLevel: { knee: 'full' } }, custom).has('cx'));

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150); };
const shot = async (n, sel) => { if (SHOTS) { if (sel) await p.locator(sel).scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const old = JSON.parse(fs.readFileSync(new globalThis.URL('fixtures/v1.0-state.json', import.meta.url)));
old.profile.injuryNote = 'my own note';
await p.goto(new globalThis.URL('manifest.webmanifest', URL).href); await p.evaluate(s => localStorage.setItem('gymplanner.v1', JSON.stringify(s)), old); await p.goto(URL); await p.waitForTimeout(400);
let s = await S();
ok('A saved profile survives the new defaults', Object.entries(old.profile).every(([k, v]) => JSON.stringify(s.profile[k]) === JSON.stringify(v)) && s.bodyweightLog.length === old.bodyweightLog.length && s.history.length === old.history.length);
ok('No setup prompt for existing users', await p.locator('[data-a=setupDone]').count() === 0);

await p.evaluate(() => { localStorage.clear(); window.__gym.store.reset(); }); await hash('workout'); await hash('home');
ok('New users are asked to set up', await p.locator('.welcome').count() === 1); await shot('home-new'); await p.click('[data-a=wSkip]'); await p.waitForTimeout(200);
await hash('programme'); await p.locator('[data-a=progOpen]').nth(2).click(); await p.waitForTimeout(200); // Lower A
await hash('profile'); await p.click('#limits [data-v=knee]'); await p.waitForTimeout(100); s = await S();
ok('New limitation starts at "Avoid completely"', s.profile.injuries.join() === 'knee' && s.profile.limitLevel.knee === 'full'); await shot('limits', '#limits details');
await hash('plan'); ok('Existing plan warns', await p.locator('[data-a=swapLimited]').count() === 1); await shot('plan-warn');
await p.click('[data-a=swapLimited]'); await p.waitForTimeout(200); s = await S(); const bad = limitedIds(s.profile);
ok('Warm-up follows too', !/squats/.test(s.draft.warmup.items.join()));
ok('One tap clears the plan', !s.draft.exercises.some(i => bad.has(i.exId)) && await p.locator('[data-a=swapLimited]').count() === 0, s.draft.exercises.map(i => i.exId).join());
await hash('workout'); ok('Generator names what it protects', /Knee/.test(await p.locator('.limline').innerText())); await shot('generator', '.limline');
await hash('profile'); await p.click('#limits [data-name=knee][data-v=light]'); await p.waitForTimeout(100); ok('Level can be relaxed', (await S()).profile.limitLevel.knee === 'light');
await p.click('#limits [data-name=injuries][data-v=knee]'); await p.waitForTimeout(100); s = await S(); ok('Limitation can be removed', !s.profile.injuries.length && !('knee' in s.profile.limitLevel));
await p.click('#limits [data-v=knee]'); await p.evaluate(() => window.__gym.store.update(s => { s.settings.lang = 'id'; })); await p.reload(); await p.waitForTimeout(400); await hash('profile');
const t = await p.locator('#limits').innerText(); ok('Indonesian', /Hindari sepenuhnya/.test(t) && /tidak pernah dipublikasikan/.test(t) && !/Avoid completely|left out|stays on|reminder/.test(t)); await shot('limits-id', '#limits details');
for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 780 }); for (const r of ['profile', 'workout', 'plan', 'home']) { await hash(r); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) ok(`Sideways scroll ${r} ${w}`, false, String(o)); } }
ok('No page errors', !errs.length, errs.join(' | '));
for (const r of res) console.log(r.join('  ')); await b.close(); process.exit(res.some(r => r[0] === 'FAIL') ? 1 : 0);
