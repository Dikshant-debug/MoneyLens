"use strict";
const TABS = [
  ["dash", "Home"],
  ["tx", "Activity"],
  ["plan", "Plan"],
  ["insights", "Insights"],
  ["data", "Data"],
];
const TAB_ICON = {
  dash: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  tx: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  plan: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  insights: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15l3-4 3 2 5-6"/>',
  data: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
};
/* Bottom bar with a bubble that slides under the active tab (phones; on a wide screen it is a plain top bar).
   Built once so the bubble can glide; later calls only move it. */
function renderTabs() {
  const nav = $("#tabs");
  if (nav.children.length !== TABS.length + 1) {
    nav.innerHTML =
      `<span class="tbub" aria-hidden="true"><b></b></span>` +
      TABS.map(
        ([k, l]) =>
          `<button data-act="tab" data-k="${k}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICON[k]}</svg><span>${l}</span></button>`
      ).join("");
  }
  const i = Math.max(
    0,
    TABS.findIndex(([k]) => k === ui.tab)
  );
  nav.style.setProperty("--i", i);
  nav.querySelectorAll("button").forEach((b, j) => {
    b.classList.toggle("on", j === i);
    b.setAttribute("aria-current", j === i ? "page" : "false");
  });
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
function txRow(t, showDate, sel) {
  const c = catInfo(t.category),
    inc = t.type === "income";
  const on = sel && sel.includes(t.id);
  const open = sel
    ? `<div class="tx selrow ${on ? "on" : ""}" data-act="selrow" data-id="${t.id}" role="checkbox" aria-checked="${on}" tabindex="0"><span class="ck">✓</span>`
    : `<div class="tx" data-act="edit" data-id="${t.id}">`;
  return `${open}<div class="ico" style="background:${c.color}22">${c.icon}</div><div class="sp" style="min-width:0"><div class="n" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.note || t.category)}</div><div class="m">${esc(t.category)} · ${esc(t.account)}${showDate ? " · " + dayLabel(t.date) : ""}${t.recurId ? " · 🔁" : ""}${t.tag ? " · " + TAG_ICON[t.tag] + " " + t.tag : ""}${t.goalId ? " · 🎯" : ""}</div></div><div class="amt ${inc ? "good" : ""}">${inc ? "+" : "−"}${fmtE(t.amount)}</div></div>`;
}
