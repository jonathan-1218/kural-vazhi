/**
 * Self-hosted server for Docker: serves the built site (dist/) and the same three API routes Vercel runs
 * (api/turn, api/stt, api/tts). Keys are read from the environment at run time, never baked into the image.
 * With no keys every route answers 501 and the app runs on its built-in rules and the browser's speech.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { POST as turn } from "../api/turn.ts";
import { POST as stt } from "../api/stt.ts";
import { POST as tts } from "../api/tts.ts";

const DIST = join(process.cwd(), "dist");
const PORT = Number(process.env.PORT ?? 8080);
const ROUTES: Record<string, (r: Request) => Promise<Response>> = { "/api/turn": turn, "/api/stt": stt, "/api/tts": tts };
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain",
};
const vercel = JSON.parse(await readFile("vercel.json", "utf8")) as { headers: Array<{ headers: Array<{ key: string; value: string }> }> };
const SECURITY = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const handler = ROUTES[url.pathname];
  try {
    if (handler) {
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(await req.toArray());
      const out = await handler(new Request(url, { method: req.method, headers: req.headers as Record<string, string>, body }));
      res.writeHead(out.status, { ...SECURITY, ...Object.fromEntries(out.headers) }).end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    const clean = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = join(DIST, clean === "/" ? "index.html" : clean);
    if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
    const data = await readFile(file).catch(async () => { file = join(DIST, "index.html"); return readFile(file); }); // SPA fallback
    const ext = extname(file);
    res.writeHead(200, { ...SECURITY, "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": clean.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache" }).end(data);
  } catch {
    res.writeHead(500).end("error"); // never echo request content
  }
}).listen(PORT, () => console.log(`Kural Vazhi on http://localhost:${PORT} (keys: ${["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "SARVAM_API_KEY"].filter((k) => process.env[k]).join(", ") || "none, running on built-in rules"})`));
