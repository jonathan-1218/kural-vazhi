import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
import { parseSkip } from "../src/parser";
import { interviewSteps, nextSlot } from "../src/slots";
import { matchSchemes, whyMatch } from "../src/matcher";
import { NEEDS, parseNeed } from "../src/needs";
import { tripPlan } from "../src/plan";
import { SCHEMES } from "../src/schemes";

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed++; console.log("  ok  ", name); };
const scheme = (id: string) => SCHEMES.find((s) => s.id === id)!;

test("skip is understood in three languages, and never inside a long sentence", () => {
  for (const t of ["skip", "Skip it", "I don't know", "no idea", "தவிர்", "தெரியாது", "छोड़ो", "पता नहीं"]) assert.ok(parseSkip(t), t);
  for (const t of ["I have two acres", "my income is low and I do not know the exact amount of the land", "Tamil Nadu", "10"]) assert.ok(!parseSkip(t), t);
});

test("a skipped question is not asked again, and the interview moves on", () => {
  const p = { name: "A", need: "any", age: 40, occupation: "farmer" as const };
  assert.equal(nextSlot(p), "land");
  assert.equal(nextSlot({ ...p, skipped: ["land"] }), "tenure"); // who holds the land is still worth one question
  assert.equal(nextSlot({ ...p, skipped: ["land", "tenure"] }), "income");
  assert.equal(nextSlot({ ...p, skipped: ["land", "tenure", "income", "state"] }), undefined);
});

test("step count comes from what is still needed", () => {
  assert.deepEqual(interviewSteps({}), { n: 1, total: "6–7" }); // work unknown: land may or may not be asked
  assert.deepEqual(interviewSteps({ name: "A", need: "any", age: 30, occupation: "worker" }), { n: 5, total: "6" });
  assert.deepEqual(interviewSteps({ name: "A", need: "any", age: 30, occupation: "farmer" }), { n: 5, total: "8" });
  assert.deepEqual(interviewSteps({ name: "A", need: "any", age: 30, occupation: "farmer", skipped: ["land"] }), { n: 6, total: "8" });
  assert.deepEqual(interviewSteps({ name: "A", need: "any", age: 30, occupation: "worker", income: "low", state: "TN" }), { n: 6, total: "6" });
});

test("why-you-match uses only facts the person gave", () => {
  const farmer = { occupation: "farmer" as const, income: "low" as const, landAcres: 2, landTenure: "owned" as const };
  assert.equal(whyMatch(scheme("pm-kisan"), farmer, "en", "Because"), "Because: farmer, family owns farmland");
  assert.equal(whyMatch(scheme("pm-kisan"), {}, "en", "Because"), undefined, "no facts, no reason");
  assert.equal(whyMatch(scheme("apy"), { age: 34 }, "en", "Because"), "Because: age 34 (18 to 40)");
  assert.equal(whyMatch(scheme("apy"), { income: "low" }, "en", "Because"), undefined, "age is not invented");
  assert.equal(whyMatch(scheme("tn-old-age-pension"), { elderly: true, income: "low" }, "en", "Because"), "Because: senior citizen, low family income");
  assert.match(whyMatch(scheme("tn-widow-pension"), { widow: true, state: "TN" }, "ta", "காரணம்") ?? "", /^காரணம்: .*கணவரை இழந்தவர்/);
});

test("every scheme has data the matcher can use and the person can act on", () => {
  for (const s of SCHEMES) assert.ok(s.apply.en && s.category, s.id);
});

test("static a11y/PWA guards: reduced-motion scroll and splash, live 'I heard', dark placeholder, SW timeout, dialog opener", () => {
  assert.match(src("src/App.tsx"), /prefers-reduced-motion: reduce/);
  assert.match(src("index.html"), /reduced-motion:reduce\)\{[^}]*animation:none/);
  assert.match(src("src/components.tsx"), /className="heard" role="status"/);
  assert.match(src("src/styles.css"), /::placeholder\{color:var\(--text-2\)/);
  assert.match(src("public/sw.js"), /3000/);
  assert.doesNotMatch(src("public/sw.js"), /kural-vazhi-v4/);
  assert.match(src("src/components.tsx"), /opener = useRef/);
});

test("what they are looking for: spoken in three languages, and results only show schemes that serve it", () => {
  const say: Array<[string, string]> = [["I want a pension", "pension"], ["crop insurance please", "farm"], ["ஓய்வூதியம்", "pension"], ["மருத்துவம்", "health"], ["इलाज", "health"], ["scholarship", "education"], ["bank account", "money"], ["not sure", "any"], ["पता नहीं", "any"], ["veedu", "housing"], ["ration", "food"]];
  for (const [t, id] of say) assert.equal(parseNeed(t), id, t);
  assert.equal(parseNeed("blah"), undefined);
  assert.equal(parseNeed("number three"), "health");
  assert.equal(parseNeed("5"), "education");
  const farmer = { name: "A", age: 50, occupation: "farmer" as const, landAcres: 2, landTenure: "owned" as const, income: "low" as const, state: "other" as const };
  const farm = matchSchemes({ ...farmer, need: "farm" }, 99);
  assert.ok(farm.some((x) => x.id === "pm-kisan") && farm.every((x) => x.category === "farmers" || ["tn-pcard-animal-husbandry", "pmmsy"].includes(x.id)), farm.map((x) => x.id).join());
  assert.ok(matchSchemes({ ...farmer, need: "any" }, 99).length >= farm.length);
  assert.ok(matchSchemes({ ...farmer, need: "housing" }, 99).every((x) => x.category === "housing" || x.id === "tn-fishermen-housing"));
  for (const n of NEEDS) for (const id of n.schemes ?? []) assert.ok(SCHEMES.some((s) => s.id === id), `${n.id}: unknown scheme ${id}`);
  for (const n of NEEDS) for (const c of n.categories) assert.ok(SCHEMES.some((s) => s.category === c), `${n.id}: unknown category ${c}`);
});
test("one-trip plan: shared documents are listed once, most shared first", () => {
  const plan = tripPlan([scheme("pm-kisan"), scheme("pmfby"), scheme("kcc")], "en");
  const docs = plan.map((r) => r.doc);
  assert.equal(new Set(docs).size, docs.length, "no duplicates");
  assert.ok(plan[0].count >= 2 && plan.every((r, i) => i === 0 || plan[i - 1].count >= r.count));
  const total = [scheme("pm-kisan"), scheme("pmfby"), scheme("kcc")].reduce((n, s) => n + s.docs.length, 0);
  assert.ok(plan.length < total, "combining saves paper");
});
console.log(`${passed} ux tests passed`);
