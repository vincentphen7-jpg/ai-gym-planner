// Weekly review: what was trained, what improved, what to do next. Pure.
import { getExercise } from '../data/exercises.js';
import { addDays, localDate, sum } from './util.js';
import { sessionStats } from './volume.js';
import { countSets } from './work.js';
import { activeMs } from './work.js';
import { e1rm, exerciseHistory } from './progression.js';
import { limitedIds } from './generator.js';

// Rule-of-thumb weekly set targets, lower for beginners.
export const REVIEW_GROUPS = {
  Chest: ['chest', 'upper_chest'], Back: ['back', 'lats'], Shoulders: ['front_delts', 'side_delts', 'rear_delts'], Quadriceps: ['quads'],
  Hamstrings: ['hamstrings'], Glutes: ['glutes'], Biceps: ['biceps'], Triceps: ['triceps'], Calves: ['calves'], Core: ['abs', 'core'],
};
const BIG = new Set(['Chest', 'Back', 'Shoulders', 'Quadriceps', 'Hamstrings', 'Glutes']);
export const setTarget = (g, exp) => ({ beginner: BIG.has(g) ? 8 : 4, intermediate: BIG.has(g) ? 10 : 6, advanced: BIG.has(g) ? 12 : 8 })[exp] || 8;

const best = sets => Math.max(0, ...sets.map(s => +s.weight > 0 ? e1rm(s.weight, s.reps) : +s.reps || 0));

export function weekReview({ history, custom = [], profile, weekStart, today = localDate(), sessionsTarget, easyWeek = false }) {
  const end = addDays(weekStart, 6), prevStart = addDays(weekStart, -7);
  const day = h => localDate(new Date(h.endedAt));
  const real = history.filter(h => h.endedAt && h.exercises.some(i => i.sets.some(s => s.done)));
  const cur = real.filter(h => day(h) >= weekStart && day(h) <= end), prev = real.filter(h => day(h) >= prevStart && day(h) < weekStart);
  const vol = l => sum(l, h => sessionStats(h, custom, profile.weight).totalVolume);
  const mins = l => sum(l, h => activeMs(h) / 60000);
  const sets = Object.fromEntries(Object.keys(REVIEW_GROUPS).map(g => [g, 0]));
  const ids = new Set();
  for (const h of cur) for (const it of h.exercises) {
    const e = getExercise(it.exId, custom), n = countSets(it.sets); if (!e || !n) continue;
    ids.add(it.exId);
    for (const [g, ms] of Object.entries(REVIEW_GROUPS)) sets[g] += e.primary.some(m => ms.includes(m)) ? n : e.secondary.some(m => ms.includes(m)) ? n / 2 : 0;
  }
  const noCalves = limitedIds(profile).has('standing_calf');
  const groups = Object.entries(sets).filter(([g]) => !(noCalves && g === 'Calves')).map(([g, n]) => ({ g, n, target: setTarget(g, profile.experience) }));
  const improved = [], declined = [];
  const before = real.filter(h => day(h) < weekStart);
  for (const id of ids) {
    const e = getExercise(id, custom); if (['abw', 'time', 'cardio'].includes(e.load)) continue;
    const was = exerciseHistory(id, before)[0]; if (!was) continue;
    const now = Math.max(...exerciseHistory(id, cur).map(x => best(x.sets))), old = best(was.sets);
    if (old && now > old * 1.01) improved.push({ name: e.name, pct: now / old - 1 });
    else if (old && now < old * 0.95) declined.push({ name: e.name, pct: now / old - 1 });
  }
  improved.sort((a, b) => b.pct - a.pct); declined.sort((a, b) => a.pct - b.pct);
  const over = today > end;
  const focus = [];
  if (!cur.length) focus.push({ k: over ? 'none' : 'start' });
  else {
    if (easyWeek) focus.push({ k: 'easy' });
    else groups.filter(x => x.n < x.target * 0.75).sort((a, b) => a.n / a.target - b.n / b.target).slice(0, 2).forEach(x => focus.push({ k: over ? 'low' : 'left', g: x.g, n: Math.ceil(x.target - x.n) }));
    if (over && cur.length < sessionsTarget) focus.push({ k: 'sessions', n: cur.length, t: sessionsTarget });
    if (declined.length) focus.push({ k: 'declined', name: declined[0].name });
    if (!focus.length) focus.push({ k: 'good' });
  }
  return { weekStart, end, over, count: cur.length, target: sessionsTarget, minutes: mins(cur), volume: vol(cur), sets: sum(cur, h => sessionStats(h, custom, profile.weight).totalSets), prevSets: sum(prev, h => sessionStats(h, custom, profile.weight).totalSets), prevMinutes: mins(prev), prevVolume: prev.length ? vol(prev) : null, prevCount: prev.length, groups, improved, declined, focus };
}

// The lift with the biggest relative gain over its last few sessions, for the headline tiles.
export function topLift(history, custom = [], now = Date.now()) {
  const done = history.filter(h => h.endedAt), ids = new Set(done.filter(h => now - h.endedAt < 60 * 86400000).flatMap(h => h.exercises.map(i => i.exId)));
  let out = null;
  for (const id of ids) {
    const e = getExercise(id, custom); if (!e || ['abw', 'time', 'cardio', 'bw', 'band'].includes(e.load)) continue;
    const points = exerciseHistory(id, done).slice(0, 5).reverse().map(x => ({ date: x.date, weight: Math.max(...x.sets.map(s => +s.weight || 0)) })).filter(x => x.weight > 0);
    if (!points.length) continue;
    const at = i => points.at(i)?.weight ?? points[0].weight, last = at(-1);
    const l = { id, name: e.name, points, weight: last, gain: last - points[0].weight, step: last - at(-2), rel: last / points[0].weight, date: points.at(-1).date };
    if (!out || l.rel > out.rel || (l.rel === out.rel && l.date > out.date)) out = l;
  }
  return out;
}
