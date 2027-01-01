// Everything the app shows must change with the language. Opens every screen, presses every kind of button on it, in both languages with the same data,
// and lists the words that stayed the same. Needs the app on :8080, like the other browser tests.
import { chromium } from 'playwright';
import { EXERCISES } from '../js/data/exercises.js';
import { EX_ID, PATTERN_ID } from '../js/data/exercises-id.js';
const URL_ = process.env.APP_URL || 'http://localhost:8080/index.html', b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let n = 0, fails = 0; const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + JSON.stringify(info, null, 1)}`); }, errs = [];
const NOW = new Date('2026-12-23T10:00:00').getTime(), D = 864e5;

const bad = EXERCISES.filter(e => !EX_ID[e.id] || !EX_ID[e.id].name || EX_ID[e.id].steps.length !== e.cues.length);
ok('Every exercise has an Indonesian name and the same number of steps', !bad.length && EXERCISES.every(e => PATTERN_ID[e.pattern]), bad.map(e => e.id));

const page = async (lang, state, x = {}) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: lang === 'id' ? 'id-ID' : 'en-GB', ...x }), p = await ctx.newPage(); p.setDefaultTimeout(4000);
  p.on('pageerror', e => errs.push(`${lang} ${p.url().split('#')[1]}: ${e.message}`)); await p.clock.install({ time: NOW });
  p.reset = async (st, hash = 'home') => {
    await p.goto(new URL('manifest.webmanifest', URL_).href);
    if (st) await p.evaluate(s => new Promise(r => { localStorage.setItem('gymplanner.v1', JSON.stringify(s)); const q = indexedDB.deleteDatabase('gymplanner'); q.onsuccess = q.onerror = q.onblocked = r; }), { ...st, settings: { ...st.settings, lang } });
    await p.goto(URL_ + '#' + hash); await p.waitForFunction(() => window.__booted); await p.clock.runFor(60);
  };
  await p.reset(state); return p;
};

// ---- one set of data that fills every screen ----
const seed = await page('en', null, { locale: 'en-GB' });
ok('A phone in another language starts in English', await seed.evaluate(() => window.__gym.store.get().settings.lang) === 'en');
const fresh = await page('id', null);
ok('An Indonesian phone starts in Indonesian', await fresh.evaluate(() => window.__gym.store.get().settings.lang) === 'id' && /Selamat datang/.test(await fresh.locator('main').innerText()));
await fresh.context().close();
const by = id => EXERCISES.find(e => e.id === id), pick = pat => EXERCISES.filter(pat).map(e => e.id);
const lifts = [pick(e => e.primary[0] === 'chest' && e.mech === 'c')[0], pick(e => e.primary[0] === 'back')[0], pick(e => e.primary[0] === 'quads')[0], pick(e => e.primary[0] === 'biceps')[0]];
const session = (id, ago, w) => ({ id, name: 'Push Day', category: 'push', muscles: ['chest', 'back'], gymId: 'gym_main', startedAt: NOW - ago * D - 36e5, endedAt: NOW - ago * D, pausedMs: 0, bodyweight: 70, notes: '', prs: [], calories: { total: 250, source: 'estimate' },
  exercises: lifts.map((e, i) => ({ uid: id + i, exId: e, name: by(e).name, sets: [0, 1, 2].map(k => ({ type: 'working', weight: w + i * 5, reps: 10, targetReps: 10, done: true, rpe: k ? 8 : null, at: NOW - ago * D - 3e6 + k * 2e5 })) })) });
await seed.evaluate(() => { location.hash = 'workout'; }); await seed.clock.runFor(100);
await seed.locator('[data-a=wSkip]').click().catch(() => {});
const base = await seed.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
base.profile = { ...base.profile, setup: true, name: 'Alex', weight: 70, height: 175, age: 30 };
base.history = [session('a', 1, 40), session('b', 4, 37.5), session('c', 9, 35), session('d', 40, 30)];
base.bodyweightLog = [{ date: '2026-12-01', kg: 71 }, { date: '2026-12-20', kg: 70 }];
await seed.reset(base, 'workout'); await seed.locator('[data-a=justPlan]').first().click(); await seed.clock.runFor(200);
const planned = await seed.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
await seed.evaluate(() => { location.hash = 'plan'; }); await seed.clock.runFor(100); await seed.locator('[data-a=saveTpl]').click().catch(() => {}); await seed.clock.runFor(100);
await seed.evaluate(() => { location.hash = 'week'; }); await seed.clock.runFor(100); await seed.locator('[data-a=wkGen]').click(); await seed.clock.runFor(100); await seed.locator('[data-a=wkSave]').click(); await seed.clock.runFor(100);
const full = await seed.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
await seed.evaluate(() => { location.hash = 'plan'; }); await seed.clock.runFor(100); await seed.locator('[data-a=startDraft]').first().click(); await seed.clock.runFor(300);
const running = await seed.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
ok('The test data has a plan, a template, a week and a running workout', !!full.draft && full.templates.length > 0 && !!full.weekPlan && !!running.active, [!!full.draft, full.templates.length, !!full.weekPlan, !!running.active]);
const limited = { ...full, profile: { ...full.profile, limits: { knee: 'full', shoulder: 'light' } } }, empty = { ...base, history: [], bodyweightLog: [] };
await seed.context().close();

// ---- collect every text a person can see or hear ----
const collect = () => { const out = new Set(), add = s => { s = (s || '').replace(/\s+/g, ' ').trim(); if (/[A-Za-z]{2}/.test(s)) out.add(s); };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement; if (e && !e.closest('script,style,noscript,textarea.dump')) add(w.currentNode.data); }
  for (const e of document.querySelectorAll('[aria-label],[placeholder],[title],[alt],[aria-roledescription],[aria-valuetext]')) for (const a of ['aria-label', 'placeholder', 'title', 'alt', 'aria-roledescription', 'aria-valuetext']) add(e.getAttribute(a));
  add(document.title); return [...out]; };
const SKIP = new Set(['reloadApp', 'expJson', 'expCsv', 'install', 'repShare', 'shareImg', 'repGit', 'lang', 'wSet']); // leave the page, open the phone's own windows, or change the language (tested below)
const SCREENS = [['home', full], ['home', empty], ['workout', full], ['plan', full], ['plan', limited], ['week', full], ['library', full], ['templates', full], ['programme', full], ['programmes', full], ['review', full], ['active', running], ['summary', full], ['progress', full], ['progress', empty], ['coach', full], ['profile', limited], ['welcome', { ...empty, profile: { ...empty.profile, setup: false } }]];
const walk = async (lang, screens) => {
  const p = await page(lang, full), found = new Map(), take = async key => { for (const t of await p.evaluate(collect)) if (!found.has(t)) found.set(t, key); };
  for (const [route, st] of screens) {
    await p.reset(st, route); await take(route);
    for (const d of await p.locator('main details').all()) await d.evaluate(e => { e.open = true; });
    const acts = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-a]')].filter(e => e.offsetParent && !e.closest('#nav')).map(e => e.dataset.a))]);
    for (const a of acts.filter(a => !SKIP.has(a))) {
      await p.reset(st, route); await p.evaluate(a => document.querySelectorAll('main details').forEach(e => { if (e.querySelector(`[data-a="${a}"]`)) e.open = true; }), a);
      const el = p.locator(`[data-a="${a}"]:visible`).first(); if (!await el.count()) continue;
      await el.click({ timeout: 1500 }).catch(() => {}); await p.clock.runFor(250); await take(`${route} > ${a}`);
      // and one step further, inside a sheet
      const inner = await p.evaluate(() => [...new Set([...document.querySelectorAll('#modal [data-a]')].filter(e => e.offsetParent).map(e => e.dataset.a))]);
      for (const i of inner.filter(i => i !== 'closeModal' && !SKIP.has(i) && process.env.DEEP !== '0')) {
        const t = p.locator(`#modal [data-a="${i}"]:visible`).first(); if (!await t.count()) { await p.reset(st, route); await p.evaluate(a => document.querySelectorAll('main details').forEach(e => { if (e.querySelector(`[data-a="${a}"]`)) e.open = true; }), a); await p.locator(`[data-a="${a}"]:visible`).first().click({ timeout: 1500 }).catch(() => {}); await p.clock.runFor(200); }
        await p.locator(`#modal [data-a="${i}"]:visible`).first().click({ timeout: 1500 }).catch(() => {}); await p.clock.runFor(250); await take(`${route} > ${a} > ${i}`);
      }
    }
  }
  await p.context().close(); return found;
};
const parts = await Promise.all(['en', 'id'].flatMap(l => [0, 1].map(k => walk(l, SCREENS.filter((_, i) => i % 2 === k)))));
const [en, id] = [0, 2].map(i => new Map([...parts[i], ...parts[i + 1]]));

