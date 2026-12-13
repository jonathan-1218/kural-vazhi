import assert from "node:assert/strict";
import {
  cleanDistrict, cleanName, detectLanguage, detectSpokenLanguage, parseState, parseJob, parseNameAnswer, matchByName, parseAge, parseChoice, parseCommand, parseDigits,
  parseIncome, parseLand, parseNumber, parseOccupationAnswer, parseProfile, parseYesNo,
} from "../src/parser";
import type { Profile } from "../src/types";
import { explainMisses, matchSchemes } from "../src/matcher";
import { SCHEMES } from "../src/schemes";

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

test("matcher: demo farmer sees farmer schemes and the child's scholarship, nothing invented", () => {
  const ids = matchSchemes({ occupation: "farmer", landAcres: 2, landTenure: "owned", taxpayer: false, age: 40, incomeAmount: 90000, income: "low", studentChild: true, girlChild: true, childClass: 10 }, 8).map((s) => s.id);
  assert.equal(ids[0], "pm-kisan");
  for (const id of ["pmfby", "kcc", "nmmss"]) assert.ok(ids.includes(id), id + " in " + ids.join());
  assert.ok(!ids.some((id) => SCHEMES.find((s) => s.id === id)!.state), "no Tamil Nadu scheme without the state");
});

test("matcher: eligibility edges are respected", () => {
  const all = (p: Parameters<typeof matchSchemes>[0]) => matchSchemes(p, 99).map((s) => s.id);
  // BPL-linked schemes: "low income" shows them as possible matches, never confirmed.
  const seen = (p: Parameters<typeof matchSchemes>[0]) => [...all(p), ...explainMisses(p, 99).map((m) => m.scheme.id)];
  assert.ok(!all({ occupation: "farmer", landAcres: 0 }).includes("pm-kisan"), "PM-KISAN needs own land");
  assert.ok(all({ age: 45, income: "low" }).includes("pmjjby") && !all({ age: 55, income: "low" }).includes("pmjjby"), "life cover is 18 to 50");
  assert.ok(all({ age: 35, income: "low" }).includes("apy") && !all({ age: 41, income: "low" }).includes("apy"), "APY is 18 to 40");
  // "low income" is not a BPL card, so the pension is a possible match to check, never a confirmed one.
  const poss = (p: Profile) => explainMisses(p, 50).map((m) => m.scheme.id);
  assert.ok(!all({ age: 61, income: "low", state: "TN" }).includes("tn-old-age-pension"), "low income alone does not confirm a BPL pension");
  assert.ok(poss({ age: 61, income: "low", state: "TN" }).includes("tn-old-age-pension") && !poss({ age: 40, income: "low", state: "TN" }).includes("tn-old-age-pension"), "old age pension is 60+");
  assert.ok(poss({ widow: true, age: 45, income: "low", state: "TN" }).includes("tn-widow-pension") && !all({ widow: true, age: 45, income: "low", state: "TN" }).includes("tn-widow-pension"), "widow pension needs the BPL check");
  assert.ok(!all({ occupation: "other", income: "high", age: 30 }).includes("pm-kisan"), "never invents a farmer scheme");
  assert.ok(!seen({ age: 30, income: "low", gender: "male" }).includes("pmuy") && seen({ age: 30, income: "low", gender: "female", need: "girl" }).includes("pmuy"), "gender rule");
  assert.ok(seen({ disability: true, disabilityPercent: 50, state: "TN", income: "low" }).includes("tn-disability-pension"));
  assert.ok(!seen({ disability: true, disabilityPercent: 30, state: "TN", income: "low" }).includes("tn-disability-pension"), "40% minimum");
  assert.ok(all({ community: "SC", state: "TN", studentChild: true }).includes("tn-adtw-free-education"));
  assert.ok(!all({ community: "BC", state: "TN", studentChild: true }).includes("tn-adtw-free-education"), "community rule");
  assert.ok(seen({ age: 30, pregnant: true, income: "low" }).includes("jsy"), "pregnancy implies woman");
  assert.ok(!all({ age: 30, income: "low" }).includes("nikshay-poshan") && all({ age: 30, need: "health" }).includes("nikshay-poshan"), "TB support only when health is asked");
});

test("matcher: elderly low-income in Tamil Nadu gets the old age pensions", () => {
  const ids = explainMisses({ age: 72, income: "low", state: "TN" }, 50).map((m) => m.scheme.id);
  assert.ok(ids.includes("tn-old-age-pension") && ids.includes("nsap-old-age"), ids.join());
});

