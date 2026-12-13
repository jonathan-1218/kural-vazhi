import type { L3 } from "./types";

/**
 * Professions the app recognises by name, in English, Tamil and Hindi, including everyday and regional words.
 * Anything not listed here is still accepted as free text: the app never rejects a profession.
 * `category` is what the scheme rules use: farmer, unorganised worker (e.g. PM Shram Yogi Maan-dhan), or other.
 * `words` match by prefix, with spelling tolerance (see parser.ts). `exact` is for short words that must match whole.
 */
export interface Job {
  id: string;
  category: "farmer" | "worker" | "other";
  label: L3;
  words: string[];
  exact?: string[];
}

const j = (id: string, category: Job["category"], en: string, ta: string, hi: string, words: string[], exact?: string[]): Job => ({ id, category, label: { en, ta, hi }, words, exact });

// Order matters: the first match wins, so specific jobs come before general ones.
export const JOBS: Job[] = [
  j("farm_worker", "worker", "Agricultural labourer", "விவசாயக் கூலித் தொழிலாளி", "खेतिहर मज़दूर",
    ["farm labourer", "farm laborer", "agricultural labourer", "agricultural laborer", "விவசாயக்கூலி", "खेतिहर"]),
  j("livestock_farmer", "farmer", "Livestock farmer", "கால்நடை வளர்ப்பவர்", "पशुपालक",
    ["livestock", "கால்நடை", "पशुपालक"]),
  j("teacher", "other", "Teacher", "ஆசிரியர்", "शिक्षक",
    ["teacher", "tutor", "lecturer", "professor", "headmaster", "ஆசிரியர்", "ஆசிரியை", "வாத்தியார்", "வாத்தியாரு", "டீச்சர்", "ஆசான்", "பேராசிரியர்", "शिक्षक", "शिक्षिका", "अध्यापक", "अध्यापिका", "टीचर", "मास्टर", "गुरुजी", "प्रोफेसर", "lecturer"], ["sir", "madam", "ma'am"]),
  j("doctor", "other", "Doctor or nurse", "மருத்துவர் / செவிலியர்", "डॉक्टर या नर्स",
    ["doctor", "nurse", "மருத்துவர்", "டாக்டர்", "செவிலியர்", "நர்ஸ்", "डॉक्टर", "नर्स", "चिकित्सक", "वैद्य"]),
  j("govt", "other", "Government job", "அரசு வேலை", "सरकारी नौकरी",
    ["government", "govt", "அரசு", "அரசாங்க", "सरकारी", "सरकार"]),
  j("office", "other", "Office or private job", "அலுவலக / தனியார் வேலை", "ऑफिस या प्राइवेट नौकरी",
    ["office", "clerk", "private", "software", "engineer", "accountant", "manager", "bank", "company", "salaried", "employee", "அலுவலக", "குமாஸ்தா", "தனியார்", "நிறுவன", "பொறியாளர்", "ஊழியர்", "ऑफिस", "दफ़्तर", "दफ्तर", "क्लर्क", "प्राइवेट", "कंपनी", "इंजीनियर", "नौकरी", "बाबू"]),
  j("driver", "worker", "Driver", "ஓட்டுநர்", "ड्राइवर",
    ["driver", "chauffeur", "rickshaw", "autorickshaw", "டிரைவர்", "ஓட்டுநர்", "ஓட்டுனர்", "ஆட்டோ", "ரிக்ஷா", "ड्राइवर", "चालक", "रिक्शा", "ऑटो", "टैक्सी", "ட்ரைவர்"], ["auto", "cab", "taxi"]),
  j("construction", "worker", "Construction worker", "கட்டுமானத் தொழிலாளி", "निर्माण मज़दूर",
    ["construction", "mason", "mistri", "carpenter", "plumber", "electrician", "painter", "கட்டுமான", "கட்டிட", "மேஸ்திரி", "மேசன்", "தச்சர்", "எலக்ட்ரீஷியன்", "பெயிண்டர்", "राजमिस्त्री", "मिस्त्री", "निर्माण", "बढ़ई", "बिजली", "पेंटर", "ठेकेदार"]),
  j("domestic", "worker", "Domestic worker", "வீட்டு வேலை செய்பவர்", "घरेलू कामगार",
    ["domestic", "veetu", "veettu", "maid", "housemaid", "cleaner", "sweeper", "வேலைக்காரி", "வீட்டுவேலை", "துப்புரவு", "घरेलू", "कामवाली", "नौकरानी", "सफाई", "झाड़ू"], ["bai"]),
  j("security", "worker", "Security guard", "காவலர் / வாட்ச்மேன்", "सुरक्षा गार्ड",
    ["security", "watchman", "guard", "gatekeeper", "காவலாளி", "வாட்ச்மேன்", "செக்யூரிட்டி", "गार्ड", "चौकीदार"]),
  j("tailor", "worker", "Tailor", "தையல்காரர்", "दर्जी",
    ["tailor", "stitching", "தையல்", "தையற்காரர்", "दर्जी", "सिलाई"]),
  j("weaver", "worker", "Weaver", "நெசவாளர்", "बुनकर",
    ["weaver", "weaving", "handloom", "நெசவு", "நெசவாளர்", "बुनकर", "बुनाई", "हथकरघा"]),
  j("fisher", "worker", "Fisherman", "மீனவர்", "मछुआरा",
    ["fisher", "fishing", "மீனவ", "மீன்பிடி", "मछुआरा", "मछली", "मल्लाह"]),
  j("vendor", "worker", "Street vendor", "தெருவோர வியாபாரி", "रेहड़ी-पटरी वाला",
    ["vendor", "hawker", "தெருவோர", "தள்ளுவண்டி", "ठेला", "रेहड़ी", "पटरी", "फेरी", "सब्ज़ीवाला", "सब्जीवाला"]),
  j("shop", "other", "Shop or business", "கடை / வியாபாரம்", "दुकान या व्यापार",
    ["shop", "kadai", "hotel", "business", "trader", "merchant", "shopkeeper", "dukan", "vyapar", "கடை", "வியாபார", "வணிக", "கடைக்காரர்", "दुकान", "व्यापार", "व्यवसाय", "कारोबार", "दुकानदार", "व्यापारी"], ["store"]),
  j("homemaker", "other", "Homemaker", "இல்லத்தரசி", "गृहिणी",
    ["homemaker", "housewife", "house wife", "இல்லத்தரசி", "இல்லதரசி", "गृहिणी", "गृहणी", "हाउसवाइफ"]),
  j("student", "other", "Student", "மாணவர்", "विद्यार्थी",
    ["student", "studying", "மாணவ", "படிக்கிறேன்", "படிக்கிறன்", "विद्यार्थी", "छात्र", "छात्रा", "पढ़ाई", "पढ़ता", "पढ़ती"]),
  j("retired", "other", "Retired", "ஓய்வு பெற்றவர்", "सेवानिवृत्त",
    ["retired", "retire", "pensioner", "senior", "elderly", "ஓய்வு", "முதியவ", "வயதானவ", "सेवानिवृत्त", "रिटायर", "पेंशनर", "बुज़ुर्ग", "बुजुर्ग", "वृद्ध"]),
  j("unemployed", "other", "Looking for work", "வேலை தேடுபவர்", "काम की तलाश में",
    ["unemployed", "jobless", "வேலையில்லா", "வேலைதேடு", "बेरोज़गार", "बेरोजगार", "बेकार"]),
  j("worker", "worker", "Daily wage worker", "தினக்கூலி", "दिहाड़ी मज़दूर",
    ["labour", "labor", "worker", "wage", "coolie", "kuli", "mazdoor", "majdoor", "கூலி", "தொழிலாளி", "தினக்கூலி", "வேலையாள்", "मजदूर", "मज़दूर", "मजूर", "दिहाड़ी", "कुली", "मजदूरी", "मज़दूरी"], ["daily"]),
  j("farmer", "farmer", "Farmer", "விவசாயி", "किसान",
    ["farmer", "farming", "cultivat", "agricultur", "kisan", "kisaan", "kheti", "விவசாய", "உழவ", "பயிர்", "நெல்", "தோட்ட", "किसान", "खेती", "किसानी", "खेती-बाड़ी", "काश्तकार", "फसल", "धान"]),
];

