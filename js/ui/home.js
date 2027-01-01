import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, TN } from '../i18n.js';
import { esc, S, on, W, wNum, chips, dateLabel, prText } from './common.js';
import { bodyMap } from './bodymap.js';
import { recoveryMap, STATUS_COLORS, STATUS_LABEL, suggestMuscles } from '../engine/recovery.js';
import { justPlan } from '../engine/generator.js';
import { allRecentPRs } from '../engine/progression.js';
import { fmtDur, startOfWeek, localDate, addDays } from '../engine/util.js';
import { DAYS, followedId, programmeOfDay, DEFAULT_PROGRAMME } from '../data/programme.js';
import { mediaFor } from '../data/media.js';
import { limitedIds } from '../engine/limits.js';
import { topLift } from '../engine/review.js';
import { tileArt } from './demo.js';
import { begin } from './start.js';
import { checkinRow } from './recovery.js';
import { go, updateReady } from '../app.js';
import { setPane } from './active.js';

export const QUICK_CATS = ['ai', 'push', 'pull', 'legs', 'upper', 'lower', 'full', 'chest_tri', 'back_bi', 'shoulders_arms', 'cardio'];
let quick = { minutes: null };

export function statusLabel(st) { return T(STATUS_LABEL[st]); }
export function legend() { return `<div class="legend">${Object.entries(STATUS_COLORS).map(([k, c]) => `<span><i style="background:${c}"></i>${statusLabel(k)}</span>`).join('')}</div>`; }

const cap = x => x[0].toUpperCase() + x.slice(1);
const BUBBLE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg>';
const ring = f => `<svg class="ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="33"/>${f > 0 ? `<circle class="on" cx="40" cy="40" r="33" pathLength="100" stroke-dasharray="${Math.min(100, f * 100)} 100" transform="rotate(-90 40 40)"/>` : ''}</svg>`;
// The drawing on the big tile: a typical exercise of that workout that the person can do.
const HERO_ART = { push: ['db_bench', 'seated_db_press'], pull: ['lat_pulldown', 'seated_cable_row'], legs: ['leg_press', 'hip_thrust'], upper: ['seated_cable_row', 'db_bench'], lower: ['leg_press', 'hip_thrust'], full: ['leg_press', 'lat_pulldown'], chest_tri: ['db_bench', 'cable_pushdown'], back_bi: ['lat_pulldown', 'db_curl'], shoulders_arms: ['seated_db_press', 'db_curl'], chest_back: ['db_bench', 'lat_pulldown'], cardio: ['bike', 'rower'] };
function heroExercise(jp) {
  const out = limitedIds(S().profile, S().customExercises);
  const ids = jp.prog ? DAYS[jp.prog].short.map(i => i.id) : HERO_ART[jp.category] || HERO_ART.full;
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
  const jp = justPlan({ profile: s.profile, history: s.history, custom: s.customExercises, recoveryInputs: s.recoveryInputs, weekPlan: s.weekPlan });
  const last = [...s.history].sort((a, b) => b.endedAt - a.endedAt)[0];
  const prs = allRecentPRs(s.history, s.customExercises, s.profile.weight, 4);
  const ready = suggestMuscles(rec);
  const { count, target } = weekStats();
  const lift = topLift(s.history, s.customExercises);
  const sess = jp.prog ? DAYS[jp.prog] : null;
  // The programme comes in one or two lengths; a generated workout in any.
  const lengths = sess ? (sess.long.length ? [30, 60] : [30]) : [...new Set([15, 30, 45, 60, minutes])].sort((x, y) => x - y);
  const dur = sess ? (lengths.includes(quick.minutes) ? quick.minutes : 30) : minutes;
  return `
  ${s.active ? `<section class="card resume"><div><b>${T('Unfinished workout')}</b><p class="mute">${esc(TN(s.active.name))} · ${fmtDur(wf.elapsedMs(s.active) / 1000)}</p></div><button class="btn" data-a="goActive">${T('Resume workout')}</button></section>` : ''}
  ${updateReady() && !s.active ? `<section class="card backup"><b>${T('A new version is ready')}</b><p class="mute small">${T('It takes a few seconds. Your data stays as it is.')}</p><div class="row"><button class="btn small" data-a="reloadApp">${T('Update')}</button></div></section>` : ''}
  ${due ? `<section class="card backup"><b>${T('Back up your workouts')}</b><p class="mute small">${due.never ? T('Your data is only on this device and has never been backed up.') : T('{0} new workouts since your last backup, {1} days ago.', due.fresh, due.days)}</p><div class="row"><button class="btn small" data-a="expJson">${T('Back up now')}</button><button class="btn small ghost" data-a="backupLater">${T('Remind me in 3 days')}</button></div></section>` : ''}
  ${s.profile.setup === false ? `<section class="card setupcard"><b>${T('Set up your profile')}</b><p class="mute small">${T('Add your weight, experience, goal and any limitations, so workouts fit you. Everything stays on this device.')}</p><div class="row"><button class="btn small" data-a="setupAgain">${T('Set up')}</button><button class="btn small ghost" data-a="setupDone">${T('Not now')}</button></div></section>` : ''}
  <section class="hero">
    <p class="hello">${esc([greet, s.profile.name].filter(Boolean).join(', '))} · ${esc(dateLabel(Date.now()))}</p>
    <h1${T(jp.name).length > 16 ? ' class="long"' : ''}>${T(jp.rest ? 'Next' : 'Today')}<br>${esc(T(jp.name))}</h1>
    <div class="herotop">${tileArt(heroExercise(jp))}
      <p class="why"><b>${sess ? T('{0} exercises', sess.short.length + (dur === 60 ? sess.long.length : 0) + (sess.cardio ? 1 : 0)) : T('{0} min', dur)}</b>${esc(T(jp.why))}</p>
      ${sess ? '' : `<button class="link" data-a="viewRec" data-cat="${jp.category}">${T('See the plan')}</button>`}</div>
    <div class="mins"><p class="lbl">${T('How long do you have?')}</p>${chips(lengths.map(d => [d, d]), { name: 'minutes', selected: dur, action: 'quickPick' })}</div>
    ${sess ? `<button class="dome" data-a="progOpen" data-day="${jp.prog}" data-v="${dur}">${T('Start')}</button>` : `<button class="dome" data-a="startRec" data-cat="${jp.category}">${T('Start')}</button>`}
  </section>
  <div class="bento">
    <a class="tile sky sess" href="#review"><span><b class="num">${count}/${target}</b>${T(target === 1 ? 'session' : 'sessions')}</span>${ring(count / target)}</a>
    <a class="tile lime" href="#workout"><span>${T('Ready, estimated')}</span><b class="mid">${ready.length ? esc(cap(ready.slice(0, 3).map(g => T(cap(g)).toLowerCase()).join(', '))) : T('Rest first')}</b></a>
    <a class="tile navy" href="#progress"><span>${lift ? esc(lift.name) : T('Your best lift')}</span><b class="mid">${lift ? `${W(lift.weight)}${lift.step > 0 ? ` <small>+${wNum(lift.step)}</small>` : ''}` : T('Shows up after your first workout')}</b></a>
    <a class="tile lime" href="#coach"><span class="hd">${T('Ask the coach')}${BUBBLE}</span><span>"${T('How many sets for chest?')}"</span></a>
  </div>
  <nav class="row wrap others" aria-label="${T('Something else?')}"><a class="btn ghost" href="#workout">${T('Choose it myself')}</a>${followedId(s.weekPlan) ? `<a class="btn ghost" href="#programme">${T('Your programme')}</a>` : `<a class="btn ghost" href="#programmes">${T('Ready-made programmes')}</a>`}</nav>
  <section class="card">
    <div class="hd"><h3>${T('Muscle recovery')}</h3><a href="#workout" data-a="goGen">${T('Workout')} →</a></div>
    <div class="recmap">${bodyMap({ fill: m => STATUS_COLORS[rec[m].status], interactive: true, labels: [T('Front'), T('Back')] })}</div>
    ${legend()}
    <p class="mute small center">${T('Tap a muscle for details.')}</p>${checkinRow()}
    <p class="mute small">${ready.length ? `${T('Ready')}: ${ready.map(g => esc(T(g[0].toUpperCase() + g.slice(1)))).join(', ')}. ` : ''}${T('Estimates only, not medical measurements.')}</p>
  </section>
  ${weekCard()}
  ${last ? `<section class="card">
    <h3>${T('Last workout')}</h3>
    <button class="rowlink" data-a="openSummary" data-id="${esc(last.id)}"><div><b>${esc(TN(last.name))}</b><p class="mute">${esc(dateLabel(last.endedAt))} · ${fmtDur(wf.elapsedMs(last) / 1000)} · ${W(wf.summaryOf(last).stats.totalVolume)} · ~${Math.round(wf.summaryOf(last).calories.total)} ${T('kcal')}</p></div><span>›</span></button>
  </section>` : ''}
  ${prs.length ? `<section class="card"><h3>${T('Recent PRs')}</h3><ul class="list">${prs.map(p => `<li><b>${esc(p.name)}</b><span>${prText(p)}</span></li>`).join('')}</ul></section>` : ''}`;
}

