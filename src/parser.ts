import { JOBS } from "./jobs";
import type { Job } from "./jobs";
import type { LangCode, Profile } from "./types";

/**
 * Rule-based understanding for Tamil, Hindi (Devanagari and romanised), and English.
 * It runs entirely in the browser, with no API key.
 * One spoken sentence can fill several profile slots at once.
 */

const DIGITS: Record<string, string> = {
  "௦": "0", "௧": "1", "௨": "2", "௩": "3", "௪": "4", "௫": "5", "௬": "6", "௭": "7", "௮": "8", "௯": "9",
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

export function normalize(text: string): string {
  let t = text.toLowerCase().normalize("NFC");
  t = t.replace(/[௦-௯०-९]/g, (c) => DIGITS[c] ?? c);
  // Drop punctuation but keep decimals such as 2.5
  t = t.replace(/(?<!\d)[.,]|[.,](?!\d)/g, " ");
  t = t.replace(/[!?;:।"'()\-–_/₹]/g, " ");
  // Split digits glued to letters: "2ஏக்கர்" -> "2 ஏக்கர்", "10th" -> "10 th"
  t = t.replace(/(\d)([^\d\s.])/g, "$1 $2").replace(/([^\d\s.])(\d)/g, "$1 $2");
  return t.replace(/\s+/g, " ").trim();
}

export const tokenize = (text: string): string[] => normalize(text).split(" ").filter(Boolean);

// ---------------------------------------------------------------- number words

const UNITS: Record<string, number> = {};
const TENS: Record<string, number> = {};
const TENS_PREFIX: Record<string, number> = {};
const FULL: Record<string, number> = {
  "पच्चीस": 25, "पैंतीस": 35, "पैंतालीस": 45, "पचपन": 55, "पैंसठ": 65, "पचहत्तर": 75,
};

// Colloquial Tamil teens, hundreds and halves ("ஒண்ணரை" = 1.5, "ரெண்டரை" = 2.5).
Object.assign(FULL, {
  "பதினொன்று": 11, "பதினொன்னு": 11, "பதினொண்ணு": 11, "பன்னிரண்டு": 12, "பன்னெண்டு": 12, "பன்னண்டு": 12,
  "பதின்மூன்று": 13, "பதிமூணு": 13, "பதினான்கு": 14, "பதினாலு": 14, "பதினைந்து": 15, "பதினஞ்சு": 15, "பதினைஞ்சு": 15,
  "பதினாறு": 16, "பதினேழு": 17, "பதினெட்டு": 18, "பத்தொன்பது": 19, "பத்தொம்பது": 19, "நூறு": 100,
  "அரை": 0.5, "ஒன்றரை": 1.5, "ஒண்ணரை": 1.5, "ஒன்னரை": 1.5, "இரண்டரை": 2.5, "ரெண்டரை": 2.5, "மூன்றரை": 3.5, "மூணரை": 3.5,
});

// ------------------------------------------------------------ spelling tolerance
// Speech engines spell the same spoken word several ways. Fold the usual confusions so that
// both sides of a comparison become identical. Folding is applied to the word list as well, so it is symmetric.

const foldCache = new Map<string, string>();
export function fold(s: string): string {
  const hit = foldCache.get(s);
  if (hit !== undefined) return hit;
  const t = s
    // Tamil: ந ண ன, ல ள ழ, ர ற and long/short vowel signs are often confused
    .replace(/[ணந]/g, "ன").replace(/[ளழ]/g, "ல").replace(/ற/g, "ர")
    .replace(/ே/g, "ெ").replace(/ோ/g, "ொ").replace(/ீ/g, "ி").replace(/ூ/g, "ு")
    .replace(/ஏ/g, "எ").replace(/ஓ/g, "ஒ").replace(/ஈ/g, "இ").replace(/ஊ/g, "உ")
    // Devanagari: nukta, chandrabindu/anusvara, long/short vowels, श ष स, ण न
    .replace(/\u093C/g, "").replace(/ँ/g, "ं").replace(/ी/g, "ि").replace(/ू/g, "ु").replace(/[शष]/g, "स").replace(/ण/g, "न")
    // Roman: doubled vowels and aspirates (kisaan/kisan, theek/thik, haan/han)
    .replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/ii/g, "i").replace(/uu/g, "u")
    .replace(/th/g, "t").replace(/dh/g, "d").replace(/bh/g, "b").replace(/ph/g, "f").replace(/w/g, "v");
  foldCache.set(s, t);
  return t;
}

/** Edit distance, used only for one-letter slips in longer Tamil/Hindi keywords. */
function within1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || a === b;
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}

const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);
const indexCache = new WeakMap<object, Record<string, number>>();
/** Look a word up in a number table: exact first, then spelling-folded. */
function look(map: Record<string, number>, w: string): number | undefined {
  if (map[w] !== undefined) return map[w];
  if (w.length < 3) return undefined;
  let idx = indexCache.get(map);
  if (!idx) {
    idx = {};
    for (const k of Object.keys(map)) if (k.length >= 3 && idx[fold(k)] === undefined) idx[fold(k)] = map[k];
    indexCache.set(map, idx);
  }
  return idx[fold(w)];
}

