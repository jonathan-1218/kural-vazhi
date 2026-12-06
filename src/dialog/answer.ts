import type { Scheme, UiLang } from "../types";

/** Answer a question about one scheme from its data only: documents, where to apply, who it is for, or what it gives. */
export function answerFromData(s: Scheme, question: string, ui: UiLang): string {
  const q = question.toLowerCase();
  const has = (...w: string[]) => w.some((x) => q.includes(x));
  const head = { en: `${s.name.en}:`, ta: `${s.name.ta}:`, hi: `${s.name.hi}:` }[ui];
  if (has("document", "paper", "papers", "bring", "ஆவண", "சான்று", "சான்றிதழ்", "காகித", "कागज", "दस्तावेज", "डॉक्यूमेंट")) {
    const docs = s.docs.map((d) => d[ui]).join(", ") || { en: "no documents are listed", ta: "ஆவணங்கள் எதுவும் குறிப்பிடப்படவில்லை", hi: "कोई कागज़ नहीं बताया गया" }[ui];
    return `${head} ${{ en: "bring", ta: "கொண்டு செல்ல வேண்டியவை", hi: "साथ ले जाएँ" }[ui]}: ${docs}.`;
  }
  if (has("where", "how to apply", "how do i apply", "apply", "office", "எங்கே", "எப்படி", "விண்ணப்ப", "कहाँ", "कैसे", "आवेदन")) return `${head} ${s.apply[ui]}`;
  if (has("who", "eligible", "can i", "யார்", "தகுதி", "कौन", "पात्र") && s.conditions.length) return `${head} ${s.conditions.map((c) => c[ui]).join(" ")}`;
  return `${head} ${s.benefit[ui]}`;
}
