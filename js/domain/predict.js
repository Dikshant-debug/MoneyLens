"use strict";
/* Next-month spending forecast, per category, with a walk-forward backtest. It uses your WHOLE history.
   Models (each explainable in one line; listed in order of preference when two tie):
     blend    = average of ewma, damped-trend and median3: steadier than any one of them
     ewma     = exponentially weighted average (alpha 0.5) over all months: recent months count more
     median3  = median of the last 3 months: ignores one freak month (a laptop, a trip)
     mean3    = average of the last 3 complete months
     holt     = Holt damped trend over all months: follows a rise or fall but flattens out
     seasonal = same month last year (smoothed with its neighbours), scaled by how this year is running (needs 15+ months)
     trend    = least-squares line through the last 6 months, one step ahead (never below 0)
     naive    = last complete month
   Backtest: for every complete month with history behind it, predict it using only earlier months and
   compare to what actually happened. With 3+ test months the model with the lowest error on total
   spending is used; with fewer, the steady blend is used (picking a "winner" from 1-2 tests is luck).
   A category's likely range comes from its own past error. Only complete months are used: the current
   month is still in progress, so it would drag the forecast down. */
const PRED_MODELS = {
  blend: h => mean([PRED_MODELS.ewma(h), PRED_MODELS.holt(h), PRED_MODELS.median3(h)]),
  ewma: h => h.reduce((acc, v, i) => (i === 0 ? v : 0.5 * v + 0.5 * acc)),
  median3: h => median(h.slice(-3)),
  mean3: h => mean(h.slice(-3)),
  holt: h => {
    if (h.length < 3) return mean(h);
    const a = 0.5,
      b = 0.3,
      phi = 0.9;
    let level = h[0],
      trend = h[1] - h[0];
    for (let i = 1; i < h.length; i++) {
      const prev = level;
      level = a * h[i] + (1 - a) * (prev + phi * trend);
      trend = b * (level - prev) + (1 - b) * phi * trend;
    }
    return Math.max(0, level + phi * trend);
  },
  seasonal: h => {
    const n = h.length;
    if (n < 15) return PRED_MODELS.mean3(h);
    const lastYear = mean(h.slice(n - 15, n - 12)),
      now = mean(h.slice(-3)),
      ratio = lastYear > 0 ? Math.min(2, Math.max(0.5, now / lastYear)) : 1;
    return (0.25 * h[n - 13] + 0.5 * h[n - 12] + 0.25 * h[n - 11]) * ratio;
  },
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
  naive: h => h.at(-1),
};
const PRED_LABELS = {
  blend: "Blend of three methods",
  ewma: "Weighted average (recent months count more)",
  median3: "Middle of the last 3 months",
  mean3: "3-month average",
  holt: "Damped trend",
  seasonal: "Same month last year",
  trend: "Trend line",
  naive: "Same as last month",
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
    model: "blend",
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
    .sort((a, b) => (Math.abs(a.mape - b.mape) < 1e-9 ? 0 : a.mape - b.mape));
  out.model = months.length - 1 >= 3 ? out.models[0].key : "blend";
  out.backtest = test[out.model].rows;
  out.mape = test[out.model].mape;
  out.within20 = test[out.model].within20;
  out.monthsUsed = months.length;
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

/* ---------- this month so far: where will it end? ---------- */
/* Spending through day `day` of each complete month, from all history. */
function spendThrough(month, day) {
  let a = 0;
  for (const t of state.tx)
    if (isSpend(t) && monthOf(t.date) === month && +t.date.slice(8) <= day) a += t.amount;
  return a;
}
/* Pure: blend "how fast you're spending" with "what a normal month looks like", leaning on the pace as
   the month goes on. share = the typical fraction of a month's spending that's done by this day. */
function projectMonth(spent, day, dim, share, modelForecast) {
  const pace = share > 0 ? spent / Math.min(1, Math.max(0.1, share)) : spent,
    w = Math.min(1, day / dim),
    mixed = modelForecast > 0 ? w * pace + (1 - w) * modelForecast : pace;
  return Math.max(spent, Math.round(mixed));
}
function monthPace(now = today()) {
  const cur = monthOf(now),
    day = +now.slice(8),
    dim = daysIn(cur),
    { months, cats } = monthlyCategorySeries(now),
    spent = spendThrough(cur, day);
  const out = {
    month: cur,
    day,
    dim,
    spent,
    enough: months.length >= 2,
    projected: spent,
    share: null,
    check: null,
  };
  if (!out.enough) return out;
  const p = predictNextMonth(now),
    names = Object.keys(cats),
    totals = months.map((_, i) => sum(names, c => cats[c][i])),
    shares = months
      .map((m, i) => (totals[i] ? spendThrough(m, day) / totals[i] : null))
      .filter(x => x != null);
  out.share = shares.length ? median(shares) : null;
  out.forecast = p.total;
  out.projected = out.share
    ? projectMonth(spent, day, dim, out.share, p.total)
    : Math.round((spent / day) * dim);
  // mid-month check: on each past month, project it from only its first `day` days and earlier months
  const f = PRED_MODELS[p.model],
    errMix = [],
    errLinear = [];
  for (let i = 3; i < months.length; i++) {
    const sh = months
      .slice(0, i)
      .map((m, k) => (totals[k] ? spendThrough(m, day) / totals[k] : null))
      .filter(x => x != null);
    if (!sh.length || !totals[i]) continue;
    const fc = sum(names, c => Math.max(0, f(cats[c].slice(0, i)))),
      sp = spendThrough(months[i], day),
      mix = projectMonth(sp, day, daysIn(months[i]), median(sh), fc),
      lin = (sp / day) * daysIn(months[i]);
    errMix.push(Math.abs(mix - totals[i]) / totals[i]);
    errLinear.push(Math.abs(lin - totals[i]) / totals[i]);
  }
  if (errMix.length >= 2)
    out.check = { n: errMix.length, mixMiss: mean(errMix) * 100, linearMiss: mean(errLinear) * 100 };
  return out;
}
