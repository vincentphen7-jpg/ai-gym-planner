// Checks for version 1.4 (coach: injuries and questions; balanced programme under limitations). Run like scenarios.mjs.
import { chromium } from 'playwright';
import { EX_BY_ID } from '../js/data/exercises.js';
import { PARTS, limitedIds } from '../js/engine/limits.js';
import { fam, justPlan } from '../js/engine/generator.js';
import { buildProgrammePlan } from '../js/engine/programme.js';
import { PROGRAMME } from '../js/data/programme.js';
import { findInjury } from '../js/engine/injury.js';
import { answerTopic, findExercises } from '../js/engine/answers.js';
import { defaultState } from '../js/store.js';
const URL = process.env.APP_URL || 'http://localhost:8080/index.html', SHOTS = process.env.SHOTS;
const res = []; const ok = (n, c, i = '') => res.push([c ? 'PASS' : 'FAIL', n, typeof i === 'string' ? i : JSON.stringify(i)]);
const d = defaultState();

const V = { back: 'lower_back/upper_back', leg: 'knee/thigh/calf/ankle_foot' };
const INJ = [['I have a knee injury, make me a 45 minute leg workout', 'knee'], ['lutut saya cedera, buat latihan kaki 30 menit', 'knee'], ['bahu saya sakit', 'shoulder'], ['my legs are sore after leg day', ''], ['Saya masih pegal setelah leg day.', ''], ['kaki saya sakit habis latihan kemarin', ''], ['nyeri dada waktu latihan', 'URGENT'], ['chest is sore after bench press', ''], ['my knee no longer hurts', 'HEALED knee'], ['lutut saya sudah sembuh', 'HEALED knee'], ['lutut saya belum sembuh, buat latihan dada', 'knee'], ['I have no injury, make a chest workout', ''], ['my knee does not hurt', ''], ['workout that does not hurt my knee', 'knee'], ['latihan dada yang aman untuk bahu', 'shoulder'], ['my back is injured', V.back], ['kaki cedera', V.leg], ['kaki cedera, tepatnya lutut', 'knee'], ['Buatkan latihan dada dan triceps.', ''], ["I'm back from injury, full body please", ''], ['shoulder and elbow pain, train legs', 'shoulder,elbow'], ["Hari ini cuma punya 30 menit.", ''], ['tanpa barbell', '']];
const badI = INJ.filter(([t, e]) => { const r = findInjury(t); return ((r.urgent ? 'URGENT' : '') + (r.healed && r.parts.length ? 'HEALED ' : '') + (r.urgent ? '' : r.parts.map(p => p.join('/')).join())) !== e; }).map(([t]) => [t, findInjury(t).parts]);
ok('Injury wording, English and Indonesian', !badI.length, badI);
const badX = [['what is a Romanian deadlift?', 'rdl'], ['apa itu RDL', 'rdl'], ['cara melakukan lat pulldown', 'lat_pulldown'], ['how to do squats', 'back_squat'], ['what exercise for chest?', undefined]].filter(([t, id]) => findExercises(t)[0]?.id !== id); ok('Exercise names are found', !badX.length, badX);
const badA = [['berapa protein yang saya butuhkan?', 'protein'], ['how many sets should I do for chest?', 'sets'], ['kapan harus naik beban?', 'overload'], ['how long should I rest between sets', 'rest'], ['Buat program gym 5 kali seminggu.', undefined], ['Apa yang sebaiknya saya latih hari ini?', undefined]].filter(([t, k]) => answerTopic(t, {})?.topic !== k); ok('Topics are recognised', !badA.length, badA);

