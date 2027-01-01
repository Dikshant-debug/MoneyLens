"use strict";
function runCounts() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-count]").forEach(el => {
    const to = +el.dataset.count,
      key = el.dataset.key,
      had = lastVals[key] !== undefined, // shown before in this view: a live change rolls, a first look counts up
      from = lastVals[key] ?? 0;
    lastVals[key] = to;
    if (reduce || from === to) {
      el.textContent = fmt(to);
      return;
    }
    if (key === "hero" && had && el.animate) return rollNumber(el, from, to);
    const t0 = performance.now(),
      dur = 950;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur),
        e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
      else if (el.isConnected) el.textContent = fmt(to);
    };
    requestAnimationFrame(step);
  });
}
let toastTimer,
  undoFn = null;
function toast(msg, undo, action) {
  undoFn = undo || (action && action.fn) || null;
  const t = $("#toast");
  t.innerHTML = `<span>${msg}</span>${undo ? '<button data-act="undo">Undo</button>' : action ? `<button data-act="undo">${action.label}</button>` : ""}`;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), action ? 9000 : 5000);
}

/* Confetti + toast for newly unlocked badges. fresh = [{icon,name}] */
function celebrate(fresh) {
  if (!fresh || !fresh.length) return;
  feel("win");
  toast(
    `${fresh[0].icon} Unlocked: ${esc(fresh[0].name)}${fresh.length > 1 ? ` (+${fresh.length - 1} more)` : ""}`
  );
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div");
  box.className = "confetti";
  const cols = ["#8b5cf6", "#ec4899", "#f59e0b", "#22c55e", "#06b6d4"];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement("i");
    p.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-delay:${Math.random() * 0.35}s;animation-duration:${1.4 + Math.random() * 1.1}s;transform:rotate(${Math.random() * 360}deg)`;
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3000);
}
