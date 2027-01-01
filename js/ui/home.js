"use strict";
/* Blocks shown on Home under the hero. Features push {order, render(m)} into HOME_CARDS. */
/* Whole-card navigation: attributes that make a card open its page when tapped (see ui/cardnav.js). */
const goAttrs = (tab, sub, f, kb) =>
  ` data-go="${tab}"${sub ? ` data-sub="${sub}"` : ""}${f?.type ? ` data-ft="${f.type}"` : ""}${f?.cat ? ` data-fc="${esc(f.cat)}"` : ""}${kb ? ' tabindex="0" role="link"' : ""}`;
function homeCards(m) {
  const cur = m === monthOf(today());
  const alerts = cur ? computeAlerts() : [];
  const strip = alerts.length
    ? `<div class="alerts">${alerts
        .slice(0, 4)
        .map(
          a =>
            `<div class="alert ${a.level}"${a.go ? goAttrs(a.go.tab, a.go.plan || a.go.ins) : ""}><span class="ai">${a.icon}</span><span class="sp">${esc(a.text)}</span>${a.txId ? `<button class="btn sm" data-act="edit" data-id="${a.txId}">Open</button>` : ""}${a.go ? `<button class="btn sm" data-act="gotab" data-k="${a.go.tab}" ${a.go.plan ? `data-plan="${a.go.plan}"` : ""} ${a.go.ins ? `data-ins="${a.go.ins}"` : ""}>Open</button>` : ""}<button class="x" data-act="dismiss" data-id="${esc(a.id)}" aria-label="Dismiss">✕</button></div>`
        )
        .join(
          ""
        )}${alerts.length > 4 ? `<div class="muted" style="font-size:12px;text-align:center">+${alerts.length - 4} more alerts</div>` : ""}</div>`
    : "";
  const cards = HOME_CARDS.slice()
    .sort((a, b) => a.order - b.order)
    .map(c => c.render(m))
    .filter(Boolean);
  return strip + (cards.length ? `<div class="grid g2 homecards">${cards.join("")}</div>` : "");
}

