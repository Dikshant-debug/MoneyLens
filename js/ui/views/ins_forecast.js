"use strict";
/* Insights -> Forecast: 30-day cash forecast + next-month spending predictor with its accuracy. */
function cashCard() {
  const f = cashForecast(30);
  if (!f.tracked)
    return `<div class="card"><h3>Cash forecast · next 30 days</h3><div class="muted" style="margin:6px 0 12px;font-size:13.5px">Tell me what's in your accounts today and I'll project your balance day by day, using your bills and your usual spending.</div><button class="btn pri sm" data-act="setbal">Set account balances</button></div>`;
  const st = f.shortfall
    ? ["over", `Runs out ${dayLabel(f.shortfall.date)}`]
    : f.low
      ? ["warn", `Gets low ${dayLabel(f.low.date)}`]
      : ["ok", "Looks fine"];
  const sg = v => (v < 0 ? "−" : "") + fmt(Math.abs(v));
  const events = f.events.slice(0, 8);
  return `<div class="card"><div class="row"><h3 class="sp" style="margin:0">Cash forecast · next 30 days</h3><span class="pill ${st[0]}">${st[1]}</span></div>
  <div class="grid g3" style="gap:10px;margin:10px 0 4px"><div><div class="muted" style="font-size:12px">Today</div><b style="font-size:19px">${sg(f.start)}</b></div><div><div class="muted" style="font-size:12px">In 30 days</div><b style="font-size:19px" class="${f.end < 0 ? "bad" : ""}">${sg(f.end)}</b></div><div><div class="muted" style="font-size:12px">Lowest point</div><b style="font-size:19px" class="${f.min.balance < 0 ? "bad" : ""}">${sg(f.min.balance)}</b><div class="muted" style="font-size:11.5px">${dayLabel(f.min.date)}</div></div></div>
  ${f.shortfall ? `<div class="alert bad" style="margin:10px 0"><span class="ai">📉</span><span class="sp">At this pace your balance could go below zero on <b>${dayLabel(f.shortfall.date)}</b>. Trim spending, move money in, or push a bill back.</span></div>` : f.low ? `<div class="alert warn" style="margin:10px 0"><span class="ai">⚠️</span><span class="sp">Your balance drops under about 5 days of spending (${fmt(f.buffer)}) around <b>${dayLabel(f.low.date)}</b>.</span></div>` : ""}
  ${balanceChart(f.series)}
  <div class="muted" style="font-size:12.5px;margin-top:6px"><span class="dotkey" style="background:#ef4444"></span> bill or payment <span class="dotkey" style="background:#22c55e;margin-left:8px"></span> income. Assumes about <b>${fmt(f.daily)}</b> a day of normal spending (your last 4 weeks, one-off big days capped) plus:</div>
  ${events.length ? `<div class="evlist">${events.map(e => `<div class="row" style="padding:3px 0;font-size:13px"><span class="sp">${esc(e.name)} <span class="muted">· ${dayLabel(e.date)}</span></span><b class="${e.amount < 0 ? "" : "good"}">${e.amount < 0 ? "−" : "+"}${fmt(Math.abs(e.amount))}</b></div>`).join("")}${f.events.length > 8 ? `<div class="muted" style="font-size:12px">+${f.events.length - 8} more</div>` : ""}</div>` : `<div class="muted" style="font-size:13px;margin-top:4px">no bills or income known in this period. Add bills under Plan → Bills for a sharper forecast.</div>`}
  <p class="muted" style="font-size:12px;margin:10px 0 0">Cash accounts only (credit cards excluded). It's a projection from your own history, not a promise.</p></div>`;
}

