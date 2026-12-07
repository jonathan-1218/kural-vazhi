/**
 * Shared by api/stt.ts and api/tts.ts. A browser page may call these routes only from this site, or from the
 * Android app's own origin (Capacitor serves the bundled app from https://localhost). Any other site gets 403,
 * so a stranger's page cannot spend the Sarvam key from a visitor's browser.
 * ponytail: Origin is a browser-side guard only; real rate limits belong in Vercel Firewall.
 */
const APP_ORIGINS = ["https://localhost", "capacitor://localhost", "http://localhost"];

export const sameOrigin = (r: Request) => {
  const o = r.headers.get("origin");
  try { return !o || APP_ORIGINS.includes(o) || new URL(o).host === new URL(r.url).host; } catch { return false; }
};

const appOrigin = (r: Request) => { const o = r.headers.get("origin"); return o && APP_ORIGINS.includes(o) ? o : undefined; };

/** Adds the CORS header to a response when the caller is the Android app. */
export const withCors = (handler: (r: Request) => Promise<Response>) => async (r: Request): Promise<Response> => {
  const res = await handler(r);
  const o = appOrigin(r);
  if (!o) return res;
  const out = new Response(res.body, res);
  out.headers.set("access-control-allow-origin", o);
  out.headers.set("vary", "origin");
  return out;
};

/** Answers the browser's preflight for the Android app; everyone else gets 403. */
export async function OPTIONS(request: Request): Promise<Response> {
  const o = appOrigin(request);
  if (!o) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: { "access-control-allow-origin": o, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600", vary: "origin" } });
}
