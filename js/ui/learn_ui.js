"use strict";
/* Glue between the learning logic and the UI: run it, save, and tell the user what was learned. */
function autoLearn(extra = []) {
  const learned = [...extra, ...learnFromHistory()];
  if (!learned.length) return;
  save(); // rules are part of settings, so they sync too
  const [k, c] = learned[0];
  toast(
    `🧠 Learned: “${esc(k)}” → ${catInfo(c).icon} ${esc(c)}${learned.length > 1 ? ` (+${learned.length - 1} more)` : ""}`
  );
}
/* Call when the user chose `category` for `note` themselves; returns [[word, category]] if a rule was added. */
function learnedPair(note, category, type = "expense") {
  const key = merchantKey(note);
  return key && learnRule(note, category, type) ? [[key, category]] : [];
}
