import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, ML } from '../i18n.js';
import { esc, S, on, ex, toast, $ } from './common.js';
import { parse, t as ct } from '../engine/coach.js';
import { alternatives, replaceInPlan, justPlan, CATEGORIES, expandMuscles } from '../engine/generator.js';
import { generateWeek, recommendedSplit, sessionName, SPLITS } from '../engine/weekly.js';
import { getExercise, details } from '../data/exercises.js';
import { findInjury } from '../engine/injury.js';
import { answerTopic, findExercises, isQuestion } from '../engine/answers.js';
import { LIMITS, limitedIds, ruledOutBy, levelOf } from '../engine/limits.js';
import { thumb } from './demo.js';
import { uid, localDate, parseLocalDate } from '../engine/util.js';
import { go } from '../app.js';

const EXAMPLES_ID = ['Hari ini cuma punya 30 menit.', 'Buatkan latihan dada dan triceps.', 'Hari ini mau latihan punggung dan biceps selama 45 menit.', 'Mesin chest press sedang dipakai, ganti exercise.', 'Saya masih pegal setelah leg day.', 'Buatkan workout yang tidak menggunakan barbell.', 'Lutut saya cedera, buat latihan 30 menit.', 'Apa itu Romanian deadlift?', 'Berapa set untuk dada?', 'Apa yang sebaiknya saya latih hari ini?', 'Buat program gym 5 kali seminggu.', 'Kurangi durasi workout menjadi 40 menit.'];
const EXAMPLES = ['I only have 30 minutes today.', 'Make me a chest and triceps workout.', 'I have a knee injury, make me a 30 minute workout.', 'What is a Romanian deadlift?', 'How many sets for chest?', 'Hari ini mau latihan punggung dan biceps selama 45 menit.', 'Mesin chest press sedang dipakai, ganti exercise.', 'Saya masih pegal setelah leg day.', 'Buatkan workout yang tidak menggunakan barbell.', 'Apa yang sebaiknya saya latih hari ini?', 'Buat program gym 5 kali seminggu.', 'Kurangi durasi workout menjadi 40 menit.'];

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
  if (m.card?.type === 'ex') {
    const e = ex(m.card.id);
    if (e) card = `<div class="mcard"><button class="rowlink" data-a="info" data-id="${e.id}">${thumb(e.id)}<div><b>${esc(e.name)}</b><p class="mute small">${e.primary.map(ML).join(', ')}</p></div><span>›</span></button><ol>${details(e).steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="row"><button class="btn small" data-a="info" data-id="${e.id}">${T('See the movement')}</button></div>
      ${m.card.others?.length ? `<p class="mute small">${T('Similar names')}</p><div class="chips">${m.card.others.map(ex).filter(Boolean).map(o => `<button class="chip" data-a="info" data-id="${o.id}">${esc(o.name)}</button>`).join('')}</div>` : ''}</div>`;
  }
  if (m.card?.type === 'limits') {
    const c = m.card, names = c.sel.map(partName).join(', ');
    card = c.state === 'pending' ? `<div class="mcard">${c.pick ? `<div class="chips">${c.pick.map(k => `<button class="chip${c.sel.includes(k) ? ' on' : ''}" aria-pressed="${c.sel.includes(k)}" data-a="limPick" data-id="${m.id}" data-v="${k}">${esc(partName(k))}</button>`).join('')}</div>` : ''}
      <div class="row"><button class="btn small" data-a="limSave" data-id="${m.id}" ${c.sel.length ? '' : 'disabled'}>${T(c.remove ? 'Remove from Profile' : 'Save to Profile')}</button><button class="btn small ghost" data-a="limNo" data-id="${m.id}">${T('Not now')}</button></div>
      <p class="mute small">🔒 ${T('Stays on this device.')}</p></div>`
      : `<div class="mcard"><p class="mute small">${c.state === 'saved' ? `✓ ${T(c.remove ? 'Removed from Profile' : 'Saved to Profile')}: ${esc(names)} · <a href="#profile">${T('Profile')}</a>` : T('Profile not changed')}</p></div>`;
  }
  return `<div class="msg ${m.role}"><p>${esc(m.text)}</p>${card}</div>`;
}

