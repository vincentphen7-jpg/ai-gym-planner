import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, TN, ML, MUSCLE_LABEL, locale } from '../i18n.js';
import { thumb } from './demo.js';
import { esc, S, on, W, wNum, ex, gymName, plain, plainLine, chips, modal, closeModal, toast, removed, $, $$, dateLabel } from './common.js';
import { bodyMap } from './bodymap.js';
import { DURATIONS, CATEGORIES, fam, alternatives, replaceInPlan, buildItem, mkSet, expandMuscles, limitedIds } from '../engine/generator.js';
import { recoveryMap, STATUS_COLORS } from '../engine/recovery.js';
import { SPLITS, generateWeek, programmeWeekPlan, recommendedSplit, sessionName, planName } from '../engine/weekly.js';
import { LIMITS } from '../engine/limits.js';
import { MUSCLES, allExercises, canDo } from '../data/exercises.js';
import { gymEquipSet } from '../engine/generator.js';
import { fromDisplay, uid, localDate, parseLocalDate, deepClone } from '../engine/util.js';
import { PROGRAMMES, DEFAULT_PROGRAMME, followedId } from '../data/programme.js';
import { programmeWeek, suggestProgramme } from '../engine/programme.js';
import { canLoad } from './plates.js';
import { begin } from './start.js';
import { progressCard } from './exercise.js';
import { extrasFor } from '../engine/generator.js';
import { go } from '../app.js';
export const SET_TYPES = [['warmup', 'Warm-up'], ['working', 'Working'], ['drop', 'Drop'], ['superset', 'Superset'], ['failure', 'Failure'], ['backoff', 'Back-off']];
import { QUICK_CATS, legend, progButtons } from './home.js';
import { openExercise } from './library.js';

const gen = { minutes: null, custom: '', category: 'custom', muscles: [], cooldown: null, avoid: [] };
const open = new Set(); // expanded plan cards

export function tabs(cur) {
  const t = [['workout', 'Generator'], ['plan', 'Plan'], ['programme', 'Programme'], ['week', 'Week'], ['library', 'Library'], ['templates', 'Templates']];
  return `<h1 class="sr">${T(t.find(([k]) => k === cur)?.[1] || 'Workout')}</h1><nav class="seg" aria-label="${T('Workout')}">${t.map(([k, l]) => `<a href="#${k === 'programme' && cur !== k && !followedId(S().weekPlan) ? 'programmes' : k}"${cur === k ? ' class="on" aria-current="page"' : ''}>${T(l)}</a>`).join('')}</nav>`;
}

// ---------- generator ----------
export function renderGenerator() {
  const s = S();
  const minutes = gen.minutes || s.profile.sessionMin || 45;
  const rec = recoveryMap(s.history, { custom: s.customExercises, inputs: s.recoveryInputs });
  const sel = new Set(expandMuscles(gen.muscles));
  return `${tabs('workout')}
  <section class="card"><div class="hd"><h3>${T('Gym')}</h3><button class="gym" data-a="pickGym">${esc(gymName())} ▾</button></div>
  <p class="lbl">${T('How long do you have?')}</p>
  ${chips([...DURATIONS.map(d => [d, d + ' ' + T('min')]), ['custom', T('Custom')]], { name: 'minutes', selected: gen.minutes === 'custom' ? 'custom' : minutes, action: 'genPick' })}
  ${gen.minutes === 'custom' ? `<label class="inline">${T('Minutes')} <input type="number" id="customMin" inputmode="numeric" min="5" max="240" value="${esc(gen.custom || 50)}" data-c="customMin"></label>` : ''}
  <button class="btn big full outline" data-a="justPlan">⚡ ${T('Just plan my workout')}</button>
  <p class="lbl">${T('What to train')}</p>
  ${chips(QUICK_CATS.filter(c => c !== 'ai').concat(['custom']).map(c => [c, T(CATEGORIES[c].name)]), { name: 'category', selected: gen.category, action: 'genPick' })}
  <p class="lbl">${T('Muscles')} <span class="mute small">(${T('Custom')})</span></p>
  ${chips(MUSCLES.map(m => [m, ML(m)]), { name: 'muscles', selected: gen.muscles, multi: true, action: 'genMuscle' })}
  <div class="tapmap">${bodyMap({ fill: m => sel.has(m) ? 'var(--accent)' : STATUS_COLORS[rec[m].status], sel, interactive: true, labels: [T('Front'), T('Back')] })}</div>
  ${legend()}
  <p class="lbl">${T('Avoid')}</p>
  ${chips([['barbell', 'Barbell'], ['machines', 'Machines'], ['cable', 'Cables'], ['dumbbells', 'Dumbbells']].map(([v, l]) => [v, T(l)]), { name: 'avoid', selected: gen.avoid, multi: true, action: 'genAvoid' })}
  <p class="limline">${s.profile.injuries.length ? `🛡 ${T('Protecting')}: <b>${s.profile.injuries.map(k => esc(T(LIMITS[k]?.label || k))).join(', ')}</b>` : T('No limitations set')} · <a href="#profile" data-a="goLimits">${T('Edit')}</a></p>
  <label class="switch"><input type="checkbox" data-c="genCool" ${(gen.cooldown ?? minutes >= 45) ? 'checked' : ''}> ${T('Cooldown')}</label>
  <button class="btn big full" data-a="genGo">${T('Generate workout')}</button></section>`;
}
const MACHINES = ['smith', 'chest_press', 'pec_deck', 'lat_pulldown', 'seated_row', 'shoulder_press', 'leg_press', 'leg_ext', 'leg_curl', 'hack_squat', 'calf_machine', 'abductor_machine', 'assisted_pullup'];
function genMinutes() { return gen.minutes === 'custom' ? Math.max(5, Math.min(240, +gen.custom || 50)) : (gen.minutes || S().profile.sessionMin || 45); }
function avoidList() { return gen.avoid.flatMap(a => a === 'machines' ? MACHINES : [a]); }
on('genPick', el => {
  const n = el.dataset.name, v = el.dataset.v;
  if (n === 'minutes') gen.minutes = v === 'custom' ? 'custom' : +v;
  else { gen.category = v; if (v !== 'custom') gen.muscles = []; }
  go();
});
on('genMuscle', el => { const v = el.dataset.v; gen.muscles = gen.muscles.includes(v) ? gen.muscles.filter(x => x !== v) : [...gen.muscles, v]; gen.category = 'custom'; go(); });
on('genAvoid', el => { const v = el.dataset.v; gen.avoid = gen.avoid.includes(v) ? gen.avoid.filter(x => x !== v) : [...gen.avoid, v]; go(); });
on('customMin', el => { gen.custom = el.value; });
on('genCool', el => { gen.cooldown = el.checked; });
on('goLimits', () => { go('profile'); setTimeout(() => $('#limits')?.scrollIntoView(), 80); });
export const musclesName = ms => ms.map(m => MUSCLE_LABEL[m] || m).join(' & '); // stored in English, shown by TN()
on('justPlan', () => { wf.generate({ minutes: genMinutes(), category: 'ai', excludeEquip: avoidList(), cooldownOn: gen.cooldown ?? undefined }); go('plan'); });
on('genGo', () => {
  if (gen.category === 'custom' && !gen.muscles.length) { toast(T('Pick at least one muscle, or use Just plan my workout')); return; }
  const plan = wf.generate({ minutes: genMinutes(), category: gen.category, muscles: gen.category === 'custom' ? gen.muscles : [], excludeEquip: avoidList(), cooldownOn: gen.cooldown ?? undefined });
  if (gen.category === 'custom') { plan.name = musclesName(gen.muscles); wf.setDraft(plan); }
  go('plan');
});
// Tap on body map regions (generator only)
document.addEventListener('click', e => {
  const r = e.target.closest('.tapmap [data-m]'); if (!r) return;
  const m = r.dataset.m;
  const pick = { upper_chest: 'upper_chest', adductors: 'glutes' }[m] || m;
  gen.muscles = gen.muscles.includes(pick) ? gen.muscles.filter(x => x !== pick) : [...gen.muscles, pick];
  gen.category = 'custom'; go();
});

