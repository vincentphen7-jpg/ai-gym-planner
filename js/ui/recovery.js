// Daily check-in and the muscle details behind the recovery map.
import * as store from '../store.js';
import { T, ML } from '../i18n.js';
import { S, on, esc, modal, closeModal, dateLabel, toast } from './common.js';
import { CHECKIN_MS, STATUS_COLORS, STATUS_LABEL, muscleDetail } from '../engine/recovery.js';
import { go } from '../app.js';

const FIELDS = [['energy', 'Energy'], ['sore', 'Muscle soreness'], ['fatigue', 'General fatigue']];
export const freshInputs = () => { const r = S().recoveryInputs; return r.date && Date.now() - r.date < CHECKIN_MS ? r : null; };

export function checkinRow() {
  const r = freshInputs(), has = r && ['sleepHours', 'energy', 'sore', 'fatigue'].some(k => r[k] != null);
  const text = has ? [r.sleepHours != null && T('{0} h sleep', r.sleepHours), ...FIELDS.map(([k, l]) => r[k] != null && `${T(l).toLowerCase()} ${r[k]}/5`)].filter(Boolean).join(', ') : T('Optional. Sleep, energy and soreness make the estimate fit today.');
  return `<button class="rowlink" data-a="checkin"><div><b>${T('How do you feel today?')}</b><p class="mute small">${esc(text)}</p></div><span>${has ? '✎' : '+'}</span></button>`;
}
on('checkin', () => {
  const r = freshInputs() || {};
  modal(`<h2>${T('How do you feel today?')}</h2><form class="form" data-s="checkinSave"><label>${T('Sleep last night (h)')}<input name="sleepHours" type="number" inputmode="decimal" step="0.5" min="0" max="24" value="${r.sleepHours ?? ''}"></label>
    ${FIELDS.map(([k, l]) => `<fieldset class="five"><legend>${T(l)}</legend><div>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="${k}" value="${n}" ${+r[k] === n ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><p class="mute small">${T('1 = very low, 5 = very high')}</p></fieldset>`).join('')}
    <button class="btn full">${T('Save')}</button></form><p class="mute small">${T('Everything is optional and expires after 36 hours. Sore muscles can be marked one by one in Profile.')}</p>`);
});
on('checkinSave', f => {
  const d = new FormData(f), n = (k, lo, hi) => { const v = d.get(k); return v == null || v === '' ? null : Math.max(lo, Math.min(hi, +v)); };
  store.update(st => { const r = st.recoveryInputs; if (!r.date || Date.now() - r.date >= CHECKIN_MS) r.soreness = {}; Object.assign(r, { sleepHours: n('sleepHours', 0, 24), energy: n('energy', 1, 5), sore: n('sore', 1, 5), fatigue: n('fatigue', 1, 5), date: Date.now() }); });
  closeModal(); toast(T('Saved')); go();
});

const ADVICE = {
  go: 'Ready for a normal session.', normal: 'A normal session is fine. Keep a rep or two in reserve.', light: 'Train it lightly, or choose another muscle today.',
  rest: 'Give it another day. Easy movement is fine.', sore: 'You marked it as sore. Let it settle, and never train through pain.', enough: 'It already had plenty of sets this week. Hold there.', none: 'No sets logged yet, so there is nothing to estimate from.',
};
export function openMuscle(m) {
  const s = S(), d = muscleDetail(m, s.history, { custom: s.customExercises, inputs: s.recoveryInputs, profile: s.profile });
  modal(`<h2>${ML(m)}</h2><p><i class="dot" style="background:${STATUS_COLORS[d.status]}"></i> <b>${T(STATUS_LABEL[d.status])}</b> <span class="mute small">(${T('estimate')})</span></p><p class="note">${T(ADVICE[d.advice])}</p>
    <dl class="facts"><dt>${T('Last trained')}</dt><dd>${d.recent[0] ? esc(dateLabel(d.recent[0].date)) : '–'}</dd><dt>${T('Last 7 days')}</dt><dd>${T('{0} working sets', Math.round(d.weekSets * 10) / 10)}</dd></dl>
    ${d.recent.length ? `<h3>${T('Recent sessions')}</h3><ul class="list dates">${d.recent.map(r => `<li><b>${esc(dateLabel(r.date, { day: 'numeric', month: 'short' }))}</b><span>${r.direct ? `${T('{0} sets', r.direct)}${r.names.length ? ': ' + r.names.map(esc).join(', ') : ''}` : T('{0} sets, indirect', r.indirect)}</span></li>`).join('')}</ul>` : ''}
    <p class="mute small">${T('Worked out from your logged sets, effort and time. It is not a medical measurement. A secondary muscle counts for half a set.')}</p>`);
}
document.addEventListener('click', e => { const r = e.target.closest('.recmap [data-m]'); if (r) openMuscle(r.dataset.m); });
