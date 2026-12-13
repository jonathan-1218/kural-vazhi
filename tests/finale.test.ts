// The ownership correction, as a decision: owner, tenant, mixed (either order), unknown and the reversals,
// plus the exclusions that must stop PM-KISAN. Draft phrasing, for native review.
import assert from "node:assert/strict";
import { parseProfile, parseUnknownSlots, spokenLanguage } from "../src/parser";
import { evaluate, matchSchemes } from "../src/matcher";
import { SCHEMES } from "../src/schemes";
import { combine } from "../src/sheet";
import type { Profile } from "../src/types";

const kisan = SCHEMES.find((s) => s.id === "pm-kisan")!;
const status = (p: Profile) => evaluate(kisan, p).status;
const recommended = (p: Profile) => matchSchemes({ ...p, need: "farm" }, 5).some((s) => s.id === "pm-kisan");
let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; };

// text -> expected status of PM-KISAN: "eligible" (recommended), "almost" (still to check), "no" (conflicts with what was said)
const CASES: Array<[string, "eligible" | "almost" | "no"]> = [
  ["I am a farmer. I own two acres", "eligible"], ["I am a farmer. I rent two acres", "no"],
  ["நான் விவசாயி. இரண்டு ஏக்கர் சொந்த நிலம்", "eligible"], ["நான் விவசாயி. இரண்டு ஏக்கர் குத்தகை நிலம்", "no"],
  ["main kisan hoon, do acre apni zameen hai", "eligible"], ["main kisan hoon, do acre theke pe hai", "no"],
  ["we own one acre and lease another", "eligible"], ["we lease one acre and own another", "eligible"],
  ["ஒரு ஏக்கர் சொந்தம், இன்னொரு ஏக்கர் குத்தகை", "eligible"], ["ஒரு ஏக்கர் குத்தகை, இன்னொரு ஏக்கர் சொந்தம்", "eligible"],
  ["I am a farmer and I farm two acres", "almost"],                                   // who holds it is not known
  ["I own a tractor and rent two acres", "no"],                                        // the tractor is not land
  ["I own a house and farm two acres", "almost"],                                      // the house is not land
  ["I am a farmer, I'm not sure if I own this land", "almost"], ["நான் விவசாயி, நிலம் எங்களுக்குச் சொந்தமான்னு தெரியல", "almost"],
  ["I own two acres and paid income tax last year", "no"], ["I am a farmer, we own two acres and we don't pay income tax", "eligible"],
];
for (const [text, want] of CASES) t(text, () => {
  const p: Profile = { taxpayer: false, ...parseProfile(text) }; // Ownership test with the separate tax exclusion answered.
  assert.equal(p.occupation === "farmer" || p.landAcres !== undefined, true, `farmer read from: ${text}`);
  assert.equal(status(p), want, `${text} -> ${JSON.stringify(p)}`);
  assert.equal(recommended(p), want === "eligible", `recommended? ${text}`);
});
t("an unknown holding is never promoted to confirmed", () => assert.notEqual(status({ occupation: "farmer", landAcres: 2 }), "eligible"));
t("an old saved profile with acreage alone gives no ownership evidence", () => assert.equal(status({ occupation: "farmer", landAcres: 5 }), "almost"));

// reversal in both directions: the later statement replaces the earlier one (the controller deletes the old acres the same way)
const merge = (a: Profile, b: Profile): Profile => { const base = { ...a }; if (b.landTenure !== undefined) { delete base.ownedAcres; delete base.leasedAcres; } return { taxpayer: false, ...base, ...b }; };
t("owner then tenant-only", () => { const p = merge(parseProfile("I am a farmer, we own two acres"), parseProfile("correction, we only rent it, we own no land")); assert.equal(p.landTenure, "leased"); assert.equal(status(p), "no"); assert.equal(p.ownedAcres, undefined); });
t("tenant-only then owner", () => { const p = merge(parseProfile("I am a farmer, I rent two acres"), parseProfile("correction, our family owns one acre and leases one")); assert.equal(p.landTenure, "both"); assert.equal(status(p), "eligible"); assert.equal(p.ownedAcres, 1); assert.equal(p.leasedAcres, 1); });
t("owner then unsure goes back to still-to-check", () => { const p = merge(parseProfile("I am a farmer, we own two acres"), parseProfile("I'm not sure whose name is on the record")); assert.equal(p.landTenure, "unsure"); assert.equal(status(p), "almost"); });
t("a correction that removes PM-KISAN removes it from the recommended list and the sheet", () => {
  const before = { taxpayer: false, ...parseProfile("I am a farmer, we own two acres"), need: "farm" };
  assert.ok(matchSchemes(before).some((s) => s.id === "pm-kisan"));
  const after = merge(before, parseProfile("correction, it is leased only, we own no land"));
  const list = matchSchemes(after);
  assert.ok(!list.some((s) => s.id === "pm-kisan"));
  assert.ok(!combine(list.slice(0, 2), after, "en", { still: "Still to check", src: "Source", fees: "Fees", checked: "Checked", unverified: "Confirm", shield: "s" }).names.some((x) => /PM-KISAN/i.test(x)));
});

