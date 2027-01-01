"use strict";
const catInfo = n =>
  state.categories.find(c => c.name === n) || {
    name: n,
    color: "#94a3b8",
    icon: "🧾",
    type: "expense",
    saving: false,
  };
const catsOf = type => state.categories.filter(c => c.type === type);
function ruleGuess(note, type) {
  const t = " " + (note || "").toLowerCase() + " ";
  if (t.trim().length < 2) return null;
  for (const [cat, words] of Object.entries(state.rules)) {
    const info = state.categories.find(c => c.name === cat);
    if (!info || info.type !== type) continue;
    if (
      String(words)
        .split(/[\s,]+/)
        .filter(Boolean)
        .some(w => t.includes(w.toLowerCase()))
    )
      return cat;
  }
  return null;
}
/* Keyword rules first. The model learned from your own history fills the gaps, and overrides a rule only
   when it is very sure (your history disagrees with the generic keyword). { rulesOnly: true } skips it. */
function guessCategory(note, type, opts) {
  const r = ruleGuess(note, type);
  if (opts && opts.rulesOnly) return r;
  if (String(note || "").trim().length < 2) return null;
  return learnedGuess(note, type, r ? NB_OVERRIDE_CONF : NB_MIN_CONF) || r;
}
function summarize(m) {
  const tx = state.tx.filter(t => monthOf(t.date) === m);
  let income = 0,
    spent = 0,
    invested = 0;
  const byCat = {};
  const daily = Array(daysIn(m)).fill(0);
  for (const t of tx) {
    if (t.type === "income") income += t.amount;
    else if (catInfo(t.category).saving) invested += t.amount;
    else {
      spent += t.amount;
      byCat[t.category] = (byCat[t.category] || 0) + t.amount;
      daily[+t.date.slice(8) - 1] += t.amount;
    }
  }
  return { tx, income, spent, invested, byCat, daily };
}
const elapsed = m => {
  const cm = monthOf(today());
  return m === cm ? +today().slice(8) : m < cm ? daysIn(m) : 0;
};
const totalBudget = () =>
  Object.entries(state.budgets).reduce((a, [c, v]) => a + (catInfo(c).type === "expense" ? v : 0), 0);
function applyRecurring() {
  const t = today(),
    cur = monthOf(t);
  let added = 0;
  for (const r of state.recurring) {
    if (r.manual) continue; // manual templates are bills: they wait for you to tap "Paid"
    for (let m = r.start; m <= cur; m = addMonth(m, 1)) {
      const date = `${m}-${pad(Math.min(r.day, daysIn(m)))}`;
      if (date > t || state.tx.some(x => x.recurId === r.id && x.recurMonth === m)) continue;
      addTx({
        id: `rec:${r.id}:${m}`, // same id on every device, so sync never duplicates it
        date,
        type: r.type,
        amount: r.amount,
        category: r.category,
        account: r.account,
        note: r.note,
        recurId: r.id,
        recurMonth: m,
      });
      added++;
    }
  }
  if (added) save();
}

/* Daily spending target: budget / days, else last month's daily average. null if unknown. */
function dailyTarget(m) {
  const tb = totalBudget();
  if (tb) return Math.round(tb / daysIn(m));
  const pm = addMonth(m, -1),
    p = summarize(pm);
  return p.spent ? Math.round(p.spent / daysIn(pm)) : null;
}
/* Spending the user actually chose (not auto-logged recurring bills, not savings). */
const isDiscretionary = t => t.type === "expense" && !t.recurId && !catInfo(t.category).saving;
const isSpend = t => t.type === "expense" && !catInfo(t.category).saving;
