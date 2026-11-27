import assert from "node:assert/strict";
import {
  cleanDistrict, cleanName, detectLanguage, detectSpokenLanguage, parseAge, parseChoice, parseCommand, parseDigits,
  parseIncome, parseLand, parseNumber, parseOccupationAnswer, parseProfile, parseYesNo,
} from "../src/parser";
import { matchSchemes } from "../src/matcher";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log("  ok  ", name);
  } catch (e) {
    console.error("  FAIL", name);
    throw e;
  }
}

// The demo sentence from the pitch: one sentence fills the whole profile.
test("demo sentence (Tamil) fills farmer, land, class, daughter, low income", () => {
  const p = parseProfile("எனக்கு 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி");
  assert.equal(p.occupation, "farmer");
  assert.equal(p.landAcres, 2);
  assert.equal(p.studentChild, true);
  assert.equal(p.childClass, 10);
  assert.equal(p.girlChild, true);
  assert.equal(p.income, "low");
});

test("number words in Tamil, Hindi and English acres", () => {
  assert.equal(parseProfile("இரண்டு ஏக்கர் நிலம்").landAcres, 2);
  assert.equal(parseProfile("मेरे पास तीन एकड़ खेत है").landAcres, 3);
  assert.equal(parseProfile("I have five acres of land").landAcres, 5);
  assert.equal(parseProfile("2.5 acres").landAcres, 2.5);
});

test("Hindi sentence", () => {
  const p = parseProfile("मैं किसान हूँ, दो एकड़ ज़मीन है, बेटी 10वीं में पढ़ती है, आमदनी कम है");
  assert.equal(p.occupation, "farmer");
  assert.equal(p.landAcres, 2);
  assert.equal(p.girlChild, true);
  assert.equal(p.studentChild, true);
  assert.equal(p.income, "low");
});

test("English sentence", () => {
  const p = parseProfile("I am a widow, 62 years old, my income is low");
  assert.equal(p.widow, true);
  assert.equal(p.age, 62);
  assert.equal(p.income, "low");
});

test("age answers", () => {
  assert.equal(parseAge("50"), 50);
  assert.equal(parseAge("அம்பது"), 50);
  assert.equal(parseAge("அறுபத்தி ஐந்து"), 65);
  assert.equal(parseAge("sixty five"), 65);
  assert.equal(parseAge("मेरी उम्र 70 साल है"), 70);
  assert.equal(parseAge("பாத்து வயது"), undefined);
  assert.equal(parseAge("200"), undefined);
});

test("land answers including none", () => {
  assert.equal(parseLand("3"), 3);
  assert.equal(parseLand("இரண்டு ஏக்கர்"), 2);
  assert.equal(parseLand("no land"), 0);
});

test("income answers", () => {
  assert.equal(parseIncome("குறைவு"), "low");
  assert.equal(parseIncome("நடுத்தரம்"), "medium");
  assert.equal(parseIncome("आमदनी कम है"), "low");
  assert.equal(parseIncome("मेरी कमाई ठीक है"), "medium");
  assert.equal(parseIncome("hello"), undefined);
});

test("yes / no in three languages", () => {
  assert.equal(parseYesNo("ஆமா"), true);
  assert.equal(parseYesNo("சரி"), true);
  assert.equal(parseYesNo("இல்லை"), false);
  assert.equal(parseYesNo("हाँ"), true);
  assert.equal(parseYesNo("नहीं"), false);
  assert.equal(parseYesNo("yes"), true);
  assert.equal(parseYesNo("no"), false);
  assert.equal(parseYesNo("banana"), undefined);
});

test("commands only match short utterances", () => {
  assert.equal(parseCommand("repeat"), "repeat");
  assert.equal(parseCommand("மீண்டும்"), "repeat");
  assert.equal(parseCommand("go back"), "back");
  assert.equal(parseCommand("stop"), "stop");
  assert.equal(parseCommand("I have two acres and I will ask again later in the day"), undefined);
});

test("language names", () => {
  assert.equal(detectLanguage("தமிழ்"), "ta");
  assert.equal(detectLanguage("Hindi"), "hi");
  assert.equal(detectLanguage("hinglish"), "hinglish");
  assert.equal(detectLanguage("తెలుగు"), "te");
  assert.equal(detectLanguage("I have two acres"), undefined);
});

test("occupation answers and buttons", () => {
  assert.equal(parseOccupationAnswer("farmer")?.occupation, "farmer");
  assert.equal(parseOccupationAnswer("worker")?.occupation, "worker");
  assert.equal(parseOccupationAnswer("elderly")?.elderly, true);
  assert.equal(parseOccupationAnswer("widow")?.widow, true);
  assert.equal(parseOccupationAnswer("school student")?.studentChild, true);
  assert.equal(parseOccupationAnswer("other")?.occupation, "other");
  assert.equal(parseOccupationAnswer("xyz"), undefined);
});

test("choice and digits", () => {
  assert.equal(parseChoice("2", 3), 2);
  assert.equal(parseChoice("second", 3), 2);
  assert.equal(parseChoice("மூன்று", 3), 3);
  assert.equal(parseChoice("5", 3), undefined);
  assert.equal(parseDigits("9 8 7 6 5 4 3 2 1 0"), "9876543210");
  assert.equal(parseDigits("nine eight seven six five four three two one zero"), "9876543210");
  assert.equal(parseNumber("sixty five"), 65);
});

