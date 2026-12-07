/**
 * Optional LLM route for the dialog layer (Vercel Node function: POST /api/turn).
 * Reads LLM_PROVIDER (anthropic | gemini | sarvam) and that provider's key from env. No key: 501, and the app
 * carries on with its built-in rules. The model only turns speech into facts, words and an intent;
 * eligibility is never decided here. Nothing from the request is logged.
 */
import Anthropic from "@anthropic-ai/sdk";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["intent", "facts", "normalized", "reply"],
  properties: {
    intent: { type: "string", enum: ["describe_situation", "ask_about_scheme", "choose_scheme", "give_form_detail", "correction", "repeat", "stop", "smalltalk"] },
    facts: {
      type: "object", additionalProperties: false,
      properties: {
        name: { type: "string" }, age: { type: "integer" }, occupation: { type: "string", enum: ["farmer", "worker", "other"] },
        landAcres: { type: "number" }, income: { type: "string", enum: ["low", "medium", "high"] }, incomeAmount: { type: "integer" },
        widow: { type: "boolean" }, elderly: { type: "boolean" }, studentChild: { type: "boolean" }, childClass: { type: "integer" },
        girlChild: { type: "boolean" }, state: { type: "string", enum: ["TN", "other"] }, gender: { type: "string", enum: ["female", "male", "transgender"] },
        disability: { type: "boolean" }, disabilityPercent: { type: "integer" }, pregnant: { type: "boolean" },
        community: { type: "string", enum: ["BC", "MBC", "DNC", "SC", "ST", "minority", "general"] },
      },
    },
    form: { type: "object", additionalProperties: false, properties: { name: { type: "string" }, district: { type: "string" }, mobile: { type: "string" } } },
    normalized: { type: "string" },
    schemeId: { type: "string" },
    reply: { type: "string" },
  },
} as const;

const SYSTEM = `You help a voice assistant for Indian government schemes understand what a person said.
The person may speak Tamil, Hindi, English or a mix, in any script, with speech-recognition errors.
Return only JSON matching the schema.
- facts: only what the person actually said in this turn. Never guess. Never ask for or record Aadhaar or any ID number.
- normalized: what they said, restated in plain English words with numbers as digits (e.g. "I am 45 years old, I have 2 acres").
- intent: what they are doing. "correction" if they change something said before.
- schemeId: only an id from the candidates list, and only if they named or asked about it.
- reply: at most two short sentences in the person's language (lang), only for smalltalk or ask_about_scheme, using only the candidate data given. Never say whether they are eligible. Never mention a scheme or a number that is not in the input. Otherwise "".`;

const TIMEOUT = 6000;

async function anthropic(input: string): Promise<string> {
  const client = new Anthropic({ timeout: TIMEOUT, maxRetries: 0 }); // the browser client retries once
  const r = await client.beta.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    max_tokens: 1024,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content: input }],
  } as never) as unknown as Anthropic.Beta.BetaMessage;
  if (r.stop_reason === "refusal") throw new Error("refusal");
  const text = r.content.find((b) => b.type === "text");
  return text && text.type === "text" ? text.text : "";
}

async function gemini(input: string): Promise<string> {
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: input }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: SCHEMA },
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const j = await res.json();
  return j.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

async function sarvam(input: string): Promise<string> {
  const res = await fetch("https://api.sarvam.ai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", "api-subscription-key": process.env.SARVAM_API_KEY! },
    body: JSON.stringify({
      model: process.env.SARVAM_MODEL || "sarvam-105b",
      messages: [{ role: "system", content: `${SYSTEM}\nJSON schema: ${JSON.stringify(SCHEMA)}` }, { role: "user", content: input }],
      temperature: 0,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`sarvam ${res.status}`);
  const j = await res.json();
  return String(j.choices?.[0]?.message?.content ?? "").replace(/^```(?:json)?|```$/g, "").trim();
}

const PROVIDERS = { anthropic: [anthropic, "ANTHROPIC_API_KEY"], gemini: [gemini, "GEMINI_API_KEY"], sarvam: [sarvam, "SARVAM_API_KEY"] } as const;

const sameOrigin = (r: Request) => { const o = r.headers.get("origin"); try { return !o || new URL(o).host === new URL(r.url).host; } catch { return false; } }; // ponytail: stops other sites' pages spending the key from a browser; real rate limits live in Vercel Firewall

export async function POST(request: Request): Promise<Response> {
  const name = (process.env.LLM_PROVIDER || "") as keyof typeof PROVIDERS;
  const p = PROVIDERS[name];
  if (!p || !process.env[p[1]]) return Response.json({ error: "no LLM configured" }, { status: 501 });
  if (!sameOrigin(request)) return Response.json({ error: "origin" }, { status: 403 });
  const body = await request.text();
  if (body.length > 20000) return Response.json({ error: "too large" }, { status: 413 });
  try {
    const t = JSON.parse(body);
    if (!t || typeof t !== "object" || typeof t.transcript !== "string" || !["ta", "hi", "en"].includes(t.lang) || !Array.isArray(t.candidates)) throw 0;
  } catch { return Response.json({ error: "input" }, { status: 400 }); }
  try {
    const out = await p[0](body);
    return new Response(JSON.stringify(JSON.parse(out)), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch (e) {
    console.error("turn failed:", (e as Error).name); // never the transcript
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
