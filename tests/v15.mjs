// Version 1.5: colour tiles. Big set controls, headline tiles, readable colours in every theme, theme change on upgrade.
import { openPage } from './pages.mjs';
import { chromium } from 'playwright';
const res = [], ok = (n, c, d = '') => res.push([c ? 'PASS' : 'FAIL', n, typeof d === 'string' ? d : JSON.stringify(d)]);
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__gym.store.get())));
const hash = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(250); };
const set = async fn => { await p.evaluate(fn); await p.evaluate(() => window.__gym.store.save(true)); await p.reload(); await p.waitForTimeout(400); };
await p.goto('http://localhost:8080/index.html'); await p.waitForTimeout(400); await p.click('[data-a=wSkip]'); await p.waitForTimeout(200);
ok('Starts light, with the bundled font', await p.evaluate(() => document.documentElement.dataset.theme === 'light' && document.fonts.check('800 20px "Figtree"')));
ok('New user: headline tiles explain themselves', /Shows up after your first workout/.test(await p.locator('.bento').innerText()));
await hash('progress'); ok('Progress works without history', await p.locator('.empty-state').count() === 1);

// Upgrade: the old dark default becomes light once, and choosing dark again sticks.
await set(() => { localStorage.setItem('gymplanner.v1', JSON.stringify({ ...window.__gym.store.get(), settings: { theme: 'dark', lang: 'en', units: 'kg' } })); window.__gym.store.load(); });
ok('Old dark default moves to light', (await S()).settings.theme === 'light');
await set(() => window.__gym.store.update(s => { s.settings.theme = 'dark'; })); ok('Dark stays when chosen', (await S()).settings.theme === 'dark' && await p.evaluate(() => document.documentElement.dataset.theme) === 'dark');
await set(() => window.__gym.store.update(s => { s.settings.theme = 'light'; }));

// Five weeks of made-up workouts.
await set(() => window.__gym.store.update(s => {
  s.profile.setup = true; s.backup.snoozeUntil = Date.now() + 9e8;
  s.history = [[28, 40], [21, 45], [14, 50], [7, 55], [0, 60]].map(([ago, w]) => { const t = Date.now() - ago * 864e5 - 36e5; return { id: 'h' + ago, name: 'Lower A', category: 'lower', muscles: [], startedAt: t, endedAt: t + 3e6, pausedMs: 0, minutes: 30, exercises: [{ uid: 'u' + ago, exId: 'leg_press', name: 'Leg Press', repMin: 8, repMax: 12, rest: 90, sets: [1, 2].map(n => ({ n, type: 'working', weight: w, targetReps: 10, reps: 10, rpe: 7, rir: '', done: true, completedAt: t + n * 3e5 })) }] }; });
}));
await hash('home'); let t = await p.locator('.bento').innerText();
ok('Home tiles: sessions, best lift, last step up', /1\/3/.test(t) && /Leg Press/.test(t) && /60 kg/.test(t) && /\+5/.test(t), t.replace(/\n+/g, ' '));
await p.waitForTimeout(300); ok('Home shows a drawing', await p.locator('.hero .tart path').count() === 1);
await hash('progress'); t = await p.locator('.lift').innerText();
ok('Progress headline and bars', /Leg Press up 20 kg/.test(t) && await p.locator('.lbars i').count() === 5, t.replace(/\n+/g, ' '));
const hs = await p.locator('.lbars i').evaluateAll(l => l.map(x => x.offsetHeight)); ok('Bars start at zero', Math.abs(hs[0] / hs[4] - 40 / 60) < 0.02, hs);

