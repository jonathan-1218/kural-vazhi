/** Runs the ownership cases against whichever source tree ROOT points at (baseline or current) and prints a markdown table. */
import path from "node:path";
const root = path.resolve(process.env.ROOT ?? ".");
const { parseProfile } = await import(path.join(root, "src/parser.ts"));
const { evaluate, matchSchemes, explainMisses } = await import(path.join(root, "src/matcher.ts"));
const { SCHEMES } = await import(path.join(root, "src/schemes.ts"));
const kisan = SCHEMES.find((s: { id: string }) => s.id === "pm-kisan");
type Row = [string, string[], "eligible" | "almost" | "no"];
const CASES: Row[] = [
  ["owner", ["I am a farmer. I own two acres"], "eligible"],
  ["tenant only", ["I am a farmer. I rent two acres"], "no"],
  ["tenant only (Tamil)", ["நான் விவசாயி. இரண்டு ஏக்கர் குத்தகை நிலம்"], "no"],
  ["owner (Tamil)", ["நான் விவசாயி. இரண்டு ஏக்கர் சொந்த நிலம்"], "eligible"],
  ["mixed, owned first", ["I am a farmer. We own one acre and lease another"], "eligible"],
  ["mixed, leased first", ["I am a farmer. We lease one acre and own another"], "eligible"],
  ["unknown (acres only)", ["I am a farmer with 2 acres"], "almost"],
  ["not sure whose name", ["I am a farmer with 2 acres", "I'm not sure whose name is on the record"], "almost"],
  ["owner, then corrected to tenant", ["I am a farmer. I own two acres", "Correction: we only lease, our family owns nothing"], "no"],
  ["tenant, then corrected to mixed", ["I am a farmer. I rent two acres", "Correction. Our family owns one acre and leases another"], "eligible"],
];
console.log(`| Case | Expected | Actual | Spoken reason (en) | Documents |\n|---|---|---|---|---|`);
let bad = 0, tenantRecommended = 0, unknownConfirmed = 0;
for (const [name, said, want] of CASES) {
  let p: Record<string, unknown> = {};
  for (const t of said) p = { ...p, ...parseProfile(t) };
  const r = evaluate(kisan, p);
  const listed = matchSchemes(p, 8).some((s: { id: string }) => s.id === "pm-kisan");
  const actual = listed ? "eligible" : explainMisses(p, 8).some((m: { scheme: { id: string } }) => m.scheme.id === "pm-kisan") ? "almost" : "no";
  if (actual !== want) bad++;
  if (name.startsWith("tenant") && listed && want === "no") tenantRecommended++;
  if (want === "almost" && listed) unknownConfirmed++;
  const reason = actual === "eligible" ? "recommended" : (r.failed[0] ?? r.missing[0])?.en ?? "";
  console.log(`| ${name} | ${want} | ${actual}${actual === want ? "" : " ✗"} | ${reason} | ${kisan.docs.map((d: { en: string }) => d.en).join("; ")} |`);
}
console.log(`\nMismatches: ${bad}/${CASES.length}. Tenant-only profiles recommended: ${tenantRecommended}. Unknowns promoted to confirmed: ${unknownConfirmed}.`);
