import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, ML } from '../i18n.js';
import { esc, S, on, ex, toast, $ } from './common.js';
import { parse, t as ct } from '../engine/coach.js';
import { alternatives, replaceInPlan, justPlan, CATEGORIES, expandMuscles } from '../engine/generator.js';
import { generateWeek, recommendedSplit, sessionName, SPLITS } from '../engine/weekly.js';
import { getExercise } from '../data/exercises.js';
import { uid, localDate, parseLocalDate } from '../engine/util.js';
import { go } from '../app.js';

const EXAMPLES_ID = ['Hari ini cuma punya 30 menit.', 'Buatkan latihan dada dan triceps.', 'Hari ini mau latihan punggung dan biceps selama 45 menit.', 'Mesin chest press sedang dipakai, ganti exercise.', 'Saya masih pegal setelah leg day.', 'Buatkan workout yang tidak menggunakan barbell.', 'Apa yang sebaiknya saya latih hari ini?', 'Buat program gym 5 kali seminggu.', 'Kurangi durasi workout menjadi 40 menit.'];
const EXAMPLES = ['I only have 30 minutes today.', 'Make me a chest and triceps workout.', 'Hari ini mau latihan punggung dan biceps selama 45 menit.', 'Mesin chest press sedang dipakai, ganti exercise.', 'Saya masih pegal setelah leg day.', 'Buatkan workout yang tidak menggunakan barbell.', 'Apa yang sebaiknya saya latih hari ini?', 'Buat program gym 5 kali seminggu.', 'Kurangi durasi workout menjadi 40 menit.'];