test("free text cleaning", () => {
  assert.equal(cleanName("my name is Murugan"), "Murugan");
  assert.equal(cleanName("என் பெயர் முருகன்"), "முருகன்");
  assert.equal(cleanName("12345"), undefined);
  assert.equal(cleanDistrict("Madurai district"), "Madurai");
  assert.equal(cleanDistrict("மதுரை மாவட்டம்"), "மதுரை");
});

test("matcher: demo farmer sees PM-KISAN first, scholarship and health cover included", () => {
  const ids = matchSchemes({ occupation: "farmer", landAcres: 2, income: "low", studentChild: true, girlChild: true, childClass: 10 }).map((s) => s.id);
  assert.equal(ids[0], "pm-kisan");
  assert.ok(ids.includes("scholarship"));
  assert.ok(ids.includes("health-cover"));
  assert.ok(ids.includes("girl-child-savings"));
});

test("matcher: no match returns an empty list, never invents a scheme", () => {
  assert.deepEqual(matchSchemes({ occupation: "other", income: "high", age: 30 }), []);
});

test("matcher: elderly low-income gets old age pension", () => {
  const ids = matchSchemes({ age: 70, income: "low" }).map((s) => s.id);
  assert.ok(ids.includes("old-age-pension"));
});

test("casual yes/no: ha, haan ji, theek hai, aamam, illa, na", () => {
  for (const y of ["ha", "haan ji", "हाँ जी", "theek hai", "bilkul", "ஆமாம்", "ஆமா", "seri", "haa"]) assert.equal(parseYesNo(y), true, y);
  for (const n of ["na", "nahi", "नहीं", "illa", "இல்லை", "vendam", "mat"]) assert.equal(parseYesNo(n), false, n);
});

test("spoken language is detected from script and from Roman-letter Hindi/Tamil", () => {
  assert.equal(detectSpokenLanguage("मेरे पास दो एकड़ ज़मीन है"), "hi");
  assert.equal(detectSpokenLanguage("எனக்கு 2 ஏக்கர் நிலம் இருக்கு"), "ta");
  assert.equal(detectSpokenLanguage("mujhe do acre zameen hai"), "hi");
  assert.equal(detectSpokenLanguage("enakku irukku nilam"), "ta");
  assert.equal(detectSpokenLanguage("I am a farmer with two acres"), undefined);
});

test("spoken Tamil numbers: fused tens, teens, halves, colloquial units", () => {
  const cases: Array<[string, number]> = [
    ["அம்பத்தஞ்சு", 55], ["நாப்பத்தெட்டு", 48], ["முப்பத்தாறு", 36], ["அறுபத்தேழு", 67], ["இருபத்தொன்னு", 21],
    ["முப்பத்திரண்டு", 32], ["எழுபத்தைந்து", 75], ["அம்பத்தி மூணு", 53], ["பதினஞ்சு", 15], ["நூறு", 100],
    ["ஒன்னு", 1], ["ரெண்டு", 2], ["ஒம்போது", 9], ["அம்பது", 50], ["நாப்பது", 40],
  ];
  for (const [w, n] of cases) assert.equal(parseNumber(w), n, w);
  assert.equal(parseLand("ரெண்டரை ஏக்கர்"), 2.5);
  assert.equal(parseLand("அரை ஏக்கர்"), 0.5);
  assert.equal(parseAge("எனக்கு அம்பத்தஞ்சு வயசு"), 55);
  assert.equal(parseAge("அறுபது"), 60);
  assert.equal(parseIncome("வருமானம் ரொம்ப கொஞ்சம்தான்"), "low");
});

test("Hindi, Roman Hindi and English numbers and halves", () => {
  for (const [w, n] of [["पचपन", 55], ["पैंसठ", 65], ["सैंतालीस", 47], ["उनहत्तर", 69], ["निन्यानवे", 99], ["pachpan", 55], ["bayalis", 42],
    ["fifteen", 15], ["nineteen", 19], ["sixty five", 65], ["सौ", 100]] as Array<[string, number]>) assert.equal(parseNumber(w), n, w);
  assert.equal(parseLand("डेढ़ एकड़"), 1.5);
  assert.equal(parseLand("ढाई एकड़ ज़मीन"), 2.5);
  assert.equal(parseLand("half acre"), 0.5);
  assert.equal(parseAge("मेरी उम्र पचपन साल है"), 55);
  assert.equal(parseAge("I am sixty two years old"), 62);
  assert.equal(parseProfile("main kheti karta hoon do acre zameen hai").occupation, "farmer");
  assert.equal(parseProfile("I do daily wage construction work").occupation, "worker");
});

test("language named inside a sentence, and 'what?' means repeat", () => {
  assert.equal(detectLanguage("I need to fill a form in Tamil"), "ta");
  assert.equal(detectLanguage("please speak in Hindi"), "hi");
  assert.equal(detectLanguage("I am a farmer with two acres in Tamil Nadu"), undefined); // facts win
  for (const w of ["என்ன", "என்னது", "what", "क्या", "kya", "sorry", "புரியல"]) assert.equal(parseCommand(w), "repeat", w);
});

console.log(`\n${passed} tests passed`);
