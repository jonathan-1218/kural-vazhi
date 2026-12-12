import { JOBS } from "./jobs";
import type { Job } from "./jobs";
import type { LangCode, Profile } from "./types";
import { mapLoanwords } from "./translit";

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

// Roman-letter Tamil teens.
const TANGLISH_TEENS: Array<[number, string]> = [
  [11, "pathinonnu pathinondru pathinoru"], [12, "pannendu pannirandu panniredu"], [13, "pathimoonu pathimoonru"], [14, "pathinaalu pathinangu"],
  [15, "pathinanju pathinainthu"], [16, "pathinaaru pathinaru"], [17, "pathinezhu pathinelu"], [18, "pathinettu pathinett"], [19, "paththombathu pathombathu pathonbathu"],
];
for (const [n, words] of TANGLISH_TEENS) for (const w of words.split(" ")) FULL[w] = n;

// English teens, half and hundred.
const ENGLISH_NUMBERS: Array<[number, string]> = [
  [11, "eleven"], [12, "twelve"], [13, "thirteen"], [14, "fourteen"], [15, "fifteen"], [16, "sixteen"], [17, "seventeen"],
  [18, "eighteen"], [19, "nineteen"], [100, "hundred"], [0.5, "half"],
];
for (const [n, words] of ENGLISH_NUMBERS) for (const w of words.split(" ")) FULL[w] = n;

reg(UNITS, 0, "ஜீரோ ஜிரோ ஸீரோ ஓ ज़ीरो जीरो ज़ीरो zero oh sifar பூஜ்ஜியம் பூஜ்யம் சைபர் ஜீரோ शून्य ज़ीरो जीरो");
reg(UNITS, 1, "one onnu onru ondru ஒண்ணு ek ஒன் வன் वन ஒன்று ஒண்ணு ஒன்னு ஒரு एक");
reg(UNITS, 2, "two rendu irandu ரண்டு ரெண்டு do டூ து टू இரண்டு ரெண்டு दो");
reg(UNITS, 3, "three moonu moonru mooni munru மூனு teen த்ரீ திரீ थ्री மூன்று மூணு तीन");
reg(UNITS, 4, "four naalu nalu naangu nangu நாளு char ஃபோர் போர் फोर நான்கு நாலு चार");
reg(UNITS, 5, "five anju ainthu aindhu anji அஞ்சி paanch ஃபைவ் பைவ் फाइव panch ஐந்து அஞ்சு पाँच पांच");
reg(UNITS, 6, "six aaru aru ஆறு six chhe சிக்ஸ் सिक्स chah ஆறு छह छः");
reg(UNITS, 7, "seven ezhu elu ezhoo ஏளு seven saat செவன் सेवन ஏழு सात");
reg(UNITS, 8, "eight ettu ett எட்டூ aath எய்ட் ஏட் एट எட்டு आठ");
reg(UNITS, 9, "nine onbathu onbadhu ombathu ombodhu omboodhu ஒம்பது nau நைன் नाइन ஒன்பது ஒம்பது ஒம்போது நவ नौ");
reg(UNITS, 10, "ten pathu pattu paththu das டென் टेन பத்து दस");

reg(TENS, 20, "twenty irubathu irupathu iruvathu இருவது இருவத்து bees இருபது बीस");
reg(TENS, 30, "thirty muppathu muppadhu முப்பது tees முப்பது तीस");
reg(TENS, 40, "forty naarpathu narpathu naapathu naappathu nalupathu nalubathu naalupathu naalubathu நாப்பது chalis நாற்பது நாப்பது चालीस");
reg(TENS, 50, "fifty aimbathu ambathu ambadhu pachas ஐம்பது அம்பது पचास");
reg(TENS, 60, "sixty arubathu arupathu aruvathu saath அறுபது அறுவது साठ");
reg(TENS, 70, "seventy ezhubathu ezhupathu ezhuvathu sattar எழுபது எழுவது ஏழுபது सत्तर");
reg(TENS, 80, "eighty enbathu enbadhu assi எண்பது எம்பது ஏம்பது अस्सी");
reg(TENS, 90, "ninety thonnooru thonnuthu thonnoothu nabbe தொண்ணூறு தொண்ணுறு नब्बे");

reg(TENS_PREFIX, 20, "இருபத்தி இருபத்து இருவத்தி இருவத்து irubathi irupathi iruvathi");
reg(TENS_PREFIX, 30, "முப்பத்தி முப்பத்து muppathi muppathu");
reg(TENS_PREFIX, 40, "நாற்பத்தி நாற்பத்து நாப்பத்தி நாப்பத்து naarpathi narpathi naapathi");
reg(TENS_PREFIX, 50, "ஐம்பத்தி ஐம்பத்து அம்பத்தி அம்பத்து aimbathi ambathi");
reg(TENS_PREFIX, 60, "அறுபத்தி அறுவத்தி அறுவத்து arubathi arupathi");
reg(TENS_PREFIX, 70, "எழுபத்தி எழுவத்தி எழுவத்து ezhubathi ezhupathi");
reg(TENS_PREFIX, 80, "எண்பத்தி எம்பத்தி எம்பத்து enbathi");
reg(TENS_PREFIX, 90, "தொண்ணூற்றி தொண்ணூத்தி தொண்ணூத்து");

const HALF_BEFORE = ["साढ़े", "साढे", "sadhe", "saadhe"];
/** "two and a half": 0.5 when the words that follow are "and a half". */
const halfAfter = (toks: string[], i: number) => (/^(and a half|and half)\b/.test(toks.slice(i + 1, i + 4).join(" ")) ? 0.5 : 0);

