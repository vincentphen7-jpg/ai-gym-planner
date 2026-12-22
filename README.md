# AI Gym Planner & Workout Tracker (PWA)

Mobile-first, offline-first gym coach. Plain HTML/CSS/ES modules, no build step, no server, no API costs.

## Run / install
- Host the folder on any static HTTPS host (GitHub Pages, Netlify, Cloudflare Pages) or locally: `npx http-server -p 8080 .`
- Open on your phone → Share → **Add to Home Screen** (iPhone) or **Install app** (Android/Chrome).
- After the first load everything (generator, tracker, timers, substitutions, saved workouts, coach) works offline.

## Structure
```
index.html, manifest.webmanifest, sw.js, icons/
css/app.css          the look: colour tiles, light, dark and AMOLED
fonts/               Plus Jakarta Sans (SIL Open Font License, see fonts/OFL.txt)
js/app.js            routing, nav, theme, service worker
js/store.js          local persistence, backup/restore, CSV/JSON export
js/workflow.js       draft → active session → history lifecycle
js/i18n.js           English / Indonesian strings
js/data/exercises.js 236 exercises (muscles, equipment, cues, safety) + movement-pattern guidance
js/data/media.js     which movement picture belongs to which exercise
media/               movement pictures and credits
js/engine/           pure logic, no DOM (unit-testable)
  generator.js       workout generation, time model, substitutions, "Just plan my workout"
  progression.js     double progression, e1RM, PRs (never auto-increases weight)
  limits.js          body-part limitations → exercises to leave out
  recovery.js        muscle readiness estimates (heatmap)
  volume.js          per-set/exercise/muscle volume, equipment conventions
  calories.js        MET-based estimates (+ optional heart-rate / wearable override)
  weekly.js          2–6 day splits, missed-session rescheduling
  programme.js       the built-in Upper/Lower programme → plan (data in js/data/programme.js)
  review.js          weekly review: sets vs target, improvements, focus
  plates.js          plate loading maths
  coach.js           rule-based EN/ID intent parser
  injury.js          finds injuries and pain in a chat message (EN/ID)
  answers.js         built-in answers and exercise lookup for the coach
js/integrations/wearables.js  adapter interface for future Apple Health / Health Connect / WHOOP / Fitbit / Garmin
js/ui/               screens
tests/v13.mjs        end-to-end checks for limitations and private defaults
tests/v15.mjs        colour tiles, big set controls, contrast, theme change on upgrade
tests/v14.mjs        coach injuries and questions, balanced programme under limitations
tests/v12.mjs        end-to-end checks for the movement pictures
tests/v11.mjs        end-to-end checks for version 1.1, including upgrading v1.0 data
tests/scenarios.mjs  end-to-end checks of the 9 required scenarios (Playwright)
```

## Tests
`npx http-server -p 8080 -c-1 . & node tests/scenarios.mjs && node tests/v11.mjs` (needs Playwright + Chrome).

## Notes
- This repository is public. Profile details, limitations and workouts live only in each user's browser storage; `defaultState()` must stay neutral.
- Calories and recovery scores are estimates, not medical measurements.
- Cloud sync is off by design (no account needed); use Profile → Data & backup.
- 231 of 236 exercises have a movement picture (53 show a close variation and say so). Every exercise links to a video search. No videos are bundled.
- Movement pictures are CC BY-SA 4.0, see `media/CREDITS.md`. Rebuild them with `tools/build-media.cjs`.