export function gymPicker() {
  const s = S();
  modal(`<h2>${T('Gym')}</h2><div class="stack-list">${s.gyms.map(g => `<button class="rowlink${g.id === s.profile.activeGymId ? ' on' : ''}" data-a="setGym" data-id="${g.id}"><div><b>${esc(TN(g.name))}</b><p class="mute small">${T('{0} items', g.equipment.length + g.custom.length)}</p></div><span>${g.id === s.profile.activeGymId ? '✓' : ''}</span></button>`).join('')}</div><a class="btn ghost full" href="#profile" data-a="closeModal">${T('My gyms')} →</a>`);
}
on('setGym', el => { store.update(st => { st.profile.activeGymId = el.dataset.id; }); closeModal(); toast(gymName()); go(); });

// ---------- plan editor ----------
function planOf(mode) { return mode === 'active' ? S().active : S().draft; }
function savePlan(mode, fn) {
  if (mode === 'active') wf.mutateActive(a => { fn(a); wf.recalc(a); });
  else store.update(st => { if (st.draft) { fn(st.draft); wf.recalc(st.draft); } });
}

export function renderPlan() {
  const p = S().draft;
  if (!p) return `${tabs('plan')}<section class="card empty-state"><h2>${T('No plan yet')}</h2><p class="mute">${T('Generate a workout to see it here.')}</p><a class="btn" href="#workout">${T('Generate workout')}</a></section>`;
  const est = p.estimate || wf.recalc(p).estimate;
  const s = S();
  const cal = wf.calories(p, { weightKg: s.profile.weight });
  const over = est.totalMin > p.minutes * 1.05;
  return `${tabs('plan')}
  <section class="card plan-head">
    <input class="title-in" value="${esc(TN(p.name))}" data-c="planName" aria-label="${T('Name')}">
    <div class="kpis"><div><b class="${over ? 'warn' : ''}">${Math.round(est.totalMin)}</b><span>${T('min')} / ${p.minutes}</span></div><div><b>${p.exercises.filter(i => !i.skipped).length}</b><span>${T('Exercises')}</span></div><div><b>${p.exercises.reduce((a, i) => a + (i.skipped ? 0 : i.sets.filter(x => x.type !== 'warmup').length), 0)}</b><span>${T('sets')}</span></div><div><b>~${Math.round(cal.total)}</b><span>${T('kcal')}*</span></div></div>
    <p class="mute small">${T('Warm-up')} ${Math.round(est.warmMin)}' · ${T('Working')} ${Math.round(est.workMin)}' · ${T('Rest')} ${Math.round(est.restMin)}' · ${T('transitions')} ${Math.round(est.transMin)}'${p.cooldownOn ? ` · ${T('Cooldown')} ${Math.round(est.coolMin)}'` : ''}</p>
    <p class="mute small">${p.muscles.map(ML).join(' · ')} · ${esc(gymName())}</p>
    ${(p.notes || []).map(n => `<p class="note">${esc(T(n))}</p>`).join('')}
    ${p.protect?.injuries.some(k => !S().profile.injuries.includes(k)) ? `<p class="note">🛡 ${T('Protected in this workout only: {0}.', p.protect.injuries.filter(k => !S().profile.injuries.includes(k)).map(k => T(LIMITS[k].label)).join(', '))}</p>` : ''}
    ${blockedIn(p).length ? `<div class="note warnnote"><p>⚠ ${T('{0} exercises in this plan use a body part you limited.', blockedIn(p).length)}</p><button class="btn small" data-a="swapLimited">${T('Swap or remove them')}</button></div>` : ''}
    ${shortNote(p, est)}
    <button class="btn big full" data-a="startDraft" ${p.exercises.some(i => !i.skipped) ? '' : 'disabled'}>▶ ${T('Start workout')}</button>
  </section>
  <section class="card"><h3>${T('Warm-up')} · ${p.warmup.minutes} ${T('min')}</h3><ul class="dots">${p.warmup.items.map(i => `<li>${esc(T(i))}</li>`).join('')}</ul></section>
  ${planList(p, 'draft')}
  <section class="card"><label class="switch"><input type="checkbox" data-c="planCool" ${p.cooldownOn ? 'checked' : ''}> ${T('Cooldown')} · ${p.cooldown.minutes} ${T('min')}</label>${p.cooldownOn ? `<ul class="dots">${p.cooldown.items.map(i => `<li>${esc(T(i))}</li>`).join('')}</ul>` : ''}</section>
  <div class="row wrap"><button class="btn ghost" data-a="addEx" data-mode="draft">+ ${T('Add exercise')}</button><button class="btn ghost" data-a="saveTpl">${T('Save as template')}</button><button class="btn ghost" data-a="regen">↻ ${T('Regenerate')}</button></div>
  <p class="mute small">* ${T('Calories are estimates.')}</p>`;
}

// The plan is clearly shorter than asked: say why and offer extras, without filling time with repeats.
const WHY_SHORT = {
  volume: 'More sets of the same muscles would mostly add fatigue, so the plan stops here.', limits: 'Your limitations leave fewer suitable exercises.',
  equipment: 'This gym has fewer different exercises for these muscles.', recovery: 'Some of these muscles still look tired, so they get fewer sets.', programme: 'Your programme has a fixed number of exercises.',
};
function shortNote(p, est) {
  const gap = p.minutes - est.totalMin; if (!p.shortfall || p.shortfall.accepted || gap <= Math.max(1.5, p.minutes * 0.05)) return '';
  const x = extrasFor(p, wf.planCtx(p));
  return `<div class="note short"><p><b>${T('About {0} min instead of {1}.', Math.round(est.totalMin), p.minutes)}</b> ${p.shortfall.reasons.map(k => T(WHY_SHORT[k])).join(' ')}</p><div class="row wrap">
    ${x.cardio ? `<button class="btn small" data-a="extra" data-k="cardio">+ ${T('{0} min easy cardio', x.cardio)}</button>` : ''}${x.mobility ? `<button class="btn small" data-a="extra" data-k="mobility">+ ${T('{0} min mobility', x.mobility)}</button>` : ''}${x.accessory ? `<button class="btn small" data-a="extra" data-k="accessory">+ ${esc(x.accessory.name)}</button>` : ''}
    <button class="btn small ghost" data-a="extraOk">${T('Keep it short')}</button></div></div>`;
}
on('extra', el => { if (!wf.addExtraTo(el.dataset.k)) toast(T('No suitable exercise for this gym')); go(); });
on('extraOk', () => { store.update(st => { if (st.draft?.shortfall) st.draft.shortfall.accepted = true; }); go(); });

const blockedIn = p => { const s = S(), bad = limitedIds(wf.profileFor(p), s.customExercises); return p.exercises.filter(i => !i.skipped && bad.has(i.exId)); };
// Old plans, templates and repeated workouts can predate a limitation.
on('swapLimited', () => {
  const cur = S().draft;
  if (cur.prog) { wf.programme(cur.prog, cur.exact ? cur.minutes : cur.version, cur.protect, cur.exact); toast(T('Plan updated')); return go(); } // rebuilt as a balanced session
  savePlan('draft', p => { for (const it of blockedIn(p)) {
    const alt = alternatives(it.exId, 'preference', wf.planCtx(p), 40).find(a => !p.exercises.some(x => x !== it && fam(ex(x.exId)) === fam(a.ex)));
    if (alt) replaceInPlan(p, it.uid, alt.ex.id, wf.planCtx(p)); else p.exercises = p.exercises.filter(x => x.uid !== it.uid);
  } wf.refreshWarmup(p); });
  toast(T('Plan updated')); go();
});

export function planList(p, mode) {
  return `<ol class="plan" data-mode="${mode}">${p.exercises.map((it, i) => planCard(it, i, p, mode)).join('')}</ol>`;
}

function setSummary(it) {
  const work = it.sets.filter(s => s.type !== 'warmup');
  const e = ex(it.exId);
  const w = work[0]?.weight;
  const unit = e?.load === 'cardio' ? ' ' + T('min') : e?.load === 'time' ? ' ' + T('sec') : '';
  const wl = e?.load === 'abw' ? `${T('assist')} ${W(w)}` : e?.load === 'wbw' ? (+w ? `+${W(w)}` : T('bodyweight')) : (w !== '' && w != null && e?.load !== 'bw' && e?.load !== 'band') ? W(w) : (e?.load === 'band' ? T('band') : e?.load === 'bw' ? T('bodyweight') : '');
  return `${work.length} × ${it.repMin === it.repMax ? it.repMin : it.repMin + '–' + it.repMax}${unit}${wl ? ' · ' + wl : ''}`;
}

// The app has never seen this person do the exercise, so its weight is a careful guess.
export const isGuess = it => it.rec?.action === 'new' && !it.sets.some(s => s.done && s.type !== 'warmup') && it.sets.some(s => s.type !== 'warmup' && +s.weight > 0);

export function planCard(it, i, p, mode) {
  const e = ex(it.exId); if (!e) return '';
  const est = p.estimate?.perItem?.[it.uid];
  const isOpen = open.has(it.uid);
  const ssIdx = it.supersetId ? p.exercises.filter(x => x.supersetId).findIndex(x => x.supersetId === it.supersetId) : -1;
  const rec = it.rec || {};
  const done = it.sets.filter(s => s.done).length;
  return `<li class="pcard${it.skipped ? ' skipped' : ''}${it.supersetId ? ' ss' : ''}" data-uid="${it.uid}">
    <div class="pc-top">
      <button class="handle" aria-label="${T('Drag to reorder')}" data-drag="${it.uid}">⋮⋮</button>
      <button class="thumbbtn" data-a="info" data-id="${e.id}" aria-label="${T('How to do it')}: ${esc(e.name)}">${thumb(e.id)}</button>
      <button class="pc-main" data-a="toggleCard" data-uid="${it.uid}">
        <b>${esc(e.name)}</b>${plainLine(e)}
        <span class="mute small">${e.primary.map(ML).join(', ')}${e.secondary.length ? ' · ' + e.secondary.slice(0, 3).map(ML).join(', ') : ''}</span>
        <span class="pc-sum">${setSummary(it)} · ${T('Rest')} ${it.rest} ${T('sec')}${est ? ` · ~${Math.round(est / 60)}'` : ''}${mode === 'active' ? ` · ${done}/${it.sets.length}` : ''}</span>
        <span class="tags">${S().exNotes[it.exId] ? `<i class="tag">📌 ${esc(S().exNotes[it.exId])}</i>` : ''}${limitedIds(wf.profileFor(p), S().customExercises).has(it.exId) ? `<i class="tag warn">⚠ ${T('Not advised with your limitation')}</i>` : ''}${it.supersetId ? `<i class="tag">${T('Superset')}</i>` : ''}${it.dropSet ? `<i class="tag">${T('Drop set')}</i>` : ''}${it.skipped ? `<i class="tag">${T('Skip')}</i>` : ''}${rec.action === 'increase' && rec.suggestedWeight ? '<i class="tag lime">↑</i>' : ''}${isGuess(it) ? `<i class="tag">≈ ${T('Estimated weight')}</i>` : ''}${e.mech === 'c' ? `<i class="tag dim">${T('compound')}</i>` : ''}</span>
      </button>
      <div class="updown"><button data-a="move" data-uid="${it.uid}" data-d="-1" data-mode="${mode}" aria-label="${T('Move up')}">▲</button><button data-a="move" data-uid="${it.uid}" data-d="1" data-mode="${mode}" aria-label="${T('Move down')}">▼</button></div>
    </div>
    ${isOpen ? `<div class="pc-body">
      <details ${mode === 'draft' ? 'open' : ''}><summary>${T('Why this exercise')}</summary><ul class="dots">${(it.reason || []).map(r => `<li>${esc(T(r))}</li>`).join('')}<li>${T('Intensity')}: RPE ${it.rpe?.join('–') || '7–8'}</li></ul>
      ${progressCard(it.exId, it)}
      ${rec.suggestedWeight ? `<button class="btn small" data-a="acceptW" data-uid="${it.uid}" data-mode="${mode}">${T('Accept')} ${W(rec.suggestedWeight)}</button>` : ''}</details>
      <table class="sets-t"><thead><tr><th>#</th><th>${T('Type')}</th><th>${T('Weight')}</th><th>${T('Target')}</th><th></th></tr></thead><tbody>
      ${it.sets.map((s, k) => `<tr class="${s.done ? 'done' : ''}"><td>${k + 1}</td><td><select data-c="setType" data-uid="${it.uid}" data-k="${k}" data-mode="${mode}" ${s.done ? 'disabled' : ''}>${SET_TYPES.map(([t, l]) => `<option value="${t}" ${s.type === t ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></td>
        <td><input type="number" inputmode="decimal" step="any" value="${wNum(s.weight)}" data-c="setW" data-uid="${it.uid}" data-k="${k}" data-mode="${mode}" ${s.done ? 'disabled' : ''} aria-label="${T('Weight')}"></td>
        <td><input type="number" inputmode="numeric" value="${esc(s.targetReps)}" data-c="setR" data-uid="${it.uid}" data-k="${k}" data-mode="${mode}" ${s.done ? 'disabled' : ''} aria-label="${T('Target')}"></td>
        <td>${s.done ? '✓' : `<button class="mini" data-a="delSet" data-uid="${it.uid}" data-k="${k}" data-mode="${mode}" aria-label="${T('Remove set')}">−</button>`}</td></tr>`).join('')}
      </tbody></table>
      <div class="row wrap"><button class="btn small ghost" data-a="addSet" data-uid="${it.uid}" data-mode="${mode}">+ ${T('Add set')}</button>
        <label class="inline">${T('Rest')} <input type="number" inputmode="numeric" step="15" value="${it.rest}" data-c="setRest" data-uid="${it.uid}" data-mode="${mode}"> ${T('sec')}</label></div>
      <div class="row wrap actions">
        <button class="btn small" data-a="replace" data-uid="${it.uid}" data-mode="${mode}">⇄ ${T('Replace')}</button>
        <button class="btn small ghost" data-a="skip" data-uid="${it.uid}" data-mode="${mode}">${it.skipped ? T('Unskip') : T('Skip')}</button>
        <button class="btn small ghost" data-a="superset" data-uid="${it.uid}" data-mode="${mode}">${it.supersetId ? T('Unlink superset') : T('Superset with next')}</button>
        <button class="btn small ghost${it.dropSet ? ' on' : ''}" data-a="dropset" data-uid="${it.uid}" data-mode="${mode}">${T('Drop set')}${it.dropSet ? ' ✓' : ''}</button>
        ${canLoad(e) ? `<button class="btn small ghost" data-a="plates" data-uid="${it.uid}" data-mode="${mode}">${T('Plates & warm-up')}</button>` : ''}
        <button class="btn small ghost" data-a="info" data-id="${e.id}">${T('How to do it')}</button>
        ${done ? '' : `<button class="btn small danger" data-a="removeEx" data-uid="${it.uid}" data-mode="${mode}">${T('Remove')}</button>`}
      </div></div>` : ''}
  </li>`;
}

const item = (p, u) => p.exercises.find(i => i.uid === u);
const byHand = it => { it.manual = true; return it; }; // time adjustments change these last
on('toggleCard', el => { const u = el.dataset.uid; open.has(u) ? open.delete(u) : open.add(u); go(); });
on('planName', el => store.update(st => { if (st.draft) st.draft.name = el.value; }, { silent: true }));
on('planCool', el => { savePlan('draft', p => { p.cooldownOn = el.checked; }); go(); });
on('move', el => { savePlan(el.dataset.mode, p => { const i = p.exercises.findIndex(x => x.uid === el.dataset.uid), j = i + +el.dataset.d; if (j < 0 || j >= p.exercises.length) return; const [x] = p.exercises.splice(i, 1); p.exercises.splice(j, 0, x); }); go(); });
on('setType', el => { savePlan(el.dataset.mode, p => { byHand(item(p, el.dataset.uid)).sets[+el.dataset.k].type = el.value; }); go(); });
on('setW', el => { savePlan(el.dataset.mode, p => { const it = byHand(item(p, el.dataset.uid)); const k = +el.dataset.k; const v = el.value === '' ? '' : Math.round(fromDisplay(+el.value, S().settings.units) * 100) / 100; const old = it.sets[k].weight; it.sets.forEach((s, j) => { if (j === k || (j > k && !s.done && s.type === it.sets[k].type && s.weight === old)) { s.weight = v; delete s.typed?.w; } }); }); go(); });
on('setR', el => { savePlan(el.dataset.mode, p => { byHand(item(p, el.dataset.uid)).sets[+el.dataset.k].targetReps = Math.max(0, Math.min(999, +el.value)) || ''; }); go(); });
on('setRest', el => { savePlan(el.dataset.mode, p => { const it = byHand(item(p, el.dataset.uid)); it.rest = it.restBase = Math.max(0, Math.min(900, +el.value || 0)); }); go(); });
on('addSet', el => { savePlan(el.dataset.mode, p => { const it = byHand(item(p, el.dataset.uid)); if (it.skipped) it.skipped = false; const last = it.sets.filter(s => s.type !== 'drop').at(-1) || it.sets.at(-1); it.sets.push(mkSet(it.sets.length + 1, last?.weight ?? '', last?.targetReps || it.repMax)); }); go(); });
on('delSet', el => { savePlan(el.dataset.mode, p => { const it = byHand(item(p, el.dataset.uid)), k = +el.dataset.k; if (it.sets.length > 1 && !it.sets[k]?.done) { it.sets.splice(k, 1); if (p.startedAt) it.removedSets = (it.removedSets || 0) + 1; } it.sets.forEach((s, j) => s.n = j + 1); }); go(); });
on('skip', el => { savePlan(el.dataset.mode, p => { const it = item(p, el.dataset.uid); it.skipped = !it.skipped; delete it.cutAll; }); go(); });
on('dropset', el => { savePlan(el.dataset.mode, p => { const it = item(p, el.dataset.uid); it.dropSet = !it.dropSet; }); go(); });
on('superset', el => {
  savePlan(el.dataset.mode, p => {
    const i = p.exercises.findIndex(x => x.uid === el.dataset.uid); const it = p.exercises[i];
    if (it.supersetId) { const id = it.supersetId; p.exercises.forEach(x => { if (x.supersetId === id) x.supersetId = null; }); return; }
    const nx = p.exercises[i + 1]; if (!nx) { toast(T('Add another exercise after this one first')); return; }
    if (nx.supersetId) p.exercises.forEach(x => { if (x.supersetId === nx.supersetId) x.supersetId = null; });
    const id = uid('ss'); it.supersetId = id; nx.supersetId = id;
  }); go();
});
on('removeEx', el => {
  const mode = el.dataset.mode; const before = deepClone(planOf(mode));
  savePlan(mode, p => { p.exercises = p.exercises.filter(x => x.uid !== el.dataset.uid); if (mode === 'active') p.cur = Math.min(p.cur, p.exercises.length - 1); });
  lastUndo = { mode, plan: before }; toast(T('Remove') + ' ✓', { a: 'undoPlan', label: T('Undo') }); go();
});
let lastUndo = null;
on('undoPlan', () => { if (!lastUndo) return; const { mode, plan } = lastUndo; if (mode === 'active') wf.mutateActive(a => { plan.exercises.forEach((x, i) => { if (!a.exercises.some(y => y.uid === x.uid)) a.exercises.splice(i, 0, x); }); }); /* sets done in the meantime stay */ else wf.setDraft(plan); lastUndo = null; go(); });
on('acceptW', el => { savePlan(el.dataset.mode, p => { const it = item(p, el.dataset.uid); const w = it.rec.suggestedWeight; it.sets.forEach(s => { if (!s.done && s.type !== 'warmup') { s.weight = w; if (w > (+it.rec.weight || 0)) s.targetReps = it.repMin; delete s.typed?.w; } }); it.rec = { ...it.rec, suggestedWeight: null, targets: it.sets.filter(s => s.type !== 'warmup').map(s => ({ weight: s.weight, reps: s.targetReps })), reason: `Weight set to ${w} kg. Aim for ${it.repMin}+ reps.` }; }); go(); });
on('info', el => openExercise(el.dataset.id));
on('startDraft', () => begin(() => S().draft));
on('regen', () => { const p = S().draft; if (p.prog) wf.programme(p.prog, p.exact ? p.minutes : p.version, p.protect, p.exact); else wf.generate({ protect: p.protect, excludeEquip: p.avoid, minutes: p.minutes, category: p.category, muscles: p.category === 'custom' || p.category === 'ai' ? p.muscles : [], cooldownOn: p.cooldownOn, seed: Date.now() }); go(); });
on('saveTpl', () => { const p = deepClone(S().draft); store.update(st => { delete p.protect; st.templates.unshift({ ...p, id: uid('tpl'), savedAt: Date.now() }); }); toast(T('Template saved')); });

// Drag & drop reordering with pointer events (works with touch and mouse).
let drag = null;
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-drag]'); if (!h) return;
  const li = h.closest('.pcard'), list = li.parentElement;
  drag = { uid: h.dataset.drag, li, list, mode: list.dataset.mode, startY: e.clientY };
  li.classList.add('dragging'); h.setPointerCapture?.(e.pointerId); e.preventDefault();
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  drag.li.style.transform = `translateY(${e.clientY - drag.startY}px)`;
  const sibs = $$('.pcard', drag.list).filter(x => x !== drag.li);
  sibs.forEach(s => s.classList.remove('drop-before', 'drop-after'));
  const tgt = sibs.find(s => { const r = s.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
  drag.target = tgt ? tgt.dataset.uid : null;
  if (tgt) tgt.classList.add('drop-before'); else sibs[sibs.length - 1]?.classList.add('drop-after');
});
// The browser took the touch over (a call, a system gesture): put the card back.
document.addEventListener('pointercancel', () => { if (drag) { drag = null; go(); } });
document.addEventListener('pointerup', () => {
  if (!drag) return;
  const d = drag; drag = null;
  savePlan(d.mode, p => { const i = p.exercises.findIndex(x => x.uid === d.uid); const [x] = p.exercises.splice(i, 1); const j = d.target ? p.exercises.findIndex(y => y.uid === d.target) : p.exercises.length; p.exercises.splice(j, 0, x); if (d.mode === 'active') p.cur = p.exercises.findIndex(y => y.sets.some(s => !s.done) && !y.skipped); });
  go();
});

