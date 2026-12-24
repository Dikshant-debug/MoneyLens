"use strict";
/* Badges (permanent) and a weekly challenge (rotates). Pure checks; checkBadges() records
   newly unlocked ones in state.badges and returns them so the UI can celebrate. */
const lastCompletedMonth = () => addMonth(monthOf(today()), -1);

const BADGES = [
  {
    id: "first",
    icon: "🌱",
    name: "First step",
    desc: "Log your first transaction.",
    check: () => state.tx.length >= 1,
  },
  {
    id: "streak7",
    icon: "🔥",
    name: "Week on fire",
    desc: "Log something 7 days in a row.",
    check: () => loggingStreak() >= 7,
  },
  {
    id: "streak30",
    icon: "🚀",
    name: "Habit formed",
    desc: "Log something 30 days in a row.",
    check: () => loggingStreak() >= 30,
  },
  {
    id: "nospend",
    icon: "🧘",
    name: "No-spend day",
    desc: "Go a whole day without spending (bills excluded), after at least a week of tracking.",
    check: () => {
      if (!state.tx.length) return false;
      const first = state.tx.reduce((a, t) => (t.date < a ? t.date : a), today());
      for (let d = addDays(first, 7); d < today(); d = addDays(d, 1)) if (spendOnDay(d) === 0) return true;
      return false;
    },
  },
  {
    id: "under5",
    icon: "🎯",
    name: "Cool five",
    desc: "Stay under your daily target 5 days in a row.",
    check: () => underTargetStreak() >= 5,
  },
  {
    id: "budget",
    icon: "🛡️",
    name: "Budget keeper",
    desc: "Finish a month within your total budget.",
    check: () => {
      const tb = totalBudget(),
        s = summarize(lastCompletedMonth());
      return tb > 0 && s.tx.length > 0 && s.spent <= tb;
    },
  },
  {
    id: "saver20",
    icon: "💎",
    name: "20% saver",
    desc: "Save at least 20% of income in a completed month.",
    check: () => {
      const s = summarize(lastCompletedMonth());
      return s.income > 0 && (s.income - s.spent) / s.income >= 0.2;
    },
  },
  {
    id: "goal",
    icon: "🏁",
    name: "Goal getter",
    desc: "Create a savings goal.",
    check: () => state.goals.length >= 1,
  },
  {
    id: "goaldone",
    icon: "🏆",
    name: "Goal crusher",
    desc: "Complete a savings goal.",
    check: () => state.goals.some(g => goalStats(g).done),
  },
  {
    id: "sms5",
    icon: "📩",
    name: "SMS wizard",
    desc: "Add 5 transactions from pasted bank SMS.",
    check: () => (state.stats.sms || 0) >= 5,
  },
  {
    id: "tagger",
    icon: "🔍",
    name: "Self-aware",
    desc: "Tag 10 purchases as planned, needed or impulse.",
    check: () => state.tx.filter(t => t.tag).length >= 10,
  },
  {
    id: "green",
    icon: "🌿",
    name: "In the green",
    desc: "Set your balances and keep a positive net worth.",
    check: () => Object.keys(state.opening).length > 0 && netWorth().total > 0,
  },
  {
    id: "settled",
    icon: "🤝",
    name: "All square",
    desc: "Settle a loan or borrowed amount.",
    check: () => state.owed.some(o => o.settled),
  },
  {
    id: "cloud",
    icon: "☁️",
    name: "Cloud nine",
    desc: "Sync your data to the cloud.",
    check: () => !!state.stats.synced,
  },
];

/* ---- weekly challenges ---- */
const weekSpend = (from, to, f = () => true) =>
  sum(
    state.tx.filter(t => t.date >= from && t.date <= to && isSpend(t) && !t.recurId && f(t)),
    t => t.amount
  );

