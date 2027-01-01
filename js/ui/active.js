import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, ML, locale } from '../i18n.js';
import { esc, S, on, W, wNum, ex, howTo, plainLine, modal, closeModal, toast, removed, $, beep, haptic, unlockAudio, units } from './common.js';
import { fmtDur, fromDisplay, toDisplay } from '../engine/util.js';
import { isDrop, isMain, isOpen, nextOpen } from '../engine/work.js';
import { progressCard, reasonText } from './exercise.js';
import { exerciseDiagram } from './bodymap.js';
import { thumb, movement } from './demo.js';
import { canLoad } from './plates.js';
import { planList, isGuess } from './workout.js';
import { go, themeColor } from '../app.js';
import { SET_TYPES } from './workout.js';
import { clearRestNote, noteRestOver } from './notify.js';

let showPlan = false;
// The workout has three pages side by side: the set, this exercise, the whole plan. Swipe or tap to change.
let pane = 0;
const PANES = ['Set', 'Edit', 'Plan'];
let wakeLock = null;

export function renderActive() {
  const a = S().active;
  if (!a) return `<section class="card empty-state"><h2>${T('No plan yet')}</h2><a class="btn" href="#workout">${T('Generate workout')}</a></section>`;
  requestWake();
  const doneSets = wf.doneCount(a), totalSets = doneSets + a.exercises.reduce((n, i) => n + (i.skipped ? 0 : i.sets.filter(s => !s.done).length), 0);
  if (a.cur == null || a.cur >= a.exercises.length) a.cur = 0;
  const it = a.exercises[a.cur];
  const e = it && ex(it.exId);
  const partner = it?.supersetId ? a.exercises.find(o => o !== it && o.supersetId === it.supersetId) : null;
  const later = a.exercises.findIndex((o, i) => i > a.cur && isOpen(o)), nextIdx = later >= 0 ? later : a.exercises.findIndex((o, i) => i !== a.cur && isOpen(o));
  const firstPending = nextOpen(it);
  const prev = it?.rec?.prev, pending = firstPending >= 0 ? it.sets[firstPending] : null;
  const ownDone = it && wf.lastDone(a, it.uid);
  const range = it && (it.repMin === it.repMax ? it.repMin : it.repMin + '–' + it.repMax);
  return `<div class="active${a.pausedAt ? ' paused' : ''}" data-pane="${pane}">
  <header class="atop">
    <button class="icon round" data-a="minimize" aria-label="${T('Back to home')}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg></button>
    <div class="atitle"><b>${T('Exercise {0} of {1}', a.cur + 1, a.exercises.length)}</b><span><span id="elapsed">${fmtDur(wf.elapsedMs(a) / 1000)}</span> · <button class="link" data-a="timeLeft">${T('Remaining')} ~<span id="remain">${Math.round(wf.remainingSec(a) / 60)}</span>'</button> · <span id="kcal">${Math.round(liveKcal(a))}</span> ${T('kcal')}*</span></div>
    <button class="icon round" data-a="pause" aria-label="${a.pausedAt ? T('Resume') : T('Pause')}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${a.pausedAt ? 'M8 5.5v13l10.5-6.5z' : 'M9 6v12M15 6v12'}"/></svg></button>
  </header>
  <div class="prog"><i style="width:${totalSets ? doneSets / totalSets * 100 : 0}%"></i></div>
  <div class="panes" role="group" aria-label="${T('Swipe left or right to change page')}">${PANES.map((l, i) => `<button data-a="paneGo" data-v="${i}" aria-pressed="${i === pane}">${T(l)}</button>`).join('')}</div>
  ${a.pausedAt ? `<p class="paused-banner">${T('Paused')} · <button class="link" data-a="pause">${T('Resume')}</button></p>` : ''}
  ${pane ? '' : warmupCard(a, doneSets)}
  ${it && e ? `<div class="cur">
    <div class="stage">
    <div class="setno"><b>${pending ? setName(it, firstPending) : T(it.skipped ? 'Rest of this exercise skipped' : 'All sets done')}</b>
      <span class="pills" aria-hidden="true">${it.sets.map((s, k) => `<i class="${s.done ? 'on' : k === firstPending ? 'now' : ''}"></i>`).join('')}</span>${fixBtn(ownDone || wf.lastDone(a), 'soft', it)}</div>
    <section class="cur-ex"><h2${e.name.length > 18 ? ' class="long"' : ''}>${esc(e.name)}</h2>${plainLine(e)}
      <div><p>${pending?.type === 'warmup' ? T('Light, only to get ready') : pending && isDrop(pending) ? T('No rest. Go on until it is almost too heavy.') : `${T('Target')} ${range} · RPE ${it.rpe?.join('–') || '7–8'}`}${it.supersetId ? ` · ${T('Superset')}${partner ? ' + ' + esc(ex(partner.exId)?.name || '') : ''}` : ''}</p>
      <button class="soft" data-a="demo" data-id="${e.id}">${T('How to do it')}</button></div></section>
    ${it.rec?.suggestedWeight && !(pending && isDrop(pending)) ? `<div class="suggest"><span>${esc(reasonText(it.rec.reason || ''))}</span><button class="btn small" data-a="acceptW" data-uid="${it.uid}" data-mode="active">${T('Accept')} ${W(it.rec.suggestedWeight)}</button></div>` : ''}
    ${pending ? setNow(it, e, pending, firstPending) : ''}
    <div class="lasttime"><span>${pending && isDrop(pending) ? T('About 20% lighter than the set before') : prev ? `${T('Last time')} ${prev.sets.map(s => `${s.weight ? wNum(s.weight) + '×' : ''}${s.reps}`).join(', ')}${prev.sets.some(s => s.weight) ? ' ' + units() : ''}` : pending && isGuess(it) ? `<b>≈ ${T('A first guess.')}</b> ${T('Lower it if it feels heavy.')}` : T('First time')}</span>${pending && isDrop(pending) ? `<button class="soft" data-a="dropCancel" data-uid="${it.uid}" data-k="${firstPending}">${T('No drop set')}</button>` : pending ? copyBtn(it, e, firstPending) : dropBtn(wf.dropTarget(a, it.uid), 'soft')}</div>
    ${pending && !S().settings.autoRest && !isDrop(pending) ? dropBtn(wf.dropTarget(a), 'soft', it) : ''}
    ${pending ? `<button class="dome done-set" data-a="doneSet" data-uid="${it.uid}" data-k="${firstPending}" aria-label="${T('Set done')}">${T('Done')}</button>`
      : nextIdx >= 0 ? `<button class="dome done-set long" data-a="jump" data-i="${nextIdx}">${T('Next exercise')} →</button>` : `<button class="dome done-set long" data-a="finishAsk">${T('Finish workout')}</button>`}
    </div>
    <section id="resttile" role="timer" data-rest="${it.rest}"></section>
    <div class="after p1">
    <h2 class="pname">${esc(e.name)}</h2>
    ${pending ? setMore(it, e, pending, firstPending) : ''}
    <section class="card">
    <p class="mute small">${e.primary.map(ML).join(', ')}${e.secondary.length ? ' · ' + e.secondary.map(ML).join(', ') : ''}</p>
    <details class="prog-d"><summary>${T('Last time and today')}</summary>${progressCard(it.exId, it)}</details>
    <label class="setup"><span>📌 ${T('Machine setup')}</span><input value="${esc(S().exNotes[it.exId] || '')}" placeholder="${T('e.g. seat 4, handles 2')}" maxlength="120" data-c="exSetup" data-id="${it.exId}"></label>
    <div class="setlist">${it.sets.map((s, k) => k === firstPending ? nowRow(it, e, s, k) : setRow(it, e, s, k)).join('')}
    ${it.dropSet && !it.sets.some(isDrop) ? `<p class="mute small">${T('Drop set')}: ${T('comes by itself after the last set, about 20% lighter.')}</p>` : ''}</div>
    <div class="row wrap"><button class="btn small ghost" data-a="addSet" data-uid="${it.uid}" data-mode="active">+ ${T('Add set')}</button>${pending ? dropBtn(wf.dropTarget(a, it.uid), 'btn small ghost') : ''}${it.sets.length > 1 && it.sets.some(s => !s.done) ? `<button class="btn small ghost" data-a="delSet" data-uid="${it.uid}" data-k="${it.sets.findLastIndex(s => !s.done)}" data-mode="active">− ${T('Remove set')}</button>` : ''}<button class="btn small ghost" data-a="undoSet">↶ ${T('Undo last set')}</button><button class="btn small ghost" data-a="replace" data-uid="${it.uid}" data-mode="active">⇄ ${T('Replace')}</button><button class="btn small ghost" data-a="skipCur">${T(it.skipped ? 'Unskip' : it.sets.some(s => s.done) ? 'Skip the rest' : 'Skip')}</button>${canLoad(e) ? `<button class="btn small ghost" data-a="plates" data-uid="${it.uid}" data-mode="active">${T('Plates & warm-up')}</button>` : ''}</div>
    <textarea class="notes" aria-label="${T('Notes for today')}" placeholder="${T('Notes for today')}" data-c="exNote" data-uid="${it.uid}">${esc(it.notes || '')}</textarea>
    <div class="row"><button class="btn ghost" data-a="navEx" data-d="-1" ${a.cur === 0 ? 'disabled' : ''}>‹ ${T('Prev')}</button><button class="btn ghost" data-a="navEx" data-d="1" ${a.cur >= a.exercises.length - 1 ? 'disabled' : ''}>${T('Next')} ›</button></div>
  </section></div>` : '<div class="cur">'}
  <div class="after p2">
  <section class="card"><div class="hd"><h3>${T('Up next')}</h3><span class="row"><button class="btn small ghost" data-a="timeLeft">${T('Change time')}</button><button class="btn small ghost" data-a="togglePlanEdit">${showPlan ? T('Done') : T('Edit')}</button></span></div>
    ${showPlan ? planList(a, 'active') + `<button class="btn ghost full" data-a="addEx" data-mode="active">+ ${T('Add exercise')}</button>` :
    `<ul class="upnext">${a.exercises.map((o, i) => { const oe = ex(o.exId); const d = o.sets.filter(s => s.done).length; return `<li class="${i === a.cur ? 'on' : ''}${o.skipped ? ' skipped' : ''}${d === o.sets.length ? ' done' : ''}"><button data-a="jump" data-i="${i}">${thumb(o.exId)}<span>${esc(oe?.name || o.name)}</span><small>${d}/${o.sets.length}</small></button></li>`; }).join('')}</ul>`}
  </section>
  <button class="btn big full finish" data-a="finishAsk">${T('Finish workout')}</button>
  <p class="mute small center">* ${T('Calories are estimates.')}</p>
  </div></div></div>`;
}

