"use strict";
/* Split picker: "✂️ Split this bill" for Quick add, the full Add form and voice (GPay style).
   Pick who you split with, then Equal / exact ₹ amounts / percentages. You keep whatever is left.
   One state per place (ui.sp.q = Quick add, ui.sp.m = the modal form). The money logic is in domain/split.js. */
const SP_MODES = [
  ["equal", "Equal"],
  ["amount", "₹ Amounts"],
  ["percent", "% Percent"],
];
function spState(ctx) {
  ui.sp = ui.sp || {};
  return (ui.sp[ctx] = ui.sp[ctx] || { on: false, people: [], mode: "equal", vals: {}, includeMe: true });
}
function spReset(ctx) {
  if (ui.sp) delete ui.sp[ctx];
  spRender(ctx);
}
function spRecent() {
  const n = {};
  for (const o of state.owed) n[o.person] = (n[o.person] || 0) + 1;
  return Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .map(x => x[0])
    .slice(0, 8);
}
function splitPicker(ctx, amtSel) {
  return `<div class="spk" data-ctx="${ctx}" data-amt="${amtSel}">${spInner(ctx)}</div>`;
}
function spInner(ctx) {
  const s = spState(ctx);
  if (!s.on)
    return `<button type="button" class="spk-tog" data-act="spktog" data-ctx="${ctx}">✂️ Split this bill with friends</button>`;
  const chips = s.people
    .map(
      p =>
        `<span class="spk-chip"><span class="avatar">${esc(p.charAt(0).toUpperCase())}</span>${esc(p.split(/\s+/)[0])}<button type="button" data-act="spkrm" data-ctx="${ctx}" data-p="${esc(p)}" aria-label="Remove ${esc(p)}">×</button></span>`
    )
    .join("");
  const recent = spRecent()
    .filter(p => !s.people.includes(p))
    .map(
      p =>
        `<button type="button" class="spk-rec" data-act="spkadd" data-ctx="${ctx}" data-p="${esc(p)}">+ ${esc(p.split(/\s+/)[0])}</button>`
    )
    .join("");
  const rows = s.people
    .map(
      p => `<div class="spk-row"><span class="avatar">${esc(p.charAt(0).toUpperCase())}</span><span class="sp">${esc(p)}</span>
      ${
        s.mode === "equal"
          ? ""
          : `<input type="number" inputmode="decimal" min="0" step="0.01" data-spv="${esc(p)}" placeholder="0" value="${esc(s.vals[p] ?? "")}" aria-label="${esc(p)} ${s.mode === "percent" ? "percent" : "amount"}"><span class="spk-unit">${s.mode === "percent" ? "%" : "₹"}</span>`
      }
      <b class="spk-amt" data-share="${esc(p)}">—</b></div>`
    )
    .join("");
  return `<div class="spk-body">
    <div class="spk-head"><b>✂️ Split this bill</b><button type="button" class="spk-off" data-act="spktog" data-ctx="${ctx}">Not splitting</button></div>
    <div class="spk-people">${chips}<span class="spk-addbox"><input class="spk-name" data-ctx="${ctx}" list="spk-names" placeholder="${s.people.length ? "Add another" : "Add a name"}" autocomplete="off" aria-label="Friend's name"><button type="button" class="spk-plus" data-act="spkadd" data-ctx="${ctx}" aria-label="Add friend">+</button></span></div>
    <datalist id="spk-names">${spRecent()
      .map(n => `<option value="${esc(n)}">`)
      .join("")}</datalist>
    ${recent ? `<div class="spk-recent">${recent}</div>` : ""}
    ${
      s.people.length
        ? `<div class="spk-seg" role="tablist">${SP_MODES.map(([k, l]) => `<button type="button" class="${s.mode === k ? "on" : ""}" data-act="spkmode" data-ctx="${ctx}" data-m="${k}">${l}</button>`).join("")}</div>
    ${s.mode === "equal" ? `<label class="spk-me"><input type="checkbox" class="spk-meck" data-ctx="${ctx}" ${s.includeMe ? "checked" : ""}> I'm part of it too (I pay a share)</label>` : ""}
    <div class="spk-rows">${rows}<div class="spk-row spk-you"><span class="avatar">You</span><span class="sp">You</span><b class="spk-amt" data-you>—</b></div></div>`
        : `<div class="spk-hint">Add the friends you shared this with.</div>`
    }
    <div class="spk-sum" data-sum></div></div>`;
}
function spRender(ctx) {
  document.querySelectorAll(`.spk[data-ctx="${ctx}"]`).forEach(box => {
    box.innerHTML = spInner(ctx);
    spPreview(box);
  });
}
function spTotal(box) {
  return toPaise(($(box.dataset.amt)?.value || "0") + "");
}
/* Turns what's typed into a plan (or null while there is nothing to plan). */
function spPlanFor(ctx, total) {
  const s = spState(ctx);
  if (!s.on || !s.people.length) return null;
  const args = { total, people: s.people, includeMe: s.includeMe };
  if (s.mode === "amount") {
    args.custom = {};
    for (const p of s.people) args.custom[p] = toPaise(s.vals[p] || 0);
  }
  if (s.mode === "percent") {
    args.percent = {};
    for (const p of s.people) args.percent[p] = parseFloat(s.vals[p]) || 0;
  }
  return { args, plan: planSplit(args) };
}
/* Live amounts without rebuilding the inputs (so typing keeps its focus). */
function spPreview(box) {
  const ctx = box.dataset.ctx,
    s = spState(ctx);
  if (!s.on) return;
  const total = spTotal(box),
    r = spPlanFor(ctx, total);
  const sum_ = box.querySelector("[data-sum]");
  if (!r) return void (sum_ && (sum_.textContent = ""));
  const set = (sel, v) => {
    const el = box.querySelector(sel);
    if (el) el.textContent = v;
  };
  if (r.plan.error) {
    for (const p of s.people) set(`[data-share="${CSS.escape(p)}"]`, "—");
    set("[data-you]", "—");
    if (sum_) {
      sum_.classList.toggle("bad", total > 0);
      sum_.textContent = total > 0 ? r.plan.error : "Enter the amount above to see the split.";
    }
    return;
  }
  const got = Object.fromEntries(r.plan.shares.map(x => [x.person, x.amount]));
  for (const p of s.people) set(`[data-share="${CSS.escape(p)}"]`, fmtE(got[p] || 0));
  set("[data-you]", fmtE(r.plan.me));
  if (sum_) {
    sum_.classList.remove("bad");
    sum_.innerHTML = `You pay <b>${fmtE(r.plan.me)}</b> · ${r.plan.shares.length ? r.plan.shares.map(x => `${esc(x.person.split(/\s+/)[0])} owes ${fmtE(x.amount)}`).join(" · ") : "nobody owes you"}`;
  }
}
function spPreviewAll() {
  document.querySelectorAll(".spk").forEach(spPreview);
}
function spAddNames(ctx, raw) {
  const s = spState(ctx);
  for (const part of String(raw).split(/,|&|\band\b|\baur\b/i)) {
    const n = canonicalPerson(part.trim());
    if (n && !s.people.includes(n) && s.people.length < 12) s.people.push(n);
  }
}
/* What the form needs at save time: null when not splitting, { error } or the ready plan. */
function readSplitPick(ctx, total) {
  const s = spState(ctx);
  if (!s.on) return null;
  if (!s.people.length) return { error: "Add a friend to split with, or tap “Not splitting”" };
  const { args, plan } = spPlanFor(ctx, total);
  if (plan.error) return { error: plan.error };
  return { ...args, plan };
}

