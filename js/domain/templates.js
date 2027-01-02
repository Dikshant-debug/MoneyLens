"use strict";
/* One-tap shortcuts ("Chai ₹20"). Using one logs a normal transaction dated today. */
function addTemplate({ label, amount, category, account, note, type = "expense" }) {
  const t = {
    id: uid(),
    label: (label || note || category).trim(),
    amount,
    category,
    account,
    note: (note || "").trim(),
    type,
    updatedAt: Date.now(),
  };
  state.templates.push(t);
  return t;
}
const removeTemplate = id => {
  state.deleted[id] = Date.now();
  state.templates = state.templates.filter(t => t.id !== id);
};
function useTemplate(id, date = today()) {
  const t = state.templates.find(x => x.id === id);
  if (!t) return null;
  const account = state.accounts.includes(t.account) ? t.account : state.accounts[0];
  return addTx({ date, type: t.type, amount: t.amount, category: t.category, account, note: t.note });
}
