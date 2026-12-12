import assert from "node:assert/strict";
// the AI helper is off until the person switches it on; these tests are about the client once they have
Object.assign(globalThis, { localStorage: { getItem: () => "1", setItem() {}, removeItem() {} } });
import { ServerLLM, validateTurn, type TurnRequest } from "../src/dialog";

let passed = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); passed++; console.log("  ok  ", name); };
const req: TurnRequest = { transcript: "x", lang: "en", facts: {}, asking: "age", candidates: [{ id: "pm-kisan", name: "PM Kisan", benefit: "6000" }] };
const v = (raw: unknown) => validateTurn(raw, req);
const withFacts = (facts: unknown) => v({ intent: "describe_situation", facts })!;

// validateTurn: shape
await test("validateTurn: non-objects and unknown intents are rejected", () => {
  for (const raw of [undefined, null, 5, "x", true, {}, { intent: "hack" }, { intent: 3 }]) assert.equal(v(raw), undefined, JSON.stringify(raw));
});
await test("validateTurn: every intent is accepted", () => {
  for (const i of ["describe_situation", "ask_about_scheme", "choose_scheme", "give_form_detail", "correction", "repeat", "stop", "smalltalk"]) assert.equal(v({ intent: i })!.intent, i);
});
await test("validateTurn: source is always llm; facts default to empty", () => {
  const r = v({ intent: "stop", source: "rules" })!;
  assert.equal(r.source, "llm");
  assert.deepEqual(r.facts, {});
  assert.equal(r.form, undefined);
});
await test("validateTurn: facts that are not an object are ignored", () => {
  for (const f of [null, "x", 3, undefined]) assert.deepEqual(v({ intent: "stop", facts: f })!.facts, {});
});

// facts: type table, one valid and one wrong-type value per key
const TYPES: Array<[string, unknown, unknown]> = [
  ["name", "Asha", 5], ["age", 40, "40"], ["occupation", "farmer", 1], ["jobId", "tailor", true], ["landAcres", 2.5, "2"],
  ["income", "low", 3], ["incomeAmount", 90000, "9"], ["widow", true, "yes"], ["elderly", false, 0], ["studentChild", true, "t"],
  ["childClass", 9, "9"], ["girlChild", true, 1], ["state", "TN", 1], ["gender", "female", true], ["disability", true, "y"],
  ["disabilityPercent", 40, "40"], ["pregnant", true, null], ["community", "SC", 2],
];
for (const [k, good, bad] of TYPES) {
  await test(`validateTurn: fact ${k} keeps the right type, drops the wrong one`, () => {
    assert.deepEqual(withFacts({ [k]: good }).facts, { [k]: good });
    assert.deepEqual(withFacts({ [k]: bad }).facts, {});
  });
}
await test("validateTurn: unknown fact keys (eligibility, aadhaar, __proto__) are dropped", () => {
  assert.deepEqual(withFacts({ eligible: true, aadhaar: "123412341234", age: 30, constructor: 1 }).facts, { age: 30 });
  assert.deepEqual(withFacts(JSON.parse('{"__proto__":{"x":1},"age":30}')).facts, { age: 30 });
});
await test("validateTurn: null values are dropped", () => assert.deepEqual(withFacts({ age: null, name: null }).facts, {}));

const ENUMS: Array<[string, string[]]> = [
  ["occupation", ["farmer", "worker", "other"]], ["income", ["low", "medium", "high"]], ["state", ["TN", "other"]],
  ["gender", ["female", "male", "transgender"]], ["community", ["BC", "MBC", "DNC", "SC", "ST", "minority", "general"]],
];
for (const [k, vals] of ENUMS) {
  await test(`validateTurn: enum ${k} accepts ${vals.length} values, rejects others and wrong case`, () => {
    for (const x of vals) assert.deepEqual(withFacts({ [k]: x }).facts, { [k]: x });
    for (const x of ["", "unknown", vals[0].toUpperCase() === vals[0] ? vals[0].toLowerCase() : vals[0].toUpperCase()]) assert.deepEqual(withFacts({ [k]: x }).facts, {}, x);
  });
}
await test("validateTurn: numbers must be finite, non-negative; age at most 120", () => {
  for (const [k, x, ok] of [["age", 120, true], ["age", 121, false], ["age", -1, false], ["age", 0, true], ["landAcres", -0.5, false], ["landAcres", Infinity, false], ["incomeAmount", NaN, false], ["incomeAmount", 1e9, true], ["childClass", 12, true]] as const)
    assert.equal(k in withFacts({ [k]: x }).facts, ok, `${k}=${x}`);
});