// "Warm-up 1 of 2" or "Set 2 of 3": warm-up sets are counted on their own.
const isWarm = s => s.type === 'warmup';
const setNo = (it, k) => it.sets.slice(0, k + 1).filter(s => isWarm(it.sets[k]) ? isWarm(s) : isMain(s)).length;
// "Drop set", or "Drop set 2" for the second one after the same set.
const dropName = (it, k) => { let n = 1; while (isDrop(it.sets[k - n])) n++; return `${T('Drop set')}${n > 1 ? ' ' + n : ''}`; };
// Names the exercise when it is not the one on the screen: after a last set the app has already moved on.
const dropBtn = (t, cls, shown = t?.it) => t ? `<button class="${cls} dropbtn" data-a="addDrop" data-uid="${t.it.uid}">+ ${T('Drop set')}${t.it !== shown ? `<span>· ${esc(ex(t.it.exId)?.name || t.it.name)}</span>` : ''}</button>` : '';
on('addDrop', el => { if (wf.addDrop(el.dataset.uid)) { haptic(30); setPane(0); go(); window.scrollTo(0, 0); } });
on('dropCancel', el => { wf.cancelDrop(el.dataset.uid, +el.dataset.k); go(); });
const setName = (it, k) => { if (isDrop(it.sets[k])) return dropName(it, k); const w = isWarm(it.sets[k]), n = it.sets.filter(w ? isWarm : isMain).length; return w && n === 1 ? T('Warm-up set') : T(w ? 'Warm-up {0} of {1}' : 'Set {0} of {1}', setNo(it, k), n); };

