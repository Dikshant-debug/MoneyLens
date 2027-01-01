"use strict";
/* Core form submit handlers (transactions, quick add, accounts, categories) and their input/change hooks. */
FORMS.tx = (f, e) => {
  const amount = toPaise(f.amount);
  if (!(amount > 0)) return toast("Enter an amount greater than 0.");
  const rec = {
    type: draft.type,
    amount,
    category: f.category,
    account: f.account,
    note: f.note.trim(),
    date: f.date,
  };
  if (draft.type === "expense") rec.tag = f.tag || "";
  let learned = [];
  const sp = !f.id && draft.type === "expense" ? readSplitPick("m", amount) : null;
  if (sp?.error) return toast(sp.error);
  if (sp && f.repeat) return toast("A split bill can't repeat every month. Turn one of them off.");
  let splitMade = null;
  if (sp) {
    splitMade = createSplit({
      desc: rec.note || rec.category,
      total: amount,
      date: rec.date,
      account: rec.account,
      category: rec.category,
      people: sp.people,
      includeMe: sp.includeMe,
      custom: sp.custom,
      percent: sp.percent,
      tag: rec.tag,
    });
    if (splitMade.error) return toast(splitMade.error);
    spReset("m");
  } else if (f.id) {
    const was = state.tx.find(t => t.id === f.id);
    if (was && was.category !== rec.category) learned = learnedPair(rec.note, rec.category, rec.type);
    updateTx(f.id, rec);
  } else {
    const tx = addTx(rec);
    if (f.repeat) {
      const r = {
        id: uid(),
        type: rec.type,
        amount,
        category: rec.category,
        account: rec.account,
        note: rec.note,
        day: +f.date.slice(8),
        start: monthOf(f.date),
      };
      if (f.manual) r.manual = true;
      state.recurring.push(r);
      updateTx(tx.id, { recurId: r.id, recurMonth: monthOf(f.date) });
    }
  }
  state.lastAccount = f.account;
  save();
  setTimeout(() => autoLearn(learned), 0);
  ui.month = monthOf(f.date);
  const again = e.submitter?.name === "again";
  closeModal();
  render();
  feel("add");
  celebrate(checkBadgesSaved());
  if (splitMade) splitToast(splitMade);
  if (again) txForm({ type: draft.type, date: f.date, account: f.account });
};
/* "Split ₹900 · you pay ₹300 · Rahul ₹300, Meera ₹300" with an Undo that removes the whole split. */
function splitToast(r) {
  const id = r.tx?.splitId || r.entries[0]?.splitId;
  toast(
    `✂️ Split · you pay ${fmtE(r.plan.me)} · ${r.plan.shares.map(s => esc(s.person.split(/\s+/)[0]) + " " + fmtE(s.amount)).join(", ")}`,
    () => {
      removeSplit(id);
      save();
      render();
    }
  );
}
FORMS.quick = f => {
  const amount = toPaise(f.amount);
  if (!(amount > 0)) {
    $("#qa").focus();
    return toast("Enter an amount first");
  }
  const note = f.note.trim(),
    fallback = catsOf("expense")[0]?.name || "Others";
  const category =
    f.cat ||
    guessCategory(note, "expense") ||
    (state.categories.some(c => c.name === "Others") ? "Others" : fallback);
  const account = state.accounts.includes(f.account)
    ? f.account
    : state.accounts.includes(state.lastAccount)
      ? state.lastAccount
      : state.accounts[0];
  const sp = readSplitPick("q", amount);
  if (sp?.error) return toast(sp.error);
  state.lastAccount = account;
  const made = sp
    ? createSplit({
        desc: note || category,
        total: amount,
        date: today(),
        account,
        category,
        people: sp.people,
        includeMe: sp.includeMe,
        custom: sp.custom,
        percent: sp.percent,
        tag: f.impulse ? "impulse" : "",
      })
    : null;
  if (made?.error) return toast(made.error);
  const tx = made
    ? made.tx
    : addTx({
        date: today(),
        type: "expense",
        amount,
        category,
        account,
        note,
        ...(f.impulse ? { tag: "impulse" } : {}),
      });
  const learned =
    f.cat && note && guessCategory(note, "expense", { rulesOnly: true }) !== f.cat
      ? learnedPair(note, f.cat)
      : [];
  save();
  setTimeout(() => autoLearn(learned), 0);
  ui.month = monthOf(today());
  render();
  $(".hero")?.classList.add("pulse");
  $("#qa")?.focus();
  feel("add");
  celebrate(checkBadgesSaved());
  if (made) {
    spReset("q");
    return splitToast(made);
  }
  toast(
    `Added ${fmtE(amount)} · ${catInfo(category).icon} ${esc(category)}${state.accounts.length > 1 ? " · " + esc(account) : ""}`,
    () => {
      removeTx(tx.id);
      save();
      render();
    }
  );
};
FORMS.addacc = f => {
  const n = f.n.trim();
  if (n && !state.accounts.includes(n)) {
    state.accounts.push(n);
    save();
    render();
  }
};
FORMS.renacc = f => {
  const err = renameAccount(f.old, f.n);
  if (err) return toast(err);
  save();
  closeModal();
  render();
  toast(`Renamed to ${esc(f.n.trim())}`);
};
FORMS.addcat = f => {
  const n = f.n.trim();
  if (n && !state.categories.some(c => c.name === n)) {
    state.categories.push({
      name: n,
      icon: f.icon || "🏷️",
      color:
        "#" +
        Math.floor(Math.random() * 0xffffff)
          .toString(16)
          .padStart(6, "0"),
      type: f.type,
      saving: !!f.saving,
    });
    save();
    render();
  }
};