// Programme under every limitation
const old = [{ endedAt: Date.now() - 20 * 864e5, prog: 'upper_a', exercises: [] }], prob = [], short = []; let n = 0;
for (const gym of d.gyms) for (const lv of ['light', 'full']) for (const part of PARTS) for (const day of PROGRAMME.order) for (const v of [30, 60]) for (const history of [[], old]) {
  n++; const profile = { ...d.profile, injuries: [part], limitLevel: { [part]: lv } }, plan = buildProgrammePlan(day, v, { profile, gym, history }), ids = plan.exercises.map(i => i.exId), bad = limitedIds(profile), tag = [gym.name, lv, part, day, v];
  if (ids.some(i => bad.has(i)) || new Set(ids).size !== ids.length) prob.push([...tag, 'limited or repeated']);
  const base = buildProgrammePlan(day, v, { profile: d.profile, gym, history });
  const f = ids.map(i => fam(EX_BY_ID[i])), basic = base.exercises.map(i => fam(EX_BY_ID[i.exId]));
  if (f.length - new Set(f).size > basic.length - new Set(basic).size) prob.push([...tag, 'near-duplicate', ids.join()]);
  if (plan.notes.some(t => / left out/.test(t) && ids.some(i => t.startsWith(EX_BY_ID[i].name + ' left out')))) prob.push([...tag, 'wrong note']);
  const min = plan.estimate.totalMin; if (min > Math.max(v * 1.15, base.estimate.totalMin + 3)) prob.push([...tag, 'too long', min]);
  if (history.length && min < v * 0.6) short.push([...tag, Math.round(min), ids.join()]);
}
ok('Programme: nothing limited, repeated, wrongly noted or too long', !prob.length, prob.length ? [prob.length, prob.slice(0, 6)] : `${n} sessions`);
ok('Programme: sessions keep a useful length', short.length < n * 0.03, [short.length, short.slice(0, 8)]);
const why = justPlan({ profile: { ...d.profile, injuries: ['knee'], limitLevel: { knee: 'full' } } });
ok('Reason only names what the workout trains', !/legs|calves|core|last session/.test(why.why), why);

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150); };
const shot = async name => { if (SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const ask = async t => { await p.fill('#coachQ', t); await p.click('.composer button'); await p.waitForTimeout(120); const s = await S(); return { s, last: s.chat.at(-1), prev: s.chat.at(-2) }; };
await p.goto(URL); await p.waitForTimeout(400); await hash('coach');
let r = await ask('I have a knee injury, make me a 45 minute leg workout');
const kneeBad = limitedIds({ injuries: ['knee'], limitLevel: { knee: 'full' } }), safe = s => s.draft.exercises.length > 0 && !s.draft.exercises.some(i => kneeBad.has(i.exId));
ok('Coach protects the knee and asks before saving', safe(r.s) && r.last.card.type === 'limits' && !r.s.profile.injuries.length && r.prev.card.live, r.s.draft.exercises.map(i => i.exId)); await shot('coach-injury');
await hash('plan'); ok('The plan says it is protected', /Protected in this workout only: Knee/.test(await p.locator('.plan-head').innerText())); await p.click('[data-a=regen]'); await p.waitForTimeout(100); ok('Regenerate keeps the protection', safe(await S()));
await hash('coach'); await p.click('[data-a=limSave]'); await p.waitForTimeout(100); r.s = await S(); ok('Saved after a tap', r.s.profile.injuries.join() === 'knee' && r.s.profile.limitLevel.knee === 'full');
r = await ask('lutut saya sudah sembuh'); ok('Healed asks first', r.last.card?.remove && r.s.profile.injuries.length === 1); await p.click('[data-a=limSave]'); await p.waitForTimeout(100); ok('Healed removes after a tap', !(await S()).profile.injuries.length);
r = await ask('kaki saya cedera'); ok('Unclear part: person picks', r.last.card.pick.length === 4 && !r.last.card.sel.length && await p.locator('[data-a=limSave]').isDisabled()); await shot('coach-pick');
await p.locator('[data-a=limPick][data-v=ankle_foot]').click(); await p.waitForTimeout(80); await p.click('[data-a=limNo]'); await p.waitForTimeout(80); ok('"Not now" changes nothing', !(await S()).profile.injuries.length);
const drafts = JSON.stringify((await S()).draft); r = await ask('nyeri dada waktu latihan'); ok('Chest pain: no workout, get help', /darurat/.test(r.last.text) && !r.last.card && JSON.stringify(r.s.draft) === drafts);
r = await ask('what is a Romanian deadlift?'); ok('Explains an exercise', r.last.card?.id === 'rdl' && JSON.stringify(r.s.draft) === drafts); await shot('coach-exercise');
await p.locator('.msgs [data-a=info]').last().click(); await p.waitForTimeout(500); ok('Opens the movement', await p.locator('.poses').count() === 1); await p.keyboard.press('Escape'); await p.reload(); await p.waitForTimeout(300); await hash('coach');
r = await ask('how many sets should I do for chest?'); ok('Answers sets', /about 8 hard sets/.test(r.last.text) && JSON.stringify(r.s.draft) === drafts, r.last.text);
r = await ask('berapa protein yang saya butuhkan?'); ok('Answers in Indonesian', /100–140 g/.test(r.last.text) && /bukan saran medis/.test(r.last.text), r.last.text);
r = await ask('bahu cedera, buat program 4 hari seminggu'); ok('Weekly plan plus save question', r.prev.card?.type === 'week' && r.last.card?.type === 'limits');
r = await ask('Buatkan latihan dada dan triceps.'); ok('Normal requests still work', r.last.card?.type === 'plan' && !r.s.draft.protect);
r = await ask('leg press'); ok('Bare name explains it', r.last.card?.id === 'leg_press');
await p.evaluate(() => window.__gym.store.update(s => { s.settings.lang = 'id'; s.settings.theme = 'light'; })); await p.reload(); await p.waitForTimeout(400); await hash('coach');
r = await ask('siku saya nyeri, buat latihan 30 menit'); await shot('coach-id'); ok('Card in Indonesian', /Simpan ke Profil/.test(await p.locator('.msg').last().innerText()));
const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
await hash('library'); const dc = await p.locator('.diff').first().evaluate(e => getComputedStyle(e).color); await hash('profile'); const xc = await p.locator('.btn.danger').first().evaluate(e => getComputedStyle(e).color);
ok('Light theme contrast 4.5:1', [dc, xc].every(c => 1.05 / (lum(c) + 0.05) >= 4.5), [dc, xc]);
for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 780 }); for (const h of ['coach', 'plan', 'home']) { await hash(h); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) ok(`Sideways scroll ${h} ${w}`, false, String(o)); } }
ok('No page errors', !errs.length, errs.join(' | '));
for (const x of res) console.log(x.join('  ')); await b.close(); process.exit(res.some(x => x[0] === 'FAIL') ? 1 : 0);
