// App shell: routing, navigation, theme, offline/PWA wiring.
import * as store from './store.js';
import { setLang, T } from './i18n.js';
import { bindGlobal, S, $, closeModal, focusMark, on, toast, undoRemoved } from './ui/common.js';
import { renderHome } from './ui/home.js';
import { renderGenerator, renderPlan, renderWeek, renderTemplates, renderProgramme, renderProgrammes } from './ui/workout.js';
import { renderLibrary } from './ui/library.js';
import { renderReview } from './ui/review.js';
import { syncWeekPlan } from './workflow.js';
import './ui/start.js';
import { renderActive, renderRest, tick, tickRest, watchSwipe } from './ui/active.js';
import { renderSummary } from './ui/summary.js';
import { renderProgress } from './ui/progress.js';
import { renderCoach, scrollEnd } from './ui/coach.js';
import { renderProfile } from './ui/profile.js';
import { isNew, renderWelcome } from './ui/welcome.js';
import { noteError } from './ui/report.js';
import { watchKeyboard } from './ui/keyboard.js';
import { localDate } from './engine/util.js';
import { downloadText } from './ui/common.js';

const VIEWS = {
  home: renderHome, workout: renderGenerator, plan: renderPlan, week: renderWeek, library: renderLibrary, templates: renderTemplates,
  programme: renderProgramme, programmes: renderProgrammes, review: renderReview, active: renderActive, summary: renderSummary, progress: renderProgress, coach: renderCoach, profile: renderProfile, welcome: renderWelcome,
};
const TAB_OF = { home: 'home', summary: 'home', workout: 'workout', plan: 'workout', week: 'workout', library: 'workout', templates: 'workout', programme: 'workout', programmes: 'workout', review: 'progress', active: 'workout', progress: 'progress', coach: 'coach', profile: 'profile' };
const NAV = [['home', 'Home', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'], ['workout', 'Workout', 'M2 9h3v6H2zM19 9h3v6h-3zM6 6h3v12H6zM15 6h3v12h-3zM9 11h6v2H9z'], ['progress', 'Progress', 'M4 20V10M10 20V4M16 20v-7M22 20H2'], ['coach', 'AI Coach', 'M4 5h16v11H8l-4 4z'], ['profile', 'Profile', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0']];

// What the screen is called, for the tab, the task switcher and screen readers.
const TITLE = { home: 'Home', workout: 'Workout', plan: 'Plan', week: 'Week', library: 'Library', templates: 'Templates', programme: 'Programme', programmes: 'Programmes', review: 'Weekly review', active: 'Workout in progress', summary: 'Workout summary', progress: 'Progress', coach: 'AI Coach', profile: 'Profile', welcome: 'Welcome' };

let route = null, lastDay = localDate();
let booted = false;
export function current() { return route; }
export function go(to) {
  if (to && to !== route) { location.hash = to; return; } // hashchange renders
  render();
}
function render() {
  const r = (location.hash.slice(1) || 'home');
  route = VIEWS[r] ? r : 'home';
  if (route === 'home' && isNew(S())) { history.replaceState(null, '', '#welcome'); route = 'welcome'; }
  const main = $('#main');
  const same = main.dataset.route === route;
  const y = same ? window.scrollY : 0;
  const focusId = document.activeElement?.id, refocus = same && main.contains(document.activeElement) ? focusMark() : null;
  try { main.innerHTML = VIEWS[route](); }
  catch (e) { console.error(e); noteError(e); main.innerHTML = `<section class="card"><h2>${T('Something went wrong')}</h2><p class="mute">${T('Your data is still saved.')}</p><p class="mute small">${String(e.message).replace(/[<&]/g, '')}</p><div class="row wrap"><a class="btn" href="#home">${T('Home')}</a><button class="btn ghost" data-a="report">${T('Report a problem')}</button></div></section>`; }
  main.dataset.route = route;
  document.body.dataset.route = route;
  document.title = `${T(TITLE[route])} · AI Gym Planner`;
  renderNav(); renderRest(); themeColor();
  window.__booted = true;
  window.scrollTo(0, y);
  if (focusId && same) { const el = document.getElementById(focusId); if (el && el.tagName === 'INPUT' && el.type === 'search') { el.focus(); const v = el.value; el.value = ''; el.value = v; } }
  refocus?.(); if (!same && booted) main.focus({ preventScroll: true }); booted = true; // so a screen reader starts at the new screen
  if (route === 'coach' && !same) scrollEnd();
}
function renderNav() {
  const tab = TAB_OF[route];
  const a = S().active;
  $('#nav').setAttribute('aria-label', T('Main menu'));
  $('#nav').innerHTML = NAV.map(([k, l, d]) => `<a href="#${k === 'workout' && a ? 'active' : k}" class="${tab === k ? 'on' : ''}"${tab === k ? ' aria-current="page"' : ''} aria-label="${T(l)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${T(l)}</span>${k === 'workout' && a ? '<i class="live"></i>' : ''}</a>`).join('');
}

// The phone's own bar at the top takes the colour of the screen.
export function themeColor() { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.body).backgroundColor; }
export function applyTheme() {
  const t = S().settings.theme;
  const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t !== 'light';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.amoled = t === 'amoled' ? '1' : '';
  themeColor();
  try { localStorage.setItem('gymplanner.theme', [document.documentElement.dataset.theme, t === 'amoled' ? '1' : ''].join()); } catch {} // read by index.html before the first paint
}

