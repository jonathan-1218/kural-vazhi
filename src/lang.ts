import { jobById } from "./jobs";
import type { LangCode, Profile, UiLang } from "./types";

export interface LangInfo {
  code: LangCode;
  native: string;
  english: string;
  /** BCP-47 tag passed to the browser's speech recognition and speech synthesis. */
  speech: string;
  /** Which prompt set is used. Languages outside the core four show English prompts and a beta label. */
  ui: UiLang;
  core: boolean;
}

export const LANGS: LangInfo[] = [
  { code: "ta", native: "தமிழ்", english: "Tamil", speech: "ta-IN", ui: "ta", core: true },
  { code: "hi", native: "हिन्दी", english: "Hindi", speech: "hi-IN", ui: "hi", core: true },
  { code: "hinglish", native: "Hinglish", english: "Hinglish", speech: "en-IN", ui: "en", core: true },
  { code: "en", native: "English", english: "English", speech: "en-IN", ui: "en", core: true },
  { code: "te", native: "తెలుగు", english: "Telugu", speech: "te-IN", ui: "en", core: false },
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", speech: "kn-IN", ui: "en", core: false },
  { code: "ml", native: "മലയാളം", english: "Malayalam", speech: "ml-IN", ui: "en", core: false },
  { code: "bn", native: "বাংলা", english: "Bengali", speech: "bn-IN", ui: "en", core: false },
  { code: "mr", native: "मराठी", english: "Marathi", speech: "mr-IN", ui: "en", core: false },
  { code: "gu", native: "ગુજરાતી", english: "Gujarati", speech: "gu-IN", ui: "en", core: false },
  { code: "pa", native: "ਪੰਜਾਬੀ", english: "Punjabi", speech: "pa-IN", ui: "en", core: false },
  { code: "as", native: "অসমীয়া", english: "Assamese", speech: "as-IN", ui: "en", core: false },
  { code: "ur", native: "اردو", english: "Urdu", speech: "ur-IN", ui: "en", core: false },
];

export const langInfo = (code: LangCode): LangInfo => LANGS.find((l) => l.code === code) ?? LANGS[3];

export interface Strings {
  // spoken prompts
  greeting: string;
  welcome: string;
  greatReply: string;
  askProblem: string;
  askOccupation: string;
  askJobOther: string;
  nice: (name: string) => string;
  askAge: string;
  askLand: string;
  askTenure: string;
  tOwn: string; tLease: string; tBoth: string; tUnsure: string;
  fTenure: string;
  tenureValue: Record<"owned" | "leased" | "both" | "unsure", string>;
  changedLine: (name: string, why: string) => string;
  checkLine: (name: string, what: string) => string;
  nowAlsoLine: (name: string) => string;
  notFitLine: (name: string, why: string) => string;
  possibleTitle: string;
  stillCheck: string;
  askIncome: string;
  askState: string;
  confirmAge: (n: number) => string;
  confirmLand: (n: number) => string;
  summary: (parts: string) => string;
  resultsNone: string;
  resultsIntro: (n: number) => string;
  schemeSpoken: (i: number, name: string, benefit: string) => string;
  askWhichForm: string;
  formIntro: string;
  docsLine: (list: string) => string;
  askName: string;
  askNeed: string;
  needFallback: (need: string) => string;
  askDistrict: string;
  askMobile: string;
  readBack: (label: string, value: string) => string;
  formReady: string;
  confirmOffice: string;
  noise: string;
  notHeard: string;
  notUnderstood: string;
  patience: string;
  heard: string;
  gentle1: string;
  gentle2: string;
  acks: string[];
  bye: string;
  // screen text
  tapToStart: string;
  micStarting: string;
  listening: string;
  speaking: string;
  tapToRetry: string;
  typePlaceholder: string;
  send: string;
  typeInstead: string;
  printPdf: string;
  startOver: string;
  clearData: string;
  repeat: string;
  back: string;
  stop: string;
  yes: string;
  no: string;
  chooseLanguage: string;
  beta: string;
  sampleNote: string;
  yourDetails: string;
  tapToCorrect: string;
  schemesTitle: string;
  docsTitle: string;
  formTitle: string;
  resume: string;
  // form labels
  fName: string;
  fAge: string;
  fOccupation: string;
  fLand: string;
  fIncome: string;
  fState: string;
  stateTN: string;
  stateOther: string;
  almost: string;
  applyAt: string;
  fDistrict: string;
  fMobile: string;
  fScheme: string;
  // occupation and income display
  occFarmer: string;
  occWorker: string;
  occOther: string;
  incLow: string;
  incMedium: string;
  incHigh: string;
  acres: string;
  // occupation buttons
  btnFarmer: string;
  btnWorker: string;
  btnElderly: string;
  btnWidow: string;
  btnStudentParent: string;
  btnOther: string;
  // notices
  noSpeechApi: string;
  micBlocked: string;
  langUnsupported: string;
  networkIssue: string;
  noVoice: string;
  tryAgain: string;
  // optional questions, progress, match reasons
  skip: string;
  because: string;
  stepOf: (n: number, total: string) => string;
}

