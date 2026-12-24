"use strict";
const GOAL_ICONS = ["🎯", "🏍️", "📱", "✈️", "🏠", "🎓", "💍", "🛡️", "💻", "🎁"];
function goalRing(g, st, size = 74) {
  const C = 2 * Math.PI * 30,
    col =
      st.status === "done"
        ? "var(--good)"
        : st.status === "behind" || st.status === "overdue"
          ? "var(--warn)"
          : "var(--accent)";
  return `<svg viewBox="0 0 70 70" width="${size}" height="${size}" class="gring"><circle cx="35" cy="35" r="30" fill="none" stroke="var(--line)" stroke-width="7"/><circle cx="35" cy="35" r="30" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${((st.pct / 100) * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 35 35)"/><text x="35" y="41" text-anchor="middle" style="font-size:19px">${g.icon}</text></svg>`;
}
const GOAL_STATUS = {
  done: ["good", "Reached 🎉"],
  ontrack: ["good", "On track"],
  behind: ["warn", "Behind"],
  overdue: ["bad", "Past deadline"],
  open: ["", "No deadline"],
};
function goalCard(g) {
  const st = goalStats(g),
    [cls, label] = GOAL_STATUS[st.status];
  const need =
    st.perDay != null && !st.done
      ? `Save <b>${fmt(st.perDay)}</b>/day (about ${fmt(st.perMonth)}/month) to finish by ${dayLabel(g.deadline)}.`
      : "";
  const eta =
    st.eta && !st.done
      ? `At your current pace: ${dayLabel(st.eta)}.`
      : st.saved === 0 && !st.done
        ? "Add your first contribution to see an estimate."
        : "";
  return `<div class="card goal"><div class="row" style="gap:14px;align-items:center">${goalRing(g, st)}<div class="sp" style="min-width:0"><div class="row"><b class="sp" style="overflow:hidden;text-overflow:ellipsis">${esc(g.name)}</b><span class="chip ${cls}">${label}</span></div><div style="font-size:20px;font-weight:800;margin:2px 0">${fmt(st.saved)} <span class="muted" style="font-size:13px;font-weight:500">of ${fmt(g.target)} · ${st.pct}%</span></div><div class="muted" style="font-size:13px">${need} ${eta}</div></div></div>
  <div class="row" style="margin-top:12px;gap:8px">${st.done ? "" : `<button class="btn pri sm" data-act="goaladd" data-id="${g.id}">+ Add money</button>`}<button class="btn sm" data-act="goaledit" data-id="${g.id}">Edit</button><span class="sp"></span><button class="btn sm dang" data-act="goaldel" data-id="${g.id}">Delete</button></div></div>`;
}
PLAN_VIEWS.goals = {
  label: "Goals",
  order: 2,
  render() {
    const gs = state.goals;
    return `<div class="row" style="margin-bottom:12px"><h2 class="sp gradtext" style="margin:0;font-size:22px;font-weight:850">Savings goals</h2><button class="btn pri" data-act="goalnew">+ New goal</button></div>${
      gs.length
        ? `<div class="grid g2">${gs.map(goalCard).join("")}</div><p class="muted" style="font-size:12.5px">Money added to a goal is logged as a "Goal savings" transaction, so it counts as saved (not spent) and still shows in your account balance.</p>`
        : `<div class="card empty"><div style="font-size:40px">🎯</div><p>Saving for something? Set a target and a date and I'll tell you how much to put away each day.</p></div>`
    }`;
  },
};
function goalForm(g = {}) {
  openModal(`<h2>${g.id ? "Edit goal" : "New savings goal"}</h2><form data-form="goal"><input type="hidden" name="id" value="${g.id || ""}">
  <label>What are you saving for?</label><input name="name" required placeholder="e.g. New laptop" value="${esc(g.name || "")}">
  <label>Icon</label><div class="row" style="flex-wrap:wrap;gap:6px">${GOAL_ICONS.map((ic, i) => `<label class="iconpick"><input type="radio" name="icon" value="${ic}" ${(g.icon || GOAL_ICONS[0]) === ic ? "checked" : ""}><span>${ic}</span></label>`).join("")}</div>
  <div class="grid g2" style="gap:10px"><div><label>Target (₹)</label><input name="target" type="number" inputmode="decimal" min="1" step="0.01" required value="${g.target ? g.target / 100 : ""}"></div><div><label>Deadline (optional)</label><input name="deadline" type="date" value="${g.deadline || ""}"></div></div>
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
}
function goalAddForm(g) {
  openModal(`<h2>Add money to ${esc(g.name)}</h2><form data-form="goalcontrib"><input type="hidden" name="id" value="${g.id}">
  <label>Amount (₹)</label><input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required autofocus style="font-size:22px;font-weight:700">
  <label>From account</label><select name="account">${state.accounts.map(a => `<option ${a === state.lastAccount ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
  <div class="row" style="margin-top:16px;gap:8px"><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Add</button></div></form>`);
}
Object.assign(A, {
  goalnew: () => goalForm(),
  goaledit: el => goalForm(state.goals.find(g => g.id === el.dataset.id)),
  goaladd: el => goalAddForm(state.goals.find(g => g.id === el.dataset.id)),
  goaldel: el =>
    askConfirm(
      "The money you added stays in your transactions.",
      () => {
        state.tx.filter(t => t.goalId === el.dataset.id).forEach(t => updateTx(t.id, { goalId: undefined }));
        removeEntity("goals", el.dataset.id);
        save();
        render();
      },
      { title: "Delete this goal?" }
    ),
});
FORMS.goal = f => {
  const target = toPaise(f.target);
  if (!(target > 0) || !f.name.trim()) return;
  if (f.id)
    updateEntity("goals", f.id, { name: f.name.trim(), icon: f.icon, target, deadline: f.deadline || "" });
  else createGoal({ name: f.name.trim(), icon: f.icon, target, deadline: f.deadline });
  save();
  closeModal();
  render();
  celebrate(checkBadgesSaved());
};
FORMS.goalcontrib = f => {
  const amount = toPaise(f.amount),
    g = state.goals.find(x => x.id === f.id);
  if (!(amount > 0) || !g) return;
  const was = goalStats(g).done;
  contributeToGoal(g.id, amount, f.account);
  state.lastAccount = f.account;
  save();
  closeModal();
  render();
  const fresh = checkBadgesSaved();
  if (!was && goalStats(g).done) fresh.unshift({ icon: g.icon, name: `Goal reached: ${g.name}` });
  celebrate(fresh);
  toast(`Added ${fmtE(amount)} to ${esc(g.name)}`);
};
