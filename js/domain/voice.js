"use strict";
/* Turns a spoken sentence into draft entries ("spent 450 on swiggy dinner yesterday from HDFC") and answers
   spoken questions ("how much did I spend this month?"). Pure text handling; the browser's speech
   recogniser (ui/voice.js) supplies the text. Understands English, Hinglish and Hindi (Devanagari). */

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
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  // Hinglish
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  chhah: 6,
  cheh: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  terah: 13,
  chaudah: 14,
  pandrah: 15,
  solah: 16,
  satrah: 17,
  atharah: 18,
  unees: 19,
  bees: 20,
  tees: 30,
  chalis: 40,
  pachas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
  dedh: 1.5,
  dhai: 2.5,
};
const SCALES = {
  hundred: 100,
  sau: 100,
  thousand: 1000,
  hazaar: 1000,
  hajar: 1000,
  hazar: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
};
/* Words that are only safe to treat as numbers when part of a longer phrase ("do sau"), not alone. */
const WEAK_NUM = new Set(["do", "ek", "char", "das", "nau", "saat", "teen", "panch", "assi"]);

/* Hindi (Devanagari) -> the Latin words above, so one pipeline handles everything. */
const DEVANAGARI = {
  एक: "ek",
  दो: "do",
  तीन: "teen",
  चार: "char",
  पांच: "paanch",
  पाँच: "paanch",
  छह: "chhe",
  छः: "chhe",
  छे: "chhe",
  सात: "saat",
  आठ: "aath",
  नौ: "nau",
  दस: "das",
  बीस: "bees",
  तीस: "tees",
  चालीस: "chalis",
  पचास: "pachas",
  साठ: "saath",
  सत्तर: "sattar",
  अस्सी: "assi",
  नब्बे: "nabbe",
  सौ: "sau",
  हज़ार: "hazaar",
  हजार: "hazaar",
  लाख: "lakh",
  डेढ़: "dedh",
  डेढ: "dedh",
  ढाई: "dhai",
  कल: "kal",
  आज: "aaj",
  परसों: "parso",
  रुपये: "rupees",
  रुपए: "rupees",
  रुपया: "rupees",
  वेतन: "salary",
  तनख्वाह: "salary",
  मिले: "mile",
  मिला: "mila",
};
const VOICE_FILLER = new Set(
  (
    "spent spend paid pay rupees rupee rupaye rupaiye rs inr rupay for on at to in the a an of i my just bought buy got " +
    "received get from using via with and today yesterday morning evening afternoon tonight by through " +
    "ka ki ke me mein par se ko maine kharch kharcha kiya kiye diya diye hua hue aaj kal parso mujhe hai tha " +
    "ago last day days din pehle"
  ).split(" ")
);
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function voiceNormalize(text) {
  let s = String(text || "").toLowerCase();
  s = s
    .replace(/\b(?:ke\s+)?(?:saath|sath|साथ)(?:\s+mein)?\b/g, " withx ")
    .replace(/\bke\s+withx\b/g, "withx");
  s = s.replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d));
  s = s.replace(/[\u0900-\u097F]+/g, w => (DEVANAGARI[w] ? " " + DEVANAGARI[w] + " " : w));
  s = s
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/[₹]/g, " ")
    .replace(/(\d)\s*(?:rs\.?|rupees?)\b/g, "$1 ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ");
  s = " " + s + " ";
  // sequences of number words -> digits: "three hundred and fifty", "do sau pachas", "paanch hazaar"
  const word = "(?:" + [...Object.keys(NUM_WORDS), ...Object.keys(SCALES)].join("|") + ")";
  const re = new RegExp("\\b" + word + "(?:\\s+(?:and\\s+)?" + word + ")*\\b", "g");
  s = s.replace(re, m => {
    const words = m.split(/\s+/).filter(w => w !== "and");
    if (words.length === 1 && WEAK_NUM.has(words[0])) return m;
    let total = 0,
      cur = 0;
    for (const w of words) {
      if (w in SCALES) {
        const sc = SCALES[w];
        if (sc === 100) cur = (cur || 1) * 100;
        else {
          total += (cur || 1) * sc;
          cur = 0;
        }
      } else cur += NUM_WORDS[w];
    }
    return " " + (total + cur) + " ";
  });
  s = s.replace(
    /\b(\d+(?:\.\d+)?)\s*(k|thousand|hundred|lakh|lakhs|lac|hazaar|sau)\b/g,
    (_, n, u) =>
      " " +
      parseFloat(n) *
        {
          k: 1000,
          thousand: 1000,
          hazaar: 1000,
          hundred: 100,
          sau: 100,
          lakh: 100000,
          lakhs: 100000,
          lac: 100000,
        }[u] +
      " "
  );
  return s.replace(/\s+/g, " ");
}

