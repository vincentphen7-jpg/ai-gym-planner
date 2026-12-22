# Changelog

## 1.6.1
### Changed
- New home screen icon: a tilted dumbbell in the app's own colours.

## 1.6.0
Calculations, data safety and smarter advice. The look is unchanged.

### Fixed
- Time in a workout could add up to more than the workout (14 of 10 minutes). It now always adds up to the real, unpaused time.
- The planned warm-up and cooldown were counted as done. Now only what the person confirms counts.
- Calories were the same for 20 kg and 60 kg. Effort now takes load into account, in small and limited steps.
- The intensity chosen in Profile (low or high) had no effect on calories.
- Skipping the rest of an exercise removed the time and calories of its finished sets.
- Starting a template, or any other workout, could overwrite the running one.
- 90-minute plans were often much too short, without saying why.
- A backup made with an empty age could not be restored.
- A past workout shown in pounds could not be saved again for some weights.
- Editing a past workout kept its old totals until the next recalculation.
- "Without a cable machine" in chat excluded every machine; "45-minute" and "4-day program" were not understood.

### Added
- One start check for every way to start: resume, finish and save, discard (asks again) or cancel.
- "Time left" during a workout: 10, 15, 20, 30, more or custom, with undo.
- Durations from 10 to 120 minutes; a reason and optional extras when a plan stays shorter.
- Last time, target per set, best, estimated 1RM and the reason for every exercise. New advice: fewer sets, easy session, back after a break, easier week, plateau, other gym. Weight steps per kind of equipment.
- Daily check-in (sleep, energy, soreness, fatigue), clearer recovery categories, details when a muscle is tapped.
- "Want another variation" as a replacement reason; equipment can be missing for this workout only.
- Total, active, resting and wearable calories shown apart, with where the time went.
- Second copy of the data, restore points, merge or replace on import, a warning when saving fails.
- Coach: time left, weights, comparing weeks, "with dumbbells", asking back when unclear. It never deletes anything.

### Changed
- An app update waits for a tap and never interrupts a workout.
- Totals of past workouts are worked out again with the new formulas, so old calorie numbers can change. Logged sets do not.

## Earlier
- 1.5: colour tiles design
- 1.4: coach understands injuries and answers questions
- 1.3: limitations by body part
- 1.2: movement pictures
- 1.1: programme, weekly review, plates, measurements
- 1.0: first version