// Spoken Tamil fuses tens and units: "அம்பத்தஞ்சு" (55) = அம்பத்து + அஞ்சு; "முப்பத்தெட்டு" (38).
const TAMIL_TENS_STEM: Array<[string, number]> = [
  ["இருபத்", 20], ["இருவத்", 20], ["முப்பத்", 30], ["நாற்பத்", 40], ["நாப்பத்", 40], ["நாற்பது", 40],
  ["ஐம்பத்", 50], ["அம்பத்", 50], ["அறுபத்", 60], ["அறுவத்", 60], ["எழுபத்", 70], ["எழுவத்", 70],
  ["எண்பத்", 80], ["தொண்ணூற்", 90], ["தொண்ணூத்", 90],
];
const VOWEL_SIGN: Record<string, string> = { "": "அ", "ா": "ஆ", "ி": "இ", "ீ": "ஈ", "ு": "உ", "ூ": "ஊ", "ெ": "எ", "ே": "ஏ", "ை": "ஐ", "ொ": "ஒ", "ோ": "ஓ" };

function tamilCompound(raw: string): number | undefined {
  const tok = fold(raw);
  for (const [stem, tens] of TAMIL_TENS_STEM) {
    const fs = fold(stem);
    if (!tok.startsWith(fs) || tok.length === fs.length) continue;
    const rest = tok.slice(fs.length);
    const cands = [rest];
    const m = rest.match(/^த([ாிுெொை]?)(.*)$/); // folded signs: ீ ூ ே ோ became ி ு ெ ொ
    if (m) cands.push((VOWEL_SIGN[m[1]] ?? "") + m[2]);
    for (const c of cands) {
      const u = look(UNITS, c);
      if (u !== undefined && u > 0 && u < 10) return tens + u;
    }
  }
  return undefined;
}

function reg(map: Record<string, number>, value: number, words: string) {
  for (const w of words.split(" ")) map[w] = value;
}


// Hindi numbers 11-100 are irregular, so they are listed in full (Devanagari and Roman).
const HINDI_NUMBERS: Array<[number, string]> = [
  [11, "ग्यारह gyarah gyaarah"], [12, "बारह barah baarah"], [13, "तेरह terah"], [14, "चौदह chaudah"], [15, "पंद्रह पन्द्रह pandrah"],
  [16, "सोलह solah"], [17, "सत्रह satrah"], [18, "अठारह atharah"], [19, "उन्नीस unnis"], [21, "इक्कीस ikkis"], [22, "बाईस baais bais"],
  [23, "तेईस teis"], [24, "चौबीस chaubis"], [25, "पच्चीस pachchis pachis"], [26, "छब्बीस chhabbis"], [27, "सत्ताईस sattais"],
  [28, "अट्ठाईस अठाईस atthais"], [29, "उनतीस untis"], [31, "इकतीस iktis"], [32, "बत्तीस battis"], [33, "तैंतीस taintis"],
  [34, "चौंतीस chauntis"], [35, "पैंतीस paintis"], [36, "छत्तीस chhattis"], [37, "सैंतीस saintis"], [38, "अड़तीस adtis"],
  [39, "उनतालीस untalis"], [41, "इकतालीस iktalis"], [42, "बयालीस byalis bayalis"], [43, "तैंतालीस taintalis"], [44, "चौवालीस chaualis"],
  [45, "पैंतालीस paintalis"], [46, "छियालीस chhiyalis"], [47, "सैंतालीस saintalis"], [48, "अड़तालीस adtalis"], [49, "उनचास unchas"],
  [51, "इक्यावन ikyavan"], [52, "बावन bavan"], [53, "तिरपन तिरेपन tirpan"], [54, "चौवन chauvan"], [55, "पचपन pachpan"],
  [56, "छप्पन chhappan"], [57, "सत्तावन sattavan"], [58, "अट्ठावन अठावन atthavan"], [59, "उनसठ unsath"], [61, "इकसठ iksath"],
  [62, "बासठ basath"], [63, "तिरसठ tirsath"], [64, "चौंसठ chaunsath"], [65, "पैंसठ painsath"], [66, "छियासठ chhiyasath"],
  [67, "सड़सठ sadsath"], [68, "अड़सठ adsath"], [69, "उनहत्तर unhattar"], [71, "इकहत्तर ikhattar"], [72, "बहत्तर bahattar"],
  [73, "तिहत्तर tihattar"], [74, "चौहत्तर chauhattar"], [75, "पचहत्तर pachhattar"], [76, "छिहत्तर chhihattar"], [77, "सतहत्तर sathattar"],
  [78, "अठहत्तर athattar"], [79, "उनासी unasi"], [81, "इक्यासी ikyasi"], [82, "बयासी bayasi"], [83, "तिरासी tirasi"],
  [84, "चौरासी chaurasi"], [85, "पचासी pachasi"], [86, "छियासी chhiyasi"], [87, "सत्तासी sattasi"], [88, "अट्ठासी atthasi"],
  [89, "नवासी navasi"], [91, "इक्यानबे ikyanbe"], [92, "बानवे banve"], [93, "तिरानवे tiranve"], [94, "चौरानवे chauranve"],
  [95, "पचानवे pachanve"], [96, "छियानवे chhiyanve"], [97, "सत्तानवे sattanve"], [98, "अट्ठानवे atthanve"], [99, "निन्यानवे ninyanve"],
  [100, "सौ sau"], [0.5, "आधा आधी aadha aadhi adha"], [1.5, "डेढ़ डेढ dedh derh"], [2.5, "ढाई dhai adhai"],
];
for (const [n, words] of HINDI_NUMBERS) for (const w of words.split(" ")) FULL[w] = n;

