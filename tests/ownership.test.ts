import assert from "node:assert/strict";
import { parseProfile, parseTenure, parseTenureAnswer } from "../src/parser";
import { evaluate, explainMisses, familyOwnsLand, matchSchemes } from "../src/matcher";
import { ruleTurn } from "../src/dialog/rules";
import { nextSlot } from "../src/slots";
import { SCHEMES } from "../src/schemes";
import type { Profile } from "../src/types";

/** Land ownership: PM-KISAN needs land the family OWNS. Rented acres alone must never qualify, and unknown must never become confirmed. */
let n = 0;
const test = (name: string, fn: () => void) => { try { fn(); n++; } catch (e) { console.error("  FAIL", name, "\n", e); process.exitCode = 1; } };
const kisan = SCHEMES.find((s) => s.id === "pm-kisan")!;
const status = (p: Profile) => evaluate(kisan, p).status;
const listed = (p: Profile) => matchSchemes(p, 8).some((s) => s.id === "pm-kisan");

// each row: what was said, what the profile must hold, and what PM-KISAN must do
const CASES: Array<[string, string, Partial<Profile>, "eligible" | "almost" | "no"]> = [
  ["en owner", "I am a farmer. I own two acres", { landTenure: "owned", ownedAcres: 2, landAcres: 2 }, "eligible"],
  ["en tenant", "I am a farmer. I rent two acres", { landTenure: "leased", leasedAcres: 2, landAcres: 2 }, "no"],
  ["en tenant (lease)", "I am a farmer and I lease two acres", { landTenure: "leased", landAcres: 2 }, "no"],
  ["en mixed, owned first", "We own one acre and lease another", { landTenure: "both", ownedAcres: 1, leasedAcres: 1, landAcres: 2 }, "eligible"],
  ["en mixed, leased first", "We lease one acre and own another", { landTenure: "both", ownedAcres: 1, leasedAcres: 1, landAcres: 2 }, "eligible"],
  ["en unsure", "I'm not sure whose name is on the record", { landTenure: "unsure" }, "almost"],
  ["ta tenant", "நான் விவசாயி. இரண்டு ஏக்கர் குத்தகை நிலம்", { landTenure: "leased", leasedAcres: 2 }, "no"],
  ["ta owner", "நான் விவசாயி. இரண்டு ஏக்கர் சொந்த நிலம்", { landTenure: "owned", ownedAcres: 2 }, "eligible"],
  ["ta no owned land", "குத்தகைதான். எங்க குடும்பத்துக்குச் சொந்த நிலம் இல்லை.", { landTenure: "leased" }, "no"],
  ["ta mixed correction", "ஒரு திருத்தம். எங்க குடும்பத்துக்குச் சொந்தமா ஒரு ஏக்கர் இருக்கு. இன்னொரு ஏக்கர் குத்தகை.", { landTenure: "both", ownedAcres: 1, leasedAcres: 1, landAcres: 2 }, "eligible"],
  ["hi owner", "mere paas do acre apni zameen hai", { landTenure: "owned", ownedAcres: 2 }, "eligible"],
  ["hi tenant", "hum kiraye pe do acre kheti karte hain", { landTenure: "leased", leasedAcres: 2 }, "no"],
  ["tanglish tenant", "naan vivasayi, rendu acre kuthagai nilam", { landTenure: "leased" }, "no"],
];
for (const [name, said, want, st] of CASES) test(`tenure: ${name}`, () => {
  const parsed = parseProfile(said);
  for (const [k, v] of Object.entries(want)) assert.equal((parsed as Record<string, unknown>)[k], v, `${k} from "${said}": got ${JSON.stringify(parsed)}`);
  const p: Profile = { taxpayer: false, occupation: "farmer", ...parsed }; // Isolate ownership; unknown tax is tested in inference.test.ts.
  assert.equal(status(p), st, said);
  assert.equal(listed(p), st === "eligible", "listed only when confirmed");
});

