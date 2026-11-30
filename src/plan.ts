import type { L3, Scheme, UiLang } from "./types";

/** One combined document list for every scheme shown, so the person makes one trip, not one per scheme. */
export function tripPlan(schemes: Scheme[], ui: UiLang): Array<{ doc: string; count: number }> {
  const seen = new Map<string, { doc: string; count: number }>();
  for (const s of schemes) for (const d of s.docs) {
    const row = seen.get(d.en) ?? { doc: d[ui], count: 0 };
    row.count++;
    seen.set(d.en, row);
  }
  return [...seen.values()].sort((a, b) => b.count - a.count);
}

const L = (en: string, ta: string, hi: string): L3 => ({ en, ta, hi });
export const TRIP = {
  title: (n: number): L3 => L(`One trip: bring these once for ${n} schemes`, `ஒரே பயணம்: ${n} திட்டங்களுக்கும் இவற்றை ஒருமுறை எடுத்துச் செல்லுங்கள்`, `एक ही चक्कर: ${n} योजनाओं के लिए ये एक बार ले जाइए`),
  forN: (n: number): L3 => L(`needed for ${n}`, `${n} திட்டங்களுக்குத் தேவை`, `${n} योजनाओं के लिए ज़रूरी`),
  shield: L("Applying is free. Never pay an agent, and never tell anyone your OTP.", "விண்ணப்பம் இலவசம். இடைத்தரகருக்குப் பணம் கொடுக்காதீர்கள்; OTP யாரிடமும் சொல்லாதீர்கள்.", "आवेदन मुफ़्त है। किसी एजेंट को पैसे न दें, और अपना OTP किसी को न बताएँ।"),
};