// English teens, half and hundred.
const ENGLISH_NUMBERS: Array<[number, string]> = [
  [11, "eleven"], [12, "twelve"], [13, "thirteen"], [14, "fourteen"], [15, "fifteen"], [16, "sixteen"], [17, "seventeen"],
  [18, "eighteen"], [19, "nineteen"], [100, "hundred"], [0.5, "half"],
];
for (const [n, words] of ENGLISH_NUMBERS) for (const w of words.split(" ")) FULL[w] = n;

reg(UNITS, 0, "zero sifar பூஜ்ஜியம் பூஜ்யம் शून्य");
reg(UNITS, 1, "one ek ஒன்று ஒண்ணு ஒன்னு ஒரு एक");
reg(UNITS, 2, "two do இரண்டு ரெண்டு दो");
reg(UNITS, 3, "three teen மூன்று மூணு तीन");
reg(UNITS, 4, "four char நான்கு நாலு चार");
reg(UNITS, 5, "five paanch panch ஐந்து அஞ்சு पाँच पांच");
reg(UNITS, 6, "six chhe chah ஆறு छह छः");
reg(UNITS, 7, "seven saat ஏழு सात");
reg(UNITS, 8, "eight aath எட்டு आठ");
reg(UNITS, 9, "nine nau ஒன்பது ஒம்பது ஒம்போது நவ नौ");
reg(UNITS, 10, "ten das பத்து दस");

reg(TENS, 20, "twenty bees இருபது बीस");
reg(TENS, 30, "thirty tees முப்பது तीस");
reg(TENS, 40, "forty chalis நாற்பது நாப்பது चालीस");
reg(TENS, 50, "fifty pachas ஐம்பது அம்பது पचास");
reg(TENS, 60, "sixty saath அறுபது அறுவது साठ");
reg(TENS, 70, "seventy sattar எழுபது सत्तर");
reg(TENS, 80, "eighty assi எண்பது अस्सी");
reg(TENS, 90, "ninety nabbe தொண்ணூறு नब्बे");

reg(TENS_PREFIX, 20, "இருபத்தி இருபத்து");
reg(TENS_PREFIX, 30, "முப்பத்தி முப்பத்து");
reg(TENS_PREFIX, 40, "நாற்பத்தி நாப்பத்தி");
reg(TENS_PREFIX, 50, "ஐம்பத்தி அம்பத்தி");
reg(TENS_PREFIX, 60, "அறுபத்தி");
reg(TENS_PREFIX, 70, "எழுபத்தி");
reg(TENS_PREFIX, 80, "எண்பத்தி");
reg(TENS_PREFIX, 90, "தொண்ணூற்றி");