export const jobById = (id?: string): Job | undefined => JOBS.find((x) => x.id === id);

/** The options read out and shown as buttons when asking about work. `send` is text the parser recognises. */
export const JOB_OPTIONS: Array<{ id: string; send: string }> = [
  { id: "farmer", send: "farmer" },
  { id: "worker", send: "worker" },
  { id: "shop", send: "shop" },
  { id: "teacher", send: "teacher" },
  { id: "homemaker", send: "homemaker" },
  { id: "student", send: "student" },
  { id: "retired", send: "retired" },
];

/** The work question as a numbered list, read one option at a time. */
export function jobSpoken(ui: "en" | "ta" | "hi", other: string): string {
  const word = { en: "Option", ta: "விருப்பம்", hi: "विकल्प" }[ui];
  const items = [...JOB_OPTIONS.map((o) => jobById(o.id)?.label[ui] ?? o.send), other];
  const head = { en: "What work do you do? Here are your options.", ta: "நீங்கள் என்ன வேலை செய்கிறீர்கள்? இதோ விருப்பங்கள்.", hi: "आप क्या काम करते हैं? ये विकल्प हैं।" }[ui];
  const tail = { en: "Say the number or the name, or tell me what you do.", ta: "எண்ணையோ பெயரையோ சொல்லுங்கள், அல்லது உங்கள் வேலையைச் சொல்லுங்கள்.", hi: "नंबर या नाम बोलिए, या अपना काम बताइए।" }[ui];
  return `${head} ${items.map((t, i) => `${word} ${i + 1}: ${t}.`).join(" ")} ${tail}`;
}
