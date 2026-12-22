import * as store from '../store.js';
import { T, ML } from '../i18n.js';
import { esc, S, on, W, wNum, ex, dateLabel, toast, units } from './common.js';
import { barChart, lineChart, hBars } from './charts.js';
import { sessionStats } from '../engine/volume.js';
import { estimateSession } from '../engine/calories.js';
import { e1rm, exerciseHistory, allRecentPRs } from '../engine/progression.js';
import { localDate, parseLocalDate, startOfWeek, toDisplay, fmtDur, fromDisplay, addDays } from '../engine/util.js';
import { CATEGORIES } from '../engine/generator.js';
import { sessionName } from '../engine/weekly.js';
import { topLift, weekReview } from '../engine/review.js';
import { weekStats } from './home.js';
import { go } from '../app.js';

const f = { range: '30', group: 'day', from: '', to: '', exId: '', cal: null };

function cache(h) {
  const s = S();
  // Always derived from raw sets so edited records recalculate everything.
  const st = sessionStats(h, s.customExercises, s.profile.weight);
  const c = estimateSession(h, { weightKg: s.profile.weight, custom: s.customExercises, intensity: s.profile.intensity, avgHR: h.wearable?.avgHR, wearableKcal: h.wearable?.kcal, age: s.profile.age, gender: s.profile.gender });
  return { h, st, c, min: (h.endedAt - h.startedAt - (h.pausedMs || 0)) / 60000 };
}
function rangeBounds() {
  const now = new Date(); const end = f.range === 'custom' && f.to ? parseLocalDate(f.to).getTime() + 86399999 : now.getTime();
  let start;
  if (f.range === 'custom' && f.from) start = parseLocalDate(f.from).getTime();
  else if (f.range === 'all') start = 0;
  else start = end - (+f.range || 30) * 86400000;
  return [start, end];
}
function bucketKey(ts) {
  const d = new Date(ts);
  if (f.group === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  if (f.group === 'week') return localDate(startOfWeek(d));
  return localDate(d);
}
function bucketLabel(k) {
  if (f.group === 'month') { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(undefined, { month: 'short' }); }
  const d = parseLocalDate(k); return `${d.getDate()}/${d.getMonth() + 1}`;
}
function buckets(start, end) {
  const keys = []; let t = Math.max(start, end - 400 * 86400000);
  const seen = new Set();
  while (t <= end) { const k = bucketKey(t); if (!seen.has(k)) { seen.add(k); keys.push(k); } t += 86400000; }
  return keys;
}

export function renderProgress() {
  const s = S();
  const [start, end] = rangeBounds();
  const all = s.history.filter(h => h.endedAt && h.exercises.some(i => i.sets.some(x => x.done))).sort((a, b) => a.endedAt - b.endedAt);
  const rows = all.filter(h => h.endedAt >= start && h.endedAt <= end).map(cache);
  const keys = rows.length ? buckets(f.range === 'all' && rows.length ? rows[0].h.endedAt : start, end) : [];
  const agg = Object.fromEntries(keys.map(k => [k, { vol: 0, kcal: 0, min: 0, n: 0, rpe: [] }]));
  for (const r of rows) {
    const a = agg[bucketKey(r.h.endedAt)]; if (!a) continue;
    a.vol += r.st.totalVolume; a.kcal += r.c.total; a.min += r.min; a.n++; if (r.c.avgRpe) a.rpe.push(r.c.avgRpe);
  }
  const u = units();
  const totVol = rows.reduce((a, r) => a + r.st.totalVolume, 0), totMin = rows.reduce((a, r) => a + r.min, 0), totK = rows.reduce((a, r) => a + r.c.total, 0);
  const weeks = Math.max(1, (end - (f.range === 'all' && rows[0] ? rows[0].h.endedAt : start)) / (7 * 86400000));
  const target = parseInt(s.profile.freq) || 4;
  const perWeek = rows.length / weeks;
  // muscle sets & distribution
  const sets = {}, vol = {}, cnt = {};
  for (const r of rows) {
    for (const [m, n] of Object.entries(r.st.setsPerMuscle)) sets[m] = (sets[m] || 0) + n;
    for (const [m, v] of Object.entries(r.st.perMuscle)) vol[m] = (vol[m] || 0) + v;
    for (const p of r.st.perExercise) if (p.sets) cnt[p.name] = (cnt[p.name] || 0) + 1;
  }
  const totalMV = Object.values(vol).reduce((a, b) => a + b, 0) || 1;
  const exIds = [...new Set(all.flatMap(h => h.exercises.filter(e => e.sets.some(x => x.done && x.type !== 'warmup' && +x.weight > 0)).map(e => e.exId)))].filter(id => ex(id)?.load !== 'abw');
  if (!f.exId || !exIds.includes(f.exId)) f.exId = exIds[0] || '';
  const exH = f.exId ? exerciseHistory(f.exId, all).reverse() : [];
  const prs = allRecentPRs(all, s.customExercises, s.profile.weight, 8);
  const bw = [...s.bodyweightLog].sort((a, b) => a.date < b.date ? -1 : 1).filter(b => parseLocalDate(b.date).getTime() >= start - 86400000 && parseLocalDate(b.date).getTime() <= end);
  const tile = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  return `<header class="top"><h1>${T('Progress')}</h1></header>
  ${headline(all)}
  <section class="card filters-card">
    <div class="row wrap"><select data-c="pRange" aria-label="${T('Range')}">${[['7', T('{0} days', 7)], ['30', T('{0} days', 30)], ['90', T('{0} days', 90)], ['365', T('1 year')], ['all', T('All time')], ['custom', T('Custom')]].map(([v, l]) => `<option value="${v}" ${f.range === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select data-c="pGroup" aria-label="Group">${[['day', T('Day')], ['week', T('Week')], ['month', T('Month')]].map(([v, l]) => `<option value="${v}" ${f.group === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${f.range === 'custom' ? `<div class="row wrap"><input type="date" value="${f.from}" data-c="pFrom" aria-label="From"><input type="date" value="${f.to}" data-c="pTo" aria-label="To"></div>` : ''}
  </section>
  <section class="card"><div class="kpis k3">${tile(rows.length, T('Total workouts'))}${tile(fmtDur(totMin * 60), T('Total time'))}${tile(W(totVol).replace(/\.\d/, ''), T('Volume'))}
    ${tile('~' + Math.round(totK), T('Calories burned'))}${tile(rows.length ? '~' + Math.round(totK / rows.length) : '–', T('kcal per workout'))}${tile(perWeek.toFixed(1) + '/' + T('wk'), T('Consistency') + ` (${Math.min(100, Math.round(perWeek / target * 100))}%)`)}</div></section>
  <section class="card"><h3>${T('Weekly volume')} · ${u}</h3>${barChart(keys.map(k => ({ label: bucketLabel(k), value: toDisplay(agg[k].vol, u) })), { unit: u })}</section>
  <section class="card"><h3>${T('Calories burned')} (${T('est.')})</h3>${barChart(keys.map(k => ({ label: bucketLabel(k), value: agg[k].kcal })), { unit: 'kcal' })}</section>
  <section class="card"><h3>${T('Duration')} (${T('min')})</h3>${lineChart(keys.filter(k => agg[k].n).map(k => ({ label: bucketLabel(k), value: agg[k].min / agg[k].n })), { unit: 'min' })}</section>
  <section class="card"><h3>${T('Intensity')} (${T('avg RPE')})</h3>${lineChart(keys.filter(k => agg[k].rpe.length).map(k => ({ label: bucketLabel(k), value: agg[k].rpe.reduce((a, b) => a + b, 0) / agg[k].rpe.length })), { empty: T('Log RPE or RIR during sets to see intensity trends') })}</section>
  <section class="card"><h3>${T('Exercise progress')}</h3>
    ${exIds.length ? `<select data-c="pEx" aria-label="Exercise">${exIds.map(id => `<option value="${id}" ${id === f.exId ? 'selected' : ''}>${esc(ex(id)?.name || id)}</option>`).join('')}</select>
    <p class="lbl">${T('Estimated 1RM')} · ${u}</p>${lineChart(exH.map(x => ({ label: dateLabel(x.date, { day: 'numeric', month: 'numeric' }), value: toDisplay(Math.max(...x.sets.map(z => e1rm(z.weight, z.reps))), u) })), { unit: u })}
    <p class="lbl">${T('Top weight')} · ${u}</p>${lineChart(exH.map(x => ({ label: dateLabel(x.date, { day: 'numeric', month: 'numeric' }), value: toDisplay(Math.max(...x.sets.map(z => +z.weight || 0)), u) })), { unit: u })}` : `<p class="mute">${T('No workouts yet')}</p>`}
  </section>
  <section class="card"><h3>${T('Sets per muscle')}</h3>${hBars(Object.entries(sets).sort((a, b) => b[1] - a[1]).map(([m, n]) => ({ label: ML(m), value: Math.round(n * 10) / 10 })))}</section>
  <section class="card"><h3>${T('Muscle group distribution')}</h3>${hBars(Object.entries(vol).sort((a, b) => b[1] - a[1]).map(([m, v]) => ({ label: ML(m), value: Math.round(v / totalMV * 100) })), { unit: '%', max: 100 })}</section>
  <section class="card"><h3>${T('Most performed')}</h3>${hBars(Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, c]) => ({ label: n, value: c })), { unit: '×' })}</section>
  <section class="card"><h3>${T('Personal records')}</h3>${prs.length ? `<ul class="list">${prs.map(p => `<li><b>${esc(p.name)}</b><span>${p.type === 'reps' ? p.value + ' ' + T('reps') : p.type === 'e1rm' ? 'e1RM ' + W(p.value) : W(p.value)} · ${esc(dateLabel(p.date, { day: 'numeric', month: 'short' }))}</span></li>`).join('')}</ul>` : `<p class="mute">${T('PRs appear once you repeat exercises.')}</p>`}</section>
  <section class="card"><h3>${T('Body weight')}</h3>${lineChart(bw.map(b => ({ label: bucketLabel(b.date), value: toDisplay(b.kg, u) })), { unit: u })}
    <form class="row" data-s="logBw"><input type="number" step="0.1" inputmode="decimal" name="w" placeholder="${u}" aria-label="${T('Body weight')}" required><button class="btn">${T('Save')}</button></form></section>
  ${bodyCard(start, end)}
  ${calendar()}
  <section class="card"><h3>${T('History')}</h3><ul class="hist">${[...all].reverse().slice(0, 60).map(h => { const c = cache(h); return `<li><button class="rowlink" data-a="openSummary" data-id="${h.id}"><div><b>${esc(T(h.name))}</b><p class="mute small">${esc(dateLabel(h.endedAt))} · ${Math.round(c.min)} min · ${W(c.st.totalVolume)} · ~${Math.round(c.c.total)} kcal</p></div><span>›</span></button></li>`; }).join('') || `<li class="mute">${T('No workouts yet')}</li>`}</ul></section>`;
}

// The coloured tiles at the top: best lift, this week, new records, and sets against the target.
function headline(all) {
  const s = S(), u = units(), lift = topLift(all, s.customExercises), { count, target } = weekStats(), mon = localDate(startOfWeek());
  const top = lift ? Math.max(...lift.points.map(p => p.weight)) : 0;
  const prs = allRecentPRs(all, s.customExercises, s.profile.weight, 50).filter(p => localDate(new Date(p.date)) >= mon);
  const names = [...new Set(prs.map(p => p.name))];
  const r = weekReview({ history: s.history, custom: s.customExercises, profile: s.profile, weekStart: mon, sessionsTarget: target });
  const n = Math.max(target, count), boxes = Array.from({ length: Math.min(7, n) }, (_, i) => `<i class="${i < count ? 'on' : ''}">${i < count ? '<svg class="ico" viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-8.5"/></svg>' : ''}</i>`).join('');
  return `<section class="tile black lift">${lift ? `<h2>${lift.gain > 0 ? T('{0} up {1}', esc(lift.name), W(lift.gain)) : `${esc(lift.name)} ${W(lift.weight)}`}</h2>
    <div class="lbars">${lift.points.map(p => `<div><b>${wNum(p.weight)}</b><i style="height:${Math.round(p.weight / top * 150)}px"></i><span>${esc(dateLabel(p.date, { day: 'numeric', month: 'short' }))}</span></div>`).join('')}</div>` : `<h2>${T('Your best lift')}</h2><p>${T('Shows up after your first workout')}</p>`}</section>
  <div class="bento">
    <a class="tile mint" href="#review"><b class="num">${count}/${target}</b><span class="boxes" aria-hidden="true">${boxes}</span><b>${T('sessions this week')}</b></a>
    <section class="tile pink"><b class="num">${names.length}</b><span class="small">${names.slice(0, 2).map(esc).join('<br>')}</span><b>${T('new records this week')}</b></section>
  </div>
  <a class="card setcard" href="#review"><div class="hd"><h3>${T('Sets per muscle this week')}</h3><span aria-hidden="true">›</span></div><div class="hbars">${r.groups.map(g => `<div class="hb"><span>${esc(T(g.g))}</span><div class="hbt"><i style="width:${Math.min(100, g.n / g.target * 100)}%"></i></div><b>${Math.round(g.n * 10) / 10}/${g.target}</b></div>`).join('')}</div></a>`;
}

// Waist and arm next to weight: the scale alone can hide recomposition.
function bodyCard(start, end) {
  const s = S(), all = [...s.measurements].sort((a, b) => a.date < b.date ? -1 : 1);
  const list = all.filter(m => { const t = parseLocalDate(m.date).getTime(); return t >= start - 86400000 && t <= end; });
  const pts = k => list.filter(m => m[k]).map(m => ({ label: bucketLabel(m.date), value: m[k] }));
  const last = k => [...all].reverse().find(m => m[k])?.[k];
  const w = pts('waist'), a = pts('arm');
  const first = list.find(m => m.waist), lastW = [...list].reverse().find(m => m.waist);
  const near = d => [...s.bodyweightLog].sort((x, y) => Math.abs(parseLocalDate(x.date) - parseLocalDate(d)) - Math.abs(parseLocalDate(y.date) - parseLocalDate(d)))[0]?.kg;
  let note = '';
  if (first && lastW && parseLocalDate(lastW.date) - parseLocalDate(first.date) >= 14 * 86400000) {
    const dw = lastW.waist - first.waist, dk = (near(lastW.date) ?? 0) - (near(first.date) ?? 0);
    const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v * 10) / 10);
    note = `<p class="note">${T('Waist {0} cm, weight {1} kg over this period.', sign(dw), sign(dk))} ${dw <= -1 && Math.abs(dk) <= 1.5 ? T('A smaller waist at a steady weight fits recomposition.') : dw <= -1 ? T('Your waist is getting smaller.') : dw >= 1.5 && dk >= 1 ? T('Both are going up. A small calorie cut may help if fat loss is the goal.') : T('No big change yet. Give it a few more weeks.')}</p>`;
  }
  return `<section class="card"><h3>${T('Body measurements')}</h3>${note}
    ${all.length ? `<p class="lbl">${T('Waist')} · cm</p>${lineChart(w, { unit: 'cm', empty: T('No data in this period') })}<p class="lbl">${T('Upper arm')} · cm</p>${lineChart(a, { unit: 'cm', empty: T('No data in this period') })}` : `<p class="mute">${T('Measure every 2 weeks, in the morning. Waist at belly-button height, arm relaxed at its thickest point.')}</p>`}
    <form class="form grid2" data-s="logBody"><label>${T('Waist')} (cm)<input type="number" step="0.1" min="30" max="250" inputmode="decimal" name="waist" placeholder="${last('waist') || ''}"></label><label>${T('Upper arm')} (cm)<input type="number" step="0.1" min="10" max="80" inputmode="decimal" name="arm" placeholder="${last('arm') || ''}"></label><button class="btn">${T('Save')}</button></form>
    ${all.length ? `<details><summary>${T('All measurements')}</summary><ul class="list">${[...all].reverse().map(m => `<li><b>${esc(dateLabel(parseLocalDate(m.date), { day: 'numeric', month: 'short', year: 'numeric' }))}</b><span>${[m.waist && `${T('Waist')} ${m.waist}`, m.arm && `${T('Upper arm')} ${m.arm}`].filter(Boolean).join(' · ')} <button class="mini" data-a="bodyDel" data-d="${esc(m.date)}" aria-label="${T('Delete')}">×</button></span></li>`).join('')}</ul></details>` : ''}</section>`;
}
on('logBody', form => {
  const fd = new FormData(form), waist = +fd.get('waist') || null, arm = +fd.get('arm') || null; if (!waist && !arm) return;
  store.update(st => { const d = localDate(), old = st.measurements.find(m => m.date === d) || {}; st.measurements = st.measurements.filter(m => m.date !== d).concat([{ date: d, waist: waist || old.waist || null, arm: arm || old.arm || null }]); });
  toast(T('Saved')); go();
});
on('bodyDel', el => { store.update(st => { st.measurements = st.measurements.filter(m => m.date !== el.dataset.d); }); go(); });

function calendar() {
  const s = S();
  const base = f.cal ? new Date(f.cal) : new Date(); base.setDate(1);
  const y = base.getFullYear(), m = base.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const done = {}; s.history.filter(h => h.endedAt).forEach(h => { const k = localDate(new Date(h.endedAt)); (done[k] = done[k] || []).push(h); });
  const sched = {}; (s.weekPlan?.sessions || []).forEach(x => { if (x.status === 'planned') sched[x.date] = x; });
  const today = localDate();
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const k = localDate(new Date(y, m, d));
    const dn = done[k], sc = sched[k];
    cells += dn ? `<button class="cd done${k === today ? ' today' : ''}" data-a="openSummary" data-id="${dn[dn.length - 1].id}" title="${esc(dn.map(h => h.name).join(', '))}">${d}</button>`
      : `<span class="cd${sc ? ' sched' : ''}${k === today ? ' today' : ''}" title="${sc ? esc(T(sessionName(sc))) : ''}">${d}</span>`;
  }
  return `<section class="card"><div class="hd"><button class="icon" data-a="calNav" data-d="-1" aria-label="Previous month">‹</button><h3>${base.toLocaleDateString(s.settings.lang === 'id' ? 'id-ID' : 'en-GB', { month: 'long', year: 'numeric' })}</h3><button class="icon" data-a="calNav" data-d="1" aria-label="Next month">›</button></div>
    <div class="cal">${(s.settings.lang === 'id' ? ['S', 'S', 'R', 'K', 'J', 'S', 'M'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']).map(x => `<b>${x}</b>`).join('')}${cells}</div>
    <div class="legend"><span><i class="lg-done"></i>${T('completed')}</span><span><i class="lg-sched"></i>${T('planned')}</span></div></section>`;
}

on('pRange', el => { f.range = el.value; if (el.value === '365' || el.value === 'all') f.group = 'month'; else if (el.value === '90') f.group = 'week'; else f.group = 'day'; go(); });
on('pGroup', el => { f.group = el.value; go(); });
on('pFrom', el => { f.from = el.value; go(); });
on('pTo', el => { f.to = el.value; go(); });
on('pEx', el => { f.exId = el.value; go(); });
on('calNav', el => { const d = f.cal ? new Date(f.cal) : new Date(); d.setDate(1); d.setMonth(d.getMonth() + +el.dataset.d); f.cal = d.getTime(); go(); });
on('logBw', form => {
  const v = +new FormData(form).get('w'); if (!v) return;
  const kg = Math.round(fromDisplay(v, units()) * 10) / 10;
  store.update(st => { const d = localDate(); st.bodyweightLog = st.bodyweightLog.filter(b => b.date !== d).concat([{ date: d, kg }]); st.profile.weight = kg; });
  toast(T('Saved')); go();
});
