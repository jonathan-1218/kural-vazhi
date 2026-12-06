import { SCHEMES } from "../schemes";
import type { TurnRequest } from "./types";

/**
 * A reply from the model is kept only if every scheme it names is one we passed in, and every number in it
 * appears in what we passed in (benefits, facts, the person's own words). Otherwise the caller uses a template.
 * Also trims to two sentences.
 */
export function grounded(reply: string | undefined, req: TurnRequest): string | undefined {
  if (!reply?.trim()) return undefined;
  const allowed = new Set(req.candidates.map((c) => c.id));
  const lower = reply.toLowerCase();
  for (const s of SCHEMES) {
    if (allowed.has(s.id)) continue;
    if ([s.name.en, s.name.ta, s.name.hi].some((n) => n.length > 6 && lower.includes(n.toLowerCase()))) return undefined;
  }
  const known = JSON.stringify(req).replace(/,(?=\d{3})/g, "");
  for (const n of reply.replace(/,(?=\d{2,3})/g, "").match(/\d+(?:\.\d+)?/g) ?? []) if (!known.includes(n)) return undefined;
  const sentences = reply.match(/[^.!?।]+[.!?।]?/g) ?? [reply];
  return sentences.slice(0, 2).join("").trim();
}