// ---------- replace flow ----------
const REASONS = [['occupied', 'Machine currently occupied'], ['equipment', 'Equipment unavailable'], ['too_hard', 'Exercise too difficult'], ['too_easy', 'Exercise too easy'], ['discomfort', 'Discomfort or pain'], ['preference', 'Personal preference'], ['variation', 'Want another variation']];
const LASTING = ['too_hard', 'too_easy', 'discomfort', 'preference', 'variation']; // about the exercise, not about today's gym
let rep = null;
export function openReplace(uidv, mode, reason = null) {
  const p = planOf(mode); const it = item(p, uidv); if (!it) return;
  rep = { uid: uidv, mode, reason, remember: rep?.remember ?? false };
  const e = ex(it.exId);
  const alts = reason ? alternatives(it.exId, reason, wf.planCtx(p)) : [];
  modal(`<h2>${T('Replace exercise')}</h2><p class="mute">${esc(e.name)}</p>${plainLine(e)}
    <p class="lbl">${T('Why are you replacing it?')}</p>
    ${chips(REASONS.map(([k, l]) => [k, T(l)]), { name: 'reason', selected: reason, action: 'repReason' })}
    ${reason ? `<p class="lbl">${T('Suggested alternatives')}</p>${alts.length ? `<div class="stack-list">${alts.map(a => `<button class="rowlink" data-a="repPick" data-id="${a.ex.id}">${thumb(a.ex.id)}<div><b>${esc(a.ex.name)}</b>${plainLine(a.ex)}<p class="mute small">${esc(a.note.split(' · ').map(x => T(x)).join(' · '))} · ${a.ex.primary.map(ML).join(', ')}</p></div><span>›</span></button>`).join('')}</div>` : `<p class="mute">${T("No suitable alternative with this gym's equipment.")}</p>`}
    ${LASTING.includes(reason) ? `<label class="switch"><input type="checkbox" data-c="repRemember" ${rep.remember ? 'checked' : ''}> ${T('Remember my preference')}</label>`
      : `<p class="mute small">${T(reason === 'equipment' ? 'It is left out for the rest of this workout only. Your gym list does not change.' : 'Only this exercise changes. The machine can still be picked later.')}</p>`}
    ${reason === 'discomfort' ? `<p class="note">${T('Stop this exercise if it hurts. Do not train through pain.')} <a href="#profile" data-a="goLimits">${T('Protect a body part')}</a></p>` : ''}` : ''}`);
}
on('replace', el => openReplace(el.dataset.uid, el.dataset.mode));
on('repReason', el => openReplace(rep.uid, rep.mode, el.dataset.v));
on('repRemember', el => { rep.remember = el.checked; });
let moreMode = 'draft';
on('swapMissing', () => { let n = 0; const f = x => { n = wf.swapUnavailable(x); }; if (moreMode === 'active') wf.mutateActive(f); else store.update(st => { if (st.draft) f(st.draft); }); toast(T('{0} exercises swapped', n)); go(); });
on('repPick', el => {
  const { uid: u, mode, remember, reason } = rep;
  const old = item(planOf(mode), u); if (!old) return closeModal();
  const keep = remember && LASTING.includes(reason);
  if (reason === 'equipment') (mode === 'active' ? wf.mutateActive : f => store.update(st => f(st.draft)))(x => wf.markUnavailable(x, old.exId));
  if (mode === 'active') wf.replaceActive(u, el.dataset.id, keep, reason);
  else { store.update(st => { replaceInPlan(st.draft, u, el.dataset.id, wf.planCtx(st.draft)); }); if (keep) wf.rememberPref(old.exId, el.dataset.id, reason); }
  const more = reason === 'equipment' ? wf.usesUnavailable(planOf(mode)).length : 0; moreMode = mode;
  closeModal(); if (more) toast(T('{0} more exercises need it', more), { a: 'swapMissing', label: T('Swap them') }); else toast(`${old.name} → ${ex(el.dataset.id).name}`); go();
});