test("acres alone (an old saved profile) are no evidence of ownership: possible, never confirmed", () => {
  const legacy: Profile = { occupation: "farmer", landAcres: 2, income: "low", state: "TN" };
  assert.equal(familyOwnsLand(legacy), undefined);
  assert.equal(status(legacy), "almost");
  assert.ok(!listed(legacy));
  assert.ok(explainMisses(legacy, 8).some((m) => m.scheme.id === "pm-kisan"), "shown as a possible match to check");
});

test("owning and leasing are compatible; unknown is never promoted to confirmed", () => {
  for (const t of ["unsure", undefined] as const) assert.notEqual(status({ occupation: "farmer", landAcres: 2, landTenure: t }), "eligible");
  assert.equal(familyOwnsLand({ occupation: "farmer", landTenure: "both" }), true);
  assert.equal(familyOwnsLand({ occupation: "farmer", landAcres: 0 }), false);
});

test("a tenant-only answer is explained, not hidden: the failed condition names owned land", () => {
  const r = evaluate(kisan, { occupation: "farmer", landAcres: 2, landTenure: "leased" });
  assert.match(r.failed.map((x) => x.en).join(" "), /owned by the family|owned/i);
  assert.match(r.failed.map((x) => x.ta).join(" "), /குத்தகை/);
});

test("the correction reverses in both directions, and the list follows", () => {
  const base: Profile = { taxpayer: false, occupation: "farmer", landAcres: 2, income: "low", state: "TN" };
  const tenant = { ...base, ...parseProfile("We lease it, our family owns no farmland") };
  assert.ok(!listed(tenant));
  const corrected = { ...tenant, ...parseProfile("Correction. Our family owns one acre and leases one") };
  assert.ok(listed(corrected), "owner after the correction");
  const back = { ...corrected, ...parseProfile("Actually we only lease, we own nothing") };
  assert.ok(!listed(back), "tenant again after the second correction");
});

test("the correction words are recognised as a correction by the rules", () => {
  for (const t of ["ஒரு திருத்தம். எங்க குடும்பத்துக்குச் சொந்தமா ஒரு ஏக்கர் இருக்கு. இன்னொரு ஏக்கர் குத்தகை.", "Correction. Our family owns one acre and leases one."]) {
    const r = ruleTurn({ transcript: t, lang: "ta", facts: {}, asking: "tenure", candidates: [] });
    assert.equal(r.intent, "correction", t);
    assert.equal(r.facts.landTenure, "both");
  }
});

test("the ownership question is asked right after acres, only of farmers, and 'not sure' is remembered", () => {
  const farmer: Profile = { name: "A", need: "any", age: 40, occupation: "farmer", landAcres: 2 };
  assert.equal(nextSlot(farmer), "tenure");
  assert.equal(nextSlot({ ...farmer, landTenure: "unsure" }), "income");
  assert.equal(nextSlot({ name: "A", need: "any", age: 40, occupation: "worker" }), "income");
  assert.equal(parseTenureAnswer("தெரியாது")?.landTenure, "unsure");
  assert.equal(parseTenureAnswer("not sure")?.landTenure, "unsure");
  assert.equal(parseTenureAnswer("both")?.landTenure, "both");
  assert.equal(parseTenureAnswer("blue"), undefined);
});

test("non-farming sentences never produce a tenure", () => {
  for (const t of ["I am 45 years old", "I don't know", "my husband died", "எனக்கு 60 வயது"]) assert.equal(parseTenure(t).landTenure, undefined, t);
});

console.log(`${n} ownership tests passed`);

test("Tamil word order: 'ஒரு ஏக்கர் சொந்தம், இன்னொரு ஏக்கர் குத்தகை' is one owned + one leased = two acres", () => {
  const p = parseProfile("ஒரு திருத்தம். ஒரு ஏக்கர் சொந்தம், இன்னொரு ஏக்கர் குத்தகை");
  assert.deepEqual([p.landTenure, p.ownedAcres, p.leasedAcres, p.landAcres], ["both", 1, 1, 2]);
});
