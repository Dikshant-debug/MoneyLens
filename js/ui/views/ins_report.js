"use strict";
/* Insights -> Report: one-page monthly report. Print / save as PDF, or copy a WhatsApp-ready summary. */
INS_VIEWS.report = {
  label: "Report",
  order: 4,
  render() {
    const r = monthReport(ui.month);
    const bar = `<div class="monthbar noprint"><button class="iconbtn" data-act="mprev" aria-label="Previous month">‹</button><h2>${r.label}</h2><button class="iconbtn" data-act="mnext" aria-label="Next month">›</button><span class="sp"></span><button class="btn sm" data-act="reportcopy">💬 Copy for WhatsApp</button>${navigator.share ? `<button class="btn sm" data-act="reportshare">Share</button>` : ""}<button class="btn sm pri" data-act="printreport">🖨️ PDF / Print</button></div>`;
    if (!r.hasData) return bar + `<div class="card empty">Nothing recorded in ${r.label}.</div>`;
    const kpi = (l, v, s = "") =>
      `<div class="rk"><div class="rl">${l}</div><div class="rv">${v}</div><div class="rs">${s}</div></div>`;
    return `${bar}<div id="report"><div class="rhead"><div><div class="rbrand">Money<span>Lens</span></div><h1>${r.label}</h1><div class="rmeta">${state.name ? esc(state.name) + " · " : ""}Personal money report · ${r.txCount} transactions on ${r.daysTracked} days</div></div></div>
    <div class="rgrid">${kpi("Income", fmt(r.income))}${kpi("Spent", fmt(r.spent), r.change != null ? `${r.change > 0 ? "▲" : "▼"} ${Math.abs(r.change)}% vs last month` : "")}${kpi("Saved", fmt(r.saved), r.savingsRate != null ? r.savingsRate + "% of income" : "")}${kpi("Invested", fmt(r.invested), r.netWorth != null ? "Net worth " + fmt(r.netWorth) : "")}</div>
    ${r.budget ? `<div class="rsec"><h3>Budget</h3><div class="gbar"><i class="${r.budget.left < 0 ? "over" : pct(r.spent, r.budget.total) > 80 ? "warn" : "ok"}" style="width:${Math.min(100, pct(r.spent, r.budget.total))}%"></i></div><div class="budmeta"><span><b>${fmt(r.spent)}</b> spent of ${fmt(r.budget.total)}</span><span>${r.budget.left >= 0 ? `<b>${fmt(r.budget.left)}</b> left` : `<b class="bad">${fmt(-r.budget.left)}</b> over`}</span></div>${r.overBudget.length ? `<div class="muted" style="font-size:13px;margin-top:6px">Over in: ${r.overBudget.map(b => `${catInfo(b.category).icon} ${esc(b.category)} (+${fmt(b.spent - b.limit)})`).join(", ")}</div>` : ""}</div>` : ""}
    <div class="rsec"><h3>Where the money went</h3>${r.topCats.map(c => `<div class="rrow"><span>${catInfo(c.category).icon} ${esc(c.category)}</span><div class="rb"><i style="width:${c.share}%;background:${catInfo(c.category).color}"></i></div><b>${fmt(c.amount)}</b><span class="muted">${c.share}%</span></div>`).join("") || '<div class="muted">No spending.</div>'}</div>
    <div class="rcols"><div class="rsec"><h3>Biggest expenses</h3>${r.biggest.map(t => `<div class="rrow2"><span>${esc(t.note || t.category)} <span class="muted">· ${dayLabel(t.date)}</span></span><b>${fmtE(t.amount)}</b></div>`).join("") || "—"}</div>
    <div class="rsec"><h3>Habits</h3><div class="rrow2"><span>🧘 No-spend days</span><b>${r.noSpendDays}</b></div>${r.impulse ? `<div class="rrow2"><span>⚡ Impulse buys</span><b>${fmt(r.impulse.total)} (${r.impulse.share}%)</b></div>` : ""}<div class="rrow2"><span>🔥 Logging streak</span><b>${loggingStreak()} days</b></div></div></div>
    ${r.goals.length ? `<div class="rsec"><h3>Goals</h3>${r.goals.map(g => `<div class="rrow"><span>${g.icon} ${esc(g.name)}</span><div class="rb"><i style="width:${g.pct}%;background:var(--accent)"></i></div><b>${g.pct}%</b></div>`).join("")}</div>` : ""}
    <div class="rfoot">Generated ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} by MoneyLens · numbers come only from what you logged</div></div>`;
  },
};
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text });
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
    return ok;
  }
}
Object.assign(A, {
  printreport: () => window.print(),
  reportcopy: async () =>
    toast(
      (await copyText(reportText(monthReport(ui.month))))
        ? "Copied. Paste it into WhatsApp 💬"
        : "Couldn't copy. Your browser blocked clipboard access."
    ),
  reportshare: () => navigator.share({ text: reportText(monthReport(ui.month)) }).catch(() => {}),
});