/** First number found in a token list: digits or number words ("sixty five", "அறுபத்தி ஐந்து"). */
export function numberFromTokens(toks: string[]): number | undefined {
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (/^\d+(\.\d+)?$/.test(t)) return parseFloat(t);
    const whole = look(FULL, t);
    if (whole !== undefined) return whole;
    const fused = tamilCompound(t);
    if (fused !== undefined) return fused;
    const next = toks[i + 1];
    const nu = next !== undefined ? look(UNITS, next) : undefined;
    const nextUnit = nu !== undefined && nu > 0 && nu < 10 ? nu : 0;
    const tens = look(TENS, t);
    if (tens !== undefined) return tens + nextUnit;
    const prefix = look(TENS_PREFIX, t);
    if (prefix !== undefined) return prefix + nextUnit;
    const unit = look(UNITS, t);
    if (unit !== undefined) return unit;
  }
  return undefined;
}

export const parseNumber = (text: string): number | undefined => numberFromTokens(tokenize(text));

// ----------------------------------------------------------------- helpers

/** Keyword match: exact prefix, or the same word with usual spelling variants, or (Tamil/Hindi, 5+ code units) one letter off. */
function startsWord(t: string, p: string, fuzzy = true): boolean {
  if (t.startsWith(p)) return true;
  if (p.length < 4 || t.length < 3) return false; // very short words stay exact: too easy to match by accident
  const ft = fold(t), fp = fold(p);
  if (ft.startsWith(fp)) return true;
  if (!fuzzy || isAscii(p) || fp.length < 5) return false;
  // allow one letter missing, extra or wrong: compare the word's start at three lengths
  return [fp.length - 1, fp.length, fp.length + 1].some((k) => within1(ft.slice(0, k), fp));
}
const startsAny = (t: string, list: string[], fuzzy = true) => list.some((p) => startsWord(t, p, fuzzy));
const sameWord = (t: string, e: string) => t === e || (t.length >= 4 && fold(t) === fold(e));
const anyToken = (toks: string[], starts: string[], exact: string[] = [], fuzzy = true) =>
  toks.some((t) => exact.some((e) => sameWord(t, e)) || startsAny(t, starts, fuzzy));

/** Number found just before token i (up to two tokens back). */
function numberBefore(toks: string[], i: number): number | undefined {
  for (const k of [2, 1]) {
    if (i - k < 0) continue;
    const n = numberFromTokens(toks.slice(i - k, i));
    if (n !== undefined) return n;
  }
  return undefined;
}

const ACRE = ["ஏக்கர்", "ஏக்கர", "acre", "एकड़", "एकड", "ekad", "ekkar"];
const AGE_KW = ["வயது", "வயசு", "year", "yr", "साल", "वर्ष", "उम्र", "umar", "age"];
const CLASS_AFTER = ["th", "st", "nd", "rd", "வது", "ஆம்", "वीं", "वी", "standard", "std"];
const CLASS_BEFORE = ["class", "standard", "std", "வகுப்பு", "கிளாஸ்", "कक्षा", "क्लास"];

function findLand(toks: string[]): number | undefined {
  for (let i = 0; i < toks.length; i++) {
    if (startsAny(toks[i], ACRE)) {
      const n = numberBefore(toks, i);
      if (n !== undefined) return n;
    }
  }
  return undefined;
}

function findAge(toks: string[]): number | undefined {
  for (let i = 0; i < toks.length; i++) {
    if (startsAny(toks[i], AGE_KW)) {
      const before = numberBefore(toks, i);
      if (before !== undefined && before >= 1 && before <= 110) return before;
      const after = numberFromTokens(toks.slice(i + 1, i + 3));
      if (after !== undefined && after >= 1 && after <= 110) return after;
    }
  }
  return undefined;
}

function findClass(toks: string[]): number | undefined {
  for (let i = 0; i < toks.length; i++) {
    if (!/^\d{1,2}$/.test(toks[i])) continue;
    const n = parseInt(toks[i], 10);
    if (n < 1 || n > 12) continue;
    const next = toks[i + 1];
    const prev = toks[i - 1];
    if ((next && startsAny(next, CLASS_AFTER)) || (prev && startsAny(prev, CLASS_BEFORE))) return n;
  }
  return undefined;
}

// ----------------------------------------------------------- keyword groups