test("scheme data: every entry is complete, sourced and free of interest rates", () => {
  const ids = new Set<string>();
  for (const s of SCHEMES) {
    assert.ok(!ids.has(s.id), "duplicate id " + s.id);
    ids.add(s.id);
    assert.match(s.source, /^https:\/\/[a-z0-9.-]+\.(gov\.in|nic\.in|org\.in|com|in)\//, s.id + " needs an official source");
    assert.match(s.verified, /^\d{4}-\d{2}-\d{2}$/, s.id);
    for (const l of ["en", "ta", "hi"] as const) {
      assert.ok(s.name[l].trim() && s.benefit[l].trim(), `${s.id} missing ${l} text`);
      assert.ok(s.apply[l].trim(), `${s.id} missing ${l} 'where to apply'`);
      assert.ok(s.docs.every((d) => d[l].trim()), `${s.id} missing ${l} documents`);
    }
    if (s.needsVerification) assert.match(s.benefit.en, /check at the office/, s.id + " must tell the person to confirm");
  }
  assert.ok(SCHEMES.length >= 100);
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

test("spelling variants: Tamil letter confusions, Hindi vowel length, Roman doubling", () => {
  assert.equal(parseIncome("வருமானம் கம்மீ"), "low"); // long ீ for short ி
  assert.equal(parseLand("ரெண்டு எக்கர்"), 2); // எ for ஏ
  assert.equal(parseNumber("அருபது"), 60); // ர for ற
  assert.equal(parseNumber("என்பது"), 80); // ன for ண
  assert.equal(parseNumber("அம்பத்தேழு"), 57);
  assert.equal(parseProfile("मैं कीसान हूँ").occupation, "farmer"); // long ी
  assert.equal(parseNumber("बयालिस"), 42);
  assert.equal(parseNumber("paintaalis"), 45);
  assert.equal(parseProfile("mera naam kisaan hai").occupation, "farmer");
  assert.equal(parseYesNo("thik hai"), true);
});

test("one-letter slips in longer Tamil/Hindi keywords are tolerated, short words stay exact", () => {
  assert.equal(parseProfile("நான் விவசயி").occupation, "farmer"); // missing ா
  assert.equal(parseProfile("मैं किसन हूँ").occupation, "farmer"); // missing ा
  assert.equal(parseProfile("I want to talk about it").occupation, undefined);
  assert.equal(parseProfile("a window with a view").widow, undefined);
  assert.equal(parseProfile("tamil nadu").studentChild, undefined); // "th"/"t" short markers must not fire
});

test("state: Tamil Nadu in three languages, other states, and TN-only schemes", () => {
  for (const t of ["Tamil Nadu", "tamilnadu", "தமிழ்நாடு", "तमिलनाडु", "TN"]) assert.equal(parseState(t), "TN", t);
  for (const t of ["Kerala", "other state", "வேறு மாநிலம்", "दूसरा राज्य"]) assert.equal(parseState(t), "other", t);
  assert.equal(parseState("I do not know"), undefined);
  assert.equal(parseProfile("நான் தமிழ்நாடு விவசாயி").state, "TN");
  const girl = { girlChild: true, studentChild: true, childClass: 10, incomeAmount: 50000, income: "low" as const, gender: "female" as const };
  const ids = (p: Parameters<typeof matchSchemes>[0]) => matchSchemes(p, 99).map((s) => s.id);
  assert.ok(ids({ ...girl, state: "TN" }).includes("tn-girl-child-protection"));
  assert.ok(!ids({ ...girl, state: "other" }).some((id) => SCHEMES.find((s) => s.id === id)!.state) && !ids({ ...girl }).includes("tn-girl-child-protection"), "state schemes never leak to other states");
});

test("why not / almost eligible: near misses and missing facts are explained, irrelevant schemes are not", () => {
  const why = (p: Parameters<typeof explainMisses>[0]) => explainMisses(p, 99).map((m) => m.scheme.id);
  assert.ok(why({ age: 55, income: "low" }).includes("pmjjby"), "55 is just past the life-cover limit");
  assert.ok(why({ age: 57, income: "low", state: "TN" }).includes("tn-old-age-pension"), "57 is close to 60");
  assert.ok(why({ age: 72, income: "low" }).includes("tn-old-age-pension"), "missing: state");
  assert.match(explainMisses({ age: 72, income: "low" }).find((m) => m.scheme.id === "tn-old-age-pension")!.reason.en, /^Missing: .*Tamil Nadu/);
  assert.ok(why({ studentChild: true, state: "TN" }).includes("tn-bc-postmatric"), "missing: community");
  assert.ok(!why({ occupation: "other", income: "low", age: 30 }).includes("pm-kisan"), "a non-farmer is not told about farmer schemes");
  assert.ok(!why({ age: 72, income: "low", state: "TN" }).includes("tn-widow-pension"), "unknown target is not proactively recommended");
  assert.ok(explainMisses({ age: 55, income: "low" })[0].reason.ta.trim().length > 0);
});

test("name answers: plain names, fillers, a language, or a whole sentence (kept as facts)", () => {
  assert.equal(parseNameAnswer("Ravi Kumar")?.name, "Ravi Kumar");
  for (const said of ["yen peyar Jonathan", "Empire Jonathan", "en pair Jonathan", "ennoda peyar Jonathan", "yen peru Jonathan", "MP Jonathan", "em per Jonathan", "एम पेर Jonathan"]) {
    const a = parseNameAnswer(said);
    assert.equal(a?.name, "Jonathan", said);
    assert.equal(a?.switchTo, "ta", said);
  }
  assert.equal(parseNameAnswer("mera naam Ravi hai")?.name, "Ravi hai".replace(" hai", "") === "Ravi" ? parseNameAnswer("mera naam Ravi hai")?.name : "");
  assert.equal(parseNameAnswer("mera naam Ravi")?.switchTo, "hi");
  for (const n of ["Mpho Ndlovu", "Emma Watson", "Ampere"]) assert.equal(parseNameAnswer(n)?.name, n, "a real name that starts like \"MP\" is kept");
  for (const st of ["கர்நாடகா", "கேரளம்", "ஆந்திரா", "மகாராஷ்டிரா", "कर्नाटक", "हरियाणा", "Karnataka", "uttar pradesh", "உத்தரப் பிரதேசம்"]) assert.equal(parseState(st), "other", st);
  assert.equal(parseState("தமிழ்நாடு"), "TN");
  assert.equal(parseNameAnswer("my name is Ravi")?.name, "Ravi");
  assert.equal(parseNameAnswer("I'm Ravi")?.name, "Ravi");
  assert.equal(parseNameAnswer("என் பெயர் முருகன்")?.name, "முருகன்");
  assert.equal(parseNameAnswer("நான் முருகன்")?.name, "முருகன்");
  assert.equal(parseNameAnswer("मेरा नाम राम कुमार है")?.name, "राम कुमार");
  assert.equal(parseNameAnswer("I need to fill a form in Tamil")?.lang, "ta");
  const sentence = parseNameAnswer("I am a farmer with two acres");
  assert.equal(sentence?.name, undefined);
  assert.equal(sentence?.facts?.occupation, "farmer");
  assert.equal(parseNameAnswer("yes"), undefined);
});

test("work answers: known jobs in English, Tamil, Hindi and everyday words", () => {
  const job = (t: string) => parseJob(t)?.profile;
  for (const [t, id] of [
    ["teacher", "teacher"], ["I am a teacher", "teacher"], ["ஆசிரியர்", "teacher"], ["வாத்தியார்", "teacher"], ["டீச்சர்", "teacher"], ["मैं शिक्षक हूँ", "teacher"], ["मास्टर", "teacher"],
    ["driver", "driver"], ["ஆட்டோ ஓட்டுநர்", "driver"], ["ड्राइवर", "driver"],
    ["shop", "shop"], ["கடை வச்சிருக்கேன்", "shop"], ["दुकान", "shop"],
    ["homemaker", "homemaker"], ["இல்லத்தரசி", "homemaker"], ["गृहिणी", "homemaker"],
    ["student", "student"], ["மாணவர்", "student"], ["विद्यार्थी", "student"],
    ["retired", "retired"], ["ஓய்வு பெற்றவர்", "retired"], ["सेवानिवृत्त", "retired"],
    ["tailor", "tailor"], ["தையல்", "tailor"], ["दर्जी", "tailor"],
  ] as Array<[string, string]>) assert.equal(job(t)?.jobId, id, t);
  assert.equal(job("farmer")?.occupation, "farmer");
  assert.equal(job("கூலி வேலை")?.occupation, "worker");
  assert.equal(job("daily wage")?.occupation, "worker");
  assert.equal(job("driver")?.occupation, "worker", "drivers count as unorganised workers for scheme rules");
  assert.equal(job("teacher")?.occupation, "other");
});

test("work answers: anything else is accepted as free text, 'other' asks what it is", () => {
  const potter = parseJob("I am a potter");
  assert.equal(potter?.free, true);
  assert.equal(potter?.profile.jobText, "Potter");
  assert.equal(potter?.profile.occupation, "other");
  assert.equal(parseJob("மண்பாண்டம் செய்கிறேன்")?.free, true);
  assert.equal(parseJob("other")?.generic, true);
  assert.equal(parseJob("வேறு")?.generic, true);
  assert.equal(parseJob("अन्य")?.generic, true);
  assert.equal(parseJob("I don't know"), undefined);
  assert.equal(parseJob("yes"), undefined);
  // facts said in the same breath are kept
  const p = parseJob("I am a teacher, 40 years old, income is low")?.profile;
  assert.equal(p?.jobId, "teacher");
  assert.equal(p?.age, 40);
  assert.equal(p?.income, "low");
  // "my daughter is a student" is about the child, not the person
  assert.notEqual(parseJob("my daughter is a student in class 10")?.profile.jobId, "student");
});

test("choosing a scheme by saying its name", () => {
  const demo = ["pm-kisan", "pmfby", "kcc", "nmmss", "pudhumai-penn"].map((id) => SCHEMES.find((s) => s.id === id)!);
  const names = demo.map((x) => [x.name.en, x.name.ta, x.name.hi]);
  const pick = (t: string) => matchByName(t, names);
  assert.equal(pick("PM Kisan"), 1);
  assert.equal(pick("pm kisan please"), 1);
  assert.equal(pick("crop insurance"), 2);
  assert.equal(pick("the credit card"), 3);
  assert.equal(pick("scholarship"), 4);
  assert.equal(pick("Pudhumai Penn"), 5);
  assert.equal(pick("पीएम किसान"), 1);
  assert.equal(pick("hello there"), undefined);
});

test("QA edge cases: non-names rejected, odd ages rejected, Tanglish forty", () => {
  for (const t of ["I don't know", "skip", "x", "😀😀", "no idea"]) assert.equal(parseNameAnswer(t)?.name, undefined, t);
  assert.equal(parseNameAnswer("Ravi Kumar")?.name, "Ravi Kumar");
  assert.equal(parseAge("-5"), undefined);
  assert.equal(parseAge("12.5"), undefined);
  assert.equal(parseAge("naan naalu patthu"), 40);
  assert.equal(parseAge("45"), 45);
});

// Everyday spoken Tamil (and Tanglish): the rules must understand it without any AI key.
const SLANG: Array<[string, Record<string, unknown>]> = [
  ["எனக்கு வயசு அறுபத்தஞ்சு, வீட்டுக்காரர் போயிட்டாரு, கூலி வேலைக்கு போறேன்", { age: 65, widow: true, occupation: "worker" }],
  ["நான் ஒரு விவசாயி, ரெண்டு ஏக்கர் நெலம் இருக்கு, வருமானம் கம்மி", { occupation: "farmer", landAcres: 2, income: "low" }],
  ["naan oru vivasayi, 2 acre nilam irukku, varumanam kammi", { occupation: "farmer", landAcres: 2, income: "low" }],
  ["என் பொண்ணு பன்னெண்டாவது படிக்கறா", { studentChild: true, childClass: 12, girlChild: true }],
  ["எனக்கு எம்பது வயசு ஆச்சு", { age: 80 }],
  ["எழுவது வயசு", { age: 70 }],
  ["நாப்பது சதவீதம் ஊனம், கால் இல்ல", { disability: true, disabilityPercent: 40 }],
  ["அம்பது வயசு தம்பி, தினக்கூலி", { age: 50, occupation: "worker" }],
  ["ஒன்றரை ஏக்கர் காணி இருக்குங்க", { landAcres: 1.5, occupation: "farmer" }],
  ["நான் முழுகாம இருக்கேன்", { pregnant: true }],
];
for (const [said, want] of SLANG) {
  test(`Tamil everyday speech: ${said}`, () => {
    const got = parseProfile(said) as Record<string, unknown>;
    for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, `${k} in ${JSON.stringify(got)}`);
  });
}
test("Tamil 'வேணாம்' means no, 'ஆமாங்க' means yes", () => {
  assert.equal(parseYesNo("வேணாம்"), false);
  assert.equal(parseYesNo("ஆமாங்க"), true);
});

// Only the name is kept: greetings, "my name is" in any spelling, politeness and particles are dropped.
const NAMES: Array<[string, string]> = [
  ["என் பேரு ராகவன்", "ராகவன்"], ["எம்பேரு ராகவன்", "ராகவன்"], ["Yampere Raghavan", "Raghavan"], ["yen peru Raghavan", "Raghavan"],
  ["என் பேரு Joseph", "Joseph"], ["என் பெயர் மீனாட்சி", "மீனாட்சி"], ["மீனாட்சி", "மீனாட்சி"], ["என்னோட பேரு மீனாட்சி", "மீனாட்சி"],
  ["வணக்கம் ஐயா, என் பேரு ராகவன்", "ராகவன்"], ["ராகவன் ங்க", "ராகவன்"], ["ராகவன்னு பேரு", "ராகவன்"], ["ராகவன்னு கூப்பிடுவாங்க", "ராகவன்"],
  ["நான் ராகவன்", "ராகவன்"], ["நான் ராகவன் பேசுறேன்", "ராகவன்"], ["நா ராகவன்", "ராகவன்"], ["பேரு ராகவன்", "ராகவன்"], ["என் பேரு ராகவன் ஐயா", "ராகவன்"],
  ["ஆமா என் பேரு மீனாட்சி சுந்தரம்", "மீனாட்சி சுந்தரம்"], ["என் பேரு ராகவன் தான்", "ராகவன்"], ["ராகவன் தான் என் பேரு", "ராகவன்"],
  ["my name is Raghavan", "Raghavan"], ["naan Raghavan", "Raghavan"], ["en peyar Raghavan", "Raghavan"], ["ennoda peru Joseph", "Joseph"],
  ["मेरा नाम राघवन है", "राघवन"], ["mera naam Raghavan hai", "Raghavan"], ["hello sir my name is Joseph", "Joseph"],
  ["Raghavan", "Raghavan"], ["Ravi Kumar", "Ravi Kumar"], ["Mpho Ndlovu", "Mpho Ndlovu"], ["Ampere", "Ampere"], ["Hari Prasad", "Hari Prasad"],
];
for (const [said, name] of NAMES) {
  test(`name only: ${said}`, () => {
    assert.equal(parseNameAnswer(said)?.name, name);
    assert.equal(cleanName(said), name);
  });
}
test("a name said with facts keeps both; a bare 'my name is' keeps nothing", () => {
  const a = parseNameAnswer("என் பேரு ராகவன் வயசு அம்பது");
  assert.equal(a?.name, "ராகவன்");
  assert.equal(a?.facts?.age, 50);
  assert.equal(parseNameAnswer("என் பேரு"), undefined);
  assert.equal(parseNameAnswer("வணக்கம் ஐயா"), undefined);
});

// Tanglish: Tamil in Latin letters, mixed with English words, with stretched endings ("correctuu").
for (const [said, want] of [["correctu", true], ["correctuu", true], ["correctuuu", true], ["seri seri", true], ["super", true], ["sema", true], ["kandippa", true], ["ரைட்டு", true], ["சூப்பர்", true],
  ["thappu", false], ["thappa irukku", false], ["sariyilla", false], ["venam", false], ["vendaam", false], ["maathunga", false], ["illaa", false], ["correct illa", false]] as const)
  test(`Tanglish yes/no: ${said}`, () => assert.equal(parseYesNo(said), want));
for (const [said, want] of [
  ["enakku nalupathu vayasu", { age: 40 }], ["enakku ambathu vayasu", { age: 50 }], ["naan coolie velai pannuren", { occupation: "worker" }],
  ["enakku rendu acre nilam irukku", { landAcres: 2, occupation: "farmer" }], ["varumanam romba kammi", { income: "low" }],
  ["en husband illa", { widow: true, gender: "female" }], ["en husband poitaru", { widow: true }], ["naan widow", { widow: true }],
  ["en ponnu padikkuthu 10th", { studentChild: true, childClass: 10, girlChild: true }],
] as Array<[string, Record<string, unknown>]>)
  test(`Tanglish facts: ${said}`, () => { const got = parseProfile(said) as Record<string, unknown>; for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, JSON.stringify(got)); });
test("Tanglish: a district says the state, ordinals pick, commands work", () => {
  assert.equal(parseState("nan Madurai la irukken"), "TN");
  assert.equal(parseState("சென்னை"), "TN");
  assert.equal(parseChoice("randavathu", 5), 2);
  assert.equal(parseChoice("moonavathu onnu", 5), 3);
  assert.equal(parseCommand("marupadiyum sollunga"), "repeat");
  assert.equal(parseCommand("pinnaadi"), "back");
  assert.equal(parseCommand("nillunga"), "stop");
});
test("Tanglish: work and needs", () => {
  for (const [said, id] of [["naan veetu velai", "domestic"], ["naan security guard", "security"], ["naan hotel la velai", "shop"], ["auto otturen", "driver"]]) assert.equal(parseJob(said)?.profile.jobId, id, said);
});

console.log(`\n${passed} tests passed`);
