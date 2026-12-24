"use strict";
function insightsFor(m) {
  const out = [],
    cur = summarize(m),
    prev = summarize(addMonth(m, -1)),
    el = elapsed(m),
    dim = daysIn(m);
  if (!cur.spent)
    return [
      {
        e: "ℹ️",
        t: "No spending recorded this month yet. Add a few expenses and insights will appear here.",
      },
    ];
  const cats = Object.entries(cur.byCat).sort((a, b) => b[1] - a[1]);
  out.push({
    e: "🥇",
    t: `<b>${esc(cats[0][0])}</b> is your biggest category: ${fmt(cats[0][1])}, ${pct(cats[0][1], cur.spent)}% of spending.`,
  });
  const prevSame = prev.daily.slice(0, el).reduce((a, b) => a + b, 0);
  if (prevSame > 0 && el >= 3) {
    const d = cur.spent - prevSame,
      p = (d / prevSame) * 100;
    out.push({
      e: d > 0 ? "📈" : "📉",
      t: `You've spent <b>${Math.abs(p).toFixed(0)}% ${d > 0 ? "more" : "less"}</b> than the same days last month (${fmt(cur.spent)} vs ${fmt(prevSame)}).`,
    });
  }
  const movers = [];
  for (const c of new Set([...Object.keys(cur.byCat), ...Object.keys(prev.byCat)])) {
    const pv = state.tx
      .filter(
        t =>
          t.type === "expense" &&
          t.category === c &&
          monthOf(t.date) === addMonth(m, -1) &&
          +t.date.slice(8) <= el
      )
      .reduce((a, t) => a + t.amount, 0);
    const cv = cur.byCat[c] || 0;
    if (cv - pv >= 50000 && pv > 0 && (cv - pv) / pv >= 0.25)
      movers.push([c, cv - pv, ((cv - pv) / pv) * 100]);
  }
  movers
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .forEach(([c, d, p]) =>
      out.push({
        e: "⚠️",
        t: `<b>${esc(c)}</b> is up ${fmt(d)} (+${p.toFixed(0)}%) vs the same days last month.`,
      })
    );
  const big = cur.tx
    .filter(t => t.type === "expense" && !catInfo(t.category).saving)
    .sort((a, b) => b.amount - a.amount)[0];
  if (big)
    out.push({
      e: "💸",
      t: `Biggest single expense: <b>${fmt(big.amount)}</b> on ${esc(big.note || big.category)} (${dayLabel(big.date)}).`,
    });
  const tb = totalBudget();
  if (tb && m === monthOf(today()) && el >= 5) {
    const proj = (cur.spent / el) * dim;
    out.push(
      proj > tb
        ? {
            e: "🚨",
            t: `At this pace you'll spend about <b>${fmt(proj)}</b>, which is <b>${fmt(proj - tb)} over</b> your ${fmt(tb)} budget. Aim for ${fmt(Math.max(0, (tb - cur.spent) / Math.max(1, dim - el)))}/day for the rest of the month.`,
          }
        : { e: "✅", t: `On track: projected ${fmt(proj)} against a ${fmt(tb)} budget.` }
    );
  }
  const end = m === monthOf(today()) ? today() : `${m}-${pad(dim)}`,
    start = iso(new Date(new Date(end).getTime() - 83 * 864e5));
  const wTot = Array(7).fill(0),
    wCnt = Array(7).fill(0);
  for (let d = new Date(start); iso(d) <= end; d.setDate(d.getDate() + 1)) wCnt[d.getDay()]++;
  state.tx
    .filter(t => t.type === "expense" && !catInfo(t.category).saving && t.date >= start && t.date <= end)
    .forEach(t => (wTot[weekday(t.date)] += t.amount));
  const wAvg = wTot.map((v, i) => (wCnt[i] ? v / wCnt[i] : 0)),
    hi = wAvg.indexOf(Math.max(...wAvg)),
    others = (wAvg.reduce((a, b) => a + b, 0) - wAvg[hi]) / 6;
  if (others > 0 && wAvg[hi] > others * 1.25)
    out.push({
      e: "📅",
      t: `You spend the most on <b>${WD[hi]}s</b> (avg ${fmt(wAvg[hi])} vs ${fmt(others)} on other days, last 12 weeks).`,
    });
  if (el >= 7) {
    const nos = cur.daily.slice(0, el).filter(v => v === 0).length;
    if (nos) out.push({ e: "🧘", t: `<b>${nos} no-spend day${nos > 1 ? "s" : ""}</b> so far this month.` });
  }
  const small = cur.tx.filter(t => t.type === "expense" && !catInfo(t.category).saving && t.amount < 20000);
  if (small.length >= 8) {
    const sm = small.reduce((a, t) => a + t.amount, 0);
    out.push({
      e: "🪙",
      t: `${small.length} purchases under ₹200 added up to <b>${fmt(sm)}</b> (${pct(sm, cur.spent)}% of spending). Small spends add up.`,
    });
  }
  const subs = cur.byCat["Subscriptions"];
  if (subs)
    out.push({
      e: "🔁",
      t: `Subscriptions cost ${fmt(subs)} this month (${fmt(subs * 12)}/year at this rate). Worth a review?`,
    });
  let flagged = 0;
  for (const t of cur.tx
    .filter(t => t.type === "expense" && !catInfo(t.category).saving)
    .sort((a, b) => b.amount - a.amount)) {
    const hist = state.tx
      .filter(x => x.type === "expense" && x.category === t.category && x.id !== t.id)
      .map(x => x.amount);
    if (hist.length >= 5 && flagged < 2 && t.amount > 100000 && t.amount > 3 * median(hist)) {
      out.push({
        e: "🔎",
        t: `${fmt(t.amount)} on <b>${esc(t.note || t.category)}</b> is ${(t.amount / median(hist)).toFixed(1)}× your typical ${esc(t.category)} spend (${fmt(median(hist))}).`,
      });
      flagged++;
    }
  }
  if (cur.income > 0) {
    const r = ((cur.income - cur.spent) / cur.income) * 100;
    out.push({
      e: r >= 20 ? "💚" : r >= 0 ? "💛" : "❤️",
      t: `Savings rate: <b>${r.toFixed(0)}%</b> of income${cur.invested ? `, plus ${fmt(cur.invested)} invested` : ""}.`,
    });
  }
  return out;
}
