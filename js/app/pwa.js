"use strict";
/* Install-as-app + evening reminder. Reminders only fire while MoneyLens is open (or installed and
   running in the background); a web app can't wake itself up without a push server. */
let installEvt = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installEvt = e;
  if ($("#pwacard")) $("#pwacard").outerHTML = pwaCardHTML();
});
window.addEventListener("appinstalled", () => {
  installEvt = null;
  if ($("#pwacard")) $("#pwacard").outerHTML = pwaCardHTML();
});
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;

function pwaCardHTML() {
  const r = state.reminder,
    perm = "Notification" in window ? Notification.permission : "unsupported";
  const install = standalone()
    ? `<div class="muted" style="font-size:13px">✅ Running as an installed app.</div>`
    : installEvt
      ? `<button class="btn pri sm" data-act="install">📲 Install MoneyLens</button>`
      : `<div class="muted" style="font-size:13px">To install: open this page from a web address (https), then use your browser's "Install app" / "Add to Home Screen". It won't offer this when opened as a local file.</div>`;
  return `<div class="card" id="pwacard"><h3>📲 Phone app &amp; reminder</h3>${install}
  <h3 style="margin-top:16px">Evening reminder</h3><div class="row" style="gap:8px;flex-wrap:wrap"><label class="row" style="margin:0;gap:6px;text-transform:none;font-size:14px"><input type="checkbox" data-remind="on" style="width:auto" ${r.on ? "checked" : ""}> Remind me to log spending at</label><input type="time" data-remind="time" value="${r.time}" style="width:120px"></div>
  <p class="muted" style="font-size:12.5px;margin:8px 0 0">${perm === "denied" ? "Notifications are blocked in your browser settings, so I'll show a banner inside the app instead." : "Works while the app is open or running in the background. A web app can't wake a closed phone without a server, so treat this as a nudge, not an alarm."}</p></div>`;
}
DATA_CARDS.push(pwaCardHTML);
A.install = async () => {
  if (!installEvt) return;
  installEvt.prompt();
  await installEvt.userChoice.catch(() => {});
  installEvt = null;
  $("#pwacard") && ($("#pwacard").outerHTML = pwaCardHTML());
};
CHANGE_HANDLERS.push(t => {
  if (!t.dataset.remind) return false;
  state.reminder[t.dataset.remind] = t.type === "checkbox" ? t.checked : t.value;
  if (
    t.dataset.remind === "on" &&
    t.checked &&
    "Notification" in window &&
    Notification.permission === "default"
  )
    Notification.requestPermission().then(() => $("#pwacard") && ($("#pwacard").outerHTML = pwaCardHTML()));
  state.reminder.lastShown = "";
  save();
  return true;
});

function reminderDue(now = new Date()) {
  const r = state.reminder,
    d = iso(now);
  if (!r.on || r.lastShown === d) return false;
  const [h, m] = r.time.split(":").map(Number);
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return false;
  return !loggedDays().has(d);
}
function checkReminder() {
  if (!reminderDue()) return;
  state.reminder.lastShown = today();
  save();
  const body = "Nothing logged yet today. It takes 10 seconds.";
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      navigator.serviceWorker?.ready
        .then(reg =>
          reg.showNotification("MoneyLens", { body, icon: "icons/icon-192.png", tag: "moneylens-log" })
        )
        .catch(() => new Notification("MoneyLens", { body }));
      if (!navigator.serviceWorker) new Notification("MoneyLens", { body });
      return;
    } catch {}
  }
  toast("📝 " + body);
}
setInterval(checkReminder, 30000);
setTimeout(checkReminder, 3000);
