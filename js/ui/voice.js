"use strict";
/* Voice: mic button in Quick add. Needs the browser's speech recogniser (Chrome / Edge / Safari). Chrome sends
   the audio to Google's servers to transcribe; nothing is stored by MoneyLens.
   Say an expense ("300 petrol"), several at once ("300 petrol and 150 tea yesterday from UPI"), in Hinglish
   ("paanch hazaar rent"), or ask a question ("how much did I spend this month?"). */
const SpeechRec =
  typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
let rec = null;
let voiceItems = [];
function voiceLang() {
  try {
    return localStorage.getItem("moneylens.voicelang") === "hi-IN" ? "hi-IN" : "en-IN";
  } catch {
    return "en-IN";
  }
}
function micButton() {
  return SpeechRec
    ? `<button type="button" class="micbtn" id="mic" data-act="mic" title="Say it: &quot;300 petrol&quot; or ask &quot;how much did I spend this month?&quot;" aria-label="Add by voice">🎤</button>`
    : "";
}
function speak(text) {
  try {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/₹/g, "rupees ").replace(/\s+/g, " "));
    u.lang = voiceLang();
    speechSynthesis.speak(u);
  } catch {}
}
function voicePill(html) {
  let el = $("#voicepill");
  if (!html) return el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "voicepill";
    el.className = "voicepill";
    document.body.appendChild(el);
  }
  el.innerHTML = html;
}
function pillListening(interim) {
  const hi = voiceLang() === "hi-IN";
  voicePill(
    `<span class="vdot"></span><div class="vtxt"><b>Listening…</b><span>${
      interim ? esc(interim) : hi ? "बोलिए: “तीन सौ पेट्रोल”" : "Say “300 petrol” or ask a question"
    }</span></div><button class="vlang" data-act="voicelang" title="Switch language">${hi ? "हिं" : "EN"}</button><button class="vstop" data-act="mic">Stop</button>`
  );
}
A.voicelang = () => {
  try {
    localStorage.setItem("moneylens.voicelang", voiceLang() === "hi-IN" ? "en-IN" : "hi-IN");
  } catch {}
  if (rec) {
    rec.onend = null;
    try {
      rec.abort();
    } catch {}
    rec = null;
    A.mic();
  }
};

/* Save-all sheet for several spoken entries. */
function voiceSheet() {
  const acc = state.accounts.includes(state.lastAccount) ? state.lastAccount : state.accounts[0];
  const rows = voiceItems
    .map(
      (r, i) => `<div class="vrow"><div class="vi">${catInfo(r.category || "Others").icon}</div>
    <div class="vm"><b>${esc(r.note || r.category || "Entry")}</b><span>${esc(r.category || "Uncategorised")} · ${esc(r.account || acc)} · ${r.date === today() ? "today" : esc(r.date)}${r.tag ? " · " + TAG_ICON[r.tag] + " " + r.tag : ""}</span></div>
    <div class="va ${r.type === "income" ? "pos" : ""}">${r.type === "income" ? "+" : ""}${fmtE(r.amount)}</div>
    <button type="button" class="vx" data-act="voicedrop" data-i="${i}" aria-label="Remove">✕</button></div>`
    )
    .join("");
  const total = sum(
    voiceItems.filter(r => r.type === "expense"),
    r => r.amount
  );
  openModal(`<div class="mhead"><h2 class="gradtext">${voiceItems.length} entries heard</h2><p>Check them, remove any that are wrong, then save.</p></div>
  <div class="vlist">${rows}</div>
  <div class="row" style="margin-top:14px;gap:8px"><span class="muted">${total ? "Spending " + fmtE(total) : ""}</span><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button type="button" class="btn pri" data-act="voicesave">Save all</button></div>`);
}
A.voicedrop = el => {
  voiceItems.splice(+el.dataset.i, 1);
  if (!voiceItems.length) return closeModal();
  voiceSheet();
};
A.voicesave = () => {
  const acc = state.accounts.includes(state.lastAccount) ? state.lastAccount : state.accounts[0];
  const made = voiceItems.map(r => {
    const cat = r.category || (r.type === "income" ? "Other income" : "Others");
    return addTx({
      date: r.date,
      type: r.type,
      amount: r.amount,
      category: catsOf(r.type).some(c => c.name === cat) ? cat : catsOf(r.type)[0]?.name || cat,
      account: state.accounts.includes(r.account) ? r.account : acc,
      note: r.note,
      ...(r.tag ? { tag: r.tag } : {}),
    });
  });
  save();
  closeModal();
  render();
  celebrate(checkBadgesSaved());
  toast(`Added ${made.length} entries`, () => {
    made.forEach(t => removeTx(t.id));
    save();
    render();
  });
  voiceItems = [];
};

function applyVoice(text) {
  if (isVoiceQuestion(text)) {
    const ans = answerVoiceQuestion(text);
    if (ans) {
      toast("🎤 " + esc(ans));
      speak(ans);
      return;
    }
  }
  const res = parseVoiceMulti(text);
  if (!res.ok) return toast(`🎤 ${esc(res.reason)}. Heard: “${esc(text)}”`);
  if (res.items.length > 1) {
    voiceItems = res.items;
    return voiceSheet();
  }
  const r = res.items[0];
  if (r.type === "income" || r.date !== today() || r.account || r.tag) {
    // the quick box only logs today's plain expenses, so open the full form for anything else
    txForm({
      type: r.type,
      date: r.date,
      amount: r.amount,
      note: r.note,
      category: r.category || undefined,
      account: r.account || undefined,
      tag: r.tag || undefined,
    });
    return;
  }
  $("#qa").value = r.amount / 100;
  $("#qn").value = r.note;
  ui.qTouched = false;
  $("#qc").value = "";
  markChip(r.category);
  updateQPrev();
  toast(`🎤 ${fmtE(r.amount)}${r.note ? " · " + esc(r.note) : ""}. Tap Add to save.`);
}
A.mic = () => {
  if (!SpeechRec) return toast("Voice input isn't supported in this browser. Try Chrome.");
  if (rec) {
    rec.stop();
    return;
  }
  rec = new SpeechRec();
  rec.lang = voiceLang();
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let finalText = "";
  $("#mic")?.classList.add("live");
  pillListening("");
  rec.onresult = e => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += " " + t;
      else interim += t;
    }
    pillListening((finalText + " " + interim).trim());
  };
  rec.onerror = e => {
    voicePill("");
    if (e.error === "no-speech") return toast("🎤 I didn't hear anything. Try again.");
    if (e.error === "aborted") return;
    toast(
      e.error === "not-allowed"
        ? "Microphone is blocked. Allow it in your browser's site settings."
        : "Voice input stopped (" + esc(e.error) + ")"
    );
  };
  rec.onend = () => {
    rec = null;
    voicePill("");
    $("#mic")?.classList.remove("live");
    if (finalText.trim()) applyVoice(finalText.trim());
  };
  try {
    rec.start();
  } catch {
    rec = null;
    voicePill("");
  }
};
