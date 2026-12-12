import assert from "node:assert/strict";
import { SCHEMES } from "../src/schemes";
import { combine } from "../src/sheet";

const get = (id: string) => SCHEMES.find((s) => s.id === id)!;
const labels = { still: "Still to check", src: "Source and date", fees: "Fees", checked: "checked", unverified: "Not fully verified", shield: "Ask for a receipt" };
const test = (n: string, f: () => void) => { try { f(); console.log("  ok  ", n); } catch (e) { console.log("  FAIL", n); throw e; } };
const a = get("pm-kisan"), b = get("kcc");
const pr = { occupation: "farmer" as const, landAcres: 2, landTenure: "owned" as const };

test("two schemes: shared documents appear once, each scheme's own documents stay", () => {
  const c = combine([a, b], pr, "en", labels);
  assert.equal(new Set(c.docs).size, c.docs.length, "no duplicates");
  for (const d of [...a.docs, ...b.docs]) assert.ok(c.docs.includes(d.en), d.en);
  assert.equal(c.names.length, 2);
});
test("removing a scheme drops only the documents it alone needed", () => {
  const both = combine([a, b], pr, "en", labels).docs;
  const justB = combine([b], pr, "en", labels).docs;
  const onlyA = a.docs.map((d) => d.en).filter((d) => !b.docs.some((x) => x.en === d));
  for (const d of onlyA) { assert.ok(both.includes(d)); assert.ok(!justB.includes(d), "dropped: " + d); }
  const shared = a.docs.map((d) => d.en).filter((d) => b.docs.some((x) => x.en === d));
  for (const d of shared) assert.ok(justB.includes(d), "kept shared: " + d);
});
test("source, check date and fee note are on the combined sheet for every scheme", () => {
  const c = combine([a, b], pr, "en", labels);
  const src = c.extras.find((x) => x.title === "Source and date")!.lines.join("|");
  assert.ok(src.includes(a.source) && src.includes(b.source) && src.includes(a.verified));
  assert.ok(c.extras.some((x) => x.title === "Fees"));
});
test("open questions are tagged with their scheme when two are shown", () => {
  const unsure = { occupation: "farmer" as const, landAcres: 2 };
  const c = combine([a, b], unsure, "en", labels);
  const still = c.extras.find((x) => x.title === "Still to check")!.lines;
  assert.ok(still.some((l) => l.startsWith(a.name.en + ":")));
});
console.log("sheet tests passed");
