import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, ML } from '../i18n.js';
import { esc, S, on, W, wNum, chips, dateLabel, toast } from './common.js';
import { bodyMap } from './bodymap.js';
import { recoveryMap, STATUS_COLORS, STATUS_LABEL, suggestMuscles } from '../engine/recovery.js';
import { justPlan, DURATIONS, CATEGORIES } from '../engine/generator.js';
import { allRecentPRs } from '../engine/progression.js';
import { fmtDur, startOfWeek, localDate, addDays } from '../engine/util.js';
import { sessionName } from '../engine/weekly.js';
import { PROGRAMME } from '../data/programme.js';
import { nextProgrammeDay, programmeWeek } from '../engine/programme.js';
import { mediaFor } from '../data/media.js';
import { limitedIds } from '../engine/limits.js';
import { topLift } from '../engine/review.js';
import { tileArt } from './demo.js';
import { begin } from './start.js';
import { checkinRow } from './recovery.js';
import { go, updateReady } from '../app.js';

export const QUICK_CATS = ['ai', 'push', 'pull', 'legs', 'upper', 'lower', 'full', 'chest_tri', 'back_bi', 'shoulders_arms', 'cardio'];
let quick = { minutes: null, category: 'ai' };

export function statusLabel(st) { return T(STATUS_LABEL[st]); }
export function legend() { return `<div class="legend">${Object.entries(STATUS_COLORS).map(([k, c]) => `<span><i style="background:${c}"></i>${statusLabel(k)}</span>`).join('')}</div>`; }

const cap = x => x[0].toUpperCase() + x.slice(1);
const BUBBLE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg>';
const ring = f => `<svg class="ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="33"/>${f > 0 ? `<circle class="on" cx="40" cy="40" r="33" pathLength="100" stroke-dasharray="${Math.min(100, f * 100)} 100" transform="rotate(-90 40 40)"/>` : ''}</svg>`;
// The drawing on the big tile: a typical exercise of that workout that the person can do.
const HERO_ART = { push: ['db_bench', 'seated_db_press'], pull: ['lat_pulldown', 'seated_cable_row'], legs: ['leg_press', 'hip_thrust'], upper: ['seated_cable_row', 'db_bench'], lower: ['leg_press', 'hip_thrust'], full: ['leg_press', 'lat_pulldown'], chest_tri: ['db_bench', 'cable_pushdown'], back_bi: ['lat_pulldown', 'db_curl'], shoulders_arms: ['seated_db_press', 'db_curl'], chest_back: ['db_bench', 'lat_pulldown'], cardio: ['bike', 'rower'] };
function heroExercise(jp) {
  const out = limitedIds(S().profile, S().customExercises);
  const ids = jp.prog ? PROGRAMME.days[jp.prog].short.map(i => i.id) : HERO_ART[jp.category] || HERO_ART.full;
  return ids.find(id => !out.has(id) && mediaFor(id)) || '';
}

