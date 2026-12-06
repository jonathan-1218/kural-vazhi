/**
 * Optional speech-to-text proxy (POST /api/stt?lang=ta-IN, body = recorded audio). Sends the audio to
 * Sarvam (saaras:v4, codemix mode: English words stay English, Indic words in their own script).
 * No SARVAM_API_KEY: 501, and the app keeps using the browser's recogniser. Audio and text are never logged.
 */
const LANGS = ["hi-IN", "bn-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN", "en-IN"];

const sameOrigin = (r: Request) => { const o = r.headers.get("origin"); try { return !o || new URL(o).host === new URL(r.url).host; } catch { return false; } }; // ponytail: stops other sites' pages spending the key from a browser; real rate limits live in Vercel Firewall

export async function POST(request: Request): Promise<Response> {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return Response.json({ error: "not configured" }, { status: 501 });
  if (!sameOrigin(request)) return Response.json({ error: "origin" }, { status: 403 });
  const lang = new URL(request.url).searchParams.get("lang") ?? "";
  if (!LANGS.includes(lang)) return Response.json({ error: "language" }, { status: 400 });
  const audio = await request.blob();
  if (audio.size === 0 || audio.size > 2_000_000) return Response.json({ error: "size" }, { status: 413 }); // about 30 s of speech at most
  const form = new FormData();
  form.append("file", audio, "speech." + (audio.type.includes("ogg") ? "ogg" : audio.type.includes("mp4") ? "m4a" : "webm"));
  form.append("model", process.env.SARVAM_STT_MODEL || "saaras:v4");
  form.append("mode", "codemix");
  form.append("language_code", lang);
  try {
    const r = await fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": key }, body: form, signal: AbortSignal.timeout(9000) });
    if (!r.ok) { console.error("stt", r.status); return Response.json({ error: "upstream" }, { status: 502 }); }
    const j = await r.json();
    return Response.json({ transcript: String(j.transcript ?? "") });
  } catch (e) {
    console.error("stt", (e as Error).name);
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