// The plan has a warm-up, but only the person knows whether it was done. Asked once, at the start.
function warmupCard(a, done) {
  const v = a.actual?.warmup, plan = a.warmup?.minutes || 5;
  if (v != null || done > 0) return '';
  return `<section class="warmq"><b>${T('Warm-up')}</b><span class="row tight"><button class="btn small" data-a="warmDone" data-v="${plan}">${T('Done, {0} min', plan)}</button><button class="btn small ghost" data-a="warmOther" aria-label="${T('Other time')}">…</button><button class="btn small ghost" data-a="warmDone" data-v="0">${T('Skipped')}</button></span></section>`;
}
on('warmDone', el => { wf.setActual('warmup', +el.dataset.v); go(); });
on('warmOther', () => modal(`<h2>${T('Warm-up')}</h2><form class="form" data-s="warmSave"><label>${T('Minutes')}<input name="m" type="number" inputmode="decimal" min="0" max="120" step="0.5" required value="${S().active?.warmup?.minutes || 5}"></label><button class="btn full">${T('Save')}</button></form>`));
on('warmSave', f => { wf.setActual('warmup', +new FormData(f).get('m')); closeModal(); go(); });

// ---- time left ----
on('timeLeft', () => {
  const a = S().active; if (!a) return;
  modal(`<h2>${T('How much time do you have?')}</h2><p class="mute">${T('What is left now takes about {0} min. Only sets you have not done can change.', Math.round(wf.remainingSec(a) / 60))}</p>
    <div class="stack-list choices">${[10, 15, 20, 30].map(m => `<button class="btn full ghost" data-a="timeGo" data-v="${m}">${T('I have {0} minutes left', m)}</button>`).join('')}<button class="btn full" data-a="timeGo" data-v="more">${T('I have more time')} (+15 ${T('min')})</button></div>
    <form data-s="timeCustom"><label for="timeM">${T('Custom remaining time')}</label><div class="row tight"><input id="timeM" name="m" type="number" inputmode="numeric" min="1" max="240" required placeholder="${T('Minutes')}"><button class="btn">OK</button></div></form>`);
});
export function fitTo(min) {
  const r = wf.timeLeft(min); if (!r) return null;
  const cut = r.removed || r.skipped.length, bits = [cut && T('{0} sets fewer', r.removed), r.skipped.length && T('{0} exercises set aside', r.skipped.length), r.restored && T('{0} back in', r.restored), (r.added || r.extra.length) && T('{0} added', r.added + r.extra.length)].filter(Boolean);
  return { ...r, text: `${T('About {0} min left.', Math.round(r.after))} ${bits.join(', ')}${r.short ? ' ' + T('More would mostly add fatigue. Finish early or add easy cardio.') : ''}`.trim() };
}
const applyTime = m => { const r = fitTo(m); closeModal(); if (r) toast(r.text, { a: 'timeUndo', label: T('Undo') }); go(); };
on('timeGo', el => applyTime(el.dataset.v === 'more' ? Math.round(wf.remainingSec(S().active) / 60) + 15 : +el.dataset.v));
on('timeCustom', f => { const m = +new FormData(f).get('m'); if (m > 0) applyTime(Math.min(240, m)); });
on('timeUndo', () => { toast(T(wf.undoTimeLeft() ? 'Your earlier plan is back' : 'You logged a set since, so the plan stays as it is')); go(); });

const typeLabel = (it, s, k) => ({ warmup: T('W'), drop: 'D', superset: 'S', failure: T('F'), backoff: 'B' }[s.type] ?? setNo(it, k));
const typeBadge = (it, s, k) => `<span class="sn t-${s.type}" title="${T(TYPE_NAME[s.type] || 'Working')}">${typeLabel(it, s, k)}</span>`;
const TYPE_NAME = { warmup: 'Warm-up', working: 'Working', drop: 'Drop', superset: 'Superset', failure: 'Failure', backoff: 'Back-off' };
const hasLoad = e => !['bw', 'band', 'time', 'cardio'].includes(e.load);
const weightLabel = e => e.load === 'db' && !e.uni ? `${units()}/${T('hand')}` : e.load === 'abw' ? T('assist') : e.load === 'wbw' ? `+${units()}` : e.load === 'bb' ? `${units()} total` : units();
// Here an empty weight is almost always forgotten. Without extra weight or help from the machine it can be right.
const needsLoad = e => ['db', 'db1', 'bb', 'machine', 'cable'].includes(e.load);
const repsLabel = e => T(e.load === 'time' ? 'seconds' : e.load === 'cardio' ? 'min' : 'reps');
const typedAttr = (it, k) => f => `data-i="typed" data-uid="${it.uid}" data-k="${k}" data-f="${f}"`;

