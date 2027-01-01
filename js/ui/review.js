// Weekly review screen.
import * as wf from '../workflow.js';
import { T } from '../i18n.js';
import { S, on, esc, W, dateLabel } from './common.js';
import { weekReview } from '../engine/review.js';
import { programmeWeek } from '../engine/programme.js';
import { followedId } from '../data/programme.js';
import { addDays, fmtDur, localDate, parseLocalDate, startOfWeek } from '../engine/util.js';
import { go } from '../app.js';

let offset = 0; // weeks back from now
const FOCUS = {
  none: () => T('No workouts this week. Start small: one session gets you moving again.'),
  start: () => T('No workouts yet this week. Your first session is waiting.'),
  easy: () => T('These are learning weeks, so low set counts are planned. Focus on good form.'),
  low: f => T('{0} got fewer sets than your target. Aim for about {1} more next week.', T(f.g), f.n),
  left: f => T('{0}: about {1} more sets to reach your target this week.', T(f.g), f.n),
  sessions: f => T('You did {0} of {1} planned sessions. Shorter 30 minute versions can help you fit them all in.', f.n, f.t),
  declined: f => T('{0} went down. Check sleep and food, and keep the weight the same next time.', f.name),
  good: () => T('Right on target. Keep going the same way.'),
};

export function renderReview() {
  wf.syncWeekPlan();
  const s = S(), weekStart = addDays(localDate(startOfWeek()), -7 * offset);
  const plan = s.weekPlan?.weekStart === weekStart ? s.weekPlan : null;
  const target = plan ? plan.pattern?.length || plan.days : s.weekPlan?.pattern?.length || parseInt(s.profile.freq) || 4;
  const mid = parseLocalDate(weekStart).getTime() + 3 * 86400000;
  const easyWeek = s.history.some(h => h.prog) && followedId(s.weekPlan) && programmeWeek(s.history, mid, followedId(s.weekPlan)) <= 2;
  const r = weekReview({ history: s.history, custom: s.customExercises, profile: s.profile, weekStart, sessionsTarget: target, easyWeek });
  const d = x => dateLabel(parseLocalDate(x), { day: 'numeric', month: 'short' });
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 100)) + '%';
  const change = r.prevVolume ? r.volume / r.prevVolume - 1 : null;
  return `<header class="top"><div><h1>${T('Weekly review')}</h1><p class="mute">${d(r.weekStart)} – ${d(r.end)}${r.over ? '' : ' · ' + T('so far')}</p></div>
    <div class="row"><button class="icon" data-a="revNav" data-d="1" aria-label="${T('Previous week')}">‹</button><button class="icon" data-a="revNav" data-d="-1" aria-label="${T('Next week')}" ${offset ? '' : 'disabled'}>›</button></div></header>
  <section class="card"><div class="kpis k3"><div><b>${r.count}/${r.target}</b><span>${T('Workouts')}</span></div><div><b>${fmtDur(r.minutes * 60)}</b><span>${T('Total time')}</span></div><div><b>${W(Math.round(r.volume))}</b><span>${T('Volume')}${change != null && r.over ? ` ${pct(change)}` : ''}</span></div></div></section>
  <section class="tile sky focus"><h3>${T(r.over ? 'Focus for next week' : 'Focus for the rest of the week')}</h3><ul class="dots">${r.focus.map(f => `<li>${esc(FOCUS[f.k](f))}</li>`).join('')}</ul></section>
  <section class="card"><h3>${T('Sets per muscle')}</h3><div class="hbars rev">${r.groups.map(g => `<div class="hb"><span>${esc(T(g.g))}</span><div class="hbt${g.n >= g.target ? ' ok' : ''}"><i style="width:${Math.min(100, g.n / g.target * 100)}%"></i></div><b>${Math.round(g.n * 10) / 10}/${g.target}</b></div>`).join('')}</div>
    <p class="mute small">${T('Targets are a rule of thumb for your level. Exercises that only help a muscle count as half a set.')}</p></section>
  <section class="card"><h3>${T('What improved')}</h3>${r.improved.length ? `<ul class="list">${r.improved.slice(0, 6).map(x => `<li><b>${esc(x.name)}</b><span class="up">${pct(x.pct)}</span></li>`).join('')}</ul><p class="mute small">${T('Compared with the last time before this week, using estimated strength.')}</p>` : `<p class="mute">${T('Nothing to compare yet. Repeat an exercise and it will show here.')}</p>`}</section>
  <a class="btn ghost full" href="#progress">${T('All progress')} →</a>`;
}
on('revNav', el => { offset = Math.max(0, offset + +el.dataset.d); go(); });
