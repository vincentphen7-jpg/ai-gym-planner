import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, ML } from '../i18n.js';
import { esc, S, on, W, chips, dateLabel, toast } from './common.js';
import { bodyMap } from './bodymap.js';
import { recoveryMap, STATUS_COLORS, suggestMuscles } from '../engine/recovery.js';
import { justPlan, DURATIONS, CATEGORIES } from '../engine/generator.js';
import { allRecentPRs } from '../engine/progression.js';
import { fmtDur, startOfWeek, localDate, addDays } from '../engine/util.js';
import { sessionName } from '../engine/weekly.js';
import { PROGRAMME } from '../data/programme.js';
import { nextProgrammeDay, programmeWeek } from '../engine/programme.js';
import { go } from '../app.js';

export const QUICK_CATS = ['ai', 'push', 'pull', 'legs', 'upper', 'lower', 'full', 'chest_tri', 'back_bi', 'shoulders_arms', 'cardio'];
let quick = { minutes: null, category: 'ai' };

export function statusLabel(st) { return T({ ready: 'Ready', recent: 'Recently trained', fatigued: 'Potentially fatigued', high: 'High load', none: 'Not recently trained' }[st]); }
export function legend() { return `<div class="legend">${Object.entries(STATUS_COLORS).map(([k, c]) => `<span><i style="background:${c}"></i>${statusLabel(k)}</span>`).join('')}</div>`; }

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
  return `
  <header class="top"><div><p class="mute">${esc([greet, s.profile.name].filter(Boolean).join(', '))}</p><h1>${esc(dateLabel(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }))}</h1></div>
    <button class="gym" data-a="pickGym">${esc(store.activeGym().name)} ▾</button></header>
  ${s.active ? `<section class="card resume"><div><b>${T('Unfinished workout')}</b><p class="mute">${esc(s.active.name)} · ${fmtDur(wf.elapsedMs(s.active) / 1000)}</p></div><button class="btn" data-a="goActive">${T('Resume workout')}</button></section>` : ''}
  ${due ? `<section class="card backup"><b>${T('Back up your workouts')}</b><p class="mute small">${due.never ? T('Your data is only on this device and has never been backed up.') : T('{0} new workouts since your last backup, {1} days ago.', due.fresh, due.days)}</p><div class="row"><button class="btn small" data-a="expJson">${T('Back up now')}</button><button class="btn small ghost" data-a="backupLater">${T('Remind me in 3 days')}</button></div></section>` : ''}
  ${s.profile.setup === false ? `<section class="card setupcard"><b>${T('Set up your profile')}</b><p class="mute small">${T('Add your weight, experience, goal and any limitations, so workouts fit you. Everything stays on this device.')}</p><div class="row"><a class="btn small" href="#profile">${T('Set up')}</a><button class="btn small ghost" data-a="setupDone">${T('Not now')}</button></div></section>` : ''}
  <section class="card hero">
    <p class="eyebrow">${jp.prog ? T('Your programme') + ' · ' + T('Week {0}', programmeWeek(s.history)) : T("Today's recommendation")}</p>
    <h2>${esc(T(jp.name))}</h2>
    <p class="mute">${esc(jp.why)}</p>
    ${jp.prog ? progButtons(jp.prog) : `<div class="row"><button class="btn big" data-a="startRec" data-cat="${jp.category}">${T('Start workout')} · ${minutes} ${T('min')}</button><button class="btn ghost" data-a="viewRec" data-cat="${jp.category}">${T('Plan')}</button></div>`}
  </section>
  ${jp.prog ? '' : `<section class="card"><div class="hd"><h3>${T('Your programme')}</h3><a href="#programme">${T('See all')} →</a></div><p class="mute small">${T('Next session')}: <b>${esc(PROGRAMME.days[nextProgrammeDay(s.history)].name)}</b> · ${T('Week {0}', programmeWeek(s.history))}</p>${progButtons(nextProgrammeDay(s.history))}</section>`}
  <section class="card">
    <h3>${T('Quick workout')}</h3>
    <p class="lbl">${T('How long do you have?')}</p>
    ${chips(DURATIONS.map(d => [d, d + "'"]), { name: 'minutes', selected: minutes, action: 'quickPick' })}
    <p class="lbl">${T('What to train')}</p>
    ${chips(QUICK_CATS.map(c => [c, c === 'ai' ? T('Just plan my workout') : T(CATEGORIES[c].name)]), { name: 'category', selected: quick.category, action: 'quickPick' })}
    <button class="btn big full" data-a="quickGen">${T('Generate workout')}</button>
  </section>
  <section class="card">
    <div class="hd"><h3>${T('Muscle recovery')}</h3><a href="#workout" data-a="goGen">${T('Workout')} →</a></div>
    ${bodyMap({ fill: m => STATUS_COLORS[rec[m].status], labels: [T('Front'), T('Back')] })}
    ${legend()}
    <p class="mute small">${ready.length ? `${T('Ready')}: ${ready.map(g => esc(T(g[0].toUpperCase() + g.slice(1)))).join(', ')}. ` : ''}${T('Estimates only, not medical measurements.')}</p>
  </section>
  ${weekCard()}
  <section class="card">
    <h3>${T('Last workout')}</h3>
    ${last ? `<button class="rowlink" data-a="openSummary" data-id="${last.id}"><div><b>${esc(T(last.name))}</b><p class="mute">${esc(dateLabel(last.endedAt))} · ${fmtDur((last.endedAt - last.startedAt - (last.pausedMs || 0)) / 1000)} · ${W(last.summary?.stats.totalVolume || 0)} · ~${Math.round(last.summary?.calories.total || 0)} ${T('kcal')}</p></div><span>›</span></button>` : `<p class="mute">${T('No workouts yet')}</p>`}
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

export function weekCard() {
  const s = S();
  const mon = localDate(startOfWeek());
  const today = localDate();
  const done = new Set(s.history.filter(h => h.endedAt).map(h => localDate(new Date(h.endedAt))));
  const plan = s.weekPlan && s.weekPlan.weekStart === mon ? s.weekPlan : null;
  const target = plan ? plan.sessions.filter(x => x.status !== 'missed').length : parseInt(s.profile.freq) || 4;
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const count = days.filter(d => done.has(d)).length;
  const names = s.settings.lang === 'id' ? ['S', 'S', 'R', 'K', 'J', 'S', 'M'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return `<section class="card"><div class="hd"><h3>${T('This week')}</h3><b class="big-num">${count}<small>/${target}</small></b></div>
    <div class="week">${days.map((d, i) => {
      const ps = plan?.sessions.find(x => x.date === d && x.status !== 'missed');
      const cls = done.has(d) ? 'done' : ps ? 'planned' : '';
      return `<div class="wd ${cls}${d === today ? ' today' : ''}"><span>${names[i]}</span><i></i><small>${ps ? esc(ps.prog ? sessionName(ps) : T(sessionName(ps)).split(' ')[0]) : ''}</small></div>`;
    }).join('')}</div><a class="more" href="#review">${T('Weekly review')} →</a></section>`;
}

on('quickPick', el => { quick[el.dataset.name] = el.dataset.name === 'minutes' ? +el.dataset.v : el.dataset.v; go(); });
on('quickGen', () => {
  const minutes = quick.minutes || S().profile.sessionMin || 45;
  wf.generate({ minutes, category: quick.category });
  go('plan');
});
on('startRec', el => { wf.generate({ minutes: quick.minutes || S().profile.sessionMin || 45, category: el.dataset.cat }); if (!S().draft.exercises.length) return go('plan'); wf.startFromDraft(); go('active'); });
on('viewRec', el => { wf.generate({ minutes: quick.minutes || S().profile.sessionMin || 45, category: el.dataset.cat }); go('plan'); });
on('goActive', () => go('active'));
on('goGen', () => go('workout'));
on('openSummary', el => { store.update(st => { st.lastSummaryId = el.dataset.id; }); go('summary'); });
on('pickGym', () => import('./workout.js').then(m => m.gymPicker()));
