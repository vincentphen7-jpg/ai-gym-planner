// 1.7 rules without a browser: comparing sessions, weeks on target, own rest times, limits on numbers.
import { verdict, weeksOnTarget, streak } from '../js/engine/trend.js';
import { startingWeight } from '../js/engine/progression.js';
import { generateWorkout, buildItem } from '../js/engine/generator.js';
import { buildProgrammePlan } from '../js/engine/programme.js';
import { inRange } from '../js/engine/validate.js';
import { estimateSession } from '../js/engine/calories.js';
import { getExercise } from '../js/data/exercises.js';
import { T, setLang } from '../js/i18n.js';
let fails = 0, n = 0; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + JSON.stringify(info)}`); };
globalThis.document ??= { documentElement: {} };
const { defaultState, migrate } = await import('../js/store.js');
const at = (sets, gym = 'g1', date = 1) => ({ date, sessionId: 's', gymId: gym, sets: sets.map(([weight, reps]) => ({ weight, reps, type: 'working', done: true })) }), E = id => getExercise(id), press = E('machine_chest_press'), v = (a, b, e = press, g) => verdict(e, at(a), b && at(b, g)).join();

ok('First time', v([[40, 10]]) === 'first');
ok('More weight, and stronger', v([[45, 10]], [[40, 10]]) === 'weight,strength,volume', v([[45, 10]], [[40, 10]]));
ok('More weight for fewer reps can still be only "more weight"', v([[45, 5]], [[40, 10]]) === 'weight', v([[45, 5]], [[40, 10]]));
ok('More repetitions at the same weight', v([[40, 11], [40, 10]], [[40, 10], [40, 10]]).startsWith('reps'));
ok('An extra set at the same weight is only more volume', v([[40, 10], [40, 10], [40, 10]], [[40, 10], [40, 10]]) === 'volume', v([[40, 10], [40, 10], [40, 10]], [[40, 10], [40, 10]]));
ok('The same again is held', v([[40, 10], [40, 9]], [[40, 10], [40, 9]]) === 'held');
ok('Clearly less is lower', v([[35, 8]], [[40, 10]]) === 'lower' && v([[40, 7]], [[40, 10]]) === 'lower');
ok('Another gym\'s machine is not compared', v([[60, 10]], [[40, 10]], press, 'g2') === 'gym');
ok('Free weights are compared between gyms', v([[24, 10]], [[22, 10]], E('db_bench'), 'g2').startsWith('weight'));
ok('Less assistance counts as harder, more as easier', v([[20, 8]], [[30, 8]], E('assisted_pullup')).startsWith('weight') && v([[40, 8]], [[30, 8]], E('assisted_pullup')) === 'lower', [v([[20, 8]], [[30, 8]], E('assisted_pullup')), v([[40, 8]], [[30, 8]], E('assisted_pullup'))]);
ok('Timed holds use seconds', v([['', 50]], [['', 40]], E('plank')) === 'reps', v([['', 50]], [['', 40]], E('plank')));

const w = weeksOnTarget(['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22'], '2026-12-01', '2026-12-23', 2);
ok('Weeks run Monday to Sunday', w.map(x => x.week).join() === '2026-11-30,2026-12-07,2026-12-14,2026-12-21' && w.map(x => x.n).join() === '2,2,2,1', w);
ok('The running week does not break a row of weeks', streak(w) === 3); ok('A missed week does', streak(weeksOnTarget(['2026-12-01', '2026-12-17'], '2026-12-01', '2026-12-23', 1)) === 1);
ok('A year boundary and a clock change lose no week', weeksOnTarget([], '2026-03-01', '2027-03-01', 3).length === 54, weeksOnTarget([], '2026-03-01', '2027-03-01', 3).length);

const d = defaultState(), own = { ...d.profile, restFor: { machine_chest_press: 200 } };
ok('Own rest time is used for that exercise only', buildItem(press, own, [], false).rest === 200 && buildItem(E('lat_pulldown'), own, [], false).rest !== 200);
let kept = 0, seen = 0; for (let s = 1; s <= 40; s++) { const p = generateWorkout({ profile: own, gym: d.gyms[0], history: [], custom: [], prefs: {}, minutes: [30, 45, 60, 90][s % 4], category: 'push', seed: s }); for (const i of p.exercises) if (i.exId === 'machine_chest_press') { seen++; if (i.rest === 200) kept++; } }
ok('Fitting a plan to the time leaves own rest times alone', seen > 5 && kept === seen, [kept, seen]);
const pr = buildProgrammePlan('upper_a', 30, { profile: own, gym: d.gyms[0], history: [], custom: [] }); ok('The programme follows them too', pr.exercises.find(i => i.exId === 'machine_chest_press')?.rest === 200);

ok('Numbers are kept inside limits', inRange('age', '7') === 13 && inRange('weight', 9000) === 350 && inRange('height', '180.5') === 180.5 && inRange('age', 'abc') === null && inRange('age', '') === null && inRange('age', 'Infinity') === null);
const bad = migrate({ ...d, profile: { ...d.profile, age: -5, weight: 1e9, height: 'x', sessionMin: 0, name: { a: 1 }, setup: true }, settings: { ...d.settings, steps: 'oops', units: 'stone', lang: 7, theme: null } });
ok('Impossible stored values are repaired', bad.profile.age === 13 && bad.profile.weight === 350 && bad.profile.height === 170 && bad.profile.sessionMin === 10 && bad.profile.name === '' && Array.isArray(bad.settings.steps) && bad.settings.units === 'kg' && bad.settings.lang === 'en' && bad.settings.theme === 'light', [bad.profile, bad.settings]);
const good = { ...d, profile: { ...d.profile, age: null, weight: 81.3, name: 'Alex', setup: true }, settings: { ...d.settings, units: 'lb', steps: [-1.25, 1.25] } }; const m = migrate(JSON.parse(JSON.stringify(good)));
ok('Normal values, a blank age included, are left alone', JSON.stringify(m.profile) === JSON.stringify(good.profile) && JSON.stringify(m.settings) === JSON.stringify(good.settings));
const sw = g => startingWeight(E('leg_press'), { ...d.profile, gender: g }); ok('Without a gender the starting weight is in between', sw('female') <= sw('na') && sw('na') <= sw('male') && sw('female') < sw('male'), [sw('female'), sw('na'), sw('male')]);
const T0 = 1.8e12, hr = g => estimateSession({ id: 's', startedAt: T0 - 36e5, endedAt: T0, pausedMs: 0, wearable: { avgHR: 130 }, exercises: [{ uid: 'a', exId: 'leg_press', rest: 90, repMin: 8, repMax: 12, sets: [{ type: 'working', weight: 50, reps: 10, done: true, completedAt: T0 - 18e5 }] }] }, { weightKg: 70, profile: { ...d.profile, gender: g }, now: T0 }).total; ok('Heart rate calories too', hr('na') > Math.min(hr('male'), hr('female')) && hr('na') < Math.max(hr('male'), hr('female')), [hr('male'), hr('na'), hr('female')]);
setLang('id'); ok('"Back" the direction is not "back" the muscle', T('Go back') === 'Kembali' && T('Back') === 'Punggung'); setLang('en');
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
