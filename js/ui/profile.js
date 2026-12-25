import * as store from '../store.js';
import { T, TN, ML, EL, setLang } from '../i18n.js';
import { esc, S, on, ex, gymName, modal, closeModal, toast, chips, downloadText, dateLabel, removed, units, $ } from './common.js';
import { EQUIPMENT, MUSCLES, allExercises } from '../data/exercises.js';
import { deepClone, uid, localDate, toDisplay, fromDisplay } from '../engine/util.js';
import { LIMITS, PARTS, levelOf, ruledOutBy, limitedIds } from '../engine/limits.js';
import { CHECKIN_MS } from '../engine/recovery.js';
import { VERSION } from '../version.js';
import { WEARABLES } from '../integrations/wearables.js';
import { inRange } from '../engine/validate.js';
import { askNotify, canNotify } from './notify.js';
import { go, applyTheme, installPrompt, updateReady } from '../app.js';

export const GOALS = [['muscle', 'Muscle building'], ['fat_loss', 'Fat loss'], ['recomp', 'Body recomposition'], ['strength', 'Strength training'], ['general', 'General fitness'], ['endurance', 'Endurance']];
export const EXPERIENCE = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
export const GENDERS = [['female', 'Female'], ['male', 'Male'], ['na', 'Rather not say']];
export const FREQ = ['2', '3', '4', '4-5', '5', '6'];
export const oneOf = (list, v) => (list.find(x => x[0] === v) || list[0])[1];
// Body weight in kg, kept inside sensible limits, with today's entry in the weight log.
export function logWeight(st, kg) { const v = inRange('weight', Math.round(kg * 10) / 10); if (v == null) return null; const d = localDate(); st.profile.weight = v; st.bodyweightLog = st.bodyweightLog.filter(b => b.date !== d).concat([{ date: d, kg: v }]); return v; }
let editGym = null;

