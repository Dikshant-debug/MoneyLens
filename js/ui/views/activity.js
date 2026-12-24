"use strict";
/* Activity: search + visual filters (category chips, type switch, tag chips) + day-grouped list. */
const TAG_FILTERS = [
  ["", "Any"],
  ["planned", "📅 Planned"],
  ["needed", "✅ Needed"],
  ["impulse", "⚡ Impulse"],
  ["untagged", "❔ Untagged"],
];
const TYPE_FILTERS = [
  ["", "All"],
  ["expense", "Spent"],
  ["income", "Earned"],
];
function viewTx() {
  const q = ui.q.toLowerCase();
  const list = state.tx
    .filter(
      t =>
        (ui.fday ? t.date === ui.fday : monthOf(t.date) === ui.month) &&
        (!ui.ftag || (ui.ftag === "untagged" ? !t.tag && t.type === "expense" : t.tag === ui.ftag)) &&
        (!ui.fcat || t.category === ui.fcat) &&
        (!ui.ftype || t.type === ui.ftype) &&
        (!q || (t.note + " " + t.category + " " + t.account).toLowerCase().includes(q))
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const groups = {};
  list.forEach(t => (groups[t.date] ||= []).push(t));
  const spent = sum(
      list.filter(t => t.type === "expense"),
      t => t.amount
    ),
    earned = sum(
      list.filter(t => t.type === "income"),
      t => t.amount
    );
  const filtering = ui.q || ui.fcat || ui.ftype || ui.ftag;
  const usedCats = [...new Set(state.tx.map(t => t.category))]
    .map(n => catInfo(n))
    .sort((a, b) => a.name.localeCompare(b.name));
  const head = ui.fday
    ? `<div class="daybanner"><span>📅 Showing <b>${dayLabel(ui.fday)}</b> only</span><button class="btn sm" data-act="clearday">Show whole month</button></div>`
    : monthBar();
  return `${head}<div class="pagehead"><h1 class="gradtext">Activity</h1><p>${list.length} transaction${list.length === 1 ? "" : "s"}${filtering ? " match your filters" : ""}</p></div>
  <div class="smsbanner"><div class="sbi">📩</div><div class="sp"><b>Got a bank SMS?</b><span>Paste it and I'll fill the entry for you.</span></div><button class="btn" data-act="sms">Paste bank SMS</button></div>
  <div class="finder"><div class="searchpill"><span class="sicon">🔍</span><input id="q" placeholder="Search a note, category or account" value="${esc(ui.q)}" autocomplete="off" aria-label="Search transactions">${ui.q ? `<button class="sclear" data-act="clearq" aria-label="Clear search">✕</button>` : ""}</div>
    <div class="frow"><div class="switch" role="group" aria-label="Type">${TYPE_FILTERS.map(([k, l]) => `<button class="${ui.ftype === k ? "on" : ""}" data-act="setf" data-f="ftype" data-v="${k}">${l}</button>`).join("")}</div>
    <div class="chips-scroll">${TAG_FILTERS.map(([k, l]) => `<button class="fchip ${ui.ftag === k ? "on" : ""}" data-act="setf" data-f="ftag" data-v="${k}">${l}</button>`).join("")}</div></div>
    <div class="chips-scroll cats"><button class="fchip ${ui.fcat ? "" : "on"}" data-act="setf" data-f="fcat" data-v="">✨ All categories</button>${usedCats.map(c => `<button class="fchip cat ${ui.fcat === c.name ? "on" : ""}" style="--cc:${c.color}" data-act="setf" data-f="fcat" data-v="${esc(c.name)}"><i></i>${c.icon} ${esc(c.name)}</button>`).join("")}</div></div>
  <div class="sumrow"><div class="sm"><span>Spent</span><b>${fmt(spent)}</b></div><div class="sm"><span>Earned</span><b class="good">${fmt(earned)}</b></div><div class="sm"><span>Net</span><b class="${earned - spent < 0 ? "bad" : ""}">${earned - spent < 0 ? "−" : ""}${fmt(Math.abs(earned - spent))}</b></div>${filtering ? `<button class="btn sm" data-act="clearf">Clear filters</button>` : ""}</div>
  <div class="card" style="margin-top:12px">${
    Object.keys(groups)
      .sort()
      .reverse()
      .map(d => {
        const day = sum(
          groups[d].filter(t => t.type === "expense"),
          t => t.amount
        );
        return `<div class="dayhead"><span class="dchip">${dayLabel(d)}</span>${day ? `<span class="dtot">−${fmt(day)}</span>` : ""}</div>${groups[d].map(t => txRow(t, false)).join("")}`;
      })
      .join("") ||
    `<div class="empty"><div style="font-size:38px">🔎</div>No transactions match.${filtering ? `<br><button class="btn sm" style="margin-top:10px" data-act="clearf">Clear filters</button>` : ""}</div>`
  }</div>`;
}
Object.assign(A, {
  setf: el => {
    ui[el.dataset.f] = el.dataset.v;
    render();
  },
  clearq: () => {
    ui.q = "";
    render();
  },
  clearf: () => {
    ui.q = ui.fcat = ui.ftype = ui.ftag = "";
    render();
  },
});
VIEWS.tx = viewTx;
