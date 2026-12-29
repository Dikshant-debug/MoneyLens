const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./load.js");

const fresh = seed => load(seed);

test("migrates an old v1 save without losing data", () => {
  const old = {
    v: 1,
    tx: [
      {
        id: "a",
        date: "2026-01-05",
        type: "expense",
        amount: 5000,
        category: "Food & Dining",
        account: "UPI",
        note: "x",
      },
    ],
    budgets: { "Food & Dining": 100000 },
    categories: [{ name: "Others", icon: "🧾", color: "#999", type: "expense", saving: false }],
    accounts: ["Cash"],
    rules: {},
    recurring: [],
  };
  const c = fresh(old);
  assert.equal(c.run("state.tx.length"), 1);
  assert.equal(c.run("state.tx[0].updatedAt"), 1);
  assert.equal(c.run("state.budgets['Food & Dining']"), 100000);
  assert.equal(c.run("state.goals.length"), 0);
  assert.equal(c.run("state.categories.some(x=>x.name==='Goal savings')"), true);
});

test("ledger: delete leaves a tombstone, update restamps", () => {
  const c = fresh();
  c.run(
    `globalThis.t1 = addTx({date: today(), type:"expense", amount:100, category:"Others", account:"Cash"})`
  );
  assert.ok(c.run("t1.updatedAt") > 0);
  c.run("removeTx(t1.id)");
  assert.equal(c.run("state.tx.length"), 0);
  assert.ok(c.run("state.deleted[t1.id]") > 0);
});

test("account balance and net worth", () => {
  const c = fresh();
  c.run(`setAccountBalance("Bank", 100000)`); // ₹1000
  c.run(`addTx({date: today(), type:"expense", amount:30000, category:"Others", account:"Bank"})`);
  c.run(`addTx({date: today(), type:"income", amount:50000, category:"Salary", account:"Bank"})`);
  assert.equal(c.run(`accountBalance("Bank")`), 120000);
  c.run(`addTx({date: today(), type:"expense", amount:20000, category:"Investments", account:"Bank"})`);
  assert.equal(c.run(`accountBalance("Bank")`), 100000);
  assert.equal(c.run(`netWorth().total`), 120000); // invested counted at cost
  c.run(`addEntity("owed",{person:"A",amount:5000,dir:"lent",date:today(),settled:false})`);
  c.run(`addEntity("owed",{person:"B",amount:2000,dir:"borrowed",date:today(),settled:false})`);
  assert.equal(c.run(`netWorth().total`), 123000);
  c.run(`setAccountBalance("Bank", 1)`);
  assert.equal(c.run(`accountBalance("Bank")`), 1);
});

test("goals: contributions, percent, per-day need, status", () => {
  const c = fresh();
  c.run(`globalThis.g = createGoal({name:"Laptop", target: 100000, deadline: addDays(today(), 100)})`);
  c.run(`contributeToGoal(g.id, 25000, "Bank")`);
  const st = JSON.parse(c.run(`JSON.stringify(goalStats(g))`));
  assert.equal(st.saved, 25000);
  assert.equal(st.pct, 25);
  assert.equal(st.perDay, 750); // 75000 / 100 days
  assert.equal(c.run(`summarize(monthOf(today())).spent`), 0); // goal savings is not "spent"
  assert.equal(c.run(`summarize(monthOf(today())).invested`), 25000);
  c.run(`contributeToGoal(g.id, 80000, "Bank")`);
  assert.equal(c.run(`goalStats(g).status`), "done");
});

test("bills: due soon, overdue, pay creates tx, manual recurring", () => {
  const c = fresh();
  c.run(
    `addEntity("bills",{name:"Card due",amount:400000,due:addDays(today(),2),category:"Bills & Utilities",account:"Bank",paid:false})`
  );
  c.run(
    `addEntity("bills",{name:"Old",amount:1000,due:addDays(today(),-3),category:"Others",account:"Cash",paid:false})`
  );
  c.run(
    `state.recurring.push({id:"r1",type:"expense",amount:150000,category:"Rent",account:"Bank",note:"Rent",day:1,start:addMonth(monthOf(today()),-1),manual:true})`
  );
  const l = JSON.parse(c.run(`JSON.stringify(upcomingBills(7).map(b=>[b.name,b.overdue]))`));
  assert.ok(l.some(([n, o]) => n === "Card due" && !o));
  assert.ok(l.some(([n, o]) => n === "Old" && o));
  c.run(`applyRecurring()`);
  assert.equal(c.run(`state.tx.length`), 0); // manual templates never auto-add
  c.run(`payBill(upcomingBills(7).find(b=>b.name==="Card due"))`);
  assert.equal(c.run(`state.tx.length`), 1);
  assert.equal(c.run(`state.bills.find(b=>b.name==="Card due").paid`), true);
  assert.equal(c.run(`upcomingBills(7).some(b=>b.name==="Card due")`), false);
});

test("recurring auto-add uses a deterministic id (no duplicates across devices)", () => {
  const c = fresh();
  c.run(
    `state.recurring.push({id:"r9",type:"expense",amount:9900,category:"Subscriptions",account:"UPI",note:"Netflix",day:1,start:monthOf(today())})`
  );
  c.run(`applyRecurring()`);
  assert.equal(c.run(`state.tx[0].id`), `rec:r9:${c.run("monthOf(today())")}`);
  c.run(`applyRecurring()`);
  assert.equal(c.run(`state.tx.length`), 1);
});

test("owed totals and settle", () => {
  const c = fresh();
  c.run(`globalThis.o = addEntity("owed",{person:"Sam",amount:7000,dir:"lent",date:today(),settled:false})`);
  assert.equal(c.run(`owedTotals().lent`), 7000);
  c.run(`settleOwed(o.id)`);
  assert.equal(c.run(`owedTotals().lent`), 0);
});

