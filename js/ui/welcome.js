// First start: a few short screens. Every answer is saved as soon as you go on, and everything can be skipped or changed later.
// Opened again from Profile it shows what is already saved and only changes what you change.
import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, EQUIP_LABEL, setLang } from '../i18n.js';
import { esc, S, on, chips, units } from './common.js';
import { EQUIPMENT } from '../data/exercises.js';
import { toDisplay, fromDisplay } from '../engine/util.js';
import { RANGE, inRange } from '../engine/validate.js';
import { LIMITS, PARTS, levelOf } from '../engine/limits.js';
import { EXPERIENCE, FREQ, GENDERS, GOALS, logWeight, oneOf } from './profile.js';
import { go, installPrompt } from '../app.js';

const KEY = 'gymplanner.step', LAST = 5;
let step = 0; try { step = Math.min(LAST, +sessionStorage.getItem(KEY) || 0); } catch {}
const to = n => { step = Math.max(0, Math.min(LAST, n)); try { sessionStorage.setItem(KEY, step); } catch {} go(); window.scrollTo(0, 0); };
/** Someone new on this device: nothing set up and nothing logged. */
export const isNew = s => s.profile.setup === false && !s.history.length && !s.active;

const pick = (name, list, val) => `<div class="picks">${list.map(([v, l]) => `<label class="pick"><input type="radio" name="${name}" value="${v}" ${v === val ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
const lead = (h, p) => `<h2>${h}</h2><p class="mute">${p}</p>`;
const field = (label, input, opt) => `<label><span>${label}${opt ? ` <small>(${T('optional')})</small>` : ''}</span>${input}</label>`;

function body() {
  const s = S(), p = s.profile, u = units(), start = store.defaultState().profile, fresh = p.setup === false;
  const shown = k => fresh && p[k] === start[k] ? '' : p[k] ?? ''; // a new person starts with empty boxes, not with someone's numbers
  const kg = shown('weight'), lim = (k, f = x => x) => `min="${Math.ceil(f(RANGE[k][0]))}" max="${Math.floor(f(RANGE[k][1]))}"`;
  switch (step) {
    case 0: return `${lead(T('Welcome'), T('A few short questions make your workouts fit you. It takes about a minute.'))}
      <p class="lbl">${T('Language')}</p>${chips([['en', 'English'], ['id', 'Bahasa Indonesia']], { name: 'lang', selected: s.settings.lang, action: 'wSet' })}
      <p class="lbl">${T('Units')}</p>${chips([['kg', 'kg'], ['lb', 'lb']], { name: 'units', selected: u, action: 'wSet' })}
      <p class="note">🔒 ${T('Your answers and workouts stay on this device. There is no account, and nothing is sent anywhere. They are only used to plan workouts and estimate calories.')}</p>
      <label class="btn small ghost filebtn">${T('I have a backup')}<input type="file" accept="application/json,.json" data-c="impFile" hidden></label>`;
    case 1: return `${lead(T('About you'), T('Weight helps with starting weights and calories. Leave blank what you do not want to share.'))}
      <div class="form">${field(T('Name or nickname'), `<input name="name" maxlength="40" autocomplete="nickname" value="${esc(p.name)}">`, 1)}
      <div class="grid2 form">${field(`${T('Body weight')} (${u})`, `<input name="weight" type="number" inputmode="decimal" step="any" ${lim('weight', x => toDisplay(x, u))} value="${kg === '' ? '' : Math.round(toDisplay(kg, u) * 10) / 10}">`, 1)}${field(`${T('Height')} (cm)`, `<input name="height" type="number" inputmode="numeric" step="any" ${lim('height')} value="${shown('height')}">`, 1)}${field(T('Age'), `<input name="age" type="number" inputmode="numeric" ${lim('age')} value="${shown('age')}">`, 1)}</div></div>
      <p class="lbl">${T('Gender')} (${T('optional')})</p>${pick('gender', GENDERS.map(([v, l]) => [v, T(l)]), p.gender)}`;
    case 2: return `${lead(T('Your training'), T('This decides the exercises, sets and repetitions.'))}
      <p class="lbl">${T('Experience')}</p>${pick('experience', EXPERIENCE.map(([v, l]) => [v, T(l)]), p.experience)}
      <p class="lbl">${T('Goal')}</p>${pick('goal', GOALS.map(([v, l]) => [v, T(l)]), p.goal)}
      <p class="lbl">${T('Training days')} ${T('per week')}</p>${pick('freq', FREQ.map(v => [v, v.replace('-', '–')]), p.freq)}
      <p class="lbl">${T('Usual session (min)')}</p>${pick('sessionMin', [...new Set([20, 30, 45, 60, 75, 90, p.sessionMin || 45])].sort((a, b) => a - b).map(v => [String(v), v]), String(p.sessionMin || 45))}`;
    case 3: { const g = store.activeGym(); return `${lead(T('Where do you train?'), T('Pick the closest one. Untick what it does not have. You can add more gyms in Profile.'))}
      <div class="stack-list">${s.gyms.map(x => `<button type="button" class="rowlink${x.id === g.id ? ' on' : ''}" data-a="wGym" data-id="${esc(x.id)}" aria-pressed="${x.id === g.id}"><div><b>${esc(T(x.name))}</b><p class="mute small">${T('{0} items', x.equipment.length + x.custom.length)}</p></div><span>${x.id === g.id ? '✓' : ''}</span></button>`).join('')}</div>
      <details><summary>${T('Equipment at {0}', esc(T(g.name)))} ▾</summary><div class="eqgrid">${EQUIPMENT.map(e => `<label class="switch"><input type="checkbox" data-c="gymEq" data-id="${esc(g.id)}" data-e="${e}" ${g.equipment.includes(e) || e === 'bodyweight' ? 'checked' : ''} ${e === 'bodyweight' ? 'disabled' : ''}> ${esc(EQUIP_LABEL[e])}</label>`).join('')}</div></details>`; }
    case 4: { const on_ = PARTS.filter(k => p.injuries.includes(k)); return `${lead(T('Anything to protect?'), T('Tap body parts that hurt or need care. Workouts, warm-ups and stretches work around them. Nothing to protect? Just go on.'))}
      ${chips(PARTS.map(k => [k, T(LIMITS[k].label)]), { name: 'injuries', selected: on_, multi: true, action: 'pfInj' })}
      ${on_.map(k => `<div class="limrow"><p><b>${T(LIMITS[k].label)}</b></p>${chips([['full', T('Avoid completely')], ['light', T('Only the risky ones')]], { name: k, selected: levelOf(p, k), action: 'pfLevel' })}</div>`).join('')}
      <p class="mute small">${T('This is not medical advice; follow your doctor or physio.')} ${T('Never train through pain.')}</p>`; }
    default: return `${lead(p.name ? T('Ready, {0}', esc(p.name)) : T('You are ready'), T('Everything can be changed later in Profile.'))}
      <ul class="list"><li><b>${T('Goal')}</b><span>${T(oneOf(GOALS, p.goal))}</span></li><li><b>${T('Experience')}</b><span>${T(oneOf(EXPERIENCE, p.experience))}</span></li><li><b>${T('Training days')}</b><span>${p.freq.replace('-', '–')}× ${T('per week')}, ${p.sessionMin || 45} ${T('min')}</span></li><li><b>${T('Gym')}</b><span>${esc(T(store.activeGym().name))}</span></li>${p.injuries.length ? `<li><b>${T('Protecting')}</b><span>${p.injuries.map(k => T(LIMITS[k]?.label || k)).join(', ')}</span></li>` : ''}</ul>
      <p class="note">${installPrompt() ? T('Install the app to open it like any other and use it offline.') : T('Tip: on iPhone tap Share, then Add to Home Screen. On Android use Install app in the browser menu. It then opens like any other app and works offline.')}</p>
      ${installPrompt() ? `<button type="button" class="btn small" data-a="install">${T('Install app')}</button>` : ''}
      <p class="mute small">${T('Calories and recovery are estimates, not medical measurements.')} ${T('Make a backup now and then: clearing the browser or deleting the app removes your data.')}</p>`;
  }
}
export function renderWelcome() {
  return `<form class="welcome" data-s="wNext"><header class="wtop"><div class="wdots" role="img" aria-label="${T('Step {0} of {1}', step + 1, LAST + 1)}">${Array.from({ length: LAST + 1 }, (_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>${step < LAST ? `<button type="button" class="link" data-a="wSkip">${T(S().profile.setup === false ? 'Skip setup' : 'Close')}</button>` : ''}</header>
  <section class="card">${body()}</section>
  <div class="row wbar">${step ? `<button type="button" class="btn ghost" data-a="wBack">${T('Go back')}</button>` : ''}<button class="btn big">${T(step === 0 ? 'Get started' : step === LAST ? 'Plan my first workout' : 'Next')}</button></div>
  ${step === LAST ? `<button type="button" class="btn ghost full" data-a="wSkip">${T('Go to home')}</button>` : ''}</form>`;
}
function keep(fd) {
  store.update(st => {
    const p = st.profile, get = k => { const v = fd.get(k); return v == null ? null : String(v).trim(); };
    if (step === 1) {
      p.name = get('name').slice(0, 40);
      for (const k of ['height', 'age']) { const v = inRange(k, get(k)); if (v != null && v === +get(k)) p[k] = v; }
      const w = get('weight'), wkg = w ? Math.round(fromDisplay(+w, st.settings.units) * 10) / 10 : null; if (w && inRange('weight', wkg) === wkg && +w !== Math.round(toDisplay(p.weight, st.settings.units) * 10) / 10) logWeight(st, wkg);
      if (get('gender')) p.gender = get('gender');
    }
    if (step === 2) { for (const k of ['experience', 'goal', 'freq']) if (get(k)) p[k] = get(k); p.sessionMin = inRange('sessionMin', get('sessionMin')) ?? p.sessionMin; }
  }, { silent: true });
}
const finish = () => { store.update(st => { st.profile.setup = true; }); step = 0; try { sessionStorage.removeItem(KEY); } catch {} };
on('wNext', f => {
  keep(new FormData(f));
  if (step < LAST) return to(step + 1);
  finish(); wf.generate({ minutes: S().profile.sessionMin || 45, category: 'ai' }); go('plan');
});
on('wBack', el => { keep(new FormData(el.form)); to(step - 1); });
on('wSkip', el => { if (step === 1 || step === 2) keep(new FormData(el.form)); finish(); go('home'); });
on('wSet', el => { store.update(st => { st.settings[el.dataset.name] = el.dataset.v; }); if (el.dataset.name === 'lang') setLang(el.dataset.v); go(); });
on('wGym', el => { store.update(st => { st.profile.activeGymId = el.dataset.id; }); go(); });
on('setupAgain', () => { step = 0; try { sessionStorage.removeItem(KEY); } catch {} go('welcome'); });