function sparkline(vals, w = 120, h = 34) {
  if (vals.length < 2) return "";
  const lo = Math.min(...vals),
    hi = Math.max(...vals),
    span = hi - lo || 1;
  const pts = vals
    .map(
      (v, i) =>
        `${((i / (vals.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - lo) / span) * (h - 6)).toFixed(1)}`
    )
    .join(" ");
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="spark"><polyline points="${pts}" fill="none" stroke="url(#gline)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

HOME_CARDS.push({
  order: 1,
  render() {
    const hasBal = Object.keys(state.opening).length > 0,
      nw = netWorth();
    if (!hasBal && !state.owed.length && !nw.invested)
      return `<div class="card nw"><h3>Net worth</h3><div class="muted" style="font-size:13.5px;margin:4px 0 10px">Tell me what's in each account today and I'll track your net worth and balances from there.</div><button class="btn pri sm" data-act="setbal">Set account balances</button></div>`;
    const series = netWorthSeries(monthOf(today()), 6).map(x => x.value);
    const delta = series.length > 1 ? series.at(-1) - series[0] : 0;
    return `<div class="card nw"${goAttrs("insights", "forecast")}><div class="row"><h3 class="sp" style="margin:0">Net worth</h3><button class="btn sm" data-act="setbal">Edit balances</button></div><div class="row" style="gap:12px;align-items:flex-end"><div class="sp"><div style="font-size:26px;font-weight:800">${fmt(nw.total)}</div><div class="muted" style="font-size:12.5px">${series.length > 1 ? `${delta >= 0 ? "▲" : "▼"} ${fmt(Math.abs(delta))} over 6 months` : ""}</div></div>${sparkline(series)}</div>
    <div class="nwlist">${balances()
      .map(
        b =>
          `<span class="chip ${b.balance < 0 && !b.card ? "bad" : ""}">${esc(b.name)} ${fmt(b.balance)}</span>`
      )
      .join("")}</div>
    <div class="muted" style="font-size:12px;margin-top:6px">${nw.invested ? `Invested ${fmt(nw.invested)} (at cost)` : ""}${nw.lent ? ` · Owed to you ${fmt(nw.lent)}` : ""}${nw.borrowed ? ` · You owe ${fmt(nw.borrowed)}` : ""}</div></div>`;
  },
});
HOME_CARDS.push({
  order: 2,
  render() {
    const list = upcomingBills(7)
      .filter(b => !catInfo(b.category).saving)
      .slice(0, 4);
    if (!list.length) return "";
    return `<div class="card"${goAttrs("plan", "bills")}><div class="row"><h3 class="sp" style="margin:0">Coming up (7 days)</h3><button class="btn sm" data-act="gotab" data-k="plan" data-plan="bills">All bills</button></div>${list.map(b => `<div class="row" style="padding:6px 0"><span class="sp">${esc(b.name)}<span class="muted" style="font-size:12.5px"> · ${b.overdue ? "overdue" : b.inDays === 0 ? "today" : b.inDays === 1 ? "tomorrow" : dayLabel(b.date)}</span></span><b class="${b.overdue ? "bad" : ""}">${fmt(b.amount)}</b></div>`).join("")}</div>`;
  },
});
HOME_CARDS.push({
  order: 3,
  render() {
    const gs = state.goals.filter(g => !goalStats(g).done).slice(0, 3);
    if (!gs.length) return "";
    return `<div class="card"${goAttrs("plan", "goals")}><div class="row"><h3 class="sp" style="margin:0">Goals</h3><button class="btn sm" data-act="gotab" data-k="plan" data-plan="goals">Open</button></div>${gs
      .map(g => {
        const st = goalStats(g);
        return `<div style="margin:10px 0 4px"><div class="row"><span class="sp">${g.icon} ${esc(g.name)}</span><b>${st.pct}%</b></div><div class="bar" style="margin-top:4px"><i style="width:${st.pct}%;background:var(--accent)"></i></div></div>`;
      })
      .join("")}</div>`;
  },
});
HOME_CARDS.push({
  order: 4,
  render() {
    const c = currentChallenge();
    return `<div class="card chal ${c.done ? "won" : c.failed ? "lost" : ""}"${goAttrs("insights", "badges")}><div class="row"><h3 class="sp" style="margin:0">Weekly challenge</h3><button class="btn sm" data-act="gotab" data-k="insights" data-ins="badges">Badges</button></div><div class="row" style="gap:10px;margin-top:6px"><span style="font-size:26px">${c.icon}</span><div class="sp"><b>${c.name}</b><div class="muted" style="font-size:12.5px">${c.label}${c.done ? " ✅" : ""}</div></div></div><div class="bar" style="margin-top:8px"><i style="width:${c.pct}%;background:${c.failed ? "var(--bad)" : "var(--good)"}"></i></div></div>`;
  },
});

/* ---- set balances modal ---- */
function balanceForm() {
  openModal(`<h2>Account balances</h2><p class="muted" style="margin:0 0 8px">Enter what each account holds <b>right now</b>. For a credit card, enter the amount you owe as a negative number (e.g. -4500). From here on, every transaction updates the balance.</p>
  <form data-form="balances">${state.accounts.map((a, i) => `<label>${esc(a)}</label><input name="b${i}" type="number" inputmode="decimal" step="0.01" placeholder="leave blank to skip" value="${state.opening[a] !== undefined ? accountBalance(a) / 100 : ""}">`).join("")}
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
}
A.setbal = balanceForm;
FORMS.balances = f => {
  state.accounts.forEach((a, i) => {
    const raw = f["b" + i];
    if (raw === "" || raw == null) return;
    const v = Math.round(parseFloat(raw) * 100);
    if (Number.isFinite(v)) setAccountBalance(a, v);
  });
  state.settingsAt = Date.now();
  save();
  closeModal();
  render();
  celebrate(checkBadgesSaved());
};

/* After adding SMS transactions that carried "Avl Bal", offer to sync the account balance. */
function smsBalancePrompt(items) {
  const last = {};
  items
    .filter(i => i.balance != null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach(i => (last[i.account] = i));
  const entries = Object.entries(last);
  if (!entries.length) return;
  setTimeout(() => {
    const [acc, i] = entries.at(-1);
    toast(`${esc(acc)} balance in the SMS is ${fmt(i.balance)}. Use it?`, null, {
      label: "Set balance",
      fn: () => {
        entries.forEach(([a, x]) => setAccountBalance(a, x.balance));
        state.settingsAt = Date.now();
        save();
        render();
      },
    });
  }, 400);
}
