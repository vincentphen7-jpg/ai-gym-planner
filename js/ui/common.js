// Shared UI helpers: escaping, action registry, modal, toast, haptics, sound.
import * as store from '../store.js';
import { T, TN, getLang, locale } from '../i18n.js';
import { fmtW, niceW } from '../engine/util.js';
import { details, getExercise } from '../data/exercises.js';
import { EX_ID, PATTERN_ID } from '../data/exercises-id.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const S = () => store.get();
export const units = () => S().settings.units;
export const W = kg => fmtW(kg, units());
export const wNum = kg => kg === '' || kg == null ? '' : niceW(kg, units());
export const ex = id => getExercise(id, S().customExercises);
export const gymName = () => TN(store.activeGym().name);

// Exercises keep their gym name ("Leg Press"): it is on the machines and in every video. In Indonesian a plain description comes with it.
export const plain = e => getLang() === 'id' ? EX_ID[e?.id]?.name || '' : '';
export const plainLine = e => plain(e) ? `<small class="plain">${esc(plain(e))}</small>` : '';
/** Steps, breathing, mistakes and safety in the language of the app. Your own exercises stay as you wrote them. */
export function howTo(e) {
  const d = details(e), p = getLang() === 'id' && PATTERN_ID[e.pattern]; if (!p) return d;
  const [patternLabel, breathing, mistakes, safety] = p; return { steps: e.custom ? d.steps : EX_ID[e.id]?.steps || d.steps, patternLabel, breathing, mistakes, safety };
}
export const patternName = k => getLang() === 'id' && PATTERN_ID[k]?.[0] || details({ pattern: k }).patternLabel;

// A personal record in words.
export const prText = p => p.type === 'reps' ? `${p.value} ${T('reps')}` : p.type === 'e1rm' ? `${T('est. 1RM')} ${W(p.value)}` : W(p.value);

// Action registry: elements with data-a="name" call handlers on click; data-c on change/input.
const actions = {};
export function on(name, fn) { actions[name] = fn; }
export function bindGlobal(root = document) {
  root.addEventListener('click', e => {
    const tip = e.target.closest('[data-tip]');
    if (tip) { const box = tip.closest('.chart')?.querySelector('.tip'); if (box) box.textContent = tip.dataset.tip; }
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.a];
    if (fn) { e.preventDefault(); haptic(8); fn(el, e); }
  });
  const ch = e => { const el = e.target.closest('[data-c]'); if (el && actions[el.dataset.c]) actions[el.dataset.c](el, e); };
  root.addEventListener('change', ch);
  root.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (el && actions[el.dataset.i]) actions[el.dataset.i](el, e); });
  root.addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (f.dataset.s && actions[f.dataset.s]) actions[f.dataset.s](f, e); });
}

// Where the focus was, in a form that still works after the page has been drawn again.
export function focusMark(el = document.activeElement) {
  if (!el || el === document.body || !el.matches?.('button,a,select,summary')) return null;
  const all = Object.entries(el.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(v)}"]`).join('');
  return () => [el.isConnected && el, all && $(all), el.dataset.a && $(`[data-a="${CSS.escape(el.dataset.a)}"]`)].find(x => x)?.focus({ preventScroll: true });
}

// Modal sheet. While it is open the rest of the page cannot be reached; afterwards the focus goes back to what opened it.
let refocus = null;
const behind = off => ['#main', '#nav', '#health', '#restbar'].forEach(s => { const el = $(s); if (el) el.inert = off; });
export function modal(html, { onClose, wide = false } = {}) {
  const from = $('.modal') ? refocus : focusMark();
  closeModal(); refocus = from;
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true" tabindex="-1"><button class="x" data-a="closeModal" aria-label="${T('Close')}">×</button>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  m._onClose = onClose;
  document.body.appendChild(m); behind(true);
  const sheet = m.firstElementChild, h = $('h2', sheet); if (h) { h.id ||= 'sheetTitle'; sheet.setAttribute('aria-labelledby', h.id); }
  sheet.focus({ preventScroll: true });
  requestAnimationFrame(() => m.classList.add('open'));
  return m;
}
export function closeModal() {
  const m = $('.modal'); if (!m) return;
  m._onClose?.(); m.remove(); behind(false); const back = refocus; refocus = null; back?.();
}
on('closeModal', closeModal);

let toastT;
export function toast(msg, action) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = esc(msg) + (action ? ` <button data-a="${action.a}">${esc(action.label)}</button>` : '');
  t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), action ? 5000 : 2400);
}

// Something was deleted: say so and offer to bring it back.
let back = null;
export function removed(msg, restore) { back = restore; toast(msg, { a: 'undoDel', label: T('Undo') }); }
export const undoRemoved = () => { const f = back; back = null; f?.(); return !!f; };

export function haptic(ms = 15) { try { if (S().settings.vibrate && navigator.vibrate) navigator.vibrate(ms); } catch {} }
let actx;
export function beep(times = 2) {
  if (!S().settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < times; i++) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
      const t0 = actx.currentTime + i * 0.25;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
      o.start(t0); o.stop(t0 + 0.2);
    }
  } catch {}
}
export function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch {} }

export function chips(items, { name, selected, multi = false, action }) {
  const sel = new Set([].concat(selected ?? []));
  return `<div class="chips" role="${multi ? 'group' : 'radiogroup'}">${items.map(([v, l]) => `<button type="button" class="chip${sel.has(v) ? ' on' : ''}" data-a="${action}" data-name="${name}" data-v="${esc(v)}" aria-pressed="${sel.has(v)}">${esc(l)}</button>`).join('')}</div>`;
}

// Download where allowed; fallback to a copyable text box (e.g. inside sandboxed previews).
export function downloadText(filename, text, mime = 'text/plain') {
  try {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {}
  modal(`<h2>${esc(filename)}</h2><p class="mute">${T("If the download didn't start, copy the text below and save it as a file.")}</p><textarea class="dump" readonly>${esc(text)}</textarea><button class="btn" data-a="copyDump">${T('Copy')}</button>`);
}
on('copyDump', async () => { const t = $('.dump'); try { await navigator.clipboard.writeText(t.value); toast(T('Copied')); } catch { t.select(); } });

export function dateLabel(ts, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(ts).toLocaleDateString(locale(), opts);
}
