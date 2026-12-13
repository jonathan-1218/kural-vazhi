import assert from "node:assert/strict";

// A tiny localStorage and fetch, so the client can be exercised in Node.
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
const calls: Array<{ url: string; body: string }> = [];
Object.assign(globalThis, { fetch: async (url: string, init: { body: string }) => { calls.push({ url, body: init.body }); return { status: 501, ok: false, json: async () => ({}) }; } });

const { ServerLLM } = await import("../src/dialog/llm");
const { setAiAllowed, aiAllowed } = await import("../src/consent");
const req = { transcript: "I farm two acres", lang: "en" as const, facts: { name: "Ravi", age: 55 }, asking: "land", candidates: [] };
let n = 0;
const test = async (name: string, fn: () => Promise<void>) => { try { await fn(); n++; } catch (e) { console.error("  FAIL", name, e); process.exitCode = 1; } };

await test("the AI helper is on by default, and a request goes out; offline it makes none", async () => {
  assert.equal(aiAllowed(), true);
  await new ServerLLM().turn(req);
  assert.equal(calls.length, 1);
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  calls.length = 0;
  assert.equal(await new ServerLLM().turn(req), undefined);
  assert.equal(calls.length, 0);
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
  calls.length = 0;
});
await test("only the needed fields go out: never the name", async () => {
  setAiAllowed(true);
  calls.length = 0;
  await new ServerLLM().turn(req);
  assert.equal(calls.length, 1);
  const sent = JSON.parse(calls[0].body);
  assert.deepEqual(Object.keys(sent).sort(), ["asking", "candidates", "facts", "lang", "transcript"]);
  assert.equal(sent.facts.name, undefined);
  assert.equal(sent.facts.age, 55);
});
await test("turning it off again stops requests at once", async () => {
  setAiAllowed(false);
  calls.length = 0;
  assert.equal(await new ServerLLM().turn(req), undefined);
  assert.equal(calls.length, 0);
});
console.log(`${n} consent tests passed`);
