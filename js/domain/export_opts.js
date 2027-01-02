"use strict";
/* Export choices: date ranges, which accounts, and the filtered list of transactions. Pure. */
const EXPORT_RANGES = {
  month: "This month",
  last: "Last month",
  q3: "Last 3 months",
  fy: "This financial year (Apr to Mar)",
  year: "This year",
  all: "All time",
  custom: "Custom dates",
};
function exportRange(key, now = today(), custom = {}) {
  const m = monthOf(now),
    y = +now.slice(0, 4);
  switch (key) {
    case "month":
      return { from: `${m}-01`, to: endOfMonth(m), label: monthLabel(m) };
    case "last": {
      const p = addMonth(m, -1);
      return { from: `${p}-01`, to: endOfMonth(p), label: monthLabel(p) };
    }
    case "q3": {
      const p = addMonth(m, -2);
      return { from: `${p}-01`, to: endOfMonth(m), label: `${monthLabel(p)} to ${monthLabel(m)}` };
    }
    case "fy": {
      const sy = +now.slice(5, 7) >= 4 ? y : y - 1;
      return {
        from: `${sy}-04-01`,
        to: `${sy + 1}-03-31`,
        label: `Financial year ${sy}-${String(sy + 1).slice(2)}`,
      };
    }
    case "year":
      return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
    case "custom": {
      let from = custom.from || "",
        to = custom.to || "";
      if (from && to && from > to) [from, to] = [to, from];
      return { from, to, label: `${from || "start"} to ${to || "today"}` };
    }
    default:
      return { from: "", to: "", label: "All time" };
  }
}
/* Transactions inside the range and on the chosen accounts (no accounts chosen = all), oldest first. */
function exportTx(opts = {}) {
  const accts = opts.accounts || [];
  return state.tx
    .filter(
      t =>
        (!opts.from || t.date >= opts.from) &&
        (!opts.to || t.date <= opts.to) &&
        (!accts.length || accts.includes(t.account))
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}
function exportCsv(opts = {}) {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return (
    "Date,Type,Amount,Category,Account,Note,Tag\n" +
    exportTx(opts)
      .map(t =>
        [t.date, t.type, (t.amount / 100).toFixed(2), t.category, t.account, t.note || "", t.tag || ""]
          .map(q)
          .join(",")
      )
      .join("\n")
  );
}
