// Keyless understanding: everyday phrasings the AI helper handles, which the rules must handle too (no key, no network).
import assert from "node:assert/strict";
import { parseAge, parseIncome, parseLand, parseOccupationAnswer, parseProfile, parseState, parseYesNo } from "../src/parser";
import { ruleTurn } from "../src/dialog/rules";
import { answerFromData } from "../src/dialog/answer";
import { SCHEMES } from "../src/schemes";

let passed = 0;
const facts: Array<[string, Record<string, unknown>]> = [
  ["எனக்கு நாப்பது வயசு", { age: 40 }], ["அறுபத்தஞ்சு வயசு", { age: 65 }], ["enakku vayasu aimbadhu", { age: 50 }],
  ["அம்பது சென்ட் வயல் இருக்கு", { landAcres: 0.5 }], ["we have half an acre", { landAcres: 0.5 }], ["i farm on leased land, 3 acres", { landAcres: 3, landTenure: "leased" }],
  ["வீட்டு வேலை செய்யறேன்", { occupation: "worker" }], ["நான் சித்தாள் வேலை செய்யறேன்", { occupation: "worker" }], ["मैं मज़दूरी करता हूँ", { occupation: "worker" }],
  ["நான் கைம்பெண்", { widow: true }], ["मेरे पति नहीं रहे", { widow: true }], ["எனக்கு அறுபது வயசு, புருஷன் இல்ல, வருமானம் கம்மி", { age: 60, widow: true, income: "low" }],
  ["ரொம்ப கஷ்டம், வருமானம் இல்ல", { income: "low" }], ["हम गरीब हैं", { income: "low" }],
  ["எனக்கு கண்ணு தெரியாது", { disability: true }], ["கால் இல்ல எனக்கு", { disability: true }], ["मैं देख नहीं सकता", { disability: true }], ["i am blind", { disability: true }],
  ["மக பத்தாவது படிக்கிறா", { childClass: 10, girlChild: true, studentChild: true }], ["my wife is expecting", { pregnant: true }],
];
for (const [s, want] of facts) {
  const p = parseProfile(s) as Record<string, unknown>;
  for (const [k, v] of Object.entries(want)) assert.equal(p[k], v, `${k} in "${s}": ${JSON.stringify(p)}`);
  passed++;
}
// and nothing is read into ordinary speech
for (const [s, k] of [["என் கணவர் வேலைக்கு போறாரு, நிலம் இல்ல", "widow"], ["மகன் படிக்கிறான்", "girlChild"], ["i can see the office from here", "disability"], ["எனக்கு அறுபது வயசு, ரெண்டு ஏக்கர் நிலம் இருக்கு", "landTenure"]] as const) {
  assert.equal((parseProfile(s) as Record<string, unknown>)[k], undefined, `${k} wrongly read from "${s}"`); passed++;
}
assert.equal(parseProfile("எனக்கு அறுபது வயசு, ரெண்டு ஏக்கர் நிலம் இருக்கு").landAcres, 2); passed++; // "வயசு" is not "cents"

const pk = SCHEMES.find((s) => s.id === "pm-kisan")!;
const cands = [{ id: pk.id, name: pk.name.en, benefit: pk.benefit.en, aliases: [pk.name.en, pk.name.ta, pk.name.hi, "PM Kisan"] }];
const turn = (t: string, lang = "en") => ruleTurn({ transcript: t, lang: lang as "en", facts: {}, asking: "occupation", candidates: cands });
for (const t of ["PM Kisan pathi sollunga", "பிஎம் கிசான் பத்தி சொல்லுங்க", "PM Kisan ke baare mein bataiye", "tell me about PM Kisan"]) { assert.equal(turn(t).intent, "ask_about_scheme", t); passed++; }
for (const [t, l] of [["இது இலவசமா?", "ta"], ["is this free?", "en"], ["நீங்க யாரு?", "ta"], ["OTP வந்திருக்கு சொல்லட்டுமா", "ta"], ["is this a government app?", "en"], ["can you apply for me?", "en"]]) { assert.ok(turn(t, l).reply, `a side answer for "${t}"`); passed++; }
for (const t of ["Murugan", "I am free on Sunday", "fine, thank you"]) { assert.equal(turn(t).reply, undefined, `no side answer for "${t}"`); passed++; }
assert.match(turn("OTP சொல்லட்டுமா", "ta").reply!, /OTP/); passed++;
assert.match(answerFromData(pk, "PM Kisan ku enna documents venum", "en"), /bring/); passed++;
assert.match(answerFromData(pk, "PM Kisan enga apply pannanum", "en"), /Apply|apply/); passed++;

