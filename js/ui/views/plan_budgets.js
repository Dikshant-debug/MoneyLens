"use strict";
const budgetState = p =>
  p > 100
    ? ["over", "Over budget"]
    : p > 80
      ? ["warn", "Almost there"]
      : p > 0
        ? ["ok", "On track"]
        : ["idle", "Not started"];
function viewBudget() {
  const s = summarize(ui.month),
    ex = catsOf("expense").filter(c => !c.saving),
    tb = totalBudget(),
    tp = tb ? pct(s.spent, tb) : 0,
    [tcls, tlabel] = budgetState(tp);
  return `${monthBar()}<div class="pagehead"><h1 class="gradtext">Set your budget</h1><p>Give each category a monthly limit. I'll warn you before you cross it.</p></div>
  <div class="card budhero ${tb ? tcls : ""}"><div class="row"><h3 class="sp" style="margin:0">Total monthly budget</h3>${tb ? `<span class="pill ${tcls}">${tlabel}</span>` : ""}</div>
  <div class="bignum gradtext">${tb ? fmt(tb) : "Not set yet"}</div>
  ${tb ? `<div class="gbar"><i class="${tcls}" style="width:${Math.min(100, tp)}%"></i></div><div class="budmeta"><span><b>${fmt(s.spent)}</b> spent</span><span>${tp}% used</span><span><b>${fmt(Math.max(0, tb - s.spent))}</b> left</span></div>` : `<div class="muted" style="margin-top:6px">Type a limit next to any category below. The total is their sum.</div>`}</div>
  <div class="card" style="margin-top:14px"><h3>Category budgets (per month)</h3>${ex
    .map(c => {
      const b = state.budgets[c.name] || 0,
        sp = s.byCat[c.name] || 0,
        p = b ? pct(sp, b) : 0,
        [cls, label] = b ? budgetState(p) : ["idle", ""];
      return `<div class="budrow" style="--cc:${c.color}"><div class="row"><div class="ico budico" style="background:${c.color}2b">${c.icon}</div><div class="sp"><b>${esc(c.name)}</b> ${b ? `<span class="pill sm ${cls}">${label}</span>` : ""}<div class="muted" style="font-size:12.5px">${fmt(sp)} spent${b ? ` · ${b - sp >= 0 ? fmt(b - sp) + " left" : "<span class='bad'>" + fmt(sp - b) + " over</span>"}` : ""}</div></div><div style="width:130px"><input type="number" inputmode="decimal" min="0" placeholder="₹ limit" data-budget="${esc(c.name)}" value="${b ? b / 100 : ""}"></div></div>${b ? `<div class="gbar thin"><i class="${cls}" style="width:${Math.min(100, p)}%"></i></div>` : ""}</div>`;
    })
    .join("")}</div>`;
}
PLAN_VIEWS.budgets = { label: "Budgets", order: 1, render: viewBudget };