test("alerts: budget 80% and 100%, dismiss", () => {
  const c = fresh();
  c.run(`state.budgets["Food & Dining"] = 100000`);
  c.run(`addTx({date: today(), type:"expense", amount:85000, category:"Food & Dining", account:"UPI"})`);
  let a = JSON.parse(c.run(`JSON.stringify(computeAlerts(today(), 10))`));
  assert.ok(a.some(x => x.level === "warn" && /85%/.test(x.text)));
  c.run(`addTx({date: today(), type:"expense", amount:20000, category:"Food & Dining", account:"UPI"})`);
  a = JSON.parse(c.run(`JSON.stringify(computeAlerts(today(), 10))`));
  assert.ok(a.some(x => x.level === "bad" && /over budget/.test(x.text)));
  c.run(`state.dismissed[computeAlerts(today(),10)[0].id] = today()`);
  assert.equal(c.run(`computeAlerts(today(),10).length`), a.length - 1);
});

test("alerts: evening nudge only after 8pm and only if nothing logged", () => {
  const c = fresh();
  c.run(`addTx({date: addDays(today(),-1), type:"expense", amount:100, category:"Others", account:"Cash"})`);
  assert.equal(c.run(`computeAlerts(today(), 21).some(a=>a.id.startsWith("nudge"))`), true);
  assert.equal(c.run(`computeAlerts(today(), 12).some(a=>a.id.startsWith("nudge"))`), false);
  c.run(`addTx({date: today(), type:"expense", amount:100, category:"Others", account:"Cash"})`);
  assert.equal(c.run(`computeAlerts(today(), 21).some(a=>a.id.startsWith("nudge"))`), false);
});

test("alerts: subscription price change", () => {
  const c = fresh();
  c.run(
    `addTx({date: addDays(today(),-20), type:"expense", amount:19900, category:"Subscriptions", account:"UPI", note:"Netflix"})`
  );
  c.run(
    `addTx({date: addDays(today(),-2), type:"expense", amount:24900, category:"Subscriptions", account:"UPI", note:"Netflix"})`
  );
  assert.equal(c.run(`computeAlerts(today(),10).some(a=>/changed from/.test(a.text))`), true);
});

test("streaks and badges", () => {
  const c = fresh();
  for (let i = 0; i < 7; i++)
    c.run(
      `addTx({date: addDays(today(),-${i}), type:"expense", amount:1000, category:"Others", account:"Cash"})`
    );
  assert.equal(c.run(`loggingStreak()`), 7);
  const fresh1 = JSON.parse(c.run(`JSON.stringify(checkBadges())`)).map(b => b.name);
  assert.ok(fresh1.includes("First step") && fresh1.includes("Week on fire"));
  assert.equal(c.run(`checkBadges().length`), 0); // not awarded twice
  c.run(`createGoal({name:"x", target:100})`);
  assert.ok(JSON.parse(c.run(`JSON.stringify(checkBadges())`)).some(b => b.name === "Goal getter"));
});

test("weekly challenge rotates and 'log 5 days' completes", () => {
  const c = fresh();
  const names = new Set();
  for (let w = 0; w < 8; w++) names.add(c.run(`challengeFor(addDays(startOfWeek(today()), ${w * 7})).name`));
  assert.equal(names.size, 4);
  // force the "log" challenge on a Monday-start week, with 5 logged days
  const wk = c.run(
    `(() => { for (let w=0; w<8; w++) { const s = addDays(startOfWeek(today()), -7*w); if (challengeFor(s).id==="log") return s; } })()`
  );
  for (let i = 0; i < 5; i++)
    c.run(
      `addTx({date: addDays("${wk}", ${i}), type:"expense", amount:100, category:"Others", account:"Cash"})`
    );
  assert.equal(c.run(`challengeFor("${wk}").done`), true);
});

test("heatmap and year review", () => {
  const c = fresh();
  c.run(
    `addTx({date:"2025-03-04", type:"expense", amount:50000, category:"Food & Dining", account:"UPI", note:"Cafe", tag:"impulse"})`
  );
  c.run(
    `addTx({date:"2025-03-05", type:"expense", amount:150000, category:"Shopping", account:"UPI", note:"Shoes"})`
  );
  c.run(`addTx({date:"2025-04-01", type:"income", amount:900000, category:"Salary", account:"Bank"})`);
  const h = JSON.parse(c.run(`JSON.stringify(heatmapData("2025-03"))`));
  assert.equal(h.cells.length, 31);
  assert.equal(h.cells[4].t, 1);
  assert.equal(h.offset, 6); // 1 Mar 2025 was a Saturday
  const y = JSON.parse(c.run(`JSON.stringify(yearReview(2025))`));
  assert.equal(y.spent, 200000);
  assert.equal(y.income, 900000);
  assert.equal(y.savingsRate, 78);
  assert.equal(y.biggest.amount, 150000);
  assert.equal(y.impulse, 50000);
  assert.equal(y.topCats[0][0], "Shopping");
  assert.equal(y.worst.m, "2025-03");
  const imp = JSON.parse(c.run(`JSON.stringify(impulseStats("2025-03"))`));
  assert.equal(imp.count, 1);
  assert.equal(imp.share, 25);
});

test("sms parser reads available balance", () => {
  const c = fresh();
  const r = JSON.parse(
    c.run(
      `JSON.stringify(parseSMS("Rs.450.00 debited from a/c XX1234 on 10-12-26 to VPA swiggy@icici (UPI Ref 1234). Avl Bal Rs.12,345.67"))`
    )
  );
  assert.equal(r.amount, 45000);
  assert.equal(r.balance, 1234567);
  const n = JSON.parse(
    c.run(`JSON.stringify(parseSMS("INR 1,299.50 spent on ICICI Bank Card XX4321 at AMAZON on 09-Dec-26"))`)
  );
  assert.equal(n.balance, null);
  const lim = JSON.parse(
    c.run(`JSON.stringify(parseSMS("Rs 500 spent on HDFC Card XX1 at ZOMATO. Avl limit Rs 85,000"))`)
  );
  assert.equal(lim.amount, 50000);
});

