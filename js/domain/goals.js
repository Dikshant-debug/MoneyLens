"use strict";
/* Savings goals. Contributions are normal transactions in the "Goal savings" category
   (counted as "invested", not spent) tagged with goalId. */
const GOAL_CAT = "Goal savings";
const goalTx = g => state.tx.filter(t => t.goalId === g.id && t.type === "expense");
const goalSaved = g => sum(goalTx(g), t => t.amount);

function goalStats(g, now = today()) {
  const saved = goalSaved(g),
    remaining = Math.max(0, g.target - saved),
    pctDone = g.target ? Math.min(100, Math.round((saved / g.target) * 100)) : 0;
  const out = {
    saved,
    remaining,
    pct: pctDone,
    done: saved >= g.target,
    status: "open",
    perDay: null,
    perMonth: null,
    eta: null,
  };
  if (out.done) return { ...out, status: "done" };
  const since = Math.max(1, daysBetween(g.created || now, now));
  if (saved > 0) out.eta = addDays(now, Math.ceil(remaining / (saved / since)));
  if (g.deadline) {
    const left = daysBetween(now, g.deadline);
    if (left < 0) return { ...out, status: "overdue" };
    const d = Math.max(1, left);
    out.perDay = Math.ceil(remaining / d);
    out.perMonth = Math.ceil(remaining / Math.max(1, d / 30.4));
    out.status = out.eta && out.eta > g.deadline ? "behind" : saved === 0 && left < 30 ? "behind" : "ontrack";
  }
  return out;
}
function createGoal({ name, icon, target, deadline }) {
  return addEntity("goals", { name, icon: icon || "🎯", target, deadline: deadline || "", created: today() });
}
function contributeToGoal(goalId, amount, account, date) {
  const g = state.goals.find(x => x.id === goalId);
  if (!g) return null;
  return addTx({
    date: date || today(),
    type: "expense",
    amount,
    category: GOAL_CAT,
    account: account || state.lastAccount || state.accounts[0],
    note: `Saved for ${g.name}`,
    goalId,
  });
}
