import { aiAllowed } from "../consent";
import { INTENTS, type Facts, type LLMClient, type TurnRequest, type TurnResponse } from "./types";

const FACT_TYPES: Record<keyof Facts, string> = {
  name: "string", age: "number", occupation: "string", jobId: "string", landAcres: "number", landTenure: "string", ownedAcres: "number", leasedAcres: "number", income: "string", incomeAmount: "number",
  widow: "boolean", elderly: "boolean", studentChild: "boolean", childClass: "number", girlChild: "boolean", state: "string",
  gender: "string", disability: "boolean", disabilityPercent: "number", pregnant: "boolean", community: "string", taxpayer: "boolean", bpl: "boolean",
};
const ENUMS: Partial<Record<keyof Facts, string[]>> = {
  landTenure: ["owned", "leased", "both", "unsure"], occupation: ["farmer", "worker", "other"], income: ["low", "medium", "high"], state: ["TN", "other"],
  gender: ["female", "male", "transgender"], community: ["BC", "MBC", "DNC", "SC", "ST", "minority", "general"],
};

/** A 12-digit run (Aadhaar-like), with or without spaces or hyphens. Never kept, whichever field the model put it in. */
const AADHAAR_LIKE = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/;
const idLike = (v: unknown) => (typeof v === "string" ? AADHAAR_LIKE.test(v) : typeof v === "number" && Math.abs(v) >= 1e11);

/** Strict check of a model reply: unknown keys dropped, wrong types dropped, unknown intent rejected. */
export function validateTurn(raw: unknown, req: TurnRequest): TurnResponse | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  if (!INTENTS.includes(r.intent as never)) return undefined;
  const facts: Record<string, unknown> = {};
  const f = (r.facts && typeof r.facts === "object" ? r.facts : {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(f)) {
    const key = k as keyof Facts;
    if (v === null || typeof v !== FACT_TYPES[key] || idLike(v)) continue;
    if (ENUMS[key] && !ENUMS[key]!.includes(v as string)) continue;
    if (typeof v === "number" && (!isFinite(v) || v < 0 || (key === "age" && v > 120))) continue;
    facts[key] = v;
  }
  const form = r.form && typeof r.form === "object" ? Object.fromEntries(Object.entries(r.form as object).filter(([k, v]) => ["name", "district", "mobile"].includes(k) && typeof v === "string" && v.trim() && !idLike(v))) : undefined;
  if (form?.mobile && !/^[6-9]\d{9}$/.test(form.mobile as string)) delete form.mobile;
  const schemeId = typeof r.schemeId === "string" && req.candidates.some((c) => c.id === r.schemeId) ? r.schemeId : undefined;
  return {
    intent: r.intent as TurnResponse["intent"], facts: facts as Facts, form: form && Object.keys(form).length ? form : undefined,
    normalized: typeof r.normalized === "string" && !idLike(r.normalized) ? r.normalized.slice(0, 300) : undefined,
    schemeId, reply: typeof r.reply === "string" && !idLike(r.reply) ? r.reply.slice(0, 400) : undefined, source: "llm",
  };
}

/** What leaves the phone: the words, the language, what was asked, the scheme names, and the facts already given. Never the person\'s name. */
const minimal = (req: TurnRequest): TurnRequest => { const { name: _name, ...facts } = req.facts; return { ...req, facts }; };

/**
 * Calls the optional server route, only after the person has switched the AI helper on. No key on the server = 501 = this client switches itself off for the session.
 * Short timeout and one retry; any failure returns undefined and the rules take over.
 */
export class ServerLLM implements LLMClient {
  private off = false;
  constructor(private url = "/api/turn", private timeoutMs = 4500) {}
  async turn(req: TurnRequest): Promise<TurnResponse | undefined> {
    if (this.off || !aiAllowed() || (typeof navigator !== "undefined" && navigator.onLine === false)) return undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(this.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(minimal(req)), signal: AbortSignal.timeout(this.timeoutMs) });
        if (res.status === 501 || res.status === 404) { this.off = true; return undefined; }
        if (!res.ok) continue;
        const v = validateTurn(await res.json(), req);
        if (v) return v;
      } catch { /* timeout or network: retry once, then fall back */ }
    }
    return undefined;
  }
}
