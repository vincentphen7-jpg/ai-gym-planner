import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, ML } from '../i18n.js';
import { esc, S, on, W, wNum, ex, modal, closeModal, toast, $, beep, haptic, unlockAudio, units } from './common.js';
import { fmtDur, fromDisplay, toDisplay } from '../engine/util.js';
import { estimateSession } from '../engine/calories.js';
import { exerciseDiagram } from './bodymap.js';
import { thumb, movement, tileArt } from './demo.js';
import { canLoad } from './plates.js';
import { details } from '../data/exercises.js';
import { planList, openReplace, openAdd } from './workout.js';
import { go } from '../app.js';
import { SET_TYPES } from './workout.js';

let showPlan = false;
let wakeLock = null;

export function renderActive() {
  const a = S().active;
  if (!a) return `<section class="card empty-state"><h2>${T('No plan yet')}</h2><a class="btn" href="#workout">${T('Generate workout')}</a></section>`;
  requestWake();
  const all = a.exercises.filter(i => !i.skipped);
  const totalSets = all.reduce((n, i) => n + i.sets.length, 0), doneSets = all.reduce((n, i) => n + i.sets.filter(s => s.done).length, 0);
  if (a.cur == null || a.cur >= a.exercises.length) a.cur = 0;
  const it = a.exercises[a.cur];
  const e = it && ex(it.exId);
  const partner = it?.supersetId ? a.exercises.find(o => o !== it && o.supersetId === it.supersetId) : null;
  const nextIdx = a.exercises.findIndex((o, i) => i !== a.cur && !o.skipped && o.sets.some(s => !s.done));
  const firstPending = it ? it.sets.findIndex(s => !s.done) : -1;
  const prev = it?.rec?.prev, pending = firstPending >= 0 ? it.sets[firstPending] : null;
  const range = it && (it.repMin === it.repMax ? it.repMin : it.repMin + '–' + it.repMax);
  return `<div class="active${a.pausedAt ? ' paused' : ''}">
  <header class="atop">
    <button class="icon round" data-a="minimize" aria-label="${T('Back to home')}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg></button>
    <div class="atitle"><b>${T('Exercise {0} of {1}', a.cur + 1, a.exercises.length)}</b><span><span id="elapsed">${fmtDur(wf.elapsedMs(a) / 1000)}</span> · ${T('Remaining')} ~<span id="remain">${Math.round(wf.remainingSec(a) / 60)}</span>' · <span id="kcal">${Math.round(liveKcal(a))}</span> ${T('kcal')}*</span></div>
    <button class="icon round" data-a="pause" aria-label="${a.pausedAt ? T('Resume') : T('Pause')}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${a.pausedAt ? 'M8 5.5v13l10.5-6.5z' : 'M9 6v12M15 6v12'}"/></svg></button>
  </header>
  <div class="prog"><i style="width:${totalSets ? doneSets / totalSets * 100 : 0}%"></i></div>
  ${a.pausedAt ? `<p class="paused-banner">${T('Paused')} · <button class="link" data-a="pause">${T('Resume')}</button></p>` : ''}
  ${it && e ? `<div class="cur">
    <section class="tile indigo cur-ex">${tileArt(e.id)}
      <h2>${esc(e.name)}</h2>
      <p class="small">${T('Target')} ${range} · RPE ${it.rpe?.join('–') || '7–8'}${it.supersetId ? ` · ${T('Superset')}${partner ? ' + ' + esc(ex(partner.exId)?.name || '') : ''}` : ''}</p>
      <button class="btn white" data-a="demo" data-id="${e.id}">${T('How to do it')}</button></section>
    ${it.rec?.suggestedWeight ? `<div class="tile lilac suggest"><span>${esc(T(it.rec.reason || ''))}</span><button class="btn small" data-a="acceptW" data-uid="${it.uid}" data-mode="active">${T('Accept')} ${W(it.rec.suggestedWeight)}</button></div>` : ''}
    ${pending ? setNow(it, e, pending, firstPending) : ''}
    <div class="bento">
      <section class="tile lilac setno"><b>${pending ? T('Set {0} of {1}', firstPending + 1, it.sets.length) : T('All sets done')}</b>
        <span class="pills" aria-hidden="true">${it.sets.map((s, k) => `<i class="${s.done ? 'on' : k === firstPending ? 'now' : ''}"></i>`).join('')}</span>
        <span class="small">${T('Last time')} ${prev ? prev.sets.map(s => `${s.weight ? wNum(s.weight) + '×' : ''}${s.reps}`).join(', ') + (prev.sets.some(s => s.weight) ? ' ' + units() : '') : '–'}</span></section>
      <section class="tile black" id="resttile" role="timer" data-rest="${it.rest}"></section>
    </div>
    ${pending ? `<button class="btn done-set" data-a="doneSet" data-uid="${it.uid}" data-k="${firstPending}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>${T('Set done')}</button>`
      : nextIdx >= 0 ? `<button class="btn done-set" data-a="jump" data-i="${nextIdx}">${T('Next exercise')} →</button>` : `<button class="btn done-set" data-a="finishAsk">${T('Finish workout')}</button>`}
    ${pending ? setMore(it, e, pending, firstPending) : ''}
    <section class="card">
    <p class="mute small">${e.primary.map(ML).join(', ')}${e.secondary.length ? ' · ' + e.secondary.map(ML).join(', ') : ''}</p>
    ${it.rec?.reason && !it.rec.suggestedWeight ? `<p class="note small">${esc(T(it.rec.reason))}</p>` : ''}
    <label class="setup"><span>📌 ${T('Machine setup')}</span><input value="${esc(S().exNotes[it.exId] || '')}" placeholder="${T('e.g. seat 4, handles 2')}" maxlength="120" data-c="exSetup" data-id="${it.exId}"></label>
    <div class="setlist">${it.sets.map((s, k) => k === firstPending ? '' : setRow(it, e, s, k)).join('')}
    ${it.dropSet ? `<p class="mute small">${T('Drop set')}: ${T('after the last set, drop ~20–25% and go close to failure.')}</p>` : ''}</div>
    <div class="row wrap"><button class="btn small ghost" data-a="addSet" data-uid="${it.uid}" data-mode="active">+ ${T('Add set')}</button><button class="btn small ghost" data-a="undoSet">↶ ${T('Undo last set')}</button><button class="btn small ghost" data-a="replace" data-uid="${it.uid}" data-mode="active">⇄ ${T('Replace')}</button><button class="btn small ghost" data-a="skipCur">${T('Skip')}</button>${canLoad(e) ? `<button class="btn small ghost" data-a="plates" data-uid="${it.uid}" data-mode="active">${T('Plates & warm-up')}</button>` : ''}</div>
    <textarea class="notes" placeholder="${T('Notes for today')}" data-c="exNote" data-uid="${it.uid}">${esc(it.notes || '')}</textarea>
    <div class="row"><button class="btn ghost" data-a="navEx" data-d="-1" ${a.cur === 0 ? 'disabled' : ''}>‹ ${T('Prev')}</button><button class="btn ghost" data-a="navEx" data-d="1" ${a.cur >= a.exercises.length - 1 ? 'disabled' : ''}>${T('Next')} ›</button></div>
  </section></div>` : ''}
  <section class="card"><div class="hd"><h3>${T('Up next')}</h3><button class="btn small ghost" data-a="togglePlanEdit">${showPlan ? T('Done') : T('Edit')}</button></div>
    ${showPlan ? planList(a, 'active') + `<button class="btn ghost full" data-a="addEx" data-mode="active">+ ${T('Add exercise')}</button>` :
    `<ul class="upnext">${a.exercises.map((o, i) => { const oe = ex(o.exId); const d = o.sets.filter(s => s.done).length; return `<li class="${i === a.cur ? 'on' : ''}${o.skipped ? ' skipped' : ''}${d === o.sets.length ? ' done' : ''}"><button data-a="jump" data-i="${i}">${thumb(o.exId)}<span>${esc(oe?.name || o.name)}</span><small>${d}/${o.sets.length}</small></button></li>`; }).join('')}</ul>`}
  </section>
  <button class="btn big full finish" data-a="finishAsk">${T('Finish workout')}</button>
  <p class="mute small center">* ${T('Calories are estimates.')}</p>
  </div>`;
}

