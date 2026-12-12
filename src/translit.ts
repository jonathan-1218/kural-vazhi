/**
 * Loanwords and transliterations. People mix English into Tamil and Hindi ("எனக்கு டூ ஏக்கர் லேண்ட்"),
 * and speech engines write the same word in whichever script they are set to. Each token below is
 * rewritten to one English keyword the parser already knows, before any rule runs.
 * Keys are matched after normalize() (lower case, NFC). Add a row whenever an eval or phone test misses.
 */
const ROWS: Array<[string, string[]]> = [
  // English words written in Tamil script
  ["farmer", ["பார்மர்", "ஃபார்மர்", "farmar"]],
  ["farm", ["பார்ம்", "ஃபார்ம்"]],
  ["land", ["லேண்ட்", "லாண்ட்", "लैंड"]],
  ["acre", ["ஏக்கர்", "एकड़", "acer", "akkar", "ekad", "ekar"]],
  ["2", ["டூ", "टू"]], ["3", ["த்ரீ", "थ्री"]], ["5", ["ஃபைவ்", "பைவ்", "फाइव"]],
  ["pension", ["பென்ஷன்", "பென்சன்", "பென்ஷன", "पेंशन", "पेन्शन", "penshan", "pinshan"]],
  ["widow", ["விடோ", "விதவ", "विडो", "vidhava", "vidhava", "vidhavai"]],
  ["student", ["ஸ்டூடண்ட்", "ஸ்டுடென்ட்", "स्टूडेंट"]],
  ["school", ["ஸ்கூல்", "ஸ்கூலு", "स्कूल", "iskool"]],
  ["college", ["காலேஜ்", "காலேஜு", "कॉलेज", "कालेज"]],
  ["scholarship", ["ஸ்காலர்ஷிப்", "स्कॉलरशिप", "scolarship"]],
  ["daughter", ["டாட்டர்", "डॉटर"]],
  ["hospital", ["ஹாஸ்பிட்டல்", "ஆஸ்பத்திரி", "ஆஸ்பத்திரிக்கு", "हॉस्पिटल", "अस्पताल", "aspatal", "aaspathri"]],
  ["loan", ["லோன்", "लोन"]],
  ["house", ["ஹவுஸ்", "हाउस"]],
  ["worker", ["வொர்க்கர்", "वर्कर", "labourer"]],
  ["labour", ["லேபர்", "लेबर", "கூலித்", "coolie", "cooli", "kooli"]],
  ["construction", ["கன்ஸ்ட்ரக்ஷன்", "कंस्ट्रक्शन"]],
  ["disabled", ["ஹேண்டிகேப்", "हैंडीकैप", "handicaped"]],
  ["pregnant", ["ப்ரெக்னன்ட்", "प्रेगनेंट", "pregnent"]],
  ["retired", ["ரிட்டையர்", "ரிடையர்", "रिटायर", "retire"]],
  ["income", ["இன்கம்", "इनकम"]],
    ["age", ["ஏஜ்", "एज"]],
  ["years", ["இயர்ஸ்", "ईयर्स", "saal", "varusham", "vayasu"]],
  ["woman", ["லேடி", "लेडी", "pombala", "pombalai"]],
  // more English words in Tamil / Hindi script, as people say them and recognisers write them
  ["60", ["சிக்ஸ்டி", "சிக்ஸ்ட்டி", "सिक्सटी"]], ["50", ["ஃபிஃப்டி", "பிஃப்டி", "பிப்டி", "ஃபிப்டி", "फिफ्टी"]], ["40", ["ஃபார்ட்டி", "ஃபோர்ட்டி", "போர்ட்டி", "फोर्टी"]],
  ["70", ["செவன்டி", "செவண்டி", "सेवेंटी"]], ["80", ["எய்ட்டி", "எயிட்டி", "एटी"]], ["30", ["தர்ட்டி", "थर्टी"]], ["20", ["ட்வென்டி", "டுவென்டி", "ट्वेंटी"]], ["10", ["டென்", "टेन"]],
  ["tenth", ["டென்த்", "டெந்த்", "टेंथ"]], ["twelfth", ["ட்வெல்த்", "டுவெல்த்", "ट्वेल्थ"]], ["ninth", ["நைன்த்", "नाइंथ"]], ["eighth", ["எய்த்", "एट्थ"]], ["eleventh", ["லெவன்த்", "इलेवंथ"]],
  ["salary", ["சாலரி", "சேலரி", "सैलरी", "salari"]], ["monthly", ["மன்த்லி", "மந்த்லி", "मंथली"]], ["month", ["மன்த்", "மந்த்", "मंथ"]], ["thousand", ["தவுசண்ட்", "தௌசண்ட்", "தவுசன்ட்", "थाउज़ेंड", "थाउजेंड"]],
  ["low", ["லோ"]], ["husband", ["ஹஸ்பண்ட்", "ஹஸ்பெண்ட்", "हस्बैंड"]], ["wife", ["வைஃப்", "வைப்", "वाइफ"]], ["disabled", ["ஹேண்டிகேப்டு", "ஹேண்டிகேப்ட்", "हैंडीकैप्ड"]],
  ["blind", ["ப்ளைண்ட்", "ब्लाइंड"]], ["shop", ["ஷாப்", "शॉप"]], ["daily", ["டெய்லி", "டைலி", "डेली"]], ["teacher", ["டீச்சர்", "टीचर"]], ["retired", ["ரிட்டயர்டு", "ரிட்டையர்டு", "ரிடையர்டு", "रिटायर्ड"]],
  // Romanised Tamil and Hindi, as an English-set recogniser writes them
  ["farmer", ["vivasayi", "vivasaayi", "vivasayam", "vivasaayam", "kisaan", "kisan", "kheti"]],
  ["land", ["nilam", "zameen", "jameen", "zamin", "jamin", "bhoomi"]],
  ["widow", ["vidhwa", "vidhva", "bewa"]],
  ["daughter", ["ponnu", "magal", "beti", "ladki"]],
  ["student", ["padikkiren", "padikiren", "padhta", "padhti", "padhai"]],
  ["low", ["kammi", "korachal"]],
  ["worker", ["mazdoor", "majdoor", "dihadi"]],
  ["disabled", ["viklang", "divyang", "oonam"]],
  ["pregnant", ["garbhvati", "garbhavati", "karbam", "karppam"]],
];

const MAP = new Map<string, string>();
for (const [to, from] of ROWS) for (const f of from) MAP.set(f.normalize("NFC").toLowerCase(), to);

/** Rewrite known loanwords and transliterations token by token. Unknown tokens pass through unchanged. */
export const mapLoanwords = (tokens: string[]): string[] => tokens.map((t) => MAP.get(t) ?? t);
export const LOANWORD_COUNT = MAP.size;
