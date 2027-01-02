"use strict";
/* Account balances & net worth.
   balance(account) = opening balance + income - expenses logged against that account.
   Money put into savings categories (Investments, Goal savings) leaves an account but is still
   wealth, so net worth adds "invested" back (at cost, not market value). */
const isCardAccount = name => /card/i.test(name);

function accountFlow(name, upto) {
  let v = 0;
  for (const t of state.tx) {
    if (t.account !== name || (upto && t.date > upto)) continue;
    v += t.type === "income" ? t.amount : -t.amount;
  }
  v += owedFlow(name, upto);
  return v;
}
/* Money lent/borrowed that you tied to an account moves that account's balance:
   lending takes money out on its date, settling puts it back; borrowing is the mirror image. */
function owedFlow(name, upto) {
  let v = 0;
  for (const o of state.owed) {
    const sign = o.dir === "lent" ? -1 : 1;
    if (o.account === name && (!upto || o.date <= upto)) v += sign * o.amount;
    for (const p of owedPayments(o)) {
      if ((p.account || "") === name && (!upto || p.date <= upto)) v -= sign * p.amount;
    }
  }
  return v;
}
const accountBalance = (name, upto) => (state.opening[name] || 0) + accountFlow(name, upto);
/* An account counts toward balances/net worth only once you've told MoneyLens what it holds. */
const isTracked = name => state.opening[name] !== undefined;
const balances = upto =>
  state.accounts
    .filter(isTracked)
    .map(name => ({ name, balance: accountBalance(name, upto), card: isCardAccount(name) }));

/* User says "this account holds X right now": store the opening balance that makes it true. */
function setAccountBalance(name, amount) {
  state.opening[name] = amount - accountFlow(name);
}

const investedTotal = upto =>
  sum(
    state.tx.filter(t => t.type === "expense" && catInfo(t.category).saving && (!upto || t.date <= upto)),
    t => t.amount
  );

function netWorth(upto) {
  const accounts = sum(balances(upto), b => b.balance);
  const invested = investedTotal(upto);
  const o = owedTotals();
  return {
    accounts,
    invested,
    lent: o.lent,
    borrowed: o.borrowed,
    total: accounts + invested + o.lent - o.borrowed,
  };
}
/* Month-end net worth for the last n months (current month uses today). */
function netWorthSeries(endMonth, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const m = addMonth(endMonth, i - (n - 1));
    const upto = m === monthOf(today()) ? today() : endOfMonth(m);
    const accounts = sum(balances(upto), b => b.balance);
    return { month: m, value: accounts + investedTotal(upto) };
  });
}

/* Rename an account everywhere it is used. Returns an error string or "". */
function renameAccount(oldName, rawNew) {
  const nu = String(rawNew || "").trim();
  if (!nu) return "Type a name";
  if (nu === oldName) return "";
  if (state.accounts.some(a => String(a).toLowerCase() === nu.toLowerCase()))
    return "You already have an account with that name";
  state.accounts = state.accounts.map(a => (a === oldName ? nu : a));
  if (state.opening[oldName] !== undefined) {
    state.opening[nu] = state.opening[oldName];
    delete state.opening[oldName];
  }
  state.tx.filter(t => t.account === oldName).forEach(t => updateTx(t.id, { account: nu }));
  state.bills.filter(b => b.account === oldName).forEach(b => updateEntity("bills", b.id, { account: nu }));
  for (const o of state.owed) {
    const hasPay = (o.payments || []).some(p => p.account === oldName);
    if (o.account === oldName || hasPay)
      updateEntity("owed", o.id, {
        account: o.account === oldName ? nu : o.account,
        payments: (o.payments || []).map(p => (p.account === oldName ? { ...p, account: nu } : p)),
      });
  }
  state.recurring.forEach(r => r.account === oldName && (r.account = nu));
  state.templates.forEach(t => t.account === oldName && ((t.account = nu), (t.updatedAt = Date.now())));
  if (state.lastAccount === oldName) state.lastAccount = nu;
  return "";
}
/* How many records use an account (for the delete guard). */
const accountUses = name =>
  state.tx.filter(t => t.account === name).length +
  state.bills.filter(b => b.account === name).length +
  state.owed.filter(o => o.account === name || (o.payments || []).some(p => p.account === name)).length;