// ---------- add exercise ----------
let addMode = 'draft', addQ = '';
export function openAdd(mode) {
  addMode = mode;
  modal(`<h2>${T('Add exercise')}</h2><input type="search" id="addQ" aria-label="${T('Search exercises')}" placeholder="${T('Search exercises')}" value="${esc(addQ)}" data-i="addSearch" autocomplete="off"><div class="stack-list" id="addList">${addResults()}</div>`, { wide: true });
  setTimeout(() => $('#addQ')?.focus(), 50);
}
function addResults() {
  const s = S(); const eq = gymEquipSet(store.activeGym()); const q = addQ.toLowerCase();
  const bad = limitedIds(wf.profileFor(planOf(addMode)), s.customExercises);
  return allExercises(s.customExercises).filter(e => canDo(e, eq) && (!q || e.name.toLowerCase().includes(q) || plain(e).toLowerCase().includes(q) || e.primary.some(m => m.includes(q) || ML(m).toLowerCase().includes(q)))).slice(0, 40)
    .map(e => `<button class="rowlink" data-a="addPick" data-id="${e.id}">${thumb(e.id)}<div><b>${esc(e.name)}</b>${plainLine(e)}<p class="mute small">${e.primary.map(ML).join(', ')}${bad.has(e.id) ? ` · <span class="warn">⚠ ${T('Not advised with your limitation')}</span>` : ''}</p></div><span>+</span></button>`).join('') || `<p class="mute">${T('No matches')}</p>`;
}
on('addEx', el => openAdd(el.dataset.mode));
on('addSearch', el => { addQ = el.value; $('#addList').innerHTML = addResults(); });
on('addPick', el => {
  const e = ex(el.dataset.id);
  const add = p => { const it = buildItem(e, S().profile, S().history, p.minutes <= 30, ['Added by you'], e.primary[0]); byHand(it); p.exercises.push(it); };
  if (addMode === 'active') wf.mutateActive(a => { add(a); wf.recalc(a); });
  else if (S().draft) savePlan('draft', add);
  else { const plan = { id: uid('plan'), name: 'Custom Workout', category: 'custom', muscles: [...e.primary], minutes: 45, createdAt: Date.now(), warmup: { minutes: 5, items: ['5 min light cardio and dynamic mobility'] }, cooldown: { minutes: 4, items: ['Light stretching'] }, cooldownOn: false, exercises: [], notes: [] }; add(plan); wf.setDraft(plan); }
  closeModal(); toast(`${e.name} +`); go();
});