// ---- app updates ----
// A new version waits in the background. It is offered when no workout is running and only starts after a tap.
let waiting = null, reloading = false;
export const updateReady = () => !!waiting;
const offer = () => { if (waiting && !S().active) toast(T('A new version is ready'), { a: 'reloadApp', label: T('Update') }); };
function found(w) { waiting = w; offer(); if (route === 'home' || route === 'profile') render(); }
on('undoDel', () => { if (undoRemoved()) { toast(T('It is back')); render(); } });
on('reloadApp', () => {
  if (S().active) { toast(T('Finish your workout first. The update waits.')); return; }
  store.flush(); reloading = true;
  if (waiting?.state === 'installed') { waiting.postMessage('update'); setTimeout(() => location.reload(), 4000); } else location.reload();
});
function watchUpdates() {
  const sw = navigator.serviceWorker, had = !!sw.controller; // not on the very first visit
  sw.addEventListener('controllerchange', () => {
    if (reloading) { location.reload(); return; }
    if (had) found({}); // another window updated; this one keeps running until its own tap
  });
  let checked = Date.now();
  sw.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    const track = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) found(w); });
    if (reg.waiting && sw.controller) found(reg.waiting);
    track(reg.installing); reg.addEventListener('updatefound', () => track(reg.installing));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checked > 6 * 36e5) { checked = Date.now(); reg.update().catch(() => {}); } });
  }).catch(() => {});
}

// ---- saving problems and recovered data ----
let failT = null;
function showHealth() {
  const h = store.getHealth(); clearTimeout(failT);
  const paint = () => {
    const f = store.getHealth(); let el = $('#health'); const n = f.notices;
    if (!f.failing && !n.length) { el?.remove(); return; }
    if (!el) { el = document.createElement('section'); el.id = 'health'; el.setAttribute('role', 'alert'); $('#main').before(el); }
    const what = { history: 'workouts', active: 'the running workout', templates: 'templates', gyms: 'gyms', customExercises: 'custom exercises' };
    const line = x => x.k === 'recovered' ? T('Your data could not be read from the normal place, so it was restored from the safety copy: {0} workouts.', x.n)
      : x.k === 'damaged' ? T('Saved data on this device was damaged and could not be read. The original was kept.')
      : x.k === 'locked' ? T('Your workouts are stored safely, but cannot be read right now. Close the app and open it again. New workouts are kept.')
      : T('Some saved entries were damaged and left out ({0}). The original was kept.', x.list.map(i => `${i.n} ${T(what[i.k] || 'other')}`).join(', '));
    el.innerHTML = f.failing ? `<b>⚠ ${T('Saving failed')}</b><p>${T('Your latest changes are only in memory and are lost when you close the app. Export a backup now, or free some space on this device.')}</p><div class="row wrap"><button class="btn small" data-a="expJson">${T('Export JSON')}</button><button class="btn small ghost" data-a="saveRetry">${T('Try again')}</button></div>`
      : `${n.map(x => `<p>${line(x)}</p>`).join('')}<div class="row wrap">${n.some(x => x.k === 'damaged' || x.k === 'entries') ? `<button class="btn small" data-a="expDamaged">${T('Download the original')}</button>` : ''}<button class="btn small ghost" data-a="healthOk">OK</button></div>`;
  };
  if (h.failing) failT = setTimeout(paint, 1200); else paint();
}
on('saveRetry', async () => { store.save(true); await store.mirror(); const bad = store.getHealth().failing; if (!bad) showHealth(); toast(T(bad ? 'Saving failed' : 'Saved')); });
on('expDamaged', () => downloadText(`gym-damaged-${localDate()}.json`, store.damagedText() || '', 'application/json'));
on('healthOk', () => store.dismissNotices());
let deferredInstall = null;
export function installPrompt() { return deferredInstall; }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
on('install', async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); });

async function boot() {
  store.load();
  store.onHealth(showHealth);
  await store.ready();
  setLang(S().settings.lang);
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  bindGlobal(); watchKeyboard(); watchSwipe($('#main')); syncWeekPlan();
  window.addEventListener('hashchange', () => { closeModal(); render(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  render(); showHealth();
  store.subscribe((_, from) => { if (from !== 'other') return; setLang(S().settings.lang); applyTheme(); render(); }); // changed in another window
  setTimeout(() => store.checkCopy(), 800);
  setInterval(() => { tickRest(); if (route === 'active') tick(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; tickRest(); const d = localDate(); if (d !== lastDay) { lastDay = d; syncWeekPlan(); } if (route === 'active' || route === 'home') render(); });
  // Offline support: service worker (ignored where not allowed, e.g. sandboxed previews).
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    watchUpdates();
    // Movement pictures (about 2.5 MB) are saved for offline use after the app itself is ready.
    if (!navigator.connection?.saveData) navigator.serviceWorker.ready.then(r => import('./data/media.js').then(m => r.active?.postMessage({ media: m.ARTS.map(m.mediaFile) }))).catch(() => {});
  }
  window.__gym = { store, go };
}
boot();
