// Checks for version 1.2 (movement pictures). Run like scenarios.mjs. Uses the real service worker.
import { openPage } from './pages.mjs';
import { chromium } from 'playwright';
import { EXERCISES } from '../js/data/exercises.js';
import { mediaFor, ARTS, videoSearch } from '../js/data/media.js';
import { PROGRAMME } from '../js/data/programme.js';
import fs from 'fs';
const URL = process.env.APP_URL || 'http://localhost:8080/index.html', SHOTS = process.env.SHOTS;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
const res = []; const ok = (n, c, i = '') => res.push([c ? 'PASS' : 'FAIL', n, String(i)]);
const hash = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150); };
const shot = async n => { if (SHOTS) { await p.waitForTimeout(500); await p.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const file = f => new globalThis.URL('../media/' + f, import.meta.url);

const ids = new Set(EXERCISES.map(e => e.id)), raw = fs.readFileSync(new globalThis.URL('../js/data/media.js', import.meta.url), 'utf8').match(/`\n([\s\S]*?)`;/)[1].trim().split('\n').map(l => l.split(' ')[0]);
ok('Every mapped id is a real exercise, listed once', raw.every(i => ids.has(i)) && new Set(raw).size === raw.length, raw.length);
ok('Every picture file exists, no spare ones', ARTS.every(a => fs.existsSync(file(a + '.svg'))) && fs.readdirSync(file('')).filter(f => f.endsWith('.svg')).length === ARTS.length, ARTS.length);
const prog = Object.values(PROGRAMME.days).flatMap(d => [...d.short, ...d.long]).flatMap(i => [i.id, ...i.alt]);
ok('Every programme exercise and its swaps have a picture', prog.every(mediaFor), prog.filter(i => !mediaFor(i)));

await p.goto(URL); await p.waitForTimeout(500);
await hash('library'); await p.locator('[data-c=libAvail]').uncheck(); await p.waitForTimeout(200);
const shown = await p.locator('#libList .rowlink').count();
ok('Library rows show thumbnails', shown > 100 && await p.locator('#libList .thumb').count() === shown, shown); await shot('library');
const open = async q => { await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); await p.fill('#libQ', q); await p.locator('#libList .rowlink').first().click(); await p.waitForTimeout(400); };
await open('Leg Press');
ok('Picture moves, with two poses', await p.locator('.poses.play.n2 svg').count() === 2); await shot('info');
const seen = new Set(); for (let i = 0; i < 12; i++) { seen.add(await p.evaluate(() => [...document.querySelectorAll('.poses svg')].map(s => Math.round(getComputedStyle(s).opacity)).join(''))); await p.waitForTimeout(200); }
ok('Poses take turns', seen.has('10') && seen.has('01'), [...seen]);
await p.click('[data-a=poseToggle]'); ok('Side by side view', await p.locator('.poses:not(.play) svg').count() === 2); await shot('side-by-side');
const href = await p.locator('.move a').getAttribute('href'); ok('Video search link', href === videoSearch('Leg Press') && href.includes('Leg%20Press'), href);
await open('Smith Machine Row'); ok('Close variation is labelled', await p.getByText('close variation').count() === 1);
await open('Renegade'); ok('No picture: says so and still links a video', await p.getByText('No picture for this one yet').count() === 1 && await p.locator('.move a').count() === 1);
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
await hash('programme'); await shot('programme'); await p.locator('.exline').first().click(); await p.waitForTimeout(300);
ok('Programme exercise opens its picture', await p.locator('.poses svg').count() === 2);
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
await p.locator('[data-a=progOpen]').first().click(); await p.waitForTimeout(300); ok('Plan cards show thumbnails', await p.locator('.pcard .thumbbtn').count() >= 4); await shot('plan');
await p.locator('[data-a=startDraft]').first().click(); await p.waitForTimeout(300); await shot('active');
await p.locator('.cur [data-a=demo]').click(); await p.waitForTimeout(300); ok('Active workout opens the picture', await p.locator('.poses svg').count() === 2);
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
await openPage(p, '.cur [data-a=replace]'); await p.locator('.cur [data-a=replace]').first().click(); await p.locator('[data-a=repReason]').first().click(); await p.waitForTimeout(200); ok('Replacement choices show thumbnails', await p.locator('.modal .rowlink .thumb').count() > 0); await shot('replace');
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));

// Overflow, Indonesian, light theme, reduced motion
await p.evaluate(() => window.__gym.store.update(s => { s.settings.lang = 'id'; s.settings.theme = 'light'; })); await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.waitForTimeout(500);
await hash('library'); await open('Leg Press'); const txt = await p.locator('.modal').innerText();
ok('Indonesian labels', /Cari video/.test(txt) && /Otot yang dilatih/.test(txt) && !/Find a video|Play movement|Muscles worked/.test(txt));
ok('Reduced motion starts still', await p.locator('.poses.play').count() === 0 && await p.locator('.poses svg').count() === 2); await shot('light-id');
for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 780 }); for (const r of ['library', 'programme', 'plan', 'active']) { await hash(r); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) ok(`No sideways scroll: ${r} at ${w}`, false, over); } }
ok('No sideways scroll at 320 and 390 px', !res.some(r => /sideways scroll:/.test(r[1])));

// Offline: pictures are saved in the background, then every one of them must load without a connection.
let n = 0; for (let i = 0; i < 60 && n < ARTS.length; i++) { await p.waitForTimeout(500); n = await p.evaluate(async () => (await (await caches.open('gym-media-1')).keys()).length); }
ok('All pictures saved for offline', n === ARTS.length, n);
await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(600); await hash('library'); await open('Barbell Hip Thrust');
ok('Picture works offline', await p.locator('.poses svg').count() === 2);
ok('No page errors', !errs.length, errs.join(' | '));
for (const r of res) console.log(r.join('  ')); await b.close(); process.exit(res.some(r => r[0] === 'FAIL') ? 1 : 0);
