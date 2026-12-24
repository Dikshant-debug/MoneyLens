"use strict";
function insightsOverview() {
  const list = insightsFor(ui.month),
    s = summarize(ui.month);
  const acc = {};
  state.tx
    .filter(t => monthOf(t.date) === ui.month && t.type === "expense")
    .forEach(t => (acc[t.account] = (acc[t.account] || 0) + t.amount));
  const accs = Object.entries(acc).sort((a, b) => b[1] - a[1]),
    tot = accs.reduce((a, [, v]) => a + v, 0);
  return `${monthBar()}<div class="card"><h3>💡 What your data says</h3>${list.map(i => `<div class="ins"><div class="e">${i.e}</div><div>${i.t}</div></div>`).join("")}</div>
  <div class="card" style="margin-top:14px"><h3>💳 Paid from (this month)</h3>${accs.map(([a, v]) => `<div style="margin:8px 0"><div class="row"><span class="sp">${esc(a)}</span><b>${fmt(v)}</b><span class="muted" style="width:40px;text-align:right">${pct(v, tot)}%</span></div><div class="gbar thin"><i style="width:${Math.max(2, pct(v, tot))}%"></i></div></div>`).join("") || '<div class="empty">No expenses</div>'}</div>
  ${impulseCard(ui.month)}
  <p class="muted" style="font-size:12.5px">Insights are calculated from your entries only. They're patterns, not financial advice.</p>`;
}

INS_VIEWS.overview = { label: "Overview", order: 1, render: insightsOverview };
VIEWS.insights = () => {
  if (!INS_VIEWS[ui.ins]) ui.ins = "overview";
  return subTabs("ins", INS_VIEWS, ui.ins) + INS_VIEWS[ui.ins].render();
};
function impulseCard(m) {
  const i = impulseStats(m),
    s = summarize(m);
  if (!i.tagged)
    return `<div class="card impcard" style="margin-top:14px"><h3>⚡ Impulse tracker</h3><div class="muted" style="font-size:13.5px">Tag purchases as planned, needed or impulse (⚡ toggle in Quick add, or when you edit one) and I'll show how much impulse buying costs you.</div></div>`;
  return `<div class="card impcard" style="margin-top:14px"><h3>⚡ Impulse tracker</h3><div class="row" style="gap:14px;flex-wrap:wrap"><div><div class="gradtext" style="font-size:28px;font-weight:850">${fmt(i.total)}</div><div class="muted" style="font-size:13px">${i.count} impulse buy${i.count === 1 ? "" : "s"} · ${i.share}% of spending</div></div><div class="sp muted" style="font-size:13px">${i.top.map(([c, v]) => `${catInfo(c).icon} ${esc(c)} ${fmt(v)}`).join("<br>")}</div></div><div class="row" style="margin-top:10px"><button class="btn sm" data-act="impfilter">See them in Activity</button></div></div>`;
}
A.impfilter = () => {
  ui.ftag = "impulse";
  ui.tab = "tx";
  render(true);
};
