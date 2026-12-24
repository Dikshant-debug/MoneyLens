"use strict";
/* Turns a spoken sentence into a draft entry: "spent 450 on swiggy dinner yesterday". Pure text parsing;
   the browser's speech recogniser (ui/voice.js) supplies the text. */
const NUM_WORDS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const VOICE_FILLER = new Set(
  "spent spend paid pay rupees rupee rs inr rupay for on at to in the a an of i my just bought buy got received get from using via with and today yesterday".split(
    " "
  )
);

function parseVoice(text, now = today()) {
  let s =
    " " +
    String(text || "")
      .toLowerCase()
      .replace(/(\d),(?=\d{3})/g, "$1")
      .replace(/[₹,]/g, " ")
      .replace(/\s+/g, " ") +
    " ";
  // spoken numbers up to the thousands: "three hundred fifty", "two thousand"
  s = s.replace(
    /\b((?:(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and)\s+)+(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand))\b/g,
    m => {
      let total = 0,
        cur = 0;
      for (const w of m.split(/\s+/)) {
        if (w === "and") continue;
        if (w === "hundred") cur = (cur || 1) * 100;
        else if (w === "thousand") {
          total += (cur || 1) * 1000;
          cur = 0;
        } else cur += NUM_WORDS[w] ?? 0;
      }
      return " " + (total + cur) + " ";
    }
  );
  s = s.replace(
    /\b(\d+(?:\.\d+)?)\s*(k|thousand|hundred|lakh|lakhs)\b/g,
    (_, n, u) =>
      " " + parseFloat(n) * { k: 1000, thousand: 1000, hundred: 100, lakh: 100000, lakhs: 100000 }[u] + " "
  );
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return { ok: false, reason: "I didn't catch an amount", text };
  const amount = Math.round(parseFloat(m[1]) * 100);
  if (!(amount > 0)) return { ok: false, reason: "I didn't catch an amount", text };
  let date = now;
  if (/\bday before yesterday\b/.test(s)) date = addDays(now, -2);
  else if (/\byesterday\b/.test(s)) date = addDays(now, -1);
  const type = /\b(received|got paid|salary|credited|earned|income|refund)\b/.test(s) ? "income" : "expense";
  const note = s
    .replace(m[0], " ")
    .replace(/\bday before yesterday\b/g, " ")
    .split(/\s+/)
    .filter(w => w && !VOICE_FILLER.has(w) && !/^\d+$/.test(w))
    .join(" ");
  const nice = note ? note[0].toUpperCase() + note.slice(1) : "";
  return { ok: true, amount, note: nice, date, type, category: guessCategory(nice, type) };
}
