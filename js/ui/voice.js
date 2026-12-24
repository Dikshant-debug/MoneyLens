"use strict";
/* Mic button in Quick add. Needs the browser's speech recogniser (Chrome / Edge / Safari). Chrome sends
   the audio to Google's servers to transcribe; nothing is stored by MoneyLens. */
const SpeechRec =
  typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
let rec = null;
function micButton() {
  return SpeechRec
    ? `<button type="button" class="micbtn" id="mic" data-act="mic" title="Say it: &quot;300 petrol&quot;" aria-label="Add by voice">🎤</button>`
    : "";
}
function applyVoice(text) {
  const r = parseVoice(text);
  if (!r.ok) return toast(`🎤 ${esc(r.reason)}. Heard: “${esc(text)}”`);
  if (r.type === "income" || r.date !== today()) {
    // the quick box only logs today's expenses, so open the full form for anything else
    txForm({ type: r.type, date: r.date, amount: r.amount, note: r.note, category: r.category || undefined });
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
  const btn = $("#mic");
  if (rec) {
    rec.stop();
    return;
  }
  rec = new SpeechRec();
  rec.lang = "en-IN";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  btn?.classList.add("live");
  rec.onresult = e => applyVoice(e.results[0][0].transcript);
  rec.onerror = e =>
    toast(
      e.error === "not-allowed"
        ? "Microphone is blocked. Allow it in your browser's site settings."
        : "Voice input stopped (" + esc(e.error) + ")"
    );
  rec.onend = () => {
    rec = null;
    $("#mic")?.classList.remove("live");
  };
  try {
    rec.start();
  } catch {
    rec = null;
  }
};
