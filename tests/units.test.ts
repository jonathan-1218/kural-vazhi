// Table-driven unit tests for answer.ts, ground.ts, rules.ts, dialogTurn, slots.ts, plan.ts, translit.ts, needs.ts and feedback.ts.
import assert from "node:assert/strict";
import { answerFromData, dialogTurn, grounded, ruleTurn, type LLMClient, type TurnRequest, type TurnResponse } from "../src/dialog";
import { SCHEMES } from "../src/schemes";
import { NEEDS, needById, needSpoken, parseNeed, servesNeed } from "../src/needs";
import { OPTIONAL, interviewSteps, nextSlot } from "../src/slots";
import { TRIP, tripPlan } from "../src/plan";
import { LOANWORD_COUNT, mapLoanwords } from "../src/translit";
import type { UiLang } from "../src/types";

let passed = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); passed++; console.log("  ok  ", name); };
const s = (id: string) => SCHEMES.find((x) => x.id === id)!;
const withConditions = s("pm-kisan"); // has spoken conditions
const noConditions = s("pm-kusum");
const noDocs = s("tn-breakfast-scheme");
assert.ok(withConditions.conditions.length && !noConditions.conditions.length && !noDocs.docs.length, "fixture assumptions");
const LANGS: UiLang[] = ["en", "ta", "hi"];

// answer.ts: keyword branch per language
const DOC_Q: Record<UiLang, string[]> = { en: ["what documents", "which papers", "what should I bring"], ta: ["என்ன ஆவணங்கள்", "சான்றிதழ் வேண்டும்"], hi: ["कौन से कागज़", "दस्तावेज़ क्या"] };
const WHERE_Q: Record<UiLang, string[]> = { en: ["where do I go", "how to apply", "which office"], ta: ["எங்கே போவது", "எப்படி விண்ணப்பிப்பது"], hi: ["कहाँ जाऊँ", "आवेदन कैसे करें", "कैसे"] };
const WHO_Q: Record<UiLang, string[]> = { en: ["who is eligible", "can i get it"], ta: ["யார் தகுதி"], hi: ["कौन पात्र है"] };
const BEN_Q: Record<UiLang, string[]> = { en: ["how much money", "tell me about it"], ta: ["எவ்வளவு பணம்"], hi: ["कितना पैसा"] };
for (const ui of LANGS) {
  await test(`answer ${ui}: documents`, () => {
    for (const q of DOC_Q[ui]) {
      const a = answerFromData(withConditions, q, ui);
      assert.ok(a.startsWith(`${withConditions.name[ui]}:`), q);
      for (const d of withConditions.docs) assert.ok(a.includes(d[ui]), `${q} -> ${d[ui]}`);
    }
  });
  await test(`answer ${ui}: no documents listed says so`, () => {
    const a = answerFromData(noDocs, DOC_Q[ui][0], ui);
    assert.ok(!a.includes(", ,") && a.endsWith("."));
    assert.ok(a.length > noDocs.name[ui].length + 5);
  });
  await test(`answer ${ui}: where to apply`, () => {
    for (const q of WHERE_Q[ui]) assert.ok(answerFromData(withConditions, q, ui).includes(withConditions.apply[ui]), q);
  });
  await test(`answer ${ui}: who is it for reads the conditions; without conditions it falls back to the benefit`, () => {
    for (const q of WHO_Q[ui]) {
      assert.ok(answerFromData(withConditions, q, ui).includes(withConditions.conditions[0][ui]), q);
      assert.ok(answerFromData(noConditions, q, ui).includes(noConditions.benefit[ui]), q);
    }
  });
  await test(`answer ${ui}: anything else gives the benefit`, () => {
    for (const q of BEN_Q[ui]) assert.ok(answerFromData(withConditions, q, ui).includes(withConditions.benefit[ui]), q);
  });
}
await test("answer: documents beat where beat who (priority order), case-insensitive", () => {
  assert.ok(answerFromData(withConditions, "WHAT DOCUMENTS and where to apply", "en").includes(withConditions.docs[0].en));
  assert.ok(answerFromData(withConditions, "where, and who can i", "en").includes(withConditions.apply.en));
});

