"use strict";
/* Builds the Excel workbook (sheets, formulas, charts) from the saved data. Pure: reads `state`, no DOM. */
/* opts: { from, to, accounts: [] (empty = all), label } limits what goes into the workbook. */
function exportBook(now = today(), opts = {}) {
  const all = state.tx,
    pre = { bal: balances(now), nw: netWorth(now) };
  state.tx = exportTx(opts);
  try {
    return exportBookCore(now, opts, pre);
  } finally {
    state.tx = all;
  }
}
function exportBookCore(now, opts, pre) {
  const inRange = d => (!opts.from || d >= opts.from) && (!opts.to || d <= opts.to);
  const R = n => Math.round(n) / 100; // paise -> rupees
  const shortM = m => parseISO(m + "-01").toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  const longD = d =>
    parseISO(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const curM = monthOf(opts.to && opts.to < now ? opts.to : now);
  const first = state.tx.length ? monthOf(state.tx.reduce((a, t) => (t.date < a ? t.date : a), now)) : curM;
  let start = opts.from ? monthOf(opts.from) : addMonth(curM, -11);
  if (!opts.from && first > start) start = first;
  if (start < addMonth(curM, -59)) start = addMonth(curM, -59);
  if (start > curM) start = curM;
  const months = [];
  for (let m = start; m <= curM; m = addMonth(m, 1)) months.push(m);
  const sums = months.map(m => summarize(m)),
    N = months.length;
  const catTotals = {};
  sums.forEach(s => Object.entries(s.byCat).forEach(([c, v]) => (catTotals[c] = (catTotals[c] || 0) + v)));
  const cats = Object.entries(catTotals)
    .sort((a, b) => b[1] - a[1])
    .map(x => x[0]);
  const H = (...a) => a.map(v => ({ v, s: "h" }));
  const sheets = [];

  /* ---- Monthly ---- */
  const mRows = [
    H("Month", "Income", "Spent", "Invested", "Saved", "Savings rate", "Spend vs last month", "Transactions"),
  ];
  months.forEach((m, i) => {
    const s = sums[i],
      r = i + 2,
      prev = i ? sums[i - 1].spent : null;
    mRows.push([
      { v: shortM(m), s: "bold" },
      { v: R(s.income), s: "m0" },
      { v: R(s.spent), s: "m0" },
      { v: R(s.invested), s: "m0" },
      { v: R(s.income - s.spent), f: `B${r}-C${r}`, s: "m0" },
      { v: s.income ? (s.income - s.spent) / s.income : 0, f: `IF(B${r}=0,0,E${r}/B${r})`, s: "pct" },
      prev
        ? { v: (s.spent - prev) / prev, f: `IF(C${r - 1}=0,0,(C${r}-C${r - 1})/C${r - 1})`, s: "pct" }
        : { v: "", s: "txt" },
      { v: s.tx.length, s: "txt" },
    ]);
  });
  const tr = N + 2,
    col = c => `${c}2:${c}${N + 1}`,
    tI = sum(sums, s => s.income),
    tS = sum(sums, s => s.spent),
    tV = sum(sums, s => s.invested);
  mRows.push([
    { v: "Total", s: "tot" },
    { v: R(tI), f: `SUM(${col("B")})`, s: "totm" },
    { v: R(tS), f: `SUM(${col("C")})`, s: "totm" },
    { v: R(tV), f: `SUM(${col("D")})`, s: "totm" },
    { v: R(tI - tS), f: `SUM(${col("E")})`, s: "totm" },
    { v: tI ? (tI - tS) / tI : 0, f: `IF(B${tr}=0,0,E${tr}/B${tr})`, s: "totp" },
    { v: "", s: "tot" },
    { v: sum(sums, s => s.tx.length), f: `SUM(${col("H")})`, s: "tot" },
  ]);
  const mRange = c => `Monthly!$${c}$2:$${c}$${N + 1}`;
  const monthly = {
    name: "Monthly",
    tab: "10B981",
    rows: mRows,
    widths: [14, 15, 15, 15, 15, 14, 19, 14],
    heights: [30],
    freeze: { rows: 1 },
    charts: [
      {
        type: "col",
        title: "Income vs spending by month",
        cats: mRange("A"),
        series: [
          { name: "Monthly!$B$1", ref: mRange("B"), color: "10B981" },
          { name: "Monthly!$C$1", ref: mRange("C"), color: "EC4899" },
          { name: "Monthly!$D$1", ref: mRange("D"), color: "F59E0B" },
        ],
        at: [9, 1, 19, 19],
      },
    ],
  };

  /* ---- Categories ---- */
  const top = cats.slice(0, 10);
  const cRows = [H("Category", "Total", "Share", ...months.map(shortM))];
  cats.forEach((c, i) => {
    const r = i + 2;
    cRows.push([
      { v: `${catInfo(c).icon} ${c}`, s: "bold" },
      { v: R(catTotals[c]), f: `SUM(D${r}:${xlCol(N + 2)}${r})`, s: "m0" },
      {
        v: tS ? catTotals[c] / tS : 0,
        f: `IF(SUM($B$2:$B$${cats.length + 1})=0,0,B${r}/SUM($B$2:$B$${cats.length + 1}))`,
        s: "pct",
      },
      ...sums.map(s => ({ v: R(s.byCat[c] || 0), s: "m0" })),
    ]);
  });
  if (cats.length)
    cRows.push([
      { v: "Total", s: "tot" },
      { v: R(tS), f: `SUM(B2:B${cats.length + 1})`, s: "totm" },
      { v: 1, s: "totp" },
      ...months.map((_, i) => {
        const L = xlCol(i + 3);
        return { v: R(sums[i].spent), f: `SUM(${L}2:${L}${cats.length + 1})`, s: "totm" };
      }),
    ]);
  const categories = {
    name: "Categories",
    tab: "F59E0B",
    rows: cRows,
    widths: [24, 14, 10, ...months.map(() => 12)],
    heights: [30],
    freeze: { rows: 1, cols: 1 },
    bars: cats.length ? [{ ref: `B2:B${cats.length + 1}`, color: "C4B5FD" }] : [],
    charts: cats.length
      ? [
          {
            type: "bar",
            title: "Where the money went (top categories)",
            cats: `Categories!$A$2:$A$${top.length + 1}`,
            series: [{ ref: `Categories!$B$2:$B$${top.length + 1}`, color: "8B5CF6" }],
            legend: false,
            at: [0, cats.length + 4, 8, cats.length + 24],
          },
        ]
      : [],
  };

  /* ---- Transactions ---- */
  const tx = [...state.tx].sort((a, b) => b.date.localeCompare(a.date));
  const tRows = [
    H("Date", "Day", "Month", "Type", "Category", "Note", "Account", "Amount", "Signed amount", "Tag"),
  ];
  tx.forEach(t => {
    const kind = t.type === "income" ? "Income" : catInfo(t.category).saving ? "Investment" : "Expense";
    tRows.push([
      { v: xlDate(t.date), s: "date" },
      { v: parseISO(t.date).toLocaleDateString("en-IN", { weekday: "short" }), s: "txt" },
      { v: shortM(monthOf(t.date)), s: "txt" },
      { v: kind, s: "txt" },
      { v: t.category || "", s: "txt" },
      { v: t.note || "", s: "txt" },
      { v: t.account || "", s: "txt" },
      { v: R(t.amount), s: "m2" },
      { v: t.type === "income" ? R(t.amount) : -R(t.amount), s: "m2" },
      { v: t.tag || "", s: "txt" },
    ]);
  });
  const transactions = {
    name: "Transactions",
    tab: "3B82F6",
    rows: tRows,
    widths: [14, 7, 12, 12, 20, 34, 14, 15, 15, 10],
    heights: [30],
    freeze: { rows: 1 },
    filter: `A1:J${tRows.length}`,
  };

  /* ---- Accounts ---- */
  const bal = pre.bal,
    nw = pre.nw;
  const aRows = [H("Account", "Balance now", "Opening balance", "Type")];
  bal.forEach(b =>
    aRows.push([
      { v: b.name, s: "bold" },
      { v: R(b.balance), s: "m0" },
      { v: R(state.opening[b.name] || 0), s: "m0" },
      { v: b.card ? "Card" : "Account", s: "txt" },
    ])
  );
  const nwAt = bal.length + 4;
  aRows.push([], [{ v: "Net worth", s: "sec" }]);
  const nwRows = [
    ["In accounts", nw.accounts],
    ["Invested (at cost)", nw.invested],
    ["Friends owe you", nw.lent],
    ["You owe friends", -nw.borrowed],
  ];
  nwRows.forEach(([l, v]) =>
    aRows.push([
      { v: l, s: "txt" },
      { v: R(v), s: "m0" },
    ])
  );
  aRows.push([
    { v: "Total", s: "tot" },
    { v: R(nw.total), f: `SUM(B${nwAt}:B${nwAt + 3})`, s: "totm" },
  ]);
  const accounts = {
    name: "Accounts",
    tab: "06B6D4",
    rows: aRows,
    widths: [24, 16, 18, 12],
    heights: [30],
    freeze: { rows: 1 },
    charts: bal.length
      ? [
          {
            type: "col",
            title: "Balance by account",
            cats: `Accounts!$A$2:$A$${bal.length + 1}`,
            series: [{ ref: `Accounts!$B$2:$B$${bal.length + 1}`, color: "06B6D4" }],
            legend: false,
            at: [5, 1, 14, 17],
          },
        ]
      : [],
  };

  /* ---- Budgets (this month) ---- */
  const bud = Object.entries(state.budgets).filter(([c, v]) => v > 0 && catInfo(c).type === "expense"),
    sNow = summarize(curM);
  const bRows = [H("Category", "Budget", "Spent", "Left", "Used")];
  bud.forEach(([c, v], i) => {
    const r = i + 2,
      sp = sNow.byCat[c] || 0;
    bRows.push([
      { v: `${catInfo(c).icon} ${c}`, s: "bold" },
      { v: R(v), s: "m0" },
      { v: R(sp), s: "m0" },
      { v: R(v - sp), f: `B${r}-C${r}`, s: "m0" },
      { v: v ? sp / v : 0, f: `IF(B${r}=0,0,C${r}/B${r})`, s: "pct" },
    ]);
  });
  const budgets = {
    name: "Budgets",
    tab: "EC4899",
    rows: bRows,
    widths: [24, 14, 14, 14, 10],
    heights: [30],
    freeze: { rows: 1 },
    bars: bud.length ? [{ ref: `E2:E${bud.length + 1}`, color: "F9A8D4" }] : [],
    charts: bud.length
      ? [
          {
            type: "col",
            title: `Budget vs spent, ${shortM(curM)}`,
            cats: `Budgets!$A$2:$A$${bud.length + 1}`,
            series: [
              { name: "Budgets!$B$1", ref: `Budgets!$B$2:$B$${bud.length + 1}`, color: "C4B5FD" },
              { name: "Budgets!$C$1", ref: `Budgets!$C$2:$C$${bud.length + 1}`, color: "EC4899" },
            ],
            at: [6, 1, 16, 18],
          },
        ]
      : [],
  };

  /* ---- Owed ---- */
  const owedAll = state.owed
    .filter(
      o =>
        inRange(o.date) && (!(opts.accounts || []).length || (o.account && opts.accounts.includes(o.account)))
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const oRows = [H("Person", "Direction", "Date", "Amount", "Repaid", "Left", "Status", "Account", "Note")];
  owedAll.forEach((o, i) => {
    const r = i + 2;
    oRows.push([
      { v: o.person, s: "bold" },
      { v: o.dir === "lent" ? "You lent" : "You borrowed", s: "txt" },
      { v: xlDate(o.date), s: "date" },
      { v: R(o.amount), s: "m0" },
      { v: R(owedPaid(o)), s: "m0" },
      { v: R(owedLeft(o)), f: `IF(G${r}="Settled",0,D${r}-E${r})`, s: "m0" },
      { v: o.settled ? "Settled" : "Open", s: "txt" },
      { v: o.account || "", s: "txt" },
      { v: o.note || "", s: "txt" },
    ]);
  });
  const people = owedByPerson();
  const op = 11;
  if (!oRows[0]) oRows[0] = [];
  oRows[0][op] = { v: "Person", s: "h" };
  oRows[0][op + 1] = { v: "Net now", s: "h" };
  oRows[0][op + 2] = { v: "Who owes", s: "h" };
  people.forEach((p, i) => {
    const row = (oRows[i + 1] ||= []);
    row[op] = { v: p.person, s: "bold" };
    row[op + 1] = { v: R(Math.abs(p.net)), s: "m0" };
    row[op + 2] = { v: p.net > 0 ? "Owes you" : "You owe", s: "txt" };
  });
  const owed = {
    name: "Owed",
    tab: "EF4444",
    rows: oRows,
    widths: [18, 14, 14, 13, 13, 13, 11, 14, 26, 3, 3, 18, 14, 12],
    heights: [30],
    freeze: { rows: 1 },
    filter: owedAll.length ? `A1:I${owedAll.length + 1}` : undefined,
  };

  /* ---- Goals ---- */
  const gRows = [H("Goal", "Target", "Saved", "Remaining", "Progress", "Deadline", "Status")];
  state.goals.forEach((g, i) => {
    const st = goalStats(g, now),
      r = i + 2;
    gRows.push([
      { v: `${g.icon || ""} ${g.name}`.trim(), s: "bold" },
      { v: R(g.target), s: "m0" },
      { v: R(st.saved), s: "m0" },
      { v: R(st.remaining), f: `MAX(0,B${r}-C${r})`, s: "m0" },
      { v: g.target ? Math.min(1, st.saved / g.target) : 0, f: `IF(B${r}=0,0,MIN(1,C${r}/B${r}))`, s: "pct" },
      g.deadline ? { v: xlDate(g.deadline), s: "date" } : { v: "", s: "txt" },
      {
        v:
          { done: "Done", overdue: "Overdue", behind: "Behind", ontrack: "On track", open: "In progress" }[
            st.status
          ] || st.status,
        s: "txt",
      },
    ]);
  });
  const goals = {
    name: "Goals",
    tab: "8B5CF6",
    rows: gRows,
    widths: [26, 14, 14, 14, 11, 14, 13],
    heights: [30],
    freeze: { rows: 1 },
    bars: state.goals.length ? [{ ref: `E2:E${state.goals.length + 1}`, color: "86EFAC" }] : [],
  };

  /* ---- Bills & recurring ---- */
  const lRows = [
    [{ v: "Upcoming bills", s: "sec" }],
    H("Bill", "Due", "Amount", "Category", "Account", "Type"),
  ];
  upcomingBills(120, now).forEach(b =>
    lRows.push([
      { v: b.name, s: "bold" },
      { v: xlDate(b.date), s: "date" },
      { v: R(b.amount), s: "m0" },
      { v: b.category || "", s: "txt" },
      { v: b.account || "", s: "txt" },
      {
        v: b.kind === "bill" ? "One-off" : b.manual ? "Monthly, you confirm" : "Monthly, auto-added",
        s: "txt",
      },
    ])
  );
  lRows.push(
    [],
    [{ v: "Recurring every month", s: "sec" }],
    H("Name", "Day of month", "Amount", "Category", "Account", "Kind")
  );
  state.recurring.forEach(r =>
    lRows.push([
      { v: r.note || r.category, s: "bold" },
      { v: r.day, s: "txt" },
      { v: R(r.amount), s: "m0" },
      { v: r.category || "", s: "txt" },
      { v: r.account || "", s: "txt" },
      { v: r.type === "income" ? "Income" : r.manual ? "Bill you confirm" : "Auto expense", s: "txt" },
    ])
  );
  const bills = {
    name: "Bills",
    tab: "F97316",
    rows: lRows,
    widths: [26, 14, 14, 20, 14, 22],
    heights: [null, 30],
  };

  /* ---- Dashboard ---- */
  const last12 = `Monthly!`;
  const big = state.tx.filter(isSpend).sort((a, b) => b.amount - a.amount)[0];
  const avgSpend = N ? tS / N : 0;
  const bestM = N
    ? months.reduce(
        (bi, m, i) => (sums[i].income - sums[i].spent > sums[bi].income - sums[bi].spent ? i : bi),
        0
      )
    : 0;
  const kpi = (c, label, v, f) => [
    { v: label, s: "kl_" + c },
    { v: R(v), f, s: "kv_" + c },
  ];
  const K = [
    kpi("green", "INCOME", tI, `SUM(${mRange("B")})`),
    kpi("red", "SPENT", tS, `SUM(${mRange("C")})`),
    kpi("blue", "SAVED", tI - tS, `SUM(${mRange("E")})`),
    kpi("amber", "INVESTED", tV, `SUM(${mRange("D")})`),
    kpi("purple", "NET WORTH", nw.total, `Accounts!B${nwAt + 4}`),
  ];
  const dRows = [];
  dRows[0] = [{ v: "MoneyLens report", s: "title" }];
  dRows[1] = [
    {
      v: `${state.name ? state.name + " · " : ""}${opts.label || shortM(months[0]) + " to " + shortM(curM)}${(opts.accounts || []).length ? " · " + opts.accounts.join(", ") : ""} · generated ${longD(now)}`,
      s: "sub",
    },
  ];
  dRows[3] = [];
  dRows[4] = [];
  K.forEach((k, i) => {
    dRows[3][i * 2] = k[0];
    dRows[3][i * 2 + 1] = { v: "", s: k[0].s };
    dRows[4][i * 2] = k[1];
    dRows[4][i * 2 + 1] = { v: "", s: k[1].s };
  });
  const hl = [];
  if (cats[0])
    hl.push([
      "Top category",
      `${catInfo(cats[0]).icon} ${cats[0]} (${pct(catTotals[cats[0]], tS)}% of spending)`,
    ]);
  if (big)
    hl.push(["Biggest expense", `${big.note || big.category}, ${fmtE(big.amount)} on ${longD(big.date)}`]);
  hl.push(["Average monthly spend", fmt(avgSpend)]);
  if (N && tI)
    hl.push([
      "Best saving month",
      `${shortM(months[bestM])} (saved ${fmt(sums[bestM].income - sums[bestM].spent)})`,
    ]);
  hl.push(["Transactions in this file", String(state.tx.length)]);
  dRows[6] = [{ v: "Highlights", s: "sec" }];
  hl.forEach(
    (h, i) =>
      (dRows[7 + i] = [
        { v: h[0], s: "bold" },
        { v: "", s: "bold" },
        { v: "", s: "bold" },
        { v: h[1], s: "default" },
      ])
  );
  const dash = {
    name: "Dashboard",
    tab: "7C3AED",
    grid: false,
    rows: dRows,
    widths: [13, 3, 13, 3, 13, 3, 13, 3, 13, 3, 13, 3, 13, 13, 13, 13],
    heights: [34, 18, 8, 22, 34],
    merges: [
      "A1:J1",
      "A2:J2",
      ...hl.flatMap((_, i) => [`A${8 + i}:C${8 + i}`, `D${8 + i}:J${8 + i}`]),
      ...K.map((_, i) => `${xlCol(i * 2)}4:${xlCol(i * 2 + 1)}4`),
      ...K.map((_, i) => `${xlCol(i * 2)}5:${xlCol(i * 2 + 1)}5`),
    ],
    charts: [
      {
        type: "col",
        title: "Income vs spending",
        cats: mRange("A"),
        series: [
          { name: "Monthly!$B$1", ref: mRange("B"), color: "10B981" },
          { name: "Monthly!$C$1", ref: mRange("C"), color: "EC4899" },
        ],
        at: [0, 8 + hl.length, 7, 26 + hl.length],
      },
      {
        type: "pie",
        title: "Spending by category",
        cats: `Categories!$A$2:$A$${top.length + 1}`,
        series: [
          {
            ref: `Categories!$B$2:$B$${top.length + 1}`,
            colors: top.map(c => catInfo(c).color.replace("#", "").toUpperCase().padEnd(6, "0").slice(0, 6)),
          },
        ],
        at: [7, 8 + hl.length, 14, 26 + hl.length],
      },
      {
        type: "line",
        title: "Money saved each month",
        cats: mRange("A"),
        series: [{ name: "Monthly!$E$1", ref: mRange("E"), color: "3B82F6" }],
        legend: false,
        at: [0, 27 + hl.length, 7, 43 + hl.length],
      },
      {
        type: "col",
        title: "Invested each month",
        cats: mRange("A"),
        series: [{ name: "Monthly!$D$1", ref: mRange("D"), color: "F59E0B" }],
        legend: false,
        at: [7, 27 + hl.length, 14, 43 + hl.length],
      },
    ],
  };
  dash.rows = dRows.map(r => r || []);
  return [dash, monthly, categories, transactions, accounts, budgets, owed, goals, bills].filter(
    s => s.rows.length > 1 || s.name === "Dashboard"
  );
}
