"use strict";
function viewDash() {
  if (!state.tx.length)
    return `<div class="card empty"><div style="font-size:44px">🪙</div><h2 style="color:var(--text);margin:8px 0">Welcome to MoneyLens</h2><p>Track every rupee in seconds, then see where your money really goes.<br>Your data stays on this device.</p><div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn pri" data-act="add">Add your first expense</button><button class="btn" data-act="demo">Explore with demo data</button><button class="btn" data-act="import">Import bank CSV</button></div></div>`;
  const m = ui.month,
    s = summarize(m),
    prev = summarize(addMonth(m, -1)),
    el = elapsed(m),
    dim = daysIn(m);
  const prevSame = prev.daily.slice(0, el).reduce((a, b) => a + b, 0);
  const chg = prevSame ? ((s.spent - prevSame) / prevSame) * 100 : null;
  const avg = el ? s.spent / el : 0,
    proj = m === monthOf(today()) ? avg * dim : null,
    tb = totalBudget();
  const left = s.income - s.spent - s.invested;
  const cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
  const top = cats.slice(0, 6).map(([n, v]) => ({ label: n, value: v, color: catInfo(n).color }));
  const rest = cats.slice(6).reduce((a, [, v]) => a + v, 0);
  if (rest) top.push({ label: "Other categories", value: rest, color: "#94a3b8" });
  let cum = 0,
    cumPrev = 0;
  const curPts = s.daily.map((v, i) => {
    cum += v;
    return i < el || m < monthOf(today()) ? cum : null;
  });
  const prevPts = prev.daily.map(v => (cumPrev += v));
  const months = Array.from({ length: 6 }, (_, i) => addMonth(m, i - 5));
  const trend = months.map(x => summarize(x).spent);
  const todayIdx = m === monthOf(today()) ? +today().slice(8) - 1 : -1;
  const N = (v, k) => `data-count="${Math.round(v)}" data-key="${k}"`;
  const nInc = s.tx.filter(t => t.type === "income").length;
  return `${monthBar()}${heroHTML(m, s)}${homeCards(m)}
  <div class="grid g4">
    <div class="card stat c-spent"${goAttrs("tx", "", { type: "expense" }, true)}><h3>Spent</h3><div class="v" ${N(s.spent, "spent")}>${fmt(s.spent)}</div><div class="s">${chg == null ? "no data last month" : `<span class="chip ${chg > 5 ? "bad" : chg < -5 ? "good" : ""}">${chg > 0 ? "▲" : "▼"} ${Math.abs(chg).toFixed(0)}%</span> vs same days last month`}</div></div>
    <div class="card stat c-income"${goAttrs("tx", "", { type: "income" }, true)}><h3>Income</h3><div class="v" ${N(s.income, "income")}>${fmt(s.income)}</div><div class="s">${nInc === 1 ? "1 entry" : nInc + " entries"}</div></div>
    <div class="card stat c-inv"${goAttrs("tx", "", { cat: "Investments" }, true)}><h3>Invested</h3><div class="v" ${N(s.invested, "inv")}>${fmt(s.invested)}</div><div class="s">${s.income ? pct(s.invested, s.income) + "% of income" : "SIPs, stocks, etc."}</div></div>
    <div class="card stat c-left"${goAttrs("insights", "overview", null, true)}><h3>Left over</h3><div class="v ${left < 0 ? "bad" : ""}" ${N(left, "left")}>${fmt(left)}</div><div class="s">${s.income ? "Savings rate " + Math.round(((s.income - s.spent) / s.income) * 100) + "%" : "Add income to see this"}</div></div>
  </div>
  <div class="grid g3" style="margin-top:14px">
    <div class="card stat c-avg"${goAttrs("insights", "overview", null, true)}><h3>Daily average</h3><div class="v" ${N(avg, "avg")}>${fmt(avg)}</div><div class="s">over ${el} day${el === 1 ? "" : "s"}</div></div>
    <div class="card stat c-proj"${goAttrs("insights", "forecast", null, true)}><h3>${proj != null ? "Projected month-end" : "Month total"}</h3><div class="v" ${N(proj != null ? proj : s.spent, "proj")}>${fmt(proj != null ? proj : s.spent)}</div><div class="s">${proj != null ? "if you keep this pace" : "final"}</div></div>
    <div class="card stat c-bud"${goAttrs("plan", "budgets", null, true)}><h3>Budget</h3>${tb ? `<div class="v ${s.spent > tb ? "bad" : ""}" ${N(Math.max(0, tb - s.spent), "bud")}>${fmt(Math.max(0, tb - s.spent))}</div><div class="s">${s.spent > tb ? "over by " + fmt(s.spent - tb) : "remaining of " + fmt(tb)}</div>` : `<div class="v gradtext nobud">Set a budget</div><div class="s">Know how much is safe to spend each day.</div><button class="budcta" data-act="gotab" data-k="plan" data-plan="budgets">🎯 Set budgets <span>→</span></button>`}</div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card" style="--g1:#8b5cf6"><h3>Spending by day</h3>${bars(
      s.daily,
      s.daily.map((_, i) => `${i + 1} ${shortMonth(m)}`),
      { hi: todayIdx, xlab: l => l.split(" ")[0], share: true }
    )}</div>
    <div class="card" style="--g1:#ec4899"><h3>Cumulative vs last month</h3>${lines(
      [
        { name: "Last month", pts: prevPts, color: "var(--muted)", dash: true, w: 1.8 },
        { name: "This month", pts: curPts, color: "url(#gline)", area: true },
      ],
      dim,
      tb,
      { xname: i => `Up to ${dayLabel(`${m}-${pad(i + 1)}`)}` }
    )}<div class="s muted" style="font-size:12px">━ this month &nbsp; ┅ last month</div></div>
    <div class="card" style="--g1:#f97316"><h3>Where it went</h3>${cats.length ? `<div class="row" style="gap:18px;flex-wrap:wrap">${donut(top, s.spent)}<div class="legend">${top.map(d => `<div class="li"><span class="dot" style="background:${d.color}"></span><span class="sp" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.label)}</span><b>${fmt(d.value)}</b><span class="muted" style="width:36px;text-align:right">${pct(d.value, s.spent)}%</span></div>`).join("")}</div></div>` : `<div class="empty">No spending this month</div>`}</div>
    <div class="card" style="--g1:#06b6d4"><h3>Last 6 months spending</h3>${bars(trend, months, { hi: 5, xlab: l => shortMonth(l), tipLabel: monthLabel, delta: true })}</div>
  </div>
  <div class="card" style="margin-top:14px"><div class="row"><h3 class="sp" style="margin:0">Recent</h3><button class="btn sm" data-act="tab" data-k="tx">See all</button></div>${
    [...s.tx]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6)
      .map(t => txRow(t, true))
      .join("") || '<div class="empty">Nothing yet this month</div>'
  }</div>`;
}

VIEWS.dash = viewDash;