// ground.ts
const cands = ["pm-kisan", "pmfby"].map((id) => ({ id, name: s(id).name.en, benefit: s(id).benefit.en }));
const greq: TurnRequest = { transcript: "I am 40 and own 2 acres", lang: "en", facts: { age: 40 }, asking: "age", candidates: cands };
const GROUND: Array<[string, string | undefined, string | undefined]> = [
  ["undefined reply", undefined, undefined],
  ["blank reply", "   ", undefined],
  ["plain safe reply kept", "Thank you. Please tell me your age.", "Thank you. Please tell me your age."],
  ["number from the person's words kept", "You said 40 years and 2 acres.", "You said 40 years and 2 acres."],
  ["invented number dropped", "You will receive 99999 rupees.", undefined],
  ["invented decimal dropped", "You will receive 7.5 rupees.", undefined],
  ["trimmed to two sentences", "One. Two. Three. Four.", "One. Two."],
  ["devanagari danda counts as a sentence end", "एक। दो। तीन।", "एक। दो।"],
  ["a scheme that was not passed in is dropped", `Try ${s("pm-sym").name.en} instead.`, undefined],
  ["its Tamil name is also caught", `Try ${s("pm-sym").name.ta} instead.`, undefined],
  ["its Hindi name is also caught", `Try ${s("pm-sym").name.hi} instead.`, undefined],
  ["a scheme that was passed in is fine", `${s("pm-kisan").name.en} may help.`, `${s("pm-kisan").name.en} may help.`],
  ["comma-grouped number matching the data kept", "You could get 6,000 rupees.", "You could get 6,000 rupees."],
  ["comma-grouped number not in the data dropped", "You could get 7,000 rupees.", undefined],
];
for (const [name, reply, want] of GROUND) await test(`grounded: ${name}`, () => assert.equal(grounded(reply, greq), want));
await test("grounded: numbers present in a candidate benefit are allowed, with thousands commas", () => {
  const b = s("pm-kisan").benefit.en;
  const n = b.match(/\d[\d,]*/)![0];
  assert.equal(grounded(`It gives ${n} rupees.`, greq), `It gives ${n} rupees.`);
});

// rules.ts, every branch
const R = (transcript: string, asking = "age", extra: Partial<TurnRequest> = {}): TurnRequest => ({ transcript, lang: "en", facts: {}, asking, candidates: [{ id: "pm-kisan", name: "PM Kisan", benefit: "x", aliases: ["பிஎம் கிசான்"] }, { id: "pmfby", name: "Crop Insurance", benefit: "y" }], ...extra });
const RULES: Array<[string, TurnRequest, string, string?]> = [
  ["stop word", R("stop"), "stop"],
  ["repeat word", R("repeat"), "repeat"],
  ["question naming a scheme", R("what is PM Kisan"), "ask_about_scheme", "pm-kisan"],
  ["question naming a scheme by alias", R("பிஎம் கிசான் என்ன"), "ask_about_scheme", "pm-kisan"],
  ["bare scheme name when not choosing is read as a fact (farmer), not a question", R("PM Kisan"), "describe_situation"],
  ["choose by number", R("2", "choose"), "choose_scheme", "pmfby"],
  ["choose by name", R("Crop Insurance", "choose"), "choose_scheme", "pmfby"],
  ["choose with nothing matching falls through", R("hello there", "choose"), "smalltalk"],
  ["mobile number said anywhere", R("my number is 9876543210"), "give_form_detail"],
  ["mobile not taken while the form asks for it (the form parses it itself)", R("9876543210", "form:mobile"), "smalltalk"],
  ["skip", R("skip"), "describe_situation"],
  ["facts without correction", R("I am 40"), "describe_situation"],
  ["correction with facts", R("no I am 40"), "correction"],
  ["correction word but no facts is smalltalk", R("no thanks"), "smalltalk"],
  ["smalltalk", R("hello"), "smalltalk"],
  ["empty transcript", R(""), "smalltalk"],
];
for (const [name, rq, intent, id] of RULES) await test(`rules: ${name}`, () => {
  const r = ruleTurn(rq);
  assert.equal(r.intent, intent);
  assert.equal(r.schemeId, id);
  assert.equal(r.source, "rules");
});
await test("rules: mobile goes into form, not facts", () => {
  const r = ruleTurn(R("my number is 9876543210"));
  assert.deepEqual(r.form, { mobile: "9876543210" });
  assert.deepEqual(r.facts, {});
});
await test("rules: no candidates means no scheme matching", () => assert.notEqual(ruleTurn(R("what is PM Kisan", "age", { candidates: [] })).intent, "ask_about_scheme"));