function push(role, text, card, keepPlan) {
  store.update(st => {
    if (!keepPlan) st.chat.forEach(m => { if (m.card?.type === 'plan') m.card.live = false; });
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
const partName = k => T(LIMITS[k].label);
const partNames = (ks, lang) => ks.map(k => partName(k).toLowerCase()).join(lang === 'id' ? ' dan ' : ' and ');
const pushLimits = (text, parts, pick, remove) => push('coach', text, { type: 'limits', state: 'pending', sel: parts, ...(pick ? { pick } : {}), ...(remove ? { remove: true } : {}) }, true);

// Questions: basic topics first, then "what is / how do I do <exercise>".
function answer(text, p, lang) {
  const s = S(), topic = answerTopic(text, { weight: s.profile.weight, experience: s.profile.experience, muscles: p.muscles, T });
  if (topic) { push('coach', `${topic.text(lang)}\n\n${ct(lang, 'general')}`); return true; }
  if (['weekly', 'adjust_duration', 'recommend'].includes(p.intent) || p.minutes) return false;
  const asks = isQuestion(text), short = text.trim().split(/\s+/).length <= 4;
  if (p.intent === 'replace' || !(asks || short)) return false;
  const [e, ...others] = findExercises(text, s.customExercises); if (!e) return false;
  if (!asks && others.length > 1 && p.intent === 'generate') return false;
  const lim = s.profile.injuries.filter(k => LIMITS[k] && ruledOutBy(e, k, levelOf(s.profile, k)));
  push('coach', ct(lang, 'exercise', e.name, e.primary.map(m => legWords([m], lang)).join(', ')) + (lim.length ? '\n\n⚠ ' + ct(lang, 'exLimited', partNames(lim, lang)) : ''), { type: 'ex', id: e.id, others: others.map(o => o.id) });
  return true;
}

export function handle(text) {
  const inj = findInjury(text), first = parse(text), lang = first.lang;
  if (inj.urgent) { push('user', text); push('coach', ct(lang, 'urgent')); return; }
  const mine = S().profile.injuries, all = [...new Set(inj.parts.flat())];
  if (inj.healed && all.length) {
    const known = all.filter(k => mine.includes(k));
    push('user', text);
    if (known.length) pushLimits(ct(lang, 'healed', partNames(known, lang)), known, known.length > 1 ? known : null, true); else push('coach', ct(lang, 'healedNone'));
    return;
  }
  if (!all.length) return run(text, first, lang);
  // An unclear word ("back", "kaki") protects every part it could mean until the person picks.
  const clear = inj.parts.filter(x => x.length === 1).flat(), vague = inj.parts.filter(x => x.length > 1).flat();
  const p = parse(inj.rest); p.lang = lang; p.raw = text;
  const fresh = clear.filter(k => !mine.includes(k)), unsure = vague.length && !vague.some(k => mine.includes(k)) ? vague : [];
  const wants = ['generate', 'recommend', 'weekly', 'replace', 'adjust_duration'].includes(p.intent);
  push('user', text);
  if (wants) run(inj.rest, p, lang, { injuries: all });
  const names = partNames(all, lang);
  if (!fresh.length && !unsure.length) { if (!wants) push('coach', `${ct(lang, 'hurtSaved', names)} ${ct(lang, 'hurtSee')}`, null, true); return; }
  const say = wants ? ct(lang, 'askSave') : `${ct(lang, unsure.length ? 'hurtWhich' : 'hurt', names)} ${ct(lang, 'hurtSee')}${unsure.length ? '' : ' ' + ct(lang, 'askSave')}`;
  pushLimits(say, fresh, unsure.length ? [...fresh, ...unsure] : null);
}

// protect: body parts from the message, for this request only.
function run(text, p, lang, protect) {
  const s = S();
  if (!protect) { push('user', text); if (answer(text, p, lang)) return; }
  const safe = protect ? partNames(protect.injuries, lang) : '';
  const showPlan = (msg, plan) => protect && !plan.exercises.length ? push('coach', ct(lang, 'protectEmpty', safe)) : push('coach', msg + (protect ? ' ' + ct(lang, 'protect', safe) : ''), planCard(plan));
  const planLimits = plan => { if (protect) plan.protect = { injuries: [...new Set([...(plan.protect?.injuries || []), ...protect.injuries])] }; };
  const minutes = p.minutes || s.profile.sessionMin || 45;
  try {
    switch (p.intent) {
      case 'generate': {
        const muscles = p.muscles.filter(m => m !== 'cardio');
        const category = p.category || (muscles.length ? 'custom' : 'ai');
        const plan = wf.generate({ minutes, category, muscles: category === 'custom' ? muscles : [], excludeEquip: p.excludeEquip, protect });
        if (category === 'custom') { plan.name = muscles.map(ML).join(' & '); wf.setDraft(plan); }
        if (p.excludeEquip.length) plan.notes.push(`Avoiding: ${p.excludeEquip.join(', ')}`);
        showPlan(ct(lang, 'generate', T(plan.name), Math.round(plan.estimate.totalMin)), plan);
        break;
      }
      case 'recommend': {
        const jp = justPlan({ ...wf.ctx({ profile: wf.withLimits(s.profile, protect) }), lang });
        const plan = jp.prog ? wf.programme(jp.prog, minutes, protect) : wf.generate({ minutes, category: jp.category, protect });
        showPlan(ct(lang, 'recommend', T(jp.name), jp.why), plan);
        break;
      }
      case 'replace': {
        const mode = s.active ? 'active' : s.draft ? 'draft' : null;
        if (!mode) { push('coach', ct(lang, 'noPlan')); break; }
        if (protect) { if (mode === 'active') wf.mutateActive(planLimits); else store.update(st => { planLimits(st.draft); }); }
        const plan = mode === 'active' ? S().active : S().draft;
        let it = null;
        if (p.equipMentions.length) it = plan.exercises.find(i => !i.sets.every(x => x.done) && getExercise(i.exId, s.customExercises)?.equip.some(g => g.some(o => p.equipMentions.includes(o))));
        if (!it && p.equipMentions.length) { push('coach', ct(lang, 'notInPlan')); break; }
        if (!it) { const nameHit = plan.exercises.find(i => text.toLowerCase().includes((ex(i.exId)?.name || '').toLowerCase())); it = nameHit; }
        if (!it && p.muscles.length) it = plan.exercises.find(i => ex(i.exId)?.primary.some(m => expandMuscles(p.muscles).includes(m)));
        if (!it && protect) { const bad = limitedIds(wf.profileFor(plan), s.customExercises); it = plan.exercises.find(i => !i.skipped && bad.has(i.exId)); }
        if (!it && mode === 'active') it = plan.exercises[plan.cur];
        if (!it) { push('coach', ct(lang, 'whichEx')); break; }
        const alts = alternatives(it.exId, 'occupied', wf.planCtx(plan));
        if (!alts.length) { push('coach', ct(lang, 'noAlt')); break; }
        const from = ex(it.exId).name, to = alts[0].ex;
        if (mode === 'active') wf.replaceActive(it.uid, to.id, false, 'occupied');
        else store.update(st => { replaceInPlan(st.draft, it.uid, to.id, wf.planCtx(st.draft)); });
        const np = mode === 'active' ? S().active : S().draft;
        push('coach', ct(lang, 'replaced', from, to.name) + (alts[1] ? (lang === 'id' ? ` Alternatif lain: ${alts.slice(1, 3).map(a => a.ex.name).join(', ')}.` : ` Other options: ${alts.slice(1, 3).map(a => a.ex.name).join(', ')}.`) : ''), mode === 'draft' ? planCard(np) : undefined);
        break;
      }
      case 'adjust_duration': {
        if (protect) {
          const d = s.draft, plan = wf.generate({ minutes: p.minutes, category: d && !d.prog ? d.category : 'ai', muscles: d?.category === 'custom' ? d.muscles : [], protect });
          showPlan(ct(lang, 'generate', T(plan.name), Math.round(plan.estimate.totalMin)), plan);
        } else if (s.draft) {
          const np = wf.adjustDuration(structuredClone(s.draft), p.minutes);
          wf.setDraft(np);
          push('coach', ct(lang, 'duration', p.minutes, Math.round(np.estimate.totalMin)), planCard(np));
        } else if (s.active) {
          wf.mutateActive(a => { a.minutes = p.minutes; let guard = 0; while (wf.elapsedMs(a) / 60000 + wf.remainingSec(a) / 60 > p.minutes && guard++ < 40) { const last = [...a.exercises].reverse().find(i => !i.skipped && i.sets.some(x => !x.done)); if (!last) break; const pend = last.sets.filter(x => !x.done); if (pend.length > 1 || last.sets.some(x => x.done)) last.sets.splice(last.sets.lastIndexOf(pend[pend.length - 1]), 1); else last.skipped = true; } wf.recalc(a); });
          push('coach', ct(lang, 'duration', p.minutes, Math.round(wf.elapsedMs(S().active) / 60000 + wf.remainingSec(S().active) / 60)));
        } else {
          const plan = wf.generate({ minutes: p.minutes, category: 'ai' });
          showPlan(ct(lang, 'generate', T(plan.name), Math.round(plan.estimate.totalMin)), plan);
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
const limCard = (el, fn) => { store.update(st => { const m = st.chat.find(x => x.id === el.dataset.id); if (m?.card?.state === 'pending') fn(m.card, st.profile); }); go(); };
on('limPick', el => limCard(el, c => { const v = el.dataset.v; c.sel = c.sel.includes(v) ? c.sel.filter(x => x !== v) : [...c.sel, v]; }));
on('limNo', el => limCard(el, c => { c.state = 'rejected'; }));
on('limSave', el => { limCard(el, (c, q) => {
  if (!c.sel.length) return;
  if (c.remove) { q.injuries = q.injuries.filter(k => !c.sel.includes(k)); c.sel.forEach(k => { delete q.limitLevel[k]; }); }
  else c.sel.filter(k => !q.injuries.includes(k)).forEach(k => { q.injuries.push(k); q.limitLevel[k] = 'full'; });
  c.state = 'saved';
}); toast(T('Saved')); });
export function scrollEnd() { setTimeout(() => { const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; window.scrollTo(0, document.body.scrollHeight); }, 30); }
