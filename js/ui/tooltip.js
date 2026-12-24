"use strict";
/* One floating tooltip for every chart. Hover on desktop, tap on touch screens. */
(() => {
  const tip = document.createElement("div");
  tip.id = "tip";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  let cur = null;
  const hide = () => {
    tip.classList.remove("on");
    cur = null;
  };
  function place(x, y) {
    const r = tip.getBoundingClientRect(),
      pad = 10;
    let left = x + 14,
      top = y - r.height - 12;
    if (left + r.width > innerWidth - pad) left = x - r.width - 14;
    if (left < pad) left = pad;
    if (top < pad) top = y + 18;
    tip.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
  }
  function show(el, e) {
    if (cur !== el) {
      cur = el;
      tip.innerHTML = el.dataset.tip || el.getAttribute("data-tip") || "";
      tip.classList.add("on");
    }
    place(e.clientX, e.clientY);
  }
  document.addEventListener("pointermove", e => {
    const el = e.target.closest?.("[data-tip]");
    if (!el || e.pointerType === "touch") return hide();
    show(el, e);
  });
  document.addEventListener("pointerdown", e => {
    const el = e.target.closest?.("[data-tip]");
    if (!el) return hide();
    if (e.pointerType === "touch") show(el, e);
  });
  document.addEventListener("scroll", hide, { passive: true, capture: true });
  document.addEventListener("pointerleave", hide);
  document.addEventListener("keydown", e => e.key === "Escape" && hide());
  AFTER_RENDER.push(hide);
})();
