"use strict";
/* Unusual-spend alerts: a recent expense far above what you normally pay for that same thing,
   a possible double entry, or a day that is far above your usual day. Pure functions over `state`.
   Each alert: {id, level, icon, text, txId?, ratio} and is shown on Home with an Open button. */
const UNUSUAL_LOOKBACK_DAYS = 3;
const UNUSUAL_HISTORY_DAYS = 120;
const UNUSUAL_SKIP_CATS = new Set(["Investments", "Rent"]);
const noteKey = n =>
  String(n || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(w => w.length > 2)
    .slice(0, 1)
    .join(" ");
const quantile = (arr, q) => {
  const s = [...arr].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};
const times = x => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + "×";

function unusualSpends(now = today()) {
  const out = [];
  const exp = state.tx.filter(
    t => t.type === "expense" && !t.recurId && !UNUSUAL_SKIP_CATS.has(t.category) && t.amount > 0
  );
  const recent = exp.filter(t => {
    const d = daysBetween(t.date, now);
    return d >= 0 && d < UNUSUAL_LOOKBACK_DAYS;
  });
  const flagged = new Set();
  for (const t of recent) {
    const hist = exp.filter(
      x =>
        x.id !== t.id &&
        daysBetween(x.date, t.date) >= 0 &&
        daysBetween(x.date, t.date) <= UNUSUAL_HISTORY_DAYS
    );
    const key = noteKey(t.note);
    const same = key.length >= 3 ? hist.filter(x => noteKey(x.note) === key) : [];
    if (same.length >= 3) {
      const med = median(same.map(x => x.amount));
      if (t.amount >= 2.5 * med && t.amount - med >= 30000) {
        out.push({
          id: `unusual:${t.id}`,
          level: "warn",
          icon: "🔍",
          text: `${t.note.replace(/\s*\(.*?\)\s*/g, " ").trim() || t.category} ${fmt(t.amount)} is ${times(t.amount / med)} what you usually pay (${fmt(med)}).`,
          txId: t.id,
          ratio: t.amount / med,
        });
        flagged.add(t.id);
        continue;
      }
    }
    const cat = hist.filter(x => x.category === t.category);
    if (cat.length >= 6) {
      const med = median(cat.map(x => x.amount)),
        p90 = quantile(
          cat.map(x => x.amount),
          0.9
        );
      if (t.amount >= 100000 && t.amount >= 3 * med && t.amount >= 1.4 * p90) {
        out.push({
          id: `unusual:${t.id}`,
          level: "warn",
          icon: "🔍",
          text: `${t.category} ${fmt(t.amount)} is ${times(t.amount / med)} your usual ${t.category.toLowerCase()} spend (${fmt(med)}).`,
          txId: t.id,
          ratio: t.amount / med,
        });
        flagged.add(t.id);
      }
    }
  }
  // the same amount, note and account added twice on one day
  const seen = {};
  for (const t of recent) {
    if (t.amount < 10000) continue;
    const k = [t.date, t.amount, t.account, noteKey(t.note) || t.category].join("|");
    if (seen[k] && !flagged.has(t.id) && !flagged.has(seen[k].id)) {
      out.push({
        id: `dup:${t.id}`,
        level: "info",
        icon: "👯",
        text: `${fmt(t.amount)} ${t.note ? "“" + t.note.replace(/\s*\(.*?\)\s*/g, " ").trim() + "” " : ""}was added twice on ${dayLabel(t.date)}. Double entry?`,
        txId: t.id,
        ratio: 1.5,
      });
    }
    seen[k] = t;
  }
  // a whole day far above a normal day
  const usual = usualDailySpend(now);
  const today_ = exp.filter(t => t.date === now).reduce((a, t) => a + t.amount, 0);
  if (usual > 0 && today_ >= 3 * usual && today_ >= 150000)
    out.push({
      id: `day:${now}`,
      level: "info",
      icon: "📊",
      text: `You've spent ${fmt(today_)} today, ${times(today_ / usual)} a normal day (${fmt(usual)}).`,
      ratio: today_ / usual,
    });
  return out.sort((a, b) => b.ratio - a.ratio).slice(0, 3);
}