INPUT_HANDLERS.push(t => {
  if (t.id === "q") {
    ui.q = t.value;
    const pos = t.selectionStart;
    render();
    const n = $("#q");
    n.focus();
    n.setSelectionRange(pos, pos);
  } else if (t.id === "qn") {
    if (!ui.qTouched) {
      const g = guessCategory(t.value, "expense");
      $("#qc").value = "";
      markChip(g);
    }
    updateQPrev();
  } else if (t.id === "f-note" && draft && !draft.catTouched) {
    const g = guessCategory(t.value, draft.type);
    if (g) $("#f-cat").value = g;
  } else return false;
  return true;
});
CHANGE_HANDLERS.push(t => {
  if (t.id === "fcat") ui.fcat = t.value;
  else if (t.id === "ftype") ui.ftype = t.value;
  else if (t.id === "ftag") ui.ftag = t.value;
  else if (t.id === "f-cat" && draft) {
    draft.catTouched = true;
    return true;
  } else if (t.dataset.budget) {
    const v = toPaise(t.value);
    if (v > 0) state.budgets[t.dataset.budget] = v;
    else delete state.budgets[t.dataset.budget];
    save();
    const y = scrollY;
    render();
    scrollTo(0, y);
    return true;
  } else if (t.dataset.sms && smsState) {
    const [n, f] = t.dataset.sms.split(":"),
      i = smsState.items[+n];
    i[f] = t.type === "checkbox" ? t.checked : t.value;
    if (f === "on") renderSMSReview();
    return true;
  } else if (t.dataset.myname !== undefined) {
    state.name = properName(t.value);
    save();
    return true;
  } else if (t.dataset.rule) {
    state.rules[t.dataset.rule] = t.value.trim();
    save();
    return true;
  } else if (t.dataset.imp && imp) {
    const k = t.dataset.imp;
    imp[k] = t.type === "checkbox" ? t.checked : k === "account" ? t.value : t.value === "" ? "" : +t.value;
    renderImport();
    return true;
  } else return false;
  render();
  return true;
});

/* Saves the badge unlocks that the last change caused, and returns them for celebrate(). */
function checkBadgesSaved() {
  const fresh = checkBadges();
  if (fresh.length) save();
  return fresh;
}
