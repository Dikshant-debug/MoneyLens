"use strict";
if (state.theme) document.documentElement.dataset.theme = state.theme;
applyRecurring();
if (tidyOwedNames()) save();
if (matchMedia("(hover:hover)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.addEventListener("pointermove", e => {
    const c = e.target.closest?.(".card,.hero");
    if (!c) return;
    const r = c.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    c.style.setProperty("--mx", x + "px");
    c.style.setProperty("--my", y + "px");
    if (c.classList.contains("stat")) {
      c.style.setProperty("--rx", ((y / r.height - 0.5) * -7).toFixed(2) + "deg");
      c.style.setProperty("--ry", ((x / r.width - 0.5) * 9).toFixed(2) + "deg");
    }
  });
  document.addEventListener("pointerout", e => {
    const c = e.target.closest?.(".stat");
    if (c && !c.contains(e.relatedTarget)) {
      c.style.setProperty("--rx", "0deg");
      c.style.setProperty("--ry", "0deg");
    }
  });
}
render(true);

resumeCloud();

setTimeout(() => autoLearn(), 500);

/* Footer credit: the name drops in letter by letter when it scrolls into view, then keeps a colour wave going. */
(function creditAnimation() {
  const b = document.querySelector(".credit b");
  if (!b) return;
  const name = b.textContent;
  b.setAttribute("aria-label", name);
  b.innerHTML = [...name]
    .map((ch, i) =>
      ch === " "
        ? `<span class="sp" aria-hidden="true">&nbsp;</span>`
        : `<span class="ch" aria-hidden="true" style="--i:${i}">${ch}</span>`
    )
    .join("");
  const go = () => b.parentElement.classList.add("in");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) {
        go();
        io.disconnect();
      }
    });
    io.observe(b);
  } else go();
})();

showIntro();
