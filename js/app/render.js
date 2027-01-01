"use strict";
let lastVals = {};
function render(animate) {
  renderTabs();
  renderBanner();
  ui.qTouched = false;
  const main = $("#main");
  main.innerHTML = (VIEWS[ui.tab] || VIEWS.dash)();
  main.classList.toggle("enter", !!animate);
  if (animate) {
    lastVals = {};
    document.body.classList.add("switching");
    clearTimeout(render._sw);
    render._sw = setTimeout(() => document.body.classList.remove("switching"), 650);
  }
  main.querySelectorAll(".hero,.card").forEach((c, i) => c.style.setProperty("--i", Math.min(i, 14)));
  runCounts();
  for (const f of AFTER_RENDER) {
    try {
      f();
    } catch (e) {
      console.error(e);
    }
  }
}
