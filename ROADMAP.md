# Roadmap

What is left after 1.7.0. Nothing here is promised.

## To check on real devices
- iPhone (Safari, installed app) and Android: the keyboard, the rest timer with a locked screen and in low power mode, the optional rest message.
- WebKit in the automated tests. So far they run in Chromium only.

## Ideas
- Exercise tempo as an input for time and calories.
- Movement steps and safety notes in Indonesian.

## Not possible in this kind of app
| Wish | What it needs |
|---|---|
| Cloud backup, accounts, sync between phones | A server, running costs and a privacy policy |
| Apple Health, Health Connect, live wearables | A native app from the app stores (`js/integrations/wearables.js` keeps the door open) |
| A rest alarm that always sounds with the screen locked | A native app; phones may pause web apps in the background |
| Premium features | Accounts and payments |

No analytics, trackers, sign-in or payments without explicit approval.
