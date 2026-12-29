// "Last time, today, best" for one exercise.
import { T } from '../i18n.js';
import { S, W, wNum, esc, ex, dateLabel, units } from './common.js';
import { exerciseHistory, exerciseRecords, recommend } from '../engine/progression.js';
import { prescription } from '../engine/generator.js';
import { fmtDur } from '../engine/util.js';

const unit = e => T(e.load === 'time' ? 'seconds' : e.load === 'cardio' ? 'min' : 'reps');
const effort = s => s.rpe !== '' && s.rpe != null ? ` · RPE ${s.rpe}` : s.rir !== '' && s.rir != null ? ` · RIR ${s.rir}` : '';
const setText = (e, w, r) => `${+w > 0 && !['bw', 'band', 'time', 'cardio'].includes(e.load) ? `${wNum(w)} ${units()} × ` : ''}${r} ${+w > 0 ? '' : unit(e)}`.trim();
// The engine writes kilograms; show the person's own unit.
export const reasonText = x => T(x).replace(/(\d+(?:\.\d+)?) kg/g, (_, n) => W(+n));
const ACTION = { new: 'First time', increase: 'Ready for more', reps: 'Add repetitions', maintain: 'Keep the weight', decrease: 'Lower the weight', volume: 'Fewer sets', recovery: 'Easy session', return: 'Back after a break', deload: 'Consider an easier week', plateau: 'Plateau', gym: 'Different gym' };

export function progressCard(id, it = null) {
  const s = S(), e = ex(id); if (!e || e.load === 'cardio') return '';
  const p = it || prescription(e, s.profile), rec = it?.rec?.targets ? it.rec : recommend(e, p.repMin, p.repMax, s.history, s.profile);
  const best = exerciseRecords(id, s.history, s.customExercises, s.profile.weight), last = exerciseHistory(id, s.history)[0];
  const rows = l => `<ol class="setcol">${l.join('')}</ol>`;
  return `<div class="progcard"><p><b>${T(ACTION[rec.action] || 'Keep the weight')}</b></p><p class="small">${esc(reasonText(rec.reason))}</p>
    ${last ? `<div class="cols"><div><span class="mute small">${T('Last time')}, ${esc(dateLabel(last.date, { day: 'numeric', month: 'short' }))}</span>${rows(last.sets.map(x => `<li>${x.type === 'drop' ? '↓ ' : ''}${setText(e, x.weight, x.reps)}<small>${effort(x)}</small></li>`))}</div>
      <div><span class="mute small">${T('Aim for today')}</span>${rows((rec.targets || []).map(x => `<li>${setText(e, x.weight, x.reps)}</li>`))}</div></div>` : ''}
    ${best?.maxWeight || best?.maxReps ? `<p class="small mute">${T('Best')}: ${best.maxWeight ? `${W(best.maxWeight.value)} × ${best.maxWeight.reps}` : e.load === 'time' ? fmtDur(best.maxReps.value) : `${best.maxReps.value} ${unit(e)}`}${best.maxE1rm ? ` · ${T('est. 1RM')} ${W(Math.round(best.maxE1rm.value * 2) / 2)}` : ''}</p>` : ''}</div>`;
}
