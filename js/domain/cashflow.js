"use strict";
/* 30-day cash forecast for the accounts you track (credit cards excluded: their bill shows up as a
   bill). Balance(day) = today's balance - usual daily spending + known income - known bills.
   "Usual daily spending" = average of the last 28 days, with one-off big days capped so a laptop
   purchase doesn't make every future day look expensive. */
function usualDailySpend(now = today(), days = 28) {
  const from = addDays(now, -days), // the last `days` COMPLETE days: today is still in progress
    byDay = {};
  for (const t of state.tx)
    if (isDiscretionary(t) && t.date >= from && t.date < now) byDay[t.date] = (byDay[t.date] || 0) + t.amount;
  const vals = Array.from({ length: days }, (_, i) => byDay[addDays(from, i)] || 0);
  const nz = vals.filter(v => v > 0).sort((a, b) => a - b);
  if (!nz.length) return 0;
  const cap = nz[Math.floor(nz.length / 2)] * 3; // 3x the median active day
  return Math.round(vals.reduce((a, v) => a + Math.min(v, cap), 0) / days);
}

function cashForecast(days = 30, now = today()) {
  const accts = balances().filter(b => !b.card),
    start = accts.reduce((a, b) => a + b.balance, 0),
    daily = usualDailySpend(now);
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
    if (i > 0) bal -= daily;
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
