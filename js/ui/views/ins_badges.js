"use strict";
INS_VIEWS.badges = {
  label: "Badges",
  order: 5,
  render() {
    const c = currentChallenge(),
      got = BADGES.filter(b => state.badges[b.id]).length,
      stk = loggingStreak(),
      ut = underTargetStreak();
    return `<div class="card chal ${c.done ? "won" : c.failed ? "lost" : ""}"><h3>This week's challenge</h3><div class="row" style="gap:12px"><div style="font-size:34px">${c.icon}</div><div class="sp"><b>${c.name}</b><div class="muted" style="font-size:13px">${c.desc}</div></div></div><div class="bar" style="margin-top:10px"><i style="width:${c.pct}%;background:${c.failed ? "var(--bad)" : "var(--good)"}"></i></div><div class="muted" style="font-size:13px;margin-top:6px">${c.label}${c.done ? " ✅" : ""}</div><div class="muted" style="font-size:12px;margin-top:4px">${challengesCompleted()} challenge${challengesCompleted() === 1 ? "" : "s"} completed so far</div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card stat c-spent"><h3>Logging streak</h3><div class="v">🔥 ${stk} day${stk === 1 ? "" : "s"}</div></div><div class="card stat c-left"><h3>Under daily target</h3><div class="v">${ut} day${ut === 1 ? "" : "s"}</div><div class="s">in a row${dailyTarget(monthOf(today())) ? " (target " + fmt(dailyTarget(monthOf(today()))) + ")" : ""}</div></div></div>
    <div class="card" style="margin-top:14px"><h3>Badges · ${got}/${BADGES.length}</h3><div class="badges">${BADGES.map(b => `<div class="badge ${state.badges[b.id] ? "on" : ""}"><div class="bi">${state.badges[b.id] ? b.icon : "🔒"}</div><b>${b.name}</b><span>${b.desc}</span>${state.badges[b.id] ? `<em>${dayLabel(state.badges[b.id])}</em>` : ""}</div>`).join("")}</div></div>`;
  },
};
