# How the numbers are worked out

Everything here is an estimate for healthy adults, made on the phone from what was logged. Nothing is a medical measurement. The code is in `js/engine/`; the tests that hold it in place are `tests/v16-engine.mjs` and `tests/v16-generate.mjs`.

## What counts as done (`work.js`)
- A set counts when it is ticked. A **working set** is a ticked set that is not a warm-up set.
- A **drop** (set type `drop`) is the tail of the set before it. Its weight and repetitions count for volume, time, calories and records. It is not a set of its own in set counts, adds half a set to the recovery load, and is left out of the advice for the next weight. The suggested weight is about 20% lighter, on a step the equipment has; assisted lifts get more help instead.
- "Skip" only removes sets that are not ticked. Ticked sets of a skipped exercise count everywhere: volume, time, calories, recovery, weekly sets, records and next-time advice.
- Exercise status: *completed* (every set), *partial* (some), *skipped* (none), *replaced* (swapped; its ticked sets stay under the old exercise). Deleted sets are counted apart and never treated as skipped.

## Time (`time.js`, `calories.js` → `timeLedger`)
Real length = end − start − pauses. The ledger divides that length and can never exceed it:

1. **Warm-up and cooldown**: only as confirmed by the person. "Not said" counts as 0 and is shown as not confirmed; the planned minutes are shown beside it.
2. **Lifting**: repetitions × 3.5 s (compound) or 3 s (isolation), twice for one-sided exercises; held and cardio exercises use their logged time.
3. **Rest**: time between ticks minus the set itself. A gap over 15 minutes is not rest.
4. **Setup and moving around**: whatever is left.

If the entries need more time than there was (sets ticked in one go, typed in later, or an impossible warm-up), they are scaled down to fit.

Planned time uses the same set lengths, plus 10 s setup per set, planned rest, 60–120 s to change station, warm-up and cooldown.

## Calories (`calories.js`)
`kcal = MET × 3.5 × body weight (kg) ÷ 200 × minutes`, added up over the ledger.

| Part | MET |
|---|---|
| Lifting, effort RPE 5 / 7.5 / 9+ | 3.5 / 5.0 / 6.0, straight lines between |
| Squat, hinge and lunge compounds | +0.5 |
| Isolation | −0.5 (never below 3.5 before the load correction) |
| Superset | +0.8 |
| Upper limit for lifting | 7.5 |
| Rest / setup / warm-up / cooldown | 1.8 / 2.0 / 3.5 / 2.3 |
| Resting energy | 1.0 |

The lifting values follow the [2024 Adult Compendium of Physical Activities](https://pacompendium.com/conditioning-exercise/) (3.5, 5.0 and 6.0 for resistance training, 7.5 for vigorous circuits). The small steps for exercise type, superset, rest and setup are this app's own assumptions.

**Effort is used once.** RPE, or 10 − RIR, sets the MET. The load then only corrects it where the two disagree: at most ±10% when an estimated 1RM is known, ±5% when strength is guessed from body weight. With no RPE but a known 1RM, effort comes from the load alone. Kilograms are never multiplied into calories. In the reported case (one set of 10 at RPE 7, 70 kg person, 10 minutes) 20 kg gives 26.3 kcal and 60 kg gives 26.6 kcal. The gap is small because the set lasts 35 seconds.

**Total, active, resting.** Total = active + resting. Resting is 1 MET over the unpaused time.

**Heart rate.** With an average between 60 and 220 the formula of Keytel et al. (2005) is used. It was made for steady cardio, and evidence for lifting is mixed, so with lifting it is averaged with the estimate above.

**Wearable.** A typed value replaces the app estimate and is never added to it. The person says if it is active or total; resting is added once to active. The app estimate stays visible for comparison only.

**Range.** ±20%, +5 points when less than half of the sets have an effort logged, +5 when more than half of the time is unexplained. This is a rule of thumb, **not** a validated confidence interval.

## Volume and strength
- Volume = load × repetitions, with dumbbell pairs counted twice and part of body weight for body-weight lifts (`volume.js`).
- Estimated 1RM (Epley) = weight × (1 + repetitions ÷ 30), with repetitions capped at 15; one repetition is the weight itself.
- Records are worked out from the logged sets, so editing or deleting a workout corrects them.

## Comparing sessions (`trend.js`)
One session of an exercise is compared with the one before it.

| Said | When |
|---|---|
| More weight | The heaviest set is heavier (less assistance on assisted machines) |
| More repetitions | Same top weight, with a better best set, or more in total over the same number of sets |
| Higher estimated strength | Estimated 1RM more than 1% higher |
| More volume | More than 3% higher. Shown on its own, because it is not proof of muscle growth |
| Lower / Held | None of the above; lower when estimated 1RM is more than 3% down |
| Not compared | Machine or cable weights from another gym |

**Weeks on target** run Monday to Sunday and count days with a workout against the lowest number of training days chosen. The running week does not break a row.

**Gender not said.** The starting weight uses 0.8 (between 0.65 and 1), and the heart rate formula uses the average of both.

## Next-time advice (`progression.js`)
Looks only at the same exercise. Machine and cable weights from another gym are not compared. The first rule that fits is used:

| Situation | Advice |
|---|---|
| No history | A careful starting guess, marked as a guess |
| Last done at another gym | Find the weight that feels the same |
| 21+ days ago (60+) | About 10% (20%) lighter |
| Muscle still looks very tired | Same weight, one set less |
| Top of the range on every set, average RPE ≤ 9 | Suggest one step up |
| Top of the range, but near the limit | Keep the weight |
| Below the range twice, or once at very high effort | About 10% lighter |
| Last set collapsed at RPE 9+ | One set less |
| 5+ steady weeks and falling or grinding | Consider an easier week |
| Four sessions over 14+ days without gain | Plateau: change something |
| Otherwise | One more repetition per set |

A weight never changes by itself; it needs a tap on Accept. The step per kind of equipment can be set in Profile.

## Recovery (`recovery.js`)
Each working set adds load to its main muscles and half to helping muscles, weighted by RPE/RIR and by how its volume compares with the usual (±15%). Load fades over time, slower for large muscles and when a muscle is trained often. Marked soreness adds to that muscle; poor sleep, low energy, general soreness and fatigue raise muscles that already carry load. Check-ins expire after 36 hours. The score only picks one of the categories shown. These weights are assumptions, not measured values.

## Workout length (`generator.js`, `adjust.js`)
Rest is tuned first (75–135% of normal), then sets. Limits per session stop it from filling time with fatigue: 24, 30 or 36 working sets (beginner, intermediate, advanced), 4–5 per exercise, 8–14 per muscle. When that leaves a plan more than 5% (and more than 1.5 minutes) short, the plan says why and offers easy cardio, mobility or one accessory.

"I have X minutes left" only changes sets that are not ticked. Exercises edited by hand go last. Removed work is kept aside and returns when there is more time.
