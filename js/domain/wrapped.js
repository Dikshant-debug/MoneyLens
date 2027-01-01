"use strict";
/* "Month wrapped": the numbers behind the story. Pure: reads `state`, touches no DOM. */
const WK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function monthWrapped(m = monthOf(today())) {
  const s = summarize(m);
  const exp = s.tx.filter(t => t.type === "expense" && !catInfo(t.category).saving);
  if (s.tx.length < 5 || !exp.length) return null;
  const days = Math.max(1, elapsed(m) || daysIn(m));
  const prev = summarize(addMonth(m, -1));
  const cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
  const [topCat, topAmt] = cats[0];
  const big = exp.reduce((a, t) => (t.amount > a.amount ? t : a), exp[0]);
  let busy = 0;
  s.daily.forEach((v, i) => {
    if (v > s.daily[busy]) busy = i;
  });
  const byWk = Array(7).fill(0);
  for (const t of exp) byWk[parseISO(t.date).getDay()] += t.amount;
  const wkTop = byWk.indexOf(Math.max(...byWk));
  const weekend = byWk[0] + byWk[6];
  const noSpend = s.daily.slice(0, days).filter(v => v === 0).length;
  const imp = exp.filter(t => t.tag === "impulse");
  const impAmt = imp.reduce((a, t) => a + t.amount, 0);
  const freq = {};
  for (const t of exp) {
    const k = noteKey(t.note);
    if (k.length >= 3)
      ((freq[k] = freq[k] || { n: 0, amt: 0, name: t.note.replace(/\s*\(.*?\)\s*/g, " ").trim() }),
        freq[k].n++,
        (freq[k].amt += t.amount));
  }
  const fav = Object.values(freq)
    .filter(x => x.n >= 3)
    .sort((a, b) => b.n - a.n)[0];
  const kept = s.income ? s.income - s.spent : null;
  const savedPct = s.income > 0 ? Math.round(((s.income - s.spent) / s.income) * 100) : null;
  const vsPrev = prev.spent > 0 ? Math.round(((s.spent - prev.spent) / prev.spent) * 100) : null;
  let who;
  if (savedPct !== null && savedPct >= 30)
    who = ["🐿️", "The Saver", "You kept a big slice of what you earned."];
  else if (weekend / s.spent >= 0.45)
    who = ["🎉", "Weekend Warrior", "Most of your spending happens on Saturday and Sunday."];
  else if (impAmt / s.spent >= 0.25)
    who = ["⚡", "The Spontaneous One", "A quarter of your spending was an impulse."];
  else if (topCat === "Food & Dining" && topAmt / s.spent >= 0.35)
    who = ["🍜", "The Foodie", "Food is where your money goes, and that's a fair choice."];
  else if (noSpend >= 6) who = ["🥷", "No-Spend Ninja", "Plenty of days where you didn't spend a rupee."];
  else who = ["⚖️", "The Balanced One", "Nothing runs away with your budget."];
  return {
    month: m,
    entries: s.tx.length,
    loggedDays: new Set(s.tx.map(t => t.date)).size,
    spent: s.spent,
    income: s.income,
    invested: s.invested,
    kept,
    savedPct,
    vsPrev,
    topCat,
    topAmt,
    topShare: Math.round((topAmt / s.spent) * 100),
    runners: cats.slice(1, 4).map(([name, amt]) => ({ name, amt })),
    big,
    busyDate: `${m}-${String(busy + 1).padStart(2, "0")}`,
    busyAmt: s.daily[busy],
    wkTop: WK[wkTop],
    weekendPct: Math.round((weekend / s.spent) * 100),
    noSpend,
    daysCounted: days,
    impAmt,
    impCount: imp.length,
    fav: fav ? { name: fav.name, n: fav.n, amt: fav.amt } : null,
    who: { emoji: who[0], name: who[1], line: who[2] },
  };
}
