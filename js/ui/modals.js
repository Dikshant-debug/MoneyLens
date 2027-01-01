"use strict";
function openModal(html, wide) {
  $("#modal").innerHTML =
    `<div class="modalbg" data-act="closebg"><div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">${html}</div></div>`;
}
function closeModal() {
  $("#modal").innerHTML = "";
}
let draft = null;
function txForm(t) {
  const isNew = !t.id;
  draft = { type: t.type || "expense", catTouched: !isNew };
  if (isNew) {
    if (ui.sp) delete ui.sp.m;
    if (t.split?.length) Object.assign(spState("m"), { on: true, people: [...t.split] });
  }
  const opts = type =>
    catsOf(type)
      .map(
        c =>
          `<option value="${esc(c.name)}" ${t.category === c.name ? "selected" : ""}>${c.icon} ${esc(c.name)}</option>`
      )
      .join("");
  openModal(`<div class="mhead"><h2 class="gradtext">${isNew ? "Add transaction" : "Edit transaction"}</h2><p>${isNew ? "Takes five seconds. Type a note and I pick the category." : "Change anything and save."}</p></div>
  <form data-form="tx"><input type="hidden" name="id" value="${t.id || ""}">
  <div class="seg typeseg" style="margin:10px 0"><button type="button" data-act="settype" data-t="expense" class="${draft.type === "expense" ? "on" : ""}">Expense</button><button type="button" data-act="settype" data-t="income" class="${draft.type === "income" ? "on" : ""}">Income</button></div>
  <label>Amount (₹)</label><input name="amount" id="f-amount" type="number" inputmode="decimal" step="0.01" min="0.01" required autofocus value="${t.amount ? t.amount / 100 : ""}" style="font-size:22px;font-weight:700">
  <label>Note (what was it?)</label><input name="note" id="f-note" placeholder="e.g. swiggy dinner" autocomplete="off" value="${esc(t.note || "")}">
  <div class="grid g2" style="gap:10px"><div><label>Category</label><select name="category" id="f-cat">${opts(draft.type)}</select></div><div><label>Account</label><select name="account">${state.accounts.map(a => `<option ${t.account === a ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div></div>
  <div id="f-tagwrap" style="${draft.type === "expense" ? "" : "display:none"}"><label>Was it…?</label><div class="seg tagseg">${["", "planned", "needed", "impulse"].map(k => `<label class="${(t.tag || "") === k ? "on" : ""}"><input type="radio" name="tag" value="${k}" ${(t.tag || "") === k ? "checked" : ""}>${k ? TAG_ICON[k] + " " + k : "—"}</label>`).join("")}</div></div>
  <label>Date</label><input name="date" type="date" required value="${t.date || today()}">
  ${isNew ? `<div id="f-splitwrap" style="${draft.type === "expense" ? "" : "display:none"}">${splitPicker("m", "#f-amount")}</div>` : ""}
  ${
    isNew
      ? `<label class="row" style="gap:8px;margin-top:12px;text-transform:none;font-size:14px"><input type="checkbox" name="repeat" style="width:auto"> Repeat every month (rent, SIP, subscription)</label>
  <label class="row" style="gap:8px;margin-top:8px;text-transform:none;font-size:14px"><input type="checkbox" name="manual" style="width:auto"> …but remind me instead of adding it automatically (bill I pay myself)</label>`
      : ""
  }
  <div class="row" style="margin-top:16px;gap:8px">${isNew ? "" : `<button type="button" class="btn dang" data-act="deltx" data-id="${t.id}">Delete</button><button type="button" class="btn" data-act="tplfromtx" data-id="${t.id}">⭐ Save as shortcut</button>`}<span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button>${isNew ? `<button class="btn" name="again" value="1">Save & add another</button>` : ""}<button class="btn pri">Save</button></div></form>`);
  setTimeout(() => $("#f-amount")?.focus(), 30);
}

/* In-app confirm dialog. The browser's confirm() is silently blocked inside sandboxed
   previews (the action just does nothing), so we draw our own. */
function askConfirm(message, onYes, opts = {}) {
  document.getElementById("ask")?.remove();
  const el = document.createElement("div");
  el.id = "ask";
  el.className = "modalbg askbg";
  el.innerHTML = `<div class="modal askbox" role="alertdialog" aria-modal="true"><div class="mhead"><h2 class="gradtext">${esc(opts.title || "Are you sure?")}</h2></div><p class="askmsg">${esc(message)}</p><div class="row" style="gap:8px;margin-top:16px"><span class="sp"></span><button type="button" class="btn" data-ask="no">Cancel</button><button type="button" class="btn ${opts.danger === false ? "pri" : "dang"}" data-ask="yes">${esc(opts.yes || "Delete")}</button></div></div>`;
  const done = yes => {
    el.remove();
    document.removeEventListener("keydown", onKey, true);
    if (yes) onYes();
  };
  const onKey = e => {
    if (e.key === "Escape") {
      e.stopPropagation();
      done(false);
    }
  };
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-ask]");
    if (b) done(b.dataset.ask === "yes");
    else if (e.target === el) done(false);
  });
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(el);
  el.querySelector("[data-ask=no]").focus();
}