/** First number found in a token list: digits or number words ("sixty five", "அறுபத்தி ஐந்து"). */
export function numberFromTokens(toks: string[]): number | undefined {
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (/^\d+(\.\d+)?$/.test(t)) return parseFloat(t) + halfAfter(toks, i);
    // "two and a half", "साढ़े तीन" (three and a half)
    if (HALF_BEFORE.includes(t) && toks[i + 1] !== undefined) {
      const n = numberFromTokens([toks[i + 1]]);
      if (n !== undefined) return n + 0.5;
    }
    const whole = look(FULL, t);
    if (whole !== undefined) return whole + halfAfter(toks, i);
    const fused = tamilCompound(t);
    if (fused !== undefined) return fused;
    const next = toks[i + 1];
    const nu = next !== undefined ? look(UNITS, next) : undefined;
    const nextUnit = nu !== undefined && nu > 0 && nu < 10 ? nu : 0;
    const exactUnit = UNITS[t];
    if (exactUnit !== undefined && exactUnit < 10 && TENS[t] === undefined) return exactUnit + halfAfter(toks, i);
    const tens = look(TENS, t);
    if (tens !== undefined) return tens + nextUnit;
    const prefix = look(TENS_PREFIX, t);
    if (prefix !== undefined) return prefix + nextUnit;
    const unit = look(UNITS, t);
    if (unit !== undefined) return unit + halfAfter(toks, i);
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
  // "two and a half acres": the half sits between the number and the unit
  if (toks[i - 1] === "half") {
    const k = toks[i - 2] === "and" ? 3 : toks[i - 2] === "a" && toks[i - 3] === "and" ? 4 : 0;
    const base = k ? numberFromTokens([toks[i - k]]) : undefined;
    if (base !== undefined) return base + 0.5;
  }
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

const LAND_WORD = ["land", "நிலம", "நெலம", "காணி", "வயல்", "nilam", "nelam", "kaani", "जमीन", "ज़मीन", "zameen", "khet", "खेत"];
const NEG_WORD = ["இல்ல", "இல்லை", "இல்லீங்க", "illa", "illai", "ilai", "illeenga", "no", "not", "nahi", "nahin", "नहीं", "नही", "without"];

function findLand(toks: string[]): number | undefined {
  for (let i = 0; i < toks.length; i++) {
    if (startsAny(toks[i], ACRE)) {
      const n = numberBefore(toks, i);
      if (n !== undefined) return n;
    }
  }
  // "no land": a land word within two tokens of a negation ("நிலம் இல்ல", "illai enakku nilam illai", "no land", "zameen nahi")
  for (let i = 0; i < toks.length; i++) {
    if (toks[i] === "landless") return 0;
    if (!startsAny(toks[i], LAND_WORD)) continue;
    const near = toks.slice(Math.max(0, i - 2), i).concat(toks.slice(i + 1, i + 3));
    if (near.some((t) => NEG_WORD.includes(t))) return 0;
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
  // "I am 50", "I'm 50", "मैं 50 का हूँ": a bare number right after "I am" with no unit after it
  for (let i = 0; i + 1 < toks.length; i++) {
    const am = (toks[i] === "i" && toks[i + 1] === "am") || toks[i] === "im" || (toks[i] === "i" && toks[i + 1] === "m");
    if (!am) continue;
    const j = toks[i + 1] === "am" || toks[i + 1] === "m" ? i + 2 : i + 1;
    const n = /^\d+$/.test(toks[j] ?? "") ? +toks[j] : undefined;
    if (n !== undefined && n >= 10 && n <= 110 && !startsAny(toks[j + 1] ?? "", ["acre", "ஏக்க", "एकड़", "bigha", "class", "std"])) return n;
  }
  return undefined;
}

const ORDINAL: Record<string, number> = {};
const ord = (n: number, words: string) => words.split(" ").forEach((w) => { ORDINAL[w] = n; });
ord(1, "first முதல் முதலாம் पहली पहला"); ord(2, "second இரண்டாம் இரண்டாவது ரெண்டாவது दूसरी"); ord(3, "third மூன்றாம் மூணாவது மூன்றாவது तीसरी");
ord(4, "fourth நான்காம் நாலாவது நான்காவது चौथी"); ord(5, "fifth ஐந்தாம் அஞ்சாவது ஐந்தாவது पाँचवीं पांचवीं");
ord(6, "sixth ஆறாம் ஆறாவது छठी छठवीं"); ord(7, "seventh ஏழாம் ஏழாவது सातवीं"); ord(8, "eighth எட்டாம் எட்டாவது आठवीं");
ord(9, "ninth ஒன்பதாம் ஒம்பதாவது ஒன்பதாவது नौवीं"); ord(10, "tenth பத்தாம் பத்தாவது दसवीं");
ord(11, "eleventh பதினொன்றாம் பதினோராம் பதினொன்றாவது ग्यारहवीं"); ord(12, "twelfth பன்னிரண்டாம் பன்னெண்டாவது பன்னிரண்டாவது बारहवीं பன்னெண்டாவது பன்னெண்டாம்");

function findClass(toks: string[]): number | undefined {
  const byWord = findClassWord(toks);
  return byWord ?? findClassDigits(toks);
}

function findClassWord(toks: string[]): number | undefined {
  for (let i = 0; i < toks.length; i++) {
    const n = look(ORDINAL, toks[i]);
    if (n !== undefined) {
      const near = [toks[i - 1], toks[i + 1]].filter(Boolean) as string[];
      // Hindi "दसवीं" already means the class; the others need the word class/standard/வகுப்பு beside them
      if (/[\u0900-\u097F]/.test(toks[i]) || (/[\u0B80-\u0BFF]/.test(toks[i]) && toks.some((t) => startsAny(t, STUDENT))) || near.some((w) => startsAny(w, CLASS_BEFORE) || startsAny(w, CLASS_AFTER))) return n;
    }
    // "class twelve", "standard ten"
    if (i > 0 && startsAny(toks[i - 1], CLASS_BEFORE)) {
      const w = numberFromTokens([toks[i]]);
      if (w !== undefined && w >= 1 && w <= 12) return Math.round(w);
    }
  }
  return undefined;
}

function findClassDigits(toks: string[]): number | undefined {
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
const WORKER = ["கூலி", "தினக்கூலி", "கட்டட", "சித்தாள்", "கொத்தனார்", "தொழிலாளி", "வேலைக்கு", "construction", "mason", "mistri", "मिस्त्री", "मज़दूरी", "मजदूरी", "दिहाड़ी", "dihadi", "labour", "labor", "worker", "wage", "मजदूर", "मज़दूर", "mazdoor", "daily", "veetu", "veettu", "kooli", "coolie", "maid", "watchman", "வீட்டுவேலை"];
const STUDENT = ["படிக்க", "படிக்கிற", "படிக்கும்", "படிப்ப", "மாணவ", "student", "school", "college", "padh", "पढ़", "पढ", "स्कूल", "विद्यार्थी"];
const GIRL = ["பொண்ணு", "பெண்", "மகள", "பொண்", "daughter", "girl", "daughter", "girl", "बेटी", "लड़की", "beti", "ladki"];
const WIDOW = ["விதவை", "widow", "विधवा", "vidhwa"];
const ELDERLY = ["pensioner", "retired", "old age", "senior citizen", "बूढ़े", "बूढ़ा", "बुढ़ापा", "budha", "ரிட்டயர்","முதியவ", "வயதானவ", "வயசான", "பெரியவங்க", "senior", "elderly", "बुज़ुर्ग", "बुजुर्ग", "वृद्ध"];
const FEMALE = ["woman", "women", "lady", "female", "mother", "housewife", "பெண்", "அம்மா", "இல்லத்தரசி", "महिला", "औरत", "माँ", "गृहिणी", "aurat", "mahila"];
const MALE = ["father", "ஆண்", "அப்பா", "पुरुष", "आदमी", "पिता", "aadmi"];
const TRANS = ["transgender", "திருநங்கை", "திருநம்பி", "किन्नर", "ट्रांसजेंडर", "thirunangai"];
const DISABLED = ["disab", "handicap", "blind", "deaf", "wheelchair", "மாற்றுத்திறன", "ஊனம", "ஊனமுற்ற", "பார்வையற்ற", "दिव्यांग", "विकलांग", "viklang", "divyang"];
const PREGNANT = ["pregnan", "expecting", "கர்ப்ப", "கர்ப்பிணி", "முழுகாம", "गर्भवती", "प्रेग्नेंट", "garbhvati"];
const COMMUNITY: Array<[NonNullable<Profile["community"]>, string[], string[]]> = [
  ["SC", ["ஆதிதிராவிட", "dalit", "दलित", "scheduled caste", "अनुसूचित जाति"], ["sc"]],
  ["ST", ["பழங்குடி", "tribal", "adivasi", "आदिवासी", "scheduled tribe", "अनुसूचित जनजाति"], ["st"]],
  ["MBC", ["மிகப் பிற்படுத்த", "மிகப்பிற்படுத்த", "most backward"], ["mbc"]],
  ["DNC", ["சீர்மரபின", "denotified"], ["dnc"]],
  ["BC", ["பிற்படுத்த", "backward", "पिछड़ा", "ओबीसी"], ["bc", "obc"]],
  ["minority", ["minority", "சிறுபான்மை", "अल्पसंख्यक", "muslim", "christian", "முஸ்லிம்", "கிறிஸ்தவ", "मुस्लिम", "ईसाई"], []],
];
const OTHER = ["வேறு", "other", "housewife", "homemaker", "இல்லத்தரசி", "गृहिणी", "unemployed"];

const LOW_START = ["थोड़ी", "thodi", "kamzor", "कमज़ोर", "கம்மி", "குறைச்ச", "கொஞ்ச", "குறைவ", "குறைந்த", "ஏழை", "வறுமை", "little", "hardly", "meagre", "meager", "poor", "गरीब", "garib", "gareeb"];
const LOW_EXACT = ["low", "कम", "kam", "less"];
const MED_START = ["நடுத்தர", "சுமார", "பரவாயில்ல", "medium", "middle", "मध्यम", "madhyam", "average"];
const MED_EXACT = ["ठीक", "theek", "okay"];
const HIGH_EXACT = ["good", "well", "high"];
const LOW_PHRASE = /(not much|not enough|not good|very little|so little|very less|bahut kam|बहुत कम)/i;
const HIGH_START = ["ज़्यादा", "अच्छी", "अच्छा", "நல்ல", "அதிக", "நிறைய", "ஜாஸ்தி", "rich", "comfortable", "decent", "high", "ज़्यादा", "ज्यादा", "zyada"];

export function parseIncome(text: string, inSentence = false): Profile["income"] | undefined {
  const toks = mapLoanwords(tokenize(text));
  // Inside a longer sentence, "okay", "well", "good" are filler, not an income answer.
  const medExact = inSentence ? [] : MED_EXACT, highExact = inSentence ? HIGH_EXACT.filter((w) => w === "high") : HIGH_EXACT;
  // No one-letter tolerance here: after spelling folding, "வருமானம்" (income) is one letter from "வறுமை" (poverty).
  if (LOW_PHRASE.test(text) || anyToken(toks, LOW_START, LOW_EXACT, false)) return "low";
  if (anyToken(toks, MED_START, medExact, false)) return "medium";
  if (anyToken(toks, HIGH_START, highExact, false)) return "high";
  return undefined;
}

// ---- land tenure: does the family OWN farmland, lease it, both, or is it not known? (PM-KISAN needs owned land) ----
const OWN_W = ["சொந்த", "sontha", "sondha", "sontham", "sondham", "own", "अपनी", "अपना", "अपने", "मालिक", "malik", "apni", "apna", "பட்டா", "patta"];
const LEASE_W = ["குத்தகை", "kuthagai", "kuthakai", "kuththagai", "kuthgai", "lease", "rent", "tenant", "kiraye", "kiraya", "किराए", "किराये", "किराया", "पट्टे", "पट्टा", "batai", "बटाई", "sharecrop"];
const BOTH_W = ["both", "இரண்டும்", "irandum", "rendum", "ரெண்டும்", "दोनों", "donon", "dono"];
const NEG_TENURE = [...NEG_WORD, "dont", "doesnt", "didnt", "dont't", "never", "nothing", "zero", "illaama", "இல்லாத", "bina", "बिना", "naa", "இல்லாம"];
const ANOTHER = ["another", "other", "இன்னொரு", "இன்னொன்று", "மற்றொரு", "dusra", "dusri", "दूसरा", "दूसरी", "ek aur", "एक और"];
const UNSURE_RE = /not sure|don'?t know|do not know|no idea|unsure|not certain|theriyaadhu|theriyadhu|theriyala|theriyaathu|தெரியாது|தெரியல|தெரியவில்லை|पता नहीं|पता नही|nahi pata|maloom nahi/;
const RECORD_RE = /whose name|record|patta|பட்டா|பெயரில்|யார் பெயர்|name is on|किसके नाम|नाम पर|नाम है/;
const hasW = (t: string, list: string[]) => list.some((w) => t.startsWith(w));

export interface Tenure { landTenure?: "owned" | "leased" | "both" | "unsure"; ownedAcres?: number; leasedAcres?: number }

/**
 * Who holds the land: "we rent two acres", "சொந்தமா ஒரு ஏக்கர், இன்னொரு ஏக்கர் குத்தகை", "no land of our own".
 * Owning and leasing are compatible (both). `answering` is true when the person is answering the ownership question,
 * so a bare "I don't know" means "not sure whose land it is".
 */
export function parseTenure(text: string, answering = false): Tenure {
  const toks = tokenize(text);
  const str = normalize(text);
  const negated = (j: number) => toks.slice(Math.max(0, j - 5), j).concat(toks.slice(j + 1, j + 4)).some((t) => NEG_TENURE.includes(t));
  const own: number[] = [], lease: number[] = [];
  let ownNeg = false;
  toks.forEach((t, j) => {
    if (hasW(t, LEASE_W) && !hasW(t, OWN_W)) { if (!negated(j)) lease.push(j); }
    else if (hasW(t, OWN_W)) { if (negated(j)) ownNeg = true; else own.push(j); }
  });
  const both = answering && toks.some((t) => hasW(t, BOTH_W));
  const out: Tenure = {};
  if ((own.length && lease.length) || both) out.landTenure = "both";
  else if (own.length) out.landTenure = "owned";
  else if (lease.length || ownNeg) out.landTenure = "leased";
  else if (UNSURE_RE.test(str) && (answering || RECORD_RE.test(str))) out.landTenure = "unsure";
  if (!own.length && !lease.length) return out;
  // acres for each kind: the nearest tenure word to every "<n> acres" (either order), or a number right after the word
  const owned: number[] = [], leased: number[] = [];
  const near = (i: number) => { let best: { k: "o" | "l"; d: number } | undefined; for (const [k, ws] of [["o", own], ["l", lease]] as const) for (const w of ws) { const d = Math.abs(w - i); if (d <= 4 && (!best || d < best.d || (d === best.d && w > i))) best = { k, d }; } return best?.k; };
  const used = new Set<number>();
  const take = (i: number, k: "o" | "l") => {
    const prev = toks[i - 1];
    const n = prev !== undefined && ANOTHER.includes(prev) ? 1 : numberBefore(toks, i);
    if (n === undefined) return;
    (k === "o" ? owned : leased).push(n);
    used.add(i);
  };
  // 0) "ஒரு ஏக்கர் சொந்தம்" (Tamil/Hindi word order): an acre directly before a tenure word belongs to it
  for (const [ws, k] of [[own, "o"], [lease, "l"]] as const) for (const w of ws) if (toks[w - 1] !== undefined && startsAny(toks[w - 1], ACRE) && !used.has(w - 1)) take(w - 1, k);
  // 1) "owns one acre": the acre that follows a tenure word directly belongs to it
  for (const [ws, k] of [[own, "o"], [lease, "l"]] as const) for (const w of ws) {
    const a = [w + 1, w + 2, w + 3].find((i) => toks[i] !== undefined && startsAny(toks[i], ACRE));
    if (a !== undefined && !used.has(a)) take(a, k);
  }
  // 2) "one acre on lease": the nearest tenure word to what is left
  toks.forEach((t, i) => { if (startsAny(t, ACRE) && !used.has(i)) { const k = near(i); if (k) take(i, k); } });
  for (const [ws, bucket] of [[own, owned], [lease, leased]] as const) for (const w of ws) {
    if (bucket.length) continue;
    const nx = toks[w + 1];
    const n = nx !== undefined && ANOTHER.includes(nx) ? 1 : numberFromTokens(toks.slice(w + 1, w + 3));
    if (n !== undefined && !toks.slice(w + 1, w + 4).some((t) => startsAny(t, ACRE))) bucket.push(n);
  }
  if (owned.length) out.ownedAcres = owned.reduce((a, b) => a + b, 0);
  if (leased.length) out.leasedAcres = leased.reduce((a, b) => a + b, 0);
  return out;
}

/** The answer to "do you own it, lease it, or both?": undefined when it says none of these. */
export const parseTenureAnswer = (text: string): Tenure | undefined => { const t = parseTenure(text, true); return t.landTenure ? t : undefined; };


/**
 * Extract everything we can from one spoken sentence.
 * Example: "எனக்கு 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி"
 *   -> farmer, 2 acres, daughter in class 10, low income.
 */
export function parseProfile(text: string): Profile {
  const toks = mapLoanwords(tokenize(text)); // "லேண்ட்", "zameen" -> "land"
  const str = normalize(text);
  const p: Profile = {};

  let land = findLand(toks);
  const ten = parseTenure(text);
  if (land === 0 && ten.landTenure) land = undefined; // "no land of our own" says who holds it, not that nothing is farmed
  if (land !== undefined) p.landAcres = land;
  Object.assign(p, ten);
  if (ten.ownedAcres !== undefined && ten.leasedAcres !== undefined) p.landAcres = ten.ownedAcres + ten.leasedAcres; // "one owned, one leased" is two acres in all
  else if (p.landAcres === undefined && (ten.ownedAcres ?? ten.leasedAcres) !== undefined) p.landAcres = ten.ownedAcres ?? ten.leasedAcres;

  if (anyToken(toks, FARMER) || (p.landAcres !== undefined && p.landAcres > 0)) p.occupation = "farmer";
  else if (anyToken(toks, WORKER)) p.occupation = "worker";

  const age = findAge(toks);
  if (age !== undefined) p.age = age;

  if (anyToken(toks, WIDOW) || (/கணவ|புருஷ|புருச|வீட்டுக்காரர்|வீட்டுகாரர்/.test(str) && /இறந்|இழந்|இறப்|போயிட்|போய்ட்|செத்து|காலமா/.test(str)) || /\b(husband|purushan|purusan|kanavar|kanavan|veetukkarar|vittukkarar)\b.*\b(illa|illai|ilai|poi\w*|poyi\w*|iranth\w*|irandh\w*|died|expired|passed|dead|death|seththu\w*)\b|\b(died|expired|passed away)\b.*\bhusband\b/.test(str)) p.widow = true;
  if (anyToken(toks, ELDERLY)) p.elderly = true;

  const cls = findClass(toks);
  if (cls !== undefined || anyToken(toks, STUDENT)) {
    p.studentChild = true;
    if (cls !== undefined) p.childClass = cls;
  }
  if (anyToken(toks, GIRL)) p.girlChild = true;

  if (anyToken(toks, TRANS, undefined, false)) p.gender = "transgender";
  else if (anyToken(toks, FEMALE, undefined, false) && !anyToken(toks, GIRL, undefined, false)) p.gender = "female";
  else if (anyToken(toks, MALE, ["man", "male"], false)) p.gender = "male";
  if (p.widow) p.gender = "female";
  if (anyToken(toks, DISABLED, undefined, false)) {
    p.disability = true;
    const pc = str.match(/(\d{2,3})\s*(%|percent|சதவீத|प्रतिशत)/);
    if (pc && +pc[1] <= 100) p.disabilityPercent = +pc[1];
    const pi = toks.findIndex((t) => /^(சதவீத|percent|प्रतिशत)/.test(t)); // "நாப்பது சதவீதம்": the number is said in words
    if (!pc && pi > 0) { const n = numberFromTokens(toks.slice(Math.max(0, pi - 3), pi)); if (n !== undefined && n <= 100) p.disabilityPercent = n; }
  }
  if (anyToken(toks, PREGNANT, undefined, false)) { p.pregnant = true; p.gender = "female"; }
  const multi = ` ${str} `;
  for (const [c, starts, exact] of COMMUNITY) if (starts.some((w) => multi.includes(w)) || anyToken(toks, [], exact, false)) { p.community = c; break; }
  const income = parseIncome(text, true);
  if (income) p.income = income;
  const state = parseState(text);
  if (state === "TN") p.state = state; // only when named; "other" words alone are too ambiguous inside a sentence
  return p;
}

export const hasFacts = (p: Profile) => Object.keys(p).length > 0;

// ------------------------------------------------------------- slot answers

export function parseAge(text: string): number | undefined {
  const toks = tokenize(text);
  // "born in 1970": turn a birth year into an age
  const year = toks.map((t) => (/^(19|20)\d\d$/.test(t) ? parseInt(t, 10) : 0)).find((y) => y > 0);
  const thisYear = new Date().getFullYear();
  if (year && year <= thisYear - 1 && thisYear - year <= 110) return thisYear - year;
  if (/(^|[\s(])[-−–]\s*\d/.test(text)) return undefined; // "-5" is not an age
  // Tanglish "naalu patthu" = four tens = 40 (the unit word alone would read as 4)
  const ti = toks.findIndex((t, i) => /^(patthu|pathu|padhu|பத்து)$/i.test(toks[i + 1] ?? "") && UNITS[t] !== undefined && UNITS[t] >= 2 && UNITS[t] < 10);
  if (ti >= 0) return UNITS[toks[ti]] * 10;
  const n = findAge(toks) ?? numberFromTokens(toks);
  return n !== undefined && Number.isInteger(n) && n >= 1 && n <= 110 ? n : undefined; // "12.5": ask again, do not round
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
  "aama", "aamam", "aamaam", "ama", "ஆம", "ஆமா", "அம்ம", "அமா", "ஆமாம", "சரி", "ஹா", "யெஸ்", "யேஸ்", "ஓகே", "ஒகே", "கரெக்ட", "ரைட்", "சூப்பர்", "கண்டிப்பா", "sariya", "romba", "यस", "येस", "ओके", "ओकै", "seri", "sari", "aam", "amam",
  "haan", "hanji", "haa", "हाँ", "हां", "हा", "सही", "ठीक", "बिल्कुल", "बिलकुल", "जी",
  "sahi", "theek", "thik", "bilkul", "bilkool",
];
const YES_EXACT = ["correctu", "correcta", "rightu", "super", "sema", "exactly", "kandippa", "kandipa", "yes", "yeah", "yep", "yup", "ok", "okay", "correct", "right", "sure", "ha", "han", "ji", "hmm", "haa"];
const NO_START = [
  "sariyill", "sariyila", "thappu", "thappa", "tappu", "maathunga", "mathunga", "நோ", "नो", "இல்ல", "இல்லை", "வேண்டாம", "வேணாம", "வேணா", "தவறு", "தப்பு", "சரியில்ல", "illa", "vendam", "venda", "incorrect",
  "nahi", "nahin", "नहीं", "नही", "नहि", "galat", "गलत", "wrong", "mat",
];
const NO_EXACT = ["venam", "venaam", "venaa", "no", "nope", "na", "naa", "nai", "not", "isnt", "incorrect", "ना", "नइ"];

export function parseYesNo(text: string): boolean | undefined {
  const toks = tokenize(text).map((t) => t.replace(/(.)\1+$/u, "$1")); // "correctuu" -> "correctu", "okayyy" -> "okay"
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
  if (anyToken(toks, ["மீண்டும்", "மறுபடி", "திரும்ப", "marupadi", "marubadi", "thirumba", "thirumbi", "once more", "one more", "என்னது", "புரியல", "புரியவில்லை", "repeat", "again", "pardon", "sorry", "huh", "enna", "दोबारा", "फिर", "क्या", "समझ", "मतलब"], ["what", "kya", "என்ன", "help"])) return "repeat";
  if (anyToken(toks, ["நிறுத்த", "நில்லுங்க", "நில்லு", "nillunga", "nillu", "niruthu", "nirutha", "stop", "रुक", "बंद"], ["bas", "बस"])) return "stop";
  if (anyToken(toks, ["பின்னால", "பின்னாடி", "pinnaadi", "pinnadi", "pinnala", "previous", "back", "पीछे", "pichhe"])) return "back";
  return undefined;
}

/** "skip", "I don't know", "pass". Only short replies count, so a long sentence is never read as a skip. */
export function parseSkip(text: string): boolean {
  const toks = tokenize(text);
  if (toks.length === 0 || toks.length > 4) return false;
  return anyToken(toks, ["skip", "தவிர்", "छोड़", "छोड", "chhod", "chod"], ["pass", "next"], false)
    || /\b(?:don t|dont|do not) know\b|\bno idea\b|\bnot sure\b|தெரியாது|தெரியல|theriyadhu|theriyala|therila|teriyala|theriyaathu|theriyadu|पता नहीं|पता नही/.test(normalize(text));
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
const OTHER_STATE = ["kerala", "karnataka", "andhra", "telangana", "maharashtra", "gujarat", "rajasthan", "punjab", "haryana", "bihar", "bengal", "odisha", "orissa", "assam", "delhi", "uttar pradesh", "madhya pradesh", "goa", "himachal", "kashmir", "jharkhand", "chhattisgarh", "uttarakhand", "puducherry", "pondicherry", "sikkim", "manipur", "meghalaya", "mizoram", "nagaland", "tripura", "arunachal", "ladakh", "chandigarh", "other", "another", "வேறு", "दूसरा", "अन्य", "doosra", "dusra",
  "கேரளா", "கேரளம்", "கர்நாடகா", "கர்நாடகம்", "கர்நாடக", "ஆந்திரா", "ஆந்திரம்", "தெலங்கானா", "தெலுங்கானா", "மகாராஷ்டிரா", "மகாராஷ்டிரம்", "குஜராத்", "ராஜஸ்தான்", "பஞ்சாப்", "ஹரியானா", "பீகார்", "பிகார்", "மேற்கு வங்கம்", "வங்காளம்", "ஒடிசா", "ஒடிஷா", "அசாம்", "டெல்லி", "தில்லி", "உத்தரப் பிரதேசம்", "உத்தர பிரதேசம்", "மத்தியப் பிரதேசம்", "மத்திய பிரதேசம்", "கோவா", "இமாச்சல", "ஹிமாச்சல", "காஷ்மீர்", "ஜார்கண்ட்", "சத்தீஸ்கர்", "உத்தராகண்ட்", "உத்தரகாண்ட்", "புதுச்சேரி", "புதுவை", "சிக்கிம்", "மணிப்பூர்", "மேகாலயா", "மிசோரம்", "நாகாலாந்து", "திரிபுரா", "அருணாசல", "லடாக்", "சண்டிகர்",
  "केरल", "कर्नाटक", "आंध्र", "आन्ध्र", "तेलंगाना", "महाराष्ट्र", "गुजरात", "राजस्थान", "पंजाब", "हरियाणा", "बिहार", "बंगाल", "ओडिशा", "उड़ीसा", "असम", "दिल्ली", "उत्तर प्रदेश", "मध्य प्रदेश", "गोवा", "हिमाचल", "कश्मीर", "झारखंड", "छत्तीसगढ़", "उत्तराखंड", "पुडुचेरी", "पांडिचेरी", "सिक्किम", "मणिपुर", "मेघालय", "मिज़ोरम", "नागालैंड", "त्रिपुरा", "अरुणाचल", "लद्दाख", "चंडीगढ़"];

/** A district named when the state was asked: every Tamil Nadu district (English spellings, Tamil script) means Tamil Nadu. */
const TN_DISTRICTS = ["chennai", "madurai", "coimbatore", "kovai", "salem", "trichy", "tiruchirappalli", "tirunelveli", "nellai", "tiruppur", "tirupur", "erode", "vellore", "thanjavur", "tanjore", "dindigul", "thoothukudi", "tuticorin", "kanyakumari", "kanniyakumari", "nagercoil", "kancheepuram", "kanchipuram", "chengalpattu", "tiruvallur", "thiruvallur", "cuddalore", "villupuram", "viluppuram", "kallakurichi", "tiruvannamalai", "thiruvannamalai", "krishnagiri", "dharmapuri", "namakkal", "karur", "perambalur", "ariyalur", "pudukkottai", "sivaganga", "ramanathapuram", "ramnad", "virudhunagar", "theni", "tenkasi", "tirupathur", "ranipet", "nilgiris", "ooty", "mayiladuthurai", "nagapattinam", "thiruvarur", "tiruvarur", "tiruvarur",
  "சென்னை", "மதுரை", "கோவை", "கோயம்புத்தூர்", "சேலம்", "திருச்சி", "திருநெல்வேலி", "நெல்லை", "திருப்பூர்", "ஈரோடு", "வேலூர்", "தஞ்சாவூர்", "திண்டுக்கல்", "தூத்துக்குடி", "கன்னியாகுமரி", "நாகர்கோவில்", "காஞ்சிபுரம்", "செங்கல்பட்டு", "திருவள்ளூர்", "கடலூர்", "விழுப்புரம்", "கள்ளக்குறிச்சி", "திருவண்ணாமலை", "கிருஷ்ணகிரி", "தர்மபுரி", "நாமக்கல்", "கரூர்", "பெரம்பலூர்", "அரியலூர்", "புதுக்கோட்டை", "சிவகங்கை", "இராமநாதபுரம்", "ராமநாதபுரம்", "விருதுநகர்", "தேனி", "தென்காசி", "திருப்பத்தூர்", "ராணிப்பேட்டை", "நீலகிரி", "ஊட்டி", "மயிலாடுதுறை", "நாகப்பட்டினம்", "திருவாரூர்"];

export function parseState(text: string): "TN" | "other" | undefined {
  const t = normalize(text);
  if (TN_WORDS.some((w) => t.includes(w)) || tokenize(text).includes("tn")) return "TN";
  if (TN_DISTRICTS.some((w) => t.includes(w))) return "TN";
  if (OTHER_STATE.some((w) => t.includes(w))) return "other";
  return undefined;
}

// ------------------------------------------------- language of what was said

const HI_WORDS = ["mera", "meri", "mere", "mujhe", "hai", "hain", "hoon", "main", "kisan", "zameen", "jameen", "khet", "beti", "beta", "paisa", "kam", "bahut", "ghar", "kya", "aap", "aapka", "chahiye", "madad", "nahi", "nahin", "haan", "hanji", "theek", "bilkul", "ek", "do", "teen", "char", "paanch"];
const HI_STRONG = ["nahi", "nahin", "haan", "hanji", "bilkul", "mujhe", "chahiye", "zameen", "kisan", "beti"];
const TA_WORDS = ["enakku", "irukku", "irukkiradhu", "naan", "nan", "illai", "illa", "ilai", "nilam", "varumanam", "vayasu", "podhum", "aamam", "seri", "vendam", "pondatti", "ponnu", "payan", "vivasayi", "vivasaayi", "ungal", "sollunga", "romba", "konjam", "pannuren", "pannren", "irukken", "venum", "kammi", "aachu", "velai", "paiyan", "kuzhandhai", "thaan", "correctu"];
const TA_STRONG = ["pannuren", "irukken", "venum", "kammi", "aachu", "enakku", "irukku", "aamam", "illai", "vendam", "vivasayi", "vivasaayi", "nilam", "varumanam"];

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

const EN_WORDS = ["i", "am", "my", "me", "have", "has", "is", "the", "a", "an", "of", "need", "want", "years", "old", "acres", "and", "we", "our", "please", "help", "what", "how", "do", "for", "with", "no", "not", "work", "as", "in"];

/**
 * Language of this turn, if it is clearly different from the one in use. Speech engines and people mix
 * languages, so a lone word ("Tamil Nadu", "pension", "70") never switches; a full sentence does.
 * Once the conversation has a name (it is under way) the bar is higher still.
 */
export function turnLanguage(text: string, current: LangCode, underway: boolean): "ta" | "hi" | "en" | undefined {
  const toks = tokenize(text);
  const native = (re: RegExp) => toks.filter((t) => re.test(t)).length;
  const ta = native(/[\u0B80-\u0BFF]/), dv = native(/[\u0900-\u097F]/);
  const need = underway ? 3 : 1;
  if (ta >= need && ta >= toks.length * 0.6) return current === "ta" ? undefined : "ta";
  if (dv >= need && dv >= toks.length * 0.6) return current === "hi" ? undefined : "hi";
  if (ta + dv > 0) return undefined;
  const en = toks.filter((t) => EN_WORDS.includes(t)).length;
  // Romanised Tamil or Hindi. An English sentence with one such word ("documents for PM Kisan") stays English.
  const spoken = en < 2 ? detectSpokenLanguage(text) : undefined;
  if (spoken) return spoken === current || (spoken === "hi" && current === "hinglish") ? undefined : spoken;
  if (current !== "en" && current !== "hinglish" && toks.length >= (underway ? 5 : 3) && en >= (underway ? 3 : 2)) return "en";
  return undefined;
}

// ------------------------------------------------------- choice and digits

/** "1", "second", "இரண்டாவது", "तीसरा" -> index 1..max */
export function parseChoice(text: string, max: number): number | undefined {
  const toks = tokenize(text);
  if (anyToken(toks, ["முதல", "mudhal", "muthal", "onnavathu", "first", "pehla", "पहला", "पहली"])) return 1;
  if (anyToken(toks, ["இரண்டாவ", "ரெண்டாவ", "randavathu", "rendavathu", "irandavathu", "second", "doosra", "दूसरा", "दूसरी"])) return Math.min(2, max);
  if (anyToken(toks, ["மூன்றாவ", "மூணாவ", "moonavathu", "moonravathu", "third", "teesra", "तीसरा", "तीसरी"])) return Math.min(3, max);
  if (anyToken(toks, ["நான்காவ", "நாலாவ", "naalavathu", "nalavathu", "fourth", "chautha", "चौथा", "चौथी"])) return Math.min(4, max);
  if (anyToken(toks, ["ஐந்தாவ", "அஞ்சாவ", "anjavathu", "ainthavathu", "fifth", "paanchva", "पाँचवा", "पांचवा", "पाँचवाँ", "पांचवां", "पाँचवीं", "पांचवीं"])) return Math.min(5, max);
  const n = numberFromTokens(toks);
  return n !== undefined && n >= 1 && n <= max ? Math.round(n) : undefined;
}

/** Spoken digits ("nine eight seven ...") or typed digits into one string. */
export function parseDigits(text: string): string {
  let out = "";
  let repeat = 1;
  for (const t of tokenize(text)) {
    if (["double", "डबल", "டபுள்"].includes(t)) { repeat = 2; continue; }
    if (["triple", "ट्रिपल", "டிரிபிள்"].includes(t)) { repeat = 3; continue; }
    if (repeat > 1) {
      const u = look(UNITS, t);
      if (u !== undefined && u < 10) { out += String(u).repeat(repeat); repeat = 1; continue; }
      repeat = 1;
    }
    if (/^\d+$/.test(t)) out += t;
    else { const u = look(UNITS, t); if (u !== undefined && u < 10) out += String(u); }
  }
  return out;
}

// -------------------------------------------------------------- free text

// Roman-letter ways of saying "my name is" that an English-mode recogniser writes down: "yen peyar", "en pair", "empire", "mera naam"
// "என் பெயர்" as an English or Hindi recogniser writes it: "em per", "MP", "एम पेर".
const TA_NAME_ROMAN = /^((?:e|a|y?e)?m+\s*p(?:e+r+|eyar)?|एन\s+पेयर|एम\s+पेर|एन\s+पेर|येन\s+पेयर|एम\s+पेयर|e+n+o+d+a\s+(?:peyar|pair|per|peru|name)|y?e+n+\s+(?:peyar|pair|pear|per|peru|payar|name|pe+yar)|y?empire|y?e+n+per+u?|ennoda\s+(?:peyar|pair|per))\s+(?:is\s+|:\s*)?/i;
const HI_NAME_ROMAN = /^(mera|meraa|mere)\s+(naam|nam|name)\s+(?:hai\s+)?/i;
const NAME_FILLER = /^(என்\s*பெயர்|என்னோட\s*பெயர்|என்\s*பேர்|என்னோட\s*பேர்|என் பெயர்|நான்|பெயர்|my name is|my name's|name is|call me|i am|i'm|it's|this is|मेरा नाम|मेरा नाम है|मैं|नाम)\s+/i;
const NAME_SUFFIX = /\s+(hai|hoon|என்பது|ஆகும்|என்று பெயர்|है|हूँ|हूं|हैं)\s*$/i;
const DISTRICT_FILLER = /\s*(மாவட்டம்|மாவட்டத்தில்|district|ज़िला|जिला|ज़िले|जिले)\s*$/i;
const DISTRICT_PREFIX = /^(i live in|i am from|i'm from|i stay in|we live in|from|my district is|my district|district is|district|it is|it's|its|என் மாவட்டம்|மாவட்டம்|என் ஊர்|எங்க ஊர்|நான்|मेरा ज़िला|मेरा जिला|ज़िला|जिला|मैं|मेरा गाँव|मेरा गांव)\s+/i;
const DISTRICT_SUFFIX = /\s*(में रहता हूँ|में रहती हूँ|में रहता हूं|में रहती हूं|से हूँ|से हूं|में|है|हूँ|हूं|இருக்கிறேன்|இருக்கேன்|இருக்கோம்|என் ஊர்)\s*$/i;

// "I don't know", "skip", "no" and the like are answers, not names (small list: only the clear cases)
const NOT_A_NAME = /^(i\s*(do not|don't|dont)\s*know|dont\s*know|don't\s*know|no\s*idea|skip(\s*it)?|none|nothing|nobody|no|nope|test|hello|hi|தெரியாது|தெரியல|தெரியலை|पता नहीं|नहीं पता|छोड़ो|छोड़ दो|nahi malum|theriyadhu)$/i;

/**
 * Words around a name that are never part of it: greetings, "my name is", politeness, "I am", "I am speaking".
 * Tamil (script and Roman), English and Hindi. Compared in lower case, one token at a time.
 */
const NAME_NOISE = new Set((
  // Tamil: greetings, address, "I / my / our", "name", particles, "yes", "speaking", "is called"
  "வணக்கம் வணக்கங்க வணக்கமுங்க ஐயா அய்யா அம்மா சார் மேடம் தம்பி அண்ணா அண்ணே அக்கா தங்கச்சி நான் நா நானு நானுங்க என் எம் எனது என்னோட என்னுடைய எங்க உங்க பேரு பேர் பெயர் பெயரு பேரை பெயரை பேருங்க தான் தானுங்க தானே ஆமா ஆம் ஆமாங்க சரி சரிங்க ஓகே ஹலோ ஹாய் இது என்று என்பது ஆகும் ஆச்சு ங்க ங்கோ ஆனா நல்லா இருக்கேன் இருக்கேங்க இருக்கிறேன் இருக்கோம் சொல்றேன் சொல்லுறேன் சொல்கிறேன் பேசுறேன் பேசுகிறேன் பேசுறேங்க கூப்பிடுவாங்க கூப்பிடுவார்கள் கூப்பிடுவாங்கங்க அழைப்பாங்க " +
  // Tanglish and English
  "vanakkam vanakam naan nan na naa nanu en yen em yam yaam ennoda enna peru peyar pair per pere pear payar name naam nam my is i am im i'm iam hello hi hey sir madam mam ji ayya amma anna akka thambi yes yeah ok okay haan seri sari hai hoon hain mera meri the this it its it's me call called calling speaking talking here pesuren pesuren irukken irukkan iruken please sollren sollren ga nu " +
  // Hindi
  "नमस्ते नमस्कार मेरा मेरी नाम है हूँ हूं मैं जी सर मैडम भैया भाई आपका आपकी जी हाँ हां ठीक बोल रहा बोल रही"
).split(/\s+/));
const NAME_NOISE_RE = /^(பேசு|சொல்|கூப்பிட|இருக்க|இருக்கே|koopid|koopp|bol\s)/i;
/** "என் பேரு", "எம்பேரு", "yen peru", "yampere", "my name", "मेरा नाम": the word that says a name follows (or came before). */
const NAME_KEY = /^(?:(?:y[ea]+[mn]+|[ea][mn]+(?=peru|peyar)|ennoda|என்னோட|எனது|என்|எம்|யாம்|எங்க)(?:oda)?)?(?:peru|peyar|pair|pere|per|pear|payar|name|naam|பேரு|பேர்|பெயர்|பெயரு|பேருங்க|பேரை|नाम)$|^empire$/i;

/**
 * The name inside what a person said: greetings, "my name is", "I am", politeness and particles are dropped,
 * in Tamil, Tanglish, English and Hindi. "என் பேரு ராகவன்", "Yampere Raghavan", "வணக்கம் ஐயா, என் பேரு Joseph",
 * "ராகவன்னு கூப்பிடுவாங்க" all give just the name. Where the word "name" is, the name is the part beside it:
 * after it, or before it when nothing follows ("ராகவன் தான் என் பேரு").
 */
export function extractName(text: string): string | undefined {
  const raw = text.replace(/[.,!?।;:"“”()]/g, " ").trim().split(/\s+/).filter(Boolean);
  const key = raw.findIndex((t) => NAME_KEY.test(t));
  const called = raw.some((t) => /^(கூப்பிட|அழைப்ப|koopid|koopp)/i.test(t));
  const noise = (t: string) => NAME_NOISE.has(t.toLowerCase()) || NAME_NOISE_RE.test(t) || NAME_KEY.test(t);
  const unstick = (t: string) => { // "ராகவன்னு" (Raghavan + "-nu"), "ராகவன்ங்க": a Tamil particle stuck to the name
    let u = t;
    if (key >= 0 || called) u = u.replace(/^(.{2,}ன்)னு(?:ங்க)?$/u, "$1");
    return u.length > 3 ? u.replace(/(?:ங்க|ங்கோ)$/u, "") : u;
  };
  const rest = (parts: string[]) => parts.filter((t) => !noise(t)).map(unstick).filter((t) => t.length > 0);
  let picked = key >= 0 ? rest(raw.slice(key + 1)) : [];
  if (picked.length === 0) picked = rest(key >= 0 ? raw.slice(0, key) : raw);
  // facts said after the name ("... ராகவன் வயசு அம்பது") are not the name
  const cut = picked.findIndex((t, i) => i > 0 && (/\d/.test(t) || numberFromTokens([t.toLowerCase()]) !== undefined || /^(வயசு|வயது|vayasu|vayathu|age|aged|years?|उम्र|साल)/i.test(t) || hasFacts(parseProfile(t))));
  if (cut > 0) picked = picked.slice(0, cut);
  const t = picked.slice(0, 4).join(" ").replace(/[.!?।]+$/, "").trim();
  if (!t || /\d/.test(t) || !/[\p{L}]/u.test(t) || NOT_A_NAME.test(t) || [...t.replace(/\s/g, "")].length < 2) return undefined;
  return t.length > 60 ? t.slice(0, 60) : t;
}

export const cleanName = extractName;

export function cleanDistrict(text: string): string | undefined {
  let t = text.trim().replace(/[.!?।]+$/, "").trim();
  for (let i = 0; i < 2; i++) t = t.replace(DISTRICT_PREFIX, "").replace(DISTRICT_SUFFIX, "").replace(DISTRICT_FILLER, "").trim();
  t = t.replace(/(.{3,})யில்$/, "$1").trim(); // Tamil "in": மதுரையில் -> மதுரை
  if (!t || /\d/.test(t)) return undefined;
  return t.length > 60 ? t.slice(0, 60) : t;
}


// ------------------------------------------------------- the first questions: name, work

export interface NameAnswer { lang?: LangCode; name?: string; facts?: Profile; /** the way the name was introduced shows the language, e.g. "yen peyar Jonathan" */ switchTo?: LangCode }

/**
 * The answer to "what is your name?". Usually a name. But people also say a language ("in Tamil"),
 * or tell their whole situation in one breath. Keep whatever facts are in it, and only call it a name
 * when it looks like one.
 */
export function parseNameAnswer(text: string): NameAnswer | undefined {
  const lang = detectLanguage(text);
  if (lang) return { lang };
  const roman = text.trim().match(TA_NAME_ROMAN) ?? undefined;
  const romanHi = roman ? undefined : text.trim().match(HI_NAME_ROMAN) ?? undefined;
  if (roman || romanHi) {
    const rest = text.trim().slice((roman ?? romanHi)![0].length);
    const name = cleanName(rest);
    if (name) return { name, switchTo: roman ? "ta" : "hi" };
  }
  const toks = tokenize(text);
  if (toks.length === 0) return undefined;
  const facts = parseProfile(text);
  if (hasFacts(facts) && (toks.length > 3 || facts.occupation)) { // a sentence, not a name; but keep a name said with it ("என் பேரு ராகவன், வயசு அம்பது")
    const named = text.split(/\s+/).some((t) => NAME_KEY.test(t.replace(/[.,!?।]/g, ""))) ? extractName(text) : undefined;
    return named ? { name: named, facts } : { facts };
  }
  if (toks.length <= 2 && parseYesNo(text) !== undefined) return undefined; // "yes" is not a name
  const keyed = text.split(/\s+/).some((t) => NAME_KEY.test(t.replace(/[.,!?।]/g, ""))); // "hello sir, my name is Joseph": longer, but it says "name"
  const name = toks.length <= 5 || keyed ? cleanName(text) : undefined;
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


// ------------------------------------------------------------ choosing a scheme by its name

/**
 * "PM Kisan", "crop insurance", "the credit card": pick the scheme whose name the words point to.
 * Words that appear in several names count for less, so "kisan" alone is ambiguous but "PM Kisan" is not.
 * Returns 1-based position, or undefined when no single scheme stands out.
 */
// Question and filler words that must never pick a scheme by spelling alone ("என்ன" is one letter from "எண்ணெய்").
const NAME_STOP = new Set(["என்ன", "எந்த", "எப்படி", "எங்கே", "வேணும்", "வேண்டும்", "க்கு", "கு", "documents", "document", "what", "which", "how", "where", "need", "for", "the", "about", "scheme", "yojana", "திட்டம்", "திட்டத்துக்கு", "क्या", "कौन", "कैसे", "कहाँ", "चाहिए", "के", "लिए", "योजना", "enna", "kya", "kaise", "chahiye", "liye", "venum"].map(fold));

export function matchByName(text: string, names: string[][]): number | undefined {
  const toks = tokenize(text).filter((t) => t.length >= 2).map(fold).filter((t) => !NAME_STOP.has(t));
  if (toks.length === 0) return undefined;
  const sets = names.map((group) => new Set(group.flatMap((n) => tokenize(n)).filter((w) => w.length >= 2).map(fold)));
  const freq = new Map<string, number>();
  for (const set of sets) for (const w of set) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scores = sets.map((set) => {
    let score = 0;
    for (const w of set) {
      if (toks.includes(w)) score += 1 / (freq.get(w) ?? 1);
      else if (toks.some((t) => t.length >= 4 && w.length >= 4 && (w.startsWith(t) || t.startsWith(w)))) score += 0.5 / (freq.get(w) ?? 1); // spelling slack counts less
    }
    return score;
  });
  const best = Math.max(...scores);
  if (best <= 0) return undefined;
  const winners = scores.filter((x) => Math.abs(x - best) < 1e-9).length;
  return winners === 1 ? scores.findIndex((x) => Math.abs(x - best) < 1e-9) + 1 : undefined;
}


/** A 10-digit mobile number from speech or typing. "+91 98765 43210" and "098765 43210" are accepted. */
export function parseMobile(text: string): string | undefined {
  let d = parseDigits(text);
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : undefined; // Indian mobile numbers start with 6, 7, 8 or 9
}
