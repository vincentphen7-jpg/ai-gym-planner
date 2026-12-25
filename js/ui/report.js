// "Report a problem". Nothing is sent by the app: the person reads the text and chooses where it goes.
import { T } from '../i18n.js';
import { S, on, esc, modal, closeModal, toast, $ } from './common.js';
import * as store from '../store.js';
import { VERSION } from '../version.js';

const REPO = 'https://github.com/vincentphen7-jpg/ai-gym-planner/issues/new';
const errors = []; // the last few, in memory only
export function noteError(e) { const m = String(e?.message || e || 'unknown').slice(0, 200), at = String(e?.stack || '').split('\n').find(l => /\.js/.test(l))?.trim().replace(/https?:\/\/[^/]+\/(?:[^/]+\/)*?(?=js\/)/, '').slice(0, 120) || ''; if (errors.at(-1) !== `${m} ${at}`.trim()) errors.push(`${m} ${at}`.trim()); if (errors.length > 5) errors.shift(); }
if (typeof window !== 'undefined') { window.addEventListener('error', e => { if (e.message) noteError(e.error || e.message); }); window.addEventListener('unhandledrejection', e => noteError(e.reason)); }

// Technical details only: no name, weight, limitations, notes or workouts.
export function details() {
  const h = store.getHealth(), s = S();
  return [`${T('App')}: ${VERSION}`, `${T('Browser')}: ${navigator.userAgent}`, `${T('Screen')}: ${innerWidth} × ${innerHeight}, ${T(matchMedia('(display-mode: standalone)').matches ? 'installed' : 'in the browser')}`, `${T('Settings')}: ${s.settings.lang}, ${s.settings.units}, ${s.settings.theme}`, `${T('Saving')}: ${T(h.failing ? 'failing' : 'working')}${h.error ? ` (${h.error})` : ''}`, `${T('Page')}: ${location.hash || '#home'}`, ...errors.map(e => `${T('Error')}: ${e}`)].join('\n');
}
export const reportText = (what, tech) => `${what.trim() || '-'}${tech ? `\n\n---\n${tech}` : ''}`;
const now = () => reportText($('#repWhat').value, $('#repTech').checked ? $('#repDetails').textContent : '');
export function openReport() {
  modal(`<h2>${T('Report a problem')}</h2><div class="form"><label>${T('What happened, and what did you expect?')}<textarea id="repWhat" rows="5" maxlength="2000"></textarea></label>
    <label class="switch"><input type="checkbox" id="repTech" checked> ${T('Add technical details')}</label></div>
    <details><summary>${T('See the details')}</summary><pre class="dump" id="repDetails">${esc(details())}</pre></details>
    <p class="mute small">${T('Your name, body data, limitations and workouts are not in it. The app sends nothing by itself.')}</p>
    <div class="stack-list choices">${navigator.share ? `<button class="btn full" data-a="repShare">${T('Share')}…</button>` : ''}<button class="btn full${navigator.share ? ' ghost' : ''}" data-a="repCopy">${T('Copy the text')}</button><button class="btn full ghost" data-a="repGit">${T('Open as a public report on GitHub')}</button></div>
    <p class="mute small">${T('GitHub needs an account, and everyone can read what you post there.')}</p>`);
}
on('report', openReport);
on('repCopy', async () => { try { await navigator.clipboard.writeText(now()); toast(T('Copied')); } catch { modal(`<h2>${T('Copy the text')}</h2><textarea class="dump" readonly>${esc(now())}</textarea>`); } });
on('repShare', async () => { try { await navigator.share({ title: 'AI Gym Planner', text: now() }); closeModal(); } catch (e) { if (e?.name !== 'AbortError') toast(T('Sharing did not work. Copy the text instead.')); } });
on('repGit', () => { const what = $('#repWhat').value.trim(); window.open(`${REPO}?title=${encodeURIComponent((what.split('\n')[0] || T('Problem')).slice(0, 80))}&body=${encodeURIComponent(now().slice(0, 5000))}`, '_blank', 'noopener'); });
