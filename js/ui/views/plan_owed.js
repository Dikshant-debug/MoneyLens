"use strict";
PLAN_VIEWS.owed = {
  label: "Owed",
  order: 4,
  render() {
    const t = owedTotals(),
      open = state.owed.filter(o => !o.settled).sort((a, b) => b.date.localeCompare(a.date)),
      done = state.owed
        .filter(o => o.settled)
        .sort((a, b) => (b.settledOn || "").localeCompare(a.settledOn || ""))
        .slice(0, 8);
    const row = o => {
      const left = owedLeft(o),
        part = !o.settled && owedPaid(o) > 0;
      return `<div class="tx owedrow" style="cursor:default"><div class="ico" style="background:${o.dir === "lent" ? "#22c55e22" : "#ef444422"}">${o.dir === "lent" ? "👉" : "👈"}</div><div class="sp" style="min-width:0"><div class="n">${esc(o.person)}</div><div class="m">${o.dir === "lent" ? "you lent" : "you borrowed"}${o.account ? (o.dir === "lent" ? " from " : " into ") + esc(o.account) : ""} · ${dayLabel(o.date)}${o.note ? " · " + esc(o.note) : ""}${part ? ` · ${fmtE(owedPaid(o))} repaid` : ""}</div>${part ? `<div class="gbar thin" style="margin-top:6px"><i style="width:${Math.round((owedPaid(o) / o.amount) * 100)}%"></i></div>` : ""}</div><div class="amt ${o.dir === "lent" ? "good" : ""}">${fmtE(o.settled ? o.amount : left)}${part ? `<div class="m" style="font-weight:500">of ${fmtE(o.amount)}</div>` : ""}</div><div class="oacts">${o.settled ? `<span class="chip">settled</span>` : `<button class="btn sm pri" data-act="owedsettle" data-id="${o.id}">Settle</button><button class="btn sm" data-act="owededit" data-id="${o.id}" aria-label="Edit">✎</button><button class="btn sm dang" data-act="oweddel" data-id="${o.id}" aria-label="Delete">✕</button>`}</div></div>`;
    };
    const people = owedByPerson();
    return `<div class="row" style="margin-bottom:12px"><h2 class="sp gradtext" style="margin:0;font-size:22px;font-weight:850">Money lent &amp; borrowed</h2><button class="btn" data-act="splitnew">✂️ Split a bill</button><button class="btn pri" data-act="owednew">+ Add</button></div>
    <div class="grid g2 owedstats"><div class="card stat c-income"><h3>Friends owe you</h3><div class="v good">${fmt(t.lent)}</div></div><div class="card stat c-spent"><h3>You owe</h3><div class="v ${t.borrowed ? "bad" : ""}">${fmt(t.borrowed)}</div></div></div>
    <div class="card" style="margin-top:14px"><h3>People</h3>${
      people
        .map(p => {
          const mine = open.filter(o => o.person === p.person),
            isOpen = ui.owedOpen?.[p.person] ?? mine.length === 1;
          return `<div class="pgrp ${isOpen ? "open" : ""}"><div class="row personrow" style="gap:10px"><button type="button" class="phead" data-act="owedtog" data-p="${esc(p.person)}" aria-expanded="${isOpen}"><span class="avatar">${esc(p.person.charAt(0).toUpperCase())}</span><span class="sp pname">${esc(p.person)}<small class="muted">${mine.length} ${mine.length === 1 ? "entry" : "entries"}</small></span><span class="pnet"><b class="${p.net > 0 ? "good" : "bad"}">${fmt(Math.abs(p.net))}</b><small class="muted">${p.net > 0 ? "owes you" : "you owe"}</small></span><span class="chev" aria-hidden="true">›</span></button>${p.net > 0 && openLentTo(p.person).length ? `<button class="btn sm wabtn" data-act="owedremind" data-p="${esc(p.person)}" aria-label="Remind ${esc(p.person)}"><span aria-hidden="true">💬</span><span class="rtx"> Remind</span></button>` : ""}</div>${isOpen ? `<div class="pbody">${mine.map(row).join("")}</div>` : ""}</div>`;
        })
        .join("") || '<div class="empty">Nobody owes anybody. Nice.</div>'
    }</div>
    ${done.length ? `<div class="card" style="margin-top:14px"><h3>Recently settled</h3>${done.map(row).join("")}</div>` : ""}
    <p class="muted" style="font-size:12.5px">Entries with an account move that account's balance (lend = out, settle = back in), so net worth stays the same when you lend. Entries without an account only count toward net worth.</p>`;
  },
};
function remindModal(person, tone, phoneNow) {
  const saved = state.owed.find(o => o.person === person && o.phone)?.phone || "";
  const phone = phoneNow ?? saved;
  const text = reminderText(person, tone, state.name);
  openModal(`<div class="mhead"><h2 class="gradtext">Remind ${esc(person.split(/\s+/)[0])}</h2><p>Pick a tone, tweak the words, then send on WhatsApp.</p></div>
  <div class="seg tagseg" style="margin:10px 0">${Object.entries(REMIND_TONES)
    .map(
      ([k, v]) =>
        `<label class="${k === tone ? "on" : ""}" data-act="owedtone" data-p="${esc(person)}" data-t="${k}">${v}</label>`
    )
    .join("")}</div>
  <label>Message</label><textarea id="rm-text" rows="5" style="width:100%">${esc(text)}</textarea>
  <label>${esc(person)}'s WhatsApp number (optional)</label><input id="rm-phone" inputmode="tel" placeholder="e.g. 98765 43210" value="${esc(phone)}">
  <p class="muted" style="font-size:12.5px">Without a number, WhatsApp opens its contact picker. The number is saved on this device only.</p>
  <div class="row" style="margin-top:12px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Close</button><button type="button" class="btn" data-act="owedcopy">Copy</button><button type="button" class="btn pri" data-act="owedsend" data-p="${esc(person)}">💬 WhatsApp</button></div>`);
}
function owedForm(o) {
  const edit = !!o,
    paid = edit ? owedPaid(o) : 0,
    names = [...new Set(state.owed.map(x => x.person))],
    dir = edit ? o.dir : "lent",
    acct = edit ? o.account || "" : (ui.owedAcct ?? state.accounts[0]);
  openModal(`<h2>${edit ? "Edit entry" : "Lent or borrowed"}</h2><form data-form="owed"><input type="hidden" name="id" value="${edit ? o.id : ""}">
  <div class="seg tagseg" style="margin:10px 0"><label class="${dir === "lent" ? "on" : ""}"><input type="radio" name="dir" value="lent" ${dir === "lent" ? "checked" : ""} ${paid ? "disabled" : ""}>👉 I lent</label><label class="${dir === "borrowed" ? "on" : ""}"><input type="radio" name="dir" value="borrowed" ${dir === "borrowed" ? "checked" : ""} ${paid ? "disabled" : ""}>👈 I borrowed</label></div>
  <label>Person</label><input name="person" list="owed-names" required autocomplete="off" placeholder="e.g. Rahul" value="${edit ? esc(o.person) : ""}"><datalist id="owed-names">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
  <div class="grid g2" style="gap:10px"><div><label>Amount (₹)</label><input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${edit ? o.amount / 100 : ""}"></div><div><label>Date</label><input name="date" type="date" value="${edit ? o.date : today()}" required></div></div>
  <label>Account</label><select name="account"><option value="">None, don't change any balance</option>${state.accounts.map(a => `<option ${a === acct ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
  <p class="muted" style="font-size:12.5px;margin:4px 0 0">Lending takes the money out of this account; borrowing puts it in. Repayments go back where you choose when you settle.</p>
  ${paid ? `<p class="muted" style="font-size:12.5px;margin:4px 0 0">${fmtE(paid)} already repaid, so the amount can't go below that and the direction is locked.</p>` : ""}
  <label>Note (optional)</label><input name="note" placeholder="e.g. movie tickets" value="${edit ? esc(o.note || "") : ""}">
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
}
function splitForm() {
  const names = [...new Set(state.owed.map(x => x.person))];
  openModal(`<div class="mhead"><h2 class="gradtext">Split a bill</h2><p>You paid, your friends owe you their share. Add it once and each friend appears in Owed.</p></div>
  <form data-form="split">
  <label>What was it?</label><input name="desc" required placeholder="e.g. Dinner at Toit" autocomplete="off">
  <div class="grid g2" style="gap:10px"><div><label>Total paid (₹)</label><input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></div><div><label>Date</label><input name="date" type="date" value="${today()}" required></div></div>
  <div class="grid g2" style="gap:10px"><div><label>Paid from</label><select name="account">${state.accounts.map(a => `<option ${a === (state.lastAccount || state.accounts[0]) ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></div><div><label>Category</label><select name="category">${state.categories.map(c => `<option ${c.name === "Food & Dining" ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div></div>
  <label>Split with (separate names with commas)</label><input name="people" required placeholder="e.g. Rahul, Meera" autocomplete="off" list="split-names"><datalist id="split-names">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
  <div class="seg tagseg" style="margin:12px 0 6px"><label class="on"><input type="radio" name="mode" value="equal" checked>Equally</label><label><input type="radio" name="mode" value="custom">Custom amounts</label></div>
  <label class="row incme" style="gap:8px;text-transform:none;font-size:14px"><input type="checkbox" name="includeMe" checked style="width:auto"> I'm part of the split (I pay a share too)</label>
  <div id="split-custom" class="grid" style="gap:8px;margin-top:8px"></div>
  <div id="split-preview" class="splitprev muted">Fill in the total and names to see the split.</div>
  <div class="row" style="margin-top:14px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Add split</button></div></form>`);
}
/* Reads the split form, shows the live preview and the per-person boxes for custom splits. */
function splitFormState(form) {
  const f = Object.fromEntries(new FormData(form));
  const people = (f.people || "")
    .split(",")
    .map(x => x.trim())
    .filter(Boolean)
    .map(canonicalPerson);
  const custom = {};
  if (f.mode === "custom")
    for (const inp of form.querySelectorAll("#split-custom input"))
      custom[inp.dataset.p] = toPaise(inp.value || 0);
  return {
    f,
    people,
    total: toPaise(f.amount || 0),
    includeMe: !!f.includeMe,
    custom: f.mode === "custom" ? custom : null,
  };
}
function refreshSplit(form, rebuild) {
  const st = splitFormState(form);
  const box = form.querySelector("#split-custom");
  if (rebuild) {
    const keep = Object.fromEntries([...box.querySelectorAll("input")].map(i => [i.dataset.p, i.value]));
    box.innerHTML =
      st.f.mode === "custom"
        ? [...new Set(st.people)]
            .map(
              p =>
                `<div class="row" style="gap:10px"><span class="avatar" style="width:28px;height:28px;font-size:12px">${esc(p.charAt(0))}</span><span class="sp">${esc(p)}</span><input type="number" inputmode="decimal" min="0" step="0.01" data-p="${esc(p)}" placeholder="₹" style="width:110px" value="${esc(keep[p] || "")}"></div>`
            )
            .join("")
        : "";
  }
  const inc = form.querySelector(".incme");
  if (inc) inc.style.display = st.f.mode === "custom" ? "none" : "";
  const prev = form.querySelector("#split-preview");
  const plan = planSplit(st);
  prev.innerHTML = plan.error
    ? esc(st.total > 0 && st.people.length ? plan.error : "Fill in the total and names to see the split.")
    : `<b>You pay ${fmtE(plan.me)}</b> · ${plan.shares.map(s => `${esc(s.person.split(/\s+/)[0])} ${fmtE(s.amount)}`).join(" · ")}`;
}
function settleForm(o) {
  const left = owedLeft(o),
    lent = o.dir === "lent";
  openModal(`<div class="mhead"><h2 class="gradtext">${lent ? esc(o.person.split(/\s+/)[0]) + " paid you back" : "You paid " + esc(o.person.split(/\s+/)[0])}</h2><p>${fmtE(left)} still ${lent ? "owed to you" : "owed by you"}. Change the amount for a part payment.</p></div>
  <form data-form="owedpay"><input type="hidden" name="id" value="${o.id}">
  <div class="grid g2" style="gap:10px"><div><label>Amount (₹)</label><input name="amount" type="number" inputmode="decimal" min="0.01" max="${left / 100}" step="0.01" required value="${left / 100}"></div><div><label>Date</label><input name="date" type="date" value="${today()}" required></div></div>
  <label>${lent ? "Received into" : "Paid from"}</label><select name="account"><option value="">None, don't change any balance</option>${state.accounts.map(a => `<option ${a === (o.account || "") ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
}
Object.assign(A, {
  owedtog: el => {
    const p = el.dataset.p,
      cur = ui.owedOpen?.[p] ?? state.owed.filter(o => !o.settled && o.person === p).length === 1;
    (ui.owedOpen ||= {})[p] = !cur;
    render();
  },
  owednew: () => owedForm(),
  splitnew: () => splitForm(),
  owededit: el => owedForm(state.owed.find(x => x.id === el.dataset.id)),
  owedsettle: el => {
    const o = state.owed.find(x => x.id === el.dataset.id);
    if (o) settleForm(o);
  },
  owedremind: el => remindModal(el.dataset.p, "gentle"),
  owedtone: el => remindModal(el.dataset.p, el.dataset.t, $("#rm-phone")?.value),
  owedsend: el => {
    const person = el.dataset.p,
      text = $("#rm-text").value.trim(),
      phone = $("#rm-phone").value.trim();
    if (!text) return;
    if (phone && !waNumber(phone)) return toast("That phone number doesn't look right");
    if (phone) {
      for (const o of state.owed.filter(x => x.person === person && x.phone !== phone))
        updateEntity("owed", o.id, { phone });
      save();
    }
    window.open(waLink(phone, text), "_blank", "noopener");
  },
  owedcopy: async el => {
    await copyText($("#rm-text").value);
    toast("Message copied");
  },
  oweddel: el =>
    askConfirm("This removes the entry. If it was tied to an account, that balance changes back.", () => {
      removeEntity("owed", el.dataset.id);
      save();
      render();
    }),
});
FORMS.owed = f => {
  const amount = toPaise(f.amount);
  if (!(amount > 0) || !f.person.trim()) return;
  const person = canonicalPerson(f.person);
  ui.owedAcct = f.account || "";
  (ui.owedOpen ||= {})[person] = true;
  if (f.id) {
    const o = state.owed.find(x => x.id === f.id);
    if (!o) return;
    const paid = owedPaid(o);
    if (amount < paid) return toast(`Amount can't be less than the ${fmtE(paid)} already repaid`);
    const done = paid > 0 && amount === paid;
    updateEntity("owed", o.id, {
      person,
      amount,
      date: f.date,
      note: f.note.trim(),
      account: f.account || "",
      dir: f.dir || o.dir,
      settled: done || (o.settled && paid >= amount),
      settledOn: done ? owedPayments(o).at(-1).date : o.settledOn,
    });
  } else
    addEntity("owed", {
      person,
      amount,
      dir: f.dir,
      date: f.date,
      note: f.note.trim(),
      ...(f.account ? { account: f.account } : {}),
      settled: false,
    });
  save();
  closeModal();
  render();
};
FORMS.split = (f, _e, form) => {
  const st = splitFormState(form);
  const r = createSplit({
    desc: f.desc,
    total: st.total,
    date: f.date,
    account: f.account,
    category: f.category,
    people: st.people,
    includeMe: st.includeMe,
    custom: st.custom,
  });
  if (r.error) return toast(r.error);
  state.lastAccount = f.account;
  save();
  closeModal();
  render();
  toast(
    `Split added. ${r.plan.shares.length} friend${r.plan.shares.length === 1 ? "" : "s"} now owe you ${fmtE(sum(r.plan.shares, x => x.amount))}`
  );
};
FORMS.owedpay = f => {
  const o = state.owed.find(x => x.id === f.id);
  const amount = toPaise(f.amount);
  if (!o || !(amount > 0)) return;
  if (amount > owedLeft(o)) return toast(`Only ${fmtE(owedLeft(o))} is left`);
  payOwed(o.id, amount, f.date, f.account);
  save();
  closeModal();
  render();
  celebrate(checkBadgesSaved());
  const left = owedLeft(state.owed.find(x => x.id === o.id));
  toast(
    `${left ? fmtE(amount) + " recorded. " + fmtE(left) + " still " + (o.dir === "lent" ? "owed" : "to pay") : "Settled"}${f.account ? ". " + esc(f.account) + " updated" : ""}`,
    () => {
      undoPayOwed(o.id);
      save();
      render();
    }
  );
};
INPUT_HANDLERS.push(t => {
  const form = t.closest?.("form[data-form=split]");
  if (!form) return false;
  refreshSplit(form, t.name === "people" || t.name === "amount");
  return true;
});
CHANGE_HANDLERS.push(t => {
  const form = t.closest?.("form[data-form=split]");
  if (form) {
    if (t.name === "mode")
      t.closest(".seg")
        ?.querySelectorAll("label")
        .forEach(l => l.classList.toggle("on", l.contains(t) && t.checked));
    refreshSplit(form, t.name === "mode" || t.name === "people");
    return true;
  }
  if (t.name === "dir" || t.name === "tag") {
    t.closest(".seg")
      ?.querySelectorAll("label")
      .forEach(l => l.classList.toggle("on", l.contains(t) && t.checked));
    return true; // purely visual
  }
  return false;
});
