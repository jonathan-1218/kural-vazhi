/**
 * Optional text-to-speech proxy (POST /api/tts {text, lang}). Returns {audio: base64 WAV} from Sarvam bulbul.
 * No SARVAM_API_KEY: 501, and the app keeps using the phone's own voices. Text is never logged.
 */
const LANGS = ["hi-IN", "bn-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN", "en-IN"];

const sameOrigin = (r: Request) => { const o = r.headers.get("origin"); try { return !o || new URL(o).host === new URL(r.url).host; } catch { return false; } }; // ponytail: stops other sites' pages spending the key from a browser; real rate limits live in Vercel Firewall

export async function POST(request: Request): Promise<Response> {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return Response.json({ error: "not configured" }, { status: 501 });
  if (!sameOrigin(request)) return Response.json({ error: "origin" }, { status: 403 });
  let body: { text?: unknown; lang?: unknown };
  try { body = (await request.json()) ?? {}; } catch { return Response.json({ error: "json" }, { status: 400 }); }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const lang = typeof body.lang === "string" ? body.lang : "";
  if (!text || text.length > 1500 || !LANGS.includes(lang)) return Response.json({ error: "input" }, { status: 400 });
  try {
    const r = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({ text, language_code: lang, model: process.env.SARVAM_TTS_MODEL || "bulbul:v3", pace: 0.9 }),
      signal: AbortSignal.timeout(9000),
    });
    if (!r.ok) { console.error("tts", r.status); return Response.json({ error: "upstream" }, { status: 502 }); }
    const j = await r.json();
    const audio = Array.isArray(j.audios) ? j.audios.join("") : "";
    return audio ? Response.json({ audio }) : Response.json({ error: "empty" }, { status: 502 });
  } catch (e) {
    console.error("tts", (e as Error).name);
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