export function renderCoach() {
  const chat = S().chat;
  return `<div class="coach">
  <header class="top"><div><h1>${T('AI Coach')}</h1><p class="mute small">English · Bahasa Indonesia · ${T('works offline')}</p></div>${chat.length ? `<button class="btn small ghost" data-a="clearChat">${T('Delete')}</button>` : ''}</header>
  <div class="msgs" id="msgs">
    ${chat.length ? '' : `<div class="msg coach"><p>${esc(ct(S().settings.lang, 'help'))}</p></div>`}
    ${chat.map(msgHTML).join('')}
  </div>
  <div class="chips sugg">${(S().settings.lang === 'id' ? EXAMPLES_ID : EXAMPLES).map(x => `<button class="chip" data-a="askEx" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  <form class="composer" data-s="ask"><input name="q" id="coachQ" placeholder="${T('Ask your coach…')}" autocomplete="off" aria-label="${T('Ask your coach…')}"><button class="btn" aria-label="${T('Send')}">➤</button></form>
  </div>`;
}

function msgHTML(m) {
  let card = '';
  if (m.card?.type === 'plan') {
    const p = m.card;
    card = `<div class="mcard"><b>${esc(T(p.name))}</b><span class="mute small">~${p.est} min · ${p.items.length} ${T('Exercises')}</span><ol>${p.items.map(i => `<li>${esc(i)}</li>`).join('')}</ol>
      ${p.live ? `<div class="row"><button class="btn small" data-a="coachStart">${T('Start')}</button><a class="btn small ghost" href="#plan">${T('Open plan')}</a></div>` : ''}</div>`;
  }
  if (m.card?.type === 'week') {
    const w = m.card.plan;
    card = `<div class="mcard"><b>${esc(T(SPLITS[w.split].name))} · ${w.days}x</b><ul>${w.sessions.map(s => `<li>${esc(parseLocalDate(s.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }))}: ${esc(T(sessionName(s)))}</li>`).join('')}</ul>
      ${m.card.state === 'pending' ? `<div class="row"><button class="btn small" data-a="weekConfirm" data-id="${m.id}">${T('Confirm')}</button><button class="btn small ghost" data-a="weekReject" data-id="${m.id}">${T('Cancel')}</button></div>` : `<p class="mute small">${m.card.state === 'saved' ? '✓ ' + T('Saved') : T('Cancel')}</p>`}</div>`;
  }
  return `<div class="msg ${m.role}"><p>${esc(m.text)}</p>${card}</div>`;
}

function push(role, text, card) {
  store.update(st => {
    st.chat.forEach(m => { if (m.card?.type === 'plan') m.card.live = false; });
    st.chat.push({ id: uid('m'), role, text, card, at: Date.now() });
    if (st.chat.length > 80) st.chat = st.chat.slice(-80);
  });
}
function planCard(p) { return { type: 'plan', name: p.name, est: Math.round(p.estimate.totalMin), items: p.exercises.map(i => `${ex(i.exId)?.name} · ${i.sets.filter(s => s.type !== 'warmup').length}×${i.repMin}–${i.repMax}`), live: true }; }

function legWords(ms, lang) {
  const legs = ['quads', 'hamstrings', 'glutes', 'calves'];
  if (legs.every(m => ms.includes(m))) return lang === 'id' ? 'kaki' : 'legs';
  return [...new Set(ms)].map(m => (lang === 'id' ? ({ chest: 'dada', back: 'punggung', shoulders: 'bahu', biceps: 'biceps', triceps: 'triceps', abs: 'perut', quads: 'paha depan', hamstrings: 'paha belakang', glutes: 'bokong', calves: 'betis', lats: 'lats', traps: 'trapezius', forearms: 'lengan bawah', core: 'core' }[m] || m) : ML(m).toLowerCase())).join(', ');
}
export function handle(text) {
  const s = S();
  const p = parse(text);
  const lang = p.lang;
  push('user', text);
  const minutes = p.minutes || s.profile.sessionMin || 45;
  try {
    switch (p.intent) {
      case 'generate': {
        const muscles = p.muscles.filter(m => m !== 'cardio');
        const category = p.category || (muscles.length ? 'custom' : 'ai');
        const plan = wf.generate({ minutes, category, muscles: category === 'custom' ? muscles : [], excludeEquip: p.excludeEquip });
        if (category === 'custom') { plan.name = muscles.map(ML).join(' & '); wf.setDraft(plan); }
        if (p.excludeEquip.length) plan.notes.push(`Avoiding: ${p.excludeEquip.join(', ')}`);
        push('coach', ct(lang, 'generate', T(plan.name), Math.round(plan.estimate.totalMin)), planCard(plan));
        break;
      }
      case 'recommend': {
        const jp = justPlan({ ...wf.ctx(), lang });
        const plan = jp.prog ? wf.programme(jp.prog, minutes) : wf.generate({ minutes, category: jp.category });
        push('coach', ct(lang, 'recommend', T(jp.name), jp.why), planCard(plan));
        break;
      }
      case 'replace': {
        const mode = s.active ? 'active' : s.draft ? 'draft' : null;
        if (!mode) { push('coach', ct(lang, 'noPlan')); break; }
        const plan = mode === 'active' ? s.active : s.draft;
        let it = null;
        if (p.equipMentions.length) it = plan.exercises.find(i => !i.sets.every(x => x.done) && getExercise(i.exId, s.customExercises)?.equip.some(g => g.some(o => p.equipMentions.includes(o))));
        if (!it && p.equipMentions.length) { push('coach', ct(lang, 'notInPlan')); break; }
        if (!it) { const nameHit = plan.exercises.find(i => text.toLowerCase().includes((ex(i.exId)?.name || '').toLowerCase())); it = nameHit; }
        if (!it && p.muscles.length) it = plan.exercises.find(i => ex(i.exId)?.primary.some(m => expandMuscles(p.muscles).includes(m)));
        if (!it && mode === 'active') it = plan.exercises[plan.cur];
        if (!it) { push('coach', ct(lang, 'whichEx')); break; }
        const alts = alternatives(it.exId, 'occupied', { ...wf.ctx(), plan });
        if (!alts.length) { push('coach', ct(lang, 'noAlt')); break; }
        const from = ex(it.exId).name, to = alts[0].ex;
        if (mode === 'active') wf.replaceActive(it.uid, to.id, false, 'occupied');
        else store.update(st => { replaceInPlan(st.draft, it.uid, to.id, wf.ctx()); });
        const np = mode === 'active' ? S().active : S().draft;
        push('coach', ct(lang, 'replaced', from, to.name) + (alts[1] ? (lang === 'id' ? ` Alternatif lain: ${alts.slice(1, 3).map(a => a.ex.name).join(', ')}.` : ` Other options: ${alts.slice(1, 3).map(a => a.ex.name).join(', ')}.`) : ''), mode === 'draft' ? planCard(np) : undefined);
        break;
      }
      case 'adjust_duration': {
        if (s.draft) {
          const np = wf.adjustDuration(structuredClone(s.draft), p.minutes);
          wf.setDraft(np);
          push('coach', ct(lang, 'duration', p.minutes, Math.round(np.estimate.totalMin)), planCard(np));
        } else if (s.active) {
          wf.mutateActive(a => { a.minutes = p.minutes; let guard = 0; while (wf.elapsedMs(a) / 60000 + wf.remainingSec(a) / 60 > p.minutes && guard++ < 40) { const last = [...a.exercises].reverse().find(i => !i.skipped && i.sets.some(x => !x.done)); if (!last) break; const pend = last.sets.filter(x => !x.done); if (pend.length > 1 || last.sets.some(x => x.done)) last.sets.splice(last.sets.lastIndexOf(pend[pend.length - 1]), 1); else last.skipped = true; } wf.recalc(a); });
          push('coach', ct(lang, 'duration', p.minutes, Math.round(wf.elapsedMs(S().active) / 60000 + wf.remainingSec(S().active) / 60)));
        } else {
          const plan = wf.generate({ minutes: p.minutes, category: 'ai' });
          push('coach', ct(lang, 'generate', T(plan.name), Math.round(plan.estimate.totalMin)), planCard(plan));
        }
        break;
      }
      case 'soreness': {
        const ms = expandMuscles(p.muscles.length ? p.muscles : []);
        if (!ms.length) { push('coach', lang === 'id' ? 'Bagian mana yang pegal? Contoh: "kaki saya pegal".' : 'Which muscles are sore? For example: "my legs are sore".'); break; }
        store.update(st => { const r = st.recoveryInputs; if (!r.date || Date.now() - r.date > 36 * 3600000) r.soreness = {}; ms.forEach(m => r.soreness[m] = 2); r.date = Date.now(); });
        const jp = justPlan({ ...wf.ctx(), lang });
        push('coach', ct(lang, 'sore', legWords(p.muscles, lang)) + ct(lang, 'soreGen', T(jp.name)));
        break;
      }
      case 'weekly': {
        const days = Math.min(6, Math.max(2, p.days || parseInt(s.profile.freq) || 4));
        const plan = generateWeek({ split: recommendedSplit(days), days });
        push('coach', ct(lang, 'weekly', days, SPLITS[plan.split].name), { type: 'week', plan, state: 'pending' });
        break;
      }
      case 'help': push('coach', ct(lang, 'help')); break;
      default: push('coach', ct(lang, 'unknown'));
    }
  } catch (err) { console.error(err); push('coach', ct(lang, 'unknown')); }
}

on('ask', form => { const q = form.q.value.trim(); if (!q) return; form.q.value = ''; handle(q); go(); scrollEnd(); });
on('askEx', el => { handle(el.dataset.t); go(); scrollEnd(); });
on('clearChat', () => { store.update(st => { st.chat = []; }); go(); });
on('coachStart', () => { wf.startFromDraft(); go('active'); });
on('weekConfirm', el => { store.update(st => { const m = st.chat.find(x => x.id === el.dataset.id); if (!m) return; st.weekPlan = m.card.plan; m.card.state = 'saved'; }); toast(T('Saved')); go(); });
on('weekReject', el => { store.update(st => { const m = st.chat.find(x => x.id === el.dataset.id); if (m) m.card.state = 'rejected'; }); go(); });
export function scrollEnd() { setTimeout(() => { const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; window.scrollTo(0, document.body.scrollHeight); }, 30); }