const FARMER = ["விவசாய", "உழவ", "பயிர்", "நெல்", "தோட்ட", "farmer", "farm", "cultivat", "agricultur", "crop", "paddy", "kheti", "kisaan", "किसान", "खेती", "किसानी", "फसल", "धान", "kisan", "किसान", "खेत", "खेती", "khet", "kheti"];
const WORKER = ["கூலி", "தொழிலாளி", "வேலைக்கு", "construction", "mason", "mistri", "मिस्त्री", "मज़दूरी", "मजदूरी", "दिहाड़ी", "dihadi", "labour", "labor", "worker", "wage", "मजदूर", "मज़दूर", "mazdoor", "daily"];
const STUDENT = ["படிக்கிற", "படிக்கும்", "படிப்ப", "மாணவ", "student", "school", "college", "padh", "पढ़", "पढ", "स्कूल", "विद्यार्थी"];
const GIRL = ["பொண்ணு", "பெண்", "மகள", "பொண்", "daughter", "girl", "daughter", "girl", "बेटी", "लड़की", "beti", "ladki"];
const WIDOW = ["விதவை", "widow", "विधवा", "vidhwa"];
const ELDERLY = ["pensioner", "retired", "old age", "senior citizen", "बूढ़े", "बूढ़ा", "बुढ़ापा", "budha", "ரிட்டயர்","முதியவ", "வயதானவ", "வயசான", "பெரியவங்க", "senior", "elderly", "बुज़ुर्ग", "बुजुर्ग", "वृद्ध"];
const OTHER = ["வேறு", "other", "housewife", "homemaker", "இல்லத்தரசி", "गृहिणी", "unemployed"];

const LOW_START = ["बहुत कम", "थोड़ी", "thodi", "kamzor", "कमज़ोर", "மிகக் குறைவு", "கம்மி", "குறைச்ச", "கொஞ்ச", "குறைவ", "குறைந்த", "ஏழை", "வறும", "poor", "गरीब", "garib", "gareeb"];
const LOW_EXACT = ["low", "कम", "kam", "less"];
const MED_START = ["நடுத்தர", "சுமார", "பரவாயில்ல", "medium", "middle", "मध्यम", "madhyam", "average"];
const MED_EXACT = ["ठीक", "theek", "okay"];
const HIGH_START = ["bahut zyada", "ज़्यादा", "good income", "அதிக", "நிறைய", "ஜாஸ்தி", "high", "ज़्यादा", "ज्यादा", "zyada"];

export function parseIncome(text: string): Profile["income"] | undefined {
  const toks = tokenize(text);
  if (anyToken(toks, LOW_START, LOW_EXACT)) return "low";
  if (anyToken(toks, MED_START, MED_EXACT)) return "medium";
  if (anyToken(toks, HIGH_START)) return "high";
  return undefined;
}

/**
 * Extract everything we can from one spoken sentence.
 * Example: "எனக்கு 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி"
 *   -> farmer, 2 acres, daughter in class 10, low income.
 */
export function parseProfile(text: string): Profile {
  const toks = tokenize(text);
  const str = normalize(text);
  const p: Profile = {};

  const land = findLand(toks);
  if (land !== undefined) p.landAcres = land;

  if (anyToken(toks, FARMER) || (land !== undefined && land > 0)) p.occupation = "farmer";
  else if (anyToken(toks, WORKER)) p.occupation = "worker";

  const age = findAge(toks);
  if (age !== undefined) p.age = age;

  if (anyToken(toks, WIDOW) || (str.includes("கணவ") && (str.includes("இறந்") || str.includes("இழந்")))) p.widow = true;
  if (anyToken(toks, ELDERLY)) p.elderly = true;

  const cls = findClass(toks);
  if (cls !== undefined || anyToken(toks, STUDENT)) {
    p.studentChild = true;
    if (cls !== undefined) p.childClass = cls;
  }
  if (anyToken(toks, GIRL)) p.girlChild = true;

  const income = parseIncome(text);
  if (income) p.income = income;
  const state = parseState(text);
  if (state === "TN") p.state = state; // only when named; "other" words alone are too ambiguous inside a sentence
  return p;
}

export const hasFacts = (p: Profile) => Object.keys(p).length > 0;

// ------------------------------------------------------------- slot answers

export function parseAge(text: string): number | undefined {
  const toks = tokenize(text);
  const n = findAge(toks) ?? numberFromTokens(toks);
  return n !== undefined && n >= 1 && n <= 110 ? Math.round(n) : undefined;
}

export function parseLand(text: string): number | undefined {
  const toks = tokenize(text);
  const none = anyToken(toks, ["இல்ல", "nahi", "नहीं", "नही", "none"], ["no", "zero"]);
  if (none) return 0;
  const n = findLand(toks) ?? numberFromTokens(toks);
  return n !== undefined && n >= 0 && n <= 1000 ? n : undefined;
}

export function parseOccupationAnswer(text: string): Profile | undefined {
  const p = parseProfile(text);
  const specific = p.occupation || p.widow || p.elderly || p.studentChild;
  if (specific) return p;
  const toks = tokenize(text);
  if (anyToken(toks, OTHER)) return { occupation: "other" };
  return undefined;
}

// ------------------------------------------------------------ yes/no, commands

