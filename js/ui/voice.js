"use strict";
/* Voice: mic button in Quick add. Needs the browser's speech recogniser (Chrome / Edge / Safari). Chrome sends
   the audio to Google's servers to transcribe; nothing is stored by MoneyLens.
   Say an expense ("300 petrol"), several at once ("300 petrol and 150 tea yesterday from UPI"), in Hinglish
   ("paanch hazaar rent"), or ask a question ("how much did I spend this month?"). */
const SpeechRec =
  typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
let rec = null;
let voiceItems = [];
let voiceAcc = "";
const voiceDefaultAcc = () =>
  state.accounts.includes(state.lastAccount) ? state.lastAccount : state.accounts[0];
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
    rec._cancel();
    A.mic();
  }
};

/* Save-all sheet for several spoken entries. */
function voiceSheet() {
  if (!state.accounts.includes(voiceAcc)) voiceAcc = voiceDefaultAcc();
  const acc = voiceAcc;
  const rows = voiceItems
    .map(
      (r, i) => `<div class="vrow"><div class="vi">${catInfo(r.category || "Others").icon}</div>
    <div class="vm"><b>${esc(r.note || r.category || "Entry")}</b><span>${esc(r.category || "Uncategorised")} · ${esc(r.account || acc)} · ${r.date === today() ? "today" : esc(dayLabel(r.date))}${r.tag ? " · " + TAG_ICON[r.tag] + " " + r.tag : ""}${r.split?.length ? " · ✂️ split with " + esc(r.split.join(", ")) : ""}</span></div>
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
  ${
    state.accounts.length > 1
      ? `<label class="vacc">Paid from <select id="vacc" aria-label="Account for entries that don't name one">${state.accounts.map(a => `<option ${a === acc ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></label>`
      : ""
  }
  <div class="row" style="margin-top:14px;gap:8px"><span class="muted">${total ? "Spending " + fmtE(total) : ""}</span><span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button type="button" class="btn pri" data-act="voicesave">Save all</button></div>`);
}
A.voicedrop = el => {
  voiceItems.splice(+el.dataset.i, 1);
  if (!voiceItems.length) return closeModal();
  voiceSheet();
};
CHANGE_HANDLERS.push(t => {
  if (t.id !== "vacc") return false;
  voiceAcc = t.value;
  voiceSheet(); // redraw the rows with the account you picked
  return true;
});
A.voicesave = () => {
  const acc = state.accounts.includes(voiceAcc) ? voiceAcc : voiceDefaultAcc();
  state.lastAccount = acc;
  const made = [];
  const splits = [];
  voiceItems.forEach(r => {
    const cat = r.category || (r.type === "income" ? "Other income" : "Others");
    const category = catsOf(r.type).some(c => c.name === cat) ? cat : catsOf(r.type)[0]?.name || cat;
    const account = state.accounts.includes(r.account) ? r.account : acc;
    if (r.split?.length && r.type === "expense") {
      const sr = createSplit({
        desc: r.note || category,
        total: r.amount,
        date: r.date,
        account,
        category,
        people: r.split,
        tag: r.tag || "",
      });
      if (!sr.error) {
        splits.push(sr);
        if (sr.tx) made.push(sr.tx);
        return;
      }
    }
    made.push(
      addTx({
        date: r.date,
        type: r.type,
        amount: r.amount,
        category,
        account,
        note: r.note,
        ...(r.tag ? { tag: r.tag } : {}),
      })
    );
  });
  save();
  closeModal();
  render();
  celebrate(checkBadgesSaved());
  const n = voiceItems.length;
  toast(`Added ${n} entries${splits.length ? ` (${splits.length} split)` : ""}`, () => {
    made.forEach(t => removeTx(t.id));
    splits.forEach(r => removeSplit(r.tx?.splitId || r.entries[0]?.splitId));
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
    voiceAcc = voiceDefaultAcc();
    return voiceSheet();
  }
  const r = res.items[0];
  if (r.type === "income" || r.date !== today() || (r.tag && r.tag !== "impulse")) {
    // the quick box only logs today's expenses (with an account and the impulse flag), so open the full form for anything else
    txForm({
      type: r.type,
      date: r.date,
      amount: r.amount,
      note: r.note,
      category: r.category || undefined,
      account: r.account || undefined,
      tag: r.tag || undefined,
      split: r.split,
    });
    return;
  }
  const imp = document.querySelector("form.quick input[name=impulse]");
  if (imp) imp.checked = r.tag === "impulse";
  if (r.account && $("#qacc")) $("#qacc").value = r.account;
  $("#qa").value = r.amount / 100;
  $("#qn").value = r.note;
  ui.qTouched = false;
  $("#qc").value = "";
  markChip(r.category);
  updateQPrev();
  if (r.split?.length) {
    Object.assign(spState("q"), { on: true, people: [...r.split], mode: "equal", vals: {}, includeMe: true });
    spRender("q");
  }
  toast(
    r.split?.length
      ? `🎤 ${fmtE(r.amount)}${r.note ? " · " + esc(r.note) : ""}, split with ${esc(r.split.join(", "))}. Check the split, then tap Add.`
      : `🎤 ${fmtE(r.amount)}${r.note ? " · " + esc(r.note) : ""}. Pick the account, then tap Add.`
  );
  $("#qacc")?.focus?.({ preventScroll: true });
}
A.mic = () => {
  if (!SpeechRec) return toast("Voice input isn't supported in this browser. Try Chrome.");
  /* A second tap while listening stops it. iPhone Safari sometimes never fires "end", so a watchdog
     cleans up by force; otherwise the old session stays stuck and every later tap does nothing. */
  if (rec) {
    const old = rec;
    try {
      old.stop();
    } catch {}
    setTimeout(() => {
      if (rec === old) old._finish && old._finish();
    }, 1200);
    return;
  }
  /* iPhone: speech playback holds the audio session and blocks the mic until it is cancelled. */
  try {
    window.speechSynthesis && window.speechSynthesis.cancel();
  } catch {}
  const r = new SpeechRec();
  rec = r;
  r.lang = voiceLang();
  r.interimResults = true;
  r.maxAlternatives = 1;
  let finalText = "";
  let lastInterim = "";
  let done = false;
  let gotAudio = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(guard);
    r.onresult = r.onerror = r.onend = null;
    try {
      r.abort();
    } catch {}
    if (rec === r) rec = null;
    voicePill("");
    $("#mic")?.classList.remove("live");
    const said = (finalText + " " + lastInterim).trim();
    if (said) applyVoice(said);
    else if (!gotAudio && !r._err) toast("🎤 I didn't hear anything. Try again.");
  };
  r._finish = finish;
  r._cancel = () => {
    done = true;
    clearTimeout(guard);
    r.onresult = r.onerror = r.onend = null;
    try {
      r.abort();
    } catch {}
    if (rec === r) rec = null;
  };
  /* iPhone can start listening and then stay silent forever; give up after 25 s. */
  const guard = setTimeout(finish, 25000);
  $("#mic")?.classList.add("live");
  pillListening("");
  r.onresult = e => {
    gotAudio = true;
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += " " + t;
      else interim += t;
    }
    lastInterim = interim;
    pillListening((finalText + " " + interim).trim());
  };
  r.onerror = e => {
    r._err = e.error;
    if (e.error === "no-speech") toast("🎤 I didn't hear anything. Try again.");
    else if (e.error !== "aborted")
      toast(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone is blocked. On iPhone: Settings → Safari → Microphone, and also Settings → General → Keyboard → Enable Dictation."
          : "Voice input stopped (" + esc(e.error) + ")"
      );
    finish();
  };
  r.onend = finish;
  try {
    r.start();
  } catch {
    r._err = "start";
    finish();
  }
};