/* ---------------- sync ---------------- */
const mk = (id, at, extra = {}) => ({
  id,
  date: "2026-01-01",
  type: "expense",
  amount: 100,
  category: "Others",
  account: "Cash",
  updatedAt: at,
  ...extra,
});
const base = c => JSON.parse(c.run(`JSON.stringify(defaults())`));

test("merge: union, newest edit wins, tombstone beats older edit, newer edit beats tombstone", () => {
  const c = fresh();
  const L = base(c),
    R = base(c);
  L.tx = [mk("a", 10, { amount: 1 }), mk("b", 10), mk("onlyL", 5)];
  R.tx = [mk("a", 20, { amount: 2 }), mk("c", 5), mk("b", 10)];
  R.deleted = { b: 15 }; // deleted after local's last edit
  L.deleted = { c: 3 }; // deleted before remote's version of c
  c.run(`globalThis.L = ${JSON.stringify(L)}; globalThis.R = ${JSON.stringify(R)}`);
  const m = JSON.parse(c.run(`JSON.stringify(mergeStates(L, R, 100))`));
  const ids = m.tx.map(t => t.id).sort();
  assert.deepEqual(ids, ["a", "c", "onlyL"]);
  assert.equal(m.tx.find(t => t.id === "a").amount, 2);
});

test("merge: settings last-writer-wins, badges union, stats max, device-local data kept local", () => {
  const c = fresh();
  const L = base(c),
    R = base(c);
  L.budgets = { Food: 1 };
  L.settingsAt = 5;
  R.budgets = { Food: 9 };
  R.settingsAt = 8;
  R.name = "Remote";
  L.badges = { first: "2026-02-01" };
  R.badges = { first: "2026-01-01", goal: "2026-03-01" };
  L.stats = { sms: 3 };
  R.stats = { sms: 7 };
  L.theme = "dark";
  c.run(`globalThis.L = ${JSON.stringify(L)}; globalThis.R = ${JSON.stringify(R)}`);
  const m = JSON.parse(c.run(`JSON.stringify(mergeStates(L, R))`));
  assert.equal(m.budgets.Food, 9);
  assert.equal(m.name, "Remote");
  assert.equal(m.settingsAt, 8);
  assert.equal(m.badges.first, "2026-01-01");
  assert.ok(m.badges.goal);
  assert.equal(m.stats.sms, 7);
  assert.equal(m.theme, "dark");
  const p = JSON.parse(c.run(`JSON.stringify(syncPayload(L))`));
  assert.equal(p.theme, undefined);
});

/* A tiny in-memory Supabase stand-in: auth + one table with an updated_at optimistic lock. */
function fakeSupabase(db = { row: null }, opts = {}) {
  return {
    db,
    auth: {
      getSession: async () => ({ data: { session: { user: { id: "u1", email: "me@x.com" } } } }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: db.row ? JSON.parse(JSON.stringify(db.row)) : null,
            error: null,
          }),
        }),
      }),
      insert: async r => {
        if (db.row) return { error: { message: "duplicate key", code: "23505" } };
        db.row = JSON.parse(JSON.stringify(r));
        return { error: null };
      },
      update: patch => ({
        eq: () => ({
          eq: (_c, prev) => ({
            select: async () => {
              if (opts.raceOnce && !opts.raced) {
                opts.raced = true;
                db.row.updated_at = "changed-by-other-device";
              }
              if (!db.row || db.row.updated_at !== prev) return { data: [], error: null };
              db.row = { ...db.row, ...JSON.parse(JSON.stringify(patch)) };
              return { data: [{ user_id: "u1" }], error: null };
            },
          }),
        }),
      }),
    }),
  };
}

test("cloud sync: first push, then a second device pulls and merges", async () => {
  const dbo = { row: null };
  const A = fresh();
  A.run(`localStorage.setItem("moneylens.sync", JSON.stringify({url:"u",key:"k"}))`);
  A.run(`cloud.makeClient = () => ${"globalThis.__fake"}`);
  A.__fake = fakeSupabase(dbo);
  A.run(
    `addTx({date: today(), type:"expense", amount:111, category:"Others", account:"Cash", note:"from A"})`
  );
  await A.run(`syncNow(true)`);
  assert.equal(A.run(`cloud.status`), "ok", A.run("cloud.error"));
  assert.equal(dbo.row.data.tx.length, 1);

  const B = fresh();
  B.run(`localStorage.setItem("moneylens.sync", JSON.stringify({url:"u",key:"k"}))`);
  B.run(`cloud.makeClient = () => globalThis.__fake`);
  B.__fake = fakeSupabase(dbo);
  B.run(
    `addTx({date: today(), type:"expense", amount:222, category:"Others", account:"Cash", note:"from B"})`
  );
  await B.run(`syncNow(true)`);
  assert.equal(B.run(`state.tx.length`), 2);
  assert.equal(dbo.row.data.tx.length, 2);

  // A deletes one; syncing both ways removes it everywhere
  A.run(`removeTx(state.tx.find(t=>t.note==='from A').id); save()`);
  await A.run(`syncNow(true)`);
  await B.run(`syncNow(true)`);
  assert.equal(dbo.row.data.tx.length, 1);
  assert.equal(B.run(`state.tx.length`), 1);
  assert.equal(B.run(`state.tx[0].note`), "from B"); // A's deleted entry is gone on both devices
});