// form
await test("validateTurn: form keeps only name, district and valid mobile", () => {
  const r = v({ intent: "give_form_detail", form: { name: "Asha", district: "Madurai", mobile: "9876543210", aadhaar: "1", otp: "123456" } })!;
  assert.deepEqual(r.form, { name: "Asha", district: "Madurai", mobile: "9876543210" });
});
await test("validateTurn: mobile pattern", () => {
  const mob = (m: unknown) => v({ intent: "give_form_detail", form: { mobile: m } })!.form?.mobile;
  for (const ok of ["6000000000", "9876543210", "7123456789", "8999999999"]) assert.equal(mob(ok), ok);
  for (const bad of ["5876543210", "987654321", "98765432101", "98765 43210", "+919876543210", "abcdefghij", "", 9876543210, null]) assert.equal(mob(bad), undefined, String(bad));
});
await test("validateTurn: empty, blank and non-string form values are dropped; empty form becomes undefined", () => {
  assert.equal(v({ intent: "stop", form: { name: "  ", district: 3 } })!.form, undefined);
  assert.equal(v({ intent: "stop", form: "x" })!.form, undefined);
  assert.equal(v({ intent: "stop", form: null })!.form, undefined);
  assert.deepEqual(v({ intent: "stop", form: { name: "A", mobile: "123" } })!.form, { name: "A" });
});

// scheme id, normalized, reply
await test("validateTurn: unknown candidate ids are dropped, known ones kept", () => {
  assert.equal(v({ intent: "choose_scheme", schemeId: "pm-kisan" })!.schemeId, "pm-kisan");
  for (const id of ["nope", "", 7, null, undefined]) assert.equal(v({ intent: "choose_scheme", schemeId: id })!.schemeId, undefined, String(id));
  assert.equal(validateTurn({ intent: "choose_scheme", schemeId: "pm-kisan" }, { ...req, candidates: [] })!.schemeId, undefined);
});
await test("validateTurn: normalized cut to 300, reply cut to 400, non-strings dropped", () => {
  const r = v({ intent: "smalltalk", normalized: "n".repeat(500), reply: "r".repeat(900) })!;
  assert.equal(r.normalized!.length, 300);
  assert.equal(r.reply!.length, 400);
  const o = v({ intent: "smalltalk", normalized: 4, reply: { a: 1 } })!;
  assert.equal(o.normalized, undefined);
  assert.equal(o.reply, undefined);
});
await test("validateTurn: extra top-level fields do not leak through", () => {
  const r = v({ intent: "stop", evil: "x", eligible: ["pm-kisan"] })! as unknown as Record<string, unknown>;
  assert.deepEqual(Object.keys(r).sort(), ["facts", "form", "intent", "normalized", "reply", "schemeId", "source"]);
  assert.equal(r.evil, undefined);
});

// ServerLLM with a mocked fetch
type Call = { url: string; init: RequestInit };
const realFetch = globalThis.fetch;
const good = { intent: "describe_situation", facts: { age: 31 } };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function mock(steps: Array<(c: Call) => Response | Promise<Response>>) {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const c = { url, init }; calls.push(c);
    const step = steps[Math.min(calls.length - 1, steps.length - 1)];
    return step(c);
  }) as typeof fetch;
  return calls;
}
const restore = () => { globalThis.fetch = realFetch; };

