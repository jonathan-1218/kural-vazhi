// Per-turn language switching, loanwords, income filler, and opt-in feedback storage.
import assert from "node:assert/strict";
import { matchByName, parseIncome, parseProfile, turnLanguage } from "../src/parser";
import { SCHEMES } from "../src/schemes";
import { mapLoanwords } from "../src/translit";

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k),
};
const fb = await import("../src/feedback");

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed++; console.log("  ok  ", name); };

test("turnLanguage: a Tamil sentence switches an English conversation to Tamil", () => assert.equal(turnLanguage("எனக்கு அறுபது வயசு ஆகுது", "en", false), "ta"));
test("turnLanguage: a Hindi sentence switches to Hindi", () => assert.equal(turnLanguage("मेरी उम्र पचपन साल है", "en", false), "hi"));
test("turnLanguage: an English sentence switches a Tamil conversation under way", () => assert.equal(turnLanguage("I do not understand, please talk to me in English", "ta", true), "en"));
test("turnLanguage: a state name, a number or one loanword never switches once under way", () => {
  for (const t of ["தமிழ்நாடு", "70", "pension", "I am retired", "किसान"]) assert.equal(turnLanguage(t, t === "किसान" ? "en" : "ta", true), undefined, t);
});
test("turnLanguage: an English sentence mentioning PM Kisan stays English", () => assert.equal(turnLanguage("what documents do I need for PM Kisan?", "en", true), undefined));
test("turnLanguage: romanised Hindi keeps Hinglish as it is", () => assert.equal(turnLanguage("mujhe zameen ke liye madad chahiye", "hinglish", true), undefined));
test("loanwords: Tamil-script and romanised words map to the English keyword", () => {
  assert.deepEqual(mapLoanwords(["லேண்ட்", "zameen", "பார்மர்", "कंस्ट्रक्शन", "unknown"]), ["land", "land", "farmer", "construction", "unknown"]);
});
test("loanwords: 'எனக்கு டூ ஏக்கர் லேண்ட் இருக்கு' gives 2 acres and farmer", () => {
  const p = parseProfile("எனக்கு டூ ஏக்கர் லேண்ட் இருக்கு");
  assert.equal(p.landAcres, 2); assert.equal(p.occupation, "farmer");
});
test("income: filler words in a sentence are not an income answer", () => {
  for (const t of ["okay so the thing is", "well I am 45", "good morning sir"]) assert.equal(parseProfile(t).income, undefined, t);
});
test("income: the same words are an answer when income is asked", () => {
  assert.equal(parseIncome("okay"), "medium"); assert.equal(parseIncome("we earn well"), "high"); assert.equal(parseProfile("my income is high").income, "high");
});
test("scheme names: 'PM Kisan' in a Tamil question finds PM-KISAN, not a scheme whose name looks like 'என்ன'", () => {
  const n = matchByName("PM Kisan-க்கு என்ன documents வேணும்?", SCHEMES.map((x) => [x.name.en, x.name.ta, x.name.hi]));
  assert.equal(n && SCHEMES[n - 1].id, "pm-kisan");
});
test("feedback: nothing is stored without consent", () => {
  assert.equal(fb.addFeedback(true, "nice", "en"), false); assert.equal(fb.listFeedback().length, 0);
});
test("feedback: with consent it is stored, phone numbers are masked, notes are capped", () => {
  fb.setConsent(true);
  assert.ok(fb.addFeedback(false, "call me on 98765 43210 " + "x".repeat(600), "ta"));
  const [f] = fb.listFeedback();
  assert.equal(f.useful, false); assert.equal(f.lang, "ta");
  assert.ok(!/98765/.test(f.note)); assert.ok(f.note.length <= 500);
});
test("feedback: export is JSON with the entries and no profile", () => {
  const j = JSON.parse(fb.exportJson());
  assert.equal(j.app, "kural-vazhi"); assert.equal(j.feedback.length, 1); assert.deepEqual(Object.keys(j.feedback[0]).sort(), ["at", "lang", "note", "useful"]);
});
test("feedback: withdrawing consent deletes everything", () => {
  fb.setConsent(false);
  assert.equal(fb.hasConsent(), false); assert.equal(fb.listFeedback().length, 0);
});