/* Date words: today, yesterday/kal, day before yesterday/parso, "3 days ago", "on monday", "last friday". */
function voiceDate(s, now) {
  let m;
  if (/\b(day before yesterday|parso)\b/.test(s))
    return { date: addDays(now, -2), strip: /\b(day before yesterday|parso)\b/g };
  if (/\b(yesterday|kal|last night)\b/.test(s))
    return { date: addDays(now, -1), strip: /\b(yesterday|kal|last night)\b/g };
  if ((m = s.match(/\b(\d+) (?:days? ago|din pehle)\b/)))
    return { date: addDays(now, -Math.min(+m[1], 365)), strip: /\b\d+ (?:days? ago|din pehle)\b/g };
  for (let i = 0; i < 7; i++) {
    const re = new RegExp("\\b(?:(?:on|last|this) )?" + WEEKDAYS[i] + "\\b", "g");
    if (re.test(s)) {
      const dow = new Date(now + "T00:00:00").getDay();
      const back = ((dow - i + 6) % 7) + 1; // 1..7 days back: the most recent such weekday before today
      return {
        date: addDays(now, -back),
        strip: new RegExp("\\b(?:(?:on|last|this) )?" + WEEKDAYS[i] + "\\b", "g"),
      };
    }
  }
  return { date: now, strip: null };
}
function voiceAccount(s, accounts) {
  const list = accounts || (typeof state !== "undefined" ? state.accounts : []) || [];
  const find = re => list.find(a => re.test(a.toLowerCase()));
  for (const a of [...list].sort((x, y) => y.length - x.length)) {
    const low = a.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp("\\b" + low + "\\b").test(s))
      return {
        account: a,
        strip: new RegExp("\\b(?:from|via|using|by|through|with|in|se)?\\s*" + low + "\\b", "g"),
      };
  }
  const syn = [
    [/\b(gpay|google pay|phonepe|phone pe|paytm|bhim|upi)\b/g, /upi/],
    [/\b(credit card|debit card|card)\b/g, /card/],
    [/\bcash\b/g, /cash/],
  ];
  for (const [re, pick] of syn)
    if (re.test(s)) {
      const a = find(pick);
      if (a) return { account: a, strip: new RegExp(re.source, "g") };
    }
  return { account: "", strip: null };
}
function voiceTag(s) {
  if (/\b(impulse|impulsive|unplanned)\b/.test(s))
    return { tag: "impulse", strip: /\b(impulse|impulsive|unplanned)\b/g };
  if (/\b(needed|essential|zaroori|zaruri)\b/.test(s))
    return { tag: "needed", strip: /\b(needed|essential|zaroori|zaruri)\b/g };
  if (/\b(planned|budgeted)\b/.test(s)) return { tag: "planned", strip: /\b(planned|budgeted)\b/g };
  return { tag: "", strip: null };
}

/* One spoken entry. `s` may be raw text; it is normalised here (safe to run twice). */
/* "split with Rahul and Meera", "split equally between Rahul, Meera", "Rahul aur Meera ke saath split".
   Returns { people:[names], strip } or null. */