export function renderProfile() {
  const s = S(), p = s.profile, st = s.settings, u = units();
  const ri = s.recoveryInputs; const fresh = ri.date && Date.now() - ri.date < CHECKIN_MS;
  return `<header class="top"><h1>${T('Profile')}</h1><div class="langs" role="group" aria-label="${T('Language')}">${[['id', 'Indonesia'], ['en', 'English']].map(([v, l]) => `<button class="chip${st.lang === v ? ' on' : ''}" data-a="lang" data-v="${v}" lang="${v}" aria-pressed="${st.lang === v}">${l}</button>`).join('')}</div></header>
  ${updateReady() ? `<section class="card backup"><b>${T('A new version is ready')}</b><p class="mute small">${T(s.active ? 'Finish your workout first. The update waits.' : 'It takes a few seconds. Your data stays as it is.')}</p>${s.active ? '' : `<div class="row"><button class="btn small" data-a="reloadApp">${T('Update')}</button></div>`}</section>` : ''}
  <section class="card"><h3>${T('Fitness profile')}</h3><form class="form grid2" data-s="noop">
    <label>${T('Name')}<input value="${esc(p.name)}" data-c="pf" data-k="name"></label>
    <label>${T('Age')}<input type="number" inputmode="numeric" value="${p.age ?? ''}" data-c="pf" data-k="age" data-n="1"></label>
    <label>${T('Gender')}<select data-c="pf" data-k="gender">${GENDERS.map(([v, l]) => `<option value="${v}" ${p.gender === v ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label>
    <label>${T('Height')} (cm)<input type="number" inputmode="decimal" value="${p.height ?? ''}" data-c="pf" data-k="height" data-n="1"></label>
    <label>${T('Body weight')} (${u})<input type="number" step="0.1" inputmode="decimal" value="${Math.round(toDisplay(p.weight, u) * 10) / 10}" data-c="pfWeight"></label>
    <label>${T('Experience')}<select data-c="pf" data-k="experience">${EXPERIENCE.map(([v, l]) => `<option value="${v}" ${p.experience === v ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label>
    <label>${T('Training frequency')}<select data-c="pf" data-k="freq">${FREQ.map(v => `<option value="${v}" ${p.freq === v ? 'selected' : ''}>${v.replace('-', '–')}× ${T('per week')}</option>`).join('')}</select></label>
    <label>${T('Usual session (min)')}<input type="number" inputmode="numeric" value="${p.sessionMin}" data-c="pf" data-k="sessionMin" data-n="1"></label>
  </form>
  <button class="link small" data-a="setupAgain">${T('Go through the setup questions again')}</button>
  <p class="lbl">${T('Goal')}</p>${chips(GOALS.map(([v, l]) => [v, T(l)]), { name: 'goal', selected: p.goal, action: 'pfChip' })}
  <p class="lbl">${T('Preferred intensity')}</p>${chips([['low', T('Low')], ['moderate', T('Moderate')], ['high', T('High')]], { name: 'intensity', selected: p.intensity, action: 'pfChip' })}
  <p class="lbl">${T('Preferred exercises')}</p><div class="chips">${p.preferred.map(id => `<button class="chip on" data-a="unpref" data-id="${id}">${esc(ex(id)?.name || id)} ×</button>`).join('') || `<span class="mute small">${T('Mark ★ in the exercise library')}</span>`}</div>
  <p class="lbl">${T('Disliked exercises')}</p><div class="chips">${p.disliked.map(id => `<button class="chip" data-a="undislike" data-id="${id}">${esc(ex(id)?.name || id)} ×</button>`).join('') || `<span class="mute small">${T('Mark ⊘ in the exercise library')}</span>`}</div>
  </section>

  ${limitsCard(p, s.customExercises)}

  <section class="card"><h3>${T('Recovery check-in')}</h3>
    <div class="form grid2"><label>${T('Sleep last night (h)')}<input type="number" step="0.5" inputmode="decimal" value="${fresh && ri.sleepHours != null ? ri.sleepHours : ''}" data-c="ri" data-k="sleepHours"></label>
    ${[['energy', 'Energy (1-5)'], ['sore', 'Muscle soreness (1-5)'], ['fatigue', 'Fatigue (1-5)']].map(([k, l]) => `<label>${T(l)}<input type="number" min="1" max="5" inputmode="numeric" value="${fresh && ri[k] != null ? ri[k] : ''}" data-c="ri" data-k="${k}"></label>`).join('')}</div><p class="mute small">${T('1 = very low, 5 = very high')}</p>
    <p class="lbl">${T('Sore muscles')}</p>${chips(MUSCLES.filter(m => m !== 'shoulders').map(m => [m, ML(m)]), { name: 'sore', selected: fresh ? Object.keys(ri.soreness || {}).filter(k => ri.soreness[k]) : [], multi: true, action: 'riSore' })}
    <p class="mute small">${T('Estimates only, not medical measurements.')} ${T('Check-ins expire after 36 hours.')}</p></section>

  <section class="card"><div class="hd"><h3>${T('My gyms')}</h3><button class="btn small" data-a="gymAdd">+ ${T('Add gym')}</button></div>
    <div class="stack-list">${s.gyms.map(g => `<div class="gymrow${g.id === p.activeGymId ? ' on' : ''}"><button class="rowlink" data-a="gymEdit" data-id="${g.id}"><div><b>${esc(TN(g.name))}${g.id === p.activeGymId ? ' ✓' : ''}</b><p class="mute small">${T('{0} items', g.equipment.length + g.custom.length)}</p></div><span>›</span></button></div>`).join('')}</div>
    ${editGym ? gymEditor(s.gyms.find(g => g.id === editGym)) : ''}</section>

  <section class="card"><h3>${T('Settings')}</h3><div class="form grid2">
    <label>${T('Language')}<select data-c="set" data-k="lang"><option value="en" ${st.lang === 'en' ? 'selected' : ''}>English</option><option value="id" ${st.lang === 'id' ? 'selected' : ''}>Bahasa Indonesia</option></select></label>
    <label>${T('Units')}<select data-c="set" data-k="units"><option value="kg" ${st.units === 'kg' ? 'selected' : ''}>kg</option><option value="lb" ${st.units === 'lb' ? 'selected' : ''}>lb</option></select></label>
    <label>${T('Theme')}<select data-c="set" data-k="theme">${[['light', 'Light'], ['dark', 'Dark'], ['amoled', 'AMOLED black'], ['system', 'System']].map(([v, l]) => `<option value="${v}" ${st.theme === v ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label>
    <label>${T('Default rest (s, blank = auto)')}<input type="number" step="15" inputmode="numeric" value="${p.defaultRest || ''}" data-c="pf" data-k="defaultRest" data-n="1"></label>
    </div><button class="rowlink" data-a="stepsAsk"><div><b>${T('Weight buttons')}</b><p class="mute small">± ${st.steps.filter(v => v > 0).join(', ')} ${u}</p></div><span>›</span></button>
    <details><summary>${T('Smallest weight step')}</summary><p class="mute small">${T('How much one step up is at your gym. Suggestions use it. Blank = normal step.')}</p><div class="form grid2">${[['bb', 'Barbell'], ['db', 'Dumbbell'], ['machine', 'Machine'], ['cable', 'Cable']].map(([k, l]) => `<label>${T(l)} (${u})<input type="number" inputmode="decimal" step="any" min="0" max="50" value="${p.increments[k] ? Math.round(toDisplay(p.increments[k], u) * 100) / 100 : ''}" data-c="setInc" data-k="${k}"></label>`).join('')}</div></details>
    <label class="switch"><input type="checkbox" data-c="setB" data-k="sound" ${st.sound ? 'checked' : ''}> ${T('Sound')}</label>
    <label class="switch"><input type="checkbox" data-c="setB" data-k="vibrate" ${st.vibrate ? 'checked' : ''}> ${T('Vibration')}</label>
    <label class="switch"><input type="checkbox" data-c="setB" data-k="autoRest" ${st.autoRest ? 'checked' : ''}> ${T('Auto-start rest timer')}</label>
    ${canNotify() ? `<label class="switch"><input type="checkbox" data-c="setNotify" ${st.restNotify && Notification.permission === 'granted' ? 'checked' : ''}> ${T('Tell me when the rest is over')}</label><p class="mute small">${T('Only when the app is not on screen. Phones often pause apps in the background, iPhones most of all, so it can come late or not at all. The time left is always right when you come back.')}</p>` : ''}
    ${Object.keys(p.restFor).length ? `<p class="lbl">${T('Own rest times')}</p><div class="chips">${Object.entries(p.restFor).map(([id, v]) => `<button class="chip on" data-a="restForget" data-id="${esc(id)}">${esc(ex(id)?.name || id)} ${v} ${T('sec')} ×</button>`).join('')}</div>` : ''}
  </section>

  <section class="card"><h3>${T('Wearables')}</h3>
    <ul class="list">${WEARABLES.map(w => `<li><b>${esc(T(w.name))}</b><span class="mute small">${esc(T(w.status))}</span></li>`).join('')}</ul>
    <p class="mute small">${T("A web app can't read Apple Health, Health Connect, WHOOP, Fitbit or Garmin directly. You can type in your average heart rate or wearable calories when you finish a workout. Wearable calories replace the app estimate, so nothing is counted twice.")}</p></section>

  <section class="card"><h3>${T('Data & backup')}</h3>
    <p class="mute small">${T('All data stays on this device, so no account is needed.')} ${s.backup.lastAt ? T('Last backup: {0}.', dateLabel(s.backup.lastAt, { day: 'numeric', month: 'long', year: 'numeric' })) : T('No backup yet.')}</p>
    <div class="row wrap"><button class="btn small" data-a="expJson">${T('Export JSON')}</button><button class="btn small" data-a="expCsv">${T('Export CSV')}</button>
    <label class="btn small ghost filebtn">${T('Import backup')}<input type="file" accept="application/json,.json" data-c="impFile" hidden></label>
    <button class="btn small ghost" data-a="impPaste">${T('Paste backup')}</button>
    ${installPrompt() ? `<button class="btn small" data-a="install">${T('Install app')}</button>` : ''}</div>
    <label class="form">${T('Backup reminder')}<select data-c="setBackup">${[[7, T('Every {0} days', 7)], [14, T('Every {0} days', 14)], [30, T('Every {0} days', 30)], [0, T('Off')]].map(([v, l]) => `<option value="${v}" ${+st.backupDays === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <button class="btn small ghost" data-a="pointsAsk">${T('Restore points')}</button> <button class="btn small danger" data-a="resetAsk">${T('Reset all data')}</button>
    ${storageLine()}</section>

  <section class="card"><h3>${T('Privacy and help')}</h3><ul class="dots small">
    <li>${T('Kept on this device: your profile, limitations, body weight and measurements, workouts, notes and chat with the coach.')}</li>
    <li>${T('Used for: planning workouts, estimating calories and recovery, and showing your progress. Nothing else.')}</li>
    <li>${T('Sent by the app: nothing. No account, no ads, no tracking. Video search and GitHub links open another website.')}</li>
    <li>${T('Take it with you with Export JSON or CSV. Remove it with Reset all data, which also deletes the safety copy and restore points. Files you exported yourself stay where you put them.')}</li>
    <li>${T('The app gives general fitness information, not medical advice. Stop when something hurts.')}</li></ul>
    <button class="btn small ghost" data-a="report">${T('Report a problem')}</button></section>
  <p class="mute small center">AI Gym Planner · v${VERSION} · ${T('Calories and recovery are estimates, not medical measurements.')}<br>${T('Movement pictures')}: <a href="media/CREDITS.md" target="_blank" rel="noopener">Everkinetic, Bryl Lim, GymMane, Alex Mollard</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>`;
}

function storageLine() {
  const h = store.getHealth();
  return `<p class="mute small">${h.failing ? '⚠ ' + T('Saving does not work here, so data lasts only until you close this page. Use Export JSON.') : `${T('Saved on this device.')} ${h.copy ? T('A checked second copy is kept too.') : h.copy === false ? T('The second copy could not be made; exports matter more here.') : ''}${h.compact ? ' ' + T('The small store is full, so workouts are kept in the larger one.') : ''}`} ${T('Deleting the app or clearing browser data removes everything, so keep an exported backup.')}</p>`;
}

// Limitations: choose body parts, then how strict to be for each. Every generated plan follows this.
function limitsCard(p, custom) {
  const all = allExercises(custom), out = limitedIds(p, custom), picked = PARTS.filter(k => p.injuries.includes(k));
  return `<section class="card" id="limits"><h3>${T('Injuries or limitations')}</h3>
    <p class="mute small">${T('Tap the body parts to protect. Generated workouts, swaps, warm-ups and stretches will work around them.')}</p>
    ${chips(PARTS.map(k => [k, T(LIMITS[k].label)]), { name: 'injuries', selected: picked, multi: true, action: 'pfInj' })}
    ${picked.map(k => { const lv = levelOf(p, k), n = all.filter(e => ruledOutBy(e, k, lv)).length;
      return `<div class="limrow"><p><b>${T(LIMITS[k].label)}</b> <span class="mute small">${T('{0} exercises left out', n)}</span></p>${chips([['full', T('Avoid completely')], ['light', T('Only the risky ones')]], { name: k, selected: lv, action: 'pfLevel' })}</div>`; }).join('')}
    ${picked.length ? `<details><summary>${T('See everything that is left out')} (${out.size})</summary><p class="small">${all.filter(e => out.has(e.id)).map(e => esc(e.name)).join(', ')}</p></details>
    <label class="form">${T('Note')}<input value="${esc(p.injuryNote || '')}" data-c="pf" data-k="injuryNote" placeholder="${T('e.g. avoid jumping')}"></label>
    <p class="mute small">${T('The note is only a reminder for you. The app follows the body parts above.')}</p>` : ''}
    <p class="mute small">🔒 ${T('This stays on your device and is never published or sent anywhere. It is included in backup files you export, so share those with care.')}</p>
    <p class="mute small">${T('This is not medical advice; follow your doctor or physio.')}</p></section>`;
}

function gymEditor(g) {
  if (!g) return '';
  return `<div class="gymedit"><input class="title-in" value="${esc(TN(g.name))}" data-c="gymName" data-id="${g.id}" aria-label="${T('Name')}">
    <div class="eqgrid">${EQUIPMENT.map(e => `<label class="switch"><input type="checkbox" data-c="gymEq" data-id="${g.id}" data-e="${e}" ${g.equipment.includes(e) || e === 'bodyweight' ? 'checked' : ''} ${e === 'bodyweight' ? 'disabled' : ''}> ${esc(EL(e))}</label>`).join('')}</div>
    <p class="lbl">${T('Custom equipment')}</p><div class="chips">${g.custom.map(c => `<button class="chip on" data-a="gymCustomDel" data-id="${g.id}" data-c="${c.id}">${esc(c.name)} ×</button>`).join('')}</div>
    <form class="row" data-s="gymCustomAdd" data-id="${g.id}"><input name="n" placeholder="${T('e.g. Hip thrust machine')}" required><button class="btn small">+</button></form>
    <p class="mute small">${T('Custom equipment can be used when you create custom exercises.')}</p>
    <div class="row wrap"><button class="btn small" data-a="gymUse" data-id="${g.id}">${T('Use this gym')}</button><button class="btn small ghost" data-a="gymDone">${T('Done')}</button><button class="btn small ghost" data-a="gymCopy" data-id="${g.id}">${T('Duplicate')}</button>${S().gyms.length > 1 ? `<button class="btn small danger" data-a="gymDel" data-id="${g.id}">${T('Delete')}</button>` : ''}</div></div>`;
}

on('noop', () => {});
on('pf', el => { const k = el.dataset.k; let v = el.value;
  if (el.dataset.n) { const typed = v; v = inRange(k, v); if (v == null && k === 'sessionMin') v = 45; el.value = v ?? ''; if (typed !== '' && +typed !== v) toast(T('Changed to {0}', v ?? '–')); }
  store.update(st => { st.profile[k] = v; st.profile.setup = true; }, { silent: true }); });
on('pfWeight', el => { const kg = +el.value > 0 ? fromDisplay(+el.value, units()) : null; if (kg) store.update(st => { logWeight(st, kg); st.profile.setup = true; }, { silent: true }); const now = Math.round(toDisplay(S().profile.weight, units()) * 10) / 10; if (+el.value !== now) { if (el.value) toast(T('Changed to {0}', now)); el.value = now; } });
on('pfChip', el => { store.update(st => { st.profile[el.dataset.name] = el.dataset.v; }); go(); });
on('pfInj', el => { const v = el.dataset.v; store.update(st => { const q = st.profile, had = q.injuries.includes(v);
  q.injuries = had ? q.injuries.filter(x => x !== v) : [...q.injuries, v];
  if (had) delete q.limitLevel[v]; else q.limitLevel[v] = 'full'; if (location.hash !== '#welcome') q.setup = true; }); go(); });
on('pfLevel', el => { store.update(st => { st.profile.limitLevel[el.dataset.name] = el.dataset.v; }); go(); });
on('unpref', el => { store.update(st => { st.profile.preferred = st.profile.preferred.filter(x => x !== el.dataset.id); }); go(); });
on('undislike', el => { store.update(st => { st.profile.disliked = st.profile.disliked.filter(x => x !== el.dataset.id); }); go(); });
on('ri', el => { const k = el.dataset.k, v = el.value === '' ? null : Math.max(k === 'sleepHours' ? 0 : 1, Math.min(k === 'sleepHours' ? 24 : 5, +el.value)); if (v != null) el.value = v; store.update(st => { const r = st.recoveryInputs; if (!r.date || Date.now() - r.date > CHECKIN_MS) Object.assign(r, { soreness: {}, sleepHours: null, energy: null, sore: null, fatigue: null }); r[k] = v; r.date = Date.now(); }, { silent: true }); });
on('riSore', el => { const m = el.dataset.v; store.update(st => { const r = st.recoveryInputs; if (!r.date || Date.now() - r.date > CHECKIN_MS) r.soreness = {}; r.soreness[m] = r.soreness[m] ? 0 : 2; r.date = Date.now(); }); go(); });
on('set', el => { const k = el.dataset.k; store.update(st => { st.settings[k] = el.value; if (k === 'units') st.active?.exercises.forEach(i => i.sets.forEach(s => { delete s.typed?.w; })); }); if (k === 'lang') setLang(el.value); if (k === 'theme') applyTheme(); go(); });
on('lang', el => { store.update(st => { st.settings.lang = el.dataset.v; }); setLang(el.dataset.v); go(); toast(T('The app is now in English')); });
on('setB', el => { store.update(st => { st.settings[el.dataset.k] = el.checked; }, { silent: true }); });
on('setNotify', async el => {
  const want = el.checked, r = want ? await askNotify() : '';
  store.update(st => { st.settings.restNotify = want && r === 'granted'; }, { silent: true });
  if (want && r !== 'granted') { el.checked = false; toast(T(r === 'unsupported' ? 'This browser cannot do that' : 'Your phone does not allow it. You can change that in its settings.')); }
});
on('restForget', el => { store.update(st => { delete st.profile.restFor[el.dataset.id]; }); go(); });
on('gymCopy', el => { const id = uid('gym'); store.update(st => { const i = st.gyms.findIndex(g => g.id === el.dataset.id), g = deepClone(st.gyms[i]); st.gyms.splice(i + 1, 0, { ...g, id, name: `${g.name} (copy)`.slice(0, 40) }); }); editGym = id; toast(T('Duplicate') + ' ✓'); go(); });
on('setInc', el => { const v = +el.value, k = el.dataset.k; store.update(st => { if (v > 0) st.profile.increments[k] = Math.round(fromDisplay(Math.min(50, v), units()) * 100) / 100; else delete st.profile.increments[k]; }, { silent: true }); });
on('gymAdd', () => { const id = uid('gym'); store.update(st => { st.gyms.push({ id, name: 'New Gym', equipment: ['bodyweight', 'dumbbells'], custom: [] }); }); editGym = id; go(); });
on('gymEdit', el => { editGym = editGym === el.dataset.id ? null : el.dataset.id; go(); });
on('gymDone', () => { editGym = null; go(); });
on('gymUse', el => { store.update(st => { st.profile.activeGymId = el.dataset.id; }); toast(gymName()); go(); });
on('gymName', el => { store.update(st => { st.gyms.find(g => g.id === el.dataset.id).name = el.value.trim().slice(0, 40) || 'Gym'; }); });
on('gymEq', el => { store.update(st => { const g = st.gyms.find(x => x.id === el.dataset.id); const e = el.dataset.e; g.equipment = el.checked ? [...new Set([...g.equipment, e])] : g.equipment.filter(x => x !== e); }, { silent: true }); });
on('gymCustomAdd', f => { const n = new FormData(f).get('n').trim(); if (!n) return; store.update(st => { st.gyms.find(g => g.id === f.dataset.id).custom.push({ id: 'cq_' + n.toLowerCase().replace(/[^a-z0-9]+/g, '_'), name: n }); }); go(); });
on('gymCustomDel', el => { store.update(st => { const g = st.gyms.find(x => x.id === el.dataset.id); g.custom = g.custom.filter(c => c.id !== el.dataset.c); }); go(); });
on('gymDel', el => {
  const id = el.dataset.id, g = S().gyms.find(x => x.id === id), was = S().profile.activeGymId; if (!g || S().gyms.length < 2) return; const i = S().gyms.indexOf(g);
  store.update(st => { st.gyms = st.gyms.filter(x => x.id !== id); if (was === id) st.profile.activeGymId = st.gyms[0].id; }); editGym = null; go();
  removed(T('{0} deleted', TN(g.name)), () => store.update(st => { st.gyms.splice(i, 0, g); st.profile.activeGymId = was; }));
});
on('expJson', async () => {
  const name = `gym-backup-${localDate()}.json`, text = store.exportJSON();
  // On phones the share sheet can save to Files, Drive or a chat. Elsewhere, download.
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); store.markBackup(); toast(T('Backup made')); go(); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  downloadText(name, text, 'application/json'); store.markBackup(); go();
});
on('setBackup', el => { store.update(st => { st.settings.backupDays = +el.value; }, { silent: true }); });
on('expCsv', () => downloadText(`gym-sets-${localDate()}.csv`, store.exportCSV(id => ex(id)?.name), 'text/csv'));
let pending = null;
const long = { day: 'numeric', month: 'long', year: 'numeric' };
function askImport(text) {
  try {
    const b = store.parseBackup(text), m = store.previewMerge(text), here = S().history.length; pending = { text, workouts: b.workouts };
    modal(`<h2>${T('Import backup')}</h2><p>${T('It has {0} workouts', b.workouts)}${b.exportedAt ? ` (${esc(dateLabel(b.exportedAt, long))})` : ''}. ${T('This device has {0}.', here)}</p>
      <div class="stack-list choices"><button class="btn full" data-a="impMerge">${T('Merge: add what is missing')}</button>
      <p class="mute small">${T('{0} new workouts, {1} already here. Your profile and settings stay.', m.added, m.same + m.kept)}${m.kept ? ' ' + T('{0} differ from the backup; the ones on this device are kept.', m.kept) : ''}</p>
      <button class="btn full danger" data-a="impReplace">${T('Replace everything')}</button><button class="btn full ghost" data-a="closeModal">${T('Cancel')}</button></div>`);
  } catch (e) { modal(`<h2>${T('Backup not restored')}</h2><p>${esc(T(e.message))}</p><p class="mute">${T('Your data on this device is unchanged.')}</p><button class="btn full" data-a="closeModal">${T('Close')}</button>`); }
}
const refresh = () => { setLang(S().settings.lang); applyTheme(); closeModal(); go(location.hash === '#welcome' && S().profile.setup !== false ? 'home' : undefined); };
on('impMerge', () => { if (!pending) return; const { report: m } = store.importJSON(pending.text, 'merge'); pending = null; refresh(); toast(T('{0} workouts added', m.added), { a: 'impUndo', label: T('Undo') }); });
on('impReplace', () => { if (!pending) return; const s = S();
  modal(`<h2>${T('Replace everything?')}</h2><p>${T('The {0} workouts, profile and settings on this device make way for the {1} workouts in the backup.', s.history.length, pending.workouts)}</p>${s.active ? `<p class="note warnnote">${T('Your running workout is replaced too. Finish it first if you want to keep it.')}</p>` : ''}<p class="mute small">${T('A restore point of today is kept.')}</p><div class="row wrap"><button class="btn danger" data-a="impGo">${T('Replace')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>`); });
on('impGo', () => { if (!pending) return; store.importJSON(pending.text, 'replace'); pending = null; refresh(); toast(T('Backup restored'), { a: 'impUndo', label: T('Undo') }); });
on('impUndo', () => { if (store.undoImport()) { refresh(); toast(T('Your earlier data is back')); } });
const WHY = { auto: 'Weekly copy', upgrade: 'Before the update', import: 'Before an import', damaged: 'Damaged data, kept as it was' };
on('pointsAsk', async () => {
  const l = await store.points(), sp = await store.space();
  modal(`<h2>${T('Restore points')}</h2><p class="mute">${T('Older copies kept on this device. Restoring asks first.')}</p>${l.length ? `<ul class="list points">${l.map(p => `<li><div><b>${T(WHY[p.why] || 'Copy')}</b><p class="mute small">${esc(dateLabel(p.at, long))}${p.workouts != null ? ` · ${T('{0} workouts', p.workouts)}` : ''}</p></div><span class="row tight"><button class="btn small ghost" data-a="pointSave" data-id="${esc(p.id)}">${T('Download')}</button>${p.why === 'damaged' ? '' : `<button class="btn small" data-a="pointUse" data-id="${esc(p.id)}">${T('Use')}</button>`}</span></li>`).join('')}</ul>` : `<p>${T('None yet. One is made every week and before each import.')}</p>`}
    ${sp?.quota ? `<p class="mute small">${T('Used: {0} MB of about {1} MB.', (sp.used / 1e6).toFixed(1), Math.round(sp.quota / 1e6))}</p>` : ''}`);
});
on('pointSave', async el => { const t = await store.pointText(el.dataset.id); if (t) downloadText(`gym-${el.dataset.id}.json`, t, 'application/json'); });
on('pointUse', async el => { const t = await store.pointText(el.dataset.id); if (t) askImport(t); else toast(T('This copy could not be read')); });
on('impFile', async el => { const f = el.files?.[0]; if (!f) return; const text = await f.text().catch(() => ''); el.value = ''; askImport(text); });
on('impPaste', () => modal(`<h2>${T('Import backup')}</h2><form data-s="impText" class="form"><textarea name="t" rows="8" placeholder="${T('Paste JSON backup')}"></textarea><button class="btn full">${T('Import backup')}</button></form>`));
on('impText', f => askImport(new FormData(f).get('t')));
on('resetAsk', () => modal(`<h2>${T('Reset all data')}?</h2><p class="mute">${T('History, templates, gyms and settings will be erased from this device. Export a backup first if you want to keep them.')}</p><div class="row"><button class="btn danger" data-a="resetGo">${T('Delete')}</button><button class="btn ghost" data-a="closeModal">${T('Cancel')}</button></div>`));
on('resetGo', async () => { closeModal(); await store.reset(); applyTheme(); go('home'); });