const typeLabel = (it, s, k) => ({ warmup: 'W', working: k + 1 - it.sets.filter((x, j) => j < k && x.type === 'warmup').length, drop: 'D', superset: 'S', failure: 'F', backoff: 'B' }[s.type] ?? k + 1);
const hasLoad = e => !['bw', 'band', 'time', 'cardio'].includes(e.load);
const weightLabel = e => (e.load === 'db' ? (e.uni ? 'kg' : 'kg/hand') : e.load === 'abw' ? 'assist' : e.load === 'wbw' ? '+kg' : e.load === 'bb' ? 'kg total' : 'kg').replace('kg', units());
const repsLabel = e => T(e.load === 'time' ? 'seconds' : e.load === 'cardio' ? 'min' : 'reps');
const typedAttr = (it, k) => f => `data-i="typed" data-uid="${it.uid}" data-k="${k}" data-f="${f}"`;

// The set you are doing now: one big tile for the weight and one for the reps.
function setNow(it, e, s, k) {
  const typed = s.typed || {}, at = typedAttr(it, k), key = `${it.uid}-${k}`;
  const ups = S().settings.steps.filter(v => v > 0).sort((x, y) => x - y), step = ups.find(v => v >= 2) ?? ups.at(-1) ?? 2.5;
  const w = typed.w ?? wNum(s.weight), r = typed.r ?? s.reps;
  const big = (id, f, v, ph, label, name) => `<label><input type="number" inputmode="${f === 'w' ? 'decimal' : 'numeric'}" step="${f === 'w' ? 0.5 : 1}" id="${id}" class="${String(v || ph).length > 3 ? 'long' : ''}" ${at(f)} value="${esc(v)}" placeholder="${esc(ph)}" aria-label="${name}"><span>${label}</span></label>`;
  const pm = (a, v) => `<div class="pm"><button data-a="${a}" data-uid="${it.uid}" data-k="${k}" data-v="${-v}" aria-label="−${v}">−</button><button data-a="${a}" data-uid="${it.uid}" data-k="${k}" data-v="${v}" aria-label="+${v}">+</button></div>`;
  return `<div class="bento now" data-row="${key}">
    <section class="tile mint">${hasLoad(e) ? big('w-' + key, 'w', w, '0', weightLabel(e), T('Weight')) + pm('stepW', step) : `<b class="bwt">${T(e.load === 'band' ? 'Band' : 'Bodyweight')}</b>`}</section>
    <section class="tile pink">${big('r-' + key, 'r', r, s.targetReps, repsLabel(e), T('reps'))}${pm('stepR', 1)}</section>
  </div>`;
}
// Finer weight steps, effort and set type. Stays open once opened.
function setMore(it, e, s, k) {
  const st = S().settings, typed = s.typed || {}, rpeV = typed.rpe ?? s.rpe, rirV = typed.rir ?? s.rir, at = typedAttr(it, k), key = `${it.uid}-${k}`;
  return `<details class="card setmore" ${st.setMore ? 'open' : ''}><summary data-a="setMore">${T('Effort, set type and small steps')}</summary>
    ${hasLoad(e) ? `<div class="wsteps">${st.steps.map(v => `<button data-a="stepW" data-uid="${it.uid}" data-k="${k}" data-v="${v}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`).join('')}</div>` : ''}
    <div class="rr"><label>RPE <select id="rpe-${key}" ${at('rpe')}><option value="">–</option>${[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(v => `<option ${+rpeV === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>RIR <select id="rir-${key}" ${at('rir')}><option value="">–</option>${[0, 1, 2, 3, 4, 5].map(v => `<option ${rirV !== '' && rirV != null && +rirV === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>${T('Type')} <select data-c="setType" data-uid="${it.uid}" data-k="${k}" data-mode="active">${SET_TYPES.map(([t, l]) => `<option value="${t}" ${s.type === t ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label></div></details>`;
}
on('setMore', el => { const d = el.parentElement; d.open = !d.open; store.update(st => { st.settings.setMore = d.open; }, { silent: true }); });

// The other sets: finished ones, and later ones that can be ticked out of order.
function setRow(it, e, s, k) {
  const typed = s.typed || {}, at = typedAttr(it, k), typeL = typeLabel(it, s, k), loaded = hasLoad(e);
  if (s.done) return `<div class="srow done"><span class="sn t-${s.type}">${typeL}</span><span class="sv">${loaded && s.weight !== '' ? wNum(s.weight) + ' ' + units() + ' × ' : ''}${s.reps} ${repsLabel(e)}${s.rpe ? ' · RPE ' + s.rpe : ''}${s.rir !== '' && s.rir != null ? ' · RIR ' + s.rir : ''}</span><button class="mini" data-a="editSet" data-uid="${it.uid}" data-k="${k}" aria-label="${T('Edit set')}">✎</button></div>`;
  return `<div class="srow" data-row="${it.uid}-${k}">
    <span class="sn t-${s.type}">${typeL}</span>
    ${loaded ? `<label class="fld"><input type="number" inputmode="decimal" step="0.5" id="w-${it.uid}-${k}" ${at('w')} value="${esc(typed.w ?? wNum(s.weight))}" aria-label="${T('Weight')}"><small>${weightLabel(e)}</small></label>` : '<span class="fld bw">BW</span>'}
    <label class="fld"><input type="number" inputmode="numeric" id="r-${it.uid}-${k}" ${at('r')} placeholder="${esc(s.targetReps)}" value="${esc(typed.r ?? s.reps)}" aria-label="${T('reps')}"><small>${repsLabel(e)}</small></label>
    <button class="check" data-a="doneSet" data-uid="${it.uid}" data-k="${k}" aria-label="${T('Set done')}">✓</button>
  </div>`;
}

// Rest timer: a tile in the workout, and a small bar above the navigation on every other tab.
export function renderRest() {
  const a = S().active, tile = $('#resttile'); let el = $('#restbar');
  if (tile) {
    el?.remove(); document.body.classList.remove('resting');
    tile.classList.toggle('on', !!a?.rest);
    tile.innerHTML = a?.rest ? `<div class="hd"><span>${T('Rest')}</span><button data-a="restSkip">${T('Skip')}</button></div><b class="num" id="restLeft"></b><div class="pm"><button data-a="restAdj" data-v="-15" aria-label="−15 s">−15</button><button data-a="restAdj" data-v="15" aria-label="+15 s">+15</button></div><i id="restFill"></i>`
      : `<span>${T('Rest after this')}</span><b class="num">${fmtDur(+tile.dataset.rest)}</b>`;
    if (a?.rest) paintRest(a);
    return;
  }
  if (!a?.rest) { el?.remove(); document.body.classList.remove('resting'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'restbar'; el.setAttribute('role', 'timer'); document.body.appendChild(el); }
  document.body.classList.add('resting');
  el.innerHTML = `<i id="restFill"></i><button class="rl" data-a="goActive" aria-label="${T('Rest timer')}"><b id="restLeft"></b><span>${T('Up next')}: ${esc(ex(a.exercises[a.cur]?.exId)?.name || '')}</span></button>
    <button class="rb" data-a="restAdj" data-v="-15" aria-label="−15 s">−15</button><button class="rb" data-a="restAdj" data-v="15" aria-label="+15 s">+15</button><button class="rb accent" data-a="restSkip">${T('Skip')}</button>`;
  paintRest(a);
}
const restLeft = a => Math.ceil((a.rest.endsAt - (a.pausedAt || Date.now())) / 1000);
function paintRest(a) {
  const left = Math.max(0, restLeft(a)), b = $('#restLeft'), f = $('#restFill');
  if (b) b.textContent = fmtDur(left);
  if (f) f.style.width = `${Math.min(100, a.rest.total ? left / a.rest.total * 100 : 0)}%`;
}
// Runs every second on every tab. Never redraws the page, so typing is not interrupted.
export function tickRest() {
  const a = S().active; if (!a?.rest || a.pausedAt) return;
  const left = restLeft(a);
  if (left <= 0) {
    wf.mutateActive(x => { x.rest = null; });
    beep(3); haptic([200, 100, 200]); renderRest();
    toast(T('Rest is over. Next: {0}', ex(a.exercises[a.cur]?.exId)?.name || ''));
  } else { paintRest(a); if (left === 3) haptic(40); }
}

function liveKcal(a) {
  const s = S();
  return estimateSession(a, { weightKg: s.profile.weight, custom: s.customExercises, intensity: s.profile.intensity, now: wf.likelyEnd(a) || Date.now() }).total;
}

// Called every second by the app while this view is open.
export function tick() {
  const a = S().active; if (!a) return;
  const el = $('#elapsed'); if (el) el.textContent = fmtDur(wf.elapsedMs(a) / 1000);
  const k = $('#kcal'); if (k && Date.now() % 5000 < 1000) k.textContent = Math.round(liveKcal(a));
}

async function requestWake() { try { if (!wakeLock && 'wakeLock' in navigator) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch {} }
export function releaseWake() { try { wakeLock?.release(); } catch {} wakeLock = null; }

// What you type is kept on the set until you tick it, so redrawing the page never loses it.
function keepTyped(uid, k, f, v) {
  store.update(st => { const s = st.active?.exercises.find(i => i.uid === uid)?.sets[k]; if (s && !s.done) (s.typed = s.typed || {})[f] = v; }, { silent: true });
}
on('typed', el => { fit(el); keepTyped(el.dataset.uid, +el.dataset.k, el.dataset.f, el.value); });
const fit = el => { if (el.closest('.now')) el.classList.toggle('long', el.value.length > 3); };
on('exSetup', el => { const v = el.value.trim(); store.update(st => { if (v) st.exNotes[el.dataset.id] = v; else delete st.exNotes[el.dataset.id]; }, { silent: true }); });
const val = id => $('#' + id)?.value ?? '';
on('doneSet', el => {
  unlockAudio();
  const u = el.dataset.uid, k = +el.dataset.k, key = `${u}-${k}`;
  const wv = val('w-' + key);
  const vals = { reps: val('r-' + key) === '' ? '' : +val('r-' + key) };
  if ($('#w-' + key)) vals.weight = wv === '' ? '' : Math.round(fromDisplay(+wv, units()) * 100) / 100;
  if ($('#rpe-' + key)) { vals.rpe = val('rpe-' + key) === '' ? '' : +val('rpe-' + key); vals.rir = val('rir-' + key) === '' ? '' : +val('rir-' + key); }
  // carry the weight forward to later sets of the same type that still hold the old weight
  wf.mutateActive(a => { const it = a.exercises.find(i => i.uid === u); const old = it.sets[k].weight; if (vals.weight !== undefined && vals.weight !== old) it.sets.forEach((s, j) => { if (j > k && !s.done && s.type === it.sets[k].type && s.weight === old) s.weight = vals.weight; }); });
  wf.completeSet(u, k, vals);
  haptic(30);
  go();
});
on('stepW', el => {
  const key = `${el.dataset.uid}-${el.dataset.k}`; const inp = $('#w-' + key); if (!inp) return;
  const v = Math.max(0, (+inp.value || 0) + +el.dataset.v);
  inp.value = Math.round(v * 10) / 10; fit(inp);
  keepTyped(el.dataset.uid, +el.dataset.k, 'w', inp.value);
});
on('stepR', el => {
  const inp = $(`#r-${el.dataset.uid}-${el.dataset.k}`); if (!inp) return;
  inp.value = Math.max(0, Math.round((inp.value === '' ? parseInt(inp.placeholder) || 0 : +inp.value) + +el.dataset.v)); fit(inp);
  keepTyped(el.dataset.uid, +el.dataset.k, 'r', inp.value);
});
on('undoSet', () => { const u = wf.undoLastSet(); toast(u ? T('Undo last set') + ' ✓' : T('Nothing to undo')); go(); });
on('pause', () => { wf.togglePause(); go(); });
on('minimize', () => go('home'));
on('navEx', el => { wf.mutateActive(a => { a.cur = Math.max(0, Math.min(a.exercises.length - 1, a.cur + +el.dataset.d)); }); go(); });
on('jump', el => { wf.mutateActive(a => { a.cur = +el.dataset.i; }); go(); });
on('skipCur', () => { wf.mutateActive(a => { const it = a.exercises[a.cur]; it.skipped = true; const n = a.exercises.findIndex(o => !o.skipped && o.sets.some(s => !s.done)); if (n >= 0) a.cur = n; wf.recalc(a); }); go(); });
on('exNote', el => wf.mutateActive(a => { const it = a.exercises.find(i => i.uid === el.dataset.uid); if (it) it.notes = el.value; }));
on('togglePlanEdit', () => { showPlan = !showPlan; go(); });
on('restSkip', () => { wf.mutateActive(a => { a.rest = null; }); renderRest(); });
on('restAdj', el => { wf.mutateActive(a => { if (a.rest) { a.rest.endsAt += +el.dataset.v * 1000; a.rest.total = Math.max(1, a.rest.total + +el.dataset.v); } }); tickRest(); renderRest(); });
on('demo', el => {
  const e = ex(el.dataset.id); const d = details(e);
  modal(`<h2>${esc(e.name)}</h2>${movement(e)}<ol class="steps">${d.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="demo">${exerciseDiagram(e, [T('Front'), T('Back')])}</div><p><b>${T('Breathing')}:</b> ${esc(d.breathing)}</p><p class="mute small">${d.safety.map(esc).join(' · ')}</p>`);
});
on('editSet', el => {
  const a = S().active; const it = a.exercises.find(i => i.uid === el.dataset.uid); const s = it.sets[+el.dataset.k];
  modal(`<h2>${T('Edit set')}</h2><form data-s="saveSetEdit" class="form" data-uid="${it.uid}" data-k="${el.dataset.k}">
    <label>${T('Weight')} (${units()})<input name="weight" type="number" step="0.5" inputmode="decimal" value="${wNum(s.weight)}"></label>
    <label>Reps<input name="reps" type="number" inputmode="numeric" value="${esc(s.reps)}"></label>
    <label>RPE<input name="rpe" type="number" step="0.5" min="1" max="10" value="${esc(s.rpe)}"></label>
    <label>RIR<input name="rir" type="number" min="0" max="10" value="${esc(s.rir)}"></label>
    <button class="btn full">${T('Save')}</button></form>`);
});
on('saveSetEdit', f => {
  const fd = new FormData(f);
  wf.mutateActive(a => { const it = a.exercises.find(i => i.uid === f.dataset.uid); const s = it.sets[+f.dataset.k];
    s.weight = fd.get('weight') === '' ? '' : Math.round(fromDisplay(+fd.get('weight'), units()) * 100) / 100; s.reps = +fd.get('reps') || 0; s.rpe = fd.get('rpe') === '' ? '' : +fd.get('rpe'); s.rir = fd.get('rir') === '' ? '' : +fd.get('rir'); });
  closeModal(); go();
});
on('finishAsk', () => {
  const a = S().active;
  if (!wf.doneCount(a)) {
    modal(`<h2>${T('No sets completed yet')}</h2><p class="mute">${T('There is nothing to save. Tick at least one set, or discard this workout.')}</p><div class="row"><button class="btn" data-a="closeModal">${T('Keep going')}</button><button class="btn danger" data-a="discardAsk">${T('Discard')}</button></div>`);
    return;
  }
  const end = wf.likelyEnd(a), hm = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const pending = a.exercises.filter(i => !i.skipped).reduce((n, i) => n + i.sets.filter(s => !s.done).length, 0);
  modal(`<h2>${T('Finish workout')}?</h2>${pending ? `<p class="mute">${T("{0} sets not completed. They won't count.", pending)}</p>` : ''}
    ${end ? `<p class="note">${T('Your last set was at {0}. The workout will end there, so the time and calories stay right.', hm(a.lastDoneAt))}</p><label class="switch"><input type="checkbox" id="endNow"> ${T('No, I trained until now')}</label>` : ''}
    <details><summary>${T('Wearable data (optional)')}</summary><form class="form" id="wearForm" onsubmit="return false"><label>${T('Average heart rate')} (bpm)<input name="hr" type="number" inputmode="numeric"></label><label>${T('Wearable calories')} (kcal)<input name="kcal" type="number" inputmode="numeric"></label><p class="mute small">${T('If you enter wearable calories, they replace the app estimate (no double counting).')}</p></form></details>
    <div class="row"><button class="btn" data-a="finishGo">${T('Finish')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>
    <button class="btn danger small" data-a="discardAsk">${T('Discard')}</button>`);
});
on('finishGo', () => {
  const f = $('#wearForm'); const hr = f ? +new FormData(f).get('hr') : 0; const kc = f ? +new FormData(f).get('kcal') : 0;
  wf.finish(hr || kc ? { wearable: { avgHR: hr || null, kcal: kc || null } } : {}, $('#endNow')?.checked ? null : wf.likelyEnd(S().active));
  renderRest(); navigator.storage?.persist?.().catch(() => {});
  releaseWake(); closeModal(); showPlan = false; go('summary');
});
on('discardAsk', () => modal(`<h2>${T('Discard')}?</h2><p class="mute">${T('This workout will not be saved.')}</p><div class="row"><button class="btn danger" data-a="discardGo">${T('Discard')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>`));
on('discardGo', () => { wf.discardActive(); renderRest(); releaseWake(); closeModal(); go('home'); });
