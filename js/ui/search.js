"use strict";
/* Global search: press / (or tap 🔍). Finds transactions, goals, bills, money owed and shortcuts. */
let searchSel = 0,
  searchItems = [];
function searchModal() {
  openModal(
    `<div class="sbox"><span>🔍</span><input id="gs" placeholder="Search anything: swiggy, 450, laptop, rahul, dec…" autocomplete="off" aria-label="Search"><kbd>esc</kbd></div><div id="gres" class="gres"></div>`,
    true
  );
  $("#modal .modal")?.classList.add("searchmodal");
  setTimeout(() => $("#gs")?.focus(), 30);
  renderSearch("");
}
function renderSearch(q) {
  const r = searchAll(q),
    box = $("#gres");
  if (!box) return;
  searchItems = [];
  if (!r.words.length) {
    box.innerHTML = `<div class="muted" style="padding:14px 6px;font-size:13.5px">Type to search everything. Words can be in any order. A number finds that amount ("450"), and "nov" or "mon" finds dates.</div>`;
    return;
  }
  if (!r.total) {
    box.innerHTML = `<div class="empty">Nothing matches “${esc(q)}”.</div>`;
    return;
  }
  const grp = (title, count, shown, rows) =>
    rows.length
      ? `<div class="gh">${title} <span>${count > shown ? `showing ${shown} of ${count}` : count}</span></div>${rows.join("")}`
      : "";
  const item = (html, go) => {
    searchItems.push(go);
    return `<div class="gi${searchItems.length - 1 === searchSel ? " act" : ""}" data-act="sgo" data-i="${searchItems.length - 1}">${html}</div>`;
  };
  searchSel = Math.min(searchSel, Math.max(0, r.total - 1));
  const html = [
    grp(
      "Transactions",
      r.txCount,
      r.tx.length,
      r.tx.map(t =>
        item(
          `<div class="ico" style="background:${catInfo(t.category).color}22">${catInfo(t.category).icon}</div><div class="sp" style="min-width:0"><div class="n">${esc(t.note || t.category)}</div><div class="m">${esc(t.category)} · ${esc(t.account)} · ${dayLabel(t.date)}${t.tag ? " · " + TAG_ICON[t.tag] : ""}</div></div><div class="amt ${t.type === "income" ? "good" : ""}">${t.type === "income" ? "+" : "−"}${fmtE(t.amount)}</div>`,
          () => {
            closeModal();
            txForm(state.tx.find(x => x.id === t.id));
          }
        )
      )
    ),
    grp(
      "Goals",
      r.goalsCount,
      r.goals.length,
      r.goals.map(g =>
        item(
          `<div class="ico">${g.icon}</div><div class="sp"><div class="n">${esc(g.name)}</div><div class="m">${goalStats(g).pct}% of ${fmt(g.target)}</div></div>`,
          () => jump("plan", "goals")
        )
      )
    ),
    grp(
      "Bills",
      r.billsCount,
      r.bills.length,
      r.bills.map(b =>
        item(
          `<div class="ico">🧾</div><div class="sp"><div class="n">${esc(b.name)}</div><div class="m">${b.kind === "recurring" ? `monthly on day ${b.day}` : b.paid ? "paid" : "due " + dayLabel(b.date)}</div></div><div class="amt">${fmtE(b.amount)}</div>`,
          () => jump("plan", "bills")
        )
      )
    ),
    grp(
      "Lent & borrowed",
      r.owedCount,
      r.owed.length,
      r.owed.map(o =>
        item(
          `<div class="ico">${o.dir === "lent" ? "👉" : "👈"}</div><div class="sp"><div class="n">${esc(o.person)}</div><div class="m">${o.dir === "lent" ? "you lent" : "you borrowed"}${o.settled ? " · settled" : ""}${o.note ? " · " + esc(o.note) : ""}</div></div><div class="amt">${fmtE(o.amount)}</div>`,
          () => jump("plan", "owed")
        )
      )
    ),
    grp(
      "Shortcuts",
      r.templatesCount,
      r.templates.length,
      r.templates.map(t =>
        item(
          `<div class="ico">⭐</div><div class="sp"><div class="n">${esc(t.label)}</div><div class="m">${esc(t.category)}</div></div><div class="amt">${fmt(t.amount)}</div>`,
          () => {
            closeModal();
            A.usetpl({ dataset: { id: t.id } });
          }
        )
      )
    ),
  ].join("");
  box.innerHTML =
    html + `<div class="muted" style="font-size:12px;padding:8px 4px">↑ ↓ to move · Enter to open</div>`;
}
function jump(tab, sub) {
  closeModal();
  ui.tab = tab;
  if (tab === "plan") ui.plan = sub;
  render(true);
  scrollTo(0, 0);
}
function searchMove(d) {
  if (!searchItems.length) return;
  searchSel = (searchSel + d + searchItems.length) % searchItems.length;
  $$("#gres .gi").forEach((e, i) => e.classList.toggle("act", i === searchSel));
  $$("#gres .gi")[searchSel]?.scrollIntoView({ block: "nearest" });
}
A.search = searchModal;
A.sgo = el => searchItems[+el.dataset.i]?.();
INPUT_HANDLERS.push(t => {
  if (t.id !== "gs") return false;
  searchSel = 0;
  renderSearch(t.value);
  return true;
});
document.addEventListener(
  "keydown",
  e => {
    if (
      e.key === "/" &&
      !e.metaKey &&
      !e.ctrlKey &&
      !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) &&
      !$("#modal").innerHTML
    ) {
      e.preventDefault();
      searchModal();
    } else if (document.activeElement?.id === "gs") {
      if (e.key === "ArrowDown") (e.preventDefault(), searchMove(1));
      else if (e.key === "ArrowUp") (e.preventDefault(), searchMove(-1));
      else if (e.key === "Enter") (e.preventDefault(), searchItems[searchSel]?.());
    }
  },
  true
);