function voiceSplit(s) {
  const stop = "(?=\\s+(?:from|using|via|on|yesterday|kal|today|aaj|parso|impulse|needed|planned)\\b|\\s*$)";
  const m =
    s.match(
      new RegExp(
        "\\bsplit(?:\\s+(?:it|this|bill|equally|evenly|karo|kar do|kardo))*\\s+(?:with|withx|between|among)\\s+(.+?)" +
          stop
      )
    ) ||
    s.match(
      new RegExp(
        "(?:^|\\s)((?:[a-z]+\\s*(?:,|&|\\band\\b|\\baur\\b)\\s*)*[a-z]+)\\s+withx\\s+(?:bill\\s+)?split(?:\\s+(?:karo|kar do|kardo|kiya))?" +
          stop
      )
    );
  if (!m) return null;
  const people = m[1]
    .split(/\s*(?:,|&|\band\b|\baur\b)\s*/)
    .map(x => x.replace(/\b(equally|evenly|friends?|everyone|me|us)\b/g, "").trim())
    .filter(x => x && !/^\d/.test(x))
    .map(x => x.replace(/\b[a-z]/g, c => c.toUpperCase()));
  return people.length ? { people, strip: m[0] } : null;
}

function parseVoice(text, now = today(), accounts) {
  const s = voiceNormalize(text);
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return { ok: false, reason: "I didn't catch an amount", text };
  const amount = Math.round(parseFloat(m[1]) * 100);
  if (!(amount > 0)) return { ok: false, reason: "I didn't catch an amount", text };
  const sp = voiceSplit(s);
  const d = voiceDate(s, now),
    a = voiceAccount(s, accounts),
    g = voiceTag(s);
  const type = /\b(received|got paid|salary|credited|earned|income|refund|mile|mila|aaye|aaya)\b/.test(s)
    ? "income"
    : "expense";
  let rest = s.replace(m[0], " ");
  for (const x of [sp && sp.strip, d.strip, a.strip, g.strip]) if (x) rest = rest.replace(x, " ");
  const note = rest
    .split(/\s+/)
    .filter(w => w && !VOICE_FILLER.has(w) && !/^\d+(\.\d+)?$/.test(w) && !/^(mile|mila|aaye|aaya)$/.test(w))
    .join(" ");
  const nice = note ? note[0].toUpperCase() + note.slice(1) : "";
  return {
    ok: true,
    amount,
    note: nice,
    date: d.date,
    type,
    category: guessCategory(nice, type),
    account: a.account,
    tag: type === "expense" ? g.tag : "",
    ...(sp && type === "expense" ? { split: sp.people } : {}),
  };
}

/* A sentence with several entries: "300 petrol and 150 tea yesterday from UPI".
   Date, account and tag said once apply to every entry that doesn't say its own. */
function parseVoiceMulti(text, now = today(), accounts) {
  const s0 = voiceNormalize(text);
  const sp = voiceSplit(s0);
  const s = sp ? s0.replace(sp.strip, " splitmark ") : s0;
  const pieces = s
    .split(/\b(?:and then|and also|and|also|then|plus|aur|phir)\b|[;,]/)
    .map(x => x.trim())
    .filter(Boolean);
  const segs = [];
  let pending = "";
  for (const p of pieces) {
    if (/\d/.test(p)) {
      segs.push((pending + " " + p).trim());
      pending = "";
    } else if (segs.length && !pending)
      segs[segs.length - 1] += " " + p; // trailing words like "yesterday"
    else pending += " " + p;
  }
  if (pending.trim() && segs.length) segs[segs.length - 1] += " " + pending;
  if (segs.length <= 1) {
    const one = parseVoice(s0, now, accounts);
    return one.ok ? { ok: true, items: [one] } : one;
  }
  const whole = { d: voiceDate(s, now), a: voiceAccount(s, accounts), g: voiceTag(s) };
  const items = segs
    .map(seg => ({
      r: parseVoice(seg.replace(/splitmark/g, " "), now, accounts),
      mark: /splitmark/.test(seg),
    }))
    .filter(x => x.r.ok)
    .map(({ r, mark }) => ({
      ...r,
      date: r.date !== now ? r.date : whole.d.date,
      account: r.account || whole.a.account,
      tag: r.type === "expense" ? r.tag || whole.g.tag : "",
      ...(sp && mark && r.type === "expense" ? { split: sp.people } : {}),
    }));
  return items.length ? { ok: true, items } : { ok: false, reason: "I didn't catch an amount", text };
}

