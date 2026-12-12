import type { Scheme, UiLang } from "../types";

/** Answer a question about one scheme from its data only: documents, where to apply, who it is for, or what it gives. */
export function answerFromData(s: Scheme, question: string, ui: UiLang): string {
  const q = question.toLowerCase();
  const has = (...w: string[]) => w.some((x) => q.includes(x));
  const head = { en: `${s.name.en}:`, ta: `${s.name.ta}:`, hi: `${s.name.hi}:` }[ui];
  if (has("document", "paper", "papers", "bring", "certificate", "ஆவண", "சான்று", "சான்றிதழ்", "காகித", "டாக்குமெ", "டாகுமெ", "என்ன வேணும்", "என்ன என்ன வேணும்", "enna venum", "documents", "kaagaz", "kagaz", "कागज", "काग़ज़", "दस्तावेज", "डॉक्यूमेंट", "क्या चाहिए", "kya chahiye")) {
    const docs = s.docs.map((d) => d[ui]).join(", ") || { en: "no documents are listed", ta: "ஆவணங்கள் எதுவும் குறிப்பிடப்படவில்லை", hi: "कोई कागज़ नहीं बताया गया" }[ui];
    return `${head} ${{ en: "bring", ta: "கொண்டு செல்ல வேண்டியவை", hi: "साथ ले जाएँ" }[ui]}: ${docs}.`;
  }
  if (has("fee", "cost", "charge", "கட்டணம்", "காசு கட்ட", "फीस", "शुल्क")) return `${head} ${{ en: "most scheme applications are free; some e-Sevai services charge a small fee, so ask for a receipt.", ta: "பெரும்பாலான விண்ணப்பங்கள் இலவசம்; சில இ-சேவை சேவைகளுக்குச் சிறு கட்டணம் உண்டு, ரசீது கேளுங்கள்.", hi: "ज़्यादातर आवेदन मुफ़्त हैं; कुछ ई-सेवा केंद्र थोड़ी फ़ीस लेते हैं, रसीद लें।" }[ui]}`;
  if (has("where", "how to apply", "how do i apply", "apply", "office", "எங்கே", "எங்க", "எப்படி", "விண்ணப்ப", "அப்ளை", "enga", "eppadi", "apply panna", "कहाँ", "कैसे", "आवेदन", "अप्लाई", "kahan", "kaise")) return `${head} ${s.apply[ui]}`;
  if (has("who", "eligible", "can i", "யார்", "யாருக்கு", "தகுதி", "கிடைக்குமா", "yaarukku", "kidaikkuma", "कौन", "पात्र", "मिलेगा क्या", "milega") && s.conditions.length) return `${head} ${s.conditions.map((c) => c[ui]).join(" ")}`;
  return `${head} ${s.benefit[ui]}`;
}