export function progButtons(day) {
  const two = DAYS[day].long.length;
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

const SHORT = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower', full: 'Full', chest_back: 'Chest', shoulders_arms: 'Arms', cardio: 'Cardio' };
export function weekCard() {
  const s = S(), today = localDate();
  const { done, plan, days } = weekStats();
  const names = s.settings.lang === 'id' ? ['S', 'S', 'R', 'K', 'J', 'S', 'M'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return `<section class="card"><div class="hd"><h3>${T('This week')}</h3><a href="#review">${T('Weekly review')} →</a></div>
    <div class="week">${days.map((d, i) => {
      const ps = plan?.sessions.find(x => x.date === d && x.status !== 'missed');
      const cls = done.has(d) ? 'done' : ps ? 'planned' : '';
      return `<div class="wd ${cls}${d === today ? ' today' : ''}"><span>${names[i]}</span><i></i><small>${ps ? esc(ps.prog !== 'extra' && programmeOfDay(ps.prog) === DEFAULT_PROGRAMME ? T(DAYS[ps.prog].name) : T(SHORT[ps.category] || 'Workout')) : ''}</small></div>`;
    }).join('')}</div></section>`;
}

on('quickPick', el => { quick[el.dataset.name] = el.dataset.name === 'minutes' ? +el.dataset.v : el.dataset.v; go(); });
on('startRec', el => begin(() => wf.generate({ minutes: quick.minutes || S().profile.sessionMin || 45, category: el.dataset.cat })));
on('viewRec', el => { wf.generate({ minutes: quick.minutes || S().profile.sessionMin || 45, category: el.dataset.cat }); go('plan'); });
on('goActive', () => { setPane(0); go('active'); });
on('goGen', () => go('workout'));
on('openSummary', el => { store.update(st => { st.lastSummaryId = el.dataset.id; }); go('summary'); });
on('pickGym', () => import('./workout.js').then(m => m.gymPicker()));