// ---------- week ----------
let wk = { days: null, split: null, preview: null };
export function renderWeek() {
  wf.syncWeekPlan();
  const s = S(), syncNotes = wf.weekNotes;
  const freqDays = { '2': 2, '3': 3, '4': 4, '4-5': 4, '5': 5, '6': 6 }[s.profile.freq] || 4;
  const days = wk.days || freqDays;
  const split = wk.split || recommendedSplit(days);
  const plan = S().weekPlan;
  const today = localDate();
  const list = (pl, editable) => `<ul class="wlist">${pl.sessions.map(x => `<li class="${x.status}${x.date === today ? ' today' : ''}"><div><b>${esc(dateLabel(parseLocalDate(x.date)))}</b><span>${esc(T(sessionName(x)))}${x.moved ? ' · ' + T('moved') : ''}</span></div><span class="st">${T(x.status)}</span>${editable && x.status === 'planned' && x.date === today ? `<button class="btn small" data-a="weekStart" data-cat="${x.category}" data-prog="${x.prog || ''}">${T('Start')}</button>` : ''}</li>`).join('')}</ul>`;
  return `${tabs('week')}
  <section class="card"><h3>${T('Generate week')}</h3>
    <p class="lbl">${T('Training days')}</p>${chips([2, 3, 4, 5, 6].map(d => [d, d + '×']), { name: 'days', selected: days, action: 'wkPick' })}
    <p class="lbl">${T('Split')}</p>${chips(Object.entries(SPLITS).filter(([k]) => k !== 'custom' && k !== 'programme').map(([k, v]) => [k, T(v.name)]), { name: 'split', selected: split, action: 'wkPick' })}
    <button class="btn full" data-a="wkGen">${T('Generate week')}</button>
    ${wk.preview ? `<div class="preview"><p class="lbl">${T('Preview')} · ${esc(T(SPLITS[wk.preview.split].name))}</p>${list(wk.preview, false)}${wk.preview.warnings.map(w => `<p class="note">${esc(T(w))}</p>`).join('')}<div class="row"><button class="btn" data-a="wkSave">${T('Confirm')}</button><button class="btn ghost" data-a="wkCancel">${T('Cancel')}</button></div></div>` : ''}
  </section>
  ${plan ? `<section class="card"><div class="hd"><h3>${T('This week')} · ${esc(T(planName(plan)))}</h3><button class="btn small ghost" data-a="wkClear">${T('Delete')}</button></div>${syncNotes.map(n => `<p class="note">${esc(T(n))}</p>`).join('')}${list(plan, true)}<p class="mute small">${T('This plan repeats every week until you change it.')}</p></section>` : ''}`;
}
on('wkPick', el => { wk[el.dataset.name] = el.dataset.name === 'days' ? +el.dataset.v : el.dataset.v; if (el.dataset.name === 'days') wk.split = null; go(); });
on('wkGen', () => { const s = S(); const days = wk.days || ({ '2': 2, '3': 3, '4': 4, '4-5': 4, '5': 5, '6': 6 }[s.profile.freq] || 4); wk.preview = generateWeek({ split: wk.split || recommendedSplit(days), days }); go(); });
on('wkSave', () => { store.update(st => { st.weekPlan = wk.preview; }); wk.preview = null; toast(T('Saved')); go(); });
on('wkCancel', () => { wk.preview = null; go(); });
on('wkClear', () => { const w = S().weekPlan; store.update(st => { st.weekPlan = null; }); go(); removed(T('Weekly plan deleted'), () => store.update(st => { st.weekPlan ||= w; })); });
on('weekStart', el => { if (el.dataset.prog) wf.programme(el.dataset.prog, S().profile.sessionMin || 45); else wf.generate({ minutes: S().profile.sessionMin || 45, category: el.dataset.cat }); go('plan'); });
export function setWeekPreview(p) { wk.preview = p; }

