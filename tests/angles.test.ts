// Every angle: the ways a person says each fact in Tamil, Hindi and Indian English, negations that must NOT set it,
// yes/no and commands, everyday sentences that must give no facts, a question about a group that is not about the speaker,
// and the noise helpers (fillers, the app's own voice). Draft phrasing, for native review.
import assert from "node:assert/strict";
import { parseCommand, parseProfile, parseYesNo } from "../src/parser";
import { ruleTurn } from "../src/dialog/rules";
import { isEcho, stripFillers } from "../src/noise";
import { jobSpoken } from "../src/jobs";

// birth years are checked against the current year, so this file states the year it assumes
const born = (y: number) => new Date().getFullYear() - y;

const FACTS: Array<[string, Record<string, unknown>]> = [
  // ---- Tamil
  // negation: the fact is NOT true
  ["நான் விவசாயி இல்ல", { occupation: undefined }], ["நான் விதவை இல்லை", { widow: undefined }], ["ஊனம் எதுவும் இல்ல", { disability: undefined }], ["கர்ப்பமா இல்ல", { pregnant: undefined }],
  ["பொண்ணு படிக்கல", { studentChild: undefined }], ["பையன் இப்போ படிக்கல, வேலைக்கு போறான்", { studentChild: undefined }], ["எனக்கு வருமானம் கம்மி இல்ல, நல்லா தான் வருது", { income: "high" }],
  // ages, every way
  ["அறுபதுக்கு மேல ஆச்சு", { age: 60 }], ["ஐம்பதை தாண்டிட்டேன்", { age: 50 }], ["அம்பது ஆகப் போகுது", { age: 50 }], ["1960ல பொறந்தேன்", { age: born(1960) }], ["௬௦ வயது", { age: 60 }], ["60 வயசுங்க", { age: 60 }], ["வயசு அறுபது ஆச்சுங்க", { age: 60 }],
  ["எனக்கு ஏஜ் சிக்ஸ்டி", { age: 60 }], ["மை ஏஜ் ஃபிஃப்டி", { age: 50 }], ["அறுபத்தி அஞ்சு வயசு", { age: 65 }], ["எழுபத்தஞ்சு வயசு கெழவி நான்", { age: 75 }],
  // land, every way
  ["ரெண்டு ஏக்கர் முப்பது சென்ட்", { landAcres: 2.3 }], ["ஒரு ஹெக்டேர் நிலம்", { landAcres: 2.47 }], ["அஞ்சு ஏக்கரு", { landAcres: 5 }], ["ஏக்கர் ஒண்ணு இருக்கு", { landAcres: 1 }], ["டூ ஏக்கர்ஸ் லேண்ட்", { landAcres: 2 }],
  ["நிலமே இல்ல", { landAcres: 0 }], ["ஒரு குழி நிலம் கூட இல்ல", { landAcres: 0 }], ["பட்டா நிலம் ஒரு ஏக்கர்", { landAcres: 1, landTenure: "owned" }], ["அப்பா பேர்ல தான் நிலம் இருக்கு", { landTenure: "owned" }],
  // income ranges and loanwords
  ["மாசம் பத்து பதினைஞ்சு ஆயிரம் வரும்", { incomeAmount: 120000 }], ["சாலரி மன்த்லி டென் தவுசண்ட்", { incomeAmount: 120000 }], ["இன்கம் ரொம்ப லோ", { income: "low" }], ["ஒரு நாளைக்கு முன்னூறு ரூபா கூலி", { incomeAmount: 90000, occupation: "worker" }],
  ["வருஷத்துக்கு ஒன்றரை லட்சம்", { incomeAmount: 150000 }],
  // loanwords for facts
  ["நான் ஒரு விடோ", { widow: true }], ["ஹஸ்பண்ட் இறந்துட்டாரு", { widow: true }], ["நான் ஹேண்டிகேப்டு", { disability: true }], ["பிசிக்கலி சேலஞ்ச்டு", { disability: true }], ["டாட்டர் டென்த் படிக்கிறா", { girlChild: true, childClass: 10 }],
  ["நான் கூலி தொழிலாளி, தினமும் வேலை கிடைக்காது", { occupation: "worker" }], ["நான் பெட்டிக்கடை வச்சிருக்கேன்", { occupation: "other", jobId: "shop" }], ["மீன் விக்கிறேன்", { occupation: "worker" }], ["பூ கட்டி விக்கிறேன்", { occupation: "worker" }], ["இட்லி கடை போட்டிருக்கேன்", { occupation: "other", jobId: "shop" }],
  ["நான் ரிட்டயர்டு டீச்சர்", { elderly: true }],
  ["எங்க குடும்பம் ஆதிதிராவிடர்", { community: "SC" }], ["நாங்க எம்பிசி", { community: "MBC" }], ["பிசி கம்யூனிட்டி", { community: "BC" }], ["இருளர் சமூகம்", { community: "ST" }],
  // ---- Hindi and Indian English
  // ---- Hindi: negation
  ["मैं किसान नहीं हूँ", { occupation: undefined }], ["मैं विधवा नहीं हूँ", { widow: undefined }], ["कोई विकलांगता नहीं है", { disability: undefined }], ["बेटी अब नहीं पढ़ती", { studentChild: undefined }], ["कमाई कम नहीं है, अच्छी है", { income: "high" }],
  // ---- Hindi: ages
  ["साठ के ऊपर हो गया", { age: 60 }], ["पचास पार कर चुका हूँ", { age: 50 }], ["उन्नीस सौ साठ में पैदा हुआ", { age: born(1960) }], ["1960 में जन्म हुआ", { age: born(1960) }], ["६० साल", { age: 60 }], ["उम्र होगी कोई पचपन साल", { age: 55 }], ["मेरी एज सिक्सटी है", { age: 60 }], ["साठ का हूँ", { age: 60 }],
  // ---- Hindi: land
  ["ढाई एकड़ खेत है", { landAcres: 2.5 }], ["एक हेक्टेयर ज़मीन", { landAcres: 2.47 }], ["जमीन के नाम पर कुछ नहीं", { landAcres: 0 }], ["पिताजी के नाम ज़मीन है दो एकड़", { landAcres: 2, landTenure: "owned" }], ["ठेके पर खेती करता हूँ", { occupation: "farmer", landTenure: "leased" }],
  // ---- Hindi: income
  ["महीने का पंद्रह हज़ार", { incomeAmount: 180000 }], ["सालाना डेढ़ लाख", { incomeAmount: 150000 }], ["रोज़ के तीन सौ रुपये", { incomeAmount: 90000 }], ["सैलरी मंथली टेन थाउजेंड", { incomeAmount: 120000 }], ["इनकम बहुत कम है", { income: "low" }],
  // ---- Hindi: work and status
  ["सब्ज़ी का ठेला लगाता हूँ", { occupation: "worker" }], ["किराना दुकान है", { occupation: "other", jobId: "shop" }], ["ई-रिक्शा चलाता हूँ", { occupation: "worker" }], ["मनरेगा में काम करती हूँ", { occupation: "worker" }], ["मछली बेचती हूँ", { occupation: "worker" }],
  ["रिटायर्ड हूँ", { elderly: true }], ["हस्बैंड गुजर गए", { widow: true }], ["मेरे पति अब इस दुनिया में नहीं हैं", { widow: true }], ["दिव्यांग प्रमाणपत्र है चालीस प्रतिशत", { disability: true, disabilityPercent: 40 }],
  ["बिटिया दसवीं में है", { girlChild: true, childClass: 10 }], ["लड़का बारहवीं पास कर रहा है", { childClass: 12 }], ["हम भील हैं", { community: "ST" }], ["ओबीसी हैं", { community: "BC" }],
  // ---- Indian English
  ["I am having two acres", { landAcres: 2 }], ["myself Ramesh, aged 60", { age: 60 }], ["my age is sixty", { age: 60 }], ["I am 60 plus", { age: 60 }], ["I was born in 1960", { age: born(1960) }], ["sixty years old", { age: 60 }],
  ["I am a farmer by profession", { occupation: "farmer" }], ["I do agriculture", { occupation: "farmer" }], ["I am not a farmer", { occupation: undefined }], ["I do coolie work", { occupation: "worker" }], ["I run a small tea shop", { occupation: "other", jobId: "shop" }], ["I sell vegetables on a cart", { occupation: "worker" }],
  ["my husband expired", { widow: true }], ["I am a widow lady", { widow: true }], ["I am not a widow", { widow: undefined }], ["physically handicapped", { disability: true }], ["differently abled", { disability: true }], ["no disability", { disability: undefined }],
  ["my daughter is studying 10th standard", { girlChild: true, childClass: 10 }], ["son is in twelfth", { childClass: 12 }], ["BPL family", { income: "low" }], ["below poverty line", { income: "low" }], ["income is very less", { income: "low" }],
  ["salary 15k per month", { incomeAmount: 180000 }], ["two and half acres", { landAcres: 2.5 }], ["1 hectare", { landAcres: 2.47 }], ["we are SC", { community: "SC" }], ["I'm 7 months pregnant", { pregnant: true }], ["my wife is pregnant", { pregnant: true, gender: undefined }],
  ["half acre land in my father's name", { landAcres: 0.5, landTenure: "owned" }], ["leased land, 3 acres, not ours", { landTenure: "leased" }],
];

