"use strict";
/* Read-only analytics for the calendar heatmap, impulse tracking and year in review. */

function heatmapData(m) {
  const s = summarize(m),
    max = Math.max(1, ...s.daily);
  return {
    offset: weekday(`${m}-01`), // Sunday = 0
    max,
    total: s.spent,
    cells: s.daily.map((v, i) => ({ day: i + 1, date: `${m}-${pad(i + 1)}`, value: v, t: v / max })),
  };
}

const TAGS = { planned: "Planned", needed: "Needed", impulse: "Impulse" };
function impulseStats(m) {
  const tx = state.tx.filter(t => monthOf(t.date) === m && isSpend(t)),
    imp = tx.filter(t => t.tag === "impulse"),
    total = sum(imp, t => t.amount),
    spent = sum(tx, t => t.amount),
    byCat = {};
  imp.forEach(t => (byCat[t.category] = (byCat[t.category] || 0) + t.amount));
  return {
    count: imp.length,
    total,
    share: pct(total, spent),
    tagged: tx.filter(t => t.tag).length,
    top: Object.entries(byCat)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3),
  };
}

function yearReview(y) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const m = `${y}-${pad(i + 1)}`;
    return { m, ...summarize(m) };
  });
  const active = months.filter(x => x.tx.length);
  const spent = sum(months, x => x.spent),
    income = sum(months, x => x.income),
    invested = sum(months, x => x.invested);
  const cats = {};
  months.forEach(x => Object.entries(x.byCat).forEach(([c, v]) => (cats[c] = (cats[c] || 0) + v)));
  const yearTx = state.tx.filter(t => t.date.startsWith(y + "-"));
  const spends = yearTx.filter(isSpend);
  const merchants = {};
  spends
    .filter(t => t.note)
    .forEach(t => {
      const k = (t.note || "").trim().toLowerCase(),
        e = (merchants[k] ||= { name: t.note.trim(), total: 0, count: 0 });
      e.total += t.amount;
      e.count++;
    });
  const wd = Array(7).fill(0);
  spends.forEach(t => (wd[weekday(t.date)] += t.amount));
  const first = yearTx.map(t => t.date).sort()[0],
    end = y == new Date().getFullYear() ? today() : `${y}-12-31`;
  let noSpend = 0;
  if (first) for (let d = first; d <= end; d = addDays(d, 1)) if (!spends.some(t => t.date === d)) noSpend++;
  const byMonthSpent = active.filter(x => x.spent > 0);
  return {
    year: y,
    hasData: yearTx.length > 0,
    months,
    spent,
    income,
    invested,
    savingsRate: income ? Math.round(((income - spent) / income) * 100) : null,
    best: byMonthSpent.length ? byMonthSpent.reduce((a, x) => (x.spent < a.spent ? x : a)) : null,
    worst: byMonthSpent.length ? byMonthSpent.reduce((a, x) => (x.spent > a.spent ? x : a)) : null,
    topCats: Object.entries(cats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5),
    biggest: spends.sort((a, b) => b.amount - a.amount)[0] || null,
    merchants: Object.values(merchants)
      .filter(e => e.count >= 3)
      .sort((a, b) => b.total - a.total)
      .slice(0, 3),
    busiestDay: wd.some(v => v) ? weekday7(wd.indexOf(Math.max(...wd))) : null,
    noSpendDays: noSpend,
    longestStreak: longestLoggingStreak(String(y)),
    impulse: sum(
      spends.filter(t => t.tag === "impulse"),
      t => t.amount
    ),
    txCount: yearTx.length,
  };
}
const weekday7 = i => WD[i];
