"use strict";
let lastVals = {};
function render(animate) {
  renderTabs();
  renderBanner();
  ui.qTouched = false;
  const main = $("#main");
  main.innerHTML = (VIEWS[ui.tab] || VIEWS.dash)();
  main.classList.toggle("enter", !!animate);
  if (animate) lastVals = {};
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
