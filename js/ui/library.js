import * as store from '../store.js';
import { T, ML, EQUIP_LABEL } from '../i18n.js';
import { esc, S, on, ex, modal, closeModal, toast, removed, $, chips } from './common.js';
import { allExercises, canDo, details, MUSCLES, EQUIPMENT, PATTERNS, getExercise } from '../data/exercises.js';
import { gymEquipSet, alternatives, buildItem, limitedIds } from '../engine/generator.js';
import { exerciseRecords } from '../engine/progression.js';
import { exerciseDiagram } from './bodymap.js';
import { thumb, movement } from './demo.js';
import { uid } from '../engine/util.js';
import { progressCard } from './exercise.js';
import { go } from '../app.js';
import { tabs } from './workout.js';
import * as wf from '../workflow.js';

const f = { q: '', muscle: '', equip: '', avail: true };

export function renderLibrary() {
  return `${tabs('library')}
  <section class="card">
    <input type="search" id="libQ" aria-label="${T('Search exercises')}" placeholder="${T('Search exercises')}" value="${esc(f.q)}" data-i="libSearch" autocomplete="off">
    <div class="row wrap filters">
      <select data-c="libMuscle" aria-label="${T('Muscles')}"><option value="">${T('All muscles')}</option>${MUSCLES.concat(['adductors', 'cardio']).map(m => `<option value="${m}" ${f.muscle === m ? 'selected' : ''}>${ML(m)}</option>`).join('')}</select>
      <select data-c="libEquip" aria-label="${T('Equipment')}"><option value="">${T('All equipment')}</option>${EQUIPMENT.map(e => `<option value="${e}" ${f.equip === e ? 'selected' : ''}>${esc(EQUIP_LABEL[e] || e)}</option>`).join('')}</select>
      <label class="switch"><input type="checkbox" data-c="libAvail" ${f.avail ? 'checked' : ''}> ${T('Available at my gym')}</label>
    </div>
    <p class="mute small" id="libCount"></p>
    <div class="stack-list" id="libList">${libResults()}</div>
    <button class="btn ghost full" data-a="newEx">+ ${T('Create custom exercise')}</button>
  </section>`;
}
function filtered() {
  const s = S(); const eq = gymEquipSet(store.activeGym()); const q = f.q.toLowerCase().trim();
  return allExercises(s.customExercises).filter(e =>
    (!q || e.name.toLowerCase().includes(q) || e.primary.concat(e.secondary).some(m => ML(m).toLowerCase().includes(q) || m.includes(q))) &&
    (!f.muscle || e.primary.includes(f.muscle) || e.secondary.includes(f.muscle)) &&
    (!f.equip || e.equip.some(g => g.includes(f.equip))) &&
    (!f.avail || canDo(e, eq)));
}
function libResults() {
  const list = filtered(); const s = S();
  setTimeout(() => { const c = $('#libCount'); if (c) c.textContent = `${list.length} ${T('Exercises').toLowerCase()}`; });
  return list.slice(0, 120).map(e => `<button class="rowlink" data-a="info" data-id="${e.id}">${thumb(e.id)}<div><b>${esc(e.name)}${s.profile.preferred.includes(e.id) ? ' ★' : ''}${s.profile.disliked.includes(e.id) ? ' ⊘' : ''}</b><p class="mute small">${e.primary.map(ML).join(', ')} · ${esc(e.equip.map(g => g.map(x => EQUIP_LABEL[x] || x).join('/')).join(' + '))}</p></div><span class="diff d${e.diff}" role="img" aria-label="${[T('Beginner'), T('Intermediate'), T('Advanced')][e.diff - 1]}">${'●'.repeat(e.diff)}</span></button>`).join('') + (list.length > 120 ? `<p class="mute small">${T('Showing {0} of {1}. Refine your search.', 120, list.length)}</p>` : '');
}
on('libSearch', el => { f.q = el.value; $('#libList').innerHTML = libResults(); });
on('libMuscle', el => { f.muscle = el.value; $('#libList').innerHTML = libResults(); });
on('libEquip', el => { f.equip = el.value; $('#libList').innerHTML = libResults(); });
on('libAvail', el => { f.avail = el.checked; $('#libList').innerHTML = libResults(); });

