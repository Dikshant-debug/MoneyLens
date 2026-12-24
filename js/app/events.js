"use strict";
/* Generic event plumbing only. Features register handlers in registry.js tables. */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const f = A[el.dataset.act];
  if (f) {
    if (el.tagName === "A") e.preventDefault();
    f(el, e);
  }
});
document.addEventListener("submit", e => {
  const form = e.target.closest("[data-form]");
  if (!form) return;
  e.preventDefault();
  FORMS[form.dataset.form]?.(Object.fromEntries(new FormData(form)), e, form);
});
document.addEventListener("input", e => {
  for (const h of INPUT_HANDLERS) if (h(e.target, e)) return;
});
document.addEventListener("change", e => {
  for (const h of CHANGE_HANDLERS) if (h(e.target, e)) return;
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
  if (
    e.key.toLowerCase() === "n" &&
    !e.metaKey &&
    !e.ctrlKey &&
    !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) &&
    !$("#modal").innerHTML
  ) {
    e.preventDefault();
    A.add();
  }
});
