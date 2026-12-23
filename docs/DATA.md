# Data, migration and backup

All data stays on the device. There is no account and no server.

## Where it is
| Place | What | Why |
|---|---|---|
| `localStorage` `gymplanner.v1` | Everything | Read at start; written right after each change |
| IndexedDB `gym-planner` → `core`, `sessions` | A second copy; one record per workout | Larger, and survives a damaged `localStorage` |
| IndexedDB → `points` | Restore points | Before the update, weekly (last two), before each import |

Only changed workouts are written to the second copy. Looking around writes nothing.

If `localStorage` is full, workouts live in IndexedDB only and the rest, the running workout included, stays in `localStorage`. If neither can save, a warning with an Export button stays on screen.

## Update from 1.0–1.5
1. The old text is read and missing fields are filled in. Existing values are kept.
2. The old text is stored untouched as the restore point *Before the update*.
3. The data is written to IndexedDB, read back, and the number of workouts, sets, templates, gyms, exercises, weights and measurements is compared.
4. The old key stays in use and is never removed, so an older version of the app can still open its data.

**Going back:** Profile → Data & backup → Restore points → *Before the update* → Use → Replace.

## Fields new in 1.7
`profile.restFor` (own rest per exercise, in seconds), `settings.restNotify`, `settings.bigStep`. A missing field gets its starting value; no other data changes, so 1.6 can still open it. `profile.gender` may be `na` (not said). Whether the first-start screens appear depends on `profile.setup`, and never when there is a workout.

## Limits on numbers
Age 13–100, height 100–250 cm, body weight 25–350 kg, session 10–180 min, rest 15–600 s, waist 30–250 cm, arm 10–80 cm (`RANGE` in `validate.js`). Stored values outside them are brought back when the app opens.

## Damaged data
Nothing is reset silently. Damaged text is kept as `gymplanner.v1.damaged`, the second copy is used when there is one, and a message says what happened. Single broken entries are left out and listed; the original can be downloaded.

## Backup
- **Export JSON** has everything, limitations included, so share it with care. **Export CSV** has one row per set.
- A reminder appears after the chosen number of days (Profile). The last backup date is shown there.
- **Import** checks the whole file first. A damaged file, another app's file, or one from a newer version changes nothing.
  - *Merge* adds missing workouts, templates, exercises, gyms and measurements. The same workout is recognised by id or by content and is not added twice. When both sides differ, the one on the device stays. Profile and settings stay.
  - *Replace* asks a second time, then puts the backup in place of everything. Undo is offered, and a restore point is kept.

## App updates
The service worker (`sw.js`) stores the whole app under its version. A new version installs only if every file arrives, then waits. It is offered when no workout is running and starts after a tap. Only caches named `gym-v…` and `gym-media-…` are ever removed.

For each release, change the version in both `js/version.js` and `sw.js`, and add new files to `ASSETS`; `tests/v16-offline.mjs` checks both.

## Limits
Browsers may clear site data when space runs out, and deleting the installed app deletes the data. An exported file is the only copy outside the device.