export function renderHome() {
  wf.syncWeekPlan();
  const s = S();
  const due = store.backupDue();
  const h = new Date().getHours();
  const greet = T(h < 11 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');
  const minutes = quick.minutes || s.profile.sessionMin || 45;
  const rec = recoveryMap(s.history, { custom: s.customExercises, inputs: s.recoveryInputs });
  const jp = justPlan({ profile: s.profile, history: s.history, custom: s.customExercises, recoveryInputs: s.recoveryInputs, weekPlan: s.weekPlan, lang: s.settings.lang });
  const last = [...s.history].sort((a, b) => b.endedAt - a.endedAt)[0];
  const prs = allRecentPRs(s.history, s.customExercises, s.profile.weight, 4);
  const ready = suggestMuscles(rec);
  const { count, target } = weekStats();
  const lift = topLift(s.history, s.customExercises);
  const sess = jp.prog ? PROGRAMME.days[jp.prog] : null;
  // The programme comes in one or two lengths; a generated workout in any.
  const lengths = sess ? (sess.long.length ? [30, 60] : [30]) : [...new Set([15, 30, 45, 60, minutes])].sort((x, y) => x - y);
  const dur = sess ? (lengths.includes(quick.minutes) ? quick.minutes : 30) : minutes;
  return `
  ${s.active ? `<section class="card resume"><div><b>${T('Unfinished workout')}</b><p class="mute">${esc(s.active.name)} · ${fmtDur(wf.elapsedMs(s.active) / 1000)}</p></div><button class="btn" data-a="goActive">${T('Resume workout')}</button></section>` : ''}
  ${updateReady() && !s.active ? `<section class="card backup"><b>${T('A new version is ready')}</b><p class="mute small">${T('It takes a few seconds. Your data stays as it is.')}</p><div class="row"><button class="btn small" data-a="reloadApp">${T('Update')}</button></div></section>` : ''}
  ${due ? `<section class="card backup"><b>${T('Back up your workouts')}</b><p class="mute small">${due.never ? T('Your data is only on this device and has never been backed up.') : T('{0} new workouts since your last backup, {1} days ago.', due.fresh, due.days)}</p><div class="row"><button class="btn small" data-a="expJson">${T('Back up now')}</button><button class="btn small ghost" data-a="backupLater">${T('Remind me in 3 days')}</button></div></section>` : ''}
  ${s.profile.setup === false ? `<section class="card setupcard"><b>${T('Set up your profile')}</b><p class="mute small">${T('Add your weight, experience, goal and any limitations, so workouts fit you. Everything stays on this device.')}</p><div class="row"><button class="btn small" data-a="setupAgain">${T('Set up')}</button><button class="btn small ghost" data-a="setupDone">${T('Not now')}</button></div></section>` : ''}
  <section class="hero">
    <p class="hello">${esc([greet, s.profile.name].filter(Boolean).join(', '))} · ${esc(dateLabel(Date.now()))}</p>
    <h1${T(jp.name).length > 16 ? ' class="long"' : ''}>${T(jp.rest ? 'Next' : 'Today')}<br>${esc(T(jp.name))}</h1>
    <div class="herotop">${tileArt(heroExercise(jp))}
      <p class="why"><b>${sess ? T('{0} exercises', sess.short.length + (dur === 60 ? sess.long.length : 0)) : T('{0} min', dur)}</b>${esc(jp.why)}</p>
      ${sess ? '' : `<button class="link" data-a="viewRec" data-cat="${jp.category}">${T('See the plan')}</button>`}</div>
    <div class="mins"><p class="lbl">${T('How long do you have?')}</p>${chips(lengths.map(d => [d, d]), { name: 'minutes', selected: dur, action: 'quickPick' })}</div>
    ${sess ? `<button class="dome" data-a="progOpen" data-day="${jp.prog}" data-v="${dur}">${T('Start')}</button>` : `<button class="dome" data-a="startRec" data-cat="${jp.category}">${T('Start')}</button>`}
  </section>
  <div class="bento">
    <a class="tile sky sess" href="#review"><span><b class="num">${count}/${target}</b>${T(target === 1 ? 'session' : 'sessions')}</span>${ring(count / target)}</a>
    <a class="tile rose" href="#workout"><span>${T('Ready, estimated')}</span><b class="mid">${ready.length ? esc(cap(ready.slice(0, 3).map(g => T(cap(g)).toLowerCase()).join(', '))) : T('Rest first')}</b></a>
    <a class="tile navy" href="#progress"><span>${lift ? esc(lift.name) : T('Your best lift')}</span><b class="mid">${lift ? `${W(lift.weight)}${lift.step > 0 ? ` <small>+${wNum(lift.step)}</small>` : ''}` : T('Shows up after your first workout')}</b></a>
    <a class="tile lilac" href="#coach"><span class="hd">${T('Ask the coach')}${BUBBLE}</span><span>"${T('How many sets for chest?')}"</span></a>
  </div>
  ${jp.prog ? '' : `<section class="card"><div class="hd"><h3>${T('Your programme')}</h3><a href="#programme">${T('See all')} →</a></div><p class="mute small">${T('Next session')}: <b>${esc(PROGRAMME.days[nextProgrammeDay(s.history)].name)}</b> · ${T('Week {0}', programmeWeek(s.history))}</p>${progButtons(nextProgrammeDay(s.history))}</section>`}
  <section class="card">
    <div class="hd"><h3>${T('Quick workout')}</h3><button class="gym" data-a="pickGym">${esc(store.activeGym().name)} ▾</button></div>
    <p class="lbl">${T('How long do you have?')}</p>
    ${chips(DURATIONS.map(d => [d, d + "'"]), { name: 'minutes', selected: minutes, action: 'quickPick' })}
    <p class="lbl">${T('What to train')}</p>
    ${chips(QUICK_CATS.map(c => [c, c === 'ai' ? T('Just plan my workout') : T(CATEGORIES[c].name)]), { name: 'category', selected: quick.category, action: 'quickPick' })}
    <button class="btn big full" data-a="quickGen">${T('Generate workout')}</button>
  </section>
  <section class="card">
    <div class="hd"><h3>${T('Muscle recovery')}</h3><a href="#workout" data-a="goGen">${T('Workout')} →</a></div>
    <div class="recmap">${bodyMap({ fill: m => STATUS_COLORS[rec[m].status], interactive: true, labels: [T('Front'), T('Back')] })}</div>
    ${legend()}
    <p class="mute small center">${T('Tap a muscle for details.')}</p>${checkinRow()}
    <p class="mute small">${ready.length ? `${T('Ready')}: ${ready.map(g => esc(T(g[0].toUpperCase() + g.slice(1)))).join(', ')}. ` : ''}${T('Estimates only, not medical measurements.')}</p>
  </section>
  ${weekCard()}
  <section class="card">
    <h3>${T('Last workout')}</h3>
    ${last ? `<button class="rowlink" data-a="openSummary" data-id="${last.id}"><div><b>${esc(T(last.name))}</b><p class="mute">${esc(dateLabel(last.endedAt))} · ${fmtDur(wf.elapsedMs(last) / 1000)} · ${W(wf.summaryOf(last).stats.totalVolume)} · ~${Math.round(wf.summaryOf(last).calories.total)} ${T('kcal')}</p></div><span>›</span></button>` : `<p class="mute">${T('No workouts yet')}</p>`}
  </section>
  <section class="card">
    <h3>${T('Recent PRs')}</h3>
    ${prs.length ? `<ul class="list">${prs.map(p => `<li><b>${esc(p.name)}</b><span>${p.type === 'reps' ? p.value + ' ' + T('reps') : p.type === 'e1rm' ? 'e1RM ' + W(p.value) : W(p.value)}</span></li>`).join('')}</ul>` : `<p class="mute">${T('No workouts yet')}</p>`}
  </section>`;
}

export function progButtons(day) {
  const two = PROGRAMME.days[day].long.length;
  return `<div class="row wrap">${(two ? [30, 60] : [30]).map((v, i) => `<button class="btn${i ? ' ghost' : ''}" data-a="progOpen" data-day="${day}" data-v="${v}">${T('{0} min version', v)}</button>`).join('')}</div>`;
}
on('progOpen', el => { wf.programme(el.dataset.day, +el.dataset.v); go('plan'); });
on('setupDone', () => { store.update(st => { st.profile.setup = true; }); go(); });
on('backupLater', () => { store.update(st => { st.backup.snoozeUntil = Date.now() + 3 * 86400000; }); go(); });

// Training days this week against the plan, or against the usual frequency when there is no plan.
export function weekStats() {
  const s = S(), mon = localDate(startOfWeek());
  const done = new Set(s.history.filter(h => h.endedAt).map(h => localDate(new Date(h.endedAt))));
  const plan = s.weekPlan && s.weekPlan.weekStart === mon ? s.weekPlan : null;
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  return { done, plan, days, count: days.filter(d => done.has(d)).length, target: (plan ? plan.sessions.filter(x => x.status !== 'missed').length : parseInt(s.profile.freq)) || 4 };
}

export function weekCard() {
  const s = S(), today = localDate();
  const { done, plan, days } = weekStats();
  const names = s.settings.lang === 'id' ? ['S', 'S', 'R', 'K', 'J', 'S', 'M'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return `<section class="card"><div class="hd"><h3>${T('This week')}</h3><a href="#review">${T('Weekly review')} →</a></div>
    <div class="week">${days.map((d, i) => {
      const ps = plan?.sessions.find(x => x.date === d && x.status !== 'missed');
      const cls = done.has(d) ? 'done' : ps ? 'planned' : '';
      return `<div class="wd ${cls}${d === today ? ' today' : ''}"><span>${names[i]}</span><i></i><small>${ps ? esc(ps.prog ? sessionName(ps) : T(sessionName(ps)).split(' ')[0]) : ''}</small></div>`;
    }).join('')}</div></section>`;
}

on('quickPick', el => { quick[el.dataset.name] = el.dataset.name === 'minutes' ? +el.dataset.v : el.dataset.v; go(); });
on('quickGen', () => {
  const minutes = quick.minutes || S().profile.sessionMin || 45;
  wf.generate({ minutes, category: quick.category });
  go('plan');
});
on('startRec', el => begin(() => wf.generate({ minutes: quick.minutes || S().profile.sessionMin || 45, category: el.dataset.cat })));
on('viewRec', el => { wf.generate({ minutes: quick.minutes || S().profile.sessionMin || 45, category: el.dataset.cat }); go('plan'); });
on('goActive', () => go('active'));
on('goGen', () => go('workout'));
on('openSummary', el => { store.update(st => { st.lastSummaryId = el.dataset.id; }); go('summary'); });
on('pickGym', () => import('./workout.js').then(m => m.gymPicker()));