console.log(`${passed} language and feedback tests passed`);

{ // Hindi in Latin letters spelled "hei": the name is Ramkumar, the language stays Hindi
  const { parseNameAnswer, detectSpokenLanguage } = await import("../src/parser");
  const a = parseNameAnswer("mera nam ramkumar hei");
  if (a?.name !== "ramkumar" || a.switchTo !== "hi") { console.error("FAIL hei name", a); process.exitCode = 1; }
  if (detectSpokenLanguage("mera nam ramkumar hei") !== "hi") { console.error("FAIL hei language"); process.exitCode = 1; }
}

{ // voice commands: restart wipes the conversation; repeat and back stay as they were
  const { parseCommand } = await import("../src/parser");
  for (const [t, c] of [["restart", "restart"], ["start over", "restart"], ["शुरू", "restart"], ["repeat", "repeat"], ["back", "back"], ["go back", "back"]] as const)
    if (parseCommand(t) !== c) { console.error("FAIL command", t, parseCommand(t)); process.exitCode = 1; }
}

{ // a student who says so is never asked what work they do
  const { parseProfile } = await import("../src/parser");
  const { nextSlot } = await import("../src/slots");
  for (const t of ["I'm a college student", "நான் கல்லூரி மாணவன்", "मैं कॉलेज का छात्र हूँ", "I'm 19 and studying engineering"]) {
    const p = { name: "Ravi", need: "scholarship", age: 19, ...parseProfile(t) } as import("../src/types").Profile;
    if (nextSlot(p) === "occupation" || p.jobId !== "student") { console.error("FAIL student fills work", t, p); process.exitCode = 1; }
  }
  if (parseProfile("my son is a student").jobId) { console.error("FAIL child student is not the person"); process.exitCode = 1; }
}

// "skip" in the other scripts and next/forward words skip an optional question
import { parseSkip as _ps } from "../src/parser";
for (const s of ["skip", "ஸ்கிப்", "स्किप", "अगला", "அடுத்தது", "next", "aduthu"]) if (!_ps(s)) { console.error("FAIL parseSkip", s); process.exitCode = 1; }
if (_ps("my name is skipper and I am a farmer from Salem")) { console.error("FAIL long sentence read as skip"); process.exitCode = 1; }

import { parseYesNo as _yn } from "../src/parser";
for (const s of ["yea", "yeah", "yep", "yup", "ya", "yah", "yeh", "mhm", "alright", "yeahh", "Yea."]) if (_yn(s) !== true) { console.error("FAIL yes:", s); process.exitCode = 1; }
for (const s of ["nope", "nah", "no", "nah nope"]) if (_yn(s) !== false) { console.error("FAIL no:", s); process.exitCode = 1; }

// every scheme has an https link to apply or read more, and the sheet carries it
import { SCHEMES as _S } from "../src/schemes";
import { combine as _combine } from "../src/sheet";
for (const s of _S) if (!/^https:\/\//.test(s.portal)) { console.error("FAIL portal link", s.id, s.portal); process.exitCode = 1; }
{ const c = _combine([_S[0]], {}, "en", { still: "", src: "", fees: "", checked: "", unverified: "", shield: "" });
  if (c.links[0]?.url !== _S[0].portal) { console.error("FAIL sheet link"); process.exitCode = 1; } }

// gender answers, including common mishearings, only for the gender question
import { parseGenderWord as _g } from "../src/parser";
for (const [s, want] of [["male", "male"], ["Mail.", "male"], ["மேல்", "male"], ["ஆண்", "male"], ["पुरुष", "male"], ["female", "female"], ["Femail", "female"], ["பெண்", "female"], ["फीमेल", "female"], ["transgender", "transgender"], ["திருநங்கை", "transgender"]] as const)
  if (_g(s) !== want) { console.error("FAIL gender", s, _g(s)); process.exitCode = 1; }
if (_g("I don't know") !== undefined) { console.error("FAIL gender: unrelated text"); process.exitCode = 1; }
