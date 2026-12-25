import * as store from '../store.js';
import * as wf from '../workflow.js';
import { T, TN, ML, EL, EQUIP_LABEL, getLang, inLang } from '../i18n.js';
import { esc, S, on, ex, howTo, plainLine, dateLabel, toast, W, $ } from './common.js';
import { clearLang, parse, t as ct } from '../engine/coach.js';
import { alternatives, replaceInPlan, justPlan, CATEGORIES, expandMuscles } from '../engine/generator.js';
import { generateWeek, recommendedSplit, sessionName, SPLITS } from '../engine/weekly.js';
import { getExercise } from '../data/exercises.js';
import { findInjury } from '../engine/injury.js';
import { answerTopic, findExercises, isQuestion, isRequest } from '../engine/answers.js';
import { LIMITS, limitedIds, ruledOutBy, levelOf } from '../engine/limits.js';
import { thumb } from './demo.js';
import { uid, localDate, parseLocalDate, startOfWeek } from '../engine/util.js';
import { begin } from './start.js';
import { reasonText } from './exercise.js';
import { fitTo } from './active.js';
import { musclesName } from './workout.js';
import { isOpen } from '../engine/work.js';
import { recommend } from '../engine/progression.js';
import { prescription } from '../engine/generator.js';
import { recoveryMap } from '../engine/recovery.js';
import { weekReview } from '../engine/review.js';
import { go } from '../app.js';

const EXAMPLES_ID = ['Buatkan latihan dada dan tricep 45 menit.', 'Saya hanya punya waktu 20 menit lagi.', 'Mesinnya sedang dipakai.', 'Ganti pakai dumbbell saja.', 'Berapa beban yang sebaiknya saya gunakan?', 'Otot apa yang sebaiknya saya latih hari ini?', 'Bandingkan dengan minggu lalu.', 'Saya masih pegal setelah latihan kaki.', 'Buatkan latihan yang tidak menggunakan barbell.', 'Lutut saya cedera, buat latihan 30 menit.', 'Apa itu Romanian deadlift?', 'Buat program gym 5 kali seminggu.'];
const EXAMPLES = ['Create a 45-minute chest and triceps workout.', 'I only have 20 minutes left.', 'The chest press machine is occupied.', 'Replace this exercise with dumbbells.', 'How much weight should I use today?', 'Which muscles should I train today?', 'Compare my performance with last week.', 'My shoulders are sore today.', 'I want to train back without using a cable machine.', 'I have a knee injury, make me a 30 minute workout.', 'What is a Romanian deadlift?', 'Make a 4-day program.'];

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
    card = `<div class="mcard"><b>${esc(TN(p.name))}</b><span class="mute small">~${esc(p.est)} ${T('min')} · ${p.items.length} ${T('Exercises')}</span><ol>${p.items.map(i => `<li>${esc(i)}</li>`).join('')}</ol>
      ${p.live ? `<div class="row"><button class="btn small" data-a="coachStart">${T('Start')}</button><a class="btn small ghost" href="#plan">${T('Open plan')}</a></div>` : ''}</div>`;
  }
  if (m.card?.type === 'week') {
    const w = m.card.plan;
    card = `<div class="mcard"><b>${esc(T(SPLITS[w.split].name))} · ${esc(w.days)}×</b><ul>${w.sessions.map(s => `<li>${esc(dateLabel(parseLocalDate(s.date), { weekday: 'short', day: 'numeric' }))}: ${esc(T(sessionName(s)))}</li>`).join('')}</ul>
      ${m.card.state === 'pending' ? `<div class="row"><button class="btn small" data-a="weekConfirm" data-id="${esc(m.id)}">${T('Confirm')}</button><button class="btn small ghost" data-a="weekReject" data-id="${esc(m.id)}">${T('Cancel')}</button></div>` : `<p class="mute small">${m.card.state === 'saved' ? '✓ ' + T('Saved') : T('Cancel')}</p>`}</div>`;
  }
  if (m.card?.type === 'ex') {
    const e = ex(m.card.id);
    if (e) card = `<div class="mcard"><button class="rowlink" data-a="info" data-id="${e.id}">${thumb(e.id)}<div><b>${esc(e.name)}</b>${plainLine(e)}<p class="mute small">${e.primary.map(ML).join(', ')}</p></div><span>›</span></button><ol>${howTo(e).steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="row"><button class="btn small" data-a="info" data-id="${e.id}">${T('See the movement')}</button></div>
      ${m.card.others?.length ? `<p class="mute small">${T('Similar names')}</p><div class="chips">${m.card.others.map(ex).filter(Boolean).map(o => `<button class="chip" data-a="info" data-id="${o.id}">${esc(o.name)}</button>`).join('')}</div>` : ''}</div>`;
  }
  if (m.card?.type === 'offer') {
    const c = m.card;
    card = c.state === 'pending' ? `<div class="mcard"><b>${esc(TN(c.name))} · ${esc(c.minutes)} ${T('min')}</b><div class="row"><button class="btn small" data-a="offerGo" data-id="${esc(m.id)}">${T('Make this workout')}</button><button class="btn small ghost" data-a="offerNo" data-id="${esc(m.id)}">${T('No')}</button></div></div>` : '';
  }
  if (m.card?.type === 'choose') card = m.card.state === 'pending' ? `<div class="mcard"><div class="chips">${m.card.items.map(x => `<button class="chip" data-a="chatPick" data-id="${esc(m.id)}" data-v="${esc(x.uid)}">${esc(x.name)}</button>`).join('')}</div></div>` : '';
  if (m.card?.type === 'limits') {
    const c = m.card, names = c.sel.map(partName).join(', ');
    card = c.state === 'pending' ? `<div class="mcard">${c.pick ? `<div class="chips">${c.pick.map(k => `<button class="chip${c.sel.includes(k) ? ' on' : ''}" aria-pressed="${c.sel.includes(k)}" data-a="limPick" data-id="${esc(m.id)}" data-v="${k}">${esc(partName(k))}</button>`).join('')}</div>` : ''}
      <div class="row"><button class="btn small" data-a="limSave" data-id="${esc(m.id)}" ${c.sel.length ? '' : 'disabled'}>${T(c.remove ? 'Remove from Profile' : 'Save to Profile')}</button><button class="btn small ghost" data-a="limNo" data-id="${esc(m.id)}">${T('Not now')}</button></div>
      <p class="mute small">🔒 ${T('Stays on this device.')}</p></div>`
      : `<div class="mcard"><p class="mute small">${c.state === 'saved' ? `✓ ${T(c.remove ? 'Removed from Profile' : 'Saved to Profile')}: ${esc(names)} · <a href="#profile">${T('Profile')}</a>` : T('Profile not changed')}</p></div>`;
  }
  return `<div class="msg ${m.role}"><p>${esc(m.text)}</p>${card}</div>`;
}