export function openExercise(id) {
  const e = ex(id); if (!e) return;
  const s = S(); const d = details(e);
  const alts = alternatives(id, 'preference', { ...wf.ctx() }, 5);
  const rec = exerciseRecords(id, s.history, s.customExercises, s.profile.weight);
  const diffL = [T('Beginner'), T('Intermediate'), T('Advanced')][e.diff - 1];
  modal(`<h2>${esc(e.name)}</h2>
    <p class="mute small">${esc(d.patternLabel)} · ${e.mech === 'c' ? T('Compound') : T('Isolation')} · ${diffL}${e.uni ? ' · ' + T('One side at a time') : ''}</p>
    ${movement(e)}
    ${limitedIds(s.profile, s.customExercises).has(id) ? `<p class="note warnnote">⚠ ${T('Not advised with your limitation')}. ${T('The app never picks it for you.')}</p>` : ''}
    <label class="setup"><span>📌 ${T('Machine setup')}</span><input value="${esc(s.exNotes[id] || '')}" placeholder="${T('e.g. seat 4, handles 2')}" maxlength="120" data-c="exSetup" data-id="${id}"></label>
    <dl class="facts"><dt>${T('Primary')}</dt><dd>${e.primary.map(ML).join(', ')}</dd><dt>${T('Secondary')}</dt><dd>${e.secondary.map(ML).join(', ') || '–'}</dd><dt>${T('Equipment')}</dt><dd>${esc(e.equip.map(g => g.map(x => EQUIP_LABEL[x] || x).join(` ${T('or')} `)).join(' + '))}</dd>
    </dl>
    ${rec?.maxReps ? `<h3>${T('Your progress')}</h3>${progressCard(id)}<button class="btn small ghost" data-a="exHist" data-id="${id}">${T('Full history')}</button>` : ''}
    <h3>${T('Instructions')}</h3><ol class="steps">${d.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <h3>${T('Muscles worked')}</h3><div class="demo">${exerciseDiagram(e, [T('Front'), T('Back')])}<p class="mute small">${T('Bright = primary, soft = secondary.')}</p></div>
    <h3>${T('Breathing')}</h3><p>${esc(d.breathing)}</p>
    <h3>${T('Common mistakes')}</h3><ul class="dots">${d.mistakes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h3>${T('Safety')}</h3><ul class="dots">${d.safety.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h3>${T('Alternatives')}</h3><div class="chips">${alts.map(a => `<button class="chip" data-a="info" data-id="${a.ex.id}">${esc(a.ex.name)}</button>`).join('') || '<span class="mute">–</span>'}</div>
    <div class="row wrap"><button class="btn small ${s.profile.preferred.includes(id) ? '' : 'ghost'}" data-a="prefEx" data-id="${id}">★ ${T('Prefer')}</button><button class="btn small ${s.profile.disliked.includes(id) ? '' : 'ghost'}" data-a="dislikeEx" data-id="${id}">⊘ ${T('Dislike')}</button><button class="btn small ghost" data-a="addToPlan" data-id="${id}">+ ${T('Add to plan')}</button>${e.custom ? `<button class="btn small danger" data-a="delCustom" data-id="${id}">${T('Delete')}</button>` : ''}</div>`, { wide: true });
}
on('prefEx', el => { const id = el.dataset.id; store.update(st => { const p = st.profile; p.preferred = p.preferred.includes(id) ? p.preferred.filter(x => x !== id) : [...p.preferred, id]; p.disliked = p.disliked.filter(x => x !== id); }); openExercise(id); });
on('dislikeEx', el => { const id = el.dataset.id; store.update(st => { const p = st.profile; p.disliked = p.disliked.includes(id) ? p.disliked.filter(x => x !== id) : [...p.disliked, id]; p.preferred = p.preferred.filter(x => x !== id); }); openExercise(id); });
on('addToPlan', el => { closeModal(); const mode = S().active ? 'active' : 'draft'; import('./workout.js').then(m => { m.openAdd(mode); setTimeout(() => document.querySelector(`[data-a="addPick"][data-id="${el.dataset.id}"]`)?.click(), 30); }); });
on('delCustom', el => { const e = S().customExercises.find(x => x.id === el.dataset.id); if (!e) return; store.update(st => { st.customExercises = st.customExercises.filter(x => x.id !== e.id); }); closeModal(); go(); removed(T('{0} deleted', e.name), () => store.update(st => { st.customExercises.push(e); })); });

on('newEx', () => {
  modal(`<h2>${T('Create custom exercise')}</h2><form data-s="saveCustom" class="form">
    <label>${T('Name')}<input name="name" required maxlength="60"></label>
    <label>${T('Primary')}<select name="primary">${MUSCLES.filter(m => m !== 'shoulders').concat(['adductors', 'cardio']).map(m => `<option value="${m}">${ML(m)}</option>`).join('')}</select></label>
    <label>${T('Secondary')}<select name="secondary" multiple size="4">${MUSCLES.filter(m => m !== 'shoulders').map(m => `<option value="${m}">${ML(m)}</option>`).join('')}</select></label>
    <label>${T('Equipment')}<select name="equip">${EQUIPMENT.map(e => `<option value="${e}">${esc(EQUIP_LABEL[e])}</option>`).join('')}${store.activeGym().custom.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
    <label>${T('Movement')}<select name="pattern">${Object.entries(PATTERNS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select></label>
    <label>${T('Type')}<select name="mech"><option value="c">${T('Compound')}</option><option value="i">${T('Isolation')}</option></select></label>
    <label>${T('Load')}<select name="load"><option value="db">Dumbbell (per hand)</option><option value="bb">Barbell (total)</option><option value="machine">Machine</option><option value="cable">Cable stack</option><option value="bw">Bodyweight</option><option value="wbw">Weighted bodyweight</option><option value="abw">Assisted bodyweight</option><option value="db1">Single weight (total)</option><option value="band">Band</option><option value="time">Timed hold</option><option value="cardio">Cardio (minutes)</option></select></label>
    <label>${T('Difficulty')}<select name="diff"><option value="1">${T('Beginner')}</option><option value="2">${T('Intermediate')}</option><option value="3">${T('Advanced')}</option></select></label>
    <label class="switch"><input type="checkbox" name="uni"> ${T('One side at a time')}</label>
    <label>${T('Instructions')} (${T('one step per line')})<textarea name="cues" rows="4"></textarea></label>
    <button class="btn full">${T('Save')}</button></form>`);
});
on('saveCustom', form => {
  const fd = new FormData(form);
  const e = {
    id: uid('cx'), name: fd.get('name').trim(), primary: [fd.get('primary')], secondary: fd.getAll('secondary'), equip: [[fd.get('equip')]],
    pattern: fd.get('pattern'), mech: fd.get('mech'), diff: +fd.get('diff'), load: fd.get('load'), uni: !!fd.get('uni'),
    cues: String(fd.get('cues') || '').split('\n').map(x => x.trim()).filter(Boolean), ratio: null, custom: true,
  };
  if (!e.name) return;
  store.update(st => { st.customExercises.push(e); });
  closeModal(); toast(T('Saved')); go();
});
