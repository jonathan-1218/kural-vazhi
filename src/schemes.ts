import type { Eligibility, L3, Scheme } from "./types";
import shared from "../data/schemes/_shared.json";
import farmers from "../data/schemes/farmers.json";
import women from "../data/schemes/women.json";
import pension from "../data/schemes/pension.json";
import students from "../data/schemes/students.json";
import health from "../data/schemes/health.json";
import workers from "../data/schemes/workers.json";
import housing from "../data/schemes/housing.json";
import disability from "../data/schemes/disability.json";
import livelihood from "../data/schemes/livelihood.json";
import social from "../data/schemes/social.json";
import fisheries from "../data/schemes/fisheries.json";

/**
 * Scheme pool, loaded from data/schemes/*.json. Every record was checked against the official page in `sourceUrl`
 * on `lastVerified`. Facts we could not confirm are flagged `needsVerification`, and the app then tells the person
 * to confirm at the office. Run `npm run validate:schemes` after editing the data.
 */
export interface RawScheme {
  id: string; category: string; level: "central" | "state"; state: string | null;
  name: L3; benefit: L3; eligibility: Eligibility; conditions?: L3[];
  documents: Array<string | L3>; howToApply: string | L3;
  officialPortal: string; sourceUrl: string; lastVerified: string;
  confidence: "high" | "medium" | "low"; needsVerification: boolean; notes: string;
}

export const CATEGORIES = ["farmers", "women", "pension", "students", "health", "workers", "housing", "disability", "livelihood", "social", "fisheries"] as const;
export const RAW: RawScheme[] = ([farmers, women, pension, students, health, workers, housing, disability, livelihood, social, fisheries] as unknown as RawScheme[][]).flat();

const DOCS = shared.documents as Record<string, L3>;
const HOW = shared.howToApply as Record<string, L3>;
const resolve = (x: string | L3, table: Record<string, L3>, what: string, id: string): L3 => {
  if (typeof x !== "string") return x;
  const v = table[x];
  if (!v) throw new Error(`${id}: unknown ${what} code "${x}"`);
  return v;
};

const CONFIRM: L3 = {
  en: "Some details are not fully confirmed: please check at the office.",
  ta: "சில விவரங்கள் முழுமையாக உறுதி செய்யப்படவில்லை: அலுவலகத்தில் உறுதி செய்யுங்கள்.",
  hi: "कुछ जानकारी पूरी तरह पक्की नहीं है: कृपया दफ़्तर में पुष्टि करें।",
};
const addConfirm = (b: L3): L3 => ({ en: `${b.en} ${CONFIRM.en}`, ta: `${b.ta} ${CONFIRM.ta}`, hi: `${b.hi} ${CONFIRM.hi}` });

export const SCHEMES: Scheme[] = RAW.map((r, i) => ({
  id: r.id,
  order: i,
  category: r.category,
  name: r.name,
  benefit: r.needsVerification ? addConfirm(r.benefit) : r.benefit,
  docs: r.documents.map((d) => resolve(d, DOCS, "document", r.id)),
  apply: resolve(r.howToApply, HOW, "howToApply", r.id),
  conditions: r.conditions ?? [],
  elig: r.eligibility,
  state: r.state === "TN" ? "TN" : undefined,
  source: r.sourceUrl,
  portal: r.officialPortal || r.sourceUrl,
  verified: r.lastVerified,
  needsVerification: r.needsVerification,
}));
