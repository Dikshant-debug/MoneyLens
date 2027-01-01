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
  if (ui.sel) ui.sel = ui.sel.filter(id => list.some(t => t.id === id)); // only what you can see stays selected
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
  <div class="sumrow"><div class="sm"><span>Spent</span><b>${fmt(spent)}</b></div><div class="sm"><span>Earned</span><b class="good">${fmt(earned)}</b></div><div class="sm"><span>Net</span><b class="${earned - spent < 0 ? "bad" : ""}">${earned - spent < 0 ? "−" : ""}${fmt(Math.abs(earned - spent))}</b></div>${filtering ? `<button class="btn sm" data-act="clearf">Clear filters</button>` : ""}${list.length ? `<button class="btn sm ${ui.sel ? "pri" : ""}" data-act="selmode">${ui.sel ? "Done" : "☑ Select"}</button>` : ""}</div>
  <div class="card" style="margin-top:12px">${
    Object.keys(groups)
      .sort()
      .reverse()
      .map(d => {
        const day = sum(
          groups[d].filter(t => t.type === "expense"),
          t => t.amount
        );
        return `<div class="dayhead"><span class="dchip">${dayLabel(d)}</span>${day ? `<span class="dtot">−${fmt(day)}</span>` : ""}</div>${groups[d].map(t => txRow(t, false, ui.sel)).join("")}`;
      })
      .join("") ||
    `<div class="empty"><div style="font-size:38px">🔎</div>No transactions match.${filtering ? `<br><button class="btn sm" style="margin-top:10px" data-act="clearf">Clear filters</button>` : ""}</div>`
  }</div>${ui.sel ? selBar(list) : ""}`;
}
/* Floating bar while selecting: count, total, select all, delete. */
function selBar(list) {
  const chosen = list.filter(t => ui.sel.includes(t.id)),
    all = chosen.length === list.length;
  const total = sum(chosen, t => (t.type === "expense" ? -t.amount : t.amount));
  return `<div class="selbar" role="region" aria-label="Selected transactions"><b>${chosen.length ? chosen.length + " selected" : "Tap entries to select"}</b>${chosen.length ? `<span class="muted">${total < 0 ? "−" : "+"}${fmt(Math.abs(total))}</span>` : ""}<span class="sp"></span><button class="btn sm" data-act="selall">${all ? "Clear" : "Select all " + list.length}</button><button class="btn sm dang" data-act="seldel" ${chosen.length ? "" : "disabled"}>Delete${chosen.length ? " " + chosen.length : ""}</button></div>`;
}
Object.assign(A, {
  selmode: () => {
    ui.sel = ui.sel ? null : [];
    render();
  },
  selrow: (el, e) => {
    const rows = [...document.querySelectorAll(".tx.selrow")].map(r => r.dataset.id),
      id = el.dataset.id;
    const i = rows.indexOf(id),
      j = ui.selLast != null ? rows.indexOf(ui.selLast) : -1;
    if (e?.shiftKey && j >= 0) {
      // shift-click: everything between the last tick and this one
      const [a, b] = i < j ? [i, j] : [j, i];
      ui.sel = [...new Set([...ui.sel, ...rows.slice(a, b + 1)])];
    } else ui.sel = ui.sel.includes(id) ? ui.sel.filter(x => x !== id) : [...ui.sel, id];
    ui.selLast = id;
    haptic("tap");
    render();
  },
  selall: () => {
    const ids = [...document.querySelectorAll(".tx.selrow")].map(r => r.dataset.id);
    ui.sel = ids.every(id => ui.sel.includes(id)) ? [] : ids;
    render();
  },
  seldel: () => {
    const ids = [...ui.sel],
      txs = state.tx.filter(t => ids.includes(t.id));
    if (!txs.length) return;
    const splits = txs.filter(t => t.splitId).length;
    askConfirm(
      `${txs.length} transaction${txs.length === 1 ? "" : "s"} will be deleted${splits ? `, including ${splits} split bill${splits === 1 ? "" : "s"} (what friends owe for them goes too)` : ""}. You can undo right after.`,
      () => {
        const snap = bulkDeleteTx(ids);
        ui.sel = [];
        save();
        render();
        feel("warn");
        toast(`🗑️ Deleted ${txs.length} entr${txs.length === 1 ? "y" : "ies"}`, null, {
          label: "Undo",
          fn: () => {
            undoBulkDelete(snap);
            save();
            render();
          },
        });
      },
      { title: `Delete ${txs.length} selected?`, yes: "Delete" }
    );
  },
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
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("selrow")) {
    e.preventDefault();
    A.selrow(e.target, e);
  }
});
