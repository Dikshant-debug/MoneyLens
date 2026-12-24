"use strict";
/* Next-month spending forecast, per category, with a walk-forward backtest.
   Models (all simple on purpose, so each can be explained in one line):
     naive  = last complete month
     mean3  = average of the last 3 complete months
     ewma   = exponentially weighted average (alpha 0.5): recent months count more
     trend  = least-squares line through the last 6 months, one step ahead (never below 0)
   Backtest: for every complete month with history behind it, predict it using only earlier months and
   compare to what actually happened. The model with the lowest error on total spending is the one used
   (a category's own interval uses its own past error). Only complete months are used: the current month
   is still in progress, so it would drag the forecast down. */
const PRED_MODELS = {
  naive: h => h.at(-1),
  mean3: h => mean(h.slice(-3)),
  ewma: h => h.reduce((acc, v, i) => (i === 0 ? v : 0.5 * v + 0.5 * acc)),
  trend: h => {
    const w = h.slice(-6),
      n = w.length;
    if (n < 3) return mean(w);
    const mx = (n - 1) / 2,
      my = mean(w);
    let num = 0,
      den = 0;
    w.forEach((y, i) => {
      num += (i - mx) * (y - my);
      den += (i - mx) ** 2;
    });
    return Math.max(0, my + (num / den) * (n - mx));
  },
};
const PRED_LABELS = {
  naive: "Same as last month",
  mean3: "3-month average",
  ewma: "Weighted average (recent months count more)",
  trend: "Trend line",
};
function mean(a) {
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
}

/* Spending per category for each complete month: {months:["2026-09",...], cats:{name:[...]}} */
function monthlyCategorySeries(now = today()) {
  const cur = monthOf(now),
    spends = state.tx.filter(t => isSpend(t) && monthOf(t.date) < cur);
  if (!spends.length) return { months: [], cats: {} };
  const first = spends.map(t => monthOf(t.date)).sort()[0],
    months = [];
  for (let m = first; m < cur; m = addMonth(m, 1)) months.push(m);
  const cats = {};
  for (const t of spends) {
    const i = months.indexOf(monthOf(t.date));
    (cats[t.category] ||= Array(months.length).fill(0))[i] += t.amount;
  }
  return { months, cats };
}

function predictNextMonth(now = today()) {
  const { months, cats } = monthlyCategorySeries(now),
    next = addMonth(monthOf(now), 1),
    names = Object.keys(cats);
  const out = {
    next,
    months,
    enough: months.length >= 2,
    confidence: months.length >= 6 ? "good" : months.length >= 4 ? "fair" : "low",
    model: "ewma",
    models: [],
    perCat: [],
    total: 0,
    backtest: [],
    mape: null,
    within20: null,
  };
  if (months.length < 2) return out;

  // walk-forward backtest at total level, for every model
  const totals = months.map((_, i) => names.reduce((a, c) => a + cats[c][i], 0));
  const test = {};
  for (const k of Object.keys(PRED_MODELS)) {
    const rows = [];
    for (let i = 1; i < months.length; i++) {
      const pred = names.reduce((a, c) => a + Math.max(0, PRED_MODELS[k](cats[c].slice(0, i))), 0);
      rows.push({ month: months[i], actual: totals[i], predicted: Math.round(pred) });
    }
    const err = rows.map(r => (r.actual ? Math.abs(r.predicted - r.actual) / r.actual : 0));
    test[k] = { rows, mape: mean(err) * 100, within20: err.filter(e => e <= 0.2).length };
  }
  out.models = Object.entries(test)
    .map(([k, v]) => ({ key: k, label: PRED_LABELS[k], mape: v.mape }))
    .sort((a, b) => a.mape - b.mape);
  out.model = out.models[0].key;
  out.backtest = test[out.model].rows;
  out.mape = test[out.model].mape;
  out.within20 = test[out.model].within20;
  out.backtestCount = out.backtest.length;

  const f = PRED_MODELS[out.model];
  out.perCat = names
    .map(c => {
      const h = cats[c];
      const errs = [];
      for (let i = 1; i < h.length; i++) errs.push(Math.abs(f(h.slice(0, i)) - h[i]));
      const fc = Math.max(0, Math.round(f(h))),
        band = Math.round(mean(errs));
      return {
        category: c,
        forecast: fc,
        low: Math.max(0, fc - band),
        high: fc + band,
        last: h.at(-1),
        history: h,
      };
    })
    .filter(r => r.forecast > 0 || r.last > 0)
    .sort((a, b) => b.forecast - a.forecast);
  out.total = out.perCat.reduce((a, r) => a + r.forecast, 0);
  return out;
}