test("cloud sync: retries after losing the optimistic-lock race, never loses local data", async () => {
  const dbo = {
    row: {
      user_id: "u1",
      data: { ...JSON.parse(JSON.stringify(base(fresh()))), tx: [mk("remote1", 5)] },
      updated_at: "t0",
    },
  };
  const A = fresh();
  A.run(`localStorage.setItem("moneylens.sync", JSON.stringify({url:"u",key:"k"}))`);
  A.run(`cloud.makeClient = () => globalThis.__fake`);
  A.__fake = fakeSupabase(dbo, { raceOnce: true });
  A.run(`addTx({date: today(), type:"expense", amount:5, category:"Others", account:"Cash"})`);
  await A.run(`syncNow(true)`);
  assert.equal(A.run(`cloud.status`), "ok", A.run("cloud.error"));
  assert.equal(A.run(`state.tx.length`), 2);
  assert.equal(dbo.row.data.tx.length, 2);
});

test("cloud sync: errors are reported, local data untouched", async () => {
  const A = fresh();
  A.run(`localStorage.setItem("moneylens.sync", JSON.stringify({url:"u",key:"k"}))`);
  A.run(`cloud.makeClient = () => globalThis.__fake`);
  A.__fake = { auth: { getSession: async () => ({ data: { session: null } }) } };
  A.run(`addTx({date: today(), type:"expense", amount:5, category:"Others", account:"Cash"})`);
  await A.run(`syncNow(true)`);
  assert.equal(A.run(`cloud.status`), "error");
  assert.match(A.run(`cloud.error`), /Signed out/);
  assert.equal(A.run(`state.tx.length`), 1);
});

test("untracked accounts stay out of balances and net worth", () => {
  const c = fresh();
  c.run(`addTx({date: today(), type:"expense", amount:9999, category:"Others", account:"Cash"})`);
  c.run(`setAccountBalance("Bank", 50000)`);
  assert.deepEqual(JSON.parse(c.run(`JSON.stringify(balances().map(b=>b.name))`)), ["Bank"]);
  assert.equal(c.run(`netWorth().accounts`), 50000);
});

/* ---------- learn / templates / voice ---------- */
test("learnRule: remembers a merchant, moves it between categories, ignores noise", () => {
  const c = fresh();
  assert.equal(c.run(`guessCategory("Blue Tokai latte","expense")`), null);
  assert.equal(c.run(`learnRule("Blue Tokai latte","Food & Dining")`), true);
  assert.equal(c.run(`guessCategory("blue tokai again","expense")`), "Food & Dining");
  assert.equal(c.run(`learnRule("Blue Tokai latte","Food & Dining")`), false); // already known
  c.run(`learnRule("Blue Tokai beans","Groceries")`); // user corrected it
  assert.equal(c.run(`guessCategory("blue tokai","expense")`), "Groceries");
  assert.equal(c.run(`state.rules["Food & Dining"].includes("blue")`), false);
  assert.equal(c.run(`merchantKey("UPI to the 12345")`), null);
  assert.equal(c.run(`learnRule("x","Salary")`), false); // wrong type / too short
});

test("learnFromHistory: repeated merchant+category becomes a rule, demo/recurring ignored", () => {
  const c = fresh();
  for (let i = 0; i < 3; i++)
    c.run(
      `addTx({date: addDays(today(),-${i}), type:"expense", amount:5000, category:"Health", account:"UPI", note:"Zenith pharmacy ${i}"})`
    );
  c.run(
    `addTx({date: today(), type:"expense", amount:100, category:"Others", account:"UPI", note:"Lonely shop"})`
  );
  c.run(
    `addTx({date: today(), type:"expense", amount:100, category:"Others", account:"UPI", note:"Demoshop", demo:true})`
  );
  const l = JSON.parse(c.run(`JSON.stringify(learnFromHistory())`));
  assert.deepEqual(l, [["zenith", "Health"]]);
  assert.equal(c.run(`guessCategory("zenith","expense")`), "Health");
  assert.equal(JSON.parse(c.run(`JSON.stringify(learnFromHistory())`)).length, 0); // idempotent
});

test("learnFromHistory: mixed categories are not learned", () => {
  const c = fresh();
  for (const cat of ["Health", "Shopping", "Others"])
    c.run(
      `addTx({date: today(), type:"expense", amount:1, category:"${cat}", account:"UPI", note:"Mixedmart"})`
    );
  assert.equal(JSON.parse(c.run(`JSON.stringify(learnFromHistory())`)).length, 0);
});

test("templates: create, use logs a tx for today, survive removal of account", () => {
  const c = fresh();
  c.run(
    `globalThis.t = addTemplate({label:"Chai", amount:2000, category:"Food & Dining", account:"Cash", note:"Chai"})`
  );
  const tx = JSON.parse(c.run(`JSON.stringify(useTemplate(t.id))`));
  assert.equal(tx.amount, 2000);
  assert.equal(tx.category, "Food & Dining");
  assert.equal(c.run(`state.tx.length`), 1);
  c.run(`state.accounts = ["Bank"]`);
  assert.equal(c.run(`useTemplate(t.id).account`), "Bank");
  c.run(`removeTemplate(t.id)`);
  assert.equal(c.run(`useTemplate(t.id)`), null);
});

test("templates are part of synced settings", () => {
  const c = fresh();
  const L = base(c),
    R = base(c);
  R.templates = [
    {
      id: "t",
      label: "Auto",
      amount: 6000,
      category: "Transport",
      account: "Cash",
      note: "Auto",
      type: "expense",
    },
  ];
  R.settingsAt = 9;
  c.run(`globalThis.L=${JSON.stringify(L)}; globalThis.R=${JSON.stringify(R)}`);
  assert.equal(c.run(`mergeStates(L,R).templates.length`), 1);
});

