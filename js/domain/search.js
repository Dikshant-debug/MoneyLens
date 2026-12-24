"use strict";
/* Search across transactions, goals, bills, money owed, shortcuts. Every word you type must match
   (in any order). Numbers match amounts: "450" finds ₹450 and ₹1,450. Dates match "dec", "2026-12-04", "mon". */
const SEARCH_CAP = 12;
function searchAll(q, cap = SEARCH_CAP) {
  const words = String(q || "")
    .toLowerCase()
    .replace(/[₹,]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const res = { tx: [], goals: [], bills: [], owed: [], templates: [], total: 0, words };
  if (!words.length) return res;
  const rs = p => String(Math.round(p) / 100); // paise -> rupee string without trailing zeros
  const hit = hay => words.every(w => hay.includes(w));
  const day = d =>
    `${d} ${shortMonth(monthOf(d)).toLowerCase()} ${monthLabel(monthOf(d)).toLowerCase()} ${WD[weekday(d)].toLowerCase()}`;
  const take = (list, f, key) => {
    const m = list.filter(f);
    res.total += m.length;
    res[key] = m.slice(0, cap);
    res[key + "Count"] = m.length;
  };
  take(
    [...state.tx].sort((a, b) => b.date.localeCompare(a.date)),
    t =>
      hit(
        `${t.note || ""} ${t.category} ${t.account} ${t.type} ${t.tag || ""} ${rs(t.amount)} ${day(t.date)}`.toLowerCase()
      ),
    "tx"
  );
  take(state.goals, g => hit(`${g.name} goal ${rs(g.target)} ${g.deadline || ""}`.toLowerCase()), "goals");
  const bills = [
    ...state.bills.map(b => ({
      kind: "bill",
      id: b.id,
      name: b.name,
      amount: b.amount,
      date: b.due,
      category: b.category,
      paid: b.paid,
    })),
    ...state.recurring
      .filter(r => r.manual)
      .map(r => ({
        kind: "recurring",
        id: r.id,
        name: r.note || r.category,
        amount: r.amount,
        date: null,
        day: r.day,
        category: r.category,
      })),
  ];
  take(
    bills,
    b => hit(`${b.name} ${b.category} bill ${rs(b.amount)} ${b.date || ""}`.toLowerCase()),
    "bills"
  );
  take(
    state.owed,
    o => hit(`${o.person} ${o.note || ""} ${o.dir} ${rs(o.amount)} owed`.toLowerCase()),
    "owed"
  );
  take(
    state.templates,
    t => hit(`${t.label} ${t.category} shortcut ${rs(t.amount)}`.toLowerCase()),
    "templates"
  );
  return res;
}