const YES_NO: Array<[string, boolean | undefined]> = [
  ["ம்ம்", true], ["ஆமாம்ப்பா", true], ["ஆமாங்கய்யா", true], ["ஓம்", true], ["சரிதான்", true], ["அதே தான்", true], ["அப்படித்தான்", true], ["கரெக்ட் தான்", true], ["ஆமா ஆமா", true],
  ["இல்லவே இல்ல", false], ["இல்லம்மா", false], ["அப்படி ஒண்ணும் இல்ல", false], ["இல்லீங்கய்யா", false], ["அது இல்ல", false], ["தப்பு தப்பு", false], ["தெரியல", undefined], ["சொல்ல தெரியல", undefined],
  ["हाँ हाँ", true], ["जी हाँ", true], ["हओ", true], ["हाँ जी बिल्कुल", true], ["सही बात", true], ["ठीक बोले", true], ["नहीं जी", false], ["ना ना", false], ["जी नहीं", false], ["बिल्कुल नहीं", false], ["गलत है", false], ["पता नहीं", undefined],
  ["yeah yeah", true], ["that's right", true], ["exactly", true], ["yes madam", true], ["absolutely", true], ["no no no", false], ["not really", false], ["nope", false], ["that's wrong", false], ["i don't know", undefined],
];

