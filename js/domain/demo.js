"use strict";
function demoTx() {
  let a = 7;
  const rnd = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = arr => arr[Math.floor(rnd() * arr.length)],
    amt = (lo, hi) => Math.round((lo + rnd() * (hi - lo)) / 5) * 5 * 100;
  const out = [],
    t0 = today(),
    cur = monthOf(t0);
  const add = (date, type, amount, category, account, note) => {
    if (date <= t0) out.push({ id: uid(), date, type, amount, category, account, note, demo: true });
  };
  for (let mi = -3; mi <= 0; mi++) {
    const m = addMonth(cur, mi),
      dim = daysIn(m),
      last = m === cur ? +t0.slice(8) : dim,
      D = d => `${m}-${pad(d)}`;
    add(D(1), "income", 6200000, "Salary", "Bank", "Salary");
    add(D(3), "expense", 1800000, "Rent", "Bank", "Rent");
    add(D(8), "expense", 64900, "Subscriptions", "Credit Card", "Netflix");
    add(D(12), "expense", 11900, "Subscriptions", "Credit Card", "Spotify");
    add(D(15), "expense", 79900, "Bills & Utilities", "UPI", "Jio recharge");
    add(D(5), "expense", 500000, "Investments", "Bank", "Zerodha SIP");
    for (let d = 1; d <= last; d++) {
      const wk = weekday(D(d)),
        we = wk === 0 || wk === 6;
      if (rnd() < (we ? 0.9 : 0.6))
        add(
          D(d),
          "expense",
          amt(we ? 250 : 90, we ? 900 : 480),
          "Food & Dining",
          pick(["UPI", "UPI", "Credit Card"]),
          pick(["Swiggy dinner", "Zomato lunch", "Cafe coffee", "Dominos pizza", "Chai & snacks"])
        );
      if (rnd() < 0.5)
        add(
          D(d),
          "expense",
          amt(40, 420),
          "Transport",
          pick(["UPI", "Cash"]),
          pick(["Uber ride", "Metro recharge", "Petrol", "Rapido"])
        );
      if (rnd() < 0.18)
        add(D(d), "expense", amt(300, 1900), "Groceries", "UPI", pick(["Blinkit", "BigBasket", "DMart"]));
      if (rnd() < 0.07)
        add(
          D(d),
          "expense",
          amt(400, 4200),
          "Shopping",
          "Credit Card",
          pick(["Amazon order", "Myntra", "Flipkart"])
        );
      if (rnd() < 0.05) add(D(d), "expense", amt(250, 900), "Entertainment", "UPI", "BookMyShow movie");
      if (rnd() < 0.03) add(D(d), "expense", amt(150, 1400), "Health", "UPI", "Pharmacy");
    }
  }
  return out;
}