const en: Strings = {
  greeting: "Hello! I am Kural Vazhi. How are you today?",
  greatReply: "That is good to hear! I will help you find the government schemes you can get.",
  welcome: "Hello! Tap the mic and talk to me.",
  askProblem: "What help do you need? Tell me about your situation.",
  askOccupation: "What work do you do?",
  askJobOther: "Please tell me what work you do.",
  nice: (name) => `Nice to meet you, ${name}.`,
  askAge: "How old are you?",
  askLand: "How many acres of land do you have?",
  askTenure: "Does your family own that land, lease it, or both?",
  tOwn: "Own", tLease: "Lease", tBoth: "Both", tUnsure: "Not sure",
  fTenure: "Land held",
  tenureValue: { owned: "owned", leased: "leased", both: "owned and leased", unsure: "not sure" },
  changedLine: (name, why) => `${name} no longer fits. ${why}.`,
  checkLine: (name, what) => `${name} is still possible. Still to check: ${what}.`,
  nowAlsoLine: (name) => `This now also fits: ${name}.`,
  notFitLine: (name, why) => `${name} does not fit what you told me. ${why}.`,
  possibleTitle: "Possible, still to check",
  stillCheck: "Still to check",
  askIncome: "What is your family's total income in a year? Say a figure like 3 lakh, or tap a range.",
  askState: "Which state do you live in?",
  confirmAge: (n) => `Your age is ${n}. Is that correct?`,
  confirmLand: (n) => `${n} acres. Is that correct?`,
  summary: (parts) => `Here is what I understood: ${parts}. Is that correct?`,
  resultsNone: "I could not find a scheme that fits what you told me yet. The staff at your nearest e-Sevai or panchayat office can check more for you.",
  resultsIntro: (n) => (n === 1 ? "Good news, I found a scheme for you." : n > 3 ? `Good news, I found ${n} schemes for you. I will read the top 3.` : `Good news, I found ${n} schemes for you.`),
  schemeSpoken: (i, name, benefit) => `Number ${i}: ${name}. ${benefit}`,
  askWhichForm: "Which one shall we prepare a sheet for? Say its number, or tap its card.",
  formIntro: "I have already filled in what you told me. I will only ask for the rest.",
  docsLine: (list) => `Documents to bring: ${list}.`,
  askName: "What is your name?",
  askNeed: "What help do you need today?",
  needFallback: (need) => `I could not find a scheme for ${need} that matches you, so here is what else you qualify for.`,
  askDistrict: "Which district do you live in?",
  askMobile: "What is your mobile number?",
  readBack: (label, value) => `${label}: ${value}. Is that correct?`,
  formReady: "Your help sheet is ready. Take it, with the documents on it, to your nearest CSC or panchayat office and apply there yourself. You can print it or save it as a PDF.",
  confirmOffice: "The office has the final word, so please check the details with them.",
  noise: "It is a little noisy here. Please hold the phone close to your mouth and say it once more. I am listening.",
  notHeard: "Sorry, I could not hear that. Whenever you are ready.",
  notUnderstood: "Sorry, that is my mistake. Could you say it another way?",
  patience: "No hurry at all. I am here whenever you are ready.",
  heard: "I heard",
  gentle1: "Sorry, I did not quite get that. No problem, I will ask once more.",
  gentle2: "That is alright, there is no hurry. You can also tap an answer or type, whenever you like.",
  acks: ["Thank you,", "Okay,", "Got it,", "Alright,"],
  bye: "Okay, stopping. Tap the microphone to start again.",
  tapToStart: "Tap to speak",
  micStarting: "Getting the mic ready… speak when Listening appears",
  listening: "Listening…",
  speaking: "Speaking… tap to interrupt",
  tapToRetry: "Tap the mic to try speaking again",
  typePlaceholder: "Type or dictate here",
  send: "Send",
  typeInstead: "Type instead of speaking",
  printPdf: "Print / Save as PDF",
  startOver: "Start over",
  clearData: "Clear my data",
  repeat: "Repeat",
  back: "Back",
  stop: "Stop",
  yes: "Yes",
  no: "No",
  chooseLanguage: "Choose your language",
  beta: "beta",
  sampleNote: "Sample data for demonstration. Always confirm at your local office.",
  yourDetails: "Your details",
  tapToCorrect: "Tap a detail to correct it",
  schemesTitle: "Schemes you may qualify for",
  docsTitle: "Documents to bring",
  formTitle: "Application form (sample)",
  resume: "Continue last session",
  fName: "Name",
  fAge: "Age",
  fOccupation: "Occupation",
  fLand: "Land (acres)",
  fIncome: "Family income",
  fState: "State",
  stateTN: "Tamil Nadu",
  stateOther: "Another state",
  almost: "Almost eligible",
  applyAt: "Where to apply",
  fDistrict: "District",
  fMobile: "Mobile number",
  fScheme: "Scheme",
  occFarmer: "Farmer",
  occWorker: "Daily-wage worker",
  occOther: "Other",
  incLow: "Low",
  incMedium: "Medium",
  incHigh: "High",
  acres: "acres",
  btnFarmer: "Farmer",
  btnWorker: "Daily-wage worker",
  btnElderly: "Senior citizen (60+)",
  btnWidow: "Widow",
  btnStudentParent: "Parent of a student",
  btnOther: "Other",
  noSpeechApi: "For voice, use Chrome on an Android phone (best), or Chrome or Edge on a computer. Demo mode and typing still work in this browser, and answers are still read aloud.",
  micBlocked: "The microphone is blocked. Tap the lock icon next to the web address, allow the microphone, then tap Try again. You can also type below.",
  langUnsupported: "This browser cannot recognise that language by voice. Please tap the options or type.",
  networkIssue: "Voice is blocked or offline in this browser (Brave and Firefox often block it). For voice, open this page in Chrome or Edge. You can also tap the options, type, or use Demo mode.",
  noVoice: "No voice for this language was found, so replies are shown as text. Use Chrome, and install this language's voice in your device settings.",
  tryAgain: "Try again",
  skip: "Skip",
  because: "Because",
  stepOf: (n, t) => `Step ${n} of ${t}`,
};

