import { parseChoice } from "./parser";
import type { L3 } from "./types";

/** What the person is looking for. Asked right after the name. "any" (not sure) shows everything they qualify for. */
export type NeedId = "pension" | "farm" | "health" | "insurance" | "education" | "girl" | "money" | "housing" | "food" | "jobs" | "any";

const L = (en: string, ta: string, hi: string): L3 => ({ en, ta, hi });

export interface Need {
  id: NeedId;
  label: L3;
  /** Words (any language, lower case) that name this need when spoken or typed. */
  words: string[];
  /** Scheme ids that serve this need (ids from schemes.ts). */
  schemes: string[];
}

export const NEEDS: Need[] = [
  { id: "pension", label: L("Pension", "ஓய்வூதியம்", "पेंशन"),
    words: ["pension", "retire", "retirement", "old age", "widow pension", "senior", "elderly", "ஓய்வூதியம்", "முதியோர்", "முதியவர்", "பென்ஷன்", "பென்சன்", "पेंशन", "बुढ़ापा", "वृद्ध", "बुज़ुर्ग", "oivoothiyam", "pension venum"],
    schemes: ["ignoaps", "ignwps", "vay-vandana", "scss", "pm-sym", "apy"] },
  { id: "farm", label: L("Farming and crops", "விவசாயம்", "खेती-किसानी"),
    words: ["farm", "farming", "farmer", "crop", "crops", "kisan", "agriculture", "விவசாயம்", "விவசாயி", "பயிர்", "किसान", "खेती", "फसल", "vivasayam", "kheti"],
    schemes: ["pm-kisan", "pmfby", "kcc"] },
  { id: "health", label: L("Health and treatment", "மருத்துவம்", "इलाज और स्वास्थ्य"),
    words: ["health", "hospital", "treatment", "medical", "medicine", "doctor", "surgery", "மருத்துவம்", "மருத்துவ", "சிகிச்சை", "மருத்துவமனை", "சுகாதார", "इलाज", "अस्पताल", "स्वास्थ्य", "दवा", "maruthuvam", "ilaj"],
    schemes: ["pm-jay", "cmchis", "vay-vandana"] },
  { id: "insurance", label: L("Insurance", "காப்பீடு", "बीमा"),
    words: ["insurance", "accident", "life cover", "death cover", "காப்பீடு", "இன்சூரன்ஸ்", "बीमा", "इंश्योरेंस", "kaappeedu"],
    schemes: ["pmsby", "pmjjby", "pmfby", "pm-jay", "cmchis"] },
  { id: "education", label: L("Education and scholarships", "கல்வி மற்றும் உதவித்தொகை", "पढ़ाई और छात्रवृत्ति"),
    words: ["education", "school", "college", "study", "studies", "scholarship", "fees", "கல்வி", "படிப்பு", "பள்ளி", "கல்லூரி", "உதவித்தொகை", "ஸ்காலர்ஷிப்", "शिक्षा", "पढ़ाई", "छात्रवृत्ति", "स्कॉलरशिप", "kalvi", "padippu"],
    schemes: ["nmmss", "pudhumai-penn"] },
  { id: "girl", label: L("Support for girls and women", "பெண்கள் மற்றும் சிறுமிகளுக்கான உதவி", "बेटियों और महिलाओं के लिए सहायता"),
    words: ["girl", "daughter", "women", "woman", "lady", "female", "பெண்", "மகள்", "பெண்கள்", "बेटी", "लड़की", "महिला", "औरत", "ponnu", "beti"],
    schemes: ["ssy", "pudhumai-penn", "pmuy", "ignwps"] },
  { id: "money", label: L("Bank account and loans", "வங்கிக் கணக்கு மற்றும் கடன்", "बैंक खाता और लोन"),
    words: ["bank", "account", "loan", "credit", "savings", "money", "business loan", "வங்கி", "கணக்கு", "கடன்", "சேமிப்பு", "बैंक", "खाता", "लोन", "कर्ज", "बचत", "kadan", "vangi"],
    schemes: ["pmjdy", "pm-mudra", "pm-svanidhi", "kcc", "posa", "ssy"] },
  { id: "housing", label: L("Housing", "வீடு கட்ட உதவி", "घर के लिए सहायता"),
    words: ["house", "home", "housing", "shelter", "வீடு", "வீட்டு", "घर", "मकान", "आवास", "veedu", "ghar"],
    schemes: ["pmay-g"] },
  { id: "food", label: L("Ration and food", "ரேஷன் மற்றும் உணவு", "राशन और खाना"),
    words: ["ration", "food", "grain", "rice", "gas", "lpg", "cylinder", "ரேஷன்", "உணவு", "அரிசி", "கேஸ்", "சிலிண்டர்", "राशन", "अनाज", "खाना", "गैस", "सिलेंडर", "arisi"],
    schemes: ["nfsa-ration", "pmuy"] },
  { id: "jobs", label: L("Jobs and skill training", "வேலை மற்றும் திறன் பயிற்சி", "रोज़गार और हुनर"),
    words: ["job", "jobs", "skill", "skills", "training", "employment", "business", "shop", "self employed", "வேலை", "திறன்", "பயிற்சி", "தொழில்", "வியாபாரம்", "रोज़गार", "रोजगार", "हुनर", "कौशल", "प्रशिक्षण", "कारोबार", "व्यापार", "velai", "rozgar"],
    schemes: ["pmkvy", "pm-vishwakarma", "pm-svanidhi", "pm-mudra"] },
  { id: "any", label: L("I am not sure, show everything", "எனக்குத் தெரியவில்லை, எல்லாவற்றையும் காட்டுங்கள்", "पता नहीं, सब दिखाइए"),
    words: ["everything", "anything", "all", "not sure", "dont know", "don't know", "any", "whatever", "எல்லாம்", "எல்லாவற்றையும்", "தெரியாது", "தெரியல", "सब", "सब कुछ", "कुछ भी", "पता नहीं", "ellam", "sab"],
    schemes: [] },
];

