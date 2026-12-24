"use strict";
let imp = null;
function startImport(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) return toast("That file looks empty.");
  const head = rows[0].map(h => h.trim()),
    low = head.map(h => h.toLowerCase());
  const find = re => {
    const i = low.findIndex(h => re.test(h));
    return i < 0 ? "" : i;
  };
  imp = {
    rows,
    head,
    hasHead: true,
    date: find(/date|posted|txn/),
    desc: find(/desc|narration|particular|remark|detail|merchant|payee|note/),
    debit: find(/debit|withdraw|paid out|\bdr\b/),
    credit: find(/credit|deposit|paid in|\bcr\b/),
    amount: find(/^amount|^amt|value/),
    posExp: false,
    account: state.accounts[0],
  };
  renderImport();
}
function importRows() {
  const data = imp.rows.slice(imp.hasHead ? 1 : 0),
    out = [],
    skipped = [];
  const keys = new Set(state.tx.map(t => `${t.date}|${t.type}|${t.amount}|${(t.note || "").toLowerCase()}`));
  for (const r of data) {
    const date = parseDate(r[imp.date]);
    let type, amt;
    if (imp.debit !== "" || imp.credit !== "") {
      const dr = parseAmt(r[imp.debit]),
        cr = parseAmt(r[imp.credit]);
      if (dr) {
        type = "expense";
        amt = Math.abs(dr);
      } else if (cr) {
        type = "income";
        amt = Math.abs(cr);
      }
    } else if (imp.amount !== "") {
      const a = parseAmt(r[imp.amount]);
      if (a) {
        type = a < 0 !== imp.posExp ? "expense" : "income";
        amt = Math.abs(a);
      }
    }
    if (!date || !amt) {
      skipped.push(r);
      continue;
    }
    const note = String(r[imp.desc] ?? "")
        .trim()
        .slice(0, 80),
      p = Math.round(amt * 100);
    const category = guessCategory(note, type) || (type === "income" ? "Other income" : "Others");
    const key = `${date}|${type}|${p}|${(note || "").toLowerCase()}`;
    if (keys.has(key)) {
      skipped.push(r);
      continue;
    }
    keys.add(key);
    out.push({ id: uid(), date, type, amount: p, category, account: imp.account, note });
  }
  return { out, skipped };
}
function renderImport() {
  const sel = (k, allowNone) =>
    `<select data-imp="${k}">${allowNone ? '<option value="">(none)</option>' : ""}${imp.head.map((h, i) => `<option value="${i}" ${imp[k] === i ? "selected" : ""}>${esc(h || "Column " + (i + 1))}</option>`).join("")}</select>`;
  const { out, skipped } = importRows();
  openModal(
    `<h2>Import CSV</h2><p class="muted" style="margin:0">Match your file's columns. Use either Debit/Credit columns or a single Amount column.</p>
  <label class="row" style="gap:8px;text-transform:none;font-size:14px"><input type="checkbox" data-imp="hasHead" ${imp.hasHead ? "checked" : ""} style="width:auto"> First row is a header</label>
  <div class="grid g2" style="gap:10px"><div><label>Date</label>${sel("date")}</div><div><label>Description</label>${sel("desc", 1)}</div><div><label>Debit (money out)</label>${sel("debit", 1)}</div><div><label>Credit (money in)</label>${sel("credit", 1)}</div><div><label>Single Amount column</label>${sel("amount", 1)}</div><div><label>Account</label><select data-imp="account">${state.accounts.map(a => `<option ${imp.account === a ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div></div>
  <label class="row" style="gap:8px;text-transform:none;font-size:14px"><input type="checkbox" data-imp="posExp" ${imp.posExp ? "checked" : ""} style="width:auto"> In a single Amount column, positive numbers are expenses</label>
  <h3 style="margin:14px 0 6px;font-size:13px;color:var(--muted)">PREVIEW: ${out.length} to import, ${skipped.length} skipped (duplicates or unreadable)</h3>
  <div style="overflow:auto"><table class="prev"><tr><th>Date</th><th>Type</th><th>Amount</th><th>Note</th><th>Category</th></tr>${out
    .slice(0, 6)
    .map(
      t =>
        `<tr><td>${t.date}</td><td>${t.type}</td><td>${fmtE(t.amount)}</td><td>${esc(t.note)}</td><td>${esc(t.category)}</td></tr>`
    )
    .join("")}</table></div>
  <div class="row" style="margin-top:16px;justify-content:flex-end;gap:8px"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="doimport" ${out.length ? "" : "disabled"}>Import ${out.length}</button></div>`,
    true
  );
}