test("old v2 save upgrades to v3 without bumping settingsAt", () => {
  const old = JSON.parse(fresh().run(`JSON.stringify(defaults())`));
  old.v = 2;
  delete old.templates;
  old.settingsAt = 0;
  old.settingsSig = "stale";
  const c = fresh(old);
  assert.equal(c.run(`state.templates.length`), 0);
  assert.equal(c.run(`state.v`), 3);
  assert.equal(c.run(`state.settingsAt`), 0);
});

test("voice parser: amounts, words, k/lakh, dates, income, filler removal", () => {
  const c = fresh();
  const P = s => JSON.parse(c.run(`JSON.stringify(parseVoice(${JSON.stringify(s)}))`));
  let r = P("300 petrol");
  assert.equal(r.amount, 30000);
  assert.equal(r.note, "Petrol");
  assert.equal(r.type, "expense");
  assert.equal(r.category, "Transport");
  r = P("spent 450 rupees on swiggy dinner");
  assert.equal(r.amount, 45000);
  assert.equal(r.note, "Swiggy dinner");
  assert.equal(r.category, "Food & Dining");
  r = P("paid one thousand five hundred for rent");
  assert.equal(r.amount, 150000);
  assert.equal(r.category, "Rent");
  r = P("two thousand for groceries yesterday");
  assert.equal(r.amount, 200000);
  assert.equal(r.date, c.run(`addDays(today(),-1)`));
  assert.equal(r.note, "Groceries");
  r = P("1.5k flipkart");
  assert.equal(r.amount, 150000);
  r = P("received 50000 salary");
  assert.equal(r.type, "income");
  assert.equal(r.amount, 5000000);
  r = P("three hundred and fifty chai");
  assert.equal(r.amount, 35000);
  r = P("₹1,299 amazon");
  assert.equal(r.amount, 129900);
  assert.equal(P("buy some chai").ok, false);
});

/* ---------- predictor / cash forecast / search / report ---------- */
const seedMonths = (c, perMonth) => {
  // perMonth: array of {Food: x, Rent: y} for the months before the current one, oldest first
  const n = perMonth.length;
  perMonth.forEach((cats, i) => {
    for (const [cat, amt] of Object.entries(cats))
      c.run(
        `addTx({date: addMonth(monthOf(today()), -${n - i}) + "-10", type:"expense", amount:${amt}, category:${JSON.stringify(cat)}, account:"UPI"})`
      );
  });
};

test("predictor: flat history -> forecast equals the level, zero error, partial month ignored", () => {
  const c = fresh();
  seedMonths(c, Array(5).fill({ "Food & Dining": 500000, Rent: 1500000 }));
  c.run(`addTx({date: today(), type:"expense", amount:100, category:"Food & Dining", account:"UPI"})`); // current month is ignored
  const p = JSON.parse(c.run(`JSON.stringify(predictNextMonth())`));
  assert.equal(p.months.length, 5);
  assert.equal(p.total, 2000000);
  assert.equal(p.mape, 0);
  assert.equal(p.perCat[0].category, "Rent");
  assert.equal(p.perCat[0].low, 1500000);
  assert.equal(p.confidence, "fair");
  assert.equal(p.backtest.length, 4);
});

test("predictor: trend model wins on a steadily rising series and extrapolates", () => {
  const c = fresh();
  seedMonths(
    c,
    [100, 200, 300, 400, 500, 600].map(k => ({ Shopping: k * 1000 }))
  );
  const p = JSON.parse(c.run(`JSON.stringify(predictNextMonth())`));
  assert.equal(p.model, "trend");
  assert.equal(p.total, 700000);
  assert.equal(p.confidence, "good");
  assert.ok(p.models.find(m => m.key === "naive").mape > p.mape);
});

test("predictor: not enough history -> says so, no crash", () => {
  const c = fresh();
  assert.equal(c.run(`predictNextMonth().enough`), false);
  seedMonths(c, [{ Others: 1000 }]);
  assert.equal(c.run(`predictNextMonth().enough`), false);
  seedMonths(c, [{ Others: 1000 }, { Others: 3000 }]);
  assert.equal(c.run(`predictNextMonth().enough`), true);
});

test("predictor: investments and recurring-free saving categories are not 'spending'", () => {
  const c = fresh();
  seedMonths(c, Array(3).fill({ Investments: 500000, Others: 10000 }));
  const p = JSON.parse(c.run(`JSON.stringify(predictNextMonth())`));
  assert.deepEqual(
    p.perCat.map(r => r.category),
    ["Others"]
  );
});

test("cash forecast: balance falls by usual spend, bills hit on their day, shortfall detected", () => {
  const c = fresh();
  c.run(`setAccountBalance("Bank", 100000)`); // ₹1000
  for (let i = 1; i <= 28; i++)
    c.run(
      `addTx({date: addDays(today(), -${i}), type:"expense", amount:5000, category:"Others", account:"Bank"})`
    ); // ₹50/day
  c.run(`setAccountBalance("Bank", 100000)`);
  assert.equal(c.run(`usualDailySpend()`), 5000);
  c.run(
    `addEntity("bills",{name:"Rent",amount:60000,due:addDays(today(),5),category:"Rent",account:"Bank",paid:false})`
  );
  const f = JSON.parse(c.run(`JSON.stringify(cashForecast(30))`));
  assert.equal(f.series.length, 31);
  assert.equal(f.series[0].balance, 100000);
  assert.equal(f.series[4].balance, 100000 - 4 * 5000);
  assert.equal(f.series[5].balance, 100000 - 5 * 5000 - 60000); // bill lands on day 5
  assert.ok(f.shortfall, "should run out of money");
  assert.equal(f.shortfall.date, f.series.find(s => s.balance < 0).date);
  assert.ok(f.low && f.low.date <= f.shortfall.date);
});

