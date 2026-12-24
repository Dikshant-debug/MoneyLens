"use strict";
/* Pretty dropdowns. On desktop every <select> is replaced by a styled button + list (the real <select>
   stays in the page, hidden, so forms and change handlers keep working). On phones the native picker
   is kept: it's nicer there. */
(() => {
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  let list = null,
    owner = null,
    active = -1;
  const lbl = sel => sel.options[sel.selectedIndex]?.textContent.trim() || "";
  const btnOf = sel => sel.parentElement?.querySelector(":scope > .dd-btn");
  function refresh(sel) {
    const b = btnOf(sel);
    if (!b) return;
    const t = b.querySelector(".dd-txt"),
      txt = lbl(sel) || "Select…";
    if (t.textContent !== txt) t.textContent = txt; // only write on change, or the observer below would loop forever
    b.disabled = sel.disabled;
  }
  function enhance(sel) {
    if (sel.dataset.dd || sel.multiple || sel.size > 1) return;
    sel.dataset.dd = "1";
    const wrap = document.createElement("div");
    wrap.className = "dd";
    if (sel.style.width) wrap.style.width = sel.style.width;
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add("dd-native");
    sel.tabIndex = -1;
    sel.setAttribute("aria-hidden", "true");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dd-btn";
    b.setAttribute("aria-haspopup", "listbox");
    b.innerHTML = `<span class="dd-txt"></span><svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    wrap.insertBefore(b, sel);
    refresh(sel);
  }
  function close(focus) {
    if (!list) return;
    const b = btnOf(owner);
    b?.classList.remove("open");
    list.remove();
    list = null;
    if (focus) b?.focus();
    owner = null;
  }
  function highlight(i) {
    const items = [...list.children];
    active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((e, k) => e.classList.toggle("act", k === active));
    items[active]?.scrollIntoView({ block: "nearest" });
  }
  function choose(i) {
    const sel = owner,
      opt = sel.options[i];
    if (!opt || opt.disabled) return;
    close(true);
    if (sel.selectedIndex !== i) {
      sel.selectedIndex = i;
      refresh(sel);
      sel.dispatchEvent(new Event("input", { bubbles: true }));
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  function open(sel) {
    if (list && owner === sel) return close(true);
    close();
    owner = sel;
    const b = btnOf(sel),
      r = b.getBoundingClientRect();
    list = document.createElement("div");
    list.className = "dd-list";
    list.setAttribute("role", "listbox");
    list.innerHTML = [...sel.options]
      .map(
        (o, i) =>
          `<div class="dd-opt${i === sel.selectedIndex ? " sel" : ""}${o.disabled ? " off" : ""}" role="option" data-i="${i}">${esc(o.textContent.trim())}</div>`
      )
      .join("");
    document.body.appendChild(list);
    const h = Math.min(list.scrollHeight, 300),
      below = innerHeight - r.bottom - 12,
      up = below < h && r.top > below;
    list.style.minWidth = Math.max(r.width, 180) + "px";
    list.style.maxHeight = Math.max(140, Math.min(300, up ? r.top - 12 : below)) + "px";
    list.style.left = Math.max(8, Math.min(r.left, innerWidth - Math.max(r.width, 180) - 8)) + "px";
    list.style[up ? "bottom" : "top"] = (up ? innerHeight - r.top + 6 : r.bottom + 6) + "px";
    list.classList.toggle("up", up);
    b.classList.add("open");
    highlight(Math.max(0, sel.selectedIndex));
  }
  document.addEventListener("click", e => {
    const b = e.target.closest(".dd-btn");
    if (b) {
      e.preventDefault();
      const sel = b.parentElement.querySelector("select");
      if (!sel.disabled) open(sel);
    } else if (e.target.closest(".dd-opt")) {
      const o = e.target.closest(".dd-opt");
      if (!o.classList.contains("off")) choose(+o.dataset.i);
    } else if (list) close();
  });
  document.addEventListener("pointermove", e => {
    const o = e.target.closest?.(".dd-opt");
    if (o && list) highlight(+o.dataset.i);
  });
  // capture phase so Esc/arrows are handled before the modal's own shortcuts
  document.addEventListener(
    "keydown",
    e => {
      const b = e.target.closest?.(".dd-btn");
      if (list) {
        if (e.key === "Escape") close(true);
        else if (e.key === "ArrowDown") highlight(active + 1);
        else if (e.key === "ArrowUp") highlight(active - 1);
        else if (e.key === "Home") highlight(0);
        else if (e.key === "End") highlight(1e9);
        else if (e.key === "Enter" || e.key === " ") choose(active);
        else if (e.key === "Tab") return close();
        else if (e.key.length === 1) {
          const n = [...owner.options].findIndex(
            (o, i) =>
              i !== active &&
              o.textContent.trim().toLowerCase().replace(/^\W+/u, "").startsWith(e.key.toLowerCase())
          );
          if (n >= 0) highlight(n);
        } else return;
      } else if (b && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key))
        open(b.parentElement.querySelector("select"));
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
    true
  );
  addEventListener("resize", () => close());
  document.addEventListener("scroll", e => !list?.contains(e.target) && close(), {
    passive: true,
    capture: true,
  });

  // keep labels right when code changes a select (value = ..., innerHTML = options)
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(HTMLSelectElement.prototype, "value", {
    get() {
      return desc.get.call(this);
    },
    set(v) {
      desc.set.call(this, v);
      if (this.dataset.dd) refresh(this);
    },
  });
  const scan = () =>
    document.querySelectorAll("select").forEach(s => (s.dataset.dd ? refresh(s) : enhance(s)));
  new MutationObserver(() => {
    scan();
    if (list && !owner.isConnected) close();
  }).observe(document.body, { childList: true, subtree: true });
  scan();
})();
