"use strict";
/* Category guesser that learns from ALL your history (naive Bayes on the words of every note).
   The keyword rules still go first; this only answers when the rules find nothing. It stays quiet unless
   it has enough examples and is confident, so a wrong guess is rare. classifierReport() replays your
   history in time order (learn from the oldest 70%, guess the newest 30%) so the accuracy it shows is real. */
const NB_MIN_TRAIN = 20; // labelled notes of this type before it will guess
const NB_MIN_CONF = 0.7; // how sure it must be when the rules have no answer
const NB_OVERRIDE_CONF = 0.9; // how sure it must be to overrule a keyword rule
function nbTokens(note) {
  const words = String(note || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length >= 3 && !LEARN_STOP.has(w));
  return [...new Set(words)];
}
function nbTrain(list, type) {
  const m = { type, n: 0, cats: {}, vocab: new Set() };
  for (const t of list) {
    if (t.type !== type || !t.note || !t.category) continue;
    const toks = nbTokens(t.note);
    if (!toks.length) continue;
    const c = (m.cats[t.category] ||= { n: 0, words: {}, total: 0 });
    c.n++;
    m.n++;
    for (const w of toks) {
      c.words[w] = (c.words[w] || 0) + 1;
      c.total++;
      m.vocab.add(w);
    }
  }
  return m;
}
/* {category, confidence} or null. Words it has never seen are ignored; no known word -> no guess. */
function nbPredict(m, note) {
  if (!m || m.n < NB_MIN_TRAIN) return null;
  const toks = nbTokens(note).filter(w => m.vocab.has(w));
  if (!toks.length) return null;
  const V = m.vocab.size,
    scores = [];
  for (const [cat, c] of Object.entries(m.cats)) {
    let lp = Math.log(c.n / m.n);
    for (const w of toks) lp += Math.log(((c.words[w] || 0) + 0.3) / (c.total + 0.3 * V));
    scores.push([cat, lp]);
  }
  const top = Math.max(...scores.map(s => s[1])),
    z = sum(scores, s => Math.exp(s[1] - top)),
    best = scores.find(s => s[1] === top);
  return { category: best[0], confidence: 1 / z };
}
let nbCache = { key: "", models: {} };
function nbModel(type) {
  let fp = state.tx.length;
  for (const t of state.tx)
    fp =
      (fp * 31 + (t.category || "").length * 7 + (t.category || " ").charCodeAt(0) + (t.note || "").length) |
      0;
  const key = fp + "|" + state.tx.length;
  if (nbCache.key !== key) nbCache = { key, models: {} };
  return (nbCache.models[type] ||= nbTrain(
    state.tx.filter(t => !t.recurId && !t.goalId),
    type
  ));
}
function learnedGuess(note, type, minConf = NB_MIN_CONF) {
  const g = nbPredict(nbModel(type), note);
  if (!g || g.confidence < minConf) return null;
  const info = state.categories.find(c => c.name === g.category);
  return info && info.type === type ? g.category : null;
}

/* How good is each approach on YOUR data? null until there are enough labelled notes. */
function classifierReport() {
  const rows = state.tx
    .filter(t => !t.recurId && !t.goalId && t.note && t.category && nbTokens(t.note).length)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const cut = Math.floor(rows.length * 0.7),
    train = rows.slice(0, cut),
    test = rows.slice(cut);
  if (train.length < 30 || test.length < 10) return null;
  const models = { expense: nbTrain(train, "expense"), income: nbTrain(train, "income") };
  const tally = { rules: [0, 0], learned: [0, 0], both: [0, 0] }; // [answered, right]
  for (const t of test) {
    const r = guessCategory(t.note, t.type, { rulesOnly: true }),
      g = nbPredict(models[t.type], t.note),
      gc = g && g.confidence >= NB_MIN_CONF ? g.category : null,
      strong = g && g.confidence >= NB_OVERRIDE_CONF ? g.category : null,
      b = strong || r || gc;
    for (const [k, v] of [
      ["rules", r],
      ["learned", gc],
      ["both", b],
    ]) {
      if (!v) continue;
      tally[k][0]++;
      if (v === t.category) tally[k][1]++;
    }
  }
  const row = ([a, ok]) => ({
    answered: a,
    right: ok,
    coverage: Math.round((a / test.length) * 100),
    accuracy: a ? Math.round((ok / a) * 100) : null,
  });
  return {
    trained: train.length,
    tested: test.length,
    rules: row(tally.rules),
    learned: row(tally.learned),
    both: row(tally.both),
  };
}
