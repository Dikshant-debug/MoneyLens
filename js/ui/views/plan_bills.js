"use strict";
function billRow(b) {
  const c = catInfo(b.category),
    cls = b.overdue ? "bad" : b.inDays <= 3 ? "warn" : "";
  const when = b.overdue
    ? `overdue since ${dayLabel(b.date)}`
    : b.inDays === 0
      ? "due today"
      : b.inDays === 1
        ? "due tomorrow"
        : `due ${dayLabel(b.date)} (in ${b.inDays} days)`;
  const auto = !b.manual ? `<span class="chip">auto-adds on the day</span>` : "";
  return `<div class="tx" style="cursor:default"><div class="ico" style="background:${c.color}22">${c.icon}</div><div class="sp" style="min-width:0"><div class="n">${esc(b.name)} ${auto}</div><div class="m ${cls}">${when}</div></div><div class="amt">${fmtE(b.amount)}</div>${b.manual ? `<button class="btn sm pri" data-act="billpay" data-key="${b.key}">Paid</button>` : ""}${b.kind === "bill" ? `<button class="btn sm" data-act="billedit" data-id="${b.billId}" aria-label="Edit">✎</button><button class="btn sm dang" data-act="billdel" data-id="${b.billId}" aria-label="Delete">✕</button>` : `<button class="btn sm" data-act="recedit" data-id="${b.tplId}" aria-label="Edit">✎</button>`}</div>`;
}
PLAN_VIEWS.bills = {
  label: "Bills",
  order: 3,
  render() {
    const list = upcomingBills(45),
      due30 = sum(
        list.filter(b => b.date <= addDays(today(), 30)),
        b => b.amount
      );
    const manualTpl = state.recurring.filter(r => r.manual);
    return `<div class="row" style="margin-bottom:12px"><h2 class="sp gradtext" style="margin:0;font-size:22px;font-weight:850">Upcoming bills</h2><button class="btn pri" data-act="billnew">+ Add bill</button></div>
    <div class="card"><div class="row"><div class="sp"><h3 style="margin:0">Next 30 days</h3><div style="font-size:24px;font-weight:800">${fmt(due30)}</div></div><div class="muted" style="font-size:13px;max-width:230px">Bills due this month are already taken out of "Safe to spend today".</div></div>
    ${list.map(billRow).join("") || '<div class="empty">Nothing due. Add rent, EMIs, credit card dues or subscriptions you pay yourself.</div>'}</div>
    ${manualTpl.length ? `<div class="card" style="margin-top:14px"><h3>Monthly bills you confirm</h3>${manualTpl.map(r => `<div class="row" style="padding:6px 0"><span class="sp">${esc(r.note || r.category)} <span class="muted">· ${fmt(r.amount)} on day ${r.day}</span></span><button class="btn sm" data-act="recedit" data-id="${r.id}" aria-label="Edit">✎</button><button class="btn sm dang" data-act="delrec" data-id="${r.id}">Stop</button></div>`).join("")}</div>` : ""}`;
  },
};
function billForm(b) {
  const edit = !!b;
  openModal(`<h2>${edit ? "Edit bill" : "Add a bill"}</h2><form data-form="bill"><input type="hidden" name="id" value="${edit ? b.id : ""}">
  <label>What is it?</label><input name="name" required placeholder="e.g. HDFC credit card due" autocomplete="off" value="${edit ? esc(b.name) : ""}">
  <div class="grid g2" style="gap:10px"><div><label>Amount (₹)</label><input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${edit ? b.amount / 100 : ""}"></div><div><label>Due date</label><input name="due" type="date" required value="${edit ? b.due : today()}"></div></div>
  <div class="grid g2" style="gap:10px"><div><label>Category</label><select name="category">${catsOf(
    "expense"
  )
    .map(
      c =>
        `<option ${c.name === (edit ? b.category : "Bills & Utilities") ? "selected" : ""}>${esc(c.name)}</option>`
    )
    .join(
      ""
    )}</select></div><div><label>Paid from</label><select name="account">${state.accounts.map(a => `<option ${a === (edit ? b.account : state.lastAccount) ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div></div>
  ${edit ? "" : `<label class="row" style="gap:8px;margin-top:12px;text-transform:none;font-size:14px"><input type="checkbox" name="monthly" style="width:auto"> Repeats every month on this date</label>`}
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
}
function recForm(r) {
  openModal(`<h2>Edit monthly ${r.type === "income" ? "income" : "bill"}</h2><form data-form="rec"><input type="hidden" name="id" value="${r.id}">
  <label>What is it?</label><input name="name" required autocomplete="off" value="${esc(r.note || "")}">
  <div class="grid g2" style="gap:10px"><div><label>Amount (₹)</label><input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${r.amount / 100}"></div><div><label>Day of month</label><input name="day" type="number" inputmode="numeric" min="1" max="31" required value="${r.day}"></div></div>
  <div class="grid g2" style="gap:10px"><div><label>Category</label><select name="category">${catsOf(r.type)
    .map(c => `<option ${c.name === r.category ? "selected" : ""}>${esc(c.name)}</option>`)
    .join(
      ""
    )}</select></div><div><label>${r.type === "income" ? "Into" : "Paid from"}</label><select name="account">${state.accounts.map(a => `<option ${a === r.account ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div></div>
  <p class="muted" style="font-size:12.5px;margin:8px 0 0">Changes apply from the next time it comes due. Months already paid stay as they are.${r.manual ? "" : " It is added automatically on the day."}</p>
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
}
Object.assign(A, {
  recedit: el => {
    const r = state.recurring.find(x => x.id === el.dataset.id);
    if (r) recForm(r);
  },
  billnew: () => billForm(),
  billedit: el => billForm(state.bills.find(x => x.id === el.dataset.id)),
  billpay: el => {
    const item = upcomingBills(60).find(b => b.key === el.dataset.key);
    if (!item) return;
    const tx = payBill(item);
    save();
    render();
    celebrate(checkBadgesSaved());
    toast(`Marked ${esc(item.name)} paid (${fmtE(item.amount)})`, () => {
      removeTx(tx.id);
      if (item.kind === "bill") updateEntity("bills", item.billId, { paid: false, paidTx: "" });
      save();
      render();
    });
  },
  billdel: el =>
    askConfirm("Delete this bill?", () => {
      removeEntity("bills", el.dataset.id);
      save();
      render();
    }),
});
FORMS.bill = f => {
  const amount = toPaise(f.amount);
  if (!(amount > 0) || !f.name.trim()) return;
  if (f.id) {
    updateEntity("bills", f.id, {
      name: f.name.trim(),
      amount,
      due: f.due,
      category: f.category,
      account: f.account,
    });
  } else if (f.monthly)
    state.recurring.push({
      id: uid(),
      type: "expense",
      amount,
      category: f.category,
      account: f.account,
      note: f.name.trim(),
      day: +f.due.slice(8),
      start: monthOf(f.due),
      manual: true,
    });
  else
    addEntity("bills", {
      name: f.name.trim(),
      amount,
      due: f.due,
      category: f.category,
      account: f.account,
      paid: false,
    });
  save();
  closeModal();
  render();
};
FORMS.rec = f => {
  const amount = toPaise(f.amount),
    day = Math.min(31, Math.max(1, Math.round(+f.day)));
  if (!(amount > 0) || !f.name.trim() || !day) return;
  updateEntity("recurring", f.id, {
    note: f.name.trim(),
    amount,
    day,
    category: f.category,
    account: f.account,
  });
  save();
  closeModal();
  render();
  toast("Updated");
};
