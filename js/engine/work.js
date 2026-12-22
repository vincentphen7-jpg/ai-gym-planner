// What counts as done, everywhere in the app. Pure.
//
// Set:      done            → it counts. Skipping, replacing or cutting an exercise never changes that.
//           done + "warmup" → it counts as activity (time, calories) but not as training (volume, records, recovery).
//           not done        → it never counts.
// Exercise: see itemStatus().
export const isDone = s => !!s?.done;
export const isWorking = s => !!s?.done && s.type !== 'warmup';
export const doneSets = it => (it?.sets || []).filter(isDone);
export const workingSets = it => (it?.sets || []).filter(isWorking);
// Sets that are still to do: none when the rest of the exercise was skipped.
export const openSets = it => it?.skipped ? [] : (it?.sets || []).filter(s => !s.done);
export const isOpen = it => openSets(it).length > 0;

// 'completed' every set done · 'partial' some done, the rest skipped or never reached · 'skipped' nothing done
// 'replaced' stopped halfway and swapped (its done sets stay) · 'open' still to do in an active workout
export function itemStatus(it, ended = true) {
  const done = doneSets(it).length, all = (it?.sets || []).length;
  if (it?.replacedBy && done) return 'replaced';
  if (done && done === all) return it.cut?.length ? 'partial' : 'completed';
  if (it?.skipped || ended) return done ? 'partial' : 'skipped';
  return 'open';
}

// The rest of an exercise is dropped, not the sets already done.
export const skipRest = it => { it.skipped = true; };

export const pausedMsAt = (s, now) => (s.pausedMs || 0) + (s.pausedAt && !s.endedAt ? Math.max(0, now - s.pausedAt) : 0);
// Time really spent, without pauses. Never negative, also when the phone's clock was changed.
export const activeMs = (s, now = Date.now()) => s?.startedAt ? Math.max(0, (s.endedAt || now) - s.startedAt - pausedMsAt(s, now)) : 0;
