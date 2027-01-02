"use strict";
const KEY = "moneylens.v1";
let storageOK = true;
const DEFAULT_CATS = [
  ["Food & Dining", "🍔", "#f97316", "expense"],
  ["Groceries", "🛒", "#22c55e", "expense"],
  ["Transport", "🚗", "#3b82f6", "expense"],
  ["Shopping", "🛍️", "#ec4899", "expense"],
  ["Bills & Utilities", "💡", "#eab308", "expense"],
  ["Rent", "🏠", "#8b5cf6", "expense"],
  ["Entertainment", "🎬", "#06b6d4", "expense"],
  ["Health", "💊", "#ef4444", "expense"],
  ["Education", "📚", "#14b8a6", "expense"],
  ["Travel", "✈️", "#0ea5e9", "expense"],
  ["Subscriptions", "🔁", "#a855f7", "expense"],
  ["Investments", "📈", "#10b981", "expense", true],
  ["Goal savings", "🎯", "#f59e0b", "expense", true],
  ["Others", "🧾", "#94a3b8", "expense"],
  ["Salary", "💼", "#16a34a", "income"],
  ["Freelance / Stipend", "🧑‍💻", "#0d9488", "income"],
  ["Other income", "💰", "#65a30d", "income"],
].map(([name, icon, color, type, saving]) => ({ name, icon, color, type, saving: !!saving }));
const DEFAULT_RULES = {
  "Food & Dining":
    "swiggy zomato restaurant cafe dominos mcdonald kfc pizza biryani chai coffee starbucks lunch dinner breakfast snack",
  Groceries: "bigbasket blinkit zepto grocery dmart instamart vegetables fruits milk kirana",
  Transport: "uber ola rapido metro petrol fuel diesel irctc bus auto cab parking fastag",
  Shopping: "amazon flipkart myntra ajio meesho nykaa clothes shoes",
  "Bills & Utilities": "electricity recharge jio airtel vi wifi broadband gas water bill postpaid",
  Rent: "rent",
  Entertainment: "movie bookmyshow pvr inox concert game",
  Health: "pharmacy apollo doctor medicine hospital clinic gym",
  Education: "course udemy coursera books fees tuition exam",
  Travel: "flight hotel makemytrip goibibo trip",
  Subscriptions: "netflix spotify prime hotstar youtube subscription icloud",
  Investments: "zerodha groww sip mutualfund mutual stocks upstox",
  Salary: "salary payroll",
  "Freelance / Stipend": "stipend freelance client",
};
const defaults = () => ({
  v: 4,
  tx: [],
  budgets: {},
  categories: DEFAULT_CATS.map(c => ({ ...c })),
  accounts: ["Cash", "UPI", "Bank", "Credit Card"],
  rules: JSON.parse(JSON.stringify(DEFAULT_RULES)),
  recurring: [], // templates: {id,type,amount,category,account,note,day,start,manual?}
  opening: {}, // opening balance per account (paise)
  templates: [], // one-tap shortcuts: {id,label,amount,category,account,note,type}
  goals: [], // {id,name,icon,target,deadline,created}
  bills: [], // one-off bills: {id,name,amount,due,category,account,paid,paidTx}
  owed: [], // {id,person,amount,dir:"lent"|"borrowed",date,note,settled,settledOn,account?,phone?}
  badges: {}, // id -> date unlocked
  stats: {}, // counters used by badges
  dismissed: {}, // alert id -> date dismissed (device-local)
  reminder: { on: false, time: "21:00", lastShown: "" },
  deleted: {}, // tombstones: entity id -> deletion timestamp (needed for sync)
  settingsAt: 0, // last time settings changed (sync: last-writer-wins)
  settingsSig: "",
  theme: null,
  demo: false,
  name: "",
  lastAccount: "",
});

/* The slice of state treated as "settings" for sync (last-writer-wins as one unit). */
const SETTINGS_KEYS = ["budgets", "categories", "accounts", "rules", "recurring", "opening", "name"];
const settingsSigOf = st => JSON.stringify(SETTINGS_KEYS.map(k => st[k]));

/* Bring older saved data up to the current shape. Safe to run repeatedly. */
function migrate(st) {
  const base = defaults();
  for (const k of Object.keys(base)) if (st[k] === undefined) st[k] = base[k];
  for (const c of DEFAULT_CATS)
    if (c.name === "Goal savings" && !st.categories.some(x => x.name === c.name))
      st.categories.push({ ...c });
  st.tx.forEach(t => {
    if (!t.updatedAt) t.updatedAt = 1;
  });
  st.templates.forEach(t => {
    if (!t.updatedAt) t.updatedAt = 1;
  });
  if (!st.settingsSig || (st.v || 0) < 4) st.settingsSig = settingsSigOf(st); // v4 made shortcuts sync one by one: don't count that as a settings edit
  st.v = 4;
  return st;
}

let state = (() => {
  try {
    const r = localStorage.getItem(KEY);
    if (r) return migrate(JSON.parse(r));
  } catch (e) {
    storageOK = false;
  }
  return migrate(defaults());
})();

/* Other modules register functions here to run after every save (sync, badges...). */
const saveHooks = [];
function save() {
  const sig = settingsSigOf(state);
  if (sig !== state.settingsSig) {
    state.settingsSig = sig;
    state.settingsAt = Date.now();
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    storageOK = false;
    if (typeof renderBanner === "function") renderBanner();
  }
  for (const h of saveHooks) {
    try {
      h();
    } catch (err) {
      console.error(err);
    }
  }
}

/* Transient UI state (never saved). */
const ui = {
  tab: "dash",
  month: monthOf(today()),
  q: "",
  fcat: "",
  ftype: "",
  fday: "",
  ftag: "",
  plan: "budgets",
  ins: "overview",
  year: new Date().getFullYear(),
};
