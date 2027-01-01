# Changelog

## 1.12.0
Two programmes built on what research shows works best, for muscle growth and for fat loss.

### Added
- Muscle Growth programme (4 days): 10 or more sets a week for every big muscle in the 60 minute versions.
- Fat Loss programme (4 days): weights, then 10 or 15 minutes of easy cardio. Without a suitable cardio machine it suggests a walk.
- Both explain why they work. They are suggested when the goal in Profile and the training days fit.

## 1.11.0
More ready-made programmes to choose from.

### Added
- Five programmes next to Upper/Lower: Full Body (3 days), Busy week (2), Push Pull Legs + Upper Lower (5), Dumbbell (3) and Strength (3). Each day has a 30 and a 60 minute version.
- A page with all programmes. It marks the one that suits your training days, goal and gym, and the one you follow.
- Each programme keeps its own week count and its own place, so you can switch and come back. Plans and backups from before keep following Upper/Lower.

## 1.10.1
A finished set can be corrected right away during the workout.

### Added
- The last finished set is on the rest screen and the Set page, as "✎ 50 × 10". Tap it to change the weight, repetitions, type, RPE or RIR. The other finished sets of the exercise are in the same sheet.
- From there: add a forgotten drop set after that set, remove a drop set that was not done, or mark the set as not done yet.

### Changed
- On the Edit page the whole row of a finished set can be tapped.
- Correcting a weight also corrects the sets still to do that had taken over the wrong one.

## 1.10.0
Drop sets can be logged, and the workout has pages to swipe instead of one long page.

### Added
- "+ Drop set" on the rest screen, right after a set. The rest stops, the weight is filled in about 20% lighter, and more drops can follow.
- "+ Drop set" when editing a finished workout, for one that was not logged at the time.
- The workout has three pages: Set, Edit and Plan. Swipe left or right, or tap the names. While resting, the other pages show the timer at the bottom.
- An exercise planned with a drop set gets it by itself after the last set.

### Changed
- New colours without red or pink, in light, dark and AMOLED: grey before a workout, graphite and lime during a set, blue while resting. Delete buttons are orange, high fatigue is purple, and the app icon follows.
- A drop counts towards volume, repetitions, time and calories, but not as a separate set, and it no longer influences the advice for the next weight.

## 1.9.0
The whole app in Indonesian or English, and the fixes from the 1.8.1 review.

### Added
- Everything follows the language: steps, breathing, mistakes and safety for all 236 exercises, reasons, notes, workout names, reports, the shared picture and the CSV file. A new phone set to Indonesian starts in Indonesian; the switch is at the top of Profile.
- In Indonesian every exercise has a plain description under its gym name.
- AI Coach answers more: training every day, food around training, water, no growth, belly fat, supplements, illness, machines or free weights, stretching.

### Changed
- AI Coach answers a question first. It makes or replaces a workout only when asked, and the earlier plan can be brought back.
- Home gives one workout; other choices are one tap away under Workout.
- Progress without workouts is one message. The summary says one thing about weekly sets, not one per muscle.

### Fixed
- Warm-up sets are called warm-ups, and a first weight is marked as an estimate.
- Ticking a set without a weight asks first. 21.25 kg stays 21.25 kg.
- Sheets take and return the focus; buttons are at least 44 px high; every screen has a heading.
- Backup files are cleaned before they are used.

## 1.8.1
The app icon follows the new colours: the same dumbbell on raspberry, with pink and blue plates.

## 1.8.0
A new look: one screen, one colour. Pink before a workout, raspberry during a set, blue while you rest. In light, dark and AMOLED black.

### Changed
- Home opens with today's workout, how long you have, and one giant Start button.
- During a set the weight and the repetitions fill the screen, with one giant Done button.
- Resting fills the whole screen with blue that drains away. It shows what comes next; pause, 15 seconds more or less, and starting the set are one tap.
- Every other screen, the picture you share and the phone's top bar follow the new colours.
- The font is Figtree (SIL Open Font License).

## 1.7.0
First start, quicker logging, a better rest timer, deeper progress and more safety.

### Added
- First start: a few short screens (language, units, about you, training, gym, limitations). Everything can be skipped, a backup can be restored from there, and existing data is never touched. Open them again from Profile.
- Duplicate a gym. Deleting a gym, template or own exercise can be undone.
- During a set: copy the set before (or last time) with one tap, choose the weight buttons, see the next exercise, remove a set that is not done.
- Rest timer: pause it on its own, change the rest of one exercise and let the app remember it, an optional message when the rest is over. Coming back late, the app says how long ago the rest ended.
- Progress: 6 months, workouts per month, weeks on target, comparison with the period before.
- Full history per exercise. It says apart: more weight, more repetitions, higher estimated strength, more volume, held, lower. Another gym's machine is not compared.
- Report a problem: copy, share, or a public GitHub form. Nothing is sent by itself, and technical details hold no personal data.
- Privacy and help in Profile.

### Changed
- A field stays above the phone's keyboard while you type.
- Numbers have limits; a value that cannot be right is corrected, with a message.
- Gender is optional. Without it, starting weights and heart-rate calories lie in between.
- The heaviest set in the records is the one with the most repetitions at that weight.
- Content Security Policy: only the app's own files can run.

### Fixed
- "Back" as a button was translated as the muscle in Indonesian.
- The last label of a chart was cut off.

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
