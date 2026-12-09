# Alerts: server side (DRAFT, not deployed)

This folder is a draft for the UnitIQ opt-in alerts. It is not wired into rokwilder-api and nothing here is live.
The app page is member/alerts.html. Until this is deployed, the page keeps a member's picks on their phone only and says so.

## What it does
- POST /api/alerts/prefs (logged in): saves which alerts and states a member picked, and their phone push code if they allowed phone alerts. `{off:true}` turns everything off and deletes the push code.
- GET /api/alerts/prefs (logged in): returns their picks so a new phone shows the same choices.
- A daily scheduled run (cron) that sends:
  - Application deadlines: 7 days before and 1 day before each deadline, only from dates the state agency has posted (find/dates.json). No guessed dates.
  - Draw results posted: when Christopher (or a checker) marks a state's results as posted.
  - Field Scouting report ready: when a Field Scouting report file shows up under that member's My Packages.

## What it needs to go live
1. Run schema.sql on the D1 database (new table alert_prefs and alert_sent).
2. Phone alerts on the web/home-screen app: make a VAPID key pair. Public key goes in the page as window.RW_VAPID. Private key is a worker secret (VAPID_PRIVATE_KEY). Never put it in the repo or chat.
3. Phone alerts in the App Store and Google Play apps: an Apple push key (.p8) from the Apple Developer account and a Firebase project for Google. Those come after the developer accounts exist.
4. Email alerts: reuse the mailer the worker already uses for login codes and receipts. This is the fastest piece to turn on.
5. Merge alerts.mjs routes into the worker, add the cron trigger, test on a test account, then deploy.