const COMMANDS: Array<[string, string | undefined]> = [
  ["திரும்ப சொல்லுங்க", "repeat"], ["புரியல", "repeat"], ["என்ன சொன்னீங்க", "repeat"], ["இன்னொரு தடவ சொல்லுங்க", "repeat"], ["மெதுவா சொல்லுங்க", "repeat"], ["போதும்", "stop"], ["நிறுத்துங்க", "stop"], ["அறுபது", undefined], ["ஆமா", undefined],
  ["फिर से बोलिए", "repeat"], ["समझ नहीं आया", "repeat"], ["क्या बोले", "repeat"], ["धीरे बोलिए", "repeat"], ["बस करो", "stop"], ["रुको", "stop"], ["पीछे जाओ", "back"], ["come again", "repeat"], ["pardon", "repeat"], ["say that again", "repeat"], ["stop", "stop"], ["go back", "back"], ["yes", undefined],
  ["போதும் போதும் நிறைய இருக்கு சொல்லுங்க", undefined],
];

// everyday sentences with numbers and work words that are not facts about the person
const NO_FACTS = ["பத்து மணிக்கு வரேன்", "அம்பது ரூபா டிக்கெட்", "ரெண்டு நாள் முன்னாடி போனேன்", "பஸ் அம்பதுக்கு வரும்", "அறுபது கிலோமீட்டர் தூரம்", "எங்க ஊர்ல ஐம்பது வீடு", "கடைக்கு போயிட்டு வரேன்", "மீன் குழம்பு சாப்பிட்டேன்", "பத்தி",
  "दस बजे आऊंगा", "पचास रुपये का टिकट", "साठ के नोट", "दुकान पर गया था", "सब्ज़ी लेने गई थी", "कल बात करते हैं",
  "the bus comes at 10", "sixty kilometres away", "I went to the shop", "not now, later", "I will come tomorrow", "fifty people came", "one day 500 people came", "நாளைக்கு 500 ரூபா கொண்டு வரேன்"];
