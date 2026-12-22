// How long things take. One model for planning, the live workout and calories. Pure.
export const SEC_PER_REP = { c: 3.5, i: 3 }; // compound, isolation: a normal controlled tempo
const SETUP = 10; // get in position and re-rack

// Seconds under effort in one set. A one-sided exercise is done twice.
export function workSec(ex, reps) {
  const n = +reps || 0;
  if (ex.load === 'cardio') return n * 60;
  if (ex.load === 'time') return n;
  return n * SEC_PER_REP[ex.mech === 'c' ? 'c' : 'i'] * (ex.uni ? 2 : 1);
}
// Planned length of a set, with setup.
export function setSeconds(ex, reps) {
  if (ex.load === 'cardio') return workSec(ex, reps || 10);
  if (ex.load === 'time') return workSec(ex, reps || 30) + SETUP;
  return workSec(ex, reps || 10) + SETUP * (ex.uni ? 3 : 1);
}
export function transitionSeconds(ex) {
  if (ex.load === 'bb') return 120;
  if (ex.load === 'cardio') return 60;
  return ex.load === 'machine' || ex.load === 'cable' ? 60 : 75;
}
