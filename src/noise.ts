// Loud rooms: what a recogniser hears there besides the person's answer, and how to set it aside.
// Used by both listening paths (browser recogniser and the server speech-to-text) and before the AI helper.
import { normalize } from "./parser";

// Hesitation sounds only. Never real words: "சார்", "அம்மா", "भैया" can carry meaning (gender, politeness) and stay.
const FILLER = new Set([
  "ம்", "ம்ம்", "ம்ம்ம்", "ம்ம", "ஹ்ம்", "ஹ்ம்ம்", "ஆ", "ஆஆ", "ஏ", "எ", "ஹா", "அ",
  "उम्म", "उम", "हम्म", "अं", "अंअ", "आ", "ए", "एह", "ह्म्म",
  "um", "umm", "ummm", "uh", "uhh", "uhm", "er", "erm", "ah", "ahh", "eh", "hmm", "hm", "mm", "mmm",
]);
// hesitation phrases that only fill time: "அது வந்து", "என்னன்னா", "वो क्या है", "you know"
const FILLER_PHRASE = /(^|\s)(அது\s+வந்து|அதாவது\s+வந்து|என்னன்னா|என்ன\s+சொல்ல\s+வரேன்னா|என்ன\s+சொல்றதுன்னா|वो\s+क्या\s+है\s+कि|वो\s+क्या\s+है|बात\s+ये\s+है\s+कि|मतलब\s+कि|you\s+know|kind\s+of|sort\s+of)(?=\s|$)/g;

/** The words with hesitation removed; what is left is what the person meant to say. */
export function stripFillers(text: string): string {
  const t = text.replace(FILLER_PHRASE, " ");
  const kept = t.split(/\s+/).filter((w) => w && !FILLER.has(w.toLowerCase().replace(/[.,!?।]/g, "")));
  return kept.join(" ").trim() || text.trim(); // "ம்ம்" alone is an answer (yes), not a hesitation
}

/**
 * Did the microphone catch the app's own voice? In a loud room people turn the volume up, and the
 * question comes back through the mic. Three or more words, nearly all of them from what we just said.
 * Short answers ("ஆமா", "60") are never treated as an echo, even when the question had the same word.
 */
export function isEcho(heard: string, lastSpoken: string): boolean {
  const h = normalize(heard).split(" ").filter(Boolean);
  if (h.length < 3 || !lastSpoken) return false;
  const said = new Set(normalize(lastSpoken).split(" ").filter(Boolean));
  const shared = h.filter((w) => said.has(w)).length;
  return shared / h.length >= 0.75;
}