// ---- what may stay the same ----
let NAMES = EXERCISES.map(e => e.name).sort((a, b) => b.length - a.length);
const FREE = /\b(AI Gym Planner|AI Coach|Bahasa Indonesia|Indonesia|English|Alex Mollard|Alex|Apple Health|Health Connect|WHOOP|Fitbit|Garmin|Apple Watch|Health|Watch|Everkinetic|GymMane|CC BY-SA|Chromium|Chrome|Linux|iPhone|Safari|Android|YouTube|GitHub|RPE|RIR|PR|1RM|JSON|CSV|AMOLED|ID|EN|OK|kg|lbs?|cm|km|kcal|kkal|[Ss]ets?|[Rr]ep|[Vv]olume|[Tt]otal|[Tt]arget|[Pp]lan|[Tt]ips?|[Ss]mith|[Bb]arbell|[Bb]ar|[Dd]umbbell|[Ss]uperset|[Dd]eload|[Tt]empo|[Bb]iceps|[Tt]riceps|[Cc]ompound|[Bb]ack-off|[Ee]dit|[Dd]rop|[Ss]plit|[Gg]enerator|[Tt]emplate|[Gg]ym|[Bb]and|[Bb]rowser|[Ee]rror|[Oo]nline|[Oo]ffline|IndexedDB|localStorage|Nov(?:ember)? 2026|\d+ Nov|Nov|Dip|Pullover|Bryl Lim|Google|Paha \/ hamstring|Perut \/ hernia|v?\d[\d.]*)\b/g;
const left = t => { for (const x of NAMES) t = t.split(x).join(' '); return t.replace(FREE, ' ').replace(/\b(home|workout|plan|week|library|templates|programmes?|review|active|summary|progress|coach|profile|welcome)\b(?=\s*$)/g, m => m).replace(/https?:\S+/g, ' '); };
const same = [...id].filter(([t]) => en.has(t) && /[A-Za-z]{3}/.test(left(t))).map(([t, k]) => `${k}: ${t}`);
ok(`Nothing stays in one language (${en.size} English and ${id.size} Indonesian texts)`, !same.length, same);
const EN_WORD = /\b(the|your|you|with|and|for|this|that|from|weight|rest|exercise|exercises|workout|workouts|week|today|not|day|days|side|each|start|easy|light|last|time|next|left|right|hold|minutes?|seconds?|sets|reps|muscles?|copy)\b/i, ID_WORD = /\b(yang|untuk|dengan|dan|atau|kamu|gerakan|latihan|beban|istirahat|hari|minggu|menit|detik|repetisi|otot|belum|sudah|tidak|bahu|dada|punggung|lengan|kaki|salinan|mnt)\b/i;
const mixed = (map, re) => [...map].filter(([t, k]) => !k.endsWith('report') && re.test(left(t).replace(/Aplikasi sekarang berbahasa Indonesia|The app is now in English/, ''))).map(([t, k]) => `${k}: ${t}`);
ok('No English words on Indonesian screens', !mixed(id, EN_WORD).length, mixed(id, EN_WORD));
ok('No Indonesian words on English screens', !mixed(en, ID_WORD).length, mixed(en, ID_WORD));

// ---- switching while the app is open ----
const sw = await page('en', full, {}); await sw.reset({ ...full }, 'profile'); await sw.locator('[data-a=lang][data-v=id]').click(); await sw.clock.runFor(200);
ok('The language button changes the whole page at once', /Profil/.test(await sw.title()) && /Pengaturan/.test(await sw.locator('main').innerText()) && await sw.evaluate(() => document.documentElement.lang) === 'id');
await sw.evaluate(() => { location.hash = 'plan'; }); await sw.clock.runFor(200); const inId = await sw.locator('main').innerText();
await sw.evaluate(() => { location.hash = 'profile'; }); await sw.clock.runFor(100); await sw.locator('[data-a=lang][data-v=en]').click(); await sw.clock.runFor(200); await sw.evaluate(() => { location.hash = 'plan'; }); await sw.clock.runFor(200);
ok('A plan made in English reads in Indonesian and back', ID_WORD.test(inId) && !ID_WORD.test(await sw.locator('main').innerText())); await sw.context().close();
ok('No errors on any screen', !errs.length, [...new Set(errs)]);
await b.close(); console.log(`\n${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
