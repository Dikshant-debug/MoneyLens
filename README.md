<div align="center">

# 💸 MoneyLens

**A private personal finance tracker: safe-to-spend, bills, money owed, split bills, voice entry, forecasts and optional live cloud sync.**

Plain HTML, CSS and JavaScript. No build step, no framework, no server. Your data stays in your browser.

![tests](https://img.shields.io/badge/unit%20tests-59%20passing-brightgreen) ![stack](https://img.shields.io/badge/stack-vanilla%20JS%20%C2%B7%20Supabase%20%C2%B7%20PWA-7c3aed) ![license](https://img.shields.io/badge/data-stays%20on%20your%20device-db2777)

<img src="docs/demo.gif" alt="MoneyLens demo: quick add, voice entry with several expenses, owed, forecast, dark mode" width="300">

</div>

Open `index.html` (double-click works) or host the folder anywhere static. Data lives in `localStorage`
(`moneylens.v1`); cloud sync is optional and off until you sign in.

## Screenshots
| Home | Forecast | Owed |
|---|---|---|
| <img src="docs/screenshots/home.png" width="320"> | <img src="docs/screenshots/forecast.png" width="320"> | <img src="docs/screenshots/owed.png" width="320"> |

| Budgets | Activity | Dark mode | Phone |
|---|---|---|---|
| <img src="docs/screenshots/budgets.png" width="240"> | <img src="docs/screenshots/activity.png" width="240"> | <img src="docs/screenshots/home-dark.png" width="240"> | <img src="docs/screenshots/home-mobile.png" width="140"> |

## Highlights
- **Entry screen**: a focusing lens ring, the builder's name as a title card, then today's real safe-to-spend and logging streak. Once a day, skippable, still frame for reduced-motion.
- **Safe to spend today**: income left, minus upcoming bills, spread over the remaining days.
- **Voice entry in English, Hinglish and Hindi**: "300 petrol and 150 tea yesterday from UPI", "paanch hazaar rent", or ask "how much did I spend this month?" and hear the answer.
- **Lend / borrow tracking**: linked to your accounts, part payments, one-tap WhatsApp reminders, and bill splitting with friends.
- **Forecasts that are measured, not guessed**: every model is replayed on your own past data and its error is shown (see below).
- **Live two-way sync** between phone and laptop through your own Supabase project, with conflict-safe merging.
- **Installable PWA**, works offline, bank CSV and SMS import, backup and restore.

## How the models were built and tested
Three small models, each chosen to be explainable in one line, and each **checked against history before it is trusted**:

| Model | What it does | How it is validated |
|---|---|---|
| **Next-month spending forecast** (`js/domain/predict.js`) | Tries 8 methods per category over *all* your months (blend, weighted average, median of 3, damped trend, same-month-last-year, ...) | Walk-forward backtest: for each past month, predict it using only the months before it. With 3+ test months the lowest-error method is used; with fewer, a steady blend (one lucky test isn't evidence). A category's range comes from its own past error. |
| **30-day cash forecast** (`js/domain/cashflow.js`) | Learns daily spending from up to 12 weeks, recent weeks weighted more, one-off big days capped; optional day-of-week pattern | The weekday pattern is used only if it beat a flat average when replayed on your last 4 weeks. |
| **Category guesser** (`js/domain/classify.js`) | Naive Bayes on the words of every note you've categorised, behind your keyword rules | Time-ordered holdout (learn from the oldest 70%, guess the newest 30%); accuracy is shown in the app. It stays silent unless it has 20+ examples and is confident. |

Run the benchmark yourself: `node tests/bench_models.js`. On a fixed-seed **synthetic** history
(30 months with seasonality, drift and one-off spikes) the best of the original 4 methods missed by 15.8% and the method now
selected missed by 9.9%; with big synthetic weekends, daily cash-forecast error fell from about Rs 182 to about Rs 45.
These numbers show the method works. They are **not** a claim about real-world accuracy, which depends on your own data and
is displayed live on the Forecast tab.

## Tech
Vanilla JavaScript (classic scripts, registry pattern), CSS, Web Speech API, Service Worker / PWA, Supabase (Postgres, Auth,
Realtime, row-level security) for optional sync, Node test runner + Playwright for tests, GitHub Actions to test and deploy.

## Author
Built by **Dikshant Chamorshikar** (B.Tech CSE, Data Science, DYPIU Pune). Data analytics and data engineering projects:
[github.com/Dikshant-debug](https://github.com/Dikshant-debug).

## What it does
- **Home**: safe-to-spend hero (with upcoming bills already set aside), quick add, smart alerts, net worth with a 6-month sparkline, bills due this week, goals, weekly challenge, charts.
- **Activity**: search and filter (category, type, impulse/planned/needed tag, single day from the calendar).
- **Plan**: Budgets · Goals (target, deadline, "save ₹X/day", ETA) · Bills (one-off or monthly, "Paid" creates the expense) · Owed (money lent / borrowed).
- **Insights**: Overview (+ impulse tracker) · Calendar heatmap · Badges & weekly challenge · Year in review (print / save as PDF).
- **Shortcuts**: one-tap repeat entries ("Chai ₹20") as chips under Quick add; create with ＋ New or "Save as shortcut" on any transaction.
- **Voice add**: 🎤 in Quick add. Say "300 petrol", "spent 450 on swiggy dinner", "two thousand groceries yesterday", "received 50000 salary". It fills the form; you tap Add. Needs Chrome/Edge/Safari (Chrome sends audio to Google to transcribe).
- **Auto-learn categories**: fix a category (edit, tap a chip, or change it in the SMS review) and the merchant word is added to your keyword rules; a merchant that lands in the same category 3+ times is learned automatically. Rules sync with your settings.
- **Forecast** (Insights): a 30-day cash forecast (your balance day by day from bills, income and usual spending, with a low-balance warning) and a next-month spending predictor per category. The predictor tries 4 simple models, backtests them walk-forward on your past months, picks the best, and shows its real accuracy.
- **Report** (Insights): a one-page monthly report. Print / save as PDF, or copy a WhatsApp-ready summary.
- **Search**: press `/` (or tap 🔍) to search transactions, goals, bills, money owed and shortcuts at once.
- **Data**: import bank CSV, paste bank SMS, backup/restore, accounts, categories, keyword rules, cloud sync, install-as-app, evening reminder.

## Project layout
```
index.html            loads everything, in the order below
css/                  base, glass, hero, toast, motion, features
js/
  core/               util.js (helpers), store.js (state, migrate, save, save hooks)
  app/                registry.js, render.js, actions.js, forms.js, events.js, pwa.js, boot.js
  domain/             PURE logic, no DOM: ledger, finance, accounts, goals, owed, bills,
                      streaks, analytics, badges, alerts, learn, classify, templates, voice, predict, cashflow, split, search, report,
                      csv, smsparser, insights, demo
  sync/               merge.js (pure merge), cloud.js (Supabase client + sync loop)
  ui/                 charts, effects, shell, hero, home, modals, import, sms, sync_card
  ui/views/           one file per screen / sub-screen
tests/                unit.test.js (Node), e2e_features.py (Playwright), bench_models.js (model accuracy), load.js
docs/                 demo.gif and screenshots used in this README
sw.js, manifest.webmanifest, icons/    installable-app files
supabase.sql          table + security policies for optional sync
```
Scripts are classic `<script>` tags that share one global scope (that's what lets `index.html` work by
double-click; ES modules are blocked on `file://`). **Order matters**: `core` → `registry` → `domain` → `sync` → `ui` → `app`.

### Where to look when something breaks
| Symptom | Look in |
|---|---|
| Wrong number (balance, net worth, goal %, bill due) | `js/domain/<that feature>.js`, then its unit test |
| Wrong text/layout on a screen | `js/ui/views/<screen>.js` |
| Button does nothing | `data-act="x"` in the HTML → `A.x` in `actions.js` or the feature's view file |
| Form doesn't save | `data-form="x"` → `FORMS.x` in `app/forms.js` or the feature's view file |
| Sync oddities | `sync/merge.js` (rules) and `sync/cloud.js` (network) |
| Old data looks wrong after update | `migrate()` in `core/store.js` |

### Adding a feature (the registry pattern)
Feature files register themselves instead of editing a central file:
- click handler: `A.myAction = el => {...}`  ↔ `data-act="myAction"`
- form: `FORMS.myForm = (fields, event) => {...}` ↔ `data-form="myForm"`
- Plan / Insights sub-tab: `PLAN_VIEWS.key = {label, order, render}` / `INS_VIEWS.key = {...}`
- Home card: `HOME_CARDS.push({order, render})`; Data card: `DATA_CARDS.push(fn)`
- change/input listeners: `CHANGE_HANDLERS.push(target => handled)`; run after render: `AFTER_RENDER.push(fn)`

Then add the file to `index.html`. Rules that keep data safe: write transactions and entities through
`addTx / updateTx / removeTx / addEntity / updateEntity / removeEntity` (they stamp `updatedAt` and
leave deletion tombstones, which sync relies on), call `save()` after, and keep `domain/` free of DOM code.
Amounts are integer **paise**; dates are `YYYY-MM-DD` strings.

## Run the tests
```bash
npm install        # only needed for prettier
npm test           # 59 unit tests: balances, goals, bills, alerts, badges, analytics, merge, sync (fake server)
pip install playwright && playwright install chromium
npm run test:e2e   # clicks through every screen in a real headless browser
python3 tests/e2e_restore.py # backup restore through the real file picker
python3 tests/e2e_cardnav.py # tapping Home cards opens their pages
python3 tests/e2e_intro.py   # entry screen: widths 320 to 1280, once-a-day rule, reduced motion
```

## Put it online (free)
Any static host works. **GitHub Pages**: push this folder to a repo → Settings → Pages → deploy from `main` / root.
**Vercel / Netlify**: import the repo, no build command, output directory is the repo root.
Installing as a phone app (and the service worker) needs `https`, which these give you. Opening the file
locally still works, minus install. Bump `CACHE` in `sw.js` whenever you change files so installed copies update.

## Cloud sync (optional, uses your own free Supabase project)
1. Create a project at supabase.com. In **SQL Editor**, run `supabase.sql`.
2. **Project Settings → API**: copy the Project URL and the `anon` public key (the anon key is meant to be public; the row-level-security policies are what protect your data. Never use the `service_role` key here).
3. Optional: **Authentication → Providers → Email**, turn off "Confirm email" for quicker sign-up.
4. In MoneyLens: **Data → Cloud sync**, paste URL + key, create an account, sign in. Repeat on your other device with the same account.

How merging works: every transaction/goal/bill/entry has `updatedAt`; the newer edit wins, and deletions are
remembered (90 days) so they propagate. Settings (budgets, categories, accounts, rules, recurring, opening balances)
sync as one block, newest change wins. Theme, dismissed alerts and the reminder stay per-device.
Your finance data is stored as one JSON row in **your** Supabase project, readable by you (it is not end-to-end encrypted).

## Honest limits
- Cloud sync merging is tested against a fake in-memory server (merge rules, retries, deletes); the live Supabase connection is verified by hand, not by automated tests. Expect to debug the first real run; errors show on the Data tab.
- Reminders fire only while the app is open or running in the background. A static web app can't wake a closed phone; real push needs a server.
- The SMS parser was tested on a limited set of bank formats. It shows a review screen before anything is added, so check the amounts.
- Voice input can't be tested in headless browsers: the sentence parser and the on-screen flow (with a fake recogniser) are tested, the real microphone and Hindi recognition accuracy are not.
- Forecast accuracy figures in this README come from synthetic data; the real figures are computed live from your own history.
- Net worth counts investments at cost (what you put in), not market value.


## Deploy (free)

### GitHub Pages (recommended, includes automatic tests)
1. Create a new GitHub repo and push this folder to its `main` branch.
2. Repo **Settings -> Pages -> Build and deployment -> Source: GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` runs the unit tests and publishes the site.
   Your app will be at `https://<your-username>.github.io/<repo-name>/`.

### Vercel
Import the repo at vercel.com/new, leave Framework Preset as **Other** and click Deploy. `vercel.json` makes it publish only the app files. Every push to `main` redeploys.

### Netlify
Drag the folder onto app.netlify.com/drop, or connect the repo. `netlify.toml` publishes only the app files.

After deploying: open the link on your phone and use **Add to Home Screen** to install it. Your data stays in
that browser's storage, so each device starts empty until you turn on cloud sync (see above).