// The set you are doing now: the weight and the reps as large as the screen allows.
function setNow(it, e, s, k) {
  const typed = s.typed || {}, at = typedAttr(it, k), key = `${it.uid}-${k}`;
  const ups = S().settings.steps.filter(v => v > 0).sort((x, y) => x - y), step = +S().settings.bigStep || (ups.find(v => v >= 2) ?? ups.at(-1) ?? 2.5);
  const w = typed.w ?? wNum(s.weight), r = typed.r ?? s.reps;
  const big = (id, f, v, ph, label, name) => `<label><input type="number" inputmode="${f === 'w' ? 'decimal' : 'numeric'}" step="${f === 'w' ? 'any' : 1}" id="${id}" style="--n:${String(v === '' || v == null ? ph : v).length}" ${at(f)} value="${esc(v)}" placeholder="${esc(ph)}" aria-label="${name}"><span>${label}</span></label>`;
  const pm = (a, v) => `<div class="pm"><button data-a="${a}" data-uid="${it.uid}" data-k="${k}" data-v="${-v}" aria-label="−${v}">−</button><button data-a="${a}" data-uid="${it.uid}" data-k="${k}" data-v="${v}" aria-label="+${v}">+</button></div>`;
  return `<div class="now" data-row="${key}">
    <div class="bignum">${hasLoad(e) ? big('w-' + key, 'w', w, '0', weightLabel(e), T('Weight')) + pm('stepW', step) : `<b class="bwt">${T(e.load === 'band' ? 'Band' : 'Bodyweight')}</b>`}</div>
    <div class="bignum">${big('r-' + key, 'r', r, s.targetReps, repsLabel(e), T('reps'))}${pm('stepR', 1)}</div>
  </div>`;
}
// One tap fills in the weight and reps of the set before, or of last time.
function copyBtn(it, e, k) {
  const c = wf.copySource(it, k); if (!c || c.reps === '' || c.reps == null) return '';
  const what = `${hasLoad(e) && c.weight !== '' && c.weight != null ? wNum(c.weight) + ' × ' : ''}${c.reps}`;
  return `<button class="soft copyset" data-a="copySet" data-uid="${it.uid}" data-k="${k}" aria-label="${T(c.today ? 'Copy the set before' : 'Copy last time')}: ${esc(what)}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h10v10H9zM5 15V5h10"/></svg>${T('Copy {0}', esc(what))}</button>`;
}
on('copySet', el => {
  const it = S().active?.exercises.find(i => i.uid === el.dataset.uid), k = +el.dataset.k, c = it && wf.copySource(it, k); if (!c) return;
  for (const [f, v] of [['w', wNum(c.weight)], ['r', c.reps]]) { const inp = $(`#${f}-${it.uid}-${k}`); if (!inp || v === '') continue; inp.value = v; fit(inp); keepTyped(it.uid, k, f, String(v)); inp.animate?.([{ opacity: 0.2 }, { opacity: 1 }], 350); }
});
// Which quick weight buttons there are. Opened from the workout and from Profile. Values are in the person's own unit.
const STEP_CHOICES = [0.5, 1, 2, 2.5, 5, 10, 20];
export function stepsSheet() {
  const st = S().settings, u = units(), ups = [...new Set(st.steps.map(Math.abs))].sort((a, b) => a - b), all = [...new Set([...STEP_CHOICES, ...ups])].sort((a, b) => a - b), big = +st.bigStep || (ups.find(v => v >= 2) ?? ups.at(-1));
  modal(`<h2>${T('Weight buttons')}</h2><p class="lbl">${T('Big − and + change the weight by')}</p><div class="chips">${all.map(v => `<button class="chip${v === big ? ' on' : ''}" data-a="stepBig" data-v="${v}" aria-pressed="${v === big}">${v} ${u}</button>`).join('')}</div>
    <p class="lbl">${T('Small buttons under "Effort, set type and small steps"')}</p><div class="chips">${all.map(v => `<button class="chip${ups.includes(v) ? ' on' : ''}" data-a="stepPick" data-v="${v}" aria-pressed="${ups.includes(v)}">± ${v}</button>`).join('')}</div><button class="btn full" data-a="closeModal">${T('Done')}</button>`);
}
on('stepsAsk', stepsSheet);
on('stepBig', el => { store.update(st => { st.settings.bigStep = +el.dataset.v; }); go(); stepsSheet(); });
on('stepPick', el => {
  const v = +el.dataset.v; store.update(st => { const now = new Set(st.settings.steps.map(Math.abs)); if (!now.delete(v)) now.add(v); if (!now.size || now.size > 5) return; const l = [...now].sort((a, b) => a - b); st.settings.steps = [...[...l].reverse().map(x => -x), ...l]; });
  go(); stepsSheet();
});
// Finer weight steps, effort and set type. Stays open once opened.
function setMore(it, e, s, k) {
  const st = S().settings, typed = s.typed || {}, rpeV = typed.rpe ?? s.rpe, rirV = typed.rir ?? s.rir, at = typedAttr(it, k), key = `${it.uid}-${k}`;
  return `<details class="card setmore" ${st.setMore ? 'open' : ''}><summary data-a="setMore">${T('Effort, set type and small steps')}</summary>
    ${hasLoad(e) ? `<div class="wsteps">${st.steps.map(v => `<button data-a="stepW" data-uid="${it.uid}" data-k="${k}" data-v="${v}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`).join('')}</div><button class="link small" data-a="stepsAsk">${T('Choose the weight buttons')}</button>` : ''}
    <div class="rr"><label>RPE <select id="rpe-${key}" ${at('rpe')}><option value="">–</option>${[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(v => `<option ${+rpeV === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>RIR <select id="rir-${key}" ${at('rir')}><option value="">–</option>${[0, 1, 2, 3, 4, 5].map(v => `<option ${rirV !== '' && rirV != null && +rirV === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>${T('Type')} <select data-c="setType" data-uid="${it.uid}" data-k="${k}" data-mode="active">${SET_TYPES.map(([t, l]) => `<option value="${t}" ${s.type === t ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label></div></details>`;
}
on('setMore', el => { const d = el.parentElement; d.open = !d.open; store.update(st => { st.settings.setMore = d.open; }, { silent: true }); });

// The other sets: finished ones, and later ones that can be ticked out of order.
function setRow(it, e, s, k) {
  const typed = s.typed || {}, at = typedAttr(it, k), loaded = hasLoad(e);
  if (s.done) return `<button class="srow done" data-a="editSet" data-uid="${it.uid}" data-k="${k}">${typeBadge(it, s, k)}<span class="sv">${loaded && s.weight !== '' ? wNum(s.weight) + ' ' + units() + ' × ' : ''}${s.reps} ${repsLabel(e)}${s.rpe ? ' · RPE ' + s.rpe : ''}${s.rir !== '' && s.rir != null ? ' · RIR ' + s.rir : ''}</span><small>✎ ${T('Edit')}</small></button>`;
  return `<div class="srow" data-row="${it.uid}-${k}">
    ${typeBadge(it, s, k)}
    ${loaded ? `<label class="fld"><input type="number" inputmode="decimal" step="any" id="w-${it.uid}-${k}" ${at('w')} value="${esc(typed.w ?? wNum(s.weight))}" aria-label="${T('Weight')}"><small>${weightLabel(e)}</small></label>` : `<span class="fld bw">${T('BW')}</span>`}
    <label class="fld"><input type="number" inputmode="numeric" id="r-${it.uid}-${k}" ${at('r')} placeholder="${esc(s.targetReps)}" value="${esc(typed.r ?? s.reps)}" aria-label="${T('reps')}"><small>${repsLabel(e)}</small></label>
    <button class="check" data-a="doneSet" data-uid="${it.uid}" data-k="${k}" aria-label="${T('Set done')}">✓</button>
  </div>`;
}

// The set you are doing now is filled in on the first page.
function nowRow(it, e, s, k) {
  const w = s.typed?.w ?? wNum(s.weight), r = (s.typed?.r ?? s.reps) || s.targetReps;
  return `<button class="srow nowrow" data-a="paneGo" data-v="0">${typeBadge(it, s, k)}<span class="sv">${hasLoad(e) && w !== '' ? `${esc(w)} ${units()} × ` : ''}${esc(r)} ${repsLabel(e)}</span><small>${T('Now')} ›</small></button>`;
}

// ---- pages ----
export function setPane(v) { pane = Math.max(0, Math.min(PANES.length - 1, v)); }
function showPane(v) {
  const was = pane; setPane(v); if (pane === was) return;
  go(); window.scrollTo(0, 0);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('.cur')?.animate([{ transform: `translateX(${pane > was ? 40 : -40}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
}
on('paneGo', el => { if (location.hash === '#active') showPane(+el.dataset.v); else { setPane(+el.dataset.v); go('active'); } });
// A sideways swipe anywhere on the workout. Up and down stays scrolling (touch-action in app.css), and the
// edges of the screen are left to the phone, which uses them to go back.
let sw = null;
const slide = x => { const c = $('.cur'); if (c) c.style.transform = x ? `translateX(${x}px)` : ''; };
export function watchSwipe(main) {
  main.addEventListener('touchstart', ev => {
    const t = ev.touches[0]; sw = null;
    if (main.dataset.route !== 'active' || ev.touches.length > 1 || t.clientX < 24 || t.clientX > innerWidth - 24) return;
    if (ev.target.closest('[data-drag],select,textarea,input:focus')) return;
    sw = { x: t.clientX, y: t.clientY, dx: 0, side: null };
  }, { passive: true });
  main.addEventListener('touchmove', ev => {
    if (!sw) return; if (ev.touches.length > 1) { sw = null; slide(0); return; }
    const dx = ev.touches[0].clientX - sw.x, dy = ev.touches[0].clientY - sw.y;
    if (sw.side == null && Math.hypot(dx, dy) > 10) sw.side = Math.abs(dx) > Math.abs(dy) * 1.4;
    if (sw.side === false) { sw = null; return; }
    if (sw.side && ev.cancelable) ev.preventDefault(); // else the browser sees a fling and swallows the next tap
    if (sw.side) { sw.dx = dx; slide((dx < 0 ? pane === PANES.length - 1 : pane === 0) ? dx / 5 : dx / 1.5); }
  }, { passive: false });
  const end = ok => () => { const s = sw; sw = null; if (!s?.side) return; slide(0); if (ok && Math.abs(s.dx) > 50) showPane(pane + (s.dx < 0 ? 1 : -1)); };
  main.addEventListener('touchend', end(true)); main.addEventListener('touchcancel', end(false));
}

// Rest timer: fills the workout screen, and is a small bar at the bottom of its other pages and of every other tab.
export function renderRest() {
  const a = S().active, tile = pane ? null : $('#resttile'); let el = $('#restbar');
  if (tile) {
    el?.remove(); document.body.classList.remove('resting');
    const stage = $('.stage'), was = stage.getBoundingClientRect().top;
    document.body.classList.toggle('rest-on', !!a?.rest);
    tile.className = a?.rest ? `rest${wf.dropTarget(a) ? ' candrop' : ''}` : 'restrow';
    tile.innerHTML = a?.rest ? restScreen(a) : `<span>${T('Rest after this')}</span><b>${fmtDur(+tile.dataset.rest)}</b>${a ? `<button data-a="restAsk">${T('Change')}</button>` : ''}`;
    if (a?.rest) paintRest(a);
    // Someone who scrolled down stays where they are when the rest screen comes or goes.
    if (window.scrollY > 0) window.scrollBy(0, stage.getBoundingClientRect().top - was);
    themeColor(); return;
  }
  document.body.classList.remove('rest-on');
  if (!a?.rest) { el?.remove(); document.body.classList.remove('resting'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'restbar'; el.setAttribute('role', 'timer'); document.body.appendChild(el); }
  document.body.classList.add('resting');
  el.innerHTML = `<i id="restFill"></i><button class="rl" data-a="paneGo" data-v="0" aria-label="${T('Rest timer')}"><b id="restLeft"></b><span>${esc(ex(a.exercises[a.cur]?.exId)?.name || '')}</span></button>
    <button class="rb" data-a="restAdj" data-v="-15" aria-label="−15 ${T('sec')}">−15</button>${holdBtn(a, 'rb')}<button class="rb" data-a="restAdj" data-v="15" aria-label="+15 ${T('sec')}">+15</button><button class="rb accent" data-a="restSkip">${T('Skip')}</button>`;
  paintRest(a);
}
// The words are there twice: dark on the light part, white on the blue. The blue layer is cut off at the level it has drained to.
function restScreen(a) {
  const it = a.exercises[a.cur], e = it && ex(it.exId), k = nextOpen(it), s = it?.sets[k], drop = dropBtn(wf.dropTarget(a), 'wide', it) + fixBtn(wf.lastDone(a), 'wide', it);
  const kg = s && (s.typed?.w ?? wNum(s.weight)), reps = s && ((s.typed?.r ?? s.reps) || s.targetReps);
  const words = `<p>${s && !isWarm(s) ? T('When the colour is gone, set {0} starts.', setNo(it, k)) : T('When the blue is gone, your rest is over.')}</p><b class="left"></b>
    <div>${s ? `<span>${isWarm(s) ? T('Warm-up set') : `${T('Set')} ${setNo(it, k)}`} · ${esc(e?.name || it.name)}</span><strong>${hasLoad(e) && kg !== '' ? `${esc(kg)} ${units()}, ` : ''}${esc(reps)} ${repsLabel(e)}</strong>` : ''}</div>`;
  return `<div class="rwords">${words.replace('class="left"', 'class="left" id="restLeft"')}</div><div class="rblue" id="restFill" aria-hidden="true"><div class="rwords">${words}</div></div>
    <div class="rctl">${drop}<button class="tall" data-a="restAdj" data-v="15">+15 ${T('sec')}</button><button class="tall go" data-a="restSkip">${s && !isWarm(s) ? T('Start set {0}', setNo(it, k)) : T('Skip rest')}</button><button data-a="restAdj" data-v="-15">−15 ${T('sec')}</button>${holdBtn(a)}</div>`;
}
const restLeft = a => Math.ceil(wf.restLeftMs(a) / 1000);
const holdBtn = (a, cls = '') => { const held = a.rest.held != null; return `<button class="${cls}" data-a="restHold" aria-label="${T(held ? 'Resume the rest timer' : 'Pause the rest timer')}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${held ? 'M8 5.5v13l10.5-6.5z' : 'M9 6v12M15 6v12'}"/></svg></button>`; };
on('restHold', () => { wf.toggleRestHold(); renderRest(); });
// How long to rest after this exercise, once or from now on.
on('restAsk', () => {
  const a = S().active, it = a?.exercises[a.cur]; if (!it) return; const own = S().profile.restFor[it.exId];
  modal(`<h2>${T('Rest after this')}</h2><p class="mute">${esc(ex(it.exId)?.name || it.name)}</p><form class="form" data-s="restSave" data-uid="${it.uid}"><div class="chips">${[45, 60, 90, 120, 150, 180, 240].map(v => `<button type="button" class="chip${v === it.rest ? ' on' : ''}" data-a="restPick" data-v="${v}">${fmtDur(v)}</button>`).join('')}</div>
    <label>${T('Seconds')}<input name="s" type="number" inputmode="numeric" min="15" max="600" step="5" required value="${it.rest || 90}"></label><label class="switch"><input type="checkbox" name="keep" ${own ? 'checked' : ''}> ${T('Remember for this exercise')}</label><button class="btn full">${T('Save')}</button></form>`);
});
on('restPick', el => { const f = el.closest('form'); f.s.value = el.dataset.v; f.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); });
on('restSave', f => { wf.setRestFor(f.dataset.uid, +f.s.value, f.keep.checked); closeModal(); go(); });
function paintRest(a) {
  const left = Math.max(0, restLeft(a)), t = fmtDur(left), f = $('#restFill');
  for (const b of document.querySelectorAll('#restLeft,.rest .left')) { b.textContent = t; b.style.setProperty('--n', t.length); }
  f?.style.setProperty('--left', a.rest.total ? Math.min(1, left / a.rest.total) : 0);
}
// Runs every second on every tab. Never redraws the page, so typing is not interrupted.
export function tickRest() {
  const a = S().active; if (!a?.rest || a.pausedAt || a.rest.held != null) return;
  const left = restLeft(a);
  if (left <= 0) {
    wf.mutateActive(x => { x.rest = null; });
    const name = ex(a.exercises[a.cur]?.exId)?.name || '', late = -left; renderRest();
    // The phone may have stopped the app for a while. Then say how long ago it was instead of sounding an alarm.
    if (late > 20 && !document.hidden) toast(T('Your rest ended {0} ago. Next: {1}', fmtDur(late), name));
    else { beep(3); haptic([200, 100, 200]); const text = T('Rest is over. Next: {0}', name); toast(text); noteRestOver(text); }
  } else { paintRest(a); if (left === 3) haptic(40); }
}

function liveKcal(a) {
  return wf.calories(a, { weightKg: S().profile.weight, now: wf.likelyEnd(a) || Date.now() }).total;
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
const fit = el => { if (el.closest('.now')) el.style.setProperty('--n', (el.value || el.placeholder).length); };
on('exSetup', el => { const v = el.value.trim(); store.update(st => { if (v) st.exNotes[el.dataset.id] = v; else delete st.exNotes[el.dataset.id]; }, { silent: true }); });
let lastTick = 0;
const num = (v, lo, hi) => v === '' || isNaN(+v) ? '' : Math.max(lo, Math.min(hi, +v));
const val = id => $('#' + id)?.value ?? '';
on('doneSet', el => {
  const it = S().active?.exercises.find(i => i.uid === el.dataset.uid), box = $(`#w-${el.dataset.uid}-${el.dataset.k}`);
  if (it && box && box.value === '' && !el.dataset.blank && needsLoad(ex(it.exId) || {})) {
    modal(`<h2>${T('No weight filled in')}</h2><p class="mute">${T('With a weight the app can compare next time and suggest the next step.')}</p><div class="stack-list choices"><button class="btn full" data-a="fillWeight" data-for="${box.id}">${T('Fill in the weight')}</button><button class="btn full ghost" data-a="doneSet" data-uid="${it.uid}" data-k="${esc(el.dataset.k)}" data-blank="1">${T('Save without a weight')}</button></div>`);
    return;
  }
  unlockAudio();
  if (Date.now() - lastTick < 400) return; // a double tap must not tick the next set
  lastTick = Date.now();
  const u = el.dataset.uid, k = +el.dataset.k, key = `${u}-${k}`;
  const wv = val('w-' + key);
  const vals = { reps: num(val('r-' + key), 0, 9999) };
  if ($('#w-' + key)) vals.weight = wv === '' ? '' : Math.round(fromDisplay(num(wv, 0, 2000), units()) * 100) / 100;
  if ($('#rpe-' + key)) { vals.rpe = val('rpe-' + key) === '' ? '' : +val('rpe-' + key); vals.rir = val('rir-' + key) === '' ? '' : +val('rir-' + key); }
  // carry the weight forward to later sets of the same type that still hold the old weight
  wf.mutateActive(a => { const it = a.exercises.find(i => i.uid === u); if (!it?.sets[k] || it.sets[k].done) return; const old = it.sets[k].weight; if (vals.weight !== undefined && vals.weight !== old) it.sets.forEach((s, j) => { if (j > k && !s.done && s.type === it.sets[k].type && s.weight === old) s.weight = vals.weight; }); });
  wf.completeSet(u, k, vals);
  haptic(30); if (el.dataset.blank) closeModal();
  go();
  if (S().active?.rest && !pane) window.scrollTo(0, 0); // the rest screen is at the top
});
on('fillWeight', el => { closeModal(); const i = document.getElementById(el.dataset.for); i?.focus(); });
on('stepW', el => {
  const key = `${el.dataset.uid}-${el.dataset.k}`; const inp = $('#w-' + key); if (!inp) return;
  const v = Math.max(0, (+inp.value || 0) + +el.dataset.v);
  inp.value = Math.round(v * 100) / 100; fit(inp);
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
on('jump', el => { wf.mutateActive(a => { a.cur = +el.dataset.i; }); setPane(0); go(); window.scrollTo(0, 0); });
on('skipCur', () => { wf.mutateActive(a => { const it = a.exercises[a.cur]; it.skipped = !it.skipped; delete it.cutAll; if (it.skipped) { const n = a.exercises.findIndex(isOpen); if (n >= 0) a.cur = n; } wf.recalc(a); }); go(); });
on('exNote', el => wf.mutateActive(a => { const it = a.exercises.find(i => i.uid === el.dataset.uid); if (it) it.notes = el.value; }));
on('togglePlanEdit', () => { showPlan = !showPlan; go(); });
on('restSkip', () => { wf.mutateActive(a => { a.rest = null; }); clearRestNote(); renderRest(); });
on('restAdj', el => { wf.adjustRest(+el.dataset.v); tickRest(); renderRest(); });
on('demo', el => {
  const e = ex(el.dataset.id); const d = howTo(e);
  modal(`<h2>${esc(e.name)}</h2>${plainLine(e)}${movement(e)}<ol class="steps">${d.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="demo">${exerciseDiagram(e, [T('Front'), T('Back')])}</div><p><b>${T('Breathing')}:</b> ${esc(d.breathing)}</p><p class="mute small">${d.safety.map(esc).join(' · ')}</p>`);
});
// Corrects a finished set: its numbers, its kind, or that it was done at all. The other finished sets of the exercise are one tap away.
function editSheet(uid, k) {
  const it = S().active?.exercises.find(i => i.uid === uid), s = it?.sets[k], e = it && ex(it.exId); if (!s?.done || !e) return;
  const done = it.sets.map((x, i) => i).filter(i => it.sets[i].done), at = `data-uid="${uid}" data-k="${k}"`, canDrop = k > 0 && wf.canDrop(e);
  const num = (name, label, v, x) => `<label>${label}<input name="${name}" type="number" value="${esc(v)}" data-was="${esc(v)}" ${x}></label>`;
  modal(`<h2>${T('Edit set')}</h2><p class="mute">${esc(e.name)} · ${setName(it, k)}</p>
    ${done.length > 1 ? `<div class="chips">${done.map(i => `<button class="chip${i === k ? ' on' : ''}" data-a="editOther" data-uid="${uid}" data-k="${i}" aria-pressed="${i === k}">${typeLabel(it, it.sets[i], i)} · ${setValue(e, it.sets[i])}</button>`).join('')}</div>` : ''}
    <form data-s="saveSetEdit" class="form" id="setEdit" ${at}>
    <div class="grid2 form">${hasLoad(e) ? num('weight', `${T('Weight')} (${weightLabel(e)})`, wNum(s.weight), 'step="any" min="0" inputmode="decimal"') : ''}${num('reps', ['time', 'cardio'].includes(e.load) ? repsLabel(e) : T('Repetitions'), s.reps, 'min="0" inputmode="numeric"')}</div>
    <label>${T('Type')}<select name="type">${SET_TYPES.filter(([t]) => t !== 'drop' || canDrop || s.type === 'drop').map(([t, l]) => `<option value="${t}" ${s.type === t ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label>
    <div class="grid2 form">${num('rpe', 'RPE', s.rpe ?? '', 'step="0.5" min="1" max="10" inputmode="decimal"')}${num('rir', 'RIR', s.rir ?? '', 'min="0" max="10" inputmode="numeric"')}</div>
    <button class="btn full">${T('Save')}</button></form>
    <div class="row wrap">${wf.droppable({ it, s, k }) ? `<button class="btn small ghost" data-a="editDrop" ${at}>+ ${T('Drop set after this')}</button>` : ''}
    ${isDrop(s) && it.sets.length > 1 ? `<button class="btn small ghost" data-a="editRemove" ${at}>${T('Remove this drop set')}</button>` : `<button class="btn small ghost" data-a="editReopen" ${at}>↶ ${T('Not done yet')}</button>`}</div>`);
}
// "50 × 10", or only the reps when there is no weight.
const setValue = (e, s) => `${hasLoad(e) && s.weight !== '' && s.weight != null ? wNum(s.weight) + ' × ' : ''}${s.reps}`;
// The way to the last finished set. When the app has already moved on, the small one says "Previous" and the wide one names the exercise.
function fixBtn(t, cls, shown) {
  const e = t && ex(t.it.exId); if (!e) return '';
  return `<button class="${cls} fixbtn" data-a="editSet" data-uid="${t.it.uid}" data-k="${t.k}" aria-label="${T('Edit set')}: ${esc(setValue(e, t.s))}, ${esc(e.name)}">✎ ${cls === 'wide' ? `${T('Edit')}: ${setValue(e, t.s)}${t.it !== shown ? `<span>· ${esc(e.name)}</span>` : ''}` : t.it !== shown ? T('Previous') : setValue(e, t.s)}</button>`;
}
function saveSetForm(f) {
  if (!f) return; const vals = { type: f.type.value };
  const read = (k, lo, hi) => { const el = f.elements[k]; return !el || el.value === el.dataset.was ? undefined : num(el.value, lo, hi); }; // what was not touched keeps its exact value
  const w = read('weight', 0, 2000), r = read('reps', 0, 9999), rpe = read('rpe', 1, 10), rir = read('rir', 0, 10);
  if (w !== undefined) vals.weight = w === '' ? '' : Math.round(fromDisplay(w, units()) * 100) / 100;
  if (r !== undefined) vals.reps = r || 0;
  if (rpe !== undefined) vals.rpe = rpe; if (rir !== undefined) vals.rir = rir;
  wf.editDoneSet(f.dataset.uid, +f.dataset.k, vals);
}
// Each of these keeps what was typed in the sheet first.
const keepForm = () => saveSetForm($('#setEdit'));
on('editSet', el => editSheet(el.dataset.uid, +el.dataset.k));
on('editOther', el => { keepForm(); go(); editSheet(el.dataset.uid, +el.dataset.k); });
on('saveSetEdit', f => { saveSetForm(f); closeModal(); go(); });
const toSet = () => { clearRestNote(); closeModal(); setPane(0); go(); window.scrollTo(0, 0); };
on('editDrop', el => { keepForm(); wf.addDrop(el.dataset.uid, +el.dataset.k); toSet(); });
on('editReopen', el => { keepForm(); wf.reopenSet(el.dataset.uid, +el.dataset.k); toSet(); });
on('editRemove', el => { const back = wf.removeDoneDrop(el.dataset.uid, +el.dataset.k); closeModal(); go(); if (back) removed(T('Drop set removed'), () => { back(); go(); }); });
// Shared with editing a past workout.
export function actualFields(h) {
  const v = k => h.actual?.[k] ?? '', p = k => k === 'warmup' ? h.warmup?.minutes : h.cooldownOn ? h.cooldown?.minutes : 0;
  return `<div class="grid2 form">${[['warmup', 'Warm-up done (min)'], ['cooldown', 'Cooldown done (min)']].map(([k, l]) => `<label>${T(l)}<input name="${k}" type="number" inputmode="decimal" min="0" max="120" step="0.5" value="${v(k)}" placeholder="${T('planned {0}', p(k) || 0)}"></label>`).join('')}</div><p class="mute small">${T('0 means skipped. Leave blank if you are not sure; the app then does not count it.')}</p>`;
}
export function wearFields(w = {}) {
  return `<div class="form"><label>${T('Average heart rate')} (bpm)<input name="hr" type="number" inputmode="numeric" min="30" max="230" value="${w?.avgHR || ''}"></label><label>${T('Wearable calories')} (${T('kcal')})<input name="kcal" type="number" inputmode="numeric" min="0" max="5000" value="${w?.kcal || ''}"></label>
    <label>${T('Your device shows this as')}<select name="kind"><option value="active" ${w?.kind === 'active' ? 'selected' : ''}>${T('Active calories')}</option><option value="total" ${w?.kind !== 'active' ? 'selected' : ''}>${T('Total calories')}</option></select></label><p class="mute small">${T('If you enter wearable calories, they replace the app estimate (no double counting).')}</p></div>`;
}
export function readExtras(fd) {
  const n = (k, hi) => { const v = fd.get(k); return v == null || v === '' || isNaN(+v) ? null : Math.max(0, Math.min(hi, +v)); };
  const hr = n('hr', 230), kcal = n('kcal', 5000);
  return { actual: { warmup: n('warmup', 120), cooldown: n('cooldown', 120) }, wearable: hr || kcal ? { avgHR: hr || null, kcal: kcal || null, kind: fd.get('kind') === 'active' ? 'active' : 'total' } : null };
}
on('finishAsk', () => {
  const a = S().active;
  if (!wf.doneCount(a)) {
    modal(`<h2>${T('No sets completed yet')}</h2><p class="mute">${T('There is nothing to save. Tick at least one set, or discard this workout.')}</p><div class="row"><button class="btn" data-a="closeModal">${T('Keep going')}</button><button class="btn danger" data-a="discardAsk">${T('Discard')}</button></div>`);
    return;
  }
  const end = wf.likelyEnd(a), hm = t => new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  const pending = a.exercises.reduce((n, i) => n + (i.skipped ? 0 : i.sets.filter(s => !s.done).length), 0);
  modal(`<h2>${T('Finish workout')}?</h2>${pending ? `<p class="mute">${T("{0} sets not completed. They won't count.", pending)}</p>` : ''}
    ${end ? `<p class="note">${T('Your last set was at {0}. The workout will end there, so the time and calories stay right.', hm(a.lastDoneAt))}</p><label class="switch"><input type="checkbox" id="endNow"> ${T('No, I trained until now')}</label>` : ''}
    <form class="form" id="wearForm">${actualFields(a)}<details><summary>${T('Wearable data (optional)')}</summary>${wearFields(a.wearable)}</details></form>
    <div class="row"><button class="btn" data-a="finishGo">${T('Finish')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>
    <button class="btn danger small" data-a="discardAsk">${T('Discard')}</button>`);
});
on('finishGo', () => {
  const f = $('#wearForm'); if (!S().active) return;
  wf.finish(f ? readExtras(new FormData(f)) : {}, $('#endNow')?.checked ? null : wf.likelyEnd(S().active));
  renderRest(); navigator.storage?.persist?.().catch(() => {});
  releaseWake(); closeModal(); showPlan = false; setPane(0); go('summary');
});
on('discardAsk', () => modal(`<h2>${T('Discard')}?</h2><p class="mute">${T('This workout will not be saved.')}</p><div class="row"><button class="btn danger" data-a="discardGo">${T('Discard')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>`));
on('discardGo', () => { wf.discardActive(); renderRest(); releaseWake(); closeModal(); setPane(0); go('home'); });
