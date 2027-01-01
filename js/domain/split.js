"use strict";
/* Split a bill you paid for with friends.
   You paid `total` from an account. Your own share becomes an expense; each friend's share becomes a
   "you lent" entry on the same account. The account falls by the full total, spending counts only your share, and net worth
   falls by just your share (the friends' shares are money owed to you). */

/* Work out who owes what, in paise. people = names of friends (not you).
   custom = { name: paise } for uneven splits (your share is whatever is left).
   Returns { me, shares:[{person,amount}] } or { error }. */
function planSplit({ total, people, includeMe = true, custom = null, percent = null }) {
  const names = [...new Set(people.map(p => String(p).trim()).filter(Boolean))];
  if (!(total > 0)) return { error: "Enter the total amount" };
  if (!names.length) return { error: "Add at least one friend" };
  if (percent) {
    /* percent = { name: 0-100 }; your share is whatever is left, like custom amounts. */
    const pcts = names.map(n => Number(percent[n]) || 0);
    if (pcts.some(x => x < 0)) return { error: "Percentages can't be negative" };
    if (pcts.reduce((a, b) => a + b, 0) > 100.0001) return { error: "Percentages add up to more than 100%" };
    const shares = names.map((person, i) => ({ person, amount: Math.round((total * pcts[i]) / 100) }));
    const owedSum = sum(shares, s => s.amount);
    if (owedSum > total) return { error: "Friends' shares add up to more than the total" };
    return { me: total - owedSum, shares: shares.filter(s => s.amount > 0) };
  }
  if (custom) {
    const shares = names.map(person => ({ person, amount: Math.round(custom[person] || 0) }));
    const owedSum = sum(shares, s => s.amount);
    if (shares.some(s => s.amount < 0)) return { error: "Amounts can't be negative" };
    if (owedSum > total) return { error: "Friends' shares add up to more than the total" };
    return { me: total - owedSum, shares: shares.filter(s => s.amount > 0) };
  }
  const heads = names.length + (includeMe ? 1 : 0);
  const each = Math.floor(total / heads);
  const shares = names.map(person => ({ person, amount: each }));
  const owedSum = each * names.length;
  return { me: includeMe ? total - owedSum : 0, shares: includeMe ? shares : spreadRemainder(shares, total) };
}
/* When you're not part of the split, friends cover everything: hand out the leftover paise one by one. */
function spreadRemainder(shares, total) {
  let rest = total - sum(shares, s => s.amount);
  for (let i = 0; rest > 0; i = (i + 1) % shares.length, rest--) shares[i].amount++;
  return shares;
}

/* Writes the expense + lent entries. Returns { tx, entries } or { error }. */
function createSplit({
  desc,
  total,
  date,
  account,
  category,
  people,
  includeMe = true,
  custom = null,
  percent = null,
  tag = "",
}) {
  const plan = planSplit({ total, people, includeMe, custom, percent });
  if (plan.error) return plan;
  const splitId = uid();
  const label = (desc || "Split bill").trim();
  const who = plan.shares.map(s => s.person.split(/\s+/)[0]).join(", ");
  const tx =
    plan.me > 0
      ? addTx({
          date,
          type: "expense",
          amount: plan.me,
          category,
          account,
          note: `${label} (your share, split with ${who})`,
          splitId,
          ...(tag ? { tag } : {}),
        })
      : null;
  const entries = plan.shares.map(s =>
    addEntity("owed", {
      person: canonicalPerson(s.person),
      amount: s.amount,
      dir: "lent",
      date,
      note: `${label} (split)`,
      account,
      settled: false,
      splitId,
    })
  );
  return { tx, entries, plan };
}

/* Undo a split: drops your expense and every lent entry made with it. */
function removeSplit(splitId) {
  for (const t of state.tx.filter(x => x.splitId === splitId)) removeTx(t.id);
  for (const o of state.owed.filter(x => x.splitId === splitId)) removeEntity("owed", o.id);
}