// second pass: income amounts, halves, more work words, community letters, corrections, daily wages
const more: Array<[string, Record<string, unknown>]> = [
  ["மாசம் பத்தாயிரம் வருமானம்", { incomeAmount: 120000, income: "low" }], ["வருஷத்துக்கு ஒரு லட்சம் வருமானம்", { incomeAmount: 100000 }], ["மாசம் 8000 ரூபாய் சம்பளம்", { incomeAmount: 96000 }],
  ["साल में पचास हज़ार कमाते हैं", { incomeAmount: 50000, age: undefined }], ["सालाना दो लाख आमदनी", { incomeAmount: 200000, age: undefined, income: "medium" }], ["महीने के दस हज़ार रुपये", { incomeAmount: 120000 }],
  ["we earn 1.5 lakh a year", { incomeAmount: 150000 }], ["maasam pathayiram sambalam", { incomeAmount: 120000 }], ["ரெண்டரை லட்சம் வருமானம் வருஷத்துக்கு", { incomeAmount: 250000 }],
  ["arai acre nilam", { landAcres: 0.5 }], ["डेढ़ एकड़ ज़मीन", { landAcres: 1.5 }], ["i am sixty", { age: 60 }], ["வயசு எழுபத்தி ரெண்டு", { age: 72 }],
  ["நான் மீனவர்", { occupation: "worker" }], ["ஆட்டோ ஓட்டுறேன்", { occupation: "worker" }], ["रिक्शा चलाता हूँ", { occupation: "worker" }], ["i drive an auto", { occupation: "worker" }], ["மாடு வளர்க்கிறேன்", { occupation: "farmer" }],
  ["நாங்க எஸ்சி", { community: "SC" }], ["हम एससी हैं", { community: "SC" }], ["நான் ஒரு பெண்", { gender: "female", girlChild: undefined }], ["மூத்த குடிமகன்", { elderly: true }],
  ["தப்பு, ரெண்டு ஏக்கர் இல்ல மூணு ஏக்கர்", { landAcres: 3 }], ["ரெண்டு பசங்க இல்ல மூணு பசங்க, வயசு அம்பது", { age: 50 }], ["அறுபது வயசு, நிலம் இல்ல, ரெண்டு பசங்க", { age: 60, landAcres: 0 }],
];
for (const [s, want] of more) {
  const p = parseProfile(s) as Record<string, unknown>;
  for (const [k, v] of Object.entries(want)) assert.equal(p[k], v, `${k} in "${s}": ${JSON.stringify(p)}`);
  passed++;
}
// money asked for, years and phone numbers are not income
for (const s of ["6000 ரூபாய் கிடைக்குமா", "மாசம் 1000 ரூபாய் பென்ஷன் வேணும்", "मुझे 2000 रुपये महीना पेंशन चाहिए", "year 2019 la velai pochu", "my number is 9876543210", "என் பின்கோடு 600001"]) {
  assert.equal(parseProfile(s).incomeAmount, undefined, `no income in "${s}"`); passed++;
}
assert.equal(parseAge("இல்ல, அம்பது இல்ல அறுபது"), 60); assert.equal(parseAge("पचास नहीं साठ"), 60); assert.equal(parseAge("65 not 60"), 65); passed += 3;
assert.equal(parseLand("இல்ல, ரெண்டு இல்ல மூணு"), 3); assert.equal(parseLand("நிலம் இல்ல"), 0); passed += 2;
for (const s of ["வீட்டுல தான் இருக்கேன்", "घर पर", "no job"]) { assert.deepEqual(parseOccupationAnswer(s), { occupation: "other" }, s); passed++; }
assert.equal(parseIncome("रोज़ 300 रुपये"), "low"); assert.equal(parseIncome("மாசம் பத்தாயிரம்"), "low"); passed += 2;
for (const [s, v] of [["ஆமா சாமி", true], ["கண்டிப்பா", true], ["correctu", true], ["हाँ जी", true], ["இல்லீங்க", false], ["nahi ji", false], ["அப்படி இல்ல", false]] as const) { assert.equal(parseYesNo(s), v, s); passed++; }
for (const [s, v] of [["மதுரை", "TN"], ["chennai", "TN"], ["I live in Bangalore", "other"], ["बिहार", "other"]] as const) { assert.equal(parseState(s), v, s); passed++; }
console.log(`keyless: ${passed} passed`);
