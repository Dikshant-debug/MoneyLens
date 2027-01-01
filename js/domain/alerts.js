"use strict";
/* Smart alerts shown on Home. Each alert: {id, level: bad|warn|info, icon, text, go?:{tab,plan?}}.
   `id` includes the month/date it applies to, so dismissing one doesn't hide next month's. */
const LEVEL_RANK = { bad: 0, warn: 1, info: 2 };
const when = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);

function computeAlerts(now = today(), hour = new Date().getHours()) {
  const m = monthOf(now),
    out = [],
    s = summarize(m),
    el = elapsed(m),
    dim = daysIn(m),
    tb = totalBudget();
  const planGo = plan => ({ tab: "plan", plan });

  for (const [cat, limit] of Object.entries(state.budgets)) {
    const spent = s.byCat[cat] || 0;
    if (!limit || !spent) continue;
    const p = spent / limit;
    if (p >= 1)
      out.push({
        id: `bud100:${cat}:${m}`,
        level: "bad",
        icon: "🚨",
        text: `${cat} is over budget: ${fmt(spent)} of ${fmt(limit)}.`,
        go: planGo("budgets"),
      });
    else if (p >= 0.8)
      out.push({
        id: `bud80:${cat}:${m}`,
        level: "warn",
        icon: "⚠️",
        text: `${cat} has used ${Math.round(p * 100)}% of its ${fmt(limit)} budget.`,
        go: planGo("budgets"),
      });
  }

  const up = upcomingBills(7, now).filter(i => !catInfo(i.category).saving);
  for (const b of up.filter(i => i.overdue || i.inDays <= 3))
    out.push({
      id: `bill:${b.key}`,
      level: b.overdue ? "bad" : "warn",
      icon: "🧾",
      text: b.overdue
        ? `${b.name} (${fmt(b.amount)}) was due ${dayLabel(b.date)} and isn't marked paid.`
        : `${b.name}, ${fmt(b.amount)}, is due ${when(b.inDays)}.`,
      go: planGo("bills"),
    });

  const due7 = sum(up, i => i.amount),
    liquid = sum(
      balances().filter(b => !b.card),
      b => b.balance
    );
  if (Object.keys(state.opening).length && due7 > 0 && liquid < due7)
    out.push({
      id: `low:${m}:${Math.round(due7 / 100)}`,
      level: "warn",
      icon: "🏦",
      text: `Your accounts hold ${fmt(liquid)} but ${fmt(due7)} is due in the next 7 days.`,
      go: { tab: "dash" },
    });

  const fc = cashForecast(14, now);
  if (fc.tracked && fc.shortfall)
    out.push({
      id: `fc:${m}:${fc.shortfall.date}`,
      level: "bad",
      icon: "📉",
      text: `Based on your bills and usual spending, your balance could go below zero around ${dayLabel(fc.shortfall.date)}.`,
      go: { tab: "insights", ins: "forecast" },
    });

  // subscription / recurring price changes: same note, newer amount differs
  const byNote = {};
  for (const t of state.tx.filter(
    t => t.type === "expense" && (t.category === "Subscriptions" || t.recurId) && t.note
  ))
    (byNote[(t.note || "").toLowerCase()] ||= []).push(t);
  for (const list of Object.values(byNote)) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const last = list.at(-1),
      prev = list.at(-2);
    if (prev && last.amount !== prev.amount && daysBetween(last.date, now) <= 45)
      out.push({
        id: `price:${(last.note || "").toLowerCase()}:${last.date}`,
        level: "warn",
        icon: "💱",
        text: `${last.note} changed from ${fmtE(prev.amount)} to ${fmtE(last.amount)}.`,
      });
  }

  if (tb && m === monthOf(today()) && el >= 7) {
    const proj = (s.spent / el) * dim;
    if (proj > tb * 1.05)
      out.push({
        id: `pace:${m}`,
        level: "warn",
        icon: "📈",
        text: `At this pace you'll spend about ${fmt(proj)}, over your ${fmt(tb)} budget.`,
        go: planGo("budgets"),
      });
  }

  for (const g of state.goals) {
    const st = goalStats(g, now);
    if (st.status === "behind" && g.deadline && daysBetween(now, g.deadline) <= 45)
      out.push({
        id: `goal:${g.id}:${monthOf(now)}`,
        level: "warn",
        icon: "🎯",
        text: `${g.name} is behind: set aside about ${fmt(st.perDay)} a day to finish by ${dayLabel(g.deadline)}.`,
        go: planGo("goals"),
      });
  }

  if (hour >= 20 && !loggedDays().has(now) && state.tx.length)
    out.push({
      id: `nudge:${now}`,
      level: "info",
      icon: "📝",
      text: "Nothing logged today yet. Add today's spending so your numbers stay accurate.",
    });

  out.push(...unusualSpends(now));
  return out.filter(a => !state.dismissed[a.id]).sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level]);
}