export const needById = (id: string | undefined) => NEEDS.find((n) => n.id === id);

/** Does this scheme serve the need? "any" (or no need) serves everything. */
export const servesNeed = (schemeId: string, need: NeedId | undefined): boolean => {
  if (!need || need === "any") return true;
  return needById(need)?.schemes.includes(schemeId) ?? true;
};

/** Which need was named. A whole-word match beats a substring; the first need in the list wins ties. */
export function parseNeed(text: string): NeedId | undefined {
  const t = text.toLowerCase().replace(/[.,!?।]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return undefined;
  const padded = ` ${t} `;
  for (const n of NEEDS) if (n.words.some((w) => padded.includes(` ${w} `))) return n.id;
  for (const n of NEEDS) if (n.words.some((w) => w.length >= 4 && t.includes(w))) return n.id;
  const k = parseChoice(t, NEEDS.length); // "number three"
  return k ? NEEDS[k - 1].id : undefined;
}

/** The spoken question: a numbered list, one option at a time, then how to answer. */
export function needSpoken(ui: "en" | "ta" | "hi"): string {
  const word = { en: "Option", ta: "விருப்பம்", hi: "विकल्प" }[ui];
  const list = NEEDS.map((n, i) => `${word} ${i + 1}: ${n.label[ui]}.`).join(" ");
  return {
    en: `What are you looking for? Here are your options. ${list} Say the number or the name, or tell me in your own words.`,
    ta: `நீங்கள் எதைத் தேடுகிறீர்கள்? இதோ விருப்பங்கள். ${list} எண்ணையோ பெயரையோ சொல்லுங்கள், அல்லது உங்கள் சொந்த வார்த்தைகளில் சொல்லுங்கள்.`,
    hi: `आप क्या ढूँढ रहे हैं? ये विकल्प हैं। ${list} नंबर या नाम बोलिए, या अपने शब्दों में बताइए।`,
  }[ui];
}