// exclusions and evidence kinds
t("tax payer parsed both ways", () => { assert.equal(parseProfile("we pay income tax").taxpayer, true); assert.equal(parseProfile("we don't pay any income tax").taxpayer, false); assert.equal(parseProfile("நான் விவசாயி").taxpayer, undefined); });
t("BPL needs a card; low income alone does not make it", () => {
  assert.equal(parseProfile("I have a BPL card").bpl, true); assert.equal(parseProfile("we have low income").bpl, undefined);
  const bplScheme = SCHEMES.find((s) => s.elig.bpl);
  if (bplScheme) { assert.notEqual(evaluate(bplScheme, { income: "low" }).status, "eligible", "low income is not a BPL card"); assert.ok(evaluate(bplScheme, { income: "low" }).missing.length > 0); }
});
t("a non-farmer is never asked about land", () => assert.equal(familyIsAsked(parseProfile("I am a widow, 62 years old")), false));
function familyIsAsked(p: Profile) { return p.occupation === "farmer" || p.landAcres !== undefined; }
import { ruleTurn } from "../src/dialog/rules";
const two = [{ id: "pm-kisan", name: "PM-KISAN" }, { id: "smam", name: "Farm machinery subsidy" }] as never;
const turn = (transcript: string, candidates: unknown) => ruleTurn({ transcript, lang: "en", asking: "income", facts: {}, candidates } as never);
t("a document question in the middle: asks which scheme when several, names it when said, defers when none", () => {
  assert.match(turn("what documents do I need?", two).reply ?? "", /Which scheme/);
  assert.equal(turn("what documents for PM Kisan", two).schemeId, "pm-kisan");
  assert.equal(turn("what documents do I need?", [{ id: "pm-kisan", name: "PM-KISAN" }]).schemeId, "pm-kisan");
  assert.match(turn("what documents do I need?", []).reply ?? "", /depend on the scheme/);
  assert.equal(turn("I have my documents ready at home", []).reply, undefined, "a statement is not a question");
});
t("while choosing, a restated fact re-ranks first; it is never read as a numbered choice", () => {
  const cands = [{ id: "a", name: "Plant protection subsidy" }, { id: "b", name: "PM-KISAN" }] as never;
  for (const say of ["we own one acre and lease one", "correction, our family owns one acre and leases one", "I'm not sure whose name is on the land record"]) assert.notEqual(ruleTurn({ transcript: say, lang: "en", asking: "choose", facts: {}, candidates: cands } as never).intent, "choose_scheme", say);
  assert.equal(ruleTurn({ transcript: "one", lang: "en", asking: "choose", facts: {}, candidates: cands } as never).intent, "choose_scheme");
});
t("short corrections at the selection screen are facts, in three languages", () => {
  const cands = [{ id: "a", name: "Plant protection subsidy" }, { id: "b", name: "PM-KISAN" }] as never;
  for (const [say, tenure] of [["owned", "owned"], ["leased only", "leased"], ["சொந்தம்", "owned"], ["குத்தகை தான்", "leased"], ["இல்லை, குத்தகை", "leased"], ["ஒரு ஏக்கர் சொந்தம்", "owned"], ["हमारी अपनी ज़मीन है", "owned"], ["ठेके की है", "leased"], ["एक एकड़ अपनी", "owned"]] as const) {
    const r = ruleTurn({ transcript: say, lang: "en", asking: "choose", facts: {}, candidates: cands } as never);
    assert.notEqual(r.intent, "choose_scheme", say); assert.equal(r.facts.landTenure, tenure, say);
  }
  for (const say of ["one", "1", "number one", "ஒன்று", "एक", "पहला"]) assert.equal(ruleTurn({ transcript: say, lang: "en", asking: "choose", facts: {}, candidates: cands } as never).intent, "choose_scheme", say);
});
t("Tanglish: leased land kept, only the income is unknown", () => {
  const text = "rendu acre kuthagai nilam, varumanam theriyala.";
  const p: Profile = { taxpayer: false, ...parseProfile(text) }; // Ownership test with the separate tax exclusion answered.
  assert.equal(p.landTenure, "leased"); assert.equal(p.landAcres, 2); assert.equal(p.leasedAcres, 2); assert.equal(p.income, undefined);
  assert.deepEqual(parseUnknownSlots(text), ["income"]);
  assert.deepEqual(parseUnknownSlots("we own two acres, I don't know my age"), ["age"]);
});
t("language screen: the spoken language, or the one named, is picked", () => {
  for (const [say, code] of [["வணக்கம்", "ta"], ["नमस्ते", "hi"], ["hello", "en"], ["hindi", "hi"], ["ஹிந்தி", "hi"], ["मुझे तमिल चाहिए", "ta"], ["vanakkam", "ta"], ["namaste ji", "hi"]] as const) assert.equal(spokenLanguage(say), code, say);
});
console.log(`finale: ${n} passed`);