function predictorCards() {
  const p = predictNextMonth();
  if (!p.enough)
    return `<div class="card" style="margin-top:14px"><h3>Next month's spending</h3><div class="muted" style="font-size:13.5px;margin-top:6px">I need at least 2 complete months of spending to forecast. You have ${p.months.length} so far. Keep logging, or import a bank CSV to give me history.</div></div>`;
  const nm = monthLabel(p.next),
    lowSum = sum(p.perCat, r => r.low),
    highSum = sum(p.perCat, r => r.high),
    maxF = Math.max(...p.perCat.map(r => Math.max(r.forecast, r.last)), 1),
    lastTotal = sum(p.perCat, r => r.last);
  const chg = lastTotal ? Math.round(((p.total - lastTotal) / lastTotal) * 100) : null;
  const conf = {
    low: ["warn", "Low confidence: only " + p.months.length + " months of history"],
    fair: ["ok", "Fair confidence"],
    good: ["ok", "Good confidence"],
  }[p.confidence];
  const rows = p.perCat
    .slice(0, 10)
    .map(r => {
      const c = catInfo(r.category),
        d = r.last ? Math.round(((r.forecast - r.last) / r.last) * 100) : null;
      return `<div class="prow tipt" ${tipAttr(
        `<b>${esc(r.category)}</b><br>Forecast ${fmt(r.forecast)} (likely ${fmt(r.low)} to ${fmt(r.high)})<br>Last month ${fmt(r.last)}<br>History: ${r.history
          .slice(-6)
          .map(v => short(v))
          .join(" · ")}`
      )}><div class="row" style="gap:8px"><span>${c.icon}</span><span class="sp">${esc(r.category)}</span>${d != null && Math.abs(d) >= 5 ? `<span class="muted" style="font-size:12px">${d > 0 ? "▲" : "▼"}${Math.abs(d)}%</span>` : ""}<b>${fmt(r.forecast)}</b></div><div class="pbar"><i style="width:${(r.last / maxF) * 100}%;background:${c.color}33"></i><i style="width:${(r.forecast / maxF) * 100}%;background:${c.color}"></i></div></div>`;
    })
    .join("");
  const bt = p.backtest.map(r => ({ ...r, label: monthLabel(r.month) }));
  bt.push({ month: p.next, label: nm + " (forecast)", predicted: p.total, actual: null, future: true });
  return `<div class="card" style="margin-top:14px"><div class="row"><h3 class="sp" style="margin:0">Next month's spending · ${nm}</h3><span class="pill ${conf[0]}">${conf[1]}</span></div>
  <div class="bignum gradtext">${fmt(p.total)}</div>
  <div class="muted" style="font-size:13px">Likely range ${fmt(lowSum)} to ${fmt(highSum)}${chg == null ? "" : chg === 0 ? " · same as last month" : ` · ${chg > 0 ? "▲" : "▼"} ${Math.abs(chg)}% vs last month`}</div>
  <div style="margin-top:12px">${rows}</div><div class="muted" style="font-size:12px;margin-top:6px">Faded bar = last month. Solid bar = forecast. Investments and savings aren't counted as spending.</div></div>
  <div class="card" style="margin-top:14px"><h3>How accurate has it been?</h3>
  <div class="grid g3" style="gap:10px;margin:8px 0"><div><div class="muted" style="font-size:12px">Average miss</div><b style="font-size:21px">${p.mape.toFixed(0)}%</b></div><div><div class="muted" style="font-size:12px">Within 20%</div><b style="font-size:21px">${p.within20} of ${p.backtestCount}</b><div class="muted" style="font-size:11.5px">past months</div></div><div><div class="muted" style="font-size:12px">Method used</div><b style="font-size:14px">${esc(PRED_LABELS[p.model])}</b></div></div>
  ${compareBars(bt)}
  <div class="muted" style="font-size:12.5px;margin-top:4px"><span class="dotkey" style="background:#a78bfa"></span> actual <span class="dotkey" style="background:transparent;border:1.6px dashed #8b5cf6;margin-left:8px"></span> predicted (using only earlier months) <span class="dotkey" style="background:rgba(6,182,212,.3);border:1.6px dashed #06b6d4;margin-left:8px"></span> next month</div>
  <details style="margin-top:12px"><summary class="muted" style="cursor:pointer;font-size:13.5px">How does it work?</summary>
  <p class="muted" style="font-size:13px">For each category I add up spending per <b>complete</b> month. I try four simple methods and replay history: "if I'd only known the months before this one, what would I have guessed?" The method with the smallest error on total spending is used for the forecast, and each category's own past error gives its likely range. This is called walk-forward backtesting.</p>
  <table class="mtab"><tr><th>Method</th><th>Average miss</th></tr>${p.models.map((m, i) => `<tr class="${i === 0 ? "best" : ""}"><td>${esc(m.label)}${i === 0 ? " ✓" : ""}</td><td>${m.mape.toFixed(0)}%</td></tr>`).join("")}</table>
  <p class="muted" style="font-size:12px">With only a few months of data these numbers are rough. They get better as you keep logging.</p></details></div>`;
}

INS_VIEWS.forecast = { label: "Forecast", order: 3, render: () => cashCard() + predictorCards() };
