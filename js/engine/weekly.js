// Weekly program planning and missed-session rescheduling (pure).
import { CATEGORIES } from './generator.js';
import { localDate, parseLocalDate, addDays, startOfWeek, uid, DAY_MS } from './util.js';
import { isWorking } from './volume.js';
import { getExercise } from '../data/exercises.js';
import { DAYS, DEFAULT_PROGRAMME, PROGRAMMES, followedId } from '../data/programme.js';
import { nextProgrammeDay } from './programme.js';

export const SPLITS = {
  full: { name: 'Full Body', cycle: () => ['full'] },
  upper_lower: { name: 'Upper Lower', cycle: () => ['upper', 'lower'] },
  ppl: { name: 'Push Pull Legs', cycle: () => ['push', 'pull', 'legs'] },
  arnold: { name: 'Arnold Split', cycle: () => ['chest_back', 'shoulders_arms', 'legs'] },
  hybrid: { name: 'Hybrid Split', cycle: d => ({ 2: ['full', 'full'], 3: ['upper', 'lower', 'full'], 4: ['push', 'pull', 'legs', 'upper'], 5: ['upper', 'lower', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'upper', 'lower', 'full'] })[d] || ['full'] },
  custom: { name: 'Custom Split', cycle: () => [] },
  programme: { name: 'Upper/Lower programme', cycle: () => [] },
};
export const DAY_SLOTS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
export function recommendedSplit(days) { return days <= 3 ? 'full' : days === 4 ? 'upper_lower' : days === 5 ? 'hybrid' : 'ppl'; }

const MAJOR = new Set(['chest', 'upper_chest', 'back', 'lats', 'quads', 'hamstrings', 'glutes', 'front_delts', 'side_delts']);
export function overlap(a, b) {
  const ma = (CATEGORIES[a]?.muscles || []).filter(m => MAJOR.has(m));
  const mb = new Set((CATEGORIES[b]?.muscles || []).filter(m => MAJOR.has(m)));
  return ma.filter(m => mb.has(m)).length;
}

function permutations(arr) {
  if (arr.length <= 1) return [arr];
  const out = [];
  arr.forEach((x, i) => permutations(arr.slice(0, i).concat(arr.slice(i + 1))).forEach(p => out.push([x, ...p])));
  return out;
}

// Order categories to minimise hard sessions for the same muscles on consecutive days.
function bestOrder(cats, slots) {
  const cost = order => order.reduce((c, cat, i) => i && slots[i] - slots[i - 1] === 1 ? c + overlap(order[i - 1], cat) : c, 0)
    + (slots.length && (slots[0] + 7 - slots[slots.length - 1] === 1) ? overlap(order[order.length - 1], order[0]) : 0);
  const uniq = [...new Set(permutations(cats).map(p => p.join('|')))].map(s => s.split('|'));
  return uniq.reduce((best, o) => cost(o) < cost(best) ? o : best, cats);
}

export function generateWeek({ split, days, start = startOfWeek(), customDays = null }) {
  const slots = customDays?.length ? customDays.map(d => d.day).sort((a, b) => a - b) : DAY_SLOTS[days] || DAY_SLOTS[3];
  let cats;
  if (split === 'custom' && customDays) cats = customDays.sort((a, b) => a.day - b.day).map(d => d.category);
  else {
    const cyc = SPLITS[split]?.cycle(slots.length) || ['full'];
    cats = slots.map((_, i) => cyc[i % cyc.length]);
    if (slots.length <= 6) cats = bestOrder(cats, slots);
  }
  const monday = localDate(start);
  const sessions = slots.map((d, i) => ({ id: uid('ws'), date: addDays(monday, d), category: cats[i], status: 'planned' }));
  const warnings = [];
  for (let i = 1; i < sessions.length; i++) if (slots[i] - slots[i - 1] === 1 && overlap(sessions[i - 1].category, sessions[i].category) >= 2) warnings.push(`${CATEGORIES[sessions[i - 1].category].name} and ${CATEGORIES[sessions[i].category].name} on back-to-back days share muscles. Keep one lighter.`);
  return { split, days: slots.length, weekStart: monday, pattern: slots.map((d, i) => ({ day: d, category: cats[i] })), sessions, warnings, createdAt: Date.now() };
}

// Which part of a planned session a finished workout covers (0–1).
export function covers(session, h, custom = []) {
  if (session.prog && h.prog) return session.prog === h.prog ? 1 : 0;
  if (h.category === session.category) return 1;
  const worked = new Set(h.exercises.filter(i => i.sets.some(isWorking)).flatMap(i => getExercise(i.exId, custom)?.primary || []));
  const want = CATEGORIES[session.category]?.muscles || [];
  if (session.category === 'cardio') return worked.has('cardio') ? 1 : 0;
  const major = want.filter(m => MAJOR.has(m)), list = major.length ? major : want;
  return list.length ? list.filter(m => worked.has(m)).length / list.length : 0;
}

