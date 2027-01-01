"use strict";
function quickCats() {
  const cnt = {};
  state.tx
    .filter(t => t.type === "expense")
    .slice(-300)
    .forEach(t => (cnt[t.category] = (cnt[t.category] || 0) + 1));
  return catsOf("expense")
    .filter(c => !c.saving)
    .sort((a, b) => (cnt[b.name] || 0) - (cnt[a.name] || 0))
    .slice(0, 6);
}
function heroHTML(m, s) {
  const t = today(),
    cur = m === monthOf(t),
    dim = daysIn(m),
    el = elapsed(m),
    tb = totalBudget(),
    hr = new Date().getHours();
  const greet =
    hr < 5
      ? "Still up"
      : hr < 12
        ? "Good morning"
        : hr < 17
          ? "Good afternoon"
          : hr < 21
            ? "Good evening"
            : "Good night";
  const name = properName(state.name);
  const todaySpent = cur
    ? state.tx
        .filter(x => x.date === t && x.type === "expense" && !catInfo(x.category).saving)
        .reduce((a, x) => a + x.amount, 0)
    : 0;
  const dueLater = cur ? upcomingThisMonth(t) : 0;
  const pool0 = tb ? tb - s.spent : s.income > 0 ? s.income - s.spent - s.invested : null,
    pool = pool0 == null ? null : pool0 - dueLater,
    basis = tb ? "budget" : "income";
  let label,
    big,
    note,
    status = "good",
    meter = "";
  if (cur && pool != null) {
    const daysLeft = dim - el + 1,
      allowance = Math.max(0, pool + todaySpent) / daysLeft,
      remain = allowance - todaySpent;
    label = "Safe to spend today";
    big = Math.max(0, remain);
    if (pool < 0) {
      status = "bad";
      note = `You're ${fmt(-pool)} over this month's ${basis}. Hold off on extras.`;
    } else if (remain < 0) {
      status = "warn";
      note = `You're ${fmt(-remain)} past today's allowance, so tomorrow's will shrink a little.`;
    } else
      note = `${fmt(Math.max(0, pool))} of ${basis} left over ${daysLeft} day${daysLeft === 1 ? "" : "s"}, about ${fmt(allowance)} a day.${dueLater ? ` Already set aside ${fmt(dueLater)} for bills due this month.` : ""}`;
    meter =
      allowance > 0
        ? `<div class="meter"><i style="width:${Math.min(100, (todaySpent / allowance) * 100)}%"></i></div><div class="msub">${fmt(todaySpent)} spent today of ${fmt(allowance)}</div>`
        : "";
  } else if (cur) {
    label = "Daily average so far";
    big = el ? s.spent / el : 0;
    note = "Set a budget or add your income and I'll tell you how much is safe to spend each day.";
  } else if (s.income) {
    const lo = s.income - s.spent - s.invested;
    label = "Left over in " + monthLabel(m);
    big = Math.max(0, lo);
    note = `Spent ${fmt(s.spent)} of ${fmt(s.income)} income.`;
    if (lo < 0) status = "bad";
  } else {
    label = "Spent in " + monthLabel(m);
    big = s.spent;
    note = "No income recorded for this month.";
  }
  const rp = tb ? s.spent / tb : s.income ? (s.spent + s.invested) / s.income : dim ? el / dim : 0,
    rl = tb ? "of budget" : s.income ? "of income" : "of month",
    C = 2 * Math.PI * 18;
  const ring = `<svg viewBox="0 0 44 44" class="ring"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="4.5"/><circle class="arc" cx="22" cy="22" r="18" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${(Math.min(1, rp) * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 22 22)"/><text x="22" y="22.5" text-anchor="middle" style="font-size:9px;font-weight:800;fill:#fff">${Math.min(999, Math.round(rp * 100))}%</text><text x="22" y="29" text-anchor="middle" style="font-size:4.2px;fill:rgba(255,255,255,.85)">${rl}</text></svg>`;
  const st = loggingStreak();
  return `<section class="hero ${status}"><span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span>
  <div class="htop"><div style="min-width:0"><div class="greet"><span class="gtxt">${greet}${name ? ", " + esc(name) : ""}</span> <span class="gemo">${hr < 5 ? "🌙" : hr < 12 ? "🌅" : hr < 17 ? "☀️" : hr < 21 ? "🌇" : "🌙"}</span></div><div class="gsub">${dayLabel(t)}</div>${st >= 2 ? `<div class="streak" style="margin-top:6px">🔥 ${st}-day logging streak</div>` : ""}<div class="hl">${label}</div><div class="hnum" data-count="${Math.round(big / 100) * 100}" data-key="hero">${fmt(Math.round(big / 100) * 100)}</div><div class="hnote">${note}</div>${meter}</div>${ring}</div>
  <form class="quick" data-form="quick" autocomplete="off"><input type="hidden" name="cat" id="qc">
    <div class="qhead"><span>⚡ Quick add</span><button type="button" class="smsbtn" data-act="sms">📩 Paste bank SMS</button></div>
    <div class="qrow"><div class="qamt"><span>₹</span><input name="amount" id="qa" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" aria-label="Amount"></div><input name="note" id="qn" placeholder="What was it? e.g. swiggy dinner" aria-label="Note">${micButton()}<button class="qbtn">Add</button></div>
    <div class="qopts"><label class="qimp"><input type="checkbox" name="impulse"> ⚡ impulse buy</label>${quickAccountPicker()}</div>
    ${splitPicker("q", "#qa")}
    <div class="chips" id="qchips">${quickCats()
      .map(
        c =>
          `<button type="button" class="chip2" data-act="qcat" data-n="${esc(c.name)}">${c.icon} ${esc(c.name)}</button>`
      )
      .join("")}<button type="button" class="chip2 ghost" data-act="qmore">More…</button></div>
    ${shortcutsHTML()}
    <div class="qprev" id="qprev">Type a note and I'll pick the category, or tap one.</div></form></section>`;
}
/* "Paid from" picker for Quick add. Defaults to the account you used last; hidden when there is only one. */
function quickAccountPicker() {
  if (state.accounts.length < 2) return "";
  const cur = state.accounts.includes(state.lastAccount) ? state.lastAccount : state.accounts[0];
  return `<label class="qwith">Paid from <select name="account" id="qacc" aria-label="Account">${state.accounts.map(a => `<option ${a === cur ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></label>`;
}
function markChip(name) {
  document
    .querySelectorAll("#qchips .chip2[data-n]")
    .forEach(b => b.classList.toggle("on", b.dataset.n === name));
}
function updateQPrev() {
  const c = $("#qc")?.value || guessCategory($("#qn")?.value, "expense"),
    el = $("#qprev");
  if (!el) return;
  el.textContent = c
    ? `Filing under ${catInfo(c).icon} ${c}`
    : "Type a note and I'll pick the category, or tap one.";
}