test("cash forecast: untracked accounts -> not tracked; one-off big days are capped; income templates counted", () => {
  const c = fresh();
  assert.equal(c.run(`cashForecast().tracked`), false);
  c.run(`setAccountBalance("Bank", 0)`);
  for (let i = 1; i <= 10; i++)
    c.run(
      `addTx({date: addDays(today(), -${i}), type:"expense", amount:10000, category:"Others", account:"Bank"})`
    );
  c.run(
    `addTx({date: addDays(today(), -11), type:"expense", amount:9000000, category:"Shopping", account:"Bank"})`
  ); // laptop
  assert.ok(c.run(`usualDailySpend()`) < 30000, "laptop must not dominate the daily average");
  c.run(
    `state.recurring.push({id:"sal",type:"income",amount:5000000,category:"Salary",account:"Bank",note:"Salary",day:Number(addDays(today(),3).slice(8)),start:monthOf(today())})`
  );
  const f = JSON.parse(c.run(`JSON.stringify(cashForecast(10))`));
  assert.ok(f.events.some(e => e.name === "Salary" && e.amount === 5000000));
});

test("search: words in any order, amounts, dates, groups, empty query", () => {
  const c = fresh();
  c.run(
    `addTx({date:"2026-12-04", type:"expense", amount:45000, category:"Food & Dining", account:"UPI", note:"Swiggy dinner"})`
  );
  c.run(
    `addTx({date:"2026-11-20", type:"expense", amount:145000, category:"Shopping", account:"Credit Card", note:"Amazon shoes"})`
  );
  c.run(`createGoal({name:"Laptop fund", target:6000000})`);
  c.run(
    `addEntity("bills",{name:"Swiggy One",amount:29900,due:"2026-12-20",category:"Subscriptions",account:"UPI",paid:false})`
  );
  c.run(
    `addEntity("owed",{person:"Rahul",amount:80000,dir:"lent",date:"2026-12-01",note:"tickets",settled:false})`
  );
  const S = q => JSON.parse(c.run(`JSON.stringify(searchAll(${JSON.stringify(q)}))`));
  assert.equal(S("").total, 0);
  assert.equal(S("dinner swiggy").tx.length, 1);
  assert.equal(S("swiggy").total, 2); // a transaction and a bill
  assert.equal(S("swiggy").bills.length, 1);
  assert.equal(S("450").tx.length, 2); // ₹450 and ₹1,450
  assert.equal(S("₹450 swiggy").tx.length, 1);
  assert.equal(S("nov").tx.length, 1);
  assert.equal(S("laptop").goals.length, 1);
  assert.equal(S("rahul").owed.length, 1);
  assert.equal(S("zzzz").total, 0);
  assert.equal(S("shopping credit").tx.length, 1);
});

test("report: totals, change vs last month, WhatsApp text", () => {
  const c = fresh();
  c.run(
    `addTx({date: addMonth(monthOf(today()),-1)+"-05", type:"expense", amount:100000, category:"Others", account:"UPI"})`
  );
  c.run(
    `addTx({date: monthOf(today())+"-01", type:"income", amount:5000000, category:"Salary", account:"Bank"})`
  );
  c.run(
    `addTx({date: monthOf(today())+"-02", type:"expense", amount:150000, category:"Food & Dining", account:"UPI", note:"Party", tag:"impulse"})`
  );
  c.run(`state.budgets["Food & Dining"] = 100000`);
  const r = JSON.parse(c.run(`JSON.stringify(monthReport(monthOf(today())))`));
  assert.equal(r.income, 5000000);
  assert.equal(r.spent, 150000);
  assert.equal(r.savingsRate, 97);
  assert.equal(r.change, 50);
  assert.equal(r.overBudget.length, 1);
  assert.equal(r.impulse.total, 150000);
  const t = c.run(`reportText(monthReport(monthOf(today())))`);
  assert.match(t, /\*My money,/);
  assert.match(t, /Spent: \*₹1,500\*/);
  assert.match(t, /50% more than last month/);
  assert.match(t, /Over budget/);
  assert.ok(t.length < 900);
});

test("whatsapp reminder text and numbers", () => {
  const c = load();
  c.run(
    `addEntity("owed",{person:"Rahul Sharma",amount:50000,dir:"lent",date:"2026-12-01",note:"movie",settled:false}); addEntity("owed",{person:"Rahul Sharma",amount:30000,dir:"lent",date:"2026-12-05",settled:false}); addEntity("owed",{person:"Meera",amount:1000,dir:"borrowed",date:"2026-12-05",settled:false})`
  );
  const txt = c.run(`reminderText("Rahul Sharma","gentle","Dik")`);
  assert.match(txt, /Hi Rahul/);
  assert.match(txt, /800/);
  assert.match(txt, /- Dik/);
  assert.equal(c.run(`reminderText("Meera","gentle","")`), "");
  assert.match(c.run(`reminderText("Rahul Sharma","firm","")`), /follow/);
  assert.equal(c.run(`waNumber("98765 43210")`), "919876543210");
  assert.equal(c.run(`waNumber("+91-98765-43210")`), "919876543210");
  assert.equal(c.run(`waNumber("123")`), "");
  assert.match(c.run(`waLink("9876543210","a b ₹")`), /^https:\/\/wa\.me\/919876543210\?text=a%20b%20/);
});

