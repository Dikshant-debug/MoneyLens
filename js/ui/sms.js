"use strict";
let smsState = null;
function smsDupKeys() {
  return new Set(state.tx.map(t => `${t.date}|${t.type}|${t.amount}|${(t.note || "").toLowerCase()}`));
}
function renderSMSReview() {
  const { items, ignored } = smsState,
    sel = items.filter(i => i.on),
    ex = sel.filter(i => i.type === "expense"),
    inc = sel.filter(i => i.type === "income");
  const catOpts = (type, cur) =>
    catsOf(type)
      .map(c => `<option ${c.name === cur ? "selected" : ""}>${esc(c.name)}</option>`)
      .join("");
  openModal(
    `<h2>Review messages</h2><p class="muted" style="margin:0 0 8px">Check the details, fix anything that looks off, then add.</p>
  ${
    items.length
      ? items
          .map(
            (
              i,
              n
            ) => `<div class="card" style="padding:12px;margin-bottom:8px;${i.on ? "" : "opacity:.55"}"><div class="row" style="gap:8px;flex-wrap:wrap">
    <input type="checkbox" data-sms="${n}:on" ${i.on ? "checked" : ""} style="width:auto" aria-label="Include">
    <button type="button" class="chip ${i.type === "expense" ? "bad" : "good"}" style="border:0;cursor:pointer" data-act="smstype" data-n="${n}" title="Tap to switch">${i.type === "expense" ? "− Expense" : "+ Income"}</button>
    <b style="font-size:18px">${fmtE(i.amount)}</b>${i.dup ? `<span class="chip warn">possible duplicate</span>` : ""}<span class="sp"></span>
    <input type="date" data-sms="${n}:date" value="${i.date}" style="width:150px"></div>
    <div class="grid g3" style="gap:8px;margin-top:8px"><input data-sms="${n}:note" value="${esc(i.note)}" placeholder="Note"><select data-sms="${n}:category">${catOpts(i.type, i.category)}</select><select data-sms="${n}:account">${state.accounts.map(a => `<option ${a === i.account ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div>
    <div class="muted" style="font-size:11.5px;margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(i.raw)}">“${esc(i.raw.slice(0, 120))}”</div></div>`
          )
          .join("")
      : '<div class="empty">No transactions found in that text.</div>'
  }
  ${ignored.length ? `<details style="margin:8px 0"><summary class="muted" style="cursor:pointer;font-size:13px">${ignored.length} message${ignored.length > 1 ? "s" : ""} ignored (not transactions)</summary>${ignored.map(g => `<div class="muted" style="font-size:12px;margin:6px 0">• ${esc(g.reason)}: “${esc(g.raw.slice(0, 90))}”</div>`).join("")}</details>` : ""}
  <div class="row" style="margin-top:12px;gap:8px"><span class="muted sp" style="font-size:13px">${ex.length} expense${ex.length === 1 ? "" : "s"} ${fmt(ex.reduce((a, i) => a + i.amount, 0))} · ${inc.length} income ${fmt(inc.reduce((a, i) => a + i.amount, 0))}</span><button class="btn" data-act="sms">Back</button><button class="btn pri" data-act="smsadd" ${sel.length ? "" : "disabled"}>Add ${sel.length}</button></div>`,
    true
  );
}