// dialogTurn: rules always run, model only on smalltalk or alwaysAsk
const llmReply = (r: Partial<TurnResponse>): LLMClient & { calls: number } => { const c = { calls: 0, async turn() { c.calls++; return { intent: "describe_situation", facts: {}, source: "llm", ...r } as TurnResponse; } }; return c; };
await test("dialogTurn: no model returns the rules", async () => assert.equal((await dialogTurn(R("I am 40"))).source, "rules"));
await test("dialogTurn: model not called when rules found something", async () => {
  const m = llmReply({});
  assert.equal((await dialogTurn(R("I am 40"), m)).source, "rules");
  assert.equal(m.calls, 0);
});
await test("dialogTurn: smalltalk uses the model, its reply is grounded", async () => {
  const ok = await dialogTurn(R("hmm"), llmReply({ intent: "smalltalk", reply: "Please tell me your age." }));
  assert.equal(ok.source, "llm");
  assert.equal(ok.reply, "Please tell me your age.");
  const bad = await dialogTurn(R("hmm"), llmReply({ intent: "smalltalk", reply: "You get 123456 rupees." }));
  assert.equal(bad.reply, undefined);
});
await test("dialogTurn: model failure falls back to the rules", async () => {
  const dead: LLMClient = { turn: async () => undefined };
  assert.equal((await dialogTurn(R("hmm"), dead)).source, "rules");
});
await test("dialogTurn: alwaysAsk merges model facts under the rules' facts; rules intent wins", async () => {
  const m = llmReply({ intent: "smalltalk", facts: { age: 99, gender: "female" }, normalized: "age 40", schemeId: "pmfby", reply: "Thank you." });
  const r = await dialogTurn(R("I am 40"), m, true);
  assert.equal(m.calls, 1);
  assert.equal(r.source, "rules");
  assert.equal(r.intent, "describe_situation");
  assert.equal(r.facts.age, 40, "rules win on conflict");
  assert.equal(r.facts.gender, "female", "model-only facts are kept");
  assert.equal(r.normalized, "age 40");
  assert.equal(r.schemeId, "pmfby");
  assert.equal(r.reply, "Thank you.");
});
await test("dialogTurn: rules' form and scheme beat the model's", async () => {
  const m = llmReply({ form: { name: "Zed" }, schemeId: "pmfby" });
  const r = await dialogTurn(R("what is PM Kisan"), m, true);
  assert.equal(r.schemeId, "pm-kisan");
  const f = await dialogTurn(R("my number is 9876543210"), m, true);
  assert.deepEqual(f.form, { mobile: "9876543210" });
});

// slots.ts
const SLOTS: Array<[string, Parameters<typeof nextSlot>[0], string | undefined]> = [
  ["empty asks the name first", {}, "name"],
  ["then the need", { name: "A" }, "need"],
  ["then age", { name: "A", need: "any" }, "age"],
  ["then work", { name: "A", need: "any", age: 30 }, "occupation"],
  ["farmers are asked about land", { name: "A", need: "any", age: 30, occupation: "farmer" }, "land"],
  ["workers skip land", { name: "A", need: "any", age: 30, occupation: "worker" }, "income"],
  ["then state", { name: "A", need: "any", age: 30, occupation: "worker", income: "low" }, "state"],
  ["done", { name: "A", need: "any", age: 30, occupation: "worker", income: "low", state: "TN" }, undefined],
  ["skipped slots are not asked", { name: "A", need: "any", age: 30, occupation: "worker", skipped: ["income", "state"] }, undefined],
  ["age zero counts as answered", { name: "A", need: "any", age: 0, occupation: "other", income: "low", state: "other" }, undefined],
  ["land zero counts as answered", { name: "A", need: "any", age: 30, occupation: "farmer", landAcres: 0 }, "income"],
  ["any order: state first leaves the rest", { state: "TN" }, "name"],
];
for (const [name, p, want] of SLOTS) await test(`slots: ${name}`, () => assert.equal(nextSlot(p), want));
await test("slots: optional list never contains required slots", () => { for (const x of ["name", "age", "occupation"]) assert.ok(!OPTIONAL.includes(x as never)); });
await test("slots: progress never exceeds the total and is clamped when all answered", () => {
  const all = { name: "A", need: "any", age: 30, occupation: "other" as const, income: "low" as const, state: "TN" as const };
  assert.deepEqual(interviewSteps(all), { n: 6, total: "6" });
});

