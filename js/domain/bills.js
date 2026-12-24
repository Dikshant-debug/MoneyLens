"use strict";
/* Upcoming bills = recurring templates + one-off bills.
   Templates with manual:true are bills you confirm ("Paid"); other templates auto-log on their day. */
const pad2 = pad;

function occurrenceDate(tpl, m) {
  return `${m}-${pad2(Math.min(tpl.day, daysIn(m)))}`;
}
const tplPaid = (tpl, m) => state.tx.some(t => t.recurId === tpl.id && t.recurMonth === m);

/* Everything due between today-overdueDays and today+days, soonest first. */
function upcomingBills(days = 30, from = today()) {
  const to = addDays(from, days),
    items = [];
  const fromM = monthOf(addDays(from, -31)),
    toM = monthOf(to);
  for (const tpl of state.recurring) {
    if (tpl.type !== "expense") continue;
    for (let m = fromM; m <= toM; m = addMonth(m, 1)) {
      if (m < tpl.start) continue;
      const date = occurrenceDate(tpl, m);
      if (tplPaid(tpl, m)) continue;
      if (tpl.manual ? date > to : date <= from || date > to) continue; // auto templates only matter in the future
      if (tpl.manual && date < addDays(from, -31)) continue;
      items.push({
        key: `t:${tpl.id}:${m}`,
        kind: "recurring",
        tplId: tpl.id,
        month: m,
        name: tpl.note || tpl.category,
        amount: tpl.amount,
        date,
        manual: !!tpl.manual,
        category: tpl.category,
        account: tpl.account,
      });
    }
  }
  for (const b of state.bills)
    if (!b.paid && b.due <= to)
      items.push({
        key: `b:${b.id}`,
        kind: "bill",
        billId: b.id,
        name: b.name,
        amount: b.amount,
        date: b.due,
        manual: true,
        category: b.category,
        account: b.account,
      });
  return items
    .map(i => ({ ...i, overdue: i.date < from, inDays: daysBetween(from, i.date) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
/* Known money still to leave this month (used to lower "safe to spend today"). Excludes savings. */
function upcomingThisMonth(now = today()) {
  const end = endOfMonth(monthOf(now));
  return sum(
    upcomingBills(daysBetween(now, end), now).filter(i => !catInfo(i.category).saving && i.date <= end),
    i => i.amount
  );
}
function payBill(item, account) {
  const acc = account || item.account || state.lastAccount || state.accounts[0];
  if (item.kind === "recurring")
    return addTx({
      date: today(),
      type: "expense",
      amount: item.amount,
      category: item.category,
      account: acc,
      note: item.name,
      recurId: item.tplId,
      recurMonth: item.month,
    });
  const tx = addTx({
    date: today(),
    type: "expense",
    amount: item.amount,
    category: item.category,
    account: acc,
    note: item.name,
  });
  updateEntity("bills", item.billId, { paid: true, paidTx: tx.id });
  return tx;
}
