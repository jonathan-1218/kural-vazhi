import assert from "node:assert/strict";
import { evaluate, explainMisses, matchSchemes, whyMatch } from "../src/matcher";
import { SCHEMES } from "../src/schemes";
import type { Eligibility, Profile, Scheme } from "../src/types";

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed++; console.log("  ok  ", name); };
const L = (en: string) => ({ en, ta: en, hi: en });
const mk = (elig: Eligibility, extra: Partial<Scheme> = {}): Scheme => ({
  id: "t", order: 0, category: "farmers", name: L("T"), benefit: L("b"), docs: [], apply: L("a"), conditions: [], elig,
  source: "x", portal: "x", verified: "2025-01-01", needsVerification: false, ...extra,
});
type Row = [string, Eligibility, Profile, string, Partial<Scheme>?];

// status per rule key: pass / fail / unknown, including the "almost" edges
const ROWS: Row[] = [
  ["age in range", { minAge: 18, maxAge: 40 }, { age: 30 }, "eligible"],
  ["age at lower bound", { minAge: 18, maxAge: 40 }, { age: 18 }, "eligible"],
  ["age at upper bound", { minAge: 18, maxAge: 40 }, { age: 40 }, "eligible"],
  ["age 5 over the limit is almost", { minAge: 18, maxAge: 40 }, { age: 45 }, "almost"],
  ["age 6 over the limit is no", { minAge: 18, maxAge: 40 }, { age: 46 }, "no"],
  ["age 5 under the minimum is almost", { minAge: 18, maxAge: 40 }, { age: 13 }, "almost"],
  ["young scheme, unknown age stays to check", { minAge: 18, maxAge: 40 }, {}, "almost"],
  ["old-age scheme, age unknown, is almost (askable)", { minAge: 60 }, {}, "almost"],
  ["old-age scheme, elderly is eligible", { minAge: 60 }, { elderly: true }, "eligible"],
  ["old-age scheme, age 45 is 15 away", { minAge: 60 }, { age: 45 }, "no"],
  ["old-age scheme, age 57 is almost", { minAge: 60 }, { age: 57 }, "almost"],
  ["elderly cannot be in a youth scheme", { maxAge: 30 }, { elderly: true }, "no"],
  ["elderly with min 70 is unknown, so almost", { minAge: 70 }, { elderly: true }, "almost"],
  ["max-only age ok", { maxAge: 30 }, { age: 20 }, "eligible"],
  ["gender match", { gender: "female" }, { gender: "female" }, "eligible"],
  ["gender mismatch", { gender: "female" }, { gender: "male" }, "no"],
  ["gender unknown needs the fact", { gender: "female" }, {}, "almost"],
  ["widow implies female", { gender: "female" }, { widow: true }, "eligible"],
  ["pregnant implies female", { gender: "female" }, { pregnant: true }, "eligible"],
  ["male scheme gender text", { gender: "male" }, { gender: "male" }, "eligible"],
  ["transgender scheme", { gender: "transgender" }, { gender: "transgender" }, "eligible"],
  ["widow pass", { widow: true }, { widow: true }, "eligible"],
  ["widow fail", { widow: true }, { widow: false }, "no"],
  ["widow unknown", { widow: true }, {}, "almost"],
  ["disability pass", { disability: true }, { disability: true }, "eligible"],
  ["disability unknown", { disability: true }, {}, "almost"],
  ["pregnant pass", { pregnant: true }, { pregnant: true }, "eligible"],
  ["girl child pass", { girlChild: true }, { girlChild: true }, "eligible"],
  ["girl child fail", { girlChild: true }, { girlChild: false }, "no"],
  ["student by child", { student: true }, { studentChild: true }, "eligible"],
  ["student by job", { student: true }, { jobId: "student" }, "eligible"],
  ["student unknown", { student: true }, {}, "almost"],
  ["min disability met", { minDisability: 40 }, { disabilityPercent: 50 }, "eligible"],
  ["min disability not met", { minDisability: 40 }, { disabilityPercent: 30 }, "no"],
  ["min disability: said no disability", { minDisability: 40 }, { disability: false }, "no"],
  ["min disability unknown, askable", { minDisability: 40 }, {}, "almost"],
  ["bpl: low income is not a BPL card", { bpl: true }, { income: "low" }, "almost"],
  ["bpl: a low figure is not a BPL card either", { bpl: true }, { incomeAmount: 90000 }, "almost"],
  ["income does not prove BPL status", { bpl: true }, { incomeAmount: 200000 }, "almost"],
  ["income band does not prove BPL status", { bpl: true }, { income: "medium" }, "almost"],
  ["bpl unknown, askable", { bpl: true }, {}, "almost"],
  ["max income amount ok", { maxIncome: 250000 }, { incomeAmount: 200000 }, "eligible"],
  ["max income amount over is almost", { maxIncome: 250000 }, { incomeAmount: 300000 }, "almost"],
  ["max income high band, low limit, is almost", { maxIncome: 250000 }, { income: "high" }, "almost"],
  ["max income high band, big limit, no figure: still to check", { maxIncome: 800000 }, { income: "high" }, "almost"],
  ["max income unknown never passes", { maxIncome: 250000 }, {}, "almost"],
  ["max income exactly at the limit passes", { maxIncome: 250000 }, { incomeAmount: 250000 }, "eligible"],
  ["max income one rupee over is almost", { maxIncome: 250000 }, { incomeAmount: 250001 }, "almost"],
  ["max income medium band, unknown figure, stays to check", { maxIncome: 250000 }, { income: "medium" }, "almost"],
  ["occupation by jobId", { occupations: ["farmer"] }, { jobId: "farmer" }, "eligible"],
  ["occupation by farmer type", { occupations: ["farmer"] }, { occupation: "farmer" }, "eligible"],
  ["occupation other fails", { occupations: ["farmer"] }, { occupation: "other" }, "no"],
  ["occupation unknown needs the fact", { occupations: ["farmer"] }, {}, "almost"],
  ["generic worker matches worker scheme", { occupations: ["worker", "construction"] }, { occupation: "worker" }, "eligible"],
  ["generic worker not in construction-only", { occupations: ["construction"] }, { occupation: "worker" }, "no"],
  ["specific job matches", { occupations: ["tailor"] }, { jobId: "tailor" }, "eligible"],
  ["land owner: family owns the acres", { landOwner: true }, { occupation: "farmer", landAcres: 2, landTenure: "owned" }, "eligible"],
  ["land owner: owned and leased together still qualifies", { landOwner: true }, { occupation: "farmer", landAcres: 2, landTenure: "both", ownedAcres: 1, leasedAcres: 1 }, "eligible"],
  ["land owner: tenant-only fails, whatever the acres", { landOwner: true }, { occupation: "farmer", landAcres: 2, landTenure: "leased", leasedAcres: 2 }, "no"],
  ["land owner: acres alone are no evidence of ownership", { landOwner: true }, { occupation: "farmer", landAcres: 2 }, "almost"],
  ["land owner: 'not sure whose name' stays uncertain", { landOwner: true }, { occupation: "farmer", landAcres: 2, landTenure: "unsure" }, "almost"],
  ["zero acres fails", { landOwner: true }, { landAcres: 0 }, "no"],
  ["farmer, land and holding unknown: a possible match, to check", { landOwner: true }, { occupation: "farmer" }, "almost"],
  ["non-farmer, acres unknown, fails", { landOwner: true }, { occupation: "worker" }, "almost"],
  ["nothing known, land unknown", { landOwner: true }, {}, "almost"],
  ["community match", { community: ["SC", "ST"] }, { community: "SC" }, "eligible"],
  ["community mismatch", { community: ["SC", "ST"] }, { community: "BC" }, "no"],
  ["community unknown is askable", { community: ["SC", "ST"] }, {}, "almost"],
  ["TN scheme, TN resident", {}, { state: "TN" }, "eligible", { state: "TN" }],
  ["TN scheme, other state", {}, { state: "other" }, "no", { state: "TN" }],
  ["TN scheme, state unknown is askable", {}, {}, "almost", { state: "TN" }],
  ["two failures never almost", { minAge: 18, maxAge: 40, gender: "female" }, { age: 42, gender: "male" }, "no"],
  ["no rules at all", {}, {}, "eligible"],
];
for (const [name, elig, p, want, extra] of ROWS) test(`evaluate: ${name}`, () => assert.equal(evaluate(mk(elig, extra), p).status, want));