const YES_START = [
  "ஆம", "சரி", "ஹா", "seri", "sari", "aam", "amam",
  "haan", "hanji", "haa", "हाँ", "हां", "हा", "सही", "ठीक", "बिल्कुल", "बिलकुल", "जी",
  "sahi", "theek", "thik", "bilkul", "bilkool",
];
const YES_EXACT = ["yes", "yeah", "yep", "yup", "ok", "okay", "correct", "right", "sure", "ha", "han", "ji", "hmm", "haa"];
const NO_START = [
  "இல்ல", "வேண்டாம", "தவறு", "illa", "vendam", "venda",
  "nahi", "nahin", "नहीं", "नही", "नहि", "galat", "गलत", "wrong", "mat",
];
const NO_EXACT = ["no", "nope", "na", "naa", "nai", "ना", "नइ"];

export function parseYesNo(text: string): boolean | undefined {
  const toks = tokenize(text);
  const no = anyToken(toks, NO_START, NO_EXACT);
  const yes = anyToken(toks, YES_START, YES_EXACT);
  if (no) return false;
  if (yes) return true;
  return undefined;
}

export type Command = "repeat" | "stop" | "back";

/** Only short utterances count as commands, so a long sentence containing "again" is not misread. */
export function parseCommand(text: string): Command | undefined {
  const toks = tokenize(text);
  if (toks.length === 0 || toks.length > 3) return undefined;
  if (anyToken(toks, ["மீண்டும்", "மறுபடி", "என்னது", "புரியல", "புரியவில்லை", "repeat", "again", "pardon", "sorry", "huh", "enna", "दोबारा", "फिर", "क्या", "समझ", "मतलब"], ["what", "kya", "என்ன", "help"])) return "repeat";
  if (anyToken(toks, ["நிறுத்த", "stop", "रुक", "बंद"], ["bas", "बस"])) return "stop";
  if (anyToken(toks, ["பின்னால", "back", "पीछे", "pichhe"])) return "back";
  return undefined;
}

// ----------------------------------------------------------- language names

const LANG_NAMES: Array<[LangCode, string[]]> = [
  ["hinglish", ["hinglish"]],
  ["ta", ["தமிழ்", "tamil", "தமிழில்"]],
  ["hi", ["हिन्दी", "हिंदी", "hindi", "ஹிந்தி", "இந்தி"]],
  ["en", ["english", "இங்கிலீஷ்", "ஆங்கிலம்", "अंग्रेज़ी", "अंग्रेजी", "angrezi"]],
  ["te", ["తెలుగు", "telugu", "தெலுங்கு"]],
  ["kn", ["ಕನ್ನಡ", "kannada", "கன்னடம்"]],
  ["ml", ["മലയാളം", "malayalam", "மலையாளம்"]],
  ["bn", ["বাংলা", "bengali", "bangla", "வங்காளம்"]],
  ["mr", ["मराठी", "marathi", "மராத்தி"]],
  ["gu", ["ગુજરાતી", "gujarati", "குஜராத்தி"]],
  ["pa", ["ਪੰਜਾਬੀ", "punjabi", "பஞ்சாபி", "पंजाबी"]],
  ["as", ["অসমীয়া", "assamese"]],
  ["ur", ["اردو", "urdu", "உருது", "उर्दू"]],
];

export function detectLanguage(text: string): LangCode | undefined {
  const toks = tokenize(text);
  if (toks.length === 0 || toks.length > 12) return undefined;
  // A long sentence names a language only when it says nothing else useful ("I need to fill a form in Tamil").
  if (toks.length > 3 && hasFacts(parseProfile(text))) return undefined;
  for (const [code, names] of LANG_NAMES) if (anyToken(toks, names)) return code;
  return undefined;
}

// ------------------------------------------------------------------ state

const TN_WORDS = ["tamil nadu", "tamilnadu", "tamilnad", "தமிழ்நாடு", "தமிழகம்", "तमिलनाडु", "तमिल नाडु"];
const OTHER_STATE = ["kerala", "karnataka", "andhra", "telangana", "maharashtra", "gujarat", "rajasthan", "punjab", "haryana", "bihar", "bengal", "odisha", "orissa", "assam", "delhi", "uttar pradesh", "madhya pradesh", "goa", "himachal", "kashmir", "jharkhand", "chhattisgarh", "uttarakhand", "puducherry", "pondicherry", "other", "another", "வேறு", "दूसरा", "अन्य", "doosra", "dusra", "केरल", "कर्नाटक", "महाराष्ट्र", "गुजरात", "राजस्थान", "बिहार", "पंजाब", "ஆந்திரா", "கேரளா", "கர்நாடகா", "புதுச்சேரி"];

export function parseState(text: string): "TN" | "other" | undefined {
  const t = normalize(text);
  if (TN_WORDS.some((w) => t.includes(w)) || tokenize(text).includes("tn")) return "TN";
  if (OTHER_STATE.some((w) => t.includes(w))) return "other";
  return undefined;
}

