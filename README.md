# MoneyLens

A private personal finance tracker. Plain HTML, CSS and JavaScript: **no build step, no framework, no server.**
Open `index.html` (double-click works) or host the folder anywhere static. Your data lives in your browser's
`localStorage` (key `moneylens.v1`); cloud sync is optional and off until you set it up.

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
                      streaks, analytics, badges, alerts, learn, templates, voice, predict, cashflow, search, report,
                      csv, smsparser, insights, demo
  sync/               merge.js (pure merge), cloud.js (Supabase client + sync loop)
  ui/                 charts, effects, shell, hero, home, modals, import, sms, sync_card
  ui/views/           one file per screen / sub-screen
tests/                unit.test.js (Node), e2e_features.py (Playwright), load.js (test harness)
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
npm test           # 35 unit tests: balances, goals, bills, alerts, badges, analytics, merge, sync (fake server)
pip install playwright && playwright install chromium
npm run test:e2e   # clicks through every screen in a real headless browser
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
- Cloud sync is tested against a fake in-memory server (merge rules, retries, deletes), **not** against a live Supabase project. Expect to debug the first real run; errors show on the Data tab.
- Reminders fire only while the app is open or running in the background. A static web app can't wake a closed phone; real push needs a server.
- The SMS parser was tested on a limited set of bank formats. It shows a review screen before anything is added, so check the amounts.
- Voice input can't be tested in headless browsers; the sentence parser is unit-tested, the microphone itself was not.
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