test("owed with account moves balances, net worth unchanged", () => {
  const c = load();
  c.run(
    `state.accounts=["Bank","Cash"]; state.opening={Bank:100000,Cash:0}; globalThis.nw0=netWorth().total`
  );
  c.run(
    `globalThis.o=addEntity("owed",{person:"R",amount:30000,dir:"lent",date:"2026-01-05",account:"Bank",settled:false})`
  );
  assert.equal(c.run(`accountBalance("Bank")`), 70000);
  assert.equal(c.run(`accountBalance("Bank","2026-01-04")`), 100000);
  assert.equal(c.run(`netWorth().total`), c.run(`nw0`));
  c.run(`settleOwed(o.id)`);
  assert.equal(c.run(`accountBalance("Bank")`), 100000);
  c.run(
    `addEntity("owed",{person:"S",amount:5000,dir:"borrowed",date:"2026-01-06",account:"Cash",settled:false})`
  );
  assert.equal(c.run(`accountBalance("Cash")`), 5000);
  c.run(`addEntity("owed",{person:"T",amount:9999,dir:"lent",date:"2026-01-06",settled:false})`);
  assert.equal(c.run(`accountBalance("Bank")`), 100000);
});

test("person names get proper case", () => {
  const c = load();
  assert.equal(c.run(`properName("rahul sharma")`), "Rahul Sharma");
  assert.equal(c.run(`properName("  MEERA ")`), "Meera");
  assert.equal(c.run(`properName("McDonald")`), "McDonald");
  c.run(`addEntity("owed",{person:"rahul",amount:100,dir:"lent",date:today(),settled:false})`);
  assert.equal(c.run(`tidyOwedNames()`), 1);
  assert.equal(c.run(`state.owed[0].person`), "Rahul");
  assert.equal(c.run(`canonicalPerson("RAHUL")`), "Rahul");
  assert.equal(c.run(`tidyOwedNames()`), 0);
});

test("part payments and settle into another account", () => {
  const c = load();
  c.run(`state.accounts=["HDFC","SBI"]; state.opening={HDFC:100000,SBI:0}`);
  c.run(
    `globalThis.o=addEntity("owed",{person:"R",amount:80000,dir:"lent",date:"2026-01-05",account:"HDFC",settled:false})`
  );
  assert.equal(c.run(`accountBalance("HDFC")`), 20000);
  c.run(`payOwed(o.id,30000,"2026-01-10","SBI")`);
  assert.equal(c.run(`owedLeft(state.owed[0])`), 50000);
  assert.equal(c.run(`owedTotals().lent`), 50000);
  assert.equal(c.run(`accountBalance("SBI")`), 30000);
  assert.equal(c.run(`accountBalance("SBI","2026-01-09")`), 0);
  assert.equal(c.run(`state.owed[0].settled`), false);
  assert.match(c.run(`reminderText("R","casual","")`), /500/);
  c.run(`payOwed(o.id,999999,"2026-01-12","HDFC")`); // capped at what is left
  assert.equal(c.run(`state.owed[0].settled`), true);
  assert.equal(c.run(`accountBalance("HDFC")`), 70000);
  assert.equal(c.run(`netWorth().total`), 100000);
  c.run(`undoPayOwed(o.id)`);
  assert.equal(c.run(`state.owed[0].settled`), false);
  assert.equal(c.run(`owedLeft(state.owed[0])`), 50000);
});
test("legacy settled entry still counts as repaid", () => {
  const c = load();
  c.run(`state.accounts=["Bank"]; state.opening={Bank:0}`);
  c.run(
    `addEntity("owed",{person:"R",amount:1000,dir:"lent",date:"2026-01-01",account:"Bank",settled:true,settledOn:"2026-01-03"})`
  );
  assert.equal(c.run(`accountBalance("Bank")`), 0);
  assert.equal(c.run(`accountBalance("Bank","2026-01-02")`), -1000);
  assert.equal(c.run(`owedTotals().lent`), 0);
});
test("rename account moves everything", () => {
  const c = load();
  c.run(`state.accounts=["Bank","Cash"]; state.opening={Bank:5000}`);
  c.run(
    `addTx({type:"expense",amount:100,category:"Others",account:"Bank",date:"2026-01-01",note:"x"}); addEntity("owed",{person:"R",amount:10,dir:"lent",date:"2026-01-01",account:"Bank",settled:false}); addEntity("bills",{name:"b",amount:1,due:"2026-02-01",category:"Others",account:"Bank",paid:false}); state.lastAccount="Bank"`
  );
  assert.equal(c.run(`renameAccount("Bank","bank")`), "You already have an account with that name");
  assert.equal(c.run(`renameAccount("Bank","  ")`), "Type a name");
  assert.equal(c.run(`accountUses("Bank")`), 3);
  assert.equal(c.run(`renameAccount("Bank","HDFC Savings")`), "");
  assert.deepEqual(JSON.parse(c.run(`JSON.stringify(state.accounts)`)), ["HDFC Savings", "Cash"]);
  assert.equal(c.run(`state.opening["HDFC Savings"]`), 5000);
  assert.equal(c.run(`state.opening.Bank`), undefined);
  assert.equal(c.run(`state.tx[0].account`), "HDFC Savings");
  assert.equal(c.run(`state.owed[0].account`), "HDFC Savings");
  assert.equal(c.run(`state.bills[0].account`), "HDFC Savings");
  assert.equal(c.run(`state.lastAccount`), "HDFC Savings");
  assert.equal(c.run(`accountUses("Bank")`), 0);
});

