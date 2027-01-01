"use strict";
/* Auto-learn categories: remember "merchant word -> category" in the keyword rules so the next entry
   with that merchant is filed correctly. Two triggers: you fix a category (learnRule), or the same
   merchant keeps landing in the same category (learnFromHistory). */
const LEARN_STOP = new Set(
  "the and for with from via upi bank paid pay payment to at on in of a an my rs inr cash card spent bought buy order online transfer sent received credit debit txn ref bill".split(
    " "
  )
);

/* The word that identifies the merchant: first useful word of the note. */
function merchantKey(note) {
  const words = String(note || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/);
  return words.find(w => w.length >= 3 && !LEARN_STOP.has(w)) || null;
}
const ruleWords = cat =>
  String(state.rules[cat] || "")
    .split(/[\s,]+/)
    .filter(Boolean);

/* Returns true if the rules changed. Moves the word from any other category of the same type. */
function learnRule(note, category, type = "expense") {
  const key = merchantKey(note),
    info = state.categories.find(c => c.name === category);
  if (!key || !info || info.type !== type) return false;
  if (ruleWords(category).some(w => w.toLowerCase() === key)) return false;
  for (const c of state.categories) {
    if (c.type !== type || c.name === category) continue;
    const w = ruleWords(c.name);
    if (w.some(x => x.toLowerCase() === key))
      state.rules[c.name] = w.filter(x => x.toLowerCase() !== key).join(" ");
  }
  state.rules[category] = [...ruleWords(category), key].join(" ");
  return true;
}

/* Same merchant, same category, 3+ times, and the rules would have guessed differently -> learn it. */
function learnFromHistory(minCount = 3, minShare = 0.8) {
  const seen = {};
  for (const t of state.tx) {
    if (t.demo || t.recurId || t.goalId || !t.note) continue;
    const k = merchantKey(t.note);
    if (!k) continue;
    const e = ((seen[k] ||= {})[t.type + "|" + t.category] ||= { n: 0, type: t.type, category: t.category });
    e.n++;
  }
  const learned = [];
  for (const [k, cats] of Object.entries(seen)) {
    const all = Object.values(cats),
      total = all.reduce((a, e) => a + e.n, 0),
      top = all.sort((a, b) => b.n - a.n)[0];
    if (total < minCount || top.n / total < minShare) continue;
    if (guessCategory(k, top.type, { rulesOnly: true }) === top.category) continue;
    if (learnRule(k, top.category, top.type)) learned.push([k, top.category]);
  }
  return learned;
}
