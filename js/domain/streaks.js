"use strict";
/* Streak helpers (pure). "Logging" = you recorded something yourself (auto-logged recurring bills don't count). */
const loggedDays = () => new Set(state.tx.filter(t => !t.recurId).map(t => t.date));

function loggingStreak(now = today()) {
  const days = loggedDays();
  let d = now,
    n = 0;
  if (!days.has(d)) d = addDays(d, -1); // today doesn't break the streak until it's over
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
function longestLoggingStreak(year) {
  const days = [...loggedDays()].filter(d => d.startsWith(year + "-")).sort();
  let best = 0,
    run = 0,
    prev = null;
  for (const d of days) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
const spendOnDay = d =>
  sum(
    state.tx.filter(t => t.date === d && isSpend(t) && !t.recurId),
    t => t.amount
  );

/* Consecutive days (ending yesterday, or today if still under) at or below the daily target. */
function underTargetStreak(now = today()) {
  const target = dailyTarget(monthOf(now));
  if (target == null || !state.tx.length) return 0;
  const first = state.tx.reduce((a, t) => (t.date < a ? t.date : a), now);
  let d = spendOnDay(now) <= target ? now : addDays(now, -1),
    n = 0;
  while (d >= first && spendOnDay(d) <= target) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