await test("ServerLLM: posts the request as JSON with a timeout signal and validates the reply", async () => {
  const calls = mock([() => json(good)]);
  try {
    const r = await new ServerLLM("/api/turn", 1000).turn(req);
    assert.equal(r?.facts.age, 31);
    assert.equal(r?.source, "llm");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/turn");
    assert.equal(calls[0].init.method, "POST");
    assert.deepEqual(JSON.parse(calls[0].init.body as string), req);
    assert.ok(calls[0].init.signal instanceof AbortSignal);
  } finally { restore(); }
});
for (const status of [501, 404]) {
  await test(`ServerLLM: ${status} switches the client off for the session (no retry, no later calls)`, async () => {
    const calls = mock([() => json({}, status)]);
    try {
      const llm = new ServerLLM();
      assert.equal(await llm.turn(req), undefined);
      assert.equal(calls.length, 1);
      assert.equal(await llm.turn(req), undefined);
      assert.equal(calls.length, 1);
    } finally { restore(); }
  });
}
await test("ServerLLM: one retry on 5xx, then success", async () => {
  const calls = mock([() => json({}, 503), () => json(good)]);
  try { assert.equal((await new ServerLLM().turn(req))?.facts.age, 31); assert.equal(calls.length, 2); } finally { restore(); }
});
await test("ServerLLM: two 5xx in a row give up after exactly two attempts and stay on", async () => {
  const calls = mock([() => json({}, 500)]);
  try {
    const llm = new ServerLLM();
    assert.equal(await llm.turn(req), undefined);
    assert.equal(calls.length, 2);
    await llm.turn(req);
    assert.equal(calls.length, 4, "a 5xx does not disable the client");
  } finally { restore(); }
});
await test("ServerLLM: one retry on a network error", async () => {
  const calls = mock([() => { throw new TypeError("network"); }, () => json(good)]);
  try { assert.equal((await new ServerLLM().turn(req))?.facts.age, 31); assert.equal(calls.length, 2); } finally { restore(); }
});
await test("ServerLLM: persistent network error returns undefined, never throws", async () => {
  const calls = mock([() => { throw new TypeError("network"); }]);
  try { assert.equal(await new ServerLLM().turn(req), undefined); assert.equal(calls.length, 2); } finally { restore(); }
});
await test("ServerLLM: malformed JSON is retried once then ignored", async () => {
  const calls = mock([() => new Response("<html>oops", { status: 200 })]);
  try { assert.equal(await new ServerLLM().turn(req), undefined); assert.equal(calls.length, 2); } finally { restore(); }
});
await test("ServerLLM: valid JSON that fails validation is retried then ignored", async () => {
  const calls = mock([() => json({ intent: "hack" })]);
  try { assert.equal(await new ServerLLM().turn(req), undefined); assert.equal(calls.length, 2); } finally { restore(); }
});
await test("ServerLLM: 4xx other than 404 is not fatal; second attempt can succeed", async () => {
  const calls = mock([() => json({}, 429), () => json(good)]);
  try { assert.equal((await new ServerLLM().turn(req))?.facts.age, 31); assert.equal(calls.length, 2); } finally { restore(); }
});
await test("ServerLLM: a hung server is aborted by the timeout signal and the client falls back", async () => {
  const calls = mock([({ init }) => new Promise<Response>((_, reject) => {
    (init.signal as AbortSignal).addEventListener("abort", () => reject(init.signal!.reason));
  })]);
  try {
    const t0 = Date.now();
    const keepAlive = setInterval(() => {}, 10); // AbortSignal.timeout timers are unref'd; keep the loop alive
    try { assert.equal(await new ServerLLM("/api/turn", 30).turn(req), undefined); } finally { clearInterval(keepAlive); }
    assert.equal(calls.length, 2);
    assert.ok(Date.now() - t0 < 2000);
  } finally { restore(); }
});
await test("ServerLLM: offline browsers are skipped without calling fetch", async () => {
  const calls = mock([() => json(good)]);
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  try { assert.equal(await new ServerLLM().turn(req), undefined); assert.equal(calls.length, 0); }
  finally { if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete (globalThis as { navigator?: unknown }).navigator; restore(); }
});

console.log(`${passed} llm tests passed`);
