"use strict";
INS_VIEWS.year = {
  label: "Year",
  order: 6,
  render() {
    const y = ui.year || new Date().getFullYear(),
      r = yearReview(y);
    const nav = `<div class="monthbar"><button class="iconbtn" data-act="yprev" aria-label="Previous year">‹</button><h2>${y}</h2><button class="iconbtn" data-act="ynext" aria-label="Next year">›</button><span class="sp"></span><button class="btn sm" data-act="printyear">🖨️ Print / save PDF</button></div>`;
    if (!r.hasData) return nav + `<div class="card empty">No transactions in ${y}.</div>`;
    const max = Math.max(1, ...r.months.map(x => x.spent));
    const mbars = r.months
      .map(
        x =>
          `<div class="ycol tipt" data-tip="${esc(`<b>${monthLabel(x.m)}</b><br>${fmt(x.spent)} spent${x.income ? `<br>${fmt(x.income)} income` : ""}`)}"><i style="height:${Math.round((x.spent / max) * 100)}%"></i><span>${shortMonth(x.m).slice(0, 1)}</span></div>`
      )
      .join("");
    const big = (l, v, s = "") =>
      `<div class="card stat"><h3>${l}</h3><div class="v" style="font-size:22px">${v}</div><div class="s">${s}</div></div>`;
    return `<div id="yearreview">${nav}<div class="grid g3">${big("Spent", fmt(r.spent), `${r.txCount} transactions`)}${big("Income", fmt(r.income))}${big("Savings rate", r.savingsRate == null ? "—" : r.savingsRate + "%", `invested ${fmt(r.invested)}`)}</div>
    <div class="card" style="margin-top:14px"><h3>Month by month</h3><div class="ybars">${mbars}</div>${r.best && r.worst && r.best.m !== r.worst.m ? `<div class="muted" style="font-size:13px;margin-top:6px">Lightest month <b>${monthLabel(r.best.m)}</b> (${fmt(r.best.spent)}) · heaviest <b>${monthLabel(r.worst.m)}</b> (${fmt(r.worst.spent)})</div>` : ""}</div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Top categories</h3>${r.topCats.map(([c, v]) => `<div class="row" style="padding:4px 0"><span class="sp">${catInfo(c).icon} ${esc(c)}</span><b>${fmt(v)}</b><span class="muted" style="width:38px;text-align:right">${pct(v, r.spent)}%</span></div>`).join("")}</div>
    <div class="card"><h3>Highlights</h3><ul class="hl">${r.biggest ? `<li>Biggest single expense: <b>${fmtE(r.biggest.amount)}</b> (${esc(r.biggest.note || r.biggest.category)}, ${dayLabel(r.biggest.date)})</li>` : ""}${r.busiestDay ? `<li>You spend most on <b>${r.busiestDay}s</b></li>` : ""}<li><b>${r.noSpendDays}</b> no-spend day${r.noSpendDays === 1 ? "" : "s"}</li><li>Longest logging streak: <b>${r.longestStreak}</b> day${r.longestStreak === 1 ? "" : "s"}</li>${r.impulse ? `<li>Impulse buys cost <b>${fmt(r.impulse)}</b></li>` : ""}${r.merchants.length ? `<li>Regular spots: ${r.merchants.map(m => `${esc(m.name)} (${m.count}× · ${fmt(m.total)})`).join(", ")}</li>` : ""}</ul></div></div></div>`;
  },
};
Object.assign(A, {
  yprev: () => {
    ui.year = (ui.year || new Date().getFullYear()) - 1;
    render();
  },
  ynext: () => {
    ui.year = (ui.year || new Date().getFullYear()) + 1;
    render();
  },
  printyear: () => window.print(),
});