// ------------------------------------------------- language of what was said

const HI_WORDS = ["mera", "meri", "mere", "mujhe", "hai", "hain", "hoon", "main", "kisan", "zameen", "jameen", "khet", "beti", "beta", "paisa", "kam", "bahut", "ghar", "kya", "aap", "aapka", "chahiye", "madad", "nahi", "nahin", "haan", "hanji", "theek", "bilkul", "ek", "do", "teen", "char", "paanch"];
const HI_STRONG = ["nahi", "nahin", "haan", "hanji", "bilkul", "mujhe", "chahiye", "zameen", "kisan", "beti"];
const TA_WORDS = ["enakku", "irukku", "irukkiradhu", "naan", "nan", "illai", "illa", "ilai", "nilam", "varumanam", "vayasu", "podhum", "aamam", "seri", "vendam", "pondatti", "ponnu", "payan", "vivasayi", "vivasaayi", "ungal", "sollunga"];
const TA_STRONG = ["enakku", "irukku", "aamam", "illai", "vendam", "vivasayi", "vivasaayi", "nilam", "varumanam"];

/**
 * Which language is this text in? Script is decisive (Tamil / Devanagari letters).
 * For Latin letters we need marker words, because speech engines set to English write
 * Hindi and Tamil speech in Roman letters. Returns undefined when unsure.
 */
export function detectSpokenLanguage(text: string): "ta" | "hi" | undefined {
  const tamil = (text.match(/[\u0B80-\u0BFF]/g) || []).length;
  const deva = (text.match(/[\u0900-\u097F]/g) || []).length;
  if (tamil >= 2 && tamil >= deva) return "ta";
  if (deva >= 2) return "hi";
  const toks = tokenize(text);
  const count = (words: string[]) => toks.filter((t) => words.includes(t)).length;
  const strong = (words: string[]) => toks.some((t) => words.includes(t));
  const hi = count(HI_WORDS), ta = count(TA_WORDS);
  if (hi >= 2 || (hi >= 1 && strong(HI_STRONG))) { if (hi > ta) return "hi"; }
  if (ta >= 2 || (ta >= 1 && strong(TA_STRONG))) { if (ta > hi) return "ta"; }
  return undefined;
}

// ------------------------------------------------------- choice and digits

/** "1", "second", "இரண்டாவது", "तीसरा" -> index 1..max */
export function parseChoice(text: string, max: number): number | undefined {
  const toks = tokenize(text);
  if (anyToken(toks, ["முதல", "first", "pehla", "पहला", "पहली"])) return 1;
  if (anyToken(toks, ["இரண்டாவ", "second", "doosra", "दूसरा", "दूसरी"])) return Math.min(2, max);
  if (anyToken(toks, ["மூன்றாவ", "third", "teesra", "तीसरा", "तीसरी"])) return Math.min(3, max);
  const n = numberFromTokens(toks);
  return n !== undefined && n >= 1 && n <= max ? Math.round(n) : undefined;
}

/** Spoken digits ("nine eight seven ...") or typed digits into one string. */
export function parseDigits(text: string): string {
  let out = "";
  for (const t of tokenize(text)) {
    if (/^\d+$/.test(t)) out += t;
    else { const u = look(UNITS, t); if (u !== undefined && u < 10) out += String(u); }
  }
  return out;
}

// -------------------------------------------------------------- free text

