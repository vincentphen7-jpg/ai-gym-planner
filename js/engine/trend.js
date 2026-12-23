// How one session of an exercise compares with the one before it, and how periods compare. Pure.
import { sum, localDate, parseLocalDate, addDays, startOfWeek } from './util.js';
import { e1rm } from './progression.js';
import { setVolume } from './volume.js';

const TIMED = ['time', 'cardio'], STACK = ['machine', 'cable', 'abw'];
/**
 * cur, prev: entries of exerciseHistory(). Returns a list, most important first:
 * weight · reps · strength · volume (more than last time) · lower · held · gym (another gym's machine, not compared) · first
 * More volume alone is only said as "volume": it is not proof of muscle growth.
 */
export function verdict(ex, cur, prev, bw = 75) {
  if (!prev) return ['first'];
  if (STACK.includes(ex.load) && cur.gymId && prev.gymId && cur.gymId !== prev.gymId) return ['gym'];
  const assist = ex.load === 'abw', w = s => +s.weight || 0, r = s => +s.reps || 0;
  const top = l => (assist ? Math.min : Math.max)(...l.map(w)), best = l => Math.max(0, ...l.map(s => e1rm(s.weight, s.reps)));
  const at = (l, x) => l.filter(s => w(s) === x), reps = (l, x) => Math.max(0, ...at(l, x).map(r));
  const a = top(cur.sets), b = top(prev.sets), harder = assist ? a < b : a > b, easier = assist ? a > b : a < b;
  const va = sum(cur.sets, s => setVolume(ex, { ...s, done: true }, bw)), vb = sum(prev.sets, s => setVolume(ex, { ...s, done: true }, bw));
  const out = [];
  if (harder && !TIMED.includes(ex.load)) out.push('weight');
  // The same weight with a better best set, or more reps over the same number of sets.
  const ta = sum(at(cur.sets, a), r), tb = sum(at(prev.sets, b), r), same = at(cur.sets, a).length === at(prev.sets, b).length;
  if (a === b && (reps(cur.sets, a) > reps(prev.sets, b) || (same && ta > tb))) out.push('reps');
  const ea = assist ? 0 : best(cur.sets), eb = assist ? 0 : best(prev.sets);
  if (ea && eb && ea > eb * 1.01) out.push('strength');
  if (vb > 0 && va > vb * 1.03) out.push('volume');
  if (out.length) return out;
  const less = ea && eb ? ea < eb * 0.97 : easier || (a === b && (reps(cur.sets, a) < reps(prev.sets, b) || (same && ta < tb * 0.95)));
  return [less ? 'lower' : 'held'];
}

// Weeks from Monday to Sunday that lie in [from, to] (local dates), with training days against the target.
export function weeksOnTarget(days, from, to, target) {
  const set = new Set(days), out = [];
  for (let m = localDate(startOfWeek(parseLocalDate(from))); m <= to; m = addDays(m, 7)) {
    const n = Array.from({ length: 7 }, (_, i) => addDays(m, i)).filter(d => set.has(d)).length;
    out.push({ week: m, n, ok: n >= target, now: addDays(m, 6) >= to });
  }
  return out;
}
// Weeks in a row on target. The running week counts once it is reached, and does not break the row before that.
export function streak(weeks) {
  let n = 0; for (const w of [...weeks].reverse()) { if (w.ok) n++; else if (!w.now) break; }
  return n;
}
