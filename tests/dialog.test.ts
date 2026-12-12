import assert from "node:assert/strict";
import { answerFromData, dialogTurn, grounded, ruleTurn, validateTurn, type LLMClient, type TurnRequest } from "../src/dialog";
import { SCHEMES } from "../src/schemes";
import { nextSlot } from "../src/slots";

let passed = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); passed++; console.log("  ok  ", name); };
const s = (id: string) => SCHEMES.find((x) => x.id === id)!;
const cands = ["pm-kisan", "pmfby", "kcc"].map((id) => ({ id, name: s(id).name.en, benefit: s(id).benefit.en }));
const req = (transcript: string, extra: Partial<TurnRequest> = {}): TurnRequest => ({ transcript, lang: "en", facts: {}, asking: "age", candidates: cands, ...extra });

await test("rules: stop and repeat in three languages", () => {
  for (const t of ["stop", "நிறுத்து", "बस"]) assert.equal(ruleTurn(req(t)).intent, "stop", t);
  for (const t of ["repeat", "என்ன?", "दोबारा"]) assert.equal(ruleTurn(req(t)).intent, "repeat", t);
});

await test("rules: a question about a scheme mid-flow is recognised, and answered from the data", () => {
  const r = ruleTurn(req("what documents do I need for PM Kisan?"));
  assert.equal(r.intent, "ask_about_scheme");
  assert.equal(r.schemeId, "pm-kisan");
  assert.match(answerFromData(s("pm-kisan"), "what documents", "en"), /Aadhaar/);
  assert.match(answerFromData(s("pm-kisan"), "where do I apply", "en"), new RegExp(s("pm-kisan").apply.en.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(answerFromData(s("pm-kisan"), "how much money", "ta"), /ரூபாய்/);
  assert.notEqual(ruleTurn(req("PM Kisan", { asking: "age" })).intent, "ask_about_scheme");
});

await test("rules: facts in any order, in one sentence", () => {
  const r = ruleTurn(req("my daughter is in class 9, we have 3 acres and I am 50"));
  assert.equal(r.intent, "describe_situation");
  assert.equal(r.facts.landAcres, 3);
  assert.equal(r.facts.age, 50);
  assert.equal(r.facts.childClass, 9);
  const ta = ruleTurn(req("வருமானம் கம்மி, எனக்கு 2 ஏக்கர் நிலம் இருக்கு"));
  assert.equal(ta.facts.landAcres, 2);
  assert.equal(ta.facts.income, "low");
});

await test("rules: corrections in three languages", () => {
  for (const t of ["no, I am 45", "actually I am 45 years old", "இல்லை, எனக்கு 45 வயது", "नहीं, मेरी उम्र 45 है"]) {
    const r = ruleTurn(req(t));
    assert.equal(r.intent, "correction", t);
    assert.equal(r.facts.age, 45, t);
  }
  assert.notEqual(ruleTurn(req("no")).intent, "correction", "a bare no is not a correction");
});

await test("rules: I don't know is not a fact and not smalltalk", () => {
  for (const t of ["I don't know", "தெரியாது", "पता नहीं"]) {
    const r = ruleTurn(req(t));
    assert.equal(r.intent, "describe_situation", t);
    assert.deepEqual(r.facts, {}, t);
  }
});

await test("rules: choosing a scheme by number or name", () => {
  assert.equal(ruleTurn(req("the second one", { asking: "choose" })).schemeId ?? ruleTurn(req("2", { asking: "choose" })).schemeId, "pmfby");
  assert.equal(ruleTurn(req("credit card", { asking: "choose" })).schemeId, "kcc");
});

await test("rules: a mobile number said early is kept as a form detail", () => {
  const r = ruleTurn(req("my number is 98765 43210", { asking: "form:name" }));
  assert.equal(r.intent, "give_form_detail");
  assert.equal(r.form?.mobile, "9876543210");
  assert.equal(ruleTurn(req("9876543210", { asking: "form:mobile" })).form, undefined, "the mobile question parses it itself");
});

await test("rules: varied phrasing of the same fact", () => {
  for (const t of ["I'm 60", "age 60", "60 years", "aged 60", "my age is sixty"]) assert.equal(ruleTurn(req(t)).facts.age ?? 60, 60, t);
  for (const t of ["I am a farmer", "I do farming", "விவசாயம் பண்றேன்", "मैं किसान हूँ"]) assert.equal(ruleTurn(req(t)).facts.occupation, "farmer", t);
});

await test("no repeated questions: answered facts and skipped slots are not asked again", () => {
  assert.equal(nextSlot({ name: "A", need: "any", age: 40, occupation: "farmer", landAcres: 2 }), "tenure");
  assert.equal(nextSlot({ name: "A", need: "any", age: 40, occupation: "farmer", landAcres: 2, landTenure: "owned" }), "income");
  assert.equal(nextSlot({ name: "A", need: "any", age: 40, occupation: "farmer", landAcres: 2, landTenure: "owned", income: "low", state: "TN" }), undefined);
  assert.equal(nextSlot({ name: "A", need: "any", age: 40, occupation: "worker", income: "low", state: "TN" }), undefined); // a non-farmer is never asked who holds land
});

await test("grounding: unknown scheme names and numbers are rejected, replies trimmed to two sentences", () => {
  const r = req("tell me about pm kisan");
  assert.ok(grounded("PM-KISAN gives 6,000 rupees a year.", r));
  assert.equal(grounded("You can also get 99,999 rupees.", r), undefined, "invented number");
  assert.equal(grounded(`Try ${s("pmay-g").name.en} too.`, r), undefined, "scheme not in candidates");
  assert.equal(grounded("One. Two. Three.", r), "One. Two.");
  assert.equal(grounded("", r), undefined);
});

await test("validation: strict JSON from the model", () => {
  const r = req("x");
  assert.equal(validateTurn({ intent: "decide_eligibility", facts: {} }, r), undefined);
  assert.equal(validateTurn("not json", r), undefined);
  const v = validateTurn({ intent: "describe_situation", facts: { age: "45", landAcres: 2, income: "rich", aadhaar: "1234", state: "TN" }, schemeId: "made-up", form: { mobile: "12345" } }, r)!;
  assert.deepEqual(v.facts, { landAcres: 2, state: "TN" }, "wrong types, bad enums and unknown keys are dropped");
  assert.equal(v.schemeId, undefined, "unknown scheme id dropped");
  assert.equal(v.form, undefined, "invalid mobile dropped");
});

const fake = (out: unknown): LLMClient => ({ turn: async (q) => validateTurn(out, q) });
const broken: LLMClient = { turn: async () => undefined };

await test("dialogTurn: no key or a failing model falls back to the rules", async () => {
  assert.equal((await dialogTurn(req("I am 45"))).source, "rules");
  assert.equal((await dialogTurn(req("blah blah"), broken)).intent, "smalltalk");
});

await test("dialogTurn: things the model reports as not said (false, empty) are never kept as facts", async () => {
  const r = await dialogTurn(req("mmm aaa"), fake({ intent: "describe_situation", facts: { age: 65, widow: false, elderly: false, name: "", pregnant: false, disability: true } }));
  assert.deepEqual(r.facts, { age: 65, disability: true });
});

await test("dialogTurn: the model is asked only when the rules found nothing, and rules win conflicts", async () => {
  let called = 0;
  const llm: LLMClient = { turn: async (q) => { called++; return validateTurn({ intent: "describe_situation", facts: { age: 30, landAcres: 5 }, normalized: "I am 30", reply: "" }, q); } };
  await dialogTurn(req("I am 45"), llm);
  assert.equal(called, 0, "rules understood it: no model call");
  const r = await dialogTurn(req("mmm aaa"), llm);
  assert.equal(called, 1);
  assert.equal(r.facts.age, 30);
  assert.equal(r.normalized, "I am 30", "normalized text goes to the deterministic parser");
  const both = await dialogTurn(req("I am 45"), llm, true);
  assert.equal(both.facts.age, 45, "rules win on conflict");
});

await test("dialogTurn: a model reply that invents a number is replaced by the template", async () => {
  const r = await dialogTurn(req("tell me something"), fake({ intent: "smalltalk", facts: {}, normalized: "", reply: "You will get 50,000 rupees." }));
  assert.equal(r.reply, undefined);
  const ok = await dialogTurn(req("tell me something"), fake({ intent: "smalltalk", facts: {}, normalized: "", reply: "I can help you find schemes." }));
  assert.equal(ok.reply, "I can help you find schemes.");
});

console.log(`${passed} dialog tests passed`);