test("evaluate: reasons carry only known facts, missing and failed carry the sentence in 3 languages", () => {
  const r = evaluate(mk({ minAge: 18, maxAge: 40, community: ["SC"], gender: "female" }), { age: 45, gender: "female" });
  assert.equal(r.status, "almost");
  assert.equal(r.failed.length, 1);
  assert.match(r.failed[0].en, /18 to 40/);
  assert.match(r.failed[0].ta, /18/);
  assert.match(r.failed[0].hi, /18/);
  assert.match(r.missing[0].en, /SC/);
  assert.ok(r.reasons.some((x) => /woman/.test(x.en)));
});

test("evaluate: score counts group rules double and ignores state; target counts group rules", () => {
  const r = evaluate(mk({ widow: true, minAge: 18 }), { widow: true, age: 30 });
  assert.equal(r.target, 1);
  assert.equal(r.score, 3); // widow + age + widow-as-target
  assert.equal(evaluate(mk({}, { state: "TN" }), { state: "TN" }).score, 0);
});

test("evaluate: income fact only when income was given; limits are written in Indian digit grouping", () => {
  assert.equal(evaluate(mk({ maxIncome: 250000 }), {}).reasons.length, 0);
  assert.equal(evaluate(mk({ maxIncome: 250000 }), { income: "low" }).reasons.length, 0);
  assert.match(evaluate(mk({ maxIncome: 250000 }), { incomeAmount: 400000 }).failed[0].en, /2,50,000/);
});

