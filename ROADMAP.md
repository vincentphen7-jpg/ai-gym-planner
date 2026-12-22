# Roadmap

Requested for later. None of this is part of 1.6.0. "Now" says what the app already has.

## 10. Onboarding and personalisation
Now: neutral starting profile, everything editable in Profile, four gym presets, several gyms, limitations by body part.
- First-start screens: name, age, gender (optional), height, weight, experience, goal, days per week, session length, equipment, units, limitations, language. Optional parts can be skipped.
- Duplicate a gym profile.
- Explain where personal data is kept during those screens. Never overwrite an existing profile.

## 11. Mobile UI/UX
Now: large set controls, light, dark and AMOLED themes, safe areas, layout tested from 320 px to desktop.
- "Copy previous set" button; pick which quick weight buttons are shown during a set.
- Check on real phones that the keyboard never covers an input.
- Reorder exercises by dragging; one-handed review of the active screen.

## 12. Rest timer in the background
Now: the timer works from timestamps, survives reload and lock, and can be changed or skipped; optional sound and vibration.
- Pause and resume the rest timer on its own.
- Optional notifications where the browser supports them, with a clear note that iOS and Android may delay or block them.
- Tests on real devices with the screen locked and in low power mode.

## 13. Progress and analytics
Now: volume, calories, records, estimated 1RM, body weight, measurements, calendar, weekly sets per muscle, weekly review.
- Filters for 6 months and 1 year; workouts per month; consistency.
- Full history when an exercise is tapped.
- Say apart: more weight, more repetitions, more volume, higher estimated strength, held, lower. Volume alone is not shown as muscle growth.

## 16. Security and commercial readiness
Now: user text is escaped, imports are checked, destructive actions ask first, data can be exported and deleted, privacy and estimate notes are shown.
- A simple way to report a problem (opens a prefilled message; sends nothing by itself).
- Content Security Policy; numeric limits on every field.
- Keep the door open for cloud backup, accounts, sync, Apple Health, Health Connect, wearables and premium features. No analytics, trackers, sign-in or payments without explicit approval.

## Other ideas from 1.6.0
- Exercise tempo as an input for time and calories.
- WebKit in the automated tests, and a check on a real iPhone and Android phone.
- Movement steps and safety notes in Indonesian.