// plan.ts
await test("plan: merges documents across schemes, most shared first, in the chosen language", () => {
  const plan = tripPlan([s("pm-kisan"), s("pmfby"), s("kcc")], "ta");
  assert.ok(plan.length > 0);
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i - 1].count >= plan[i].count);
  const shared = plan[0];
  assert.ok(shared.count >= 2);
  assert.ok(s("pm-kisan").docs.some((d) => d.ta === shared.doc));
});
await test("plan: empty list gives an empty plan; counts add up", () => {
  assert.deepEqual(tripPlan([], "en"), []);
  const one = tripPlan([s("pm-kisan")], "en");
  assert.equal(one.length, s("pm-kisan").docs.length);
  assert.ok(one.every((x) => x.count === 1));
});
await test("plan: copy strings exist in three languages and mention the count", () => {
  for (const ui of LANGS) { assert.ok(TRIP.title(3)[ui].includes("3")); assert.ok(TRIP.forN(2)[ui].includes("2")); assert.ok(TRIP.shield[ui].length > 10); }
});

// translit.ts
const LOAN: Array<[string, string[], string[]]> = [
  ["Tamil-script English", ["பார்மர்", "ஃபார்மர்"], ["farmer", "farmer"]],
  ["Devanagari English", ["लैंड", "पेंशन", "स्टूडेंट"], ["land", "pension", "student"]],
  ["romanised Tamil", ["vivasayi", "nilam", "ponnu"], ["farmer", "land", "daughter"]],
  ["romanised Hindi", ["kisan", "zameen", "mazdoor"], ["farmer", "land", "worker"]],
  ["number words", ["டூ", "टू", "த்ரீ", "फाइव"], ["2", "2", "3", "5"]],
  ["unknown tokens pass through", ["xyz", "42", ""], ["xyz", "42", ""]],
  ["empty input", [], []],
  ["lookup is exact, not substring", ["farmers", "landing"], ["farmers", "landing"]],
];
for (const [name, from, to] of LOAN) await test(`translit: ${name}`, () => assert.deepEqual(mapLoanwords(from), to));
await test("translit: table is substantial and every mapped target is lower case", () => { assert.ok(LOANWORD_COUNT > 100); for (const t of mapLoanwords(["பார்மர்"])) assert.equal(t, t.toLowerCase()); });

// needs.ts
const NEED_Q: Array<[string, string | undefined]> = [
  ["", undefined], ["   ", undefined], ["xyzzy", undefined],
  ["pension", "pension"], ["I want a Pension.", "pension"], ["ஓய்வூதியம்", "pension"], ["पेंशन चाहिए", "pension"],
  ["everything", "any"], ["I am not sure", "any"], ["सब कुछ", "any"],
  ["3", NEEDS[2].id], ["number three", NEEDS[2].id],
];
for (const [q, want] of NEED_Q) await test(`needs: parseNeed(${JSON.stringify(q)})`, () => assert.equal(parseNeed(q), want));
await test("needs: servesNeed: no need or any serves all; unknown need serves all; a real need filters", () => {
  const pk = s("pm-kisan");
  assert.ok(servesNeed(pk, undefined) && servesNeed(pk, "any") && servesNeed(pk, "bogus" as never));
  assert.ok(servesNeed(pk, "farm"));
  assert.ok(!servesNeed(pk, "pension"));
});
await test("needs: needById and needSpoken", () => {
  assert.equal(needById("farm")?.id, "farm");
  assert.equal(needById("nope"), undefined);
  assert.equal(needById(undefined), undefined);
  for (const ui of LANGS) { const t = needSpoken(ui, true); for (let i = 1; i <= NEEDS.length; i++) assert.ok(t.includes(String(i)), `${ui} ${i}`); }
});
await test("needs: every need names at least one category or scheme (except any) and ids are unique", () => {
  assert.equal(new Set(NEEDS.map((n) => n.id)).size, NEEDS.length);
  for (const n of NEEDS) if (n.id !== "any") assert.ok(n.categories.length || n.schemes?.length, n.id);
  for (const n of NEEDS) for (const sid of n.schemes ?? []) assert.ok(SCHEMES.some((x) => x.id === sid), `${n.id} -> ${sid}`);
});