const ta: Strings = {
  ...en,
  greeting: "வணக்கம்! நான் குரல் வழி. நீங்கள் எப்படி இருக்கிறீர்கள்?",
  greatReply: "சந்தோஷம்! உங்களுக்குக் கிடைக்கும் அரசுத் திட்டங்களைக் கண்டுபிடிக்க நான் உதவுகிறேன்.",
  welcome: "வணக்கம்! மைக்கைத் தொட்டு என்னிடம் பேசுங்கள்.",
  askProblem: "என்ன உதவி வேண்டும்? உங்கள் நிலையைச் சொல்லுங்கள்.",
  askOccupation: "நீங்கள் என்ன வேலை செய்கிறீர்கள்?",
  askJobOther: "நீங்கள் என்ன வேலை செய்கிறீர்கள் என்று சொல்லுங்கள்.",
  nice: (name) => `வணக்கம் ${name}, உங்களைச் சந்தித்ததில் மகிழ்ச்சி.`,
  askAge: "உங்கள் வயது என்ன?",
  askLand: "உங்களிடம் எத்தனை ஏக்கர் நிலம் உள்ளது?",
  askTenure: "அந்த நிலம் உங்கள் குடும்பத்துக்குச் சொந்தமா, குத்தகையா, இல்ல இரண்டுமா?",
  tOwn: "சொந்தம்", tLease: "குத்தகை", tBoth: "இரண்டும்", tUnsure: "தெரியாது",
  fTenure: "நிலம் யாருடையது",
  tenureValue: { owned: "சொந்தம்", leased: "குத்தகை", both: "சொந்தம் மற்றும் குத்தகை", unsure: "தெரியாது" },
  changedLine: (name, why) => `${name} இப்போது பொருந்தவில்லை. ${why}.`,
  checkLine: (name, what) => `${name} இன்னும் பொருந்தலாம். பார்க்க வேண்டியது: ${what}.`,
  nowAlsoLine: (name) => `இது இப்போது பொருந்துகிறது: ${name}.`,
  notFitLine: (name, why) => `${name} நீங்கள் சொன்னதற்குப் பொருந்தவில்லை. ${why}.`,
  possibleTitle: "பொருந்தலாம், பார்க்க வேண்டியவை",
  stillCheck: "பார்க்க வேண்டியது",
  askIncome: "உங்கள் குடும்பத்தின் ஆண்டு வருமானம் மொத்தம் எவ்வளவு? 3 லட்சம் போலச் சொல்லுங்கள், அல்லது ஒரு வரம்பைத் தொடுங்கள்.",
  askState: "நீங்கள் எந்த மாநிலத்தில் வசிக்கிறீர்கள்?",
  confirmAge: (n) => `உங்கள் வயது ${n}. சரியா?`,
  confirmLand: (n) => `${n} ஏக்கர். சரியா?`,
  summary: (parts) => `நான் புரிந்துகொண்டது: ${parts}. சரியா?`,
  resultsNone: "நீங்கள் சொன்னதற்குப் பொருந்தும் திட்டம் இப்போதைக்குக் கிடைக்கவில்லை. அருகிலுள்ள இ-சேவை அல்லது பஞ்சாயத்து அலுவலகத்தில் மேலும் பார்த்துச் சொல்வார்கள்.",
  resultsIntro: (n) => (n === 1 ? "நல்ல செய்தி, உங்களுக்கு ஒரு திட்டம் உள்ளது." : n > 3 ? `நல்ல செய்தி, உங்களுக்கு ${n} திட்டங்கள் உள்ளன. முதல் மூன்றைச் சொல்கிறேன்.` : `நல்ல செய்தி, உங்களுக்கு ${n} திட்டங்கள் உள்ளன.`),
  schemeSpoken: (i, name, benefit) => `${i}. ${name}. ${benefit}`,
  askWhichForm: "எந்தத் திட்டத்துக்குத் தாள் தயார் செய்யலாம்? அதன் எண்ணைச் சொல்லுங்கள், அல்லது அதன் அட்டையைத் தொடுங்கள்.",
  formIntro: "நீங்கள் சொன்ன விவரங்களை நான் ஏற்கெனவே நிரப்பிவிட்டேன். மீதியை மட்டும் கேட்கிறேன்.",
  docsLine: (list) => `கொண்டு செல்ல வேண்டிய ஆவணங்கள்: ${list}.`,
  askName: "உங்கள் பெயர் என்ன?",
  askNeed: "இன்று உங்களுக்கு என்ன உதவி வேண்டும்?",
  needFallback: (need) => `${need} தொடர்பாக உங்களுக்குப் பொருந்தும் திட்டம் கிடைக்கவில்லை. உங்களுக்குத் தகுதியான மற்றவை இதோ.`,
  askDistrict: "எந்த மாவட்டம்?",
  askMobile: "உங்கள் மொபைல் எண் என்ன?",
  readBack: (label, value) => `${label}: ${value}. சரியா?`,
  formReady: "உங்கள் உதவித் தாள் தயார். இதையும் இதில் உள்ள ஆவணங்களையும் அருகிலுள்ள CSC அல்லது பஞ்சாயத்து அலுவலகத்துக்கு எடுத்துச் சென்று, நீங்களே விண்ணப்பிக்கலாம். அச்சிடலாம் அல்லது PDF ஆகச் சேமிக்கலாம்.",
  confirmOffice: "இறுதி முடிவு அலுவலகத்துடையது, அதனால் விவரங்களை அங்கே ஒருமுறை சரிபார்த்துக்கொள்ளுங்கள்.",
  noise: "இங்கே கொஞ்சம் சத்தமாக இருக்கிறது. போனை வாய்க்கு அருகில் வைத்து மறுபடி சொல்லுங்கள், நான் கேட்கிறேன்.",
  notHeard: "மன்னிக்கவும், கேட்கவில்லை. தயாரானதும் சொல்லுங்கள்.",
  notUnderstood: "மன்னிக்கவும், அது என் தவறு. வேறு விதமாகச் சொல்ல முடியுமா?",
  patience: "அவசரமே இல்லை. நீங்கள் தயாரானதும் சொல்லுங்கள், நான் இங்கேயே இருக்கிறேன்.",
  heard: "நான் கேட்டது",
  gentle1: "மன்னிக்கவும், சரியாகப் புரியவில்லை. பரவாயில்லை, ஒருமுறை மறுபடி கேட்கிறேன்.",
  gentle2: "பரவாயில்லை, அவசரமில்லை. விருப்பப்பட்டால் பதிலைத் தொடலாம் அல்லது தட்டச்சு செய்யலாம்.",
  acks: ["நன்றி,", "சரி,", "புரிந்தது,", "நல்லது,"],
  bye: "சரி, நிறுத்துகிறேன். மீண்டும் தொடங்க மைக்கைத் தொடுங்கள்.",
  tapToStart: "பேச தொடுங்கள்",
  micStarting: "மைக் தயாராகிறது… “கேட்கிறேன்” வந்ததும் பேசுங்கள்",
  listening: "கேட்கிறேன்…",
  speaking: "பேசுகிறேன்… நிறுத்த தொடுங்கள்",
  tapToRetry: "மீண்டும் பேச மைக்கைத் தொடுங்கள்",
  typePlaceholder: "இங்கே தட்டச்சு செய்யுங்கள்",
  send: "அனுப்பு",
  typeInstead: "பேசுவதற்குப் பதிலாகத் தட்டச்சு",
  printPdf: "அச்சிடு / PDF சேமி",
  startOver: "மீண்டும் தொடங்கு",
  clearData: "என் தரவை அழி",
  repeat: "மீண்டும்",
  back: "பின்னால்",
  stop: "நிறுத்து",
  yes: "ஆம்",
  no: "இல்லை",
  chooseLanguage: "உங்கள் மொழியைத் தேர்ந்தெடுங்கள்",
  beta: "சோதனை",
  sampleNote: "இது மாதிரித் தரவு. இறுதி உறுதிப்படுத்தலுக்கு உங்கள் அருகிலுள்ள அலுவலகத்தை அணுகுங்கள்.",
  yourDetails: "உங்கள் விவரங்கள்",
  tapToCorrect: "திருத்த ஒரு விவரத்தைத் தொடுங்கள்",
  schemesTitle: "உங்களுக்கான திட்டங்கள்",
  docsTitle: "கொண்டு செல்ல வேண்டிய ஆவணங்கள்",
  formTitle: "விண்ணப்பப் படிவம் (மாதிரி)",
  resume: "கடைசி அமர்வைத் தொடர்",
  fName: "பெயர்",
  fAge: "வயது",
  fOccupation: "தொழில்",
  fLand: "நிலம் (ஏக்கர்)",
  fIncome: "குடும்ப வருமானம்",
  fState: "மாநிலம்",
  stateTN: "தமிழ்நாடு",
  stateOther: "வேறு மாநிலம்",
  almost: "கிட்டத்தட்ட தகுதி",
  applyAt: "எங்கே விண்ணப்பிப்பது",
  fDistrict: "மாவட்டம்",
  fMobile: "மொபைல் எண்",
  fScheme: "திட்டம்",
  occFarmer: "விவசாயி",
  occWorker: "தினக்கூலி தொழிலாளி",
  occOther: "மற்றவை",
  incLow: "குறைவு",
  incMedium: "நடுத்தரம்",
  incHigh: "அதிகம்",
  acres: "ஏக்கர்",
  btnFarmer: "விவசாயி",
  btnWorker: "தினக்கூலி",
  btnElderly: "முதியவர் (60+)",
  btnWidow: "கணவரை இழந்தவர்",
  btnStudentParent: "மாணவரின் பெற்றோர்",
  btnOther: "மற்றவை",
  noSpeechApi: "குரலுக்கு ஆண்ட்ராய்டு போனில் Chrome (சிறந்தது), அல்லது கணினியில் Chrome / Edge பயன்படுத்துங்கள். இந்த உலாவியில் டெமோ முறையும் தட்டச்சும் வேலை செய்யும். பதில்கள் தொடர்ந்து குரலிலும் வரும்.",
  micBlocked: "மைக்ரோஃபோன் தடுக்கப்பட்டுள்ளது. முகவரிப் பட்டிக்கு அருகிலுள்ள பூட்டு படத்தைத் தொட்டு, மைக்ரோஃபோனை அனுமதித்து, “மீண்டும் முயல்க” என்பதைத் தொடுங்கள். கீழே தட்டச்சும் செய்யலாம்.",
  langUnsupported: "இந்த உலாவி அந்த மொழியைக் குரலில் அறியாது. பொத்தான்களைத் தொடுங்கள் அல்லது தட்டச்சு செய்யுங்கள்.",
  networkIssue: "இந்த உலாவியில் குரல் தடுக்கப்பட்டுள்ளது அல்லது இணையம் இல்லை (Brave, Firefox பெரும்பாலும் தடுக்கும்). குரலுக்கு இந்தப் பக்கத்தை Chrome அல்லது Edge-இல் திறங்கள். பொத்தான்களைத் தட்டலாம், தட்டச்சு செய்யலாம், அல்லது டெமோ முறையைப் பயன்படுத்தலாம்.",
  noVoice: "இந்த மொழிக்கான குரல் கிடைக்கவில்லை, பதில்கள் எழுத்தில் காட்டப்படும். Chrome பயன்படுத்தி, போன் அமைப்புகளில் இந்த மொழியின் குரலை நிறுவவும்.",
  tryAgain: "மீண்டும் முயல்க",
  skip: "தவிர்",
  because: "காரணம்",
  stepOf: (n, t) => `படி ${n} / ${t}`,
};

