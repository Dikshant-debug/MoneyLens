"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const monthOf = s => s.slice(0, 7);
const daysIn = m => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo, 0).getDate();
};
const addMonth = (m, n) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const monthLabel = m => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};
const shortMonth = m => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-IN", { month: "short" });
};
const dayLabel = s => {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const t = today();
  const yest = iso(new Date(Date.now() - 864e5));
  return s === t
    ? "Today"
    : s === yest
      ? "Yesterday"
      : dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};
const weekday = s => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
};
const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const nf = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const fmtE = p => nf.format(p / 100); // exact, for individual transactions
const fmt = p =>
  Math.abs(p) >= 100000 || !Number.isInteger(p) ? nf.format(Math.round(p / 100)) : nf.format(p / 100); // whole rupees for totals
const short = p => {
  const r = Math.abs(p) / 100,
    s = p < 0 ? "-" : "";
  return (
    s +
    "₹" +
    (r >= 1e7
      ? (r / 1e7).toFixed(1) + "Cr"
      : r >= 1e5
        ? (r / 1e5).toFixed(1) + "L"
        : r >= 1e3
          ? (r / 1e3).toFixed(r >= 1e4 ? 0 : 1) + "k"
          : Math.round(r))
  );
};
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const toPaise = v => Math.round(parseFloat(String(v).replace(/,/g, "")) * 100);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const median = a => {
  const s = [...a].sort((x, y) => x - y),
    n = s.length;
  return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0;
};

/* ---- date helpers added in v3 ---- */
const parseISO = s => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s, n) => {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
const startOfWeek = s => addDays(s, -((weekday(s) + 6) % 7)); // Monday
const endOfMonth = m => `${m}-${pad(daysIn(m))}`;
const sum = (arr, f = x => x) => arr.reduce((a, x) => a + f(x), 0);
