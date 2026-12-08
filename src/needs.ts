import { parseChoice } from "./parser";
import type { L3 } from "./types";

/** What the person is looking for. Asked right after the name. "any" (not sure) shows everything they qualify for. */
export type NeedId = "pension" | "farm" | "health" | "insurance" | "education" | "girl" | "money" | "housing" | "food" | "jobs" | "disability" | "community" | "animals" | "any";

const L = (en: string, ta: string, hi: string): L3 => ({ en, ta, hi });

export interface Need {
  id: NeedId;
  label: L3;
  /** Words (any language, lower case) that name this need when spoken or typed. */
  words: string[];
  /** Scheme categories (data/schemes/<category>.json) that serve this need, plus single schemes from other categories. */
  categories: string[];
  schemes?: string[];
}

export const NEEDS: Need[] = [
  { id: "pension", label: L("Pension", "ஓய்வூதியம்", "पेंशन"),
    words: ["pension", "retire", "retirement", "old age", "widow pension", "senior", "elderly", "ஓய்வூதியம்", "முதியோர்", "முதியவர்", "பென்ஷன்", "பென்சன்", "पेंशन", "बुढ़ापा", "वृद्ध", "बुज़ुर्ग", "oivoothiyam", "pension venum"],
    categories: ["pension"], schemes: ["pm-sym", "apy"] },
  { id: "farm", label: L("Farming and crops", "விவசாயம்", "खेती-किसानी"),
    words: ["farm", "farming", "farmer", "crop", "crops", "kisan", "agriculture", "விவசாயம்", "விவசாயி", "பயிர்", "किसान", "खेती", "फसल", "vivasayam", "kheti"],
    categories: ["farmers"], schemes: ["tn-pcard-animal-husbandry", "pmmsy"] },
  { id: "health", label: L("Health and treatment", "மருத்துவம்", "इलाज और स्वास्थ्य"),
    words: ["health", "hospital", "treatment", "medical", "medicine", "doctor", "surgery", "மருத்துவம்", "மருத்துவ", "சிகிச்சை", "மருத்துவமனை", "சுகாதார", "इलाज", "अस्पताल", "स्वास्थ्य", "दवा", "maruthuvam", "ilaj"],
    categories: ["health"], schemes: ["tn-disability-pension", "adip"] },
  { id: "insurance", label: L("Insurance", "காப்பீடு", "बीमा"),
    words: ["insurance", "accident", "life cover", "death cover", "காப்பீடு", "இன்சூரன்ஸ்", "बीमा", "इंश्योरेंस", "kaappeedu"],
    categories: [], schemes: ["pmsby", "pmjjby", "pmfby", "cmchis"] },
  { id: "education", label: L("Education and scholarships", "கல்வி மற்றும் உதவித்தொகை", "पढ़ाई और छात्रवृत्ति"),
    words: ["padikka", "padikkanum", "படிக்க", "education", "school", "college", "study", "studies", "scholarship", "fees", "கல்வி", "படிப்பு", "பள்ளி", "கல்லூரி", "உதவித்தொகை", "ஸ்காலர்ஷிப்", "शिक्षा", "पढ़ाई", "छात्रवृत्ति", "स्कॉलरशिप", "kalvi", "padippu"],
    categories: ["students"], schemes: ["pudhumai-penn", "tn-adtw-free-education", "tn-adtw-exam-fee", "tn-adtw-professional-books", "tn-rural-girls-incentive", "tn-disability-children-scholarship"] },
  { id: "girl", label: L("Support for girls and women", "பெண்கள் மற்றும் சிறுமிகளுக்கான உதவி", "बेटियों और महिलाओं के लिए सहायता"),
    words: ["penn", "kalyana", "kalyanam", "thirumanam", "marriage", "கல்யாணம்", "திருமணம்", "girl", "daughter", "women", "woman", "lady", "female", "பெண்", "மகள்", "பெண்கள்", "बेटी", "लड़की", "महिला", "औरत", "ponnu", "beti"],
    categories: ["women"], schemes: ["tn-widow-pension", "tn-rural-girls-incentive", "jsy", "jssk", "tn-coop-women-entrepreneur-loan", "day-nrlm"] },
  { id: "money", label: L("Bank account and loans", "வங்கிக் கணக்கு மற்றும் கடன்", "बैंक खाता और लोन"),
    words: ["kaasu", "kasu", "panam", "kadan", "லோன்", "காசு", "பணம்", "bank", "account", "loan", "credit", "savings", "money", "business loan", "வங்கி", "கணக்கு", "கடன்", "சேமிப்பு", "बैंक", "खाता", "लोन", "कर्ज", "बचत", "kadan", "vangi"],
    categories: ["livelihood"], schemes: ["kcc"] },
  { id: "housing", label: L("Housing", "வீடு கட்ட உதவி", "घर के लिए सहायता"),
    words: ["house", "home", "housing", "shelter", "வீடு", "வீட்டு", "घर", "मकान", "आवास", "veedu", "ghar"],
    categories: ["housing"], schemes: ["tn-fishermen-housing"] },
  { id: "food", label: L("Ration and food", "ரேஷன் மற்றும் உணவு", "राशन और खाना"),
    words: ["ration", "food", "grain", "rice", "gas", "lpg", "cylinder", "ரேஷன்", "உணவு", "அரிசி", "கேஸ்", "சிலிண்டர்", "राशन", "अनाज", "खाना", "गैस", "सिलेंडर", "arisi"],
    categories: [], schemes: ["pmuy", "tn-breakfast-scheme"] },
  { id: "jobs", label: L("Jobs and skill training", "வேலை மற்றும் திறன் பயிற்சி", "रोज़गार और हुनर"),
    words: ["job", "jobs", "skill", "skills", "training", "employment", "business", "shop", "self employed", "வேலை", "திறன்", "பயிற்சி", "தொழில்", "வியாபாரம்", "रोज़गार", "रोजगार", "हुनर", "कौशल", "प्रशिक्षण", "कारोबार", "व्यापार", "velai", "rozgar"],
    categories: ["workers", "livelihood"] },
  { id: "disability", label: L("Disability support", "மாற்றுத் திறனாளிகளுக்கான உதவி", "दिव्यांगों के लिए सहायता"),
    words: ["disability", "disabled", "handicapped", "blind", "deaf", "wheelchair", "மாற்றுத்திறன்", "மாற்றுத் திறன்", "ஊனம்", "ஊனமுற்ற", "பார்வையற்ற", "காது கேளாத", "दिव्यांग", "विकलांग", "अंधा", "बहरा", "viklang", "divyang"],
    categories: ["disability"], schemes: ["tn-unemployment-disability"] },
  { id: "community", label: L("SC, ST, BC and minority welfare", "ஆதிதிராவிடர், பழங்குடி, பிற்படுத்தப்பட்டோர் நலன்", "SC, ST, पिछड़ा वर्ग और अल्पसंख्यक कल्याण"),
    words: ["sc", "st", "obc", "bc", "mbc", "dalit", "tribal", "adi dravidar", "minority", "caste", "ஆதிதிராவிடர்", "பழங்குடி", "பிற்படுத்தப்பட்ட", "சிறுபான்மை", "சாதி", "दलित", "आदिवासी", "पिछड़ा", "अल्पसंख्यक", "जाति"],
    categories: ["social"], schemes: ["tn-free-house-adi-dravidar", "tn-free-house-site-bc", "tn-bc-postmatric", "tn-bc-prematric", "stand-up-india", "tn-animal-husbandry-scst"] },
  { id: "animals", label: L("Fishing, cattle and village livelihoods", "மீன்பிடி, கால்நடை, கிராம வாழ்வாதாரம்", "मछली पालन, पशुपालन और ग्रामीण आजीविका"),
    words: ["fish", "fishing", "fisherman", "boat", "cattle", "cow", "goat", "buffalo", "poultry", "chicken", "silk", "மீன்", "மீனவ", "படகு", "மாடு", "ஆடு", "எருமை", "கோழி", "பட்டு", "मछली", "मछुआरा", "नाव", "गाय", "बकरी", "भैंस", "मुर्गी", "पशु", "meen", "maadu"],
    categories: ["fisheries"] },
  { id: "any", label: L("I am not sure, show everything", "எனக்குத் தெரியவில்லை, எல்லாவற்றையும் காட்டுங்கள்", "पता नहीं, सब दिखाइए"),
    words: ["help", "udhavi", "ethavathu", "edhavathu", "ellam", "ellaam", "எதாவது", "ஏதாவது", "everything", "anything", "all", "not sure", "dont know", "don't know", "any", "whatever", "எல்லாம்", "எல்லாவற்றையும்", "தெரியாது", "தெரியல", "सब", "सब कुछ", "कुछ भी", "पता नहीं", "ellam", "sab"],
    categories: [] },
];

