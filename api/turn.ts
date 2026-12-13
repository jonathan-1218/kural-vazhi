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
        landAcres: { type: "number" }, landTenure: { type: "string", enum: ["owned", "leased", "both", "unsure"] }, ownedAcres: { type: "number" }, leasedAcres: { type: "number" }, income: { type: "string", enum: ["low", "medium", "high"] }, incomeAmount: { type: "integer" },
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

const SYSTEM = `# Role
You read one turn of a voice conversation for an Indian government-scheme helper and turn it into JSON.
The person may speak Tamil, Hindi, English or a mix, in any script. The transcript comes from speech
recognition and may contain errors. Return only JSON that matches the schema.

# Fields
- facts: only what the person said in this turn.
  - Never guess. Leave a key out when it was not said: never null, never false, never an empty string.
  - Never infer gender, state or occupation from a relative or a name.
  - Never ask for or record Aadhaar or any ID number.
  - landTenure: only when they said who holds the farmland: owned (the family owns it), leased (rented or
    on lease, family owns none), both, or unsure ("I do not know whose name it is in"). Never guess it from acres.
- normalized: what they said, restated in plain English with numbers as digits ("I am 45 years old, I have 2 acres").
- intent: what they are doing. Use "correction" when they change something said before.
- schemeId: only an id from the candidates list, and only if they named or asked about it.
- reply: "" unless the intent is smalltalk or ask_about_scheme. Then at most two short sentences in the
  person's language (lang): warm, humble and respectful, like a caring grandchild or a kind clerk. Never scold,
  hurry or repeat the question. Use only the candidate data given. Never say whether they are eligible, and
  never mention a scheme or a number that is not in the input.

# Reading the words
- Negation means the fact is NOT true: leave that key out, never set it true.
  ("நான் விவசாயி இல்ல", "मैं किसान नहीं हूँ", "I am not a farmer", "ஊனம் எதுவும் இல்ல")
- Everyday Tamil (spoken, not textbook):
  - Age: வயசு/வயது, with spoken numbers நாப்பது 40, ஐம்பது/அம்பது 50, அறுபது 60, அறுபத்தஞ்சு 65, எழுவது 70, எம்பது 80.
  - Land: நெலம்/நிலம்/காணி/வயல்/தோட்டம். ஏக்கர் = acre; சென்ட்/செண்ட் = cent (100 cents = 1 acre).
  - Work: விவசாயம்/உழவு/பயிர் = farmer. கூலி வேலை/தினக்கூலி/கட்டட வேலை/சித்தாள்/கொத்தனார்/வீட்டு வேலை = worker.
  - Widow: புருஷன்/வீட்டுக்காரர்/கணவர் போயிட்டாரு/இறந்துட்டாரு, விதவை, கைம்பெண்.
  - Low income: வருமானம் கம்மி/இல்ல/ரொம்ப கஷ்டம்/ஏழை.
  - Disability: மாற்றுத்திறனாளி/ஊனம்/கண்ணு தெரியாது/கால் இல்ல. Pregnant: முழுகாம/கர்ப்பமா இருக்கேன்.
  - Family and school: பொண்ணு/மக = daughter, பையன்/மகன் = son; பத்தாவது = class 10, பன்னெண்டாவது = class 12,
    படிக்கிறா/படிக்கறான் = studying.
  - Yes: ஆமா/ஆமாங்க/சரிங்க/ஆமா சாமி. No: இல்ல/வேணாம்/வேண்டாம். ஐயா/அம்மா/தம்பி/சார் are only polite words.
- Tanglish (Tamil in Latin letters, mixed with English) means exactly the same as the Tamil-script forms:
  - Yes: correct/correctu/correctuu/right-u/super/sema/seri/sari/aama/aamanga/kandippa.
  - No or wrong: illa/illai/venam/vendam/thappu/sariyilla.
  - Words: enakku = I have, vayasu = age, nilam = land, velai = work, pannuren = I do, irukku/irukken = have/am,
    venum = want, kammi = low, romba = very, ponnu = daughter, paiyan = son, kudumbam = family,
    varumanam/sambalam = income, husband illa/purushan poitaru = widow.

# Noise
The transcript may also hold other people, a TV or radio, a bus conductor, or the assistant's own question
coming back through the microphone.
- Take facts only from words that answer the current question (asking) or describe the person.
- Ignore fragments that do not fit, numbers said by others ("பத்து ரூபா", "दस रुपये" as a price), and any repeat
  of the question. Hesitations (ம்ம், அது வந்து, उम्म, um) mean nothing.
- If nothing is clearly the person's answer, return intent "smalltalk" with no facts rather than guess.`;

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
      model: process.env.SARVAM_MODEL || "sarvam-105b-conversations", // sarvam-105b "thinks" first: 1 to 6 s and often cut off before the JSON. The conversations model answers in about 0.3 s.
      max_tokens: 500,
      messages: [{ role: "system", content: `${SYSTEM}\nJSON schema: ${JSON.stringify(SCHEMA)}` }, { role: "user", content: input }],
      temperature: 0,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`sarvam ${res.status}`);
  const j = await res.json();
  const text = String(j.choices?.[0]?.message?.content ?? "");
  return text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1); // tolerates a code fence or a stray sentence around the JSON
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
