"use strict";
INS_VIEWS.calendar = {
  label: "Calendar",
  order: 2,
  render() {
    const m = ui.month,
      h = heatmapData(m),
      tod = today(),
      tb = dailyTarget(m);
    const cells = [
      ...Array(h.offset).fill('<div class="hday pad"></div>'),
      ...h.cells.map(c => {
        const lvl = c.value === 0 ? 0 : Math.min(4, 1 + Math.floor(c.t * 3.999));
        const over = tb && c.value > tb ? " over" : "";
        return `<button class="hday tipt l${lvl}${over}${c.date === tod ? " today" : ""}" data-act="dayopen" data-d="${c.date}" data-tip="${esc(`<b>${dayLabel(c.date)}</b><br>${c.value ? fmt(c.value) + " spent" : "No spending"}${tb && c.value > tb ? `<br><span class=\"bad\">over ${fmt(tb)} target</span>` : ""}`)}" ${c.date > tod ? "disabled" : ""}><span>${c.day}</span><i>${c.value ? short(c.value) : ""}</i></button>`;
      }),
    ];
    const worst = h.cells.reduce((a, c) => (c.value > a.value ? c : a), { value: 0 });
    return `${monthBar()}<div class="card"><h3>Spending calendar</h3><div class="hgrid">${["S", "M", "T", "W", "T", "F", "S"].map(d => `<div class="hdow">${d}</div>`).join("")}${cells.join("")}</div>
    <div class="row hlegend"><span class="muted">less</span>${[0, 1, 2, 3, 4].map(l => `<span class="hday l${l} sw"></span>`).join("")}<span class="muted">more</span><span class="sp"></span>${tb ? `<span class="muted"><span class="hday l1 over sw"></span> over ${fmt(tb)}/day</span>` : ""}</div>
    <div class="muted" style="font-size:13px;margin-top:8px">${h.total ? `Heaviest day: <b>${dayLabel(worst.date)}</b> (${fmt(worst.value)}). Tap a day to see what you bought.` : "No spending this month."}</div></div>`;
  },
};
A.dayopen = el => {
  ui.fday = el.dataset.d;
  ui.fcat = ui.ftype = ui.ftag = ui.q = "";
  ui.tab = "tx";
  render(true);
  scrollTo(0, 0);
};
