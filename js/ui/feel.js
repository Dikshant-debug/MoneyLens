"use strict";
/* Haptics + sounds + rolling digits. Best effort: Android vibrates; iPhone Safari (17.4+) gives a light tick through a
   hidden "switch" checkbox; browsers without either simply stay silent. Sounds are off until you turn them on in Data. */
const FEEL_KEY = "moneylens.feel";
function feelPrefs() {
  try {
    return { haptics: true, sound: false, ...JSON.parse(localStorage.getItem(FEEL_KEY) || "{}") };
  } catch {
    return { haptics: true, sound: false };
  }
}
function feelSet(k, v) {
  try {
    localStorage.setItem(FEEL_KEY, JSON.stringify({ ...feelPrefs(), [k]: v }));
  } catch {}
}
const HAPTIC = { tap: 8, add: [14, 40, 14], win: [18, 50, 18, 50, 36], warn: [40] };
let hapLabel = null;
function haptic(kind = "tap") {
  if (!feelPrefs().haptics) return;
  try {
    if (navigator.vibrate) return void navigator.vibrate(HAPTIC[kind] || 8);
    if (!hapLabel) {
      hapLabel = document.createElement("label");
      hapLabel.setAttribute("aria-hidden", "true");
      hapLabel.style.cssText = "position:fixed;left:-99px;top:0;opacity:0;pointer-events:none";
      const i = document.createElement("input");
      i.type = "checkbox";
      i.setAttribute("switch", "");
      hapLabel.appendChild(i);
      document.body.appendChild(hapLabel);
    }
    hapLabel.click();
  } catch {}
}
let actx = null;
const NOTES = {
  tap: [[1200, 0, 0.03, 0.05]],
  add: [
    [880, 0, 0.09, 0.12],
    [1318, 0.08, 0.16, 0.12],
  ],
  win: [
    [660, 0, 0.12, 0.14],
    [880, 0.1, 0.12, 0.14],
    [1318, 0.2, 0.28, 0.14],
  ],
  warn: [[220, 0, 0.18, 0.12]],
};
function sound(kind = "tap") {
  if (!feelPrefs().sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    const t0 = actx.currentTime;
    for (const [hz, at, len, vol] of NOTES[kind] || NOTES.tap) {
      const o = actx.createOscillator(),
        g = actx.createGain();
      o.type = "sine";
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
      o.connect(g).connect(actx.destination);
      o.start(t0 + at);
      o.stop(t0 + at + len + 0.02);
    }
  } catch {}
}
const feel = kind => (haptic(kind), sound(kind));

/* Rolling digits (slot-machine style) for a number that changes while you watch. */
function rollNumber(el, from, to) {
  const str = fmt(to),
    old = fmt(from);
  const digitsTo = str.replace(/\D/g, ""),
    digitsFrom = old.replace(/\D/g, "").padStart(digitsTo.length, "0").slice(-digitsTo.length);
  el.classList.add("odo");
  el.textContent = "";
  let di = 0;
  for (const ch of str) {
    if (!/\d/.test(ch)) {
      el.append(ch);
      continue;
    }
    const wrap = document.createElement("span"),
      col = document.createElement("span");
    wrap.className = "od";
    col.className = "odc";
    col.innerHTML = Array.from({ length: 10 }, (_, n) => `<i>${n}</i>`).join("");
    wrap.appendChild(col);
    el.appendChild(wrap);
    const a = +digitsFrom[di],
      b = +digitsTo[di];
    col.animate([{ transform: `translateY(${-a * 1.1}em)` }, { transform: `translateY(${-b * 1.1}em)` }], {
      duration: 650 + di * 70,
      easing: "cubic-bezier(.2,.8,.2,1)",
      fill: "forwards",
    });
    di++;
  }
  setTimeout(() => {
    if (el.isConnected) {
      el.classList.remove("odo");
      el.textContent = str;
    }
  }, 1100);
}

/* Data tab: two switches. */
function feelCardHTML() {
  const p = feelPrefs();
  const row = (k, label, hint) =>
    `<label class="row feelrow"><span class="sp"><b>${label}</b><span class="muted" style="display:block;font-size:12.5px">${hint}</span></span><input type="checkbox" data-feel="${k}" ${p[k] ? "checked" : ""} style="width:auto"></label>`;
  return `<div class="card"><h3>✨ Feel</h3>${row("haptics", "Haptics", "A light tap when you add something or unlock a badge. Works on Android and on iPhone with Safari 17.4 or newer.")}${row("sound", "Sounds", "A soft chime when you add an entry. Off by default.")}</div>`;
}
DATA_CARDS.push(feelCardHTML);
CHANGE_HANDLERS.push(t => {
  if (!t.dataset?.feel) return false;
  feelSet(t.dataset.feel, t.checked);
  feel("add");
  return true;
});
