import * as store from '../store.js';
import { T, TN, ML, locale } from '../i18n.js';
import { esc, S, on, W, wNum, ex, prText, dateLabel, closeModal, removed, toast, units } from './common.js';
import { barChart, lineChart, hBars } from './charts.js';
import { sessionStats } from '../engine/volume.js';
import * as wf from '../workflow.js';
import { strengthIndex } from '../engine/calories.js';
import { e1rm, exerciseHistory, allRecentPRs } from '../engine/progression.js';
import { localDate, parseLocalDate, startOfWeek, toDisplay, fmtDur, fromDisplay, addDays } from '../engine/util.js';
import { CATEGORIES } from '../engine/generator.js';
import { sessionName } from '../engine/weekly.js';
import { topLift, weekReview } from '../engine/review.js';
import { weekStats } from './home.js';
import { logWeight } from './profile.js';
import { verdictTags } from './exhistory.js';
import { streak, verdict, weeksOnTarget } from '../engine/trend.js';
import { inRange } from '../engine/validate.js';
import { go } from '../app.js';

const f = { range: '30', group: 'day', from: '', to: '', exId: '', cal: null };

let strength = null; // best lifts so far, worked out once per screen
function cache(h) {
  const s = S();
  // Always derived from raw sets so edited records recalculate everything.
  const st = sessionStats(h, s.customExercises, s.profile.weight);
  const c = wf.calories(h, { strength: strength ||= strengthIndex(s.history), history: s.history });
  return { h, st, c, min: wf.elapsedMs(h) / 60000 };
}
function rangeBounds() {
  // Whole days on this phone's calendar, so a clock change or a late workout never falls on the wrong side.
  const today = localDate(), last = f.range === 'custom' && f.to ? f.to : today, end = parseLocalDate(addDays(last, 1)).getTime() - 1;
  if (f.range === 'all') return [0, end];
  return [parseLocalDate(f.range === 'custom' && f.from ? f.from : addDays(last, 1 - (+f.range || 30))).getTime(), end];
}
function bucketKey(ts) {
  const d = new Date(ts);
  if (f.group === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  if (f.group === 'week') return localDate(startOfWeek(d));
  return localDate(d);
}
function bucketLabel(k) {
  if (f.group === 'month') { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(locale(), { month: 'short' }); }
  const d = parseLocalDate(k); return `${d.getDate()}/${d.getMonth() + 1}`;
}
function buckets(start, end) {
  const keys = new Set(), last = localDate(end), limit = f.group === 'day' ? 400 : 3700; // older days would not fit in a chart
  let d = localDate(start); const first = addDays(last, -limit); if (d < first) d = first;
  for (; d <= last; d = addDays(d, 1)) keys.add(bucketKey(parseLocalDate(d)));
  return [...keys];
}
// The same length of time just before, to compare with.
function before(all, start, end) {
  if (!start) return null; const days = Math.round((end + 1 - start) / 86400000), from = parseLocalDate(addDays(localDate(start), -days)).getTime();
  return all.some(h => h.endedAt < start) ? all.filter(h => h.endedAt >= from && h.endedAt < start) : null;
}

export function renderProgress() {
  const s = S();
  const [start, end] = rangeBounds(); strength = null;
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
  const firstDay = all[0] && localDate(all[0].endedAt), from = firstDay && (start && localDate(start) > firstDay ? localDate(start) : firstDay), wks = firstDay && from <= localDate() ? weeksOnTarget(all.map(h => localDate(h.endedAt)), from, localDate(Math.min(end, Date.now())), target) : [], met = wks.filter(w => w.ok).length, full = wks.filter(w => w.ok || !w.now).length; // the running week only counts once it is reached
  const was = before(all, start, end)?.map(cache), rpes = rows.map(r => r.c.avgRpe).filter(Boolean);
  // muscle sets & distribution
  const sets = {}, vol = {}, cnt = {};
  for (const r of rows) {
    for (const [m, n] of Object.entries(r.st.setsPerMuscle)) sets[m] = (sets[m] || 0) + n;
    for (const [m, v] of Object.entries(r.st.perMuscle)) vol[m] = (vol[m] || 0) + v;
    for (const p of r.st.perExercise) if (p.sets) cnt[p.exId] = (cnt[p.exId] || 0) + 1;
  }
  const totalMV = Object.values(vol).reduce((a, b) => a + b, 0) || 1;
  const exIds = [...new Set(all.flatMap(h => h.exercises.filter(e => e.sets.some(x => x.done && x.type !== 'warmup' && +x.weight > 0)).map(e => e.exId)))].filter(id => ex(id)?.load !== 'abw');
  if (!f.exId || !exIds.includes(f.exId)) f.exId = exIds[0] || '';
  const exH = f.exId ? exerciseHistory(f.exId, all).reverse() : [];
  const prs = allRecentPRs(all, s.customExercises, s.profile.weight, 8);
  const bw = [...s.bodyweightLog].sort((a, b) => a.date < b.date ? -1 : 1).filter(b => parseLocalDate(b.date).getTime() >= start - 86400000 && parseLocalDate(b.date).getTime() <= end);
  const tile = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const weight = `<section class="card"><h3>${T('Body weight')}</h3>${bw.length ? lineChart(bw.map(b => ({ label: bucketLabel(b.date), value: toDisplay(b.kg, u) })), { unit: u }) : ''}
    <form class="row" data-s="logBw"><input type="number" step="any" inputmode="decimal" name="w" placeholder="${u}" aria-label="${T('Body weight')}" required><button class="btn">${T('Save')}</button></form></section>
  ${bodyCard(start, end)}`;
  // Before the first workout there is one message, not a page full of empty charts.
  if (!all.length) return `<header class="top"><h1>${T('Progress')}</h1></header>
  <section class="card empty-state"><h2>${T('No workouts yet')}</h2><p class="mute">${T('After your first workout you see your best lifts, sets per muscle and records here.')}</p><a class="btn" href="#home">${T("Today's workout")}</a></section>
  ${weight}`;
  return `<header class="top"><h1>${T('Progress')}</h1></header>
  ${headline(all)}
  <section class="card filters-card">
    <div class="row wrap"><select data-c="pRange" aria-label="${T('Range')}">${[['7', T('{0} days', 7)], ['30', T('{0} days', 30)], ['90', T('{0} days', 90)], ['182', T('6 months')], ['365', T('1 year')], ['all', T('All time')], ['custom', T('Custom')]].map(([v, l]) => `<option value="${v}" ${f.range === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select data-c="pGroup" aria-label="${T('Group by')}">${[['day', T('Day')], ['week', T('Week')], ['month', T('Month')]].map(([v, l]) => `<option value="${v}" ${f.group === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${f.range === 'custom' ? `<div class="row wrap"><input type="date" value="${f.from}" data-c="pFrom" aria-label="${T('From')}"><input type="date" value="${f.to}" data-c="pTo" aria-label="${T('Until')}"></div>` : ''}
  </section>
  ${!rows.length ? `<section class="card"><p class="mute">${T('No workouts in this period. Choose a longer one above.')}</p></section>` : `<section class="card"><div class="kpis k3">${tile(rows.length, T('Total workouts'))}${tile(fmtDur(totMin * 60), T('Total time'))}${tile(W(Math.round(totVol)), T('Volume'))}
    ${tile('~' + Math.round(totK), T('Calories burned'))}${tile(rows.length ? '~' + Math.round(totK / rows.length) : '–', T('kcal per workout'))}${tile(rows.length ? `${Math.round(totMin / rows.length)} ${T('min')}` : '–', T('Average length'))}
    ${tile(perWeek.toFixed(1), T('workouts per week'))}${weeks >= 4 ? tile((perWeek * 365.25 / 84).toFixed(1), T('workouts per month')) : tile(rows.reduce((a, r) => a + r.st.workingSets, 0), T('Working sets'))}${tile(rpes.length ? (rpes.reduce((a, b) => a + b, 0) / rpes.length).toFixed(1) : '–', T('Average RPE'))}</div>
    ${compareCard(rows, was)}</section>`}
  ${wks.length ? `<section class="card"><div class="hd"><h3>${T('Consistency')}</h3><span class="mute small">${T('target {0} days a week', target)}</span></div><p><b>${T('{0} of {1} weeks on target', met, full)}</b>${streak(wks) > 1 ? ` · ${T('{0} in a row', streak(wks))}` : ''}</p><div class="wkdots" role="img" aria-label="${T('{0} of {1} weeks on target', met, full)}">${wks.slice(-53).map(w => `<i class="${w.ok ? 'on' : w.n ? 'some' : ''}" title="${esc(bucketDay(w.week))}: ${w.n}"></i>`).join('')}</div>
    <div class="legend"><span><i class="on"></i>${T('on target')}</span><span><i class="some"></i>${T('some training')}</span><span><i class="none"></i>${T('none')}</span></div></section>` : ''}
  <section class="card"><h3>${T('Workouts per month')}</h3>${barChart(months(all))}</section>
  ${!rows.length ? '' : `<section class="card"><h3>${T('Training volume')} · ${u}</h3>${barChart(keys.map(k => ({ label: bucketLabel(k), value: toDisplay(agg[k].vol, u) })), { unit: u })}</section>
  <section class="card"><h3>${T('Calories burned')} (${T('est.')})</h3>${barChart(keys.map(k => ({ label: bucketLabel(k), value: agg[k].kcal })), { unit: T('kcal') })}</section>
  <section class="card"><h3>${T('Duration')} (${T('min')})</h3>${lineChart(keys.filter(k => agg[k].n).map(k => ({ label: bucketLabel(k), value: agg[k].min / agg[k].n })), { unit: T('min') })}</section>
  ${!rpes.length ? '' : `<section class="card"><h3>${T('Intensity')} (${T('avg RPE')})</h3>${lineChart(keys.filter(k => agg[k].rpe.length).map(k => ({ label: bucketLabel(k), value: agg[k].rpe.reduce((a, b) => a + b, 0) / agg[k].rpe.length })))}</section>`}`}
  ${!exIds.length ? '' : `<section class="card"><h3>${T('Exercise progress')}</h3>
    <select data-c="pEx" aria-label="${T('Exercises')}">${exIds.map(id => `<option value="${id}" ${id === f.exId ? 'selected' : ''}>${esc(ex(id)?.name || id)}</option>`).join('')}</select>
    ${lastVerdict(all)}<button class="btn small ghost" data-a="exHist" data-id="${esc(f.exId)}">${T('Full history')}</button>
    <p class="lbl">${T('Estimated 1RM')} · ${u}</p>${lineChart(exH.map(x => ({ label: dateLabel(x.date, { day: 'numeric', month: 'numeric' }), value: toDisplay(Math.max(...x.sets.map(z => e1rm(z.weight, z.reps))), u) })), { unit: u })}
    <p class="lbl">${T('Top weight')} · ${u}</p>${lineChart(exH.map(x => ({ label: dateLabel(x.date, { day: 'numeric', month: 'numeric' }), value: toDisplay(Math.max(...x.sets.map(z => +z.weight || 0)), u) })), { unit: u })}
  </section>`}
  ${!rows.length ? '' : `<section class="card"><h3>${T('Sets per muscle')}</h3>${hBars(Object.entries(sets).sort((a, b) => b[1] - a[1]).map(([m, n]) => ({ label: ML(m), value: Math.round(n * 10) / 10 })))}</section>
  <section class="card"><h3>${T('Muscle group distribution')}</h3>${hBars(Object.entries(vol).sort((a, b) => b[1] - a[1]).map(([m, v]) => ({ label: ML(m), value: Math.round(v / totalMV * 100) })), { unit: '%', max: 100 })}</section>
  <section class="card"><h3>${T('Most performed')}</h3><ul class="hist">${Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, c]) => `<li><button class="rowlink" data-a="exHist" data-id="${esc(id)}"><b>${esc(ex(id)?.name || id)}</b><span>${c}× ›</span></button></li>`).join('')}</ul></section>`}
  ${prs.length ? `<section class="card"><h3>${T('Personal records')}</h3><ul class="list">${prs.map(p => `<li><button class="link" data-a="exHist" data-id="${esc(p.exId)}">${esc(p.name)}</button><span>${prText(p)} · ${esc(dateLabel(p.date, { day: 'numeric', month: 'short' }))}</span></li>`).join('')}</ul></section>` : ''}
  ${weight}
  ${calendar()}
  <section class="card"><h3>${T('History')}</h3><ul class="hist">${[...all].reverse().slice(0, 60).map(h => { const c = cache(h); return `<li><button class="rowlink" data-a="openSummary" data-id="${esc(h.id)}"><div><b>${esc(TN(h.name))}</b><p class="mute small">${esc(dateLabel(h.endedAt))} · ${Math.round(c.min)} ${T('min')} · ${W(c.st.totalVolume)} · ~${Math.round(c.c.total)} ${T('kcal')}</p></div><span>›</span></button></li>`; }).join('')}</ul></section>`;
}

const bucketDay = d => dateLabel(parseLocalDate(d), { day: 'numeric', month: 'short' });
// The last twelve calendar months, or fewer for someone who just started.
function months(all) {
  if (!all.length) return []; const n = new Date(), key = d => d.getFullYear() * 12 + d.getMonth(), first = key(new Date(all[0].endedAt)), count = {};
  all.forEach(h => { const k = key(new Date(h.endedAt)); count[k] = (count[k] || 0) + 1; });
  return Array.from({ length: Math.min(12, key(n) - first + 1) }, (_, i) => key(n) - i).reverse().map(k => ({ label: new Date(Math.floor(k / 12), k % 12, 1).toLocaleDateString(locale(), { month: 'short' }), value: count[k] || 0 }));
}
// This period next to the one before it, in plain differences.
function compareCard(rows, was) {
  if (!was?.length || !rows.length) return '';
  const add = (l, g) => l.reduce((a, r) => a + g(r), 0), line = (label, g, show) => { const a = add(rows, g), b = add(was, g), d = b ? Math.round((a - b) / b * 100) : null; return `<li><b>${label}</b><span>${show(b)} → ${show(a)}${d ? ` <b class="${d > 0 ? 'up' : ''}">${d > 0 ? '+' : '−'}${Math.abs(d)}%</b>` : ''}</span></li>`; };
  return `<details><summary>${T('Compared with the period before')}</summary><ul class="list">${line(T('Workouts'), () => 1, v => v)}${line(T('Total time'), r => r.min, v => fmtDur(v * 60))}${line(T('Volume'), r => r.st.totalVolume, v => W(Math.round(v)))}${line(T('Working sets'), r => r.st.workingSets, v => v)}</ul><p class="mute small">${T('More volume means more work done. On its own it does not prove muscle growth.')}</p></details>`;
}
function lastVerdict(all) {
  const e = ex(f.exId), [a, b] = e ? exerciseHistory(f.exId, all) : []; if (!a) return '';
  return `<p class="tags vline"><span class="mute small">${T('Last time against the time before')}:</span> ${verdictTags(verdict(e, a, b, S().profile.weight))}</p>`;
}
on('exhOpen', el => { store.update(st => { st.lastSummaryId = el.dataset.id; }); closeModal(); go('summary'); });

// The coloured tiles at the top: best lift, this week, new records, and sets against the target.
function headline(all) {
  const s = S(), u = units(), lift = topLift(all, s.customExercises), { count, target } = weekStats(), mon = localDate(startOfWeek());
  const top = lift ? Math.max(...lift.points.map(p => p.weight)) : 0;
  const prs = allRecentPRs(all, s.customExercises, s.profile.weight, 50).filter(p => localDate(new Date(p.date)) >= mon);
  const names = [...new Set(prs.map(p => p.name))];
  const r = weekReview({ history: s.history, custom: s.customExercises, profile: s.profile, weekStart: mon, sessionsTarget: target });
  const n = Math.max(target, count), boxes = Array.from({ length: Math.min(7, n) }, (_, i) => `<i class="${i < count ? 'on' : ''}">${i < count ? '<svg class="ico" viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-8.5"/></svg>' : ''}</i>`).join('');
  return `<section class="tile navy lift">${lift ? `<h2>${lift.gain > 0 ? T('{0} up {1}', esc(lift.name), W(lift.gain)) : `${esc(lift.name)} ${W(lift.weight)}`}</h2>
    <div class="lbars">${lift.points.map(p => `<div><b>${wNum(p.weight)}</b><i style="height:${Math.round(p.weight / top * 150)}px"></i><span>${esc(dateLabel(p.date, { day: 'numeric', month: 'short' }))}</span></div>`).join('')}</div>` : `<h2>${T('Your best lift')}</h2><p>${T('Shows up after your first workout')}</p>`}</section>
  <div class="bento">
    <a class="tile sky" href="#review"><b class="num">${count}/${target}</b><span class="boxes" aria-hidden="true">${boxes}</span><b>${T('sessions this week')}</b></a>
    <section class="tile rose"><b class="num">${names.length}</b><span class="small">${names.slice(0, 2).map(esc).join('<br>')}</span><b>${T('new records this week')}</b></section>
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
    <form class="form grid2" data-s="logBody"><label>${T('Waist')} (cm)<input type="number" step="any" min="30" max="250" inputmode="decimal" name="waist" placeholder="${last('waist') || ''}"></label><label>${T('Upper arm')} (cm)<input type="number" step="any" min="10" max="80" inputmode="decimal" name="arm" placeholder="${last('arm') || ''}"></label><button class="btn">${T('Save')}</button></form>
    ${all.length ? `<details><summary>${T('All measurements')}</summary><ul class="list">${[...all].reverse().map(m => `<li><b>${esc(dateLabel(parseLocalDate(m.date), { day: 'numeric', month: 'short', year: 'numeric' }))}</b><span>${[m.waist && `${T('Waist')} ${m.waist}`, m.arm && `${T('Upper arm')} ${m.arm}`].filter(Boolean).join(' · ')} <button class="mini" data-a="bodyDel" data-d="${esc(m.date)}" aria-label="${T('Delete')}">×</button></span></li>`).join('')}</ul></details>` : ''}</section>`;
}
on('logBody', form => {
  const fd = new FormData(form), waist = inRange('waist', fd.get('waist')), arm = inRange('arm', fd.get('arm')); if (!waist && !arm) return;
  store.update(st => { const d = localDate(), old = st.measurements.find(m => m.date === d) || {}; st.measurements = st.measurements.filter(m => m.date !== d).concat([{ date: d, waist: waist || old.waist || null, arm: arm || old.arm || null }]); });
  toast(T('Saved')); go();
});
on('bodyDel', el => { const m = S().measurements.find(x => x.date === el.dataset.d); if (!m) return; store.update(st => { st.measurements = st.measurements.filter(x => x.date !== m.date); }); go(); removed(T('Measurement deleted'), () => store.update(st => { st.measurements.push(m); })); });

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
    cells += dn ? `<button class="cd done${k === today ? ' today' : ''}" data-a="openSummary" data-id="${esc(dn[dn.length - 1].id)}" title="${esc(dn.map(h => TN(h.name)).join(', '))}">${d}</button>`
      : `<span class="cd${sc ? ' sched' : ''}${k === today ? ' today' : ''}" title="${sc ? esc(T(sessionName(sc))) : ''}">${d}</span>`;
  }
  return `<section class="card"><div class="hd"><button class="icon" data-a="calNav" data-d="-1" aria-label="${T('Previous month')}">‹</button><h3>${base.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}</h3><button class="icon" data-a="calNav" data-d="1" aria-label="${T('Next month')}">›</button></div>
    <div class="cal">${(s.settings.lang === 'id' ? ['S', 'S', 'R', 'K', 'J', 'S', 'M'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']).map(x => `<b>${x}</b>`).join('')}${cells}</div>
    <div class="legend"><span><i class="lg-done"></i>${T('completed')}</span><span><i class="lg-sched"></i>${T('planned')}</span></div></section>`;
}

on('pRange', el => { f.range = el.value; if (el.value === '365' || el.value === 'all') f.group = 'month'; else if (el.value === '90' || el.value === '182') f.group = 'week'; else f.group = 'day'; go(); });
on('pGroup', el => { f.group = el.value; go(); });
on('pFrom', el => { f.from = el.value; go(); });
on('pTo', el => { f.to = el.value; go(); });
on('pEx', el => { f.exId = el.value; go(); });
on('calNav', el => { const d = f.cal ? new Date(f.cal) : new Date(); d.setDate(1); d.setMonth(d.getMonth() + +el.dataset.d); f.cal = d.getTime(); go(); });
on('logBw', form => {
  const v = +new FormData(form).get('w'); if (!v) return;
  let kg; store.update(st => { kg = logWeight(st, fromDisplay(v, units())); });
  toast(`${T('Saved')}: ${W(kg)}`); go();
});