const hi: Strings = {
  ...en,
  greeting: "नमस्ते! मैं कुरल वाझी हूँ। आप कैसे हैं?",
  greatReply: "यह सुनकर अच्छा लगा! मैं आपको सरकारी योजनाएँ ढूँढने में मदद करूँगा।",
  welcome: "नमस्ते! माइक दबाइए और मुझसे बात कीजिए।",
  askProblem: "आपको क्या मदद चाहिए? अपनी स्थिति बताइए।",
  askOccupation: "आप क्या काम करते हैं?",
  askJobOther: "कृपया बताइए आप क्या काम करते हैं।",
  nice: (name) => `${name} जी, आपसे मिलकर अच्छा लगा।`,
  askAge: "आपकी उम्र कितनी है?",
  askLand: "आपके पास कितने एकड़ ज़मीन है?",
  askTenure: "क्या वह ज़मीन आपके परिवार की अपनी है, पट्टे पर है, या दोनों?",
  tOwn: "अपनी", tLease: "पट्टे पर", tBoth: "दोनों", tUnsure: "पता नहीं",
  fTenure: "ज़मीन किसकी",
  tenureValue: { owned: "अपनी", leased: "पट्टे पर", both: "अपनी और पट्टे की", unsure: "पता नहीं" },
  changedLine: (name, why) => `${name} अब लागू नहीं होती। ${why}।`,
  checkLine: (name, what) => `${name} अब भी संभव है। जाँचना बाकी: ${what}।`,
  nowAlsoLine: (name) => `अब यह भी लागू होती है: ${name}।`,
  notFitLine: (name, why) => `${name} आपकी बताई बातों से मेल नहीं खाती। ${why}।`,
  possibleTitle: "संभव, जाँचना बाकी",
  stillCheck: "जाँचना बाकी",
  askIncome: "आपके परिवार की सालाना कुल आमदनी कितनी है? जैसे 3 लाख बोलें, या एक रेंज दबाएँ।",
  askState: "आप किस राज्य में रहते हैं?",
  confirmAge: (n) => `आपकी उम्र ${n} है। सही है?`,
  confirmLand: (n) => `${n} एकड़। सही है?`,
  summary: (parts) => `मैंने समझा: ${parts}। सही है?`,
  resultsNone: "आपकी बताई बातों से मेल खाती योजना अभी नहीं मिली। नज़दीकी ई-सेवा या पंचायत कार्यालय के कर्मचारी और देख सकते हैं।",
  resultsIntro: (n) => (n === 1 ? "अच्छी ख़बर, आपके लिए एक योजना है।" : n > 3 ? `अच्छी ख़बर, आपके लिए ${n} योजनाएँ हैं। पहली तीन बताता हूँ।` : `अच्छी ख़बर, आपके लिए ${n} योजनाएँ हैं।`),
  schemeSpoken: (i, name, benefit) => `${i}. ${name}। ${benefit}`,
  askWhichForm: "किस योजना की शीट तैयार करें? उसका नंबर बोलिए, या उसका कार्ड दबाइए।",
  formIntro: "आपने जो बताया, वह मैंने पहले ही भर दिया है। बाकी मैं पूछूँगा।",
  docsLine: (list) => `साथ ले जाने वाले कागज़ात: ${list}।`,
  askName: "आपका नाम क्या है?",
  askNeed: "आज आपको किस चीज़ में मदद चाहिए?",
  needFallback: (need) => `${need} के लिए आपके लायक़ कोई योजना नहीं मिली, इसलिए आप जिनके पात्र हैं वे ये हैं।`,
  askDistrict: "आप किस ज़िले में रहते हैं?",
  askMobile: "आपका मोबाइल नंबर क्या है?",
  readBack: (label, value) => `${label}: ${value}। सही है?`,
  formReady: "आपकी मदद-शीट तैयार है। इसे और इसमें लिखे कागज़ात लेकर नज़दीकी CSC या पंचायत कार्यालय जाइए और वहाँ ख़ुद आवेदन कीजिए। आप इसे प्रिंट कर सकते हैं या PDF में सहेज सकते हैं।",
  confirmOffice: "आख़िरी फ़ैसला कार्यालय का होता है, इसलिए वहाँ एक बार जानकारी ज़रूर मिला लीजिए।",
  noise: "यहाँ थोड़ा शोर है। फ़ोन को मुँह के पास रखकर एक बार फिर बोलिए। मैं सुन रहा हूँ।",
  notHeard: "माफ़ कीजिए, सुनाई नहीं दिया। जब आप तैयार हों, बोलिए।",
  notUnderstood: "माफ़ कीजिए, यह मेरी ग़लती है। क्या आप दूसरे तरीक़े से कह सकते हैं?",
  patience: "कोई जल्दी नहीं। आप तैयार हों तब बोलिए, मैं यहीं हूँ।",
  heard: "मैंने सुना",
  gentle1: "माफ़ कीजिए, ठीक से समझ नहीं आया। कोई बात नहीं, मैं एक बार फिर पूछता हूँ।",
  gentle2: "कोई बात नहीं, कोई जल्दी नहीं। चाहें तो जवाब दबा सकते हैं या लिख सकते हैं।",
  acks: ["धन्यवाद,", "ठीक है,", "समझ गया,", "अच्छा,"],
  bye: "ठीक है, रुक रहा हूँ। दोबारा शुरू करने के लिए माइक दबाइए।",
  tapToStart: "बोलने के लिए दबाइए",
  micStarting: "माइक तैयार हो रहा है… “सुन रहा हूँ” दिखे, तब बोलें",
  listening: "सुन रहा हूँ…",
  speaking: "बोल रहा हूँ… रोकने के लिए दबाइए",
  tapToRetry: "फिर से बोलने के लिए माइक दबाइए",
  typePlaceholder: "यहाँ लिखिए",
  send: "भेजें",
  typeInstead: "बोलने की जगह लिखें",
  printPdf: "प्रिंट / PDF सहेजें",
  startOver: "फिर से शुरू करें",
  clearData: "मेरा डेटा मिटाएँ",
  repeat: "दोहराएँ",
  back: "पीछे",
  stop: "रुकें",
  yes: "हाँ",
  no: "नहीं",
  chooseLanguage: "अपनी भाषा चुनें",
  beta: "बीटा",
  sampleNote: "यह नमूना डेटा है। अंतिम पुष्टि के लिए अपने नज़दीकी कार्यालय में संपर्क करें।",
  yourDetails: "आपकी जानकारी",
  tapToCorrect: "सुधारने के लिए किसी जानकारी को दबाइए",
  schemesTitle: "आपके लिए योजनाएँ",
  docsTitle: "साथ ले जाने वाले कागज़ात",
  formTitle: "आवेदन फ़ॉर्म (नमूना)",
  resume: "पिछला सत्र जारी रखें",
  fName: "नाम",
  fAge: "उम्र",
  fOccupation: "पेशा",
  fLand: "ज़मीन (एकड़)",
  fIncome: "परिवार की आमदनी",
  fState: "राज्य",
  stateTN: "तमिलनाडु",
  stateOther: "दूसरा राज्य",
  almost: "लगभग पात्र",
  applyAt: "आवेदन कहाँ करें",
  fDistrict: "ज़िला",
  fMobile: "मोबाइल नंबर",
  fScheme: "योजना",
  occFarmer: "किसान",
  occWorker: "दिहाड़ी मज़दूर",
  occOther: "अन्य",
  incLow: "कम",
  incMedium: "मध्यम",
  incHigh: "अधिक",
  acres: "एकड़",
  btnFarmer: "किसान",
  btnWorker: "दिहाड़ी मज़दूर",
  btnElderly: "बुज़ुर्ग (60+)",
  btnWidow: "विधवा",
  btnStudentParent: "विद्यार्थी के अभिभावक",
  btnOther: "अन्य",
  noSpeechApi: "आवाज़ के लिए Android फ़ोन पर Chrome (सबसे अच्छा), या कंप्यूटर पर Chrome / Edge इस्तेमाल करें। इस ब्राउज़र में डेमो मोड और लिखकर जवाब देना अब भी चलेंगे, और जवाब बोलकर भी सुनाए जाएँगे।",
  micBlocked: "माइक्रोफ़ोन बंद है। वेब पते के पास ताले के निशान को दबाएँ, माइक्रोफ़ोन की अनुमति दें, फिर “फिर कोशिश करें” दबाएँ। आप नीचे लिख भी सकते हैं।",
  langUnsupported: "यह ब्राउज़र उस भाषा को आवाज़ से नहीं पहचानता। विकल्प दबाइए या लिखिए।",
  networkIssue: "इस ब्राउज़र में आवाज़ बंद है या इंटरनेट नहीं है (Brave और Firefox अक्सर इसे रोकते हैं)। आवाज़ के लिए यह पेज Chrome या Edge में खोलें। आप विकल्प दबा सकते हैं, लिख सकते हैं, या डेमो मोड देख सकते हैं।",
  noVoice: "इस भाषा की आवाज़ नहीं मिली, जवाब लिखित में दिखेंगे। Chrome इस्तेमाल करें और फ़ोन की सेटिंग में इस भाषा की आवाज़ इंस्टॉल करें।",
  tryAgain: "फिर कोशिश करें",
  skip: "छोड़ें",
  because: "कारण",
  stepOf: (n, t) => `चरण ${n} / ${t}`,
};

