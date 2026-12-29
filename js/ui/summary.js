import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, TN, ML, locale } from '../i18n.js';
import { esc, S, on, W, wNum, ex, prText, modal, closeModal, toast, dateLabel, units } from './common.js';
import { fmtDur, fmtW, uid, deepClone, fromDisplay } from '../engine/util.js';
import { mkSet } from '../engine/generator.js';
import { bodyMap } from './bodymap.js';
import { STATUS_COLORS } from '../engine/recovery.js';
import { go } from '../app.js';
import { actualFields, readExtras, wearFields } from './active.js';

const pct = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 100)) + '%';
export function current() { const s = S(); return s.history.find(h => h.id === s.lastSummaryId) || [...s.history].sort((a, b) => b.endedAt - a.endedAt)[0]; }

const SOURCE = { activity: 'your sets, effort, body weight and time', 'heart rate': 'your average heart rate and logged sets', wearable: 'your wearable' };
// Where the time and the calories come from, in plain numbers that add up.
function calorieCard(c, h) {
  const m = c.minutes, t = v => fmtDur(v * 60), planned = m.planned?.total, row = (a, b, sub) => `<li><b>${a}${sub ? `<small class="mute"> ${sub}</small>` : ''}</b><span>${b}</span></li>`;
  const asked = (k, on) => on ? '' : `(${T(k ? 'planned {0} min, not confirmed' : 'not recorded', k)})`;
  return `<section class="card"><details><summary>${T('Calories and time in detail')}</summary>
    <ul class="list">${row(T('Total calories'), '~' + Math.round(c.total))}${row(T('Active calories'), '~' + Math.round(c.active), T('from the training itself'))}${row(T('Resting energy'), '~' + Math.round(c.resting), T('used in this time anyway'))}${c.wearable ? row(T('Your wearable'), c.wearable.kcal, T(c.wearable.kind === 'active' ? 'active calories' : 'total calories')) + row(T('App estimate, for comparison'), '~' + Math.round(c.appEstimate), T('not added')) : ''}</ul>
    <p class="mute small">${T('Based on {0}.', T(SOURCE[c.source] || SOURCE.activity))} ${T('The range is a rule-of-thumb margin of about {0}%, not a measured or medical value.', Math.round(c.margin * 100))}</p>
    <h3>${T('Where the time went')}</h3><ul class="list">${row(T('Lifting'), t(m.active))}${row(T('Rest'), t(m.rest))}${row(T('Warm-up'), t(m.warmup), asked(m.planned?.warmup, m.warmupLogged))}${row(T('Cooldown'), t(m.cooldown), asked(m.planned?.cooldown, m.cooldownLogged))}${row(T('Setup and moving around'), t(m.transition))}${row(T('Total'), t(m.total), planned ? T('planned {0} min', Math.round(planned)) : '')}${m.paused > 0.01 ? row(T('Paused, not counted'), t(m.paused)) : ''}</ul></details></section>`;
}
// Sets this week, in one sentence for all muscles together. Early in the week or as a beginner a low number is normal.
function volumeNote(list) {
  const names = msg => list.filter(v => v.msg === msg).map(v => ML(v.m)).join(', '), low = names('below'), high = names('above');
  return `${low ? `<li>${T('Under 8 sets so far this week: {0}. That is normal early in the week or when you start.', low)}</li>` : ''}${high ? `<li>${T('More than 20 sets this week: {0}. Hold there so they can recover.', high)}</li>` : ''}`;
}
const STATUS = { partial: 'Partly done', skipped: 'Skipped', replaced: 'Replaced' };
export function renderSummary() {
  const h = current();
  if (!h) return `<section class="card empty-state"><h2>${T('No workouts yet')}</h2></section>`;
  const sm = wf.summaryOf(h), st = sm.stats, c = sm.calories;
  const dur = wf.elapsedMs(h) / 1000;
  const sets = st.setsPerMuscle; const maxS = Math.max(1, ...Object.values(sets));
  const heat = m => sets[m] ? `color-mix(in srgb, var(--accent) ${Math.round(25 + 75 * sets[m] / maxS)}%, var(--m-base))` : 'var(--m-base)';
  const k = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  return `<section class="tile main sum-hero">
    <p>${T('Workout summary')}</p><h1>${esc(TN(h.name))}</h1>
    <p class="mute">${esc(dateLabel(h.endedAt, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))} · ${(h.muscles || []).map(ML).join(', ')}</p>
    <div class="kpis k3">${k(fmtDur(dur), T('Duration'))}${k(fmtDur(c.minutes.active * 60), T('Active time'))}${k(fmtDur(c.minutes.rest * 60), T('Rest time'))}
    ${k('~' + Math.round(c.total), T('Calories (est.)'))}${k(W(st.totalVolume), T('Volume'))}${k(st.exercisesCompleted, T('Exercises'))}
    ${k(st.workingSets, T('Working sets'))}${k(st.totalReps, T('Total reps'))}${k(esc(T(c.intensity[0].toUpperCase() + c.intensity.slice(1))), T('Intensity'))}</div>
    <p class="mute small">${T('Calories are estimates.')} ${T('Likely between {0} and {1} kcal.', Math.round(c.range[0]), Math.round(c.range[1]))}</p>
  </section>
  ${calorieCard(c, h)}
  ${sm.prs.length ? `<section class="tile lime pr"><h3>🏆 ${T('Personal records')}</h3><ul class="list">${sm.prs.map(p => `<li><b>${esc(p.name)}</b><span>${prText(p)}</span></li>`).join('')}</ul></section>` : ''}
  <section class="card"><h3>${T('Muscles trained')}</h3>${bodyMap({ fill: heat, labels: [T('Front'), T('Back')] })}
    <div class="chips">${Object.entries(sets).filter(([, n]) => n >= 0.25).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m, n]) => `<span class="chip on static">${ML(m)} ${Math.round(n * 10) / 10}</span>`).join('')}</div></section>
  <section class="card"><h3>${T('Performance analysis')}</h3>
    <ul class="dots">
      ${sm.improved.length ? `<li>${T('Improved vs last time')}: <b>${sm.improved.map(esc).join(', ')}</b>.</li>` : ''}
      ${sm.declined.length ? `<li>${T('Lower than last time')}: <b>${sm.declined.map(esc).join(', ')}</b>. ${T('Check sleep, food and recovery before pushing harder.')}</li>` : ''}
      ${!sm.improved.length && !sm.declined.length && !(sm.compare || []).some(c => c.prev) ? `<li>${T('This session sets your baseline. Next time the app compares against it.')}</li>` : ''}
      ${sm.compare.filter(x => x.delta != null).map(x => `<li>${esc(x.name)}: ${x.e1Delta != null ? `${T('est. 1RM')} ${pct(x.e1Delta)}, ` : ''}${T('volume {0} vs previous session.', pct(x.delta))}</li>`).join('')}
      ${volumeNote(sm.volRecs.filter(v => sets[v.m]))}
    </ul>
    <h3>${T('Next session')}</h3>
    <ul class="list">${sm.next.map(n => `<li><b>${esc(n.name)}</b><span>${n.suggested ? `${W(n.weight)} → ${W(n.suggested)}?` : n.weight ? W(n.weight) : '–'}</span></li>`).join('')}</ul>
    <p class="mute small">${T("Weight increases are suggestions. You confirm them before they're used.")}</p>
    <p class="note">${T('Suggested next workout')}: <b>${esc(TN(sm.nextWorkout.name))}</b>. ${esc(T(sm.nextWorkout.why))}</p>
  </section>
  <section class="card"><h3>${T('Exercises')}</h3>
    ${h.exercises.map(it => { const e = ex(it.exId); const done = it.sets.filter(s => s.done); const pe = st.perExercise.find(p => p.uid === it.uid); const kc = c.perExercise.find(p => p.uid === it.uid);
      return `<div class="exsum"><div class="hd"><b>${e && done.length ? `<button class="link" data-a="exHist" data-id="${esc(it.exId)}">${esc(e.name)}</button>` : esc(e?.name || it.name)}${STATUS[pe?.status] ? ` <i class="tag">${T(STATUS[pe.status])}${pe.status === 'replaced' ? ' → ' + esc(ex(it.replacedBy)?.name || '') : pe.status === 'partial' ? ` ${done.length}/${it.sets.length + (it.cut?.length || 0)}` : ''}</i>` : ''}</b><span class="mute small">${pe ? W(pe.volume) : ''}${kc ? ` · ~${Math.round(kc.kcal)} ${T('kcal')}` : ''}</span></div>
      <p class="mute small">${done.map(s => `${s.type === 'warmup' ? T('W') + ' ' : s.type === 'drop' ? '↓ ' : ''}${s.weight !== '' && s.weight != null ? wNum(s.weight) + '×' : ''}${s.reps}${s.rpe ? ' @' + s.rpe : ''}`).join(' · ') || T('Skipped')}</p>${it.notes ? `<p class="small">${esc(it.notes)}</p>` : ''}</div>`; }).join('')}
  </section>
  <section class="card"><h3>${T('Muscle recovery')}</h3>${bodyMap({ fill: m => STATUS_COLORS[sm.recovery[m].status], labels: [T('Front'), T('Back')] })}<p class="mute small">${T('Estimates only, not medical measurements.')}</p></section>
  <div class="row wrap"><button class="btn" data-a="shareImg">${T('Save image')} / ${T('Share')}</button><button class="btn ghost" data-a="histEdit" data-id="${esc(h.id)}">${T('Edit')}</button><button class="btn ghost" data-a="histDup" data-id="${esc(h.id)}">${T('Duplicate')}</button><button class="btn ghost" data-a="histRepeat" data-id="${esc(h.id)}">${T('Repeat')}</button></div>
  <a class="btn ghost full" href="#home">${T('Back to home')}</a>`;
}

