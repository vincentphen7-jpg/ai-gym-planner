// App shell: routing, navigation, theme, offline/PWA wiring.
import * as store from './store.js';
import { setLang, T } from './i18n.js';
import { bindGlobal, S, $, closeModal, on, toast } from './ui/common.js';
import { renderHome } from './ui/home.js';
import { renderGenerator, renderPlan, renderWeek, renderTemplates, renderProgramme } from './ui/workout.js';
import { renderLibrary } from './ui/library.js';
import { renderReview } from './ui/review.js';
import { syncWeekPlan } from './workflow.js';
import { renderActive, renderRest, tick, tickRest } from './ui/active.js';
import { renderSummary } from './ui/summary.js';
import { renderProgress } from './ui/progress.js';
import { renderCoach, scrollEnd } from './ui/coach.js';
import { renderProfile } from './ui/profile.js';
import { localDate } from './engine/util.js';

const VIEWS = {
  home: renderHome, workout: renderGenerator, plan: renderPlan, week: renderWeek, library: renderLibrary, templates: renderTemplates,
  programme: renderProgramme, review: renderReview, active: renderActive, summary: renderSummary, progress: renderProgress, coach: renderCoach, profile: renderProfile,
};
const TAB_OF = { home: 'home', summary: 'home', workout: 'workout', plan: 'workout', week: 'workout', library: 'workout', templates: 'workout', programme: 'workout', review: 'progress', active: 'workout', progress: 'progress', coach: 'coach', profile: 'profile' };
const NAV = [['home', 'Home', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'], ['workout', 'Workout', 'M2 9h3v6H2zM19 9h3v6h-3zM6 6h3v12H6zM15 6h3v12h-3zM9 11h6v2H9z'], ['progress', 'Progress', 'M4 20V10M10 20V4M16 20v-7M22 20H2'], ['coach', 'AI Coach', 'M4 5h16v11H8l-4 4z'], ['profile', 'Profile', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0']];

let route = null, lastDay = localDate();
export function current() { return route; }
export function go(to) {
  if (to && to !== route) { location.hash = to; return; } // hashchange renders
  render();
}
function render() {
  const r = (location.hash.slice(1) || 'home');
  route = VIEWS[r] ? r : 'home';
  const main = $('#main');
  const same = main.dataset.route === route;
  const y = same ? window.scrollY : 0;
  const focusId = document.activeElement?.id;
  try { main.innerHTML = VIEWS[route](); }
  catch (e) { console.error(e); main.innerHTML = `<section class="card"><h2>Something went wrong</h2><p class="mute">${String(e.message).replace(/</g, '&lt;')}</p><a class="btn" href="#home">Home</a></section>`; }
  main.dataset.route = route;
  document.body.dataset.route = route;
  renderNav(); renderRest();
  window.scrollTo(0, y);
  if (focusId && same) { const el = document.getElementById(focusId); if (el && el.tagName === 'INPUT' && el.type === 'search') { el.focus(); const v = el.value; el.value = ''; el.value = v; } }
  if (route === 'coach' && !same) scrollEnd();
}
function renderNav() {
  const tab = TAB_OF[route];
  const a = S().active;
  $('#nav').innerHTML = NAV.map(([k, l, d]) => `<a href="#${k === 'workout' && a ? 'active' : k}" class="${tab === k ? 'on' : ''}" aria-label="${T(l)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${T(l)}</span>${k === 'workout' && a ? '<i class="live"></i>' : ''}</a>`).join('');
}

export function applyTheme() {
  const t = S().settings.theme;
  const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t !== 'light';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.amoled = t === 'amoled' ? '1' : '';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'amoled' ? '#000000' : dark ? '#100f1d' : '#ffffff';
  try { localStorage.setItem('gymplanner.theme', [document.documentElement.dataset.theme, t === 'amoled' ? '1' : ''].join()); } catch {} // read by index.html before the first paint
}

on('reloadApp', () => { store.save(true); location.reload(); });
let deferredInstall = null;
export function installPrompt() { return deferredInstall; }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
import('./ui/common.js').then(({ on }) => on('install', async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); }));

function boot() {
  store.load();
  setLang(S().settings.lang);
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  bindGlobal(); syncWeekPlan();
  window.addEventListener('hashchange', () => { closeModal(); render(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  render();
  setInterval(() => { tickRest(); if (route === 'active') tick(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; tickRest(); const d = localDate(); if (d !== lastDay) { lastDay = d; syncWeekPlan(); } if (route === 'active' || route === 'home') render(); });
  // Offline support: service worker (ignored where not allowed, e.g. sandboxed previews).
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const had = !!navigator.serviceWorker.controller; // not on the very first visit
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast(T('A new version is ready'), { a: 'reloadApp', label: T('Update') }); });
    navigator.serviceWorker.register('./sw.js').catch(() => {});
    // Movement pictures (about 2.5 MB) are saved for offline use after the app itself is ready.
    if (!navigator.connection?.saveData) navigator.serviceWorker.ready.then(r => import('./data/media.js').then(m => r.active?.postMessage({ media: m.ARTS.map(m.mediaFile) }))).catch(() => {});
  }
  window.__gym = { store, go };
}
boot();