export const STRINGS: Record<UiLang, Strings> = { en, ta, hi };

export function describeProfile(ui: UiLang, p: Profile): string {
  const s = STRINGS[ui];
  const parts: string[] = [];
  const t = {
    en: {
      elderly: "senior citizen", widow: "widow", age: (n: number) => `age ${n}`,
      land: (n: number) => `${n} acres of land`, student: (c?: number) => `a child studying in school${c ? ` (class ${c})` : ""}`,
      girl: "a daughter", income: { low: "low income", medium: "medium income", high: "high income" },
    },
    ta: {
      elderly: "முதியவர்", widow: "கணவரை இழந்தவர்", age: (n: number) => `வயது ${n}`,
      land: (n: number) => `${n} ஏக்கர் நிலம்`, student: (c?: number) => `பள்ளியில் படிக்கும் குழந்தை${c ? ` (வகுப்பு ${c})` : ""}`,
      girl: "மகள்", income: { low: "வருமானம் குறைவு", medium: "வருமானம் நடுத்தரம்", high: "வருமானம் அதிகம்" },
    },
    hi: {
      elderly: "बुज़ुर्ग", widow: "विधवा", age: (n: number) => `उम्र ${n}`,
      land: (n: number) => `${n} एकड़ ज़मीन`, student: (c?: number) => `स्कूल में पढ़ने वाला बच्चा${c ? ` (कक्षा ${c})` : ""}`,
      girl: "बेटी", income: { low: "कम आमदनी", medium: "मध्यम आमदनी", high: "अधिक आमदनी" },
    },
  }[ui];

  if (p.occupation === "farmer") parts.push(s.occFarmer);
  if (p.occupation === "worker") parts.push(s.occWorker);
  if (p.elderly) parts.push(t.elderly);
  if (p.widow) parts.push(t.widow);
  if (p.age !== undefined) parts.push(t.age(p.age));
  if (p.landAcres !== undefined && p.landAcres > 0) parts.push(t.land(p.landAcres));
  if (p.landTenure) parts.push(STRINGS[ui].tenureValue[p.landTenure]);
  if (p.studentChild) parts.push(t.student(p.childClass));
  if (p.girlChild) parts.push(t.girl);
  if (p.income) parts.push(t.income[p.income]);
  return parts.join(", ");
}

