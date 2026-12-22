// Plate and warm-up calculator sheet.
import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T } from '../i18n.js';
import { S, on, ex, esc, modal, closeModal, toast, $, wNum, units } from './common.js';
import { PLATES, BARS, platesFor } from '../engine/plates.js';
import { rampSets } from '../engine/generator.js';
import { fromDisplay, toDisplay } from '../engine/util.js';
import { go } from '../app.js';

const isBar = e => e.load === 'bb';
// Machines you load with plates by hand; the sled's own weight differs per brand, so it is left out.
const isPlateLoaded = e => e.load === 'machine' && e.equip.some(g => g.some(x => ['leg_press', 'hack_squat', 'smith'].includes(x)));
export const canLoad = e => !!e && ['bb', 'db', 'db1', 'machine', 'cable'].includes(e.load);

let cur = null;
const planOf = m => (m === 'active' ? S().active : S().draft);
const round1 = v => Math.round(v * 100) / 100;

on('plates', el => {
  const it = planOf(el.dataset.mode)?.exercises.find(i => i.uid === el.dataset.uid); if (!it) return;
  const next = it.sets.find(s => !s.done && s.type !== 'warmup') || it.sets.find(s => s.type !== 'warmup');
  cur = { uid: it.uid, mode: el.dataset.mode, exId: it.exId, total: +(next?.typed?.w ?? wNum(next?.weight)) || 0 };
  open();
});
const plates = () => S().settings.plates?.[units()] || PLATES[units()];
const bar = e => (isBar(e) ? S().settings.bar?.[units()] ?? BARS[units()][0] : 0);

function open() {
  const e = ex(cur.exId), u = units(), load = isBar(e) || isPlateLoaded(e);
  modal(`<h2>${T('Plates & warm-up')}</h2><p class="mute">${esc(e.name)}</p>
    <label class="form">${T('Working weight')} (${u})<input type="number" inputmode="decimal" step="any" id="plTotal" value="${cur.total || ''}" data-i="plTotal"></label>
    ${isBar(e) ? `<p class="lbl">${T('Bar')}</p><div class="chips">${BARS[u].map(b => `<button class="chip${bar(e) === b ? ' on' : ''}" data-a="plBar" data-v="${b}">${b ? `${b} ${u}` : T('No bar')}</button>`).join('')}</div>` : ''}
    <div id="plOut">${out()}</div>
    ${load ? `<details><summary>${T('Plates at my gym')}</summary><div class="chips">${PLATES[u].map(p => `<button class="chip${plates().includes(p) ? ' on' : ''}" data-a="plHas" data-v="${p}">${p}</button>`).join('')}</div></details>` : ''}`);
}
function ramp() {
  const e = ex(cur.exId), kg = fromDisplay(cur.total, units()), min = fromDisplay(bar(e), units());
  const seen = new Set();
  return rampSets(kg, e.load).map(s => ({ ...s, weight: Math.max(s.weight, min) })).filter(s => s.weight < kg && !seen.has(s.weight) && seen.add(s.weight));
}
const sideText = p => (p.side.length ? p.side.join(' + ') : T('no plates'));
function out() {
  const e = ex(cur.exId), u = units(), t = cur.total;
  if (!(t > 0)) return `<p class="mute">${T('Enter a weight to see the plates and warm-up sets.')}</p>`;
  const load = isBar(e) || isPlateLoaded(e), b = bar(e);
  let h = '';
  if (load) {
    if (t < b) h += `<p class="note">${T('That is lighter than the bar ({0} {1}).', b, u)}</p>`;
    else {
      const p = platesFor(t, b, plates());
      h += `<div class="platebox"><span class="mute small">${T('Each side')}</span><b>${sideText(p)}</b><div class="plates">${p.side.map(x => `<i style="height:${28 + 44 * x / PLATES[u][0]}px">${x}</i>`).join('')}</div></div>`;
      if (!p.exact) h += `<p class="note">${T('Your plates make {0} {1}, the closest weight below {2}.', round1(p.loaded), u, t)}</p>`;
      if (isPlateLoaded(e)) h += `<p class="mute small">${T("Counts plates only. The machine's own sled weight is not included.")}</p>`;
    }
  }
  const r = ramp(), it = planOf(cur.mode)?.exercises.find(i => i.uid === cur.uid);
  h += `<h3>${T('Warm-up sets')}</h3>`;
  if (!r.length) return h + `<p class="mute">${T('This weight is light enough to start without warm-up sets.')}</p>`;
  h += `<ul class="list">${r.map(s => { const w = round1(toDisplay(s.weight, u)); return `<li><b>${Math.round(w * 10) / 10} ${u} × ${s.targetReps}</b>${load ? `<span>${T('Each side')}: ${sideText(platesFor(w, b, plates()))}</span>` : ''}</li>`; }).join('')}</ul>`;
  const started = it?.sets.some(s => s.done), has = it?.sets.some(s => s.type === 'warmup');
  return h + (it && !started ? `<button class="btn full" data-a="plAdd">${has ? T('Update warm-up sets') : T('Add warm-up sets')}</button>` : '');
}
const redraw = () => { const o = $('#plOut'); if (o) o.innerHTML = out(); };
on('plTotal', el => { cur.total = +el.value || 0; redraw(); });
on('plBar', el => { store.update(st => { st.settings.bar = { ...(st.settings.bar || {}), [units()]: +el.dataset.v }; }, { silent: true }); open(); });
on('plHas', el => {
  const v = +el.dataset.v, now = plates(), next = now.includes(v) ? now.filter(x => x !== v) : [...now, v];
  store.update(st => { st.settings.plates = { ...(st.settings.plates || {}), [units()]: next }; }, { silent: true });
  el.classList.toggle('on'); redraw();
});
on('plAdd', () => {
  const sets = ramp();
  const put = p => { const it = p.exercises.find(i => i.uid === cur.uid); it.sets = sets.concat(it.sets.filter(s => s.type !== 'warmup')).map((s, i) => ({ ...s, n: i + 1 })); wf.recalc(p); };
  if (cur.mode === 'active') wf.mutateActive(put); else store.update(st => put(st.draft));
  closeModal(); toast(T('Warm-up sets added')); go();
});