Object.assign(A, {
  spktog: el => {
    const ctx = el.dataset.ctx,
      s = spState(ctx);
    s.on = !s.on;
    spRender(ctx);
    if (s.on) document.querySelector(`.spk-name[data-ctx="${ctx}"]`)?.focus({ preventScroll: true });
  },
  spkadd: el => {
    const ctx = el.dataset.ctx;
    const input = document.querySelector(`.spk-name[data-ctx="${ctx}"]`);
    spAddNames(ctx, el.dataset.p || input?.value || "");
    spRender(ctx);
    document.querySelector(`.spk-name[data-ctx="${ctx}"]`)?.focus({ preventScroll: true });
  },
  spkrm: el => {
    const s = spState(el.dataset.ctx);
    s.people = s.people.filter(p => p !== el.dataset.p);
    delete s.vals[el.dataset.p];
    spRender(el.dataset.ctx);
  },
  spkmode: el => {
    spState(el.dataset.ctx).mode = el.dataset.m;
    spRender(el.dataset.ctx);
  },
});
INPUT_HANDLERS.push(t => {
  if (t.dataset?.spv !== undefined) {
    const box = t.closest(".spk");
    spState(box.dataset.ctx).vals[t.dataset.spv] = t.value;
    spPreview(box);
    return true;
  }
  if (t.id === "qa" || t.id === "f-amount") spPreviewAll();
  return false; // the amount boxes have other listeners too
});
CHANGE_HANDLERS.push(t => {
  if (t.classList?.contains("spk-meck")) {
    spState(t.dataset.ctx).includeMe = t.checked;
    spPreviewAll();
    return true;
  }
  return false;
});
document.addEventListener(
  "keydown",
  e => {
    if (!e.target.classList?.contains("spk-name")) return;
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      e.stopPropagation();
      const ctx = e.target.dataset.ctx;
      spAddNames(ctx, e.target.value);
      spRender(ctx);
      document.querySelector(`.spk-name[data-ctx="${ctx}"]`)?.focus({ preventScroll: true });
    }
  },
  true
);
AFTER_RENDER.push(spPreviewAll);