// ----- shareable image -----
function drawImage(h) {
  const sm = wf.summaryOf(h), st = sm.stats, c = sm.calories, u = units();
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
  const g = cv.getContext('2d');
  const font = (w, s) => `${w} ${s}px 'Figtree', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  g.fillStyle = '#2b2e36'; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = '#fff'; g.font = font(600, 34); g.fillText(T('Workout summary'), 72, 110);
  g.fillStyle = '#fff'; g.font = font(800, 86); g.fillText(TN(h.name).slice(0, 22), 72, 210);
  g.fillStyle = '#eaebed'; g.font = font(500, 34); g.fillText(new Date(h.endedAt).toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' }), 72, 265);
  const dur = wf.elapsedMs(h) / 1000;
  const tiles = [[fmtDur(dur), 'Duration'], ['~' + Math.round(c.total) + ' ' + T('kcal'), 'Calories (est.)'], [fmtW(st.totalVolume, u, 0), 'Volume'], [String(st.workingSets), 'Working sets'], [String(st.totalReps), 'Total reps'], [String(sm.prs.length), 'PRs']];
  tiles.forEach(([v, l], i) => {
    const x = 72 + (i % 2) * 480, y = 330 + Math.floor(i / 2) * 170;
    const [bg, fg] = [['#c6f432', '#16181d'], ['#bfe0ff', '#0a2f66'], ['#0f4fa8', '#fff'], ['#fff', '#27292d'], ['#bfe0ff', '#0a2f66'], ['#c6f432', '#16181d']][i];
    g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(x, y, 450, 145, 40) : g.rect(x, y, 450, 145); g.fill();
    g.fillStyle = fg; g.font = font(800, 56); g.fillText(v, x + 32, y + 78);
    g.font = font(500, 28); g.fillText(T(l), x + 32, y + 120);
  });
  let y = 880;
  g.fillStyle = '#fff'; g.font = font(700, 32); g.fillText(T(sm.prs.length ? 'New records' : 'Top exercises'), 72, y); y += 56;
  const rows = sm.prs.length ? sm.prs.map(p => [p.name, p.type === 'reps' ? p.value + ' ' + T('reps') : fmtW(p.value, u)]) : st.perExercise.filter(p => p.sets).sort((a, b) => b.volume - a.volume).map(p => [p.name, p.sets + ' ' + T('sets') + ' · ' + fmtW(p.volume, u, 0)]);
  g.font = font(500, 36);
  rows.slice(0, 6).forEach(([a, b]) => { g.fillStyle = '#fff'; g.fillText(a.slice(0, 30), 72, y); g.fillStyle = '#eaebed'; g.textAlign = 'right'; g.fillText(b, 1008, y); g.textAlign = 'left'; y += 58; });
  g.fillStyle = '#eaebed'; g.font = font(500, 26); g.fillText('AI Gym Planner · ' + T('Calories are estimates.'), 72, 1300);
  return cv;
}
on('shareImg', async () => {
  const h = current(); await document.fonts?.ready; const cv = drawImage(h);
  const url = cv.toDataURL('image/png');
  try {
    const blob = await (await fetch(url)).blob(); // much faster than toBlob, which waits for the page to be idle
    const file = new File([blob], 'workout-summary.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: TN(h.name) }); return; }
  } catch {}
  modal(`<h2>${T('Save image')}</h2><img class="shareimg" src="${url}" alt="${T('Workout summary')}: ${esc(TN(h.name))}"><p class="mute small">${T('Long-press (mobile) or right-click the image to save it.')}</p><a class="btn full" href="${url}" download="workout-summary.png">${T('Save image')}</a>`);
});

// ----- history actions -----
const hist = id => S().history.find(h => h.id === id);
on('histDup', el => { const h = deepClone(hist(el.dataset.id)); h.id = uid('ses'); h.name = `${h.name} (copy)`; store.update(st => { st.history.push(h); st.lastSummaryId = h.id; }); toast(T('Duplicate') + ' ✓'); go('summary'); });
on('histRepeat', el => { wf.setDraft(wf.repeatSession(hist(el.dataset.id))); go('plan'); });
on('histDel', el => { const h = hist(el.dataset.id); if (!h) return; modal(`<h2>${T('Delete this workout?')}</h2><p>${esc(TN(h.name))}, ${esc(dateLabel(h.endedAt))}. ${T('Records and progress are worked out again without it.')}</p><div class="row"><button class="btn danger" data-a="histDelGo" data-id="${esc(h.id)}">${T('Delete')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>`); });
on('histDelGo', el => { wf.deleteHistory(el.dataset.id); closeModal(); go('progress'); });
on('histEdit', el => {
  const h = hist(el.dataset.id);
  modal(`<h2>${T('Edit')}: ${esc(TN(h.name))}</h2><form class="form" data-s="histSave" data-id="${esc(h.id)}">
    <label>${T('Name')}<input name="name" value="${esc(TN(h.name))}"></label>
    ${h.exercises.map((it, i) => `<fieldset><legend>${esc(ex(it.exId)?.name || it.name)}</legend>${it.sets.map((s, k) => `<div class="row tight"><span class="sn t-${s.type}">${s.type === 'drop' ? 'D' : k + 1}</span><input name="w-${i}-${k}" type="number" step="any" min="0" value="${wNum(s.weight)}" aria-label="${T('Weight')}, ${T('Set')} ${k + 1}" placeholder="${units()}"><input name="r-${i}-${k}" type="number" step="any" min="0" value="${esc(s.reps)}" aria-label="${T('Repetitions')}, ${T('Set')} ${k + 1}" placeholder="${T('reps')}"><label class="switch"><input type="checkbox" name="d-${i}-${k}" aria-label="${T('Set done')}, ${T('Set')} ${k + 1}" ${s.done ? 'checked' : ''}>✓</label></div>`).join('')}${wf.canDrop(ex(it.exId)) && it.sets.some(s => s.done) ? `<button type="button" class="btn small ghost" data-a="histDrop" data-i="${i}">+ ${T('Drop set')}</button>` : ''}</fieldset>`).join('')}
    ${actualFields(h)}<details><summary>${T('Wearable data (optional)')}</summary>${wearFields(h.wearable || {})}</details>
    <button class="btn full">${T('Save')}</button></form><button class="btn danger small" data-a="histDel" data-id="${esc(h.id)}">${T('Delete')}</button>`, { wide: true });
});
// A drop that was done but not logged at the time. It goes after the last set and is saved with the rest of the form.
on('histDrop', el => {
  const h = hist(el.closest('form').dataset.id), i = +el.dataset.i, it = h.exercises[i], box = el.parentElement, k = it.sets.findLastIndex(s => s.done);
  const before = [...box.querySelectorAll('[name^="nw-"]')].at(-1), w = before ? { weight: before.value === '' ? '' : fromDisplay(+before.value, units()) } : it.sets[k];
  const d = wf.dropAfter({ ...it, sets: [w] }, 0, ex(it.exId));
  el.insertAdjacentHTML('beforebegin', `<div class="row tight"><span class="sn t-drop">D</span><input name="nw-${i}" type="number" step="any" min="0" value="${wNum(d.weight)}" aria-label="${T('Weight')}, ${T('Drop set')}" placeholder="${units()}"><input name="nr-${i}" type="number" step="any" min="0" aria-label="${T('Repetitions')}, ${T('Drop set')}" placeholder="${T('reps')}"><button type="button" class="mini" data-a="histDropDel" aria-label="${T('Remove set')}">−</button></div>`);
  el.previousElementSibling.querySelector('[name^="nr-"]').focus();
});
on('histDropDel', el => el.parentElement.remove());
on('histSave', f => {
  const fd = new FormData(f); const h = deepClone(hist(f.dataset.id));
  h.name = fd.get('name') || h.name;
  h.exercises.forEach((it, i) => it.sets.forEach((s, k) => {
    const w = fd.get(`w-${i}-${k}`); s.weight = w === '' ? '' : Math.max(0, Math.round(fromDisplay(+w, units()) * 100) / 100) || 0;
    s.reps = Math.max(0, Math.min(9999, +fd.get(`r-${i}-${k}`) || 0)); s.done = !!fd.get(`d-${i}-${k}`);
  }));
  h.exercises.forEach((it, i) => {
    const ws = fd.getAll(`nw-${i}`), add = fd.getAll(`nr-${i}`).map((r, j) => { const reps = Math.max(0, Math.min(9999, +r || 0)), w = ws[j]; return reps ? { ...mkSet(0, w === '' ? '' : Math.max(0, Math.round(fromDisplay(+w, units()) * 100) / 100) || 0, reps, 'drop'), reps, done: true } : null; }).filter(Boolean);
    it.sets.splice(it.sets.findLastIndex(s => s.done) + 1, 0, ...add); it.sets.forEach((s, k) => { s.n = k + 1; });
  });
  Object.assign(h, readExtras(fd));
  wf.saveEditedHistory(h); closeModal(); toast(T('Saved')); go();
});