function push(role, text, card, keepPlan) {
  store.update(st => {
    if (!keepPlan) st.chat.forEach(m => { if (m.card?.type === 'plan') m.card.live = false; if (m.card?.type === 'choose') m.card.state = 'old'; });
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
  if (['weight', 'no_delete', 'time_left', 'time_which'].includes(p.intent)) return false;
  const s = S(), topic = answerTopic(text, { weight: s.profile.weight, experience: s.profile.experience, muscles: p.muscles, T });
  if (p.intent === 'compare' && topic?.topic !== 'free') return false;
  if (topic) { push('coach', `${topic.text(lang)}\n\n${ct(lang, 'general')}`); return true; }
  if (['weekly', 'adjust_duration', 'recommend', 'compare', 'no_delete', 'time_left', 'time_which'].includes(p.intent) || p.minutes) return false;
  const asks = isQuestion(text), short = text.trim().split(/\s+/).length <= 4;
  if (p.intent === 'replace' || !(asks || short)) return false;
  const [e, ...others] = findExercises(text, s.customExercises); if (!e) return false;
  if (!asks && others.length > 1 && p.intent === 'generate') return false;
  const lim = s.profile.injuries.filter(k => LIMITS[k] && ruledOutBy(e, k, levelOf(s.profile, k)));
  push('coach', ct(lang, 'exercise', e.name, e.primary.map(m => legWords([m], lang)).join(', ')) + (lim.length ? '\n\n⚠ ' + ct(lang, 'exLimited', partNames(lim, lang)) : ''), { type: 'ex', id: e.id, others: others.map(o => o.id) });
  return true;
}

// The answer comes in the language of the question. When that does not show, in the language of the app.
export function handle(text) { const first = parse(text); first.lang = clearLang(text) || getLang(); inLang(first.lang, () => respond(text, first)); }
function respond(text, first) {
  const inj = findInjury(text), lang = first.lang;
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
  const wants = ['generate', 'recommend', 'weekly', 'replace', 'adjust_duration', 'time_left'].includes(p.intent);
  push('user', text);
  if (wants) run(inj.rest, p, lang, { injuries: all });
  const names = partNames(all, lang);
  if (!fresh.length && !unsure.length) { if (!wants) push('coach', `${ct(lang, 'hurtSaved', names)} ${ct(lang, 'hurtSee')}`, null, true); return; }
  const say = wants ? ct(lang, 'askSave') : `${ct(lang, unsure.length ? 'hurtWhich' : 'hurt', names)} ${ct(lang, 'hurtSee')}${unsure.length ? '' : ' ' + ct(lang, 'askSave')}`;
  pushLimits(say, fresh, unsure.length ? [...fresh, ...unsure] : null);
}

let undo = null; // offered as a toast after the reply
function swapNow(uid, reason, want, lang) {
  const s = S(), mode = s.active ? 'active' : 'draft', plan = s[mode], it = plan?.exercises.find(i => i.uid === uid); if (!it || !isOpen(it)) { push('coach', ct(lang, 'whichEx')); return; }
  const has = q => ex(it.exId)?.equip.some(g => g.some(o => q.includes(o))), wantName = want.map(EL).join(', ');
  if (want.length && has(want)) { push('coach', ct(lang, 'already')); return; }
  const mark = x => wf.markUnavailable(x, it.exId); if (reason === 'equipment') { if (mode === 'active') wf.mutateActive(mark); else store.update(st => mark(st.draft)); }
  let alts = alternatives(it.exId, want.length && reason === 'occupied' ? 'occupied' : reason, { ...wf.planCtx(S()[mode]), want: want.length ? want : undefined }, 30);
  if (want.length) { alts = alts.filter(a => a.ex.equip.some(g => g.some(o => want.includes(o)))); if (!alts.length) { push('coach', ct(lang, 'noWant', wantName.toLowerCase())); return; } }
  if (!alts.length) { push('coach', ct(lang, 'noAlt')); return; }
  const from = ex(it.exId).name, to = alts[0].ex;
  if (mode === 'active') wf.replaceActive(uid, to.id, false, reason); else store.update(st => { replaceInPlan(st.draft, uid, to.id, wf.planCtx(st.draft)); });
  push('coach', ct(lang, 'replaced', from, to.name) + (alts[1] ? ` ${T('Other options')}: ${alts.slice(1, 3).map(a => a.ex.name).join(', ')}.` : ''), mode === 'draft' ? planCard(S().draft) : undefined);
}
on('chatPick', el => {
  const m = S().chat.find(x => x.id === el.dataset.id), c = m?.card; if (c?.state !== 'pending') return;
  const uid = el.dataset.v, name = el.textContent.trim();
  inLang(c.lang, () => { push('user', name); if (c.ask === 'weight') { const it = (S().active || S().draft)?.exercises.find(i => i.uid === uid); if (it) push('coach', weightText(it.exId, it, c.lang)); } else swapNow(uid, c.reason, c.want || [], c.lang); });
  go(); scrollEnd();
});

// Weights come only from the person's own logged sets.
function weightText(id, it, lang) {
  const s = S(), e = ex(id), p = it || prescription(e, s.profile);
  if (['bw', 'time', 'cardio'].includes(e.load)) return ct(lang, 'weightBw', e.name);
  const r = recommend(e, p.repMin, p.repMax, s.history, s.profile, { recovery: recoveryMap(s.history, { custom: s.customExercises, inputs: s.recoveryInputs }) });
  if (r.action === 'new') return ct(lang, 'weightNew', e.name, r.weight ? W(r.weight) : null);
  const tg = r.targets, same = tg.every(t => t.weight === tg[0].weight);
  return ct(lang, 'weightDo', e.name, same ? `${+tg[0].weight > 0 ? W(tg[0].weight) + ' × ' : ''}${tg.map(t => t.reps).join(', ')}` : tg.map(t => `${W(t.weight)} × ${t.reps}`).join(', '), reasonText(r.reason));
}
function weightAnswer(text, lang) {
  const s = S(), clean = text.toLowerCase().replace(/(?<![a-z])(how|much|heavy|weight|should|i|use|today|for|on|my|the|this|next|lift|what|which|kg|lbs?|berapa|seberapa|beban|berat|yang|sebaiknya|saya|gunakan|pakai|hari|ini|untuk|di|angkat|harus)(?![a-z])/g, ' ');
  const named = findExercises(clean, s.customExercises)[0], plan = s.active || s.draft, low = text.toLowerCase();
  const inPlan = plan?.exercises.find(i => named ? i.exId === named.id : low.includes((ex(i.exId)?.name || '#').toLowerCase()));
  if (inPlan || named) { push('coach', weightText((inPlan?.exId || named.id), inPlan, lang), null, true); return; }
  if (s.active) { const it = s.active.exercises[s.active.cur]; if (it) { push('coach', weightText(it.exId, it, lang), null, true); return; } }
  if (plan?.exercises.length) { push('coach', ct(lang, 'whichWeight'), { type: 'choose', state: 'pending', ask: 'weight', lang, items: plan.exercises.map(i => ({ uid: i.uid, name: ex(i.exId)?.name || i.name })) }, true); return; }
  push('coach', ct(lang, 'weightNone'), null, true);
}
function compareText(lang) {
  const s = S(), r = weekReview({ history: s.history, custom: s.customExercises, profile: s.profile, weekStart: localDate(startOfWeek()), sessionsTarget: 0 });
  if (!r.count || !r.prevCount) return ct(lang, 'compareNone');
  const min = Math.round, line = (l, a, b) => `• ${T(l)}: ${a} (${T('last week')} ${b})`, lift = (l, x) => x.length ? `\n${T(l)}: ${x.slice(0, 3).map(i => `${i.name} ${i.pct > 0 ? '+' : '−'}${Math.abs(min(i.pct * 100))}%`).join(', ')}.` : '';
  return ct(lang, 'compare', [line('Workouts', r.count, r.prevCount), line('Sets', r.sets, r.prevSets), line('Total time', `${min(r.minutes)} ${T('min')}`, `${min(r.prevMinutes)} ${T('min')}`), line('Volume', W(min(r.volume)), W(min(r.prevVolume)))].join('\n'), lift('Stronger', r.improved) + lift('Went down', r.declined));
}

// protect: body parts from the message, for this request only.
function run(text, p, lang, protect) {
  const s = S();
  if (!protect) { push('user', text); if (answer(text, p, lang)) return; }
  const safe = protect ? partNames(protect.injuries, lang) : '';
  const showPlan = (msg, plan) => protect && !plan.exercises.length ? push('coach', ct(lang, 'protectEmpty', safe)) : push('coach', msg + (protect ? ' ' + ct(lang, 'protect', safe) : ''), planCard(plan));
  const planLimits = plan => { if (protect) plan.protect = { injuries: [...new Set([...(plan.protect?.injuries || []), ...protect.injuries])] }; };
  const minutes = p.minutes || s.profile.sessionMin || 45;
  undo = null;
  const offer = (msg, o) => push('coach', msg, { type: 'offer', state: 'pending', minutes, ...o }, true);
  try {
    switch (p.intent) {
      case 'generate': {
        const muscles = p.muscles.filter(m => m !== 'cardio');
        const category = p.category || (muscles.length ? 'custom' : 'ai');
        // A question is never taken as an order: the plan stays until the person taps the offer.
        if (!protect && isQuestion(text) && !isRequest(text)) {
          if (!muscles.length && !p.category && !p.minutes && !p.excludeEquip.length) push('coach', ct(lang, 'noAnswer'), null, true);
          else offer(ct(lang, 'offer'), { category, muscles: category === 'custom' ? muscles : [], excludeEquip: p.excludeEquip, name: category === 'custom' ? musclesName(muscles) : CATEGORIES[category].name });
          break;
        }
        const plan = wf.generate({ minutes, category, muscles: category === 'custom' ? muscles : [], excludeEquip: p.excludeEquip, protect });
        if (category === 'custom') { plan.name = musclesName(muscles); wf.setDraft(plan); }
        if (p.excludeEquip.length) plan.notes.push(`Avoiding: ${p.excludeEquip.map(e => EQUIP_LABEL[e] || e).join(', ')}`);
        showPlan(ct(lang, 'generate', TN(plan.name), Math.round(plan.estimate.totalMin)), plan);
        break;
      }
      case 'recommend': {
        const jp = justPlan({ ...wf.ctx({ profile: wf.withLimits(s.profile, protect) }) });
        const rec = recoveryMap(s.history, { custom: s.customExercises, inputs: s.recoveryInputs }), ok = s.history.length ? Object.keys(rec).filter(m => rec[m].status === 'ready') : [];
        if (s.draft && !protect && !isRequest(text)) { // there is a plan already, and nobody asked to change it
          offer(ct(lang, 'offerRec', T(jp.name), T(jp.why)) + (ok.length ? ' ' + ct(lang, 'ready', ok.slice(0, 6).map(ML).join(', ')) : ''), { category: jp.category, prog: jp.prog, name: jp.name }); break;
        }
        const plan = jp.prog ? wf.programme(jp.prog, minutes, protect) : wf.generate({ minutes, category: jp.category, protect });
        showPlan(ct(lang, 'recommend', T(jp.name), T(jp.why)) + (ok.length ? ' ' + ct(lang, 'ready', ok.slice(0, 6).map(ML).join(', ')) : ''), plan);
        break;
      }
      case 'replace': {
        const mode = s.active ? 'active' : s.draft ? 'draft' : null;
        if (!mode) { push('coach', ct(lang, 'noPlan')); break; }
        if (protect) { if (mode === 'active') wf.mutateActive(planLimits); else store.update(st => { planLimits(st.draft); }); }
        const plan = mode === 'active' ? S().active : S().draft;
        const open = plan.exercises.filter(isOpen), cur = mode === 'active' ? plan.exercises[plan.cur] : null, low = text.toLowerCase();
        const taken = p.equipMentions.filter(e => !p.wantEquip.includes(e)), uses = i => getExercise(i.exId, s.customExercises)?.equip.some(g => g.some(o => taken.includes(o)));
        let it = open.filter(i => low.includes((ex(i.exId)?.name || '#').toLowerCase())).sort((a, b) => ex(b.exId).name.length - ex(a.exId).name.length)[0] || null, many = [];
        if (!it && taken.length) { const hit = open.filter(uses); if (!hit.length) { push('coach', ct(lang, 'notInPlan')); break; } it = hit.includes(cur) ? cur : hit.length === 1 ? hit[0] : null; many = hit; }
        if (!it && !many.length && p.muscles.length) { const hit = open.filter(i => ex(i.exId)?.primary.some(m => expandMuscles(p.muscles).includes(m))); it = hit.includes(cur) ? cur : hit.length === 1 ? hit[0] : null; many = hit; }
        if (!it && !many.length && protect) { const bad = limitedIds(wf.profileFor(plan), s.customExercises); it = open.find(i => bad.has(i.exId)); }
        if (!it && !many.length && cur && isOpen(cur)) it = cur;
        if (!it) { // more than one could be meant: ask, change nothing
          const l = many.length ? many : open; if (!l.length) { push('coach', ct(lang, 'whichEx')); break; }
          push('coach', ct(lang, 'whichOf'), { type: 'choose', state: 'pending', ask: 'replace', lang, reason: p.reason, want: p.wantEquip, items: l.map(i => ({ uid: i.uid, name: ex(i.exId)?.name || i.name })) }); break;
        }
        swapNow(it.uid, p.reason, p.wantEquip, lang);
        break;
      }
      case 'adjust_duration': {
        if (protect) {
          const d = s.draft, plan = wf.generate({ minutes: p.minutes, category: d && !d.prog ? d.category : 'ai', muscles: d?.category === 'custom' ? d.muscles : [], protect });
          showPlan(ct(lang, 'generate', TN(plan.name), Math.round(plan.estimate.totalMin)), plan);
        } else if (s.active) { // the running workout comes first; the time already spent counts
          const left = p.minutes - wf.elapsedMs(s.active) / 60000; if (left < 1) { push('coach', ct(lang, 'timeOver')); break; }
          push('coach', ct(lang, 'timeLeft', fitTo(left).text)); undo = 'timeUndo';
        } else if (s.draft) {
          const np = wf.adjustDuration(structuredClone(s.draft), p.minutes);
          wf.setDraft(np);
          push('coach', ct(lang, 'duration', p.minutes, Math.round(np.estimate.totalMin)), planCard(np));
        } else {
          const plan = wf.generate({ minutes: p.minutes, category: 'ai' });
          showPlan(ct(lang, 'generate', TN(plan.name), Math.round(plan.estimate.totalMin)), plan);
        }
        break;
      }
      case 'time_left': {
        if (s.active) { push('coach', ct(lang, 'timeLeft', fitTo(p.minutes).text)); undo = 'timeUndo'; break; }
        const own = p.muscles.length || p.category, cat = own ? p.category || 'custom' : 'ai', d = s.draft;
        if (d && !own && !protect && !p.excludeEquip.length) { const np = wf.adjustDuration(structuredClone(d), p.minutes); wf.setDraft(np); push('coach', ct(lang, 'duration', p.minutes, Math.round(np.estimate.totalMin)), planCard(np)); break; }
        const plan = wf.generate({ minutes: p.minutes, category: cat, muscles: cat === 'custom' ? p.muscles : [], excludeEquip: p.excludeEquip, protect });
        showPlan(ct(lang, 'generate', TN(plan.name), Math.round(plan.estimate.totalMin)), plan);
        break;
      }
      case 'time_which': push('coach', ct(lang, 'timeWhich'), null, true); break;
      case 'no_delete': push('coach', ct(lang, 'noDelete'), null, true); break;
      case 'weight': weightAnswer(text, lang); break;
      case 'compare': push('coach', compareText(lang), null, true); break;
      case 'soreness': {
        const ms = expandMuscles(p.muscles.length ? p.muscles : []);
        if (!ms.length) { push('coach', lang === 'id' ? 'Bagian mana yang pegal? Contoh: "kaki saya pegal".' : 'Which muscles are sore? For example: "my legs are sore".'); break; }
        store.update(st => { const r = st.recoveryInputs; if (!r.date || Date.now() - r.date > 36 * 3600000) r.soreness = {}; ms.forEach(m => r.soreness[m] = 2); r.date = Date.now(); });
        const jp = justPlan(wf.ctx());
        push('coach', ct(lang, 'sore', legWords(p.muscles, lang)) + ct(lang, 'soreGen', T(jp.name)));
        break;
      }
      case 'weekly': {
        if (isQuestion(text) && !isRequest(text)) { push('coach', ct(lang, 'noAnswer'), null, true); break; }
        const days = Math.min(6, Math.max(2, p.days || parseInt(s.profile.freq) || 4));
        const plan = generateWeek({ split: recommendedSplit(days), days });
        push('coach', ct(lang, 'weekly', days, T(SPLITS[plan.split].name)), { type: 'week', plan, state: 'pending' });
        break;
      }
      case 'help': push('coach', ct(lang, 'help')); break;
      default: push('coach', ct(lang, 'unknown'));
    }
  } catch (err) { console.error(err); push('coach', ct(lang, 'unknown')); }
}

// A new plan took the place of another one: one tap brings the old one back.
let oldDraft = null;
on('draftUndo', () => { if (!oldDraft) return; wf.setDraft(oldDraft); oldDraft = null; store.update(st => st.chat.forEach(m => { if (m.card?.type === 'plan') m.card.live = false; })); toast(T('Your earlier plan is back')); go(); });
const offerCard = id => S().chat.find(m => m.id === id && m.card?.type === 'offer' && m.card.state === 'pending')?.card;
const closeOffer = id => store.update(st => { const m = st.chat.find(x => x.id === id); if (m) m.card.state = 'old'; });
on('offerNo', el => { closeOffer(el.dataset.id); go(); });
on('offerGo', el => {
  const c = offerCard(el.dataset.id); if (!c) return; const before = S().draft; closeOffer(el.dataset.id);
  const plan = c.prog ? wf.programme(c.prog, c.minutes) : wf.generate({ minutes: c.minutes, category: c.category, muscles: c.muscles || [], excludeEquip: c.excludeEquip || [] });
  if (c.category === 'custom') { plan.name = c.name; wf.setDraft(plan); }
  push('coach', ct(getLang(), 'generate', TN(plan.name), Math.round(plan.estimate.totalMin)), planCard(plan)); go(); scrollEnd();
  if (before) { oldDraft = before; toast(T('Your earlier plan was replaced'), { a: 'draftUndo', label: T('Undo') }); }
});
const say = q => { const before = S().draft; handle(q); if (!undo && before && S().draft && S().draft.id !== before.id) { oldDraft = before; undo = 'draftUndo'; } go(); scrollEnd(); if (undo) toast(T('Workout changed'), { a: undo, label: T('Undo') }); undo = null; };
on('ask', form => { const q = form.q.value.trim(); if (!q) return; form.q.value = ''; say(q); });
on('askEx', el => say(el.dataset.t));
on('clearChat', () => { store.update(st => { st.chat = []; }); go(); });
on('coachStart', () => begin(() => S().draft));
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