/* ---------- spoken questions ---------- */
function isVoiceQuestion(text) {
  const s = voiceNormalize(text).trim();
  return (
    /^(how|what|whats|what's|who|kisne|kitna|kitne|kitni|show|tell|total|do i|can i|am i)\b/.test(s) ||
    /\?\s*$/.test(String(text))
  );
}
function voicePeriod(s, now) {
  if (/\b(last month|pichle mahine)\b/.test(s)) return { key: "lastmonth", label: "last month" };
  if (/\b(yesterday|kal)\b/.test(s)) return { key: "yesterday", label: "yesterday" };
  if (/\b(today|aaj)\b/.test(s)) return { key: "today", label: "today" };
  if (/\b(week|hafte|hafta)\b/.test(s)) return { key: "week", label: "this week" };
  if (/\b(year|saal)\b/.test(s)) return { key: "year", label: "this year" };
  return { key: "month", label: "this month" };
}
function inVoicePeriod(date, key, now) {
  const m = monthOf(now);
  if (key === "today") return date === now;
  if (key === "yesterday") return date === addDays(now, -1);
  if (key === "week")
    return date <= now && date > addDays(now, -((new Date(now + "T00:00:00").getDay() + 6) % 7) - 1);
  if (key === "lastmonth") return monthOf(date) === addMonth(m, -1);
  if (key === "year") return date.slice(0, 4) === now.slice(0, 4);
  return monthOf(date) === m;
}
/* Returns a sentence to show and speak, or "" when the question isn't one we know. */
function answerVoiceQuestion(text, now = today()) {
  const s = voiceNormalize(text);
  const p = voicePeriod(s, now);
  const cats = state.categories.filter(c => c.type === "expense");
  const hit = cats.find(c =>
    c.name
      .toLowerCase()
      .split(/[\s&]+/)
      .some(w => w.length > 3 && s.includes(w))
  );
  const kw = hit ? null : guessCategory(s, "expense");
  const cat = hit ? hit.name : kw;
  if (/\b(net worth|networth)\b/.test(s)) return `Your net worth is ${fmt(netWorth().total)}.`;
  if (/\b(balance|bacha|bachi|left in)\b/.test(s) && !/\bbudget\b/.test(s)) {
    const bs = balances();
    if (!bs.length) return "You haven't set any account balances yet. Tap Edit balances on Home.";
    const one = bs.find(b => new RegExp("\\b" + b.name.toLowerCase() + "\\b").test(s));
    return one
      ? `${one.name} has ${fmt(one.balance)}.`
      : bs.map(b => `${b.name} ${fmt(b.balance)}`).join(", ") + `. In total ${fmt(sum(bs, b => b.balance))}.`;
  }
  if (/\bbudget\b/.test(s) || /\bkitna bacha\b/.test(s)) {
    const tb = totalBudget();
    if (!tb) return "You haven't set any budgets yet.";
    const sm = summarize(monthOf(now));
    const spent = sum(
      Object.keys(state.budgets).filter(c => catInfo(c).type === "expense"),
      c => sm.byCat[c] || 0
    );
    return tb - spent >= 0
      ? `You have ${fmt(tb - spent)} left of your ${fmt(tb)} budget this month.`
      : `You're ${fmt(spent - tb)} over your ${fmt(tb)} budget this month.`;
  }
  if (/\b(owe|owes|owed|udhaar|udhar)\b/.test(s)) {
    const o = owedTotals();
    return `Friends owe you ${fmt(o.lent)}. You owe ${fmt(o.borrowed)}.`;
  }
  const income = /\b(income|earn|earned|received|kamaya|salary)\b/.test(s);
  if (income || /\b(spent|spend|spending|expense|expenses|kharch|kharcha|total)\b/.test(s)) {
    const type = income ? "income" : "expense";
    const list = state.tx.filter(
      t =>
        t.type === type &&
        inVoicePeriod(t.date, p.key, now) &&
        !(type === "expense" && catInfo(t.category).saving) &&
        (!cat || t.category === cat)
    );
    const total = sum(list, t => t.amount);
    if (!list.length) return `Nothing ${income ? "earned" : "spent"}${cat ? " on " + cat : ""} ${p.label}.`;
    return `${income ? "You earned" : "You spent"} ${fmt(total)}${cat ? " on " + cat : ""} ${p.label}, in ${list.length} entr${list.length === 1 ? "y" : "ies"}.`;
  }
  return "";
}