// ---------- the ready-made programmes ----------
let shown = null; // the programme that is open; otherwise the one being followed
const cur = () => shown || followedId(S().weekPlan) || DEFAULT_PROGRAMME;
const perWeek = p => T('{0} days a week', p.order.length);
export function renderProgrammes() {
  wf.syncWeekPlan();
  const s = S(), mine = followedId(s.weekPlan), best = suggestProgramme(s.profile, store.activeGym());
  const ids = Object.keys(PROGRAMMES), first = [mine, best].filter(Boolean);
  const row = id => { const p = PROGRAMMES[id];
    return `<button class="rowlink${id === mine ? ' on' : ''}" data-a="progView" data-id="${id}"><div><b>${esc(T(p.name))}</b><p class="small">${perWeek(p)} · ${T(p.level)}</p><p class="mute small">${esc(T(p.about))}</p>${id === mine || id === best || p.goal ? `<span class="tags">${p.goal ? `<i class="tag">${T(p.goal)}</i>` : ''}${id === mine ? `<i class="tag accent">✓ ${T('Your programme')}</i>` : ''}${id === best ? `<i class="tag accent">${T('Suggested for you')}</i>` : ''}</span>` : ''}</div><span>›</span></button>`; };
  return `${tabs('programme')}
  <section class="card"><h2>${T('Ready-made programmes')}</h2><p class="mute">${T('Pick one and the app tells you what to do each day. Exercises adapt to your gym and your limitations.')}</p>
    <div class="stack-list">${[...new Set([...first, ...ids])].map(row).join('')}</div>
    <p class="mute small">${T('The suggestion looks at your training days, goal and the equipment at {0}.', esc(gymName()))}</p></section>`;
}
on('progView', el => { shown = el.dataset.id; go('programme'); });

