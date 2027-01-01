# AI Gym Planner & Workout Tracker (PWA)

Mobile-first, offline-first gym coach. Plain HTML/CSS/ES modules, no build step, no server, no API costs.

## Run / install
- Host the folder on any static HTTPS host (GitHub Pages, Netlify, Cloudflare Pages) or locally: `npx http-server -p 8080 .`
- Open on your phone → Share → **Add to Home Screen** (iPhone) or **Install app** (Android/Chrome).
- After the first load everything (generator, tracker, timers, substitutions, saved workouts, coach) works offline.

## Structure
```
index.html, manifest.webmanifest, sw.js, icons/
css/app.css          the look: one colour per screen, light, dark and AMOLED
fonts/               Figtree (SIL Open Font License, see fonts/OFL.txt)
js/app.js            routing, nav, theme, service worker
js/first-paint.js, js/boot-check.js   run before the app: theme, and a message when it cannot start
js/version.js        the version number (keep sw.js the same)
js/store.js          saving, migration, restore points, backup, import, CSV/JSON export
js/idb.js            the second copy in IndexedDB
js/workflow.js       draft → active session → history lifecycle
js/i18n.js           English / Indonesian strings
js/data/exercises.js 236 exercises (muscles, equipment, cues, safety) + movement-pattern guidance
js/data/media.js     which movement picture belongs to which exercise
media/               movement pictures and credits
js/engine/           pure logic, no DOM (unit-testable)
  work.js, time.js   what counts as done; how long things take
  validate.js        checks backups, merges them
  adjust.js          fits a plan or a running workout to a new time
  generator.js       workout generation, time model, substitutions, "Just plan my workout"
  progression.js     double progression, e1RM, PRs (never auto-increases weight)
  limits.js          body-part limitations → exercises to leave out
  recovery.js        muscle readiness estimates (heatmap)
  volume.js          per-set/exercise/muscle volume, equipment conventions
  calories.js        time ledger and MET-based estimates (+ optional heart rate / wearable)
  weekly.js          2–6 day splits, missed-session rescheduling
  programme.js       the built-in Upper/Lower programme → plan (data in js/data/programme.js)
  trend.js           compares sessions of an exercise; weeks on target
  review.js          weekly review: sets vs target, improvements, focus
  plates.js          plate loading maths
  coach.js           rule-based EN/ID intent parser
  injury.js          finds injuries and pain in a chat message (EN/ID)
  answers.js         built-in answers and exercise lookup for the coach
js/integrations/wearables.js  adapter interface for future Apple Health / Health Connect / WHOOP / Fitbit / Garmin
js/ui/               screens (welcome.js first start, exhistory.js exercise history, report.js, notify.js, keyboard.js)
tests/               see below
docs/                CALCULATIONS.md (formulas), DATA.md (storage, migration, backup)
CHANGELOG.md, ROADMAP.md
```

## Tests
Need Node 22 and Playwright with Chromium. The browser tests expect the folder on port 8080: `npx http-server -p 8080 -c-1 .`

| File | What |
|---|---|
| `v16-engine.mjs` | calculations, advice, backups, coach commands (no browser) |
| `v16-generate.mjs` | 1,200 generated workouts, with measured accuracy (no browser) |
| `i18n.mjs` | every text exists in Indonesian (no browser) |
| `v16.mjs` | the 28 functional checks, migration from 1.0, damaged data |
| `v16-offline.mjs` | offline, updates, full storage; `OLD=<folder of an older release>` adds the update from it |
| `pages.mjs` | helper: opens the workout page a control is on |
| `v16-layout.mjs` | seven screen sizes, both languages; `WIDTHS=320,390` picks some; `SHOTS=<folder>` saves screenshots |
| `v17-engine.mjs` | comparing sessions, weeks on target, own rest times, limits on numbers (no browser) |
| `v17.mjs` | everything new in 1.7; `CHROME=<path to a full Chrome>` adds the rest message |
| `v19.mjs` | what 1.9 fixed: first weights, coach questions, focus, button sizes, hostile backups |
| `v110.mjs` | drop sets: logging, undo, planned ones, adding one afterwards, what they count for; `SHOTS=<folder>` saves screenshots |
| `v111.mjs` | the ready-made programmes: content, every gym, suggestion, following and switching; `SHOTS=<folder>` saves screenshots |
| `v1101.mjs` | correcting finished sets during the workout: numbers, type, drop sets, not done after all; `SHOTS=<folder>` saves screenshots |
| `v112.mjs` | the muscle growth and fat loss programmes: weekly sets, cardio, suggestion; `SHOTS=<folder>` saves screenshots |
| `v19-lang.mjs` | opens every screen and presses every kind of button in both languages, lists text that did not change |
| `scenarios.mjs`, `v11`–`v15.mjs` | everything from earlier versions |

## Notes
- This repository is public. Profile details, limitations and workouts live only in each user's browser storage; `defaultState()` must stay neutral.
- The page has a Content Security Policy (`index.html`): no inline scripts, no other hosts.
- Calories and recovery scores are estimates, not medical measurements.
- Cloud sync is off by design (no account needed); use Profile → Data & backup.
- 231 of 236 exercises have a movement picture (53 show a close variation and say so). Every exercise links to a video search. No videos are bundled.
- Movement pictures are CC BY-SA 4.0, see `media/CREDITS.md`. Rebuild them with `tools/build-media.cjs`.
