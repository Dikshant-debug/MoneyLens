"use strict";
Object.assign(A, {
  tab: el => {
    if (ui.tab === el.dataset.k) return window.scrollTo({ top: 0, behavior: "smooth" });
    ui.tab = el.dataset.k;
    ui.sel = null;
    haptic("tap");
    window.scrollTo(0, 0);
    render(true);
  },
  mprev: () => {
    ui.month = addMonth(ui.month, -1);
    render(true);
  },
  mnext: () => {
    ui.month = addMonth(ui.month, 1);
    render(true);
  },
  mnow: () => {
    ui.month = monthOf(today());
    render(true);
  },
  qcat: el => {
    const on = !el.classList.contains("on");
    ui.qTouched = on;
    $("#qc").value = on ? el.dataset.n : "";
    markChip(on ? el.dataset.n : null);
    updateQPrev();
    $("#qa").focus();
  },
  qmore: () =>
    txForm({
      type: "expense",
      date: today(),
      amount: toPaise($("#qa").value) || 0,
      note: $("#qn").value,
      category: $("#qc").value || undefined,
    }),
  sms: () =>
    openModal(
      `<h2>Paste bank SMS</h2><p class="muted" style="margin:0 0 8px">Paste one or many bank / UPI / card messages. Separate several with a blank line. Everything is read on your device.</p>
    <textarea id="sms-text" rows="8" placeholder="Rs.450.00 debited from a/c XX1234 on 10-12-26 to VPA swiggy@icici (UPI Ref 1234)&#10;&#10;INR 1,299.50 spent on ICICI Bank Card XX4321 at AMAZON on 09-Dec-26" style="width:100%;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font:inherit;color:inherit;resize:vertical"></textarea>
    <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="pasteclip">📋 Paste from clipboard</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="smsparse">Read messages</button></div>`,
      true
    ),
  pasteclip: async () => {
    try {
      $("#sms-text").value = await navigator.clipboard.readText();
    } catch {
      toast("Your browser blocked clipboard access. Long-press the box and paste instead.");
    }
  },
  smsparse: () => {
    const text = ($("#sms-text")?.value || "").trim();
    if (!text) return toast("Paste at least one message first");
    const keys = smsDupKeys(),
      items = [],
      ignored = [];
    for (const raw of splitSMS(text)) {
      const r = parseSMS(raw);
      if (!r.ok) {
        ignored.push(r);
        continue;
      }
      r.guess = r.category;
      r.dup = keys.has(`${r.date}|${r.type}|${r.amount}|${(r.note || "").toLowerCase()}`);
      r.on = !r.dup;
      keys.add(`${r.date}|${r.type}|${r.amount}|${(r.note || "").toLowerCase()}`);
      items.push(r);
    }
    smsState = { items, ignored };
    renderSMSReview();
  },
  smstype: el => {
    const i = smsState.items[+el.dataset.n];
    i.type = i.type === "expense" ? "income" : "expense";
    i.category = guessCategory(i.note, i.type) || (i.type === "income" ? "Other income" : "Others");
    renderSMSReview();
  },
  smsadd: () => {
    const add = smsState.items
      .filter(i => i.on)
      .map(i => ({
        date: i.date,
        type: i.type,
        amount: i.amount,
        category: i.category,
        account: i.account,
        note: i.note,
      }));
    if (!add.length) return;
    const learned = smsState.items
      .filter(i => i.on && i.category !== i.guess)
      .flatMap(i => learnedPair(i.note, i.category, i.type));
    const added = add.map(i => addTx(i));
    state.stats.sms = (state.stats.sms || 0) + added.length;
    smsBalancePrompt(smsState.items.filter(i => i.on));
    save();
    celebrate(checkBadges());
    setTimeout(() => autoLearn(learned), 0);
    closeModal();
    ui.tab = "tx";
    ui.month = monthOf(
      add
        .map(t => t.date)
        .sort()
        .pop()
    );
    render(true);
    toast(`Added ${add.length} transaction${add.length > 1 ? "s" : ""} from SMS`, () => {
      removeTx(added.map(t => t.id));
      state.stats.sms = Math.max(0, (state.stats.sms || 0) - added.length);
      save();
      render();
    });
  },
  undo: () => {
    if (undoFn) undoFn();
    undoFn = null;
    $("#toast").classList.remove("show");
  },
  theme: () => {
    const cur =
      document.documentElement.dataset.theme ||
      (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");
    state.theme = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = state.theme;
    save();
  },
  add: () => txForm({ type: "expense", date: today() }),
  close: closeModal,
  closebg: (el, e) => {
    if (e.target === el) closeModal();
  },
  edit: el => txForm(state.tx.find(t => t.id === el.dataset.id)),
  settype: el => {
    draft.type = el.dataset.t;
    const tw = $("#f-tagwrap");
    if (tw) tw.style.display = draft.type === "expense" ? "" : "none";
    const sw = $("#f-splitwrap");
    if (sw) sw.style.display = draft.type === "expense" ? "" : "none";
    document.querySelectorAll(".seg button").forEach(b => b.classList.toggle("on", b === el));
    $("#f-cat").innerHTML = catsOf(draft.type)
      .map(c => `<option value="${esc(c.name)}">${c.icon} ${esc(c.name)}</option>`)
      .join("");
  },
  deltx: el =>
    askConfirm(
      "This can't be undone.",
      () => {
        removeTx(el.dataset.id);
        save();
        closeModal();
        render();
      },
      { title: "Delete this transaction?" }
    ),
  demo: () => {
    demoTx().forEach(t => addTx(t));
    state.demo = true;
    save();
    ui.tab = "dash";
    ui.month = monthOf(today());
    render(true);
  },
  cleardemo: () => {
    removeTx(state.tx.filter(t => t.demo).map(t => t.id));
    state.demo = false;
    save();
    render();
  },
  wipe: () =>
    askConfirm(
      "Erase ALL data from this browser? This cannot be undone.",
      () =>
        askConfirm(
          "Really erase everything? Download a backup first if unsure.",
          () => {
            const th = state.theme,
              gone = [...state.tx, ...state.goals, ...state.bills, ...state.owed].map(x => x.id),
              tomb = { ...state.deleted };
            state = defaults();
            state.theme = th;
            state.deleted = tomb;
            gone.forEach(id => (state.deleted[id] = Date.now()));
            save();
            render();
          },
          { title: "Last chance", yes: "Erase everything" }
        ),
      { title: "Erase everything?", yes: "Continue" }
    ),
  renacc: el => {
    openModal(`<div class="mhead"><h2 class="gradtext">Rename account</h2><p>Every transaction, bill and balance moves to the new name.</p></div>
    <form data-form="renacc"><input type="hidden" name="old" value="${esc(el.dataset.n)}"><label>New name</label><input name="n" required autocomplete="off" value="${esc(el.dataset.n)}">
    <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Rename</button></div></form>`);
    setTimeout(() => $("#modal input[name=n]")?.select(), 30);
  },
  delacc: el => {
    const n = el.dataset.n,
      uses = accountUses(n);
    if (state.accounts.length <= 1) return toast("You need at least one account");
    if (uses)
      return toast(
        `${esc(n)} is used by ${uses} record${uses === 1 ? "" : "s"}. Rename it instead of deleting`
      );
    askConfirm(
      "Its saved balance is removed too.",
      () => {
        state.accounts = state.accounts.filter(a => a !== n);
        delete state.opening[n];
        save();
        render();
      },
      { title: `Remove account "${n}"?`, yes: "Remove" }
    );
  },
  delcat: el =>
    askConfirm(
      "Existing transactions keep their label.",
      () => {
        state.categories = state.categories.filter(c => c.name !== el.dataset.n);
        save();
        render();
      },
      { title: `Remove category "${el.dataset.n}"?`, yes: "Remove" }
    ),
  import: () => {
    const f = Object.assign(document.createElement("input"), {
      type: "file",
      accept: ".csv,text/csv,text/plain",
    });
    f.onchange = () => f.files[0]?.text().then(startImport);
    f.click();
  },
  doimport: () => {
    const { out } = importRows();
    out.forEach(t => addTx(t));
    save();
    closeModal();
    ui.tab = "tx";
    ui.month = out.length
      ? monthOf(
          out
            .map(t => t.date)
            .sort()
            .pop()
        )
      : ui.month;
    render();
  },
  exportxlsx: () => {
    try {
      download(
        `moneylens-report-${today()}.xlsx`,
        xlsxBuild(exportBook()),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      toast("Excel report downloaded 📊");
    } catch (e) {
      toast("Couldn't build the Excel file. Try Export CSV instead.");
    }
  },
  exportcsv: () =>
    download(
      "moneylens-transactions.csv",
      "Date,Type,Amount,Category,Account,Note\n" +
        [...state.tx]
          .sort((a, b) => a.date.localeCompare(b.date))
          .map(t =>
            [t.date, t.type, (t.amount / 100).toFixed(2), t.category, t.account, t.note || ""]
              .map(v => `"${String(v).replace(/"/g, '""')}"`)
              .join(",")
          )
          .join("\n"),
      "text/csv"
    ),
  backup: () =>
    download(`moneylens-backup-${today()}.json`, JSON.stringify(state, null, 1), "application/json"),
  restore: () => {
    // Phones: no `accept` filter (iOS and many Android pickers grey out .json files), and the input must be in the page or iOS may drop it.
    const f = Object.assign(document.createElement("input"), { type: "file" });
    f.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(f);
    f.addEventListener("change", async () => {
      try {
        if (f.files && f.files[0]) restoreFromText(await f.files[0].text());
      } catch {
        toast("I couldn't read that file. Try 'Paste backup text' instead.");
      }
      f.remove();
    });
    f.addEventListener("cancel", () => f.remove());
    f.click();
    setTimeout(() => f.remove(), 120000);
  },
  restorepaste: () => {
    openModal(`<div class="mhead"><h2 class="gradtext">Paste backup text</h2><p>Open your backup file, select all the text, copy it and paste it here.</p></div>
    <textarea id="bkpaste" rows="8" placeholder='{"tx": [...] ...}' style="width:100%;font-family:var(--font-mono,monospace);font-size:12px" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
    <div class="row" style="margin-top:12px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button type="button" class="btn pri" data-act="restorepasteok">Restore</button></div>`);
    setTimeout(() => $("#bkpaste")?.focus(), 30);
  },
  restorepasteok: () => {
    const t = $("#bkpaste")?.value || "";
    if (!t.trim()) return toast("Paste your backup text first");
    closeModal();
    restoreFromText(t);
  },
});
/* Shared by the file picker and the paste box. Tolerates a BOM and stray text around the JSON. */
function restoreFromText(text) {
  let d;
  try {
    const t = String(text)
      .replace(/^\uFEFF/, "")
      .trim();
    d = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    if (!d || !Array.isArray(d.tx)) throw 0;
  } catch {
    return toast("That doesn't look like a MoneyLens backup.");
  }
  const cloudOn = !!localStorage.getItem("moneylens.cloud.on");
  askConfirm(
    `Replace current data with this backup (${d.tx.length} transactions)?${cloudOn ? " Cloud sync is on, so your other devices will be replaced too." : ""}`,
    () => {
      state = restoreBackup(d);
      if (cloudOn) setReplaceRemote(true);
      save();
      render();
      toast(`Restored ${state.tx.length} transactions`);
    },
    { title: "Restore backup?", yes: "Replace", danger: false }
  );
}
function download(name, text, type) {
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([text], { type })),
    download: name,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
Object.assign(A, {
  sub: el => {
    el.dataset.g === "plan" ? (ui.plan = el.dataset.k) : (ui.ins = el.dataset.k);
    render(true);
  },
  gotab: el => {
    ui.tab = el.dataset.k;
    if (el.dataset.plan) ui.plan = el.dataset.plan;
    if (el.dataset.ins) ui.ins = el.dataset.ins;
    render(true);
    window.scrollTo(0, 0);
  },
  clearday: () => {
    ui.fday = "";
    render();
  },
  dismiss: el => {
    state.dismissed[el.dataset.id] = today();
    save();
    render();
  },
});