export function weekFromPattern(pattern, weekStart, extra = {}) {
  return { ...extra, days: pattern.length, weekStart, pattern, sessions: pattern.map(p => ({ id: uid('ws'), date: addDays(weekStart, p.day), category: p.category, ...(p.prog ? { prog: p.prog } : {}), status: 'planned' })), warnings: extra.warnings || [], createdAt: Date.now() };
}
// The programme continues from the last session done, so a short week never skips one.
function rotate(plan, history) {
  const before = history.filter(h => h.endedAt && localDate(new Date(h.endedAt)) < plan.weekStart);
  const id = followedId(plan), { order } = PROGRAMMES[id], i = order.indexOf(nextProgrammeDay(before, id));
  plan.sessions.filter(s => s.prog !== 'extra').forEach((s, k) => { s.prog = order[(i + k) % order.length]; s.category = DAYS[s.prog].category; });
  return plan;
}
export function programmeWeekPlan(withExtra = false, start = startOfWeek(), history = [], id = DEFAULT_PROGRAMME) {
  const { order, days } = PROGRAMMES[id], keys = withExtra && days.extra ? [...order, 'extra'] : order;
  const pattern = keys.map(k => ({ day: days[k].weekday, category: days[k].category, prog: k }));
  return rotate(weekFromPattern(pattern, localDate(start), { split: 'programme', programme: id }), history);
}

// Tick off sessions that were really done, move missed ones, and start a fresh week when a new one begins.
export function syncWeek(plan, history, today = localDate(), custom = []) {
  if (!plan) return { plan, changed: false, notes: [] };
  let changed = false;
  const notes = [];
  const monday = localDate(startOfWeek(parseLocalDate(today)));
  if (plan.weekStart < monday) {
    const pattern = plan.pattern || patternOf(generateWeek({ split: plan.split, days: plan.days, start: parseLocalDate(monday) }), monday);
    const next = weekFromPattern(pattern, monday, { split: plan.split, ...(plan.programme ? { programme: plan.programme } : {}), warnings: plan.warnings });
    if (plan.split === 'programme') rotate(next, history);
    Object.assign(plan, next); changed = true;
    // Coming back mid-week: sessions before today are rescheduled below like any missed one.
  }
  const day = h => localDate(new Date(h.endedAt));
  const weekEnd = addDays(plan.weekStart, 6);
  const claimed = new Set(plan.sessions.map(s => s.doneBy).filter(Boolean));
  for (const s of plan.sessions) if (s.status === 'done' && !s.doneBy) { const h = history.find(x => x.endedAt && day(x) === s.date && !claimed.has(x.id)); if (h) { s.doneBy = h.id; claimed.add(h.id); changed = true; } }
  const workouts = history.filter(h => h.endedAt && !claimed.has(h.id) && day(h) >= plan.weekStart && day(h) <= weekEnd && h.exercises?.some(i => i.sets.some(s => s.done))).sort((a, b) => a.endedAt - b.endedAt);
  for (const h of workouts) {
    const d = day(h);
    const fit = plan.sessions.filter(s => s.status === 'planned').map(s => ({ s, c: covers(s, h, custom) })).filter(x => x.c >= 0.5)
      .sort((a, b) => b.c - a.c || (b.s.date === d) - (a.s.date === d) || (a.s.date < b.s.date ? -1 : 1))[0];
    if (fit) { fit.s.status = 'done'; fit.s.date = d; fit.s.doneBy = h.id; changed = true; }
  }
  const missed = plan.sessions.filter(s => s.status === 'planned' && s.date < today);
  if (missed.length) {
    const queue = [...missed, ...plan.sessions.filter(s => s.status === 'planned' && s.date >= today)].map(({ category, prog }) => ({ category, prog }));
    missed.forEach(s => { s.status = 'missed'; });
    plan.sessions = plan.sessions.filter(s => s.status !== 'planned');
    const lastDone = plan.sessions.filter(s => s.status === 'done').sort((a, b) => a.date < b.date ? 1 : -1)[0];
    let prev = lastDone && lastDone.date === addDays(today, -1) ? lastDone.category : null;
    let d = lastDone?.date === today ? addDays(today, 1) : today;
    if (lastDone?.date === today) prev = lastDone.category;
    while (queue.length && d <= weekEnd) {
      // The programme keeps its order; other splits may swap to avoid the same muscles back to back.
      const idx = plan.split === 'programme' ? (!prev || overlap(prev, queue[0].category) < 2 ? 0 : -1) : queue.findIndex(c => !prev || overlap(prev, c.category) < 2);
      if (idx === -1) { prev = null; d = addDays(d, 1); continue; } // rest day
      const x = queue.splice(idx, 1)[0];
      plan.sessions.push({ id: uid('ws'), date: d, category: x.category, ...(x.prog ? { prog: x.prog } : {}), status: 'planned', moved: true });
      prev = x.category; d = addDays(d, 1);
    }
    changed = true;
    notes.push('Missed sessions were moved to the rest of the week.');
    if (queue.length) notes.push('Not enough days left this week for every session, so some were dropped.');
  }
  plan.sessions.sort((a, b) => a.date < b.date ? -1 : 1);
  return { plan, changed, notes };
}
const patternOf = (plan, monday) => plan.sessions.map(s => ({ day: Math.round((parseLocalDate(s.date) - parseLocalDate(monday)) / DAY_MS), category: s.category }));
export const sessionName = s => DAYS[s.prog] ? DAYS[s.prog].name : CATEGORIES[s.category].name;
export const planName = plan => PROGRAMMES[followedId(plan)]?.name || SPLITS[plan?.split]?.name || '';