export function renderProgramme() {
  wf.syncWeekPlan();
  const s = S(), id = cur(), P = PROGRAMMES[id], wkN = programmeWeek(s.history, Date.now(), id), following = followedId(s.weekPlan) === id;
  const hasExtra = following && s.weekPlan.pattern?.some(p => p.prog === 'extra');
  const bad = limitedIds(s.profile, s.customExercises);
  const dayName = d => new Date(2024, 0, 1 + d).toLocaleDateString(locale(), { weekday: 'long' });
  const line = (i, long) => `<li class="${bad.has(i.id) ? 'mute' : ''}"><button class="exline" data-a="info" data-id="${i.id}">${thumb(i.id)}<span><b>${esc(ex(i.id).name)}</b>${plainLine(ex(i.id))}<br>${i.id === 'bike' ? `10 ${T('min')}` : `${i.sets} × ${i.repMin === i.repMax ? i.repMin : i.repMin + '–' + i.repMax}${ex(i.id).load === 'time' ? ' ' + T('sec') : ''}`}${i.ss ? ` · ${T('Superset')}` : ''}${long ? ` <i class="tag">60 ${T('min')}</i>` : ''}${bad.has(i.id) ? ` · ${T('left out: limitation')}` : ''}</span></button></li>`;
  return `${tabs('programme')}
  <a class="btn small ghost allprog" href="#programmes">‹ ${T('All programmes')}</a>
  <section class="card"><h2>${T(P.name)}</h2><p class="mute">${esc(T(P.about))}</p><p class="mute small">${perWeek(P)} · ${T(P.level)} · ${T('30 and 60 minute versions')} · ${T('Week {0}', wkN)}</p>
    ${wkN <= 2 ? `<p class="note">${T('Weeks 1 and 2 use 2 easy sets per exercise. The full sets below start in week 3.')}</p>` : ''}
    ${following ? `<p class="note">✓ ${T('This is your weekly plan. It repeats every week.')}</p>${P.days.extra ? `<label class="switch"><input type="checkbox" data-c="progExtra" ${hasExtra ? 'checked' : ''}> ${T('Include the optional Saturday')}</label>` : ''}<button class="btn small ghost" data-a="progStop">${T('Stop following')}</button>`
      : `<button class="btn full" data-a="progFollow">${T('Use as my weekly plan')}</button>`}</section>
  ${P.why ? `<section class="card"><h3>${T('Why this works')}</h3><ul class="dots">${P.why.map(x => `<li>${esc(T(x))}</li>`).join('')}</ul></section>` : ''}
  ${Object.entries(P.days).map(([k, d]) => `<section class="card"><div class="hd"><h3>${esc(T(d.name))}</h3><span class="mute small">${dayName(d.weekday)}${d.optional ? ' · ' + T('optional') : ''}</span></div>
    <ul class="exlines">${d.short.map(i => line(i)).join('')}${d.long.map(i => line(i, true)).join('')}${d.cardio ? `<li><button class="exline" data-a="info" data-id="bike">${thumb('bike')}<span><b>${T('Easy cardio')}</b><br>${d.cardio.join(' / ')} ${T('min')} · ${T('you can still talk')}</span></button></li>` : ''}</ul>${progButtons(k)}</section>`).join('')}`;
}
on('progFollow', () => {
  if (!S().weekPlan) return follow();
  modal(`<h2>${T('Replace your weekly plan?')}</h2><p class="mute">${T('Your current weekly plan ({0}) will be replaced. Your workout history stays.', T(planName(S().weekPlan)))}</p><div class="row"><button class="btn" data-a="progFollowGo">${T('Replace')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>`);
});
function follow(extra = false) { store.update(st => { st.weekPlan = programmeWeekPlan(extra, undefined, st.history, cur()); }); wf.syncWeekPlan(); closeModal(); toast(T('Saved')); go(); }
on('progFollowGo', () => follow());
on('progExtra', el => follow(el.checked));
on('progStop', () => { shown = cur(); store.update(st => { st.weekPlan = null; }); go(); });

