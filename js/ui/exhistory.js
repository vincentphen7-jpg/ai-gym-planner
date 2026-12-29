// Everything logged for one exercise, with what changed from one time to the next.
import { T } from '../i18n.js';
import { S, on, W, wNum, ex, plainLine, esc, modal, dateLabel, units } from './common.js';
import { lineChart } from './charts.js';
import { e1rm, exerciseHistory, exerciseRecords } from '../engine/progression.js';
import { verdict } from '../engine/trend.js';
import { sum, toDisplay, fmtDur } from '../engine/util.js';
import { setVolume } from '../engine/volume.js';

export const VERDICT = { weight: 'More weight', reps: 'More repetitions', strength: 'Higher estimated strength', volume: 'More volume', lower: 'Went down', held: 'Held', gym: 'Other gym, not compared', first: 'First time' };
const MARK = { weight: '↑', reps: '↑', strength: '↑', volume: '+', lower: '↓', held: '=' };
export const verdictTags = l => l.map(k => `<i class="tag v-${k}">${MARK[k] ? MARK[k] + ' ' : ''}${T(VERDICT[k])}</i>`).join('');
let limit = 20;

export function openExHistory(id) {
  const s = S(), e = ex(id); if (!e) return; const list = exerciseHistory(id, s.history), u = units(), bw = s.profile.weight, timed = e.load === 'time' || e.load === 'cardio';
  const best = exerciseRecords(id, s.history, s.customExercises, bw), dated = d => dateLabel(d, { day: 'numeric', month: 'short', year: 'numeric' }), loaded = list.some(h => h.sets.some(x => +x.weight > 0));
  const unit = T(e.load === 'time' ? 'seconds' : e.load === 'cardio' ? 'min' : 'reps'), pts = f => [...list].reverse().map(h => ({ label: dateLabel(h.date, { day: 'numeric', month: 'numeric' }), value: f(h) }));
  const fact = (l, v, d) => `<dt>${l}</dt><dd><b>${v}</b> <span class="mute small">${esc(dated(d))}</span></dd>`;
  const chart = !list.length ? '' : loaded && e.load !== 'abw' ? `<p class="lbl">${T('Estimated 1RM')} · ${u}</p>${lineChart(pts(h => toDisplay(Math.max(...h.sets.map(x => e1rm(x.weight, x.reps))), u)), { unit: u })}`
    : loaded ? `<p class="lbl">${T('Assistance')} · ${u}</p>${lineChart(pts(h => toDisplay(Math.min(...h.sets.map(x => +x.weight || 0)), u)), { unit: u })}` : `<p class="lbl">${T('Best set')} · ${unit}</p>${lineChart(pts(h => Math.max(...h.sets.map(x => +x.reps || 0))), { unit })}`;
  modal(`<h2>${esc(e.name)}</h2>${plainLine(e)}<p class="mute">${T('Done {0} times', list.length)}</p>
    ${best && (best.maxWeight || best.maxReps) ? `<dl class="facts">${best.maxWeight ? fact(T('Heaviest'), `${W(best.maxWeight.value)} × ${best.maxWeight.reps}`, best.maxWeight.date) : ''}${best.maxE1rm ? fact(T('Estimated 1RM'), W(Math.round(best.maxE1rm.value * 2) / 2), best.maxE1rm.date) : ''}${best.maxReps ? fact(T(timed ? 'Longest' : 'Most reps'), e.load === 'time' ? fmtDur(best.maxReps.value) : `${best.maxReps.value} ${unit}`, best.maxReps.date) : ''}${best.maxVolume ? fact(T('Most volume'), W(best.maxVolume.value), best.maxVolume.date) : ''}</dl>` : ''}
    ${chart}
    <h3>${T('Every time')}</h3>${list.length ? `<ul class="exh">${list.slice(0, limit).map((h, i) => `<li><div class="hd"><b>${esc(dated(h.date))}</b><button class="link small" data-a="exhOpen" data-id="${esc(h.sessionId)}">${T('Workout')} ›</button></div>
      <p>${h.sets.map(x => `${x.type === 'drop' ? '↓ ' : ''}${+x.weight > 0 ? `${wNum(x.weight)} × ` : ''}${x.reps}`).join(' · ')} <span class="mute small">${+h.sets[0].weight > 0 ? u : unit}</span></p><p class="tags">${verdictTags(verdict(e, h, list[i + 1], bw))}</p>
      <p class="mute small">${!timed ? `${T('Volume')} ${W(Math.round(sum(h.sets, x => setVolume(e, { ...x, done: true }, bw))))}` : ''}${h.item?.notes ? ` · ${esc(h.item.notes)}` : ''}</p></li>`).join('')}</ul>${list.length > limit ? `<button class="btn ghost full" data-a="exhMore" data-id="${esc(id)}">${T('Show more')}</button>` : ''}
    <p class="mute small">${T('Compared with the time before. More volume alone does not prove muscle growth.')}</p>` : `<p class="mute">${T('No workouts yet')}</p>`}
    <button class="btn ghost full" data-a="info" data-id="${esc(id)}">${T('How to do it')}</button>`, { wide: true });
}
on('exHist', el => { limit = 20; openExHistory(el.dataset.id); });
on('exhMore', el => { limit += 40; const y = document.querySelector('.sheet')?.scrollTop; openExHistory(el.dataset.id); const m = document.querySelector('.sheet'); if (m) m.scrollTop = y; });
