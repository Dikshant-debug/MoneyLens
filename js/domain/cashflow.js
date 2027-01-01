"use strict";
/* 30-day cash forecast for the accounts you track (credit cards excluded: their bill shows up as a
   bill). Balance(day) = today's balance - expected spending that day + known income - known bills.
   Expected spending is learned from up to 12 weeks of history (as much as you have, at least 2 weeks),
   with recent weeks counting more and one-off big days capped so a laptop doesn't make every future day
   look expensive. A weekday pattern (weekends cost more?) is used only if, replayed on your last 4
   weeks, it guessed daily spending better than a flat average. */
const CASH_MAX_DAYS = 84;
function dailySpendMap(from, to) {
  const byDay = {};
  for (const t of state.tx)
    if (isDiscretionary(t) && t.date >= from && t.date < to) byDay[t.date] = (byDay[t.date] || 0) + t.amount;
  return byDay;
}
/* Fit on the complete days before `asOf`: {level, factors[7], days}. Pure given state. */
function spendProfile(asOf = today(), maxDays = CASH_MAX_DAYS) {
  const first = state.tx
    .filter(isDiscretionary)
    .map(t => t.date)
    .sort()[0];
  if (!first) return { level: 0, factors: Array(7).fill(1), days: 0 };
  const age = Math.max(1, Math.round((parseISO(asOf) - parseISO(first)) / 864e5)),
    days = Math.min(maxDays, Math.max(14, age)),
    from = addDays(asOf, -days),
    byDay = dailySpendMap(from, asOf),
    dates = Array.from({ length: days }, (_, i) => addDays(from, i)),
    vals = dates.map(d => byDay[d] || 0),
    nz = vals.filter(v => v > 0).sort((x, y) => x - y);
  if (!nz.length) return { level: 0, factors: Array(7).fill(1), days };
  const cap = nz[Math.floor(nz.length / 2)] * 3,
    dow = dates.map(d => parseISO(d).getDay()),
    // a weekday's own habit (big Saturdays) isn't a one-off: it may raise its cap to 3x its own median
    dayCap = Array.from({ length: 7 }, (_, k) => {
      const mine = vals.filter((v, i) => dow[i] === k && v > 0);
      return mine.length >= 3 ? Math.max(cap, median(mine) * 3) : cap;
    }),
    w = dates.map((_, i) => Math.pow(0.5, (days - 1 - i) / 42)), // half-life of 6 weeks
    cv = vals.map((v, i) => Math.min(v, dayCap[dow[i]])),
    wl = sum(cv.map((v, i) => v * w[i])) / sum(w);
  const factors = [];
  for (let k = 0; k < 7; k++) {
    const idx = dow.map((x, i) => (x === k ? i : -1)).filter(i => i >= 0),
      n = idx.length;
    const m = n ? sum(idx, i => cv[i] * w[i]) / sum(idx, i => w[i]) : wl,
      raw = wl > 0 ? m / wl : 1;
    factors.push(Math.round((1 + (raw - 1) * (n / (n + 3))) * 1e4) / 1e4); // shrink toward 1 when few weeks
  }
  return { level: Math.round(wl), factors, days };
}
const dayExpected = (prof, date, weekday) =>
  Math.round(prof.level * (weekday ? prof.factors[parseISO(date).getDay()] : 1));
/* Replay the last 4 weeks: fit before each week, guess each day, compare. Lower daily error wins. */
function cashModelCheck(now = today()) {
  const eFlat = [],
    eDow = [];
  for (let wk = 1; wk <= 4; wk++) {
    const start = addDays(now, -7 * wk),
      prof = spendProfile(start);
    if (!prof.level || prof.days < 28) continue;
    const real = dailySpendMap(start, addDays(start, 7));
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i),
        actual = real[d] || 0;
      eFlat.push(Math.abs(dayExpected(prof, d, false) - actual));
      eDow.push(Math.abs(dayExpected(prof, d, true) - actual));
    }
  }
  const n = eFlat.length;
  return {
    n,
    flat: n ? mean(eFlat) : null,
    weekday: n ? mean(eDow) : null,
    useWeekday: n >= 14 && mean(eDow) < mean(eFlat),
  };
}
function usualDailySpend(now = today(), days = CASH_MAX_DAYS) {
  return spendProfile(now, days).level;
}

function cashForecast(days = 30, now = today()) {
  const accts = balances().filter(b => !b.card),
    start = accts.reduce((a, b) => a + b.balance, 0),
    prof = spendProfile(now),
    chk = cashModelCheck(now),
    daily = prof.level;
  const out = {
    tracked: accts.length > 0,
    start,
    daily,
    series: [],
    min: null,
    shortfall: null,
    low: null,
    end: start,
    events: [],
    learnedDays: prof.days,
    weekday: chk.useWeekday ? prof.factors : null,
    check: chk,
  };
  if (!out.tracked) return out;

  const ev = {}; // date -> [{name, amount (+in / -out)}]
  const push = (date, name, amount) => (ev[date] ||= []).push({ name, amount });
  for (const b of upcomingBills(days, now)) push(b.overdue ? now : b.date, b.name, -b.amount);
  // monthly income/expense templates that haven't posted yet in the window
  for (const r of state.recurring) {
    if (r.type !== "income") continue;
    for (let m = monthOf(now); m <= monthOf(addDays(now, days)); m = addMonth(m, 1)) {
      const d = occurrenceDate(r, m);
      if (m < r.start || d <= now || d > addDays(now, days) || tplPaid(r, m)) continue;
      push(d, r.note || r.category, r.amount);
    }
  }
  const buffer = daily * 5; // "running low" = under about five days of normal spending
  let bal = start;
  for (let i = 0; i <= days; i++) {
    const date = addDays(now, i),
      list = ev[date] || [];
    if (i > 0) bal -= dayExpected(prof, date, chk.useWeekday);
    for (const e of list) bal += e.amount;
    out.series.push({ date, balance: Math.round(bal), events: list });
    if (list.length) out.events.push(...list.map(e => ({ ...e, date })));
    if (!out.min || bal < out.min.balance) out.min = { date, balance: Math.round(bal) };
    if (!out.shortfall && bal < 0) out.shortfall = { date, balance: Math.round(bal) };
    if (!out.low && bal < buffer) out.low = { date, balance: Math.round(bal) };
  }
  out.end = out.series.at(-1).balance;
  out.buffer = buffer;
  return out;
}
