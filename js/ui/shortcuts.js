"use strict";
/* One-tap shortcuts: chips on the Quick add box, a form to create them, a manager on the Data tab. */
function shortcutsHTML() {
  const chips = state.templates
    .map(
      t =>
        `<button type="button" class="chip2 sc" data-act="usetpl" data-id="${t.id}" title="${esc(t.category)}">${catInfo(t.category).icon} ${esc(t.label)} · ${fmt(t.amount)}</button>`
    )
    .join("");
  return `<div class="chips shortcuts" id="qshort"><span class="sclabel">⭐ Shortcuts</span>${chips}<button type="button" class="chip2 ghost" data-act="tplnew">＋ New</button></div>`;
}
function templateForm(pre = {}) {
  const type = pre.type || "expense";
  openModal(`<h2>New shortcut</h2><p class="muted" style="margin:0 0 8px">For things you buy again and again. One tap logs it for today.</p>
  <form data-form="template"><input type="hidden" name="type" value="${type}">
  <div class="grid g2" style="gap:10px"><div><label>Name</label><input name="label" required placeholder="e.g. Chai" value="${esc(pre.label || pre.note || "")}"></div><div><label>Amount (₹)</label><input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${pre.amount ? pre.amount / 100 : ""}"></div></div>
  <div class="grid g2" style="gap:10px"><div><label>Category</label><select name="category">${catsOf(type)
    .map(c => `<option ${c.name === pre.category ? "selected" : ""}>${esc(c.name)}</option>`)
    .join(
      ""
    )}</select></div><div><label>Account</label><select name="account">${state.accounts.map(a => `<option ${a === (pre.account || state.lastAccount) ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div></div>
  <label>Note on the entry (optional)</label><input name="note" placeholder="defaults to the name" value="${esc(pre.note || "")}">
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
}
FORMS.template = f => {
  const amount = toPaise(f.amount);
  if (!(amount > 0) || !f.label.trim()) return;
  addTemplate({
    label: f.label,
    amount,
    category: f.category,
    account: f.account,
    note: f.note || f.label,
    type: f.type,
  });
  state.settingsAt = Date.now();
  save();
  closeModal();
  render();
};
Object.assign(A, {
  tplnew: () => templateForm(),
  tplfromtx: el => {
    const t = state.tx.find(x => x.id === el.dataset.id);
    if (t)
      templateForm({
        label: t.note,
        amount: t.amount,
        category: t.category,
        account: t.account,
        note: t.note,
        type: t.type,
      });
  },
  usetpl: el => {
    const tx = useTemplate(el.dataset.id);
    if (!tx) return;
    save();
    ui.month = monthOf(today());
    render();
    $(".hero")?.classList.add("pulse");
    celebrate(checkBadgesSaved());
    toast(`Added ${fmtE(tx.amount)} · ${catInfo(tx.category).icon} ${esc(tx.note || tx.category)}`, () => {
      removeTx(tx.id);
      save();
      render();
    });
  },
  tpldel: el => {
    removeTemplate(el.dataset.id);
    state.settingsAt = Date.now();
    save();
    render();
  },
});
DATA_CARDS.push(
  () =>
    `<div class="card"><h3>⭐ Shortcuts</h3>${state.templates.map(t => `<div class="row" style="padding:6px 0"><span class="sp">${catInfo(t.category).icon} ${esc(t.label)} <span class="muted">· ${fmt(t.amount)} · ${esc(t.category)}</span></span><button class="btn sm dang" data-act="tpldel" data-id="${t.id}">Remove</button></div>`).join("") || '<div class="muted" style="font-size:13.5px">None yet. Add one from Quick add on Home (＋ New), or open any transaction and tap "Save as shortcut".</div>'}<div class="row" style="margin-top:10px"><button class="btn sm" data-act="tplnew">＋ New shortcut</button></div></div>`
);
