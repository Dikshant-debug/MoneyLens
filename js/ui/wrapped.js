"use strict";
/* Month wrapped: a tap-through story (tap right = next, left = back, hold = pause) plus a shareable image.
   The numbers come from domain/wrapped.js. */
const WR = { w: null, i: 0, t0: 0, held: false, raf: 0, slides: [] };
const WR_MS = 5500;
const wrM = n => fmt(n); // whole rupees
function wrSlides(w) {
  const mon = monthLabel(w.month);
  const arrow = w.vsPrev === null ? "" : w.vsPrev <= 0 ? "▼" : "▲";
  const cmp =
    w.vsPrev === null
      ? "That's your first month on MoneyLens."
      : `${arrow} ${Math.abs(w.vsPrev)}% ${w.vsPrev <= 0 ? "less" : "more"} than last month`;
  const S = [];
  S.push({
    bg: "b1",
    html: `<div class="wr-k">${esc(mon)}</div><div class="wr-big wr-pop">Your month,<br>wrapped</div><div class="wr-sub">${w.entries} entries on ${w.loggedDays} days. Let's look.</div>`,
  });
  S.push({
    bg: "b2",
    html: `<div class="wr-k">You spent</div><div class="wr-num wr-pop" data-roll="${Math.round(w.spent / 100)}">${wrM(w.spent)}</div><div class="wr-sub ${w.vsPrev !== null && w.vsPrev > 0 ? "up" : "down"}">${cmp}</div>`,
  });
  S.push({
    bg: "b3",
    html: `<div class="wr-k">Where it went</div><div class="wr-emoji wr-pop">${catInfo(w.topCat).icon}</div><div class="wr-big">${esc(w.topCat)}</div><div class="wr-sub"><b>${wrM(w.topAmt)}</b> · ${w.topShare}% of your spending</div>
      <div class="wr-bars2">${[{ name: w.topCat, amt: w.topAmt }, ...w.runners].map(r => `<div><span>${catInfo(r.name).icon} ${esc(r.name)}</span><i style="--p:${Math.round((r.amt / w.topAmt) * 100)}%"></i><b>${wrM(r.amt)}</b></div>`).join("")}</div>`,
  });
  S.push({
    bg: "b4",
    html: `<div class="wr-k">Biggest day</div><div class="wr-big wr-pop">${esc(dayLabel(w.busyDate))}</div><div class="wr-sub"><b>${wrM(w.busyAmt)}</b> in one day</div>
      <div class="wr-k" style="margin-top:34px">Biggest single spend</div><div class="wr-mid">${esc(w.big.note || w.big.category)}</div><div class="wr-sub"><b>${fmtE(w.big.amount)}</b> · ${esc(dayLabel(w.big.date))}</div>`,
  });
  S.push({
    bg: "b5",
    html: `<div class="wr-k">Your habits</div><div class="wr-grid">
      <div><b class="wr-pop">${w.noSpend}</b><span>no-spend day${w.noSpend === 1 ? "" : "s"}</span></div>
      <div><b>${esc(w.wkTop.slice(0, 3))}</b><span>your priciest day</span></div>
      <div><b>${w.weekendPct}%</b><span>spent on weekends</span></div>
      <div><b>${w.impCount ? wrM(w.impAmt) : "₹0"}</b><span>${w.impCount} impulse buy${w.impCount === 1 ? "" : "s"}</span></div></div>
      ${w.fav ? `<div class="wr-sub" style="margin-top:22px">Your regular: <b>${esc(w.fav.name)}</b>, ${w.fav.n} times (${wrM(w.fav.amt)})</div>` : ""}`,
  });
  if (w.kept !== null)
    S.push({
      bg: "b6",
      html: `<div class="wr-k">${w.kept >= 0 ? "You kept" : "You overspent by"}</div><div class="wr-num wr-pop">${wrM(Math.abs(w.kept))}</div><div class="wr-sub">${w.kept >= 0 ? `${w.savedPct}% of the ${wrM(w.income)} you earned` : `You earned ${wrM(w.income)} and spent ${wrM(w.spent)}`}${w.invested ? `<br>Plus ${wrM(w.invested)} invested` : ""}</div>`,
    });
  S.push({
    bg: "b7",
    last: true,
    html: `<div class="wr-k">This month you were</div><div class="wr-emoji wr-pop">${w.who.emoji}</div><div class="wr-big">${esc(w.who.name)}</div><div class="wr-sub">${esc(w.who.line)}</div>
      <div class="wr-actions"><button class="wr-btn pri" data-act="wrshare">Share image</button><button class="wr-btn" data-act="wrclose">Done</button></div>`,
  });
  return S;
}
function wrShow(i) {
  const w = WR.w;
  WR.i = Math.max(0, Math.min(WR.slides.length - 1, i));
  const s = WR.slides[WR.i],
    el = $("#wrapped");
  el.className = "wr " + s.bg;
  el.querySelector(".wr-slide").innerHTML = s.html;
  el.querySelectorAll(".wr-prog i").forEach((b, k) => {
    b.style.setProperty("--fill", k < WR.i ? "100%" : "0%");
  });
  WR.t0 = performance.now();
  el.querySelector("[data-roll]") && wrRoll(el.querySelector("[data-roll]"));
  navigator.vibrate?.(8);
}
function wrRoll(el) {
  const to = +el.dataset.roll,
    t0 = performance.now(),
    reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  const step = now => {
    const k = Math.min(1, (now - t0) / 900);
    el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))) * 100);
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function wrTick(now) {
  if (!$("#wrapped")) return;
  const s = WR.slides[WR.i];
  if (WR.held || s.last) WR.t0 = WR.held ? WR.t0 + 16.7 : WR.t0;
  const k = s.last ? 1 : Math.min(1, (now - WR.t0) / WR_MS);
  const bar = document.querySelectorAll("#wrapped .wr-prog i")[WR.i];
  if (bar) bar.style.setProperty("--fill", k * 100 + "%");
  if (k >= 1 && !s.last) return (wrShow(WR.i + 1), void (WR.raf = requestAnimationFrame(wrTick)));
  WR.raf = requestAnimationFrame(wrTick);
}
function wrOpen(m) {
  const w = monthWrapped(m);
  if (!w) return toast("Add a few more entries and your wrapped will be ready.");
  WR.w = w;
  WR.slides = wrSlides(w);
  document.getElementById("wrapped")?.remove();
  const el = document.createElement("div");
  el.id = "wrapped";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "Month wrapped");
  el.innerHTML = `<div class="wr-prog">${WR.slides.map(() => "<i></i>").join("")}</div><button class="wr-x" data-act="wrclose" aria-label="Close">✕</button><div class="wr-slide"></div><div class="wr-zones"><i data-act="wrprev"></i><i data-act="wrnext"></i></div>`;
  document.body.appendChild(el);
  document.body.classList.add("noscroll");
  el.addEventListener("pointerdown", e => {
    if (!e.target.closest("button")) WR.held = true;
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"])
    el.addEventListener(ev, () => (WR.held = false));
  wrShow(0);
  cancelAnimationFrame(WR.raf);
  WR.raf = requestAnimationFrame(wrTick);
}
function wrClose() {
  cancelAnimationFrame(WR.raf);
  document.getElementById("wrapped")?.remove();
  document.body.classList.remove("noscroll");
}
/* 1080 x 1920 picture of the summary, shared with the phone's share sheet or downloaded. */
function wrCanvas(w) {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, "#4c1d95");
  grad.addColorStop(0.55, "#9d3fc4");
  grad.addColorStop(1, "#ec4899");
  g.fillStyle = grad;
  g.fillRect(0, 0, 1080, 1920);
  g.textAlign = "center";
  g.fillStyle = "rgba(255,255,255,.75)";
  const font = (px, wt = 800) => (g.font = `${wt} ${px}px system-ui,-apple-system,"Segoe UI",sans-serif`);
  font(46, 700);
  g.fillText(monthLabel(w.month).toUpperCase() + " · WRAPPED", 540, 190);
  g.fillStyle = "#fff";
  font(240);
  g.fillText(w.who.emoji, 540, 470);
  font(110);
  g.fillText(w.who.name, 540, 640);
  g.fillStyle = "rgba(255,255,255,.85)";
  font(42, 600);
  g.fillText(w.who.line.length > 52 ? w.who.line.slice(0, 50) + "…" : w.who.line, 540, 710);
  const rows = [
    ["Spent", wrM(w.spent)],
    ["Top category", `${catInfo(w.topCat).icon} ${w.topCat}`],
    ["Biggest day", `${dayLabel(w.busyDate)} · ${wrM(w.busyAmt)}`],
    ["No-spend days", String(w.noSpend)],
    w.kept !== null
      ? [w.kept >= 0 ? "Kept" : "Overspent", wrM(Math.abs(w.kept))]
      : ["Entries", String(w.entries)],
  ];
  rows.forEach(([k, v], i) => {
    const y = 860 + i * 175;
    g.fillStyle = "rgba(255,255,255,.14)";
    g.beginPath();
    g.roundRect ? g.roundRect(90, y - 90, 900, 140, 36) : g.rect(90, y - 90, 900, 140);
    g.fill();
    g.textAlign = "left";
    g.fillStyle = "rgba(255,255,255,.8)";
    font(38, 600);
    g.fillText(k, 130, y);
    g.textAlign = "right";
    g.fillStyle = "#fff";
    font(52);
    g.fillText(v.length > 24 ? v.slice(0, 23) + "…" : v, 950, y + 2);
  });
  g.textAlign = "center";
  g.fillStyle = "rgba(255,255,255,.7)";
  font(40, 700);
  g.fillText("MoneyLens", 540, 1820);
  return c;
}
async function wrShare() {
  const w = WR.w;
  const blob = await new Promise(r => wrCanvas(w).toBlob(r, "image/png"));
  if (!blob) return toast("Couldn't make the image on this browser.");
  const name = `moneylens-wrapped-${w.month}.png`;
  const file = new File([blob], name, { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: `My ${monthLabel(w.month)} wrapped` });
      return;
    }
  } catch (e) {
    if (e.name === "AbortError") return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("Image saved. Share it from your downloads.");
}
Object.assign(A, {
  wrapped: el => wrOpen(el.dataset.m || ui.month),
  wrclose: wrClose,
  wrnext: () => (WR.i >= WR.slides.length - 1 ? wrClose() : wrShow(WR.i + 1)),
  wrprev: () => wrShow(WR.i - 1),
  wrshare: wrShare,
});
document.addEventListener("keydown", e => {
  if (!$("#wrapped")) return;
  if (e.key === "ArrowRight" || e.key === " ") (e.preventDefault(), A.wrnext());
  else if (e.key === "ArrowLeft") (e.preventDefault(), A.wrprev());
  else if (e.key === "Escape") wrClose();
});
/* Home card: this month from the 15th, any finished month, and last month during the first days of a new one. */
HOME_CARDS.push({
  order: 0.5,
  render(m) {
    const cur = monthOf(today());
    let target = null;
    if (m === cur && +today().slice(8) <= 10 && monthWrapped(addMonth(cur, -1))) target = addMonth(cur, -1);
    else if (m < cur || +today().slice(8) >= 15) target = m;
    const w = target && monthWrapped(target);
    if (!w) return "";
    return `<div class="card wrcard" data-act="wrapped" data-m="${target}" role="button" tabindex="0"><span class="wrc-e">🎬</span><div class="sp"><h3 style="margin:0">Your ${esc(monthLabel(target).split(" ")[0])} wrapped</h3><div class="muted" style="font-size:13px">${w.who.emoji} ${esc(w.who.name)} · ${wrM(w.spent)} spent. Tap to watch.</div></div><b class="wrc-go">▶</b></div>`;
  },
});
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("wrcard")) {
    e.preventDefault();
    A.wrapped(e.target);
  }
});
