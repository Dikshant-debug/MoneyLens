"use strict";
const AMT_RE = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/gi;
function splitSMS(text) {
  let parts = text
    .split(/\n\s*\n+/)
    .map(x => x.trim())
    .filter(Boolean);
  if (parts.length === 1) {
    const lines = parts[0]
      .split(/\n/)
      .map(x => x.trim())
      .filter(Boolean);
    if (lines.length > 1 && lines.every(l => /(?:rs\.?|inr|₹)\s*[\d,]/i.test(l))) parts = lines;
  }
  return parts.map(x => x.replace(/\s*\n\s*/g, " "));
}
const toTitle = x =>
  x === x.toUpperCase() || x === x.toLowerCase()
    ? x.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase())
    : x;
function smsMerchant(t, type) {
  const END = "(?=\\s+(?:on|via|using|ref|upi|avl|avbl|bal|if|not|credited|debited)\\b|[.,;(]|$)",
    NAME = "([A-Za-z0-9][A-Za-z0-9 &._*'/-]{1,40}?)";
  const pats =
    type === "expense"
      ? [
          new RegExp("\\bat\\s+" + NAME + END, "i"),
          /\bVPA\s+([A-Za-z0-9._-]+)@/i,
          /Info:?\s*(?:UPI\/(?:P2[AM]\/)?\d+\/)?([^\/.\n]+?)(?:\/|\.|\s+Avl|$)/i,
          new RegExp("\\bto\\s+(?!a\\/c|your|account|VPA|bank)" + NAME + END, "i"),
          new RegExp("\\btowards\\s+" + NAME + END, "i"),
        ]
      : [
          new RegExp("\\bby\\s+" + NAME + END, "i"),
          new RegExp("\\bfrom\\s+(?!a\\/c|your|bank)" + NAME + END, "i"),
          /Info:?\s*(?:UPI\/(?:P2[AM]\/)?\d+\/)?([^\/.\n]+?)(?:\/|\.|\s+Avl|$)/i,
        ];
  for (const re of pats) {
    const m = t.match(re);
    if (m) {
      const v = m[1]
        .replace(/^M\/s\s*/i, "")
        .replace(/[\s._*-]+$/, "")
        .replace(/\s+/g, " ")
        .trim();
      if (v.length > 1) return toTitle(v).slice(0, 40);
    }
  }
  return "";
}
function parseSMS(raw) {
  const t = raw.replace(/\s+/g, " ").trim(),
    flat = t.replace(/(credit|debit)\s*card/gi, "card");
  if (/\botp\b|one.?time password/i.test(t) && !/debited|credited/i.test(t))
    return { ok: false, reason: "OTP / not a transaction", raw };
  let amt = null;
  AMT_RE.lastIndex = 0;
  for (let m; (m = AMT_RE.exec(flat));) {
    const before = flat.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
    if (/avl|avbl|bal|available|limit|outstanding|total due|min/.test(before)) continue;
    amt = parseFloat(m[1].replace(/,/g, ""));
    break;
  }
  if (!amt) return { ok: false, reason: "No amount found", raw };
  const d = flat.search(
    /\b(debited|spent|paid|sent|purchase|purchased|withdrawn|payment of|transferred to|debit)\b/i
  );
  const c = flat.search(/\b(credited|received|deposited|refund(?:ed)?|credit)\b/i);
  if (d < 0 && c < 0) return { ok: false, reason: "Couldn't tell if money went in or out", raw };
  const type = d >= 0 && (c < 0 || d < c) ? "expense" : "income";
  const dm = t.match(
    /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[-\/.]\d{1,2}[-\/.]\d{2,4}|\d{1,2}[-\/ ][A-Za-z]{3}[a-z]*[-\/ ,]+\d{2,4})\b/
  );
  const date = (dm && parseDate(dm[1])) || today();
  const atm = type === "expense" && /\batm\b/i.test(t);
  let merchant = atm ? "" : smsMerchant(t, type);
  if (!merchant && /\bupi\b/i.test(t) && type === "expense") merchant = "";
  const note = atm
    ? "ATM withdrawal"
    : type === "income" && /refund/i.test(t)
      ? "Refund" + (merchant ? ": " + merchant : "")
      : merchant || "Bank SMS";
  const category =
    (atm ? null : guessCategory(merchant || "", type)) ||
    (type === "income"
      ? /refund/i.test(t)
        ? "Other income"
        : /salary/i.test(t)
          ? "Salary"
          : "Other income"
      : state.categories.some(x => x.name === "Others")
        ? "Others"
        : catsOf("expense")[0]?.name);
  const fb = state.accounts.includes(state.lastAccount) ? state.lastAccount : state.accounts[0],
    has = n => state.accounts.find(a => a.toLowerCase().includes(n));
  const account =
    (/\bcard\b/i.test(flat) && has("card")) ||
    (/\bupi\b|\bvpa\b/i.test(t) && has("upi")) ||
    (!atm && has("bank")) ||
    (atm && has("bank")) ||
    fb;
  const bm = flat.match(
    /\b(?:avl|avbl|available)\.?\s*(?:bal(?:ance)?)?\.?\s*(?:is|:|-)?\s*(?:rs\.?|inr|₹)?\s*(-?[\d,]+(?:\.\d+)?)/i
  );
  const balance =
    bm && !/limit/i.test(flat.slice(Math.max(0, bm.index - 8), bm.index))
      ? Math.round(parseFloat(bm[1].replace(/,/g, "")) * 100)
      : null;
  return {
    ok: true,
    date,
    type,
    amount: Math.round(amt * 100),
    note,
    category,
    account,
    balance: Number.isFinite(balance) ? balance : null,
    raw,
  };
}