// ---------- templates ----------
export function renderTemplates() {
  const t = S().templates;
  return `${tabs('templates')}<section class="card">${t.length ? `<ul class="tlist">${t.map(x => `<li><div><b>${esc(TN(x.name))}</b><p class="mute small">${x.exercises.length} ${T('Exercises')} · ${x.minutes} ${T('min')} · ${esc(dateLabel(x.savedAt))}</p></div><div class="row"><button class="btn small" data-a="tplStart" data-id="${x.id}">${T('Start')}</button><button class="btn small ghost" data-a="tplLoad" data-id="${x.id}">${T('Edit')}</button><button class="btn small danger" data-a="tplDel" data-id="${x.id}" aria-label="${T('Delete')}: ${esc(TN(x.name))}">×</button></div></li>`).join('')}</ul>` : `<p class="mute">${T('Save a plan as a template to reuse it here.')}</p>`}</section>`;
}
const tpl = id => S().templates.find(x => x.id === id);
on('tplStart', el => { const p = wf.repeatSession(tpl(el.dataset.id)); if (blockedIn(p).length) { wf.setDraft(p); go('plan'); return; } begin(() => p); });
on('tplLoad', el => { wf.setDraft(wf.repeatSession(tpl(el.dataset.id))); go('plan'); });
on('tplDel', el => { const i = S().templates.findIndex(x => x.id === el.dataset.id), t = S().templates[i]; if (!t) return; store.update(st => { st.templates = st.templates.filter(x => x.id !== t.id); }); go(); removed(T('{0} deleted', TN(t.name)), () => store.update(st => { st.templates.splice(i, 0, t); })); });
