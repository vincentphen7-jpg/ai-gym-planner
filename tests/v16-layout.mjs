// Layout at seven widths, light and dark, English and Indonesian: no sideways scrolling, no clipped or overlapping buttons.
// SHOTS=/some/folder node tests/v16-layout.mjs also saves screenshots to look at.
import { chromium } from 'playwright';
import fs from 'node:fs';
const URL_ = process.env.APP_URL || 'http://localhost:8080/index.html', SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let fails = 0, n = 0; const ok = (name, c, info) => { n++; if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${c ? '' : '  ' + JSON.stringify(info)}`); };
const SIZES = [[320, 568], [375, 667], [390, 844], [393, 852], [430, 932], [820, 1180], [1280, 800]];
const seed = async lang => { const w = await import('./js/workflow.js'), st = window.__gym.store, now = Date.now(), D = 864e5;
  st.update(s => { s.settings.lang = lang; s.settings.theme = lang === 'id' ? 'dark' : 'light'; s.profile.setup = true; });
  for (const [i, cat] of ['push', 'legs', 'pull', 'push'].entries()) { const p = w.generate({ minutes: 45, category: cat, seed: 3 }), at = now - (8 - i * 2.4) * D; p.exercises.forEach((x, k) => x.sets.forEach((q, j) => { q.done = !(k === 2 && j > 0); q.reps = 12; q.weight = q.weight || 30 + i * 5; q.rpe = 8; q.completedAt = at - 27e5 + (k * 4 + j) * 1e5; })); st.update(s => s.history.push({ ...p, id: 'h' + i, startedAt: at - 27e5, endedAt: at, pausedMs: 0, actual: { warmup: 5, cooldown: null }, bodyweight: 70 })); }
  st.update(s => { s.lastSummaryId = 'h3'; s.templates.push({ ...s.history[3], id: 't1', name: 'A template with quite a long name' }); }); w.generate({ minutes: 120, category: 'pull', seed: 3 }); };
const check = p => p.evaluate(() => { const W = document.documentElement.clientWidth, out = []; if (document.documentElement.scrollWidth > W) out.push('page ' + document.documentElement.scrollWidth);
  const vis = [...document.querySelectorAll(document.querySelector('.modal') ? '.modal *' : '#main *, #nav *')].filter(e => e.offsetParent && e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false);
  const scrolls = e => { for (let x = e.parentElement; x; x = x.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(x).overflowX) && x !== document.body) return true; };
  for (const e of vis) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1) && !scrolls(e)) { out.push('outside ' + (e.className || e.tagName) + ' ' + Math.round(r.right)); break; } }
  for (const e of vis.filter(e => e.matches('button,.btn,.chip'))) if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') { out.push('cut ' + e.innerText.slice(0, 30)); }
  const t = vis.filter(e => e.matches('button,a.btn,input,select') && !e.closest('svg')).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width > 4); 
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < Math.min(t.length, i + 12); j++) { const [a, x] = t[i], [c, y] = t[j]; if (a.contains(c) || c.contains(a) || a.closest('#nav') || c.closest('#nav') || a.closest('.five,.switch') || c.closest('.five,.switch')) continue; const ox = Math.min(x.right, y.right) - Math.max(x.left, y.left), oy = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (ox > 3 && oy > 3) { out.push('overlap ' + (a.innerText || a.name) + ' / ' + (c.innerText || c.name)); } }
  return out.slice(0, 4); });
for (const [w, h] of SIZES) for (const lang of ['en', 'id']) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await ctx.newPage(), bad = []; await p.goto(URL_); await p.waitForFunction(() => window.__booted); await p.evaluate(seed, lang); await p.reload(); await p.waitForFunction(() => window.__booted);
  const look = async name => { await p.waitForTimeout(lang === 'en' ? 260 : 120); const r = await check(p); if (r.length) bad.push([name, ...r]); if (SHOTS && (lang === 'en' || w === 390)) await p.screenshot({ path: `${SHOTS}/${w}-${lang}-${name}.png`, fullPage: !name.startsWith('m-') }); };
  const hash = r => p.evaluate(r => { location.hash = r; }, r), close = () => p.evaluate(() => document.querySelector('.modal')?.remove());
  for (const r of ['home', 'workout', 'plan', 'week', 'library', 'templates', 'programme', 'review', 'progress', 'coach', 'profile', 'summary']) { await hash(r); await p.waitForTimeout(60); await p.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; })); await look(r); }
  await hash('home'); await p.waitForTimeout(80); await p.click('[data-a=checkin]'); await look('m-checkin'); await close(); await p.locator('.recmap [data-m=chest]').first().dispatchEvent('click'); await look('m-muscle'); await close();
  await hash('summary'); await p.waitForTimeout(80); await p.click('[data-a=histEdit]'); await look('m-edit'); await close();
  await hash('plan'); await p.waitForTimeout(80); await p.click('[data-a=startDraft]'); await look('active-start'); await p.click('[data-a=warmDone]'); await p.evaluate(() => { document.querySelector('.prog-d').open = true; }); await look('active');
  await p.click('[data-a=timeLeft]'); await look('m-time'); await close(); await p.getByRole('button', { name: /Replace|Ganti/ }).first().click(); await p.locator('.modal .chip').nth(1).click(); await look('m-replace'); await close();
  await p.click('.done-set'); await p.waitForTimeout(80); await p.locator('[data-a=finishAsk]').last().click(); await look('m-finish'); await close(); await hash('templates'); await p.waitForTimeout(80); await p.waitForTimeout(2000); await p.click('[data-a=tplStart]'); await look('m-guard'); await close();
  await hash('profile'); await p.waitForTimeout(80); const txt = await p.evaluate(() => window.__gym.store.exportJSON()); await p.click('[data-a=impPaste]'); await p.locator('.modal [name=t]').evaluate((e, t) => { e.value = t; }, txt); await p.click('.modal form .btn'); await look('m-import');
  ok(`${w} × ${h}, ${lang === 'en' ? 'English, light' : 'Indonesian, dark'}`, !bad.length, bad); await ctx.close(); }
console.log(`${n - fails}/${n} passed`); await b.close(); process.exit(fails ? 1 : 0);