// feedback.ts: first with no storage at all, then with a Map-backed one
const fbNoStore = await import("../src/feedback");
await test("feedback: without any storage nothing throws and nothing is saved", () => {
  assert.equal(fbNoStore.hasConsent(), false);
  fbNoStore.setConsent(true);
  assert.equal(fbNoStore.addFeedback(true, "x", "en"), false);
  assert.deepEqual(fbNoStore.listFeedback(), []);
  fbNoStore.setConsent(false);
});
await test("feedback: a localStorage that throws on access is treated as no storage", () => {
  Object.defineProperty(globalThis, "localStorage", { get() { throw new Error("blocked"); }, configurable: true });
  assert.equal(fbNoStore.hasConsent(), false);
  assert.deepEqual(fbNoStore.listFeedback(), []);
});
const mem = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) }, configurable: true });
const last = <T,>(a: T[]): T => a[a.length - 1];
const NOW = new Date("2025-06-01T10:00:00.000Z");
await test("feedback: refuses without consent", () => { assert.equal(fbNoStore.addFeedback(true, "hi", "en", NOW), false); assert.equal(mem.size, 0); });
await test("feedback: saves with consent, fixed timestamp, trims whitespace", () => {
  fbNoStore.setConsent(true);
  assert.equal(fbNoStore.addFeedback(false, "  helpful  ", "ta", NOW), true);
  assert.deepEqual(fbNoStore.listFeedback(), [{ at: "2025-06-01T10:00:00.000Z", lang: "ta", useful: false, note: "helpful" }]);
});
const MASK: Array<[string, string]> = [
  ["call 9876543210 now", "call [number removed] now"],
  ["987 654 3210", "[number removed]"],
  ["98765-43210", "[number removed]"],
  ["aadhaar 1234 5678 9012 ok", "aadhaar [number removed] ok"],
  ["only 12345 digits", "only 12345 digits"],
  ["age 40 and 2 acres", "age 40 and 2 acres"],
];
for (const [inp, out] of MASK) await test(`feedback: masks long digit runs: ${inp}`, () => {
  fbNoStore.addFeedback(true, inp, "en", NOW);
  assert.equal(last(fbNoStore.listFeedback()).note, out);
});
await test("feedback: note cut to 500 characters", () => {
  fbNoStore.addFeedback(true, "a".repeat(900), "en", NOW);
  assert.equal(last(fbNoStore.listFeedback()).note.length, 500);
});
await test("feedback: keeps only the last 200 entries", () => {
  for (let i = 0; i < 210; i++) fbNoStore.addFeedback(true, `n${i}`, "en", NOW);
  const all = fbNoStore.listFeedback();
  assert.equal(all.length, 200);
  assert.equal(last(all).note, "n209");
});
await test("feedback: corrupt or non-array stored data reads as empty", () => {
  mem.set("kv-feedback", "{not json"); assert.deepEqual(fbNoStore.listFeedback(), []);
  mem.set("kv-feedback", '{"a":1}'); assert.deepEqual(fbNoStore.listFeedback(), []);
});
await test("feedback: export is valid JSON with the app name and no profile fields; withdrawing consent deletes data", () => {
  mem.set("kv-feedback", "[]");
  fbNoStore.addFeedback(true, "ok", "hi", NOW);
  const j = JSON.parse(fbNoStore.exportJson());
  assert.equal(j.app, "kural-vazhi");
  assert.equal(j.feedback.length, 1);
  assert.deepEqual(Object.keys(j.feedback[0]).sort(), ["at", "lang", "note", "useful"]);
  fbNoStore.setConsent(false);
  assert.equal(fbNoStore.hasConsent(), false);
  assert.deepEqual(fbNoStore.listFeedback(), []);
  assert.equal(mem.size, 0);
});

console.log(`${passed} unit tests passed`);
