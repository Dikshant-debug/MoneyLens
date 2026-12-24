"use strict";
/* Hover/tap tooltips: charts put the tooltip's HTML in data-tip (escaped); ui/tooltip.js shows it. */
const tipAttr = html => `data-tip="${esc(html)}"`;
function donut(data, total) {
  let acc = 0;
  const arcs = data
    .map(d => {
      const p = total ? (d.value / total) * 100 : 0;
      const el = `<circle class="arc tipt" ${tipAttr(`<b>${esc(d.label)}</b><br>${fmt(d.value)} · ${Math.round(p)}% of spending`)} r="15.9155" cx="21" cy="21" fill="none" stroke="${d.color}" stroke-width="6" stroke-dasharray="${p.toFixed(3)} ${(100 - p).toFixed(3)}" stroke-dashoffset="${(25 - acc).toFixed(3)}"></circle>`;
      acc += p;
      return el;
    })
    .join("");
  return `<svg viewBox="0 0 42 42" width="170" height="170" style="flex:none"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--bg)" stroke-width="6"/>${arcs}<text x="21" y="20.5" text-anchor="middle" style="font-size:3.6px;font-weight:800;fill:var(--text)">${short(total)}</text><text x="21" y="25" text-anchor="middle" style="font-size:2.6px">spent</text></svg>`;
}
const GRADS = `<defs><linearGradient id="gbar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#ec4899"/></linearGradient><linearGradient id="gline" x1="0" x2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#ec4899"/></linearGradient><linearGradient id="garea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a78bfa" stop-opacity=".45"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></linearGradient></defs>`;
function barTip(values, labels, i, o) {
  const v = values[i],
    tot = values.reduce((a, b) => a + b, 0),
    name = o.tipLabel ? o.tipLabel(labels[i], i) : labels[i];
  let extra = "";
  if (o.delta && i > 0 && values[i - 1] > 0) {
    const d = ((v - values[i - 1]) / values[i - 1]) * 100;
    extra = `<br><span class="${d > 0 ? "bad" : "good"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(0)}% vs previous</span>`;
  } else if (o.share && tot) extra = `<br>${pct(v, tot)}% of the month`;
  return `<b>${esc(name)}</b><br>${v ? fmt(v) : "Nothing spent"}${extra}`;
}
function bars(values, labels, o = {}) {
  const W = 600,
    H = 190,
    L = 38,
    B = 22,
    T = 8,
    max = Math.max(1, ...values),
    n = values.length,
    bw = (W - L) / n;
  const grid = [0, 0.5, 1]
    .map(f => {
      const y = T + (H - T - B) * (1 - f);
      return `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L - 4}" y="${y + 3}" text-anchor="end">${short(max * f)}</text>`;
    })
    .join("");
  const rects = values
    .map((v, i) => {
      const h = ((H - T - B) * v) / max,
        x = L + i * bw + bw * 0.15,
        y = H - B - h;
      return `<g class="bargrp tipt" ${tipAttr(barTip(values, labels, i, o))}><rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent"/><rect class="grow" style="--d:${i}" x="${x}" y="${y}" width="${bw * 0.7}" height="${Math.max(h, v ? 1.5 : 0)}" rx="3" fill="url(#gbar)" opacity="${i === o.hi ? 1 : 0.55}"/></g>`;
    })
    .join("");
  const step = Math.ceil(n / 12);
  const xl = labels
    .map((l, i) =>
      i % step === 0
        ? `<text x="${L + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xlab ? o.xlab(l, i) : l)}</text>`
        : ""
    )
    .join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%">${GRADS}${grid}${rects}${xl}</svg>`;
}
function lines(series, n, budget, o = {}) {
  const W = 600,
    H = 190,
    L = 38,
    B = 22,
    T = 8;
  const max = Math.max(1, budget || 0, ...series.flatMap(s => s.pts.filter(v => v != null)));
  const X = i => L + ((W - L) * i) / Math.max(1, n - 1),
    Y = v => T + (H - T - B) * (1 - v / max);
  const grid = [0, 0.5, 1]
    .map(f => {
      const y = T + (H - T - B) * (1 - f);
      return `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L - 4}" y="${y + 3}" text-anchor="end">${short(max * f)}</text>`;
    })
    .join("");
  const paths = series
    .map(s => {
      let d = "",
        pen = false;
      const valid = [];
      s.pts.forEach((v, i) => {
        if (v == null) {
          pen = false;
          return;
        }
        d += `${pen ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)} `;
        pen = true;
        valid.push([X(i), Y(v)]);
      });
      const area =
        s.area && valid.length > 1
          ? `<path class="areafade" d="M${valid[0][0]},${Y(0)} ${valid.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} L${valid.at(-1)[0]},${Y(0)} Z" fill="url(#garea)"/>`
          : "";
      return (
        area +
        `<path ${s.dash ? 'stroke-dasharray="5 4"' : 'class="draw" pathLength="1"'} d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2.6}" stroke-linejoin="round" stroke-linecap="round"/>`
      );
    })
    .join("");
  const bl = budget
    ? `<line x1="${L}" x2="${W}" y1="${Y(budget)}" y2="${Y(budget)}" stroke="var(--bad)" stroke-dasharray="2 4"/><text x="${W}" y="${Y(budget) - 3}" text-anchor="end" style="fill:var(--bad)">budget ${short(budget)}</text>`
    : "";
  const xl = [1, 5, 10, 15, 20, 25, n]
    .filter((d, i, a) => d <= n && a.indexOf(d) === i)
    .map(d => `<text x="${X(d - 1)}" y="${H - 6}" text-anchor="middle">${d}</text>`)
    .join("");
  const cw = (W - L) / Math.max(1, n - 1);
  const hits = Array.from({ length: n }, (_, i) => {
    const rows = series
      .filter(s => s.pts[i] != null)
      .map(s => `${s.name ? esc(s.name) + ": " : ""}<b>${fmt(s.pts[i])}</b>`)
      .join("<br>");
    if (!rows) return "";
    const dots = series
      .map(s =>
        s.pts[i] == null
          ? ""
          : `<circle class="pt" cx="${X(i).toFixed(1)}" cy="${Y(s.pts[i]).toFixed(1)}" r="4" fill="#fff" stroke="${s.dash ? "var(--muted)" : "#8b5cf6"}" stroke-width="2.5"/>`
      )
      .join("");
    return `<g class="hit tipt" ${tipAttr(`<b>${esc(o.xname ? o.xname(i) : i + 1)}</b><br>${rows}`)}><rect x="${(X(i) - cw / 2).toFixed(1)}" y="${T}" width="${cw.toFixed(1)}" height="${H - T - B}" fill="transparent"/><line class="guide" x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${T}" y2="${H - B}"/>${dots}</g>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%">${GRADS}${grid}${bl}${paths}${xl}${hits}</svg>`;
}

/* Balance over time (can go below zero). points: [{date, balance, events:[{name,amount}]}] */
function balanceChart(points) {
  const W = 600,
    H = 210,
    L = 44,
    B = 24,
    T = 10,
    n = points.length,
    vals = points.map(p => p.balance);
  const hi = Math.max(1, ...vals),
    lo = Math.min(0, ...vals),
    span = hi - lo || 1;
  const X = i => L + ((W - L) * i) / Math.max(1, n - 1),
    Y = v => T + (H - T - B) * (1 - (v - lo) / span),
    y0 = Y(0);
  const lab = v => (v < 0 ? "−" : "") + short(Math.abs(v));
  const grid = [lo, lo + span / 2, hi]
    .map(
      v =>
        `<line x1="${L}" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)"/><text x="${L - 4}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${lab(v)}</text>`
    )
    .join("");
  const line = points
    .map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(p.balance).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${X(n - 1).toFixed(1)},${y0.toFixed(1)} L${X(0).toFixed(1)},${y0.toFixed(1)} Z`;
  const neg =
    lo < 0
      ? `<rect x="${L}" y="${y0.toFixed(1)}" width="${W - L}" height="${(H - B - y0).toFixed(1)}" fill="rgba(239,68,68,.09)"/><text x="${W}" y="${(y0 + 12).toFixed(1)}" text-anchor="end" style="fill:var(--bad)">below zero</text>`
      : "";
  const cw = (W - L) / Math.max(1, n - 1);
  const marks = points
    .map((p, i) =>
      p.events.length
        ? `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.balance).toFixed(1)}" r="3.6" fill="${p.events.some(e => e.amount < 0) ? "#ef4444" : "#22c55e"}" stroke="#fff" stroke-width="1.5"/>`
        : ""
    )
    .join("");
  const hits = points
    .map((p, i) => {
      const ev = p.events
        .map(e => `${e.amount < 0 ? "−" : "+"}${fmt(Math.abs(e.amount))} ${esc(e.name)}`)
        .join("<br>");
      const tip = `<b>${dayLabel(p.date)}</b><br>Balance: <b class="${p.balance < 0 ? "bad" : ""}">${p.balance < 0 ? "−" : ""}${fmt(Math.abs(p.balance))}</b>${ev ? "<br>" + ev : ""}`;
      return `<g class="hit tipt" ${tipAttr(tip)}><rect x="${(X(i) - cw / 2).toFixed(1)}" y="${T}" width="${cw.toFixed(1)}" height="${H - T - B}" fill="transparent"/><line class="guide" x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${T}" y2="${H - B}"/><circle class="pt" cx="${X(i).toFixed(1)}" cy="${Y(p.balance).toFixed(1)}" r="4" fill="#fff" stroke="#8b5cf6" stroke-width="2.5"/></g>`;
    })
    .join("");
  const xl = [0, 7, 14, 21, n - 1]
    .filter((d, i, a) => d < n && a.indexOf(d) === i)
    .map(
      i =>
        `<text x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${+points[i].date.slice(8)} ${shortMonth(monthOf(points[i].date))}</text>`
    )
    .join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%">${GRADS}${neg}${grid}<line x1="${L}" x2="${W}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="var(--muted)" stroke-dasharray="3 3"/><path class="areafade" d="${area}" fill="url(#garea)"/><path class="draw" pathLength="1" d="${line}" fill="none" stroke="url(#gline)" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>${marks}${xl}${hits}</svg>`;
}

/* Actual vs predicted, side by side. rows: [{label, actual (or null), predicted}] */
function compareBars(rows) {
  const W = 600,
    H = 200,
    L = 44,
    B = 24,
    T = 10,
    n = rows.length,
    max = Math.max(1, ...rows.flatMap(r => [r.actual || 0, r.predicted || 0])),
    gw = (W - L) / n,
    bw = Math.min(34, gw * 0.34);
  const Y = v => T + (H - T - B) * (1 - v / max),
    base = Y(0);
  const grid = [0, 0.5, 1]
    .map(
      f =>
        `<line x1="${L}" x2="${W}" y1="${Y(max * f)}" y2="${Y(max * f)}" stroke="var(--line)"/><text x="${L - 4}" y="${Y(max * f) + 3}" text-anchor="end">${short(max * f)}</text>`
    )
    .join("");
  const body = rows
    .map((r, i) => {
      const cx = L + gw * i + gw / 2,
        err = r.actual ? Math.round(((r.predicted - r.actual) / r.actual) * 100) : null;
      const tip = `<b>${esc(r.label)}</b><br>${r.actual != null ? `Actual: ${fmt(r.actual)}<br>` : ""}${r.future ? "Forecast" : "Predicted"}: ${fmt(r.predicted)}${err != null ? `<br>${Math.abs(err) <= 20 ? "✅" : "⚠️"} off by ${Math.abs(err)}% (${err > 0 ? "too high" : "too low"})` : ""}`;
      const a =
        r.actual != null
          ? `<rect class="grow" style="--d:${i}" x="${cx - bw - 1}" y="${Y(r.actual)}" width="${bw}" height="${Math.max(1, base - Y(r.actual))}" rx="3" fill="url(#gbar)"/>`
          : "";
      const p = `<rect x="${r.actual != null ? cx + 1 : cx - bw / 2}" y="${Y(r.predicted)}" width="${bw}" height="${Math.max(1, base - Y(r.predicted))}" rx="3" fill="${r.future ? "rgba(6,182,212,.25)" : "rgba(139,92,246,.12)"}" stroke="${r.future ? "#06b6d4" : "#8b5cf6"}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      return `<g class="bargrp tipt" ${tipAttr(tip)}><rect x="${L + gw * i}" y="${T}" width="${gw}" height="${H - T - B}" fill="transparent"/>${a}${p}<text x="${cx}" y="${H - 6}" text-anchor="middle">${esc(shortMonth(r.month))}</text></g>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%">${GRADS}${grid}${body}</svg>`;
}
