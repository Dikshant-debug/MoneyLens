"use strict";
/* Entry screen ("The Lens"): a focusing lens ring, the app name, a title card for the builder's name, then today's
   real safe-to-spend and logging streak. Shown on the first open each day. Skip button / Esc / Enter / tap closes it.
   Test hooks: ?intro=1 forces it, ?intro=auto follows the once-a-day rule even in automated browsers, ?nointro hides it. */
const INTRO_KEY = "moneylens.intro";
const INTRO_SAMPLE = [
  "₹280",
  "₹1,200",
  "₹45",
  "₹60",
  "₹3,500",
  "₹90",
  "₹750",
  "₹18k",
  "₹210",
  "₹95",
  "₹5k",
  "₹320",
  "₹40",
  "₹880",
  "₹150",
  "₹399",
  "₹70",
  "₹6k",
  "₹25",
  "₹510",
];
let introEl = null;
let introLast = null;

function introShort(paise) {
  const r = Math.round(paise / 100);
  return "₹" + (r >= 10000 ? Math.round(r / 1000) + "k" : r.toLocaleString("en-IN"));
}
function shouldShowIntro() {
  const q = new URLSearchParams(location.search).get("intro");
  if (q === "1") return true;
  if (new URLSearchParams(location.search).has("nointro")) return false;
  if (q !== "auto" && navigator.webdriver) return false; // automated test browsers skip it unless asked
  try {
    return localStorage.getItem(INTRO_KEY) !== today();
  } catch {
    return true;
  }
}
function introAmounts() {
  const own = state.tx
    .filter(t => !t.recurId && t.amount > 0)
    .slice(-40)
    .map(t => introShort(t.amount));
  const list = own.length >= 12 ? own : own.concat(INTRO_SAMPLE);
  return list.slice(0, 45);
}
function closeIntro() {
  if (!introEl) return;
  const el = introEl;
  introEl = null;
  try {
    localStorage.setItem(INTRO_KEY, today());
  } catch {}
  document.removeEventListener("keydown", introKey, true);
  el.classList.add("out");
  setTimeout(() => {
    el.remove();
    document.documentElement.classList.remove("intro-open");
    introLast?.focus?.();
  }, 420);
}
function introKey(e) {
  if (!introEl) return;
  if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    closeIntro();
  }
}
function showIntro(force) {
  if (introEl || (!force && !shouldShowIntro())) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // today's real numbers, taken from the Home hero card so the two always agree
  const label = document.querySelector(".hero .hl")?.textContent || "";
  const count = +(document.querySelector(".hero .hnum")?.dataset.count || 0);
  const hasNum = state.tx.length > 0 && label;
  const streak = typeof loggingStreak === "function" ? loggingStreak() : 0;
  introLast = document.activeElement;
  const el = document.createElement("div");
  el.id = "intro";
  let shine = false;
  try {
    shine = !!(window.CSS && CSS.registerProperty); // @property is declared in intro.css, so this only checks support
  } catch {}
  el.className = "intro" + (reduce ? " still" : "") + (shine ? " shine" : "");
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "Welcome to MoneyLens");
  el.innerHTML = `<div class="ig" aria-hidden="true">${introAmounts()
    .map(a => `<span>${esc(a)}</span>`)
    .join("")}</div>
  <button type="button" class="iskip" data-act="introskip">Skip</button>
  <div class="iring" aria-hidden="true"></div>
  <div class="ilogo">Money<span>Lens</span></div>
  <div class="itag">SEE WHERE IT GOES</div>
  <div class="icr"><div class="iby">DESIGNED &amp; BUILT BY</div>
    <div class="inm" aria-label="Dikshant Chamorshikar"><span class="f">Dikshant</span> <span class="l">Chamorshikar</span></div>
    <div class="iln" aria-hidden="true"><i></i><b></b><i></i></div></div>
  ${
    hasNum
      ? `<div class="iss">${esc(label.toUpperCase())}</div><div class="isn" id="isn">${reduce ? fmt(count) : fmt(0)}</div>${streak >= 2 ? `<div class="ist">${streak}-day logging streak</div>` : ""}`
      : ""
  }
  <button type="button" class="ibtn" data-act="introskip">Get started</button>`;
  document.body.appendChild(el);
  document.documentElement.classList.add("intro-open");
  introEl = el;
  document.addEventListener("keydown", introKey, true);
  el.querySelector(".ibtn").focus({ preventScroll: true });
  if (hasNum && !reduce) {
    // count the number up once the title card has finished
    setTimeout(() => {
      const t0 = performance.now(),
        n = $("#isn");
      const step = now => {
        if (!n || !n.isConnected) return;
        const p = Math.min(1, (now - t0) / 1100);
        n.textContent = fmt(Math.round((count * (1 - Math.pow(1 - p, 3))) / 100) * 100);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, 4600);
  }
}
A.introskip = () => closeIntro();
A.replayintro = () => showIntro(true);
