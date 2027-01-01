"use strict";
/* Tap a card, open its page. Cards opt in with data-go="tab" (+ data-sub, data-ft, data-fc), see goAttrs() in home.js.
   Buttons, links, inputs and anything with its own data-act inside a card keep doing their own job. */
function goTo(tab, sub, filters = {}) {
  ui.tab = tab;
  ui.sel = null;
  if (tab === "plan" && sub) ui.plan = sub;
  if (tab === "insights" && sub) ui.ins = sub;
  if (tab === "tx") {
    ui.q = "";
    ui.ftag = "";
    ui.fday = "";
    ui.ftype = filters.type || "";
    ui.fcat = filters.cat || "";
  }
  render(true);
  window.scrollTo(0, 0);
}
/* The tapped card grows to fill the screen, then fades into the page it opens. */
function cardGo(el) {
  const go = () => goTo(el.dataset.go, el.dataset.sub, { type: el.dataset.ft, cat: el.dataset.fc });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !el.animate) return go();
  haptic("tap");
  const r = el.getBoundingClientRect(),
    cs = getComputedStyle(el);
  const ghost = document.createElement("div");
  ghost.className = "expand-ghost";
  const img = cs.backgroundImage !== "none" ? cs.backgroundImage : "";
  ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius};background-color:${/rgba\(.*,\s*0(\.\d+)?\)$/.test(cs.backgroundColor) ? "var(--card)" : cs.backgroundColor};${img ? `background-image:${img};` : ""}`;
  document.body.appendChild(ghost);
  const bg = getComputedStyle(document.body).backgroundColor;
  const grow = ghost.animate(
    [
      {
        left: r.left + "px",
        top: r.top + "px",
        width: r.width + "px",
        height: r.height + "px",
        borderRadius: cs.borderRadius,
      },
      {
        left: 0,
        top: 0,
        width: innerWidth + "px",
        height: innerHeight + "px",
        borderRadius: "0px",
        backgroundColor: bg,
      },
    ],
    { duration: 260, easing: "cubic-bezier(.3,.8,.2,1)", fill: "forwards" }
  );
  grow.onfinish = () => {
    go();
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).onfinish = () =>
      ghost.remove();
  };
  setTimeout(() => ghost.isConnected && ghost.remove(), 1500); // never leave it behind
}
document.addEventListener("click", e => {
  const el = e.target.closest?.("[data-go]");
  if (!el || e.target.closest("button,a,input,select,textarea,label,[data-act],[data-form]")) return;
  if (String(getSelection?.() || "").length) return; // they were selecting text, not tapping
  cardGo(el);
});
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-go]")) {
    e.preventDefault();
    cardGo(e.target);
  }
});
