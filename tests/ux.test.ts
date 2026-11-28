import assert from "node:assert/strict";
import { parseSkip } from "../src/parser";
import { interviewSteps, nextSlot } from "../src/slots";
import { whyMatch } from "../src/matcher";
import { SCHEMES } from "../src/schemes";

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed++; console.log("  ok  ", name); };
const scheme = (id: string) => SCHEMES.find((s) => s.id === id)!;

test("skip is understood in three languages, and never inside a long sentence", () => {
  for (const t of ["skip", "Skip it", "I don't know", "no idea", "தவிர்", "தெரியாது", "छोड़ो", "पता नहीं"]) assert.ok(parseSkip(t), t);
  for (const t of ["I have two acres", "my income is low and I do not know the exact amount of the land", "Tamil Nadu", "10"]) assert.ok(!parseSkip(t), t);
});

test("a skipped question is not asked again, and the interview moves on", () => {
  const p = { name: "A", age: 40, occupation: "farmer" as const };
  assert.equal(nextSlot(p), "land");
  assert.equal(nextSlot({ ...p, skipped: ["land"] }), "income");
  assert.equal(nextSlot({ ...p, skipped: ["land", "income", "state"] }), undefined);
});

test("step count comes from what is still needed", () => {
  assert.deepEqual(interviewSteps({}), { n: 1, total: "5–6" }); // work unknown: land may or may not be asked
  assert.deepEqual(interviewSteps({ name: "A", age: 30, occupation: "worker" }), { n: 4, total: "5" });
  assert.deepEqual(interviewSteps({ name: "A", age: 30, occupation: "farmer" }), { n: 4, total: "6" });
  assert.deepEqual(interviewSteps({ name: "A", age: 30, occupation: "farmer", skipped: ["land"] }), { n: 5, total: "6" });
  assert.deepEqual(interviewSteps({ name: "A", age: 30, occupation: "worker", income: "low", state: "TN" }), { n: 5, total: "5" });
});

test("why-you-match uses only facts the person gave", () => {
  const farmer = { occupation: "farmer" as const, income: "low" as const };
  assert.equal(whyMatch(scheme("pm-kisan"), farmer, "en", "Because"), "Because: farmer, family income not high");
  assert.equal(whyMatch(scheme("pm-kisan"), {}, "en", "Because"), undefined, "no facts, no reason");
  assert.equal(whyMatch(scheme("apy"), { age: 34, income: "low" }, "en", "Because"), "Because: family income not high, age 34 (18 to 40)");
  assert.equal(whyMatch(scheme("apy"), { income: "low" }, "en", "Because"), "Because: family income not high", "age is not invented");
  assert.equal(whyMatch(scheme("scss"), { elderly: true }, "en", "Because"), "Because: senior citizen");
  assert.match(whyMatch(scheme("pmjdy"), {}, "ta", "காரணம்") ?? "", /^காரணம்: /);
  assert.match(whyMatch(scheme("pm-jay"), { income: "low" }, "hi", "कारण") ?? "", /कम पारिवारिक आमदनी/);
});

test("every scheme names the facts its rule checks", () => assert.ok(SCHEMES.every((s) => s.basis.length > 0)));

console.log(`${passed} ux tests passed`);
