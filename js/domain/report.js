"use strict";
/* One-month report: the numbers for the printable page and the WhatsApp text. */
function monthReport(m) {
  const s = summarize(m),
    prev = summarize(addMonth(m, -1)),
    cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]),
    spends = s.tx.filter(isSpend).sort((a, b) => b.amount - a.amount),
    tb = totalBudget(),
    imp = impulseStats(m);
  const budgets = Object.entries(state.budgets)
    .map(([c, limit]) => ({ category: c, limit, spent: s.byCat[c] || 0 }))
    .filter(b => b.limit > 0)
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);
  return {
    month: m,
    label: monthLabel(m),
    hasData: s.tx.length > 0,
    income: s.income,
    spent: s.spent,
    invested: s.invested,
    saved: s.income - s.spent,
    savingsRate: s.income ? Math.round(((s.income - s.spent) / s.income) * 100) : null,
    prevSpent: prev.spent,
    change: prev.spent ? Math.round(((s.spent - prev.spent) / prev.spent) * 100) : null,
    topCats: cats.slice(0, 5).map(([c, v]) => ({ category: c, amount: v, share: pct(v, s.spent) })),
    biggest: spends.slice(0, 3),
    budget: tb ? { total: tb, spent: s.spent, left: tb - s.spent } : null,
    overBudget: budgets.filter(b => b.spent > b.limit),
    impulse: imp.total ? { total: imp.total, count: imp.count, share: imp.share } : null,
    noSpendDays: (() => {
      const last = m === monthOf(today()) ? +today().slice(8) : daysIn(m);
      return s.daily.slice(0, last).filter(v => v === 0).length;
    })(),
    daysTracked: new Set(s.tx.map(t => t.date)).size,
    goals: state.goals
      .map(g => ({ name: g.name, icon: g.icon, ...goalStats(g) }))
      .filter(g => !g.done || false),
    netWorth: Object.keys(state.opening).length
      ? netWorth(m === monthOf(today()) ? today() : endOfMonth(m)).total
      : null,
    txCount: s.tx.length,
  };
}

/* Plain text for WhatsApp: *bold* and emojis, short enough to read in one screen. */
function reportText(r) {
  const L = [`📊 *My money, ${r.label}*`, ""];
  L.push(`💰 Income: ${fmt(r.income)}`, `💸 Spent: *${fmt(r.spent)}*`);
  if (r.income) L.push(`🏦 Saved: ${fmt(r.saved)} (${r.savingsRate}%)`);
  if (r.invested) L.push(`📈 Invested: ${fmt(r.invested)}`);
  if (r.change != null)
    L.push(
      `${r.change > 0 ? "🔺" : "🔻"} ${Math.abs(r.change)}% ${r.change > 0 ? "more" : "less"} than last month`
    );
  if (r.topCats.length) {
    L.push("", "*Where it went*");
    r.topCats.forEach(c =>
      L.push(`${catInfo(c.category).icon} ${c.category}: ${fmt(c.amount)} (${c.share}%)`)
    );
  }
  if (r.budget)
    L.push(
      "",
      r.budget.left >= 0
        ? `✅ Within budget, ${fmt(r.budget.left)} left of ${fmt(r.budget.total)}`
        : `🚨 Over budget by ${fmt(-r.budget.left)}`
    );
  if (r.impulse) L.push(`⚡ Impulse buys: ${fmt(r.impulse.total)}`);
  if (r.noSpendDays) L.push(`🧘 ${r.noSpendDays} no-spend day${r.noSpendDays === 1 ? "" : "s"}`);
  L.push("", "_Made with MoneyLens_");
  return L.join("\n");
}