const CHALLENGES = [
  {
    id: "weekend",
    icon: "🧘",
    name: "No-spend weekend",
    desc: "Spend nothing on Saturday and Sunday (bills excluded).",
    progress(now, wk) {
      const sat = addDays(wk, 5),
        sun = addDays(wk, 6),
        used = weekSpend(sat, sun);
      if (now < sat) return { pct: 0, label: "Starts Saturday", done: false, failed: false };
      if (used > 0)
        return { pct: 0, label: `Broken: ${fmt(used)} spent this weekend`, done: false, failed: true };
      if (now > sun) return { pct: 100, label: "Done! Zero spend all weekend", done: true, failed: false };
      return { pct: now === sat ? 25 : 75, label: "So far so good", done: false, failed: false };
    },
  },
  {
    id: "under",
    icon: "🎯",
    name: "Under target, 5 days",
    desc: "Spend no more than your daily target on 5 days this week.",
    progress(now, wk) {
      const t = dailyTarget(monthOf(wk));
      if (t == null)
        return { pct: 0, label: "Set a budget to unlock this challenge", done: false, failed: false };
      let n = 0;
      for (let d = wk; d <= addDays(wk, 6) && d <= now; d = addDays(d, 1))
        if (spendOnDay(d) <= t && (d < now || state.tx.some(x => x.date === d))) n++;
      return {
        pct: Math.min(100, (n / 5) * 100),
        label: `${Math.min(n, 5)} of 5 days under ${fmt(t)}`,
        done: n >= 5,
        failed: false,
      };
    },
  },
  {
    id: "log",
    icon: "📝",
    name: "Log 5 days",
    desc: "Record something on at least 5 days this week.",
    progress(now, wk) {
      const days = loggedDays();
      let n = 0;
      for (let d = wk; d <= addDays(wk, 6); d = addDays(d, 1)) if (days.has(d)) n++;
      return {
        pct: Math.min(100, (n / 5) * 100),
        label: `${Math.min(n, 5)} of 5 days logged`,
        done: n >= 5,
        failed: false,
      };
    },
  },
  {
    id: "impulse",
    icon: "⚡",
    name: "Impulse diet",
    desc: "Keep impulse buys 30% below last week (₹500 limit if none).",
    progress(now, wk) {
      const lastWk = addDays(wk, -7),
        prev = weekSpend(lastWk, addDays(lastWk, 6), t => t.tag === "impulse"),
        cap = prev ? Math.round(prev * 0.7) : 50000,
        used = weekSpend(wk, addDays(wk, 6), t => t.tag === "impulse"),
        over = used > cap,
        over7 = now > addDays(wk, 6);
      return {
        pct: over ? 0 : Math.round(100 - (used / cap) * (over7 ? 0 : 60)),
        label: `${fmt(used)} of ${fmt(cap)} impulse limit`,
        done: over7 && !over,
        failed: over,
      };
    },
  },
];

function challengeFor(wk, now = today()) {
  const n = Math.floor(daysBetween("2024-01-01", wk) / 7),
    c = CHALLENGES[((n % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length];
  return {
    id: c.id,
    icon: c.icon,
    name: c.name,
    desc: c.desc,
    week: wk,
    key: `wk:${wk}:${c.id}`,
    ...c.progress(now, wk),
  };
}
const currentChallenge = (now = today()) => challengeFor(startOfWeek(now), now);
const challengesCompleted = () => Object.keys(state.badges).filter(k => k.startsWith("wk:")).length;

/* Records new unlocks in state.badges (caller saves + celebrates). */
function checkBadges(now = today()) {
  const fresh = [];
  for (const b of BADGES)
    if (!state.badges[b.id] && b.check()) {
      state.badges[b.id] = now;
      fresh.push({ icon: b.icon, name: b.name });
    }
  for (const wk of [startOfWeek(now), addDays(startOfWeek(now), -7)]) {
    const c = challengeFor(wk, now);
    if (c.done && !state.badges[c.key]) {
      state.badges[c.key] = now;
      fresh.push({ icon: c.icon, name: `Challenge: ${c.name}` });
    }
  }
  return fresh;
}