test("split bill plans shares and only your share costs you", () => {
  const c = load();
  assert.deepEqual(JSON.parse(c.run(`JSON.stringify(planSplit({total:1000,people:["A","B"]}))`)), {
    me: 334,
    shares: [
      { person: "A", amount: 333 },
      { person: "B", amount: 333 },
    ],
  });
  assert.deepEqual(
    JSON.parse(c.run(`JSON.stringify(planSplit({total:1000,people:["A","B"],includeMe:false}))`)).shares.map(
      s => s.amount
    ),
    [500, 500]
  );
  assert.equal(
    c.run(`planSplit({total:1001,people:["A","B"],includeMe:false}).shares.reduce((a,s)=>a+s.amount,0)`),
    1001
  );
  assert.match(c.run(`planSplit({total:1000,people:["A"],custom:{A:1500}}).error`), /more than/);
  assert.equal(c.run(`planSplit({total:1000,people:[]}).error`), "Add at least one friend");
  const p = JSON.parse(
    c.run(`JSON.stringify(planSplit({total:100000,people:["A","B"],custom:{A:30000,B:20000}}))`)
  );
  assert.equal(p.me, 50000);
  c.run(`state.accounts=["Bank"]; state.opening={Bank:500000}; globalThis.nw0=netWorth().total`);
  c.run(
    `globalThis.r=createSplit({desc:"Dinner",total:90000,date:"2026-02-01",account:"Bank",category:"Food & Dining",people:["rahul","Meera"]})`
  );
  assert.equal(c.run(`accountBalance("Bank")`), 410000);
  assert.equal(c.run(`nw0 - netWorth().total`), 30000); // net worth only falls by your own share
  assert.equal(c.run(`state.tx.length`), 1);
  assert.equal(c.run(`state.tx[0].amount`), 30000);
  assert.equal(c.run(`owedTotals().lent`), 60000);
  assert.equal(c.run(`state.owed[0].person`), "Rahul");
  assert.equal(c.run(`state.owed[0].splitId === state.tx[0].splitId`), true);
});

test("records with missing text fields do not crash", () => {
  const c = load();
  c.run(
    `addEntity("owed",{amount:500,dir:"lent",date:"2026-01-01",settled:false}); addTx({date:"2026-01-01",type:"expense",amount:100,category:"Others",account:"Cash"})`
  );
  assert.equal(c.run(`canonicalPerson("rahul")`), "Rahul");
  assert.equal(c.run(`typeof tidyOwedNames()`), "number");
  assert.doesNotThrow(() => c.run(`computeAlerts(); owedByPerson(); searchAll("a")`));
});

test("live sync: idle checks write nothing, and the other device picks up changes in the background", async () => {
  const dbo = { row: null };
  const mkDev = () => {
    const d = fresh();
    d.run(`localStorage.setItem("moneylens.sync", JSON.stringify({url:"u",key:"k"}))`);
    d.run(`cloud.makeClient = () => globalThis.__fake`);
    d.__fake = fakeSupabase(dbo);
    return d;
  };
  const A = mkDev(),
    B = mkDev();
  A.run(`addTx({date: today(), type:"expense", amount:100, category:"Others", account:"Cash", note:"one"})`);
  await A.run(`syncNow(true)`);
  await B.run(`syncNow(true)`);
  await A.run(`syncNow(false)`); // settle the one-off "synced" flag push
  await B.run(`syncNow(false)`);
  const stamp = dbo.row.updated_at;
  await new Promise(r => setTimeout(r, 15));
  for (let i = 0; i < 3; i++) {
    await A.run(`syncNow(false)`);
    await B.run(`syncNow(false)`);
  }
  assert.equal(dbo.row.updated_at, stamp, "idle polling must not write to the database");
  A.run(`addTx({date: today(), type:"expense", amount:200, category:"Others", account:"Cash", note:"two"})`);
  await A.run(`syncNow(false)`);
  assert.equal(B.run(`state.tx.length`), 1);
  await B.run(`syncNow(false)`); // what the 15 s timer / realtime event does
  assert.equal(B.run(`state.tx.length`), 2);
});

test("voice: Hinglish numbers, accounts, tags, weekdays", () => {
  const c = fresh();
  const M = s => JSON.parse(c.run(`JSON.stringify(parseVoiceMulti(${JSON.stringify(s)},"2026-12-29",["Cash","HDFC","UPI"]))`));
  assert.equal(M("do sau chai").items[0].amount, 20000);
  assert.equal(M("paanch hazaar rent from hdfc").items[0].account, "HDFC");
  assert.equal(M("dedh hazaar groceries").items[0].amount, 150000);
  assert.equal(M("300 रुपये पेट्रोल").items[0].amount, 30000);
  assert.equal(M("500 dinner impulse").items[0].tag, "impulse");
  assert.equal(M("450 swiggy on monday").items[0].date, "2026-12-28");
  assert.equal(M("200 chai 3 days ago").items[0].date, "2026-12-26");
  assert.equal(M("paid by gpay 120 auto").items[0].account, "UPI");
  assert.equal(M("buy some chai").ok, false);
});
test("voice: several entries in one sentence share date and account", () => {
  const c = fresh();
  const r = JSON.parse(c.run(`JSON.stringify(parseVoiceMulti("300 petrol and 150 tea yesterday from upi","2026-12-29",["Cash","UPI"]))`));
  assert.equal(r.items.length, 2);
  assert.deepEqual(r.items.map(i => i.amount), [30000, 15000]);
  assert.ok(r.items.every(i => i.date === "2026-12-28" && i.account === "UPI"));
  const h = JSON.parse(c.run(`JSON.stringify(parseVoiceMulti("teen sau petrol aur do sau chai kal","2026-12-29"))`));
  assert.equal(h.items.length, 2);
});
test("voice: spoken questions answer from the ledger", () => {
  const c = fresh();
  c.run(`addTx({date:today(),type:"expense",amount:30000,category:"Transport",account:"Cash",note:"petrol"});addTx({date:today(),type:"expense",amount:15000,category:"Food & Dining",account:"Cash",note:"tea"})`);
  assert.equal(c.run(`isVoiceQuestion("how much did I spend this month")`), true);
  assert.equal(c.run(`isVoiceQuestion("300 petrol")`), false);
  assert.match(c.run(`answerVoiceQuestion("how much did I spend today")`), /4[,]?50/);
  assert.match(c.run(`answerVoiceQuestion("how much did I spend on petrol this month")`), /300/);
  assert.match(c.run(`answerVoiceQuestion("what is my net worth")`), /net worth/);
  assert.match(c.run(`answerVoiceQuestion("who owes me money")`), /owe/);
});