export function occupationLabel(ui: UiLang, p: Profile): string {
  const s = STRINGS[ui];
  const job = jobById(p.jobId);
  if (job) return job.label[ui];
  if (p.jobText) return p.jobText; // what the person said, shown exactly
  if (p.occupation === "farmer") return s.occFarmer;
  if (p.occupation === "worker") return s.occWorker;
  if (p.elderly) return describeProfile(ui, { elderly: true });
  if (p.widow) return describeProfile(ui, { widow: true });
  return s.occOther;
}

export const incomeLabel = (ui: UiLang, income: Profile["income"]): string => {
  const s = STRINGS[ui];
  return income === "low" ? s.incLow : income === "medium" ? s.incMedium : income === "high" ? s.incHigh : "";
};

/** Demo mode: the whole conversation, answered automatically in the typed box. */
export const DEMO_FLOW: Record<UiLang, string[]> = {
  en: ["fine, thank you", "Ravi Kumar", "yes", "farming", "55", "yes", "I am a farmer, I have two acres of land that our family owns, my daughter studies in class 10, income is low", "Tamil Nadu", "1", "Madurai", "yes", "9876543210", "yes"],
  ta: ["நல்லா இருக்கேன்", "முருகன்", "ஆமா", "விவசாயம்", "55", "ஆமா", "எங்க குடும்பத்துக்குச் சொந்தமா 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி", "தமிழ்நாடு", "1", "மதுரை", "ஆமா", "9876543210", "ஆமா"],
  hi: ["मैं ठीक हूँ", "राम कुमार", "हाँ", "खेती", "55", "हाँ", "मैं किसान हूँ, अपनी दो एकड़ ज़मीन है, बेटी 10वीं में पढ़ती है, आमदनी कम है", "तमिलनाडु", "1", "मदुरै", "हाँ", "9876543210", "हाँ"],
};

/** Demo mode (?demo=1): this sentence is typed into the box automatically. */
export const DEMO_SENTENCE: Record<UiLang, string> = {
  ta: "எங்க குடும்பத்துக்குச் சொந்தமா 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி",
  hi: "मैं किसान हूँ, अपनी दो एकड़ ज़मीन है, बेटी 10वीं में पढ़ती है, आमदनी कम है",
  en: "I am a farmer, I have two acres of land that our family owns, my daughter studies in class 10, income is low",
};
