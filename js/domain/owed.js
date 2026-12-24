"use strict";
/* Money lent to / borrowed from people. Entries can be tied to an account (see accounts.js owedFlow).
   Repayments live in o.payments = [{amount,date,account}]. Entries settled before payments existed
   (settled:true, no payments) count as one full repayment on settledOn. */
const owedPayments = o =>
  o.payments && o.payments.length
    ? o.payments
    : o.settled
      ? [{ amount: o.amount, date: o.settledOn || o.date, account: o.account }]
      : [];
const owedPaid = o => sum(owedPayments(o), p => p.amount);
const owedLeft = o => (o.settled ? 0 : Math.max(0, o.amount - owedPaid(o)));
function owedTotals() {
  const open = state.owed.filter(o => !o.settled);
  return {
    lent: sum(
      open.filter(o => o.dir === "lent"),
      owedLeft
    ),
    borrowed: sum(
      open.filter(o => o.dir === "borrowed"),
      owedLeft
    ),
  };
}
/* Net amount per person: positive = they owe you. */
function owedByPerson() {
  const m = {};
  for (const o of state.owed.filter(x => !x.settled))
    m[o.person] = (m[o.person] || 0) + (o.dir === "lent" ? owedLeft(o) : -owedLeft(o));
  return Object.entries(m)
    .map(([person, net]) => ({ person, net }))
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}
/* Record a (part) repayment. Fully repaid entries become settled. Returns the entry or null. */
function payOwed(id, amount, date, account) {
  const o = state.owed.find(x => x.id === id);
  if (!o || o.settled || !(amount > 0)) return null;
  const pay = Math.min(amount, owedLeft(o));
  const payments = [...owedPayments(o), { amount: pay, date, account: account || "" }];
  const done = sum(payments, p => p.amount) >= o.amount;
  return updateEntity("owed", id, { payments, settled: done, settledOn: done ? date : "" });
}
/* Take back the most recent repayment. */
function undoPayOwed(id) {
  const o = state.owed.find(x => x.id === id);
  if (!o) return null;
  const payments = owedPayments(o).slice(0, -1);
  return updateEntity("owed", id, { payments, settled: false, settledOn: "" });
}
const settleOwed = (id, date = today(), account) => {
  const o = state.owed.find(x => x.id === id);
  return o && payOwed(id, owedLeft(o), date, account ?? o.account);
};

/* ---- WhatsApp reminders (pure: builds text and links, no DOM) ---- */
const REMIND_TONES = { gentle: "Gentle", casual: "Casual", firm: "Firm" };
/* Normalise a phone number for wa.me: digits only, 10-digit Indian numbers get 91. "" if unusable. */
function waNumber(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = "91" + d;
  return d.length >= 11 && d.length <= 15 ? d : "";
}
/* The open "you lent" entries for one person, oldest first. */
function openLentTo(person) {
  return state.owed
    .filter(o => !o.settled && o.dir === "lent" && o.person === person)
    .sort((a, b) => a.date.localeCompare(b.date));
}
function reminderText(person, tone, myName) {
  const items = openLentTo(person);
  const net = (owedByPerson().find(p => p.person === person) || { net: 0 }).net;
  const total = net > 0 ? net : sum(items, owedLeft);
  if (!items.length || !(total > 0)) return "";
  const amt = fmt(total);
  const detail =
    items.length === 1
      ? items[0].note
        ? ` (${items[0].note})`
        : ""
      : ` (${items.map(o => `${fmt(owedLeft(o))}${o.note ? " " + o.note : ""}`).join(", ")})`;
  const first = person.split(/\s+/)[0];
  const sign = myName ? `\n- ${myName}` : "";
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [, mm, dd] = items[0].date.split("-");
  const oldest = `${+dd} ${MON[+mm - 1]}`;
  if (tone === "casual")
    return `Hey ${first}! Quick reminder about the ${amt}${detail}. Send it over when you get a sec 🙏${sign}`;
  if (tone === "firm")
    return `Hi ${first}, I'm following up on the ${amt}${detail} I lent you on ${oldest}. Please transfer it today and let me know once it's done. Thanks.${sign}`;
  return `Hi ${first}, hope you're doing well! Just a gentle reminder about the ${amt}${detail} from ${oldest}. Whenever you get a chance, could you send it over? Thank you 😊${sign}`;
}
function waLink(phone, text) {
  const n = waNumber(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

/* "rahul sharma" -> "Rahul Sharma". Words that already mix cases (McDonald, DMart) are left alone. */
function properName(raw) {
  return String(raw || "")
    .trim()
    .split(/\s+/)
    .map(w =>
      w === w.toLowerCase() || w === w.toUpperCase()
        ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
        : w
    )
    .join(" ");
}
/* Reuse the spelling you already have for a person (rahul -> Rahul), else tidy the case. */
function canonicalPerson(raw) {
  const t = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const hit = state.owed.find(o => (o.person || "").toLowerCase() === t);
  return hit ? hit.person : properName(raw);
}
/* One-off tidy of names saved before this existed. Goes through the ledger so sync picks it up. */
function tidyOwedNames() {
  let n = 0;
  for (const o of state.owed) {
    const fixed = properName(o.person);
    if (fixed && fixed !== o.person) {
      updateEntity("owed", o.id, { person: fixed });
      n++;
    }
  }
  if (state.name && properName(state.name) !== state.name) {
    state.name = properName(state.name);
    n++;
  }
  return n;
}