// a question about a group ("is there a scheme for widows?") is not a fact about the speaker; "I am a widow, is there…" is
const GROUP_Q = ["is there any scheme for widows", "what about disability pension", "விதவைகளுக்கு ஏதாவது திட்டம் இருக்கா", "நூறு நாள் வேலை திட்டம் பத்தி சொல்லுங்க", "विधवाओं के लिए कोई योजना है क्या"];
const SELF_Q: Array<[string, Record<string, unknown>]> = [["I am a widow, is there any scheme", { widow: true }], ["எனக்கு அறுபது வயசு, பென்ஷன் கிடைக்குமா", { age: 60 }], ["நான் விவசாயி, ஏதாவது திட்டம் இருக்கா", { occupation: "farmer" }]];

let passed = 0;
for (const [s, want] of FACTS) {
  const p = parseProfile(s) as Record<string, unknown>;
  for (const [k, v] of Object.entries(want)) assert.equal(p[k], v, `${k} in "${s}": ${JSON.stringify(p)}`);
  passed++;
}
for (const [s, v] of YES_NO) { assert.equal(parseYesNo(s), v, `yes/no "${s}"`); passed++; }
for (const [s, v] of COMMANDS) { assert.equal(parseCommand(s), v, `command "${s}"`); passed++; }
for (const s of NO_FACTS) { assert.deepEqual(parseProfile(s), {}, `no facts in "${s}"`); passed++; }
const turn = (t: string) => ruleTurn({ transcript: t, lang: "en", asking: "age", profile: {}, candidates: [] } as never);
for (const s of GROUP_Q) { const r = turn(s); assert.equal(r.intent, "smalltalk", s); assert.deepEqual(r.facts, {}, s); assert.ok(r.reply, s); passed++; }
for (const [s, want] of SELF_Q) { const r = turn(s) as { facts: Record<string, unknown> }; for (const [k, v] of Object.entries(want)) assert.equal(r.facts[k], v, s); passed++; }

// ---- noise: hesitation sounds go, words stay; the app's own question heard back is not an answer
assert.equal(stripFillers("ம்ம் அது வந்து அறுபது வயசு"), "அறுபது வயசு");
assert.equal(stripFillers("उम्म वो क्या है कि दो एकड़"), "दो एकड़");
assert.equal(stripFillers("um uh two acres you know"), "two acres");
assert.equal(stripFillers("हम गरीब हैं"), "हम गरीब हैं", "हम is 'we', not a filler");
assert.equal(stripFillers("ம்ம்"), "ம்ம்", "a bare 'mm' stays: it can be a yes");
assert.equal(isEcho("how old are you", "How old are you? You can say a number."), true);
assert.equal(isEcho("உங்களுக்கு எத்தனை வயது", "உங்களுக்கு எத்தனை வயது ஆகிறது?"), true);
assert.equal(isEcho("I am sixty years old", "How old are you?"), false);
assert.equal(isEcho("sixty", "How old are you? sixty"), false, "short answers are never echoes");
// the work question: short on screen, every option said aloud
for (const w of ["Farmer", "Teacher", "Homemaker", "Student", "Retired", "Other"]) assert.match(jobSpoken("en", "Other"), new RegExp(w), `spoken options include ${w}`);
passed += 10;
console.log(`angles: ${passed} passed (${FACTS.length} facts, ${YES_NO.length} yes/no, ${COMMANDS.length} commands, ${NO_FACTS.length} no-fact, ${GROUP_Q.length + SELF_Q.length} questions, 9 noise, 1 spoken options)`);
