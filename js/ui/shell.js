"use strict";
const TABS = [
  ["dash", "Home"],
  ["tx", "Activity"],
  ["plan", "Plan"],
  ["insights", "Insights"],
  ["data", "Data"],
];
function renderTabs() {
  $("#tabs").innerHTML = TABS.map(
    ([k, l]) => `<button class="${ui.tab === k ? "on" : ""}" data-act="tab" data-k="${k}">${l}</button>`
  ).join("");
}
function renderBanner() {
  $("#banner").innerHTML = storageOK
    ? ""
    : `<div class="banner">⚠️ Browser storage is unavailable here, so your data will be lost when you close this page. Use <b>Data → Backup</b> often, or open this file directly in Chrome/Safari/Edge.</div>`;
}
function monthBar() {
  return `<div class="monthbar"><button class="iconbtn" data-act="mprev" aria-label="Previous month">‹</button><h2>${monthLabel(ui.month)}</h2><button class="iconbtn" data-act="mnext" aria-label="Next month">›</button>${ui.month !== monthOf(today()) ? `<button class="btn sm" data-act="mnow">This month</button>` : ""}</div>`;
}
const TAG_ICON = { planned: "📅", needed: "✅", impulse: "⚡" };
/* Sub-tab pill bar for Plan / Insights. views = {key:{label,order}} */
function subTabs(group, views, cur) {
  return `<div class="subtabs">${Object.entries(views)
    .sort((a, b) => a[1].order - b[1].order)
    .map(
      ([k, v]) =>
        `<button class="${k === cur ? "on" : ""}" data-act="sub" data-g="${group}" data-k="${k}">${v.label}</button>`
    )
    .join("")}</div>`;
}
function txRow(t, showDate) {
  const c = catInfo(t.category),
    inc = t.type === "income";
  return `<div class="tx" data-act="edit" data-id="${t.id}"><div class="ico" style="background:${c.color}22">${c.icon}</div><div class="sp" style="min-width:0"><div class="n" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.note || t.category)}</div><div class="m">${esc(t.category)} · ${esc(t.account)}${showDate ? " · " + dayLabel(t.date) : ""}${t.recurId ? " · 🔁" : ""}${t.tag ? " · " + TAG_ICON[t.tag] + " " + t.tag : ""}${t.goalId ? " · 🎯" : ""}</div></div><div class="amt ${inc ? "good" : ""}">${inc ? "+" : "−"}${fmtE(t.amount)}</div></div>`;
}