// One set with the big controls.
await hash('programme'); await p.locator('[data-a=progOpen]').first().click(); await p.waitForTimeout(200); await p.click('[data-a=startDraft]'); await p.waitForTimeout(400);
const w = p.locator('.now input').nth(0), r = p.locator('.now input').nth(1), w0 = +await w.inputValue(), tgt = +await r.getAttribute('placeholder');
await p.locator('.now [data-a=stepW]').nth(1).click(); await p.locator('.now [data-a=stepR]').nth(0).click();
ok('Plus adds 2.5 kg, minus takes one rep', +await w.inputValue() === w0 + 2.5 && +await r.inputValue() === tgt - 1);
ok('Everything for a set fits one screen', await p.locator('.done-set').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
await p.click('[data-a=warmDone]'); await p.waitForTimeout(100); await p.setViewportSize({ width: 375, height: 667 }); ok('Also on a small phone, once the warm-up is answered', await p.locator('.done-set').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight), await p.locator('.done-set').evaluate(e => e.getBoundingClientRect().bottom)); await p.setViewportSize({ width: 390, height: 844 });
await p.click('.done-set'); await p.waitForTimeout(200); let a = (await S()).active, s0 = a.exercises[0].sets[0];
ok('Set done saves those numbers and starts the rest', s0.done && s0.weight === w0 + 2.5 && s0.reps === tgt - 1 && !!a.rest);
await p.click('#resttile [data-a=restAdj][data-v="15"]'); await p.click('#resttile [data-a=restSkip]'); ok('Skip rest in the tile', !(await S()).active.rest && await p.locator('#resttile #restLeft').count() === 0);
await p.waitForTimeout(400); await openPage(p, '[data-a=setMore]'); await p.click('[data-a=setMore]'); await p.selectOption('.setmore select[id^=rpe]', '8'); await openPage(p, '.done-set'); await p.click('.done-set'); await p.waitForTimeout(200);
ok('Effort is saved, and the extra options stay open', (await S()).active.exercises[0].sets[1].rpe === 8 && await p.locator('.setmore').getAttribute('open') !== null);
await p.click('.cur-ex [data-a=demo]'); await p.waitForTimeout(400); ok('Picture fills the sheet', await p.locator('.poses').evaluate(e => e.offsetWidth > 280 && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)')); await p.keyboard.press('Escape');
for (let i = 0; i < 40; i++) { const btn = p.locator('.done-set'); if (await btn.getAttribute('data-a') === 'finishAsk') break; await btn.click(); await p.waitForTimeout(420); }
ok('Big button leads to the end of the workout', await p.locator('.done-set').getAttribute('data-a') === 'finishAsk' && (await S()).active.exercises.every(e => e.sets.every(x => x.done)));
await p.click('.done-set'); await p.click('[data-a=finishGo]'); await p.waitForTimeout(300); ok('Summary opens', await p.locator('.sum-hero').count() === 1);
await p.click('[data-a=shareImg]'); ok('Share image is made', await p.waitForSelector('.shareimg', { timeout: 5000 }).then(() => true, () => false)); if (process.env.SHOTS) await p.locator('.shareimg').screenshot({ path: process.env.SHOTS + '/share.png' }); await p.keyboard.press('Escape');

// Text contrast on every screen and theme, and no sideways scroll.
await p.evaluate(() => window.__gym.store.update(s => { s.lastSummaryId = null; })); await hash('programme'); await p.locator('[data-a=progOpen]').first().click(); await hash('home');
const low = () => p.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (col, under) => { cv.fillStyle = `rgb(${under})`; cv.fillRect(0, 0, 1, 1); cv.fillStyle = col; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const lum = c => { const v = c.map(x => (x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const out = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement; if (!n.data.trim() || !el.offsetParent || el.closest('svg,option,script,[disabled],.tip,#toast,#nav,.wlist .missed,.pcard.skipped')) continue;
    const chain = []; for (let e = el; e; e = e.parentElement) chain.unshift(e);
    let bg = [255, 255, 255]; for (const e of chain) bg = rgb(getComputedStyle(e).backgroundColor, bg);
    const cs = getComputedStyle(el), fg = rgb(cs.color, bg), [x, y] = [lum(bg), lum(fg)].sort((m, k) => k - m), ratio = (x + 0.05) / (y + 0.05), big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && cs.fontWeight >= 700);
    if (ratio < (big ? 3 : 4.5)) out.add(`${n.data.trim().slice(0, 24)} ${ratio.toFixed(1)}`);
  }
  return [...out].slice(0, 6);
});
for (const theme of ['light', 'dark', 'amoled']) for (const lang of theme === 'light' ? ['en', 'id'] : ['id']) {
  await set(`window.__gym.store.update(s => { s.settings.theme = '${theme}'; s.settings.lang = '${lang}'; })`); const bad = [], wide = [];
  for (const h of ['home', 'workout', 'plan', 'programme', 'programmes', 'week', 'library', 'templates', 'progress', 'review', 'coach', 'profile', 'summary']) {
    await p.setViewportSize({ width: 390, height: 844 }); await hash(h); const l = await low(); if (l.length) bad.push([h, ...l]);
    for (const vw of [320, 390, 1200]) { await p.setViewportSize({ width: vw, height: 844 }); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(h + vw); }
  }
  ok(`Readable text, ${theme} ${lang}`, !bad.length, bad); ok(`No sideways scroll, ${theme} ${lang}`, !wide.length, wide);
}
await p.setViewportSize({ width: 390, height: 844 }); await hash('plan'); await p.click('[data-a=startDraft]'); await p.waitForTimeout(300); await p.click('.done-set'); await p.waitForTimeout(200);
for (const theme of ['light', 'dark', 'amoled']) { await set(`window.__gym.store.update(s => { s.settings.theme = '${theme}'; })`); await hash('active'); const l = []; for (const v of [2, 1, 0]) { await p.click(`.panes [data-v="${v}"]`); await p.waitForTimeout(250); l.push(...await low()); } ok(`Readable workout screen, all three pages, ${theme}`, !l.length, l); }
ok('No page errors', !errs.length, errs.join(' | '));
for (const x of res) console.log(x.join('  ')); await b.close(); process.exit(res.some(x => x[0] === 'FAIL') ? 1 : 0);
