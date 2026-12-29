// Every way to start a workout goes through begin(). A running workout is never replaced without the person choosing it.
import * as wf from '../workflow.js';
import { T, TN } from '../i18n.js';
import { S, on, esc, modal, closeModal, toast } from './common.js';
import { fmtDur } from '../engine/util.js';
import { go } from '../app.js';
import { setPane } from './active.js';

let next = null; // makes the plan the person wanted to start

/** make: returns the plan to start. It only runs once the start can go ahead. */
export function begin(make) {
  const a = S().active;
  if (!a) return launch(make);
  // The second half of a double tap on Start: the workout it started is already there.
  if (Date.now() - a.startedAt < 2000 && !wf.doneCount(a)) { go('active'); return false; }
  next = make; ask(); return false;
}
function launch(make) {
  const r = wf.start(make());
  if (r.status === 'blocked') { next = make; ask(); return false; }
  if (r.status === 'empty') { go('plan'); return false; }
  setPane(0); go('active'); return true;
}
function ask() {
  const a = S().active, n = wf.doneCount(a);
  modal(`<h2>${T('You already have an active workout.')}</h2><p class="mute">${esc(TN(a.name))} · ${fmtDur(wf.elapsedMs(a) / 1000)} · ${T('Sets done: {0}', n)}</p>
    <div class="stack-list choices"><button class="btn full" data-a="startResume">${T('Resume current workout')}</button>
    <button class="btn full ghost" data-a="startFinish" ${n ? '' : 'disabled'}>${T('Finish and save current workout')}</button>
    ${n ? '' : `<p class="mute small">${T('Nothing to save yet: no set is done.')}</p>`}
    <button class="btn full danger" data-a="startDiscard">${T('Discard current workout and start new workout')}</button>
    <button class="btn full ghost" data-a="startCancel">${T('Cancel')}</button></div>`);
}
const stop = () => { next = null; closeModal(); };
on('startResume', () => { stop(); go('active'); });
on('startCancel', stop);
on('startFinish', () => {
  const make = next; if (!make) return; stop();
  if (wf.finish({}, wf.likelyEnd(S().active)) && launch(make)) toast(T('Workout saved. New workout started.'));
});
on('startDiscard', () => {
  const n = wf.doneCount(S().active);
  modal(`<h2>${T('Discard')}?</h2><p>${n ? T('{0} done sets will be deleted. This cannot be undone.', n) : T('This workout will not be saved.')}</p>
    <div class="row wrap"><button class="btn danger" data-a="startDiscardGo">${T('Discard and start new')}</button><button class="btn ghost" data-a="startBack">${T('Go back')}</button></div>`);
});
on('startBack', () => { if (S().active) ask(); else stop(); });
on('startDiscardGo', () => { const make = next; if (!make) return; stop(); wf.discardActive(); launch(make); });