const NAME_FILLER = /^(என்\s*பெயர்|என் பெயர்|நான்|பெயர்|my name is|my name's|name is|call me|i am|i'm|it's|this is|मेरा नाम|मेरा नाम है|मैं|नाम)\s+/i;
const NAME_SUFFIX = /\s+(என்பது|ஆகும்|என்று பெயர்|है|हूँ|हूं|हैं)\s*$/i;
const DISTRICT_FILLER = /\s*(மாவட்டம்|மாவட்டத்தில்|district|ज़िला|जिला|ज़िले|जिले)\s*$/i;

export function cleanName(text: string): string | undefined {
  const t = text.trim().replace(NAME_FILLER, "").replace(NAME_SUFFIX, "").replace(/[.!?।]+$/, "").trim();
  if (!t || /\d/.test(t)) return undefined;
  return t.length > 60 ? t.slice(0, 60) : t;
}

export function cleanDistrict(text: string): string | undefined {
  const t = text.trim().replace(DISTRICT_FILLER, "").replace(/[.!?।]+$/, "").trim();
  if (!t || /\d/.test(t)) return undefined;
  return t.length > 60 ? t.slice(0, 60) : t;
}


// ------------------------------------------------------- the first questions: name, work

export interface NameAnswer { lang?: LangCode; name?: string; facts?: Profile }

/**
 * The answer to "what is your name?". Usually a name. But people also say a language ("in Tamil"),
 * or tell their whole situation in one breath. Keep whatever facts are in it, and only call it a name
 * when it looks like one.
 */
export function parseNameAnswer(text: string): NameAnswer | undefined {
  const lang = detectLanguage(text);
  if (lang) return { lang };
  const toks = tokenize(text);
  if (toks.length === 0) return undefined;
  const facts = parseProfile(text);
  if (hasFacts(facts) && (toks.length > 3 || facts.occupation)) return { facts }; // a sentence, not a name
  if (toks.length <= 2 && parseYesNo(text) !== undefined) return undefined; // "yes" is not a name
  const name = toks.length <= 5 ? cleanName(text) : undefined;
  return name ? { name } : undefined;
}

const CHILD_WORDS = ["மகன்", "மகள்", "பிள்ளை", "குழந்தை", "பொண்ணு", "பையன்", "son", "daughter", "child", "kid", "बेटा", "बेटी", "बच्चा", "बच्ची", "लड़का", "लड़की"];
const GENERIC_OTHER = ["other", "another", "else", "something", "வேறு", "மற்றது", "अन्य", "दूसरा", "कुछ और", "और"];
const NON_ANSWER_RE = /(don'?t know|do not know|no idea|not sure|nothing|none|தெரியாது|தெரியல|இல்லை|இல்ல|पता नहीं|मालूम नहीं|कुछ नहीं|नहीं)/i;
const JOB_PREFIX = /^(i work as an?|i work as|i am an?|i am|i'm an?|i'm|my job is|my work is|i do|நான் ஒரு|நான்|என் வேலை|मैं एक|मैं|मेरा काम)\s+/i;
const JOB_SUFFIX = /\s+(வேலை பார்க்கிறேன்|வேலை செய்கிறேன்|பண்றேன்|செய்கிறேன்|பார்க்கிறேன்|करता हूँ|करती हूँ|करता हूं|करती हूं|हूँ|हूं|काम करता|काम करती|है)\s*$/i;

/** First profession named in the words. Student is only meaningful when the person asks about themselves. */
export function matchJob(toks: string[], opts: { student?: boolean } = {}): Job | undefined {
  // Two passes: a clean (spelling-folded) match anywhere beats a one-letter-off match, so a word that is
  // really "student" is never taken for the similar-looking "physician".
  for (const fuzzy of [false, true]) {
    for (const job of JOBS) {
      if (job.id === "student" && !opts.student) continue;
      if (anyToken(toks, job.words, job.exact, fuzzy)) return job;
    }
  }
  return undefined;
}

export interface JobAnswer {
  profile: Profile;
  /** Only "other" was said: ask them to say what it is. */
  generic?: boolean;
  /** Not in our list. Stored exactly as said, after the person confirms it. */
  free?: boolean;
}

/**
 * The answer to "what work do you do?". Known professions are recognised in English, Tamil and Hindi
 * (and everyday words). Anything else is accepted as free text, never rejected.
 */
export function parseJob(text: string): JobAnswer | undefined {
  const toks = tokenize(text);
  if (toks.length === 0) return undefined;
  if (toks.length <= 3 && anyToken(toks, GENERIC_OTHER) && !matchJob(toks, { student: true })) return { profile: {}, generic: true };
  const facts = parseProfile(text); // anything else said in the same breath: age, land, income, children
  const hasChild = anyToken(toks, CHILD_WORDS);
  const job = hasChild && toks.length > 3 ? undefined : matchJob(toks, { student: true });
  if (job) return { profile: { ...facts, occupation: job.category, jobId: job.id } };
  if (facts.occupation) return { profile: facts };
  if (facts.widow) return { profile: { ...facts, occupation: "other", jobText: "Widow" } };
  if (facts.elderly) return { profile: { ...facts, occupation: "other", jobId: "retired" } };
  // Not in the list: take it as said.
  if ((toks.length <= 2 && parseYesNo(text) !== undefined) || NON_ANSWER_RE.test(text)) return undefined; // "yes", "I don't know"
  let phrase = text.trim().replace(JOB_PREFIX, "").replace(JOB_SUFFIX, "").replace(/[.!?।,]+$/, "").trim();
  if (!phrase || /^\d+$/.test(phrase) || phrase.length < 2 || phrase.split(/\s+/).length > 6) return undefined;
  phrase = phrase.charAt(0).toUpperCase() + phrase.slice(1);
  return { profile: { ...facts, occupation: "other", jobText: phrase }, free: true };
}