test("evaluate: an unknown occupation code is shown as is", () => {
  assert.match(evaluate(mk({ occupations: ["farmer", "mystery"] }), { occupation: "other" }).failed[0].en, /mystery/);
});

// ranking, relevance, caps
const farmer: Profile = { occupation: "farmer", landAcres: 2, landTenure: "owned", age: 40, taxpayer: false, incomeAmount: 90000, income: "low", state: "TN" };
const ids = (xs: Scheme[]) => xs.map((s) => s.id);

test("matchSchemes: farmer gets pm-kisan, capped at 5", () => {
  const out = ids(matchSchemes(farmer));
  assert.ok(out.includes("pm-kisan"));
  assert.ok(out.length <= 5);
});

test("matchSchemes: limit is respected and ignoreNeed widens the pool", () => {
  assert.equal(matchSchemes(farmer, 2).length, 2);
  const withNeed = { ...farmer, need: "pension" };
  assert.notDeepEqual(ids(matchSchemes(withNeed)), ids(matchSchemes(withNeed, 5, true)));
  assert.ok(ids(matchSchemes(withNeed, 50, true)).includes("pm-kisan"));
});

test("matchSchemes: a named need restricts to its categories", () => {
  assert.ok(!ids(matchSchemes({ ...farmer, need: "pension" }, 50)).includes("pm-kisan"));
  assert.ok(ids(matchSchemes({ ...farmer, need: "farm" }, 50)).includes("pm-kisan"));
});

test("matchSchemes: with nothing known, group-only schemes never appear", () => {
  const out = matchSchemes({}, 50);
  assert.equal(out.length, 0); // No age-limited insurance can pass without an age.
  const GROUP = ["widow", "disability", "pregnant", "gender", "occupations", "landOwner", "community", "student", "girlChild", "minDisability"];
  for (const s of out) assert.equal(Object.keys(s.elig).filter((k) => GROUP.includes(k)).length, 0, s.id);
});

test("matchSchemes: deterministic, specific schemes first", () => {
  assert.deepEqual(ids(matchSchemes(farmer, 20)), ids(matchSchemes(farmer, 20)));
  const evals = matchSchemes(farmer, 20).map((s) => evaluate(s, farmer));
  for (let i = 1; i < evals.length; i++) assert.ok(evals[i - 1].score >= evals[i].score, evals[i].scheme.id);
});

test("matchSchemes: men never see women-only schemes", () => {
  for (const s of matchSchemes({ gender: "male", age: 30 }, 50)) assert.notEqual(s.elig.gender, "female", s.id);
});

test("explainMisses: missing facts are prefixed, capped at 3, in 3 languages", () => {
  const m = explainMisses({ occupation: "farmer" });
  assert.ok(m.length > 0 && m.length <= 3);
  for (const x of m) { assert.match(x.reason.en, /^Missing: /); assert.match(x.reason.ta, /^தெரிய வேண்டியது: /); assert.match(x.reason.hi, /^जानना बाकी: /); }
  assert.equal(explainMisses({ occupation: "farmer" }, 1).length, 1);
});

test("explainMisses: the prefix is Missing only when nothing failed", () => {
  const p: Profile = { occupation: "farmer", landAcres: 2, age: 40, income: "high", incomeAmount: 3000000, state: "TN" };
  const m = explainMisses(p, 50);
  assert.ok(m.length > 0);
  for (const x of m) assert.equal(/^Missing: /.test(x.reason.en), evaluate(x.scheme, p).failed.length === 0, x.scheme.id);
});

test("explainMisses: never lists an eligible scheme", () => {
  const e = new Set(ids(matchSchemes(farmer, 100)));
  for (const x of explainMisses(farmer, 10)) assert.ok(!e.has(x.scheme.id));
});

test("whyMatch: lists known facts only, undefined when none", () => {
  const pk = SCHEMES.find((s) => s.id === "pm-kisan")!;
  assert.match(whyMatch(pk, farmer, "en", "Because")!, /^Because: /);
  assert.match(whyMatch(pk, farmer, "ta", "ஏனெனில்")!, /^ஏனெனில்: /);
  assert.equal(whyMatch(mk({}), {}, "en", "Because"), undefined);
});

console.log(`${passed} matcher tests passed`);
