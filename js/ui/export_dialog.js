"use strict";
/* Export dialog: pick format (Excel, CSV, PDF statement), a date range and which accounts. */
function exportForm() {
  ui.exp ||= { fmt: "xlsx", range: "year" };
  const x = ui.exp;
  openModal(`<div class="mhead"><h2 class="gradtext">Export your data</h2><p>Pick what to include, then choose a format.</p></div>
  <form data-form="export">
  <label>Format</label>
  <div class="seg tagseg" style="margin:6px 0 10px">${[
    ["xlsx", "📊 Excel"],
    ["csv", "📄 CSV"],
    ["pdf", "🧾 PDF statement"],
  ]
    .map(
      ([k, l]) =>
        `<label class="${x.fmt === k ? "on" : ""}"><input type="radio" name="fmt" value="${k}" ${x.fmt === k ? "checked" : ""}>${l}</label>`
    )
    .join("")}</div>
  <label>Date range</label>
  <select name="range">${Object.entries(EXPORT_RANGES)
    .map(([k, l]) => `<option value="${k}" ${x.range === k ? "selected" : ""}>${l}</option>`)
    .join("")}</select>
  <div class="grid g2" id="exp-custom" style="gap:10px;margin-top:8px;${x.range === "custom" ? "" : "display:none"}"><div><label>From</label><input type="date" name="from" value="${x.from || ""}"></div><div><label>To</label><input type="date" name="to" value="${x.to || today()}"></div></div>
  <label style="margin-top:12px">Accounts</label>
  <div class="expacc">${state.accounts.map(a => `<label class="chipcheck"><input type="checkbox" name="acct" value="${esc(a)}" ${!x.accts || x.accts.includes(a) ? "checked" : ""}><span>${esc(a)}</span></label>`).join("")}</div>
  <div id="exp-count" class="splitprev muted" aria-live="polite"></div>
  <p class="muted" style="font-size:12.5px;margin:6px 0 0">Excel also includes charts, budgets, goals and bills. Goals, bills and budgets are not limited by the date range or account.</p>
  <div class="row" style="margin-top:14px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Export</button></div></form>`);
  expRefresh($("#modal form[data-form=export]"));
}
function expOpts(form) {
  const fd = new FormData(form),
    all = state.accounts,
    picked = fd.getAll("acct");
  const r = exportRange(fd.get("range"), today(), { from: fd.get("from"), to: fd.get("to") });
  const accounts = picked.length === all.length ? [] : picked;
  return { ...r, accounts, fmt: fd.get("fmt"), range: fd.get("range"), none: picked.length === 0 };
}
function expRefresh(form) {
  if (!form) return;
  const o = expOpts(form),
    list = exportTx(o);
  $("#exp-custom").style.display = o.range === "custom" ? "" : "none";
  form
    .querySelectorAll(".seg label")
    .forEach(l => l.classList.toggle("on", !!l.querySelector("input:checked")));
  $("#exp-count").innerHTML = o.none
    ? "Pick at least one account."
    : `<b>${list.length}</b> transaction${list.length === 1 ? "" : "s"} · ${esc(o.label)} · ${o.accounts.length ? esc(o.accounts.join(", ")) : "all accounts"}`;
}
/* A coloured PDF statement: summary, top categories, then every transaction. */
function statementHTML(o) {
  const list = exportTx(o),
    M = n => fmt(n);
  let inc = 0,
    spent = 0,
    inv = 0;
  const cats = {};
  for (const t of list) {
    if (t.type === "income") inc += t.amount;
    else if (catInfo(t.category).saving) inv += t.amount;
    else {
      spent += t.amount;
      cats[t.category] = (cats[t.category] || 0) + t.amount;
    }
  }
  const top = Object.entries(cats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const d = s => parseISO(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" });
  const tile = (c, l, v) => `<div class="stt ${c}"><span>${l}</span><b>${v}</b></div>`;
  const rows = list
    .map(t => {
      const k = t.type === "income" ? "in" : catInfo(t.category).saving ? "inv" : "out";
      return `<tr><td>${d(t.date)}</td><td>${esc(t.note || t.category)}</td><td>${catInfo(t.category).icon} ${esc(t.category)}</td><td>${esc(t.account || "")}</td><td class="a ${k}">${k === "in" ? "+" : k === "out" ? "−" : ""}${fmtE(t.amount)}</td></tr>`;
    })
    .join("");
  return `<div class="st">
  <div class="sth"><i class="c1"></i><i class="c2"></i><div class="brand2">Money<span>Lens</span> <em>statement</em></div><h1>${esc(o.label)}</h1><p>${state.name ? esc(state.name) + " · " : ""}${o.accounts.length ? esc(o.accounts.join(", ")) : "All accounts"} · ${list.length} transactions</p></div>
  <div class="stsum">${tile("g", "Income", M(inc))}${tile("r", "Spent", M(spent))}${tile("b", "Invested", M(inv))}${tile("p", "Net", (inc - spent < 0 ? "−" : "") + M(Math.abs(inc - spent)))}</div>
  ${top.length ? `<div class="stcat"><h5>Where the money went</h5>${top.map(([c, v]) => `<div class="pb2"><span>${catInfo(c).icon} ${esc(c)}</span><i><u style="width:${Math.max(5, pct(v, spent))}%;background:${catInfo(c).color}"></u></i><b>${M(v)}</b><em>${pct(v, spent)}%</em></div>`).join("")}</div>` : ""}
  <table class="sttab"><thead><tr class="sp"><td colspan="5"></td></tr><tr class="hd"><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th class="a">Amount</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="none">No transactions for this selection.</td></tr>'}</tbody><tfoot><tr class="sp"><td colspan="5">Generated ${d(today())} by MoneyLens · every number comes only from what you logged</td></tr></tfoot></table></div>`;
}
FORMS.export = (_f, _e, form) => {
  const o = expOpts(form);
  if (o.none) return toast("Pick at least one account");
  ui.exp = {
    fmt: o.fmt,
    range: o.range,
    from: form.from.value,
    to: form.to.value,
    accts: o.accounts.length ? o.accounts : null,
  };
  const tag = o.range === "all" ? "all" : `${o.from || "start"}_to_${o.to || today()}`;
  if (o.fmt === "csv") {
    download(`moneylens-${tag}.csv`, exportCsv(o), "text/csv");
    toast("CSV downloaded");
    closeModal();
  } else if (o.fmt === "pdf") {
    closeModal();
    showPrintDoc(statementHTML(o));
  } else {
    try {
      download(
        `moneylens-report-${tag}.xlsx`,
        xlsxBuild(exportBook(today(), o)),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      toast("Excel report downloaded 📊");
      closeModal();
    } catch (e) {
      toast("Couldn't build the Excel file. Try CSV instead.");
    }
  }
};
CHANGE_HANDLERS.push(t => {
  const form = t.closest?.("form[data-form=export]");
  if (!form) return false;
  expRefresh(form);
  return true;
});
A.exportopen = () => exportForm();
