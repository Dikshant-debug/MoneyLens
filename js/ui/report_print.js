"use strict";
/* Insights -> Report -> PDF / Print: a colourful one-page report built only for paper / PDF. */
const pDay = d => parseISO(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
function reportVerdict(r) {
  if (r.budget && r.budget.left < 0) return ["🚨", "Over budget by " + fmt(-r.budget.left), "#e11d48"];
  if (r.income && r.savingsRate >= 20)
    return ["🌟", `Great month. You kept ${r.savingsRate}% of your income`, "#059669"];
  if (r.income && r.saved >= 0) return ["👍", `You saved ${fmt(r.saved)} this month`, "#2563eb"];
  if (r.income && r.saved < 0) return ["⚠️", `Spent ${fmt(-r.saved)} more than you earned`, "#d97706"];
  if (r.change != null && r.change < 0)
    return ["📉", `Spending is ${Math.abs(r.change)}% lower than last month`, "#059669"];
  return ["📊", `${r.txCount} transactions tracked across ${r.daysTracked} days`, "#7c3aed"];
}
function reportDonut(r) {
  const parts = r.topCats.map(c => ({ n: c.category, v: c.amount, c: catInfo(c.category).color }));
  const rest = r.spent - parts.reduce((a, p) => a + p.v, 0);
  if (rest > 0) parts.push({ n: "Other", v: rest, c: "#cbd5e1" });
  const C = 2 * Math.PI * 42;
  let off = 0;
  const arcs = parts
    .map(p => {
      const len = (p.v / r.spent) * C;
      const s = `<circle r="42" cx="60" cy="60" fill="none" stroke="${p.c}" stroke-width="20" stroke-dasharray="${Math.max(0, len - 1.5).toFixed(2)} ${(C - len + 1.5).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 60 60)"/>`;
      off += len;
      return s;
    })
    .join("");
  return `<div class="pd"><svg viewBox="0 0 120 120" width="150" height="150"><circle r="42" cx="60" cy="60" fill="none" stroke="#f1f5f9" stroke-width="20"/>${arcs}<text x="60" y="56" text-anchor="middle" font-size="8" fill="#64748b">SPENT</text><text x="60" y="70" text-anchor="middle" font-size="12.5" font-weight="800" fill="#0f172a">${fmt(r.spent)}</text></svg><div class="pl">${parts
    .map(
      p =>
        `<div><i style="background:${p.c}"></i><span>${p.n === "Other" ? "Other" : catInfo(p.n).icon + " " + esc(p.n)}</span><b>${fmt(p.v)}</b><em>${pct(p.v, r.spent)}%</em></div>`
    )
    .join("")}</div></div>`;
}
function reportDaily(m, c1 = "#8b5cf6", c2 = "#f43f5e", c0 = "#e2e8f0") {
  const d = summarize(m).daily,
    n = d.length,
    last = m === monthOf(today()) ? +today().slice(8) : n,
    mx = Math.max(1, ...d.slice(0, last)),
    W = 620,
    H = 84,
    bw = W / n;
  const top = d.indexOf(Math.max(...d.slice(0, last)));
  const bars = d
    .map((v, i) => {
      if (i >= last)
        return `<rect x="${i * bw + 1}" y="${H - 2}" width="${bw - 2}" height="2" rx="1" fill="${c0}"/>`;
      const h = v ? Math.max(3, (v / mx) * (H - 8)) : 2;
      const col = !v ? c0 : i === top ? c2 : c1;
      return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${col}"/>`;
    })
    .join("");
  const topTxt = d[top]
    ? `Highest day: ${pDay(m + "-" + String(top + 1).padStart(2, "0"))} · ${fmt(d[top])}`
    : "";
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="84" preserveAspectRatio="none">${bars}</svg><div class="pdaxis"><span>1</span><span>${topTxt}</span><span>${n}</span></div>`;
}
function reportPrintHTML(r) {
  const [vi, vt, vc] = reportVerdict(r);
  const tile = (cls, ic, l, v, s) =>
    `<div class="pk ${cls}"><div class="pki">${ic}</div><div class="pkl">${l}</div><div class="pkv">${v}</div><div class="pks">${s || "&nbsp;"}</div></div>`;
  const cols = ["#f59e0b", "#8b5cf6", "#ec4899"];
  const bud = r.budget
    ? (() => {
        const p = pct(r.spent, r.budget.total);
        const col = r.budget.left < 0 ? "#e11d48" : p > 80 ? "#f59e0b" : "#10b981";
        return `<div class="ps"><h4>🎯 Budget</h4><div class="pbar"><i style="width:${Math.min(100, p)}%;background:${col}"></i></div><div class="pbm"><span><b>${fmt(r.spent)}</b> of ${fmt(r.budget.total)}</span><span style="color:${col};font-weight:800">${r.budget.left >= 0 ? fmt(r.budget.left) + " left" : fmt(-r.budget.left) + " over"}</span></div>${r.overBudget.length ? `<div class="pnote">Over in: ${r.overBudget.map(b => `${catInfo(b.category).icon} ${esc(b.category)} (+${fmt(b.spent - b.limit)})`).join(", ")}</div>` : ""}</div>`;
      })()
    : "";
  const goals = r.goals.length
    ? `<div class="ps"><h4>🏁 Goals</h4>${r.goals.map((g, i) => `<div class="pg"><span>${g.icon} ${esc(g.name)}</span><div class="pbar sm"><i style="width:${g.pct}%;background:${cols[i % 3]}"></i></div><b>${g.pct}%</b></div>`).join("")}</div>`
    : "";
  return `<div class="pr">
  <div class="prh"><div class="prb">Money<span>Lens</span></div><div class="prm">${r.label.toUpperCase()}</div><div class="prs">${state.name ? esc(state.name) + " · " : ""}Personal money report · ${r.txCount} transactions on ${r.daysTracked} days</div><div class="prc c1"></div><div class="prc c2"></div></div>
  <div class="prv" style="--vc:${vc}"><span>${vi}</span><b>${vt}</b></div>
  <div class="prk">${tile("k1", "💰", "Income", fmt(r.income), "")}${tile("k2", "💸", "Spent", fmt(r.spent), r.change != null ? `${r.change > 0 ? "▲" : "▼"} ${Math.abs(r.change)}% vs last month` : "")}${tile("k3", "🏦", "Saved", fmt(r.saved), r.savingsRate != null ? r.savingsRate + "% of income" : "")}${tile("k4", "📈", "Invested", fmt(r.invested), r.netWorth != null ? "Net worth " + fmt(r.netWorth) : "")}</div>
  ${r.spent ? `<div class="ps"><h4>🍩 Where the money went</h4>${reportDonut(r)}</div><div class="ps"><h4>📅 Day by day</h4>${reportDaily(r.month)}</div>` : ""}
  ${bud}
  <div class="pcols"><div class="ps"><h4>🔝 Biggest expenses</h4>${r.biggest.map((t, i) => `<div class="pbx"><em class="n${i}">${i + 1}</em><span>${esc(t.note || t.category)}<small>${pDay(t.date)}</small></span><b>${fmtE(t.amount)}</b></div>`).join("") || "—"}</div>
  <div class="ps"><h4>✨ Habits</h4><div class="ph"><span>🧘 No-spend days</span><b>${r.noSpendDays}</b></div>${r.impulse ? `<div class="ph"><span>⚡ Impulse buys</span><b>${fmt(r.impulse.total)} · ${r.impulse.share}%</b></div>` : ""}<div class="ph"><span>🔥 Logging streak</span><b>${loggingStreak()} days</b></div></div></div>
  ${goals}
  <div class="prf">Generated ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} by <b>MoneyLens</b> · every number comes only from what you logged</div></div>`;
}

/* Spotify-Wrapped-style report: two bold pages made of flat shapes. */
function reportPopHTML(w, r) {
  const M = n => fmt(n),
    mon = parseISO(w.month + "-01")
      .toLocaleDateString("en-IN", { month: "long" })
      .toUpperCase(),
    yr = w.month.slice(0, 4),
    cmp =
      w.vsPrev === null
        ? "Your first month here"
        : `${w.vsPrev <= 0 ? "▼" : "▲"} ${Math.abs(w.vsPrev)}% ${w.vsPrev <= 0 ? "less" : "more"} than last month`;
  const pill = (l, v) => `<div class="pl2"><span>${l}</span><b>${v}</b></div>`;
  const bars = r.topCats
    .map(
      c =>
        `<div class="pb2"><span>${catInfo(c.category).icon} ${esc(c.category)}</span><i><u style="width:${Math.max(5, c.share)}%;background:${catInfo(c.category).color}"></u></i><b>${M(c.amount)}</b><em>${c.share}%</em></div>`
    )
    .join("");
  const tile = (cls, big, small) => `<div class="pt2 ${cls}"><b>${big}</b><span>${small}</span></div>`;
  const bud = r.budget
    ? (() => {
        const p = pct(r.spent, r.budget.total);
        return `<div class="pw2 w-bud"><h5>Budget</h5><div class="pbar2"><i style="width:${Math.min(100, p)}%"></i></div><p>${r.budget.left >= 0 ? `<b>${M(r.budget.left)}</b> left of ${M(r.budget.total)}` : `<b>${M(-r.budget.left)}</b> over ${M(r.budget.total)}`}</p></div>`;
      })()
    : "";
  const goals = r.goals.length
    ? `<div class="pw2 w-goal"><h5>Goals</h5>${r.goals
        .slice(0, 3)
        .map(
          g =>
            `<div class="pg2"><span>${g.icon} ${esc(g.name)}</span><div class="pbar2 sm"><i style="width:${g.pct}%"></i></div><b>${g.pct}%</b></div>`
        )
        .join("")}</div>`
    : "";
  const last = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return `<div class="pop">
  <section class="pp p1">
    <i class="sh lime"></i><i class="sh purple"></i><i class="sh cyan"></i><i class="sh ring"></i><i class="sh dot"></i>
    <div class="starbox"><i class="sq"></i><i class="sq r"></i><div class="stx"><span class="em">${w.who.emoji}</span><small>You were</small><b>${esc(w.who.name)}</b></div></div>
    <div class="p1c">
      <div class="brand2">Money<span>Lens</span> <em>wrapped</em></div>
      <div class="mon">${mon}</div><div class="yr">${yr}${state.name ? " · " + esc(state.name) : ""}</div>
      <div class="lead">You spent</div><div class="amt">${M(w.spent)}</div>
      <div class="chip">${cmp}</div>
      <div class="pls">${pill("Earned", w.income ? M(w.income) : "n/a")}${pill(w.kept !== null && w.kept < 0 ? "Overspent" : "Kept", w.kept !== null ? M(Math.abs(w.kept)) : "n/a")}${pill("Invested", M(w.invested))}</div>
      <div class="tc"><small>Top category</small><b>${catInfo(w.topCat).icon} ${esc(w.topCat)}</b><span>${M(w.topAmt)} · ${w.topShare}% of spending</span></div>
      <div class="foot1">${w.entries} entries on ${w.loggedDays} days</div>
    </div>
  </section>
  <section class="pp p2">
    <i class="sh s1"></i><i class="sh s2"></i>
    <div class="h2"><b>The details</b><span>${esc(monthLabel(w.month))}</span></div>
    <div class="pw2 w-cat"><h5>Where the money went</h5>${bars}</div>
    <div class="pw2 w-day"><h5>Day by day</h5>${reportDaily(w.month, "#1a0b3b", "#ff5da2", "rgba(26,11,59,.15)")}</div>
    <div class="pr2">
      <div class="pw2 w-big"><h5>Biggest day</h5><b class="bg1">${esc(pDay(w.busyDate))}</b><p>${M(w.busyAmt)} in one day</p><h5 style="margin-top:3.5mm">Biggest spend</h5><b class="bg2">${esc(w.big.note || w.big.category)}</b><p>${fmtE(w.big.amount)} · ${esc(pDay(w.big.date))}</p></div>
      <div class="pw2 w-top"><h5>Top 3 expenses</h5>${r.biggest.map((t, i) => `<div class="px"><em>${i + 1}</em><span>${esc(t.note || t.category)}<small>${pDay(t.date)}</small></span><b>${fmtE(t.amount)}</b></div>`).join("")}</div>
    </div>
    <div class="ts2">${tile("a", w.noSpend, "no-spend day" + (w.noSpend === 1 ? "" : "s"))}${tile("b", esc(w.wkTop.slice(0, 3)), "priciest weekday")}${tile("c", w.weekendPct + "%", "spent on weekends")}${tile("d", w.impCount ? M(w.impAmt) : "₹0", w.impCount + " impulse buy" + (w.impCount === 1 ? "" : "s"))}</div>
    ${bud || goals ? `<div class="pr2">${bud}${goals}</div>` : ""}
    <div class="foot2">Streak ${loggingStreak()} days${w.fav ? ` · Your regular: ${esc(w.fav.name)} ×${w.fav.n}` : ""}<br>Generated ${last} by MoneyLens · every number comes only from what you logged</div>
  </section></div>`;
}

/* Year in money: the same Wrapped look as the monthly report. */
function yearPersona(r) {
  const top = r.topCats[0];
  if (r.savingsRate !== null && r.savingsRate >= 30)
    return ["🐿️", "The Saver", "You kept a big slice of what you earned."];
  if (r.impulse && r.spent && r.impulse / r.spent >= 0.15)
    return ["⚡", "The Spontaneous One", "Impulse buys were a real part of your year."];
  if (top && top[0] === "Food & Dining" && top[1] / r.spent >= 0.35)
    return ["🍜", "The Foodie", "Food is where your money went, and that's a fair choice."];
  if (r.noSpendDays >= 40) return ["🥷", "No-Spend Ninja", "Plenty of days where you didn't spend a rupee."];
  return ["⚖️", "The Balanced One", "Nothing ran away with your budget."];
}
function yearBars(r) {
  const mx = Math.max(1, ...r.months.map(x => x.spent)),
    W = 620,
    H = 92,
    bw = W / 12;
  const lo = r.best ? r.best.m : "",
    hi = r.worst ? r.worst.m : "";
  const bars = r.months
    .map((x, i) => {
      const h = x.spent ? Math.max(4, (x.spent / mx) * (H - 6)) : 2;
      const c = !x.spent ? "rgba(26,11,59,.15)" : x.m === hi ? "#ff5da2" : x.m === lo ? "#3ce0ff" : "#1a0b3b";
      return `<rect x="${(i * bw + 6).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 12).toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${c}"/>`;
    })
    .join("");
  const labels = r.months.map(x => `<span>${shortMonth(x.m).slice(0, 3)}</span>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="92" preserveAspectRatio="none">${bars}</svg><div class="ylab">${labels}</div>`;
}
function yearPopHTML(r) {
  const M = n => fmt(n),
    [em, pn, pl] = yearPersona(r),
    kept = r.income ? r.income - r.spent : null,
    top = r.topCats[0];
  const pill = (l, v) => `<div class="pl2"><span>${l}</span><b>${v}</b></div>`;
  const bars = r.topCats
    .map(
      ([c, v]) =>
        `<div class="pb2"><span>${catInfo(c).icon} ${esc(c)}</span><i><u style="width:${Math.max(5, pct(v, r.spent))}%;background:${catInfo(c).color}"></u></i><b>${M(v)}</b><em>${pct(v, r.spent)}%</em></div>`
    )
    .join("");
  const tile = (cls, big, small) => `<div class="pt2 ${cls}"><b>${big}</b><span>${small}</span></div>`;
  const last = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return `<div class="pop">
  <section class="pp p1">
    <i class="sh lime"></i><i class="sh purple"></i><i class="sh cyan"></i><i class="sh ring"></i><i class="sh dot"></i>
    <div class="starbox"><i class="sq"></i><i class="sq r"></i><div class="stx"><span class="em">${em}</span><small>You were</small><b>${esc(pn)}</b></div></div>
    <div class="p1c">
      <div class="brand2">Money<span>Lens</span> <em>year in money</em></div>
      <div class="mon">${r.year}</div><div class="yr">${state.name ? esc(state.name) + " · " : ""}${r.txCount} entries</div>
      <div class="lead">You spent</div><div class="amt">${M(r.spent)}</div>
      ${r.best && r.worst && r.best.m !== r.worst.m ? `<div class="chip">Heaviest month: ${esc(monthLabel(r.worst.m))}</div>` : ""}
      <div class="pls">${pill("Earned", r.income ? M(r.income) : "n/a")}${pill(kept !== null && kept < 0 ? "Overspent" : "Kept", kept !== null ? M(Math.abs(kept)) : "n/a")}${pill("Invested", M(r.invested))}</div>
      ${top ? `<div class="tc"><small>Top category</small><b>${catInfo(top[0]).icon} ${esc(top[0])}</b><span>${M(top[1])} · ${pct(top[1], r.spent)}% of spending</span></div>` : ""}
      <div class="foot1">${r.savingsRate !== null ? `Savings rate ${r.savingsRate}%` : ""}</div>
    </div>
  </section>
  <section class="pp p2">
    <i class="sh s1"></i><i class="sh s2"></i>
    <div class="h2"><b>The details</b><span>${r.year}</span></div>
    <div class="pw2 w-day"><h5>Month by month</h5>${yearBars(r)}<div class="yleg"><i style="background:#ff5da2"></i>heaviest <i style="background:#3ce0ff"></i>lightest</div></div>
    <div class="pw2 w-cat"><h5>Where the money went</h5>${bars}</div>
    <div class="pr2">
      <div class="pw2 w-big"><h5>${r.best && r.worst && r.best.m !== r.worst.m ? "Heaviest month" : "Your month"}</h5><b class="bg1">${r.worst ? esc(monthLabel(r.worst.m)) : "-"}</b><p>${r.worst ? M(r.worst.spent) : ""}</p>${r.best && r.worst && r.best.m !== r.worst.m ? `<h5 style="margin-top:3.5mm">Lightest month</h5><b class="bg1">${esc(monthLabel(r.best.m))}</b><p>${M(r.best.spent)}</p>` : ""}</div>
      <div class="pw2 w-top"><h5>Standouts</h5>${r.biggest ? `<div class="px"><em>1</em><span>Biggest expense<small>${esc(r.biggest.note || r.biggest.category)} · ${pDay(r.biggest.date)}</small></span><b>${fmtE(r.biggest.amount)}</b></div>` : ""}${r.merchants.map((m, i) => `<div class="px"><em>${i + 2}</em><span>${esc(m.name)}<small>${m.count} times</small></span><b>${M(m.total)}</b></div>`).join("")}</div>
    </div>
    <div class="ts2">${tile("a", r.noSpendDays, "no-spend day" + (r.noSpendDays === 1 ? "" : "s"))}${tile("b", r.longestStreak, "day logging streak")}${tile("c", r.busiestDay ? esc(r.busiestDay.slice(0, 3)) : "-", "priciest weekday")}${tile("d", r.impulse ? M(r.impulse) : "₹0", "on impulse buys")}</div>
    <div class="foot2">${esc(pl)}<br>Generated ${last} by MoneyLens · every number comes only from what you logged</div>
  </section></div>`;
}
function showPrintDoc(html) {
  let host = document.getElementById("printdoc");
  if (!host) {
    host = document.createElement("div");
    host.id = "printdoc";
    document.body.appendChild(host);
  }
  host.innerHTML = html;
  const root = document.documentElement;
  root.classList.add("pr-report");
  const done = () => {
    root.classList.remove("pr-report");
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  setTimeout(() => window.print(), 60);
}
A.printreport = () => {
  const r = monthReport(ui.month);
  if (!r.hasData) return toast("Nothing recorded this month");
  const w = monthWrapped(ui.month);
  showPrintDoc(w ? reportPopHTML(w, r) : reportPrintHTML(r));
};
A.printyear = () => {
  const r = yearReview(ui.year || new Date().getFullYear());
  if (!r.hasData) return toast("Nothing recorded this year");
  showPrintDoc(yearPopHTML(r));
};