export const needById = (id: string | undefined) => NEEDS.find((n) => n.id === id);

/** Does this scheme serve the need? "any" (or no need) serves everything. */
export const servesNeed = (s: { id: string; category: string }, need: NeedId | undefined): boolean => {
  if (!need || need === "any") return true;
  const n = needById(need);
  return !n || n.categories.includes(s.category) || !!n.schemes?.includes(s.id);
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

/** The spoken question. First a short open question with a few examples, so nobody sits through a long list;
 *  when that did not work (full = true), every option, one short sentence each. */
export function needSpoken(ui: "en" | "ta" | "hi", full = false): string {
  if (!full) return {
    en: "What help do you need today? For example: pension, farming, health, or studies. Just tell me in your own words.",
    ta: "இன்று உங்களுக்கு என்ன உதவி வேண்டும்? உதாரணமாக: ஓய்வூதியம், விவசாயம், மருத்துவம், அல்லது படிப்பு. உங்கள் வார்த்தைகளில் சொல்லுங்கள்.",
    hi: "आज आपको किस चीज़ में मदद चाहिए? जैसे: पेंशन, खेती, इलाज, या पढ़ाई। अपने शब्दों में बताइए।",
  }[ui];
  const list = NEEDS.map((n, i) => `${i + 1}. ${n.label[ui]}.`).join(" ");
  return {
    en: `I can help with these. ${list} Say the number or the name.`,
    ta: `இவற்றில் உதவ முடியும். ${list} எண்ணையோ பெயரையோ சொல்லுங்கள்.`,
    hi: `मैं इनमें मदद कर सकता हूँ। ${list} नंबर या नाम बोलिए।`,
  }[ui];
}
