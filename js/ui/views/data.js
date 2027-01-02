"use strict";
function viewData() {
  const exp = catsOf("expense"),
    inc = catsOf("income");
  return `<div class="pagehead"><h1 class="gradtext">Your data</h1><p>Backups, sync, categories and the little rules that make MoneyLens yours.</p></div><div class="grid g2 datagrid">
  ${DATA_CARDS.map(f => f()).join("")}
  <div class="card"><h3>👤 Profile</h3><label style="margin-top:0">What should I call you?</label><input data-myname value="${esc(state.name || "")}" placeholder="Your first name"></div>
  <div class="card"><h3>📦 Import & export</h3><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn pri" data-act="import">Import bank / UPI CSV</button><button class="btn" data-act="sms">📩 Paste bank SMS</button><button class="btn pri" data-act="exportopen">📤 Export data (Excel, CSV, PDF)</button></div>
  <p class="muted" style="font-size:13px">CSV import maps columns for you, skips duplicates and auto-categorises using your keyword rules.</p>
  <h3 style="margin-top:16px">💾 Backup</h3><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn" data-act="backup">Download backup (.json)</button><button class="btn" data-act="restore">Restore backup</button><button class="btn" data-act="restorepaste">Paste backup text</button></div>
  <p class="muted" style="font-size:13px">Everything is stored only in this browser. Download a backup now and then, especially before clearing browser data. On a phone, if the file picker will not show your backup, open the file, copy its text and use Paste backup text.</p>
  <h3 style="margin-top:16px">⚠️ Danger zone</h3><div class="row" style="flex-wrap:wrap;gap:8px">${state.demo ? `<button class="btn" data-act="cleardemo">Remove demo data</button>` : ""}<button class="btn dang" data-act="wipe">Erase everything</button></div></div>
  <div class="card"><h3>🔁 Recurring (monthly)</h3>${state.recurring.map(r => `<div class="row" style="padding:6px 0"><span class="sp">${esc(r.note)} <span class="muted">· ${fmt(r.amount)} on day ${r.day}</span></span><button class="btn sm" data-act="recedit" data-id="${r.id}" aria-label="Edit">✎</button><button class="btn sm dang" data-act="delrec" data-id="${r.id}">Stop</button></div>`).join("") || '<div class="muted" style="font-size:13.5px">None yet. Tick "Repeat every month" when adding rent, SIPs or subscriptions.</div>'}
  <h3 style="margin-top:16px">🏦 Accounts</h3><div>${state.accounts.map(a => `<span class="tag">${esc(a)}<button data-act="renacc" data-n="${esc(a)}" aria-label="Rename">✎</button><button data-act="delacc" data-n="${esc(a)}" aria-label="Remove">✕</button></span>`).join("")}</div><form data-form="addacc" class="row" style="margin-top:8px"><input name="n" placeholder="e.g. HDFC Savings" required><button class="btn">Add</button></form></div>
  <div class="card"><h3>🏷️ Categories</h3><div>${[...exp, ...inc].map(c => `<span class="tag" style="border-left:4px solid ${c.color}">${c.icon} ${esc(c.name)}${c.type === "income" ? " (income)" : ""}${c.saving ? " (investing)" : ""}<button data-act="delcat" data-n="${esc(c.name)}" aria-label="Remove">✕</button></span>`).join("")}</div>
  <form data-form="addcat" class="grid" style="gap:8px;margin-top:10px"><div class="row"><input name="icon" style="width:64px" placeholder="😀" maxlength="4"><input name="n" placeholder="New category name" required></div><div class="row"><select name="type"><option value="expense">Expense</option><option value="income">Income</option></select><label class="row" style="margin:0;gap:6px"><input type="checkbox" name="saving" style="width:auto"> investing/savings</label><button class="btn">Add</button></div></form></div>
  <div class="card kwcard"><h3>✨ Auto-category keywords</h3><p class="muted" style="font-size:13px;margin-top:0">Type a note like "swiggy dinner" and the category is picked for you. Edit the keywords (space separated).</p>
  ${state.categories.map(c => `<div style="margin:8px 0"><div class="muted" style="font-size:12.5px;font-weight:650">${c.icon} ${esc(c.name)}</div><input data-rule="${esc(c.name)}" value="${esc(state.rules[c.name] || "")}" placeholder="keywords..."></div>`).join("")}</div></div>`;
}

VIEWS.data = viewData;
