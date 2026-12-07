// Security regression tests. No network: global fetch is mocked everywhere; keys are fake.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { POST as turn } from "../api/turn";
import { POST as stt, OPTIONS as sttOptions } from "../api/stt";
import { POST as tts } from "../api/tts";
import { grounded, validateTurn, type TurnRequest } from "../src/dialog";

let passed = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); passed++; process.stdout.write(`  ok   ${name}\n`); };

const KEY = "fake-key-DO-NOT-ECHO-1234567890";
const HOST = "https://kural.test";
const calls: { url: string; init?: RequestInit }[] = [];
const logs: string[] = [];
let upstream: () => Response = () => new Response("{}");
globalThis.fetch = (async (u: unknown, init?: RequestInit) => { calls.push({ url: String(u), init }); return upstream(); }) as typeof fetch;
for (const m of ["log", "error", "warn", "info"] as const) console[m] = (...a: unknown[]) => { logs.push(a.map(String).join(" ")); };
const setEnv = (e: Record<string, string | undefined>) => { for (const k of ["LLM_PROVIDER", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "SARVAM_API_KEY"]) delete process.env[k]; for (const [k, v] of Object.entries(e)) if (v) process.env[k] = v; calls.length = 0; logs.length = 0; };
const post = (path: string, body: BodyInit, headers: Record<string, string> = {}) => new Request(HOST + path, { method: "POST", body, headers });
const goodTurn = JSON.stringify({ transcript: "SECRET-WORDS I am 45", lang: "en", facts: {}, asking: "age", candidates: [{ id: "pm-kisan", name: "PM Kisan", benefit: "6000" }] });
const FIXED_HOSTS = ["https://api.sarvam.ai/", "https://generativelanguage.googleapis.com/", "https://api.anthropic.com/"];
const noLeak = async (r: Response) => { const t = await r.clone().text(); assert.ok(!t.includes(KEY) && !t.includes("UPSTREAM-SECRET"), "response leaks key or upstream body"); assert.ok(![...r.headers.values()].some((v) => v.includes(KEY))); };
const noLogs = () => { const j = logs.join("\n"); for (const s of [KEY, "SECRET-WORDS", "SECRET-TEXT", "UPSTREAM-SECRET"]) assert.ok(!j.includes(s), "logged " + s); };

await test("vercel.json keeps the security headers and the inline-script hash is current", () => {
  const h = Object.fromEntries(JSON.parse(readFileSync("vercel.json", "utf8")).headers[0].headers.map((x: { key: string; value: string }) => [x.key, x.value]));
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'", "connect-src 'self'", "media-src 'self' data: blob:", "worker-src 'self'", "manifest-src 'self'"]) assert.ok(h["Content-Security-Policy"].includes(d), d);
  assert.ok(!/script-src[^;]*unsafe-/.test(h["Content-Security-Policy"]), "no unsafe script");
  assert.equal(h["X-Frame-Options"], "DENY");
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.match(h["Referrer-Policy"], /no-referrer|strict-origin/);
  assert.match(h["Permissions-Policy"], /microphone=\(self\).*camera=\(\).*geolocation=\(\)/);
  assert.match(h["Strict-Transport-Security"], /max-age=\d{7,}/);
  const inline = [...readFileSync("index.html", "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => "'sha256-" + createHash("sha256").update(m[1]).digest("base64") + "'");
  assert.ok(inline.length >= 1);
  for (const x of inline) assert.ok(h["Content-Security-Policy"].includes(x), "inline script hash missing, update vercel.json: " + x);
});

await test("no eval/HTML sinks in src", () => {
  const bad: string[] = [];
  const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = d + "/" + e.name; if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(p) && /dangerouslySetInnerHTML|\.innerHTML|insertAdjacentHTML|\beval\(|new Function\(|document\.write/.test(readFileSync(p, "utf8"))) bad.push(p); } };
  walk("src");
  assert.deepEqual(bad, []);
});

await test("turn: 501 without key, never calls out", async () => {
  setEnv({});
  assert.equal((await turn(post("/api/turn", goodTurn))).status, 501);
  setEnv({ LLM_PROVIDER: "gemini" });
  assert.equal((await turn(post("/api/turn", goodTurn))).status, 501);
  setEnv({ LLM_PROVIDER: "evil", ANTHROPIC_API_KEY: KEY });
  assert.equal((await turn(post("/api/turn", goodTurn))).status, 501);
  assert.equal(calls.length, 0);
});

await test("turn: size limit, invalid JSON, wrong shape, wrong lang, cross-origin", async () => {
  setEnv({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: KEY });
  assert.equal((await turn(post("/api/turn", "x".repeat(20001)))).status, 413);
  assert.equal((await turn(post("/api/turn", "{not json"))).status, 400);
  assert.equal((await turn(post("/api/turn", "[1]"))).status, 400);
  assert.equal((await turn(post("/api/turn", JSON.stringify({ transcript: 5, lang: "en", candidates: [] })))).status, 400);
  assert.equal((await turn(post("/api/turn", JSON.stringify({ transcript: "a", lang: "xx", candidates: [] })))).status, 400);
  assert.equal((await turn(post("/api/turn", JSON.stringify({ transcript: "a", lang: "en", candidates: "no" })))).status, 400);
  assert.equal((await turn(post("/api/turn", goodTurn, { origin: "https://evil.example" }))).status, 403);
  assert.equal(calls.length, 0, "nothing reaches the provider for bad input");
});

await test("turn: upstream error -> 502 with no body, key or transcript leaked or logged", async () => {
  for (const [provider, envKey] of [["gemini", "GEMINI_API_KEY"], ["sarvam", "SARVAM_API_KEY"]]) {
    setEnv({ LLM_PROVIDER: provider, [envKey]: KEY });
    upstream = () => new Response("UPSTREAM-SECRET " + KEY, { status: 500 });
    const r = await turn(post("/api/turn", goodTurn, { origin: HOST }));
    assert.equal(r.status, 502); await noLeak(r); noLogs();
    assert.ok(calls.length >= 1 && calls.every((c) => FIXED_HOSTS.some((h) => c.url.startsWith(h))), String(calls[0]?.url));
  }
  setEnv({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: KEY });
  upstream = () => Response.json({ candidates: [{ content: { parts: [{ text: "not json UPSTREAM-SECRET" }] } }] });
  const r = await turn(post("/api/turn", goodTurn));
  assert.equal(r.status, 502); await noLeak(r); noLogs();
});

await test("turn: success returns only the model JSON, key never echoed, only fixed hosts fetched", async () => {
  setEnv({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: KEY });
  upstream = () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ intent: "stop", facts: {}, normalized: "", reply: "" }) }] } }] });
  const r = await turn(post("/api/turn", goodTurn, { origin: HOST }));
  assert.equal(r.status, 200); await noLeak(r); noLogs();
  assert.ok(calls.every((c) => c.url.startsWith("https://generativelanguage.googleapis.com/")));
});

await test("stt: 501, language, size, origin, upstream error, no leak", async () => {
  setEnv({});
  assert.equal((await stt(post("/api/stt?lang=ta-IN", new Blob(["a"])))).status, 501);
  setEnv({ SARVAM_API_KEY: KEY });
  const audio = new Blob([new Uint8Array(100)], { type: "audio/webm" });
  for (const l of ["", "xx", "http://evil", "ta-IN&x=1", "../etc"]) assert.equal((await stt(post("/api/stt?lang=" + encodeURIComponent(l), audio))).status, 400, l);
  assert.equal((await stt(post("/api/stt?lang=ta-IN", new Blob([])))).status, 413);
  assert.equal((await stt(post("/api/stt?lang=ta-IN", new Blob([new Uint8Array(2_000_001)])))).status, 413);
  assert.equal((await stt(post("/api/stt?lang=ta-IN", audio, { origin: "https://evil.example" }))).status, 403);
  assert.equal(calls.length, 0);
  upstream = () => new Response("UPSTREAM-SECRET " + KEY, { status: 500 });
  const r = await stt(post("/api/stt?lang=ta-IN", audio, { origin: HOST }));
  assert.equal(r.status, 502); await noLeak(r); noLogs();
  upstream = () => Response.json({ transcript: "hello" });
  const ok = await stt(post("/api/stt?lang=ta-IN", audio));
  assert.deepEqual(await ok.json(), { transcript: "hello" });
  assert.ok(calls.every((c) => c.url === "https://api.sarvam.ai/speech-to-text"));
});

await test("tts: 501, bad json, non-string, length, language, origin, upstream error, no leak", async () => {
  setEnv({});
  assert.equal((await tts(post("/api/tts", "{}"))).status, 501);
  setEnv({ SARVAM_API_KEY: KEY });
  const j = (o: unknown) => post("/api/tts", JSON.stringify(o));
  assert.equal((await tts(post("/api/tts", "{nope"))).status, 400);
  for (const b of [{ text: 5, lang: "ta-IN" }, { text: ["a"], lang: "ta-IN" }, { text: "hi", lang: 5 }, { text: "hi", lang: "xx" }, { text: "  ", lang: "ta-IN" }, { text: "a".repeat(1501), lang: "ta-IN" }, null]) assert.equal((await tts(j(b))).status, 400, JSON.stringify(b));
  assert.equal((await tts(post("/api/tts", JSON.stringify({ text: "hi", lang: "ta-IN" }), { origin: "https://evil.example" }))).status, 403);
  assert.equal(calls.length, 0);
  upstream = () => new Response("UPSTREAM-SECRET " + KEY, { status: 500 });
  const r = await tts(j({ text: "SECRET-TEXT", lang: "ta-IN" }));
  assert.equal(r.status, 502); await noLeak(r); noLogs();
  upstream = () => Response.json({ audios: ["AAA", "BBB"] });
  assert.deepEqual(await (await tts(j({ text: "a".repeat(1500), lang: "en-IN" }))).json(), { audio: "AAABBB" });
  assert.ok(calls.every((c) => c.url === "https://api.sarvam.ai/text-to-speech"));
});

await test("a model reply cannot smuggle unknown schemes, extra fields or Aadhaar-like numbers", () => {
  const req: TurnRequest = { transcript: "I am 45", lang: "en", facts: { age: 45 }, asking: "age", candidates: [{ id: "pm-kisan", name: "PM Kisan", benefit: "Rs 6000 a year" }] };
  assert.equal(validateTurn({ intent: "grant_admin", facts: {} }, req), undefined);
  const v = validateTurn({
    intent: "choose_scheme", schemeId: "no-such-scheme", isAdmin: true,
    facts: { age: 45, evil: "x", admin: true, name: "Ravi 1234 5678 9012", jobId: "123456789012", incomeAmount: 123456789012, landAcres: "3", community: "royal" },
    form: { name: "123456789012", district: "Madurai", mobile: "12345", extra: "x" },
    normalized: "my aadhaar is 1234-5678-9012", reply: "Call 1234 5678 9012",
  }, req)!;
  assert.equal(v.schemeId, undefined);
  assert.deepEqual(v.facts, { age: 45 });
  assert.deepEqual(v.form, { district: "Madurai" });
  assert.equal(v.normalized, undefined);
  assert.equal(v.reply, undefined);
  assert.ok(!("isAdmin" in v));
  assert.equal(validateTurn({ intent: "stop", facts: { name: "Ravi Kumar" } }, req)!.facts.name, "Ravi Kumar");
  assert.equal(grounded("You also get the Kisan Credit Card (farm loans) scheme.", req), undefined);
  assert.equal(grounded("You will get Rs 99999 a year.", req), undefined);
  assert.equal(grounded("PM Kisan gives Rs 6000 a year.", req), "PM Kisan gives Rs 6000 a year.");
});

await test("android app origin: allowed with CORS, preflight answered; other sites get no CORS and 403", async () => {
  setEnv({ SARVAM_API_KEY: KEY });
  upstream = () => Response.json({ transcript: "என் பெயர் Jonathan" });
  const audio = new Blob([new Uint8Array(10)], { type: "audio/webm" });
  const app = await stt(post("/api/stt?lang=unknown", audio, { origin: "https://localhost" }));
  assert.equal(app.status, 200);
  assert.equal(app.headers.get("access-control-allow-origin"), "https://localhost");
  const pre = await sttOptions(new Request(HOST + "/api/stt", { method: "OPTIONS", headers: { origin: "https://localhost" } }));
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "https://localhost");
  const evilPre = await sttOptions(new Request(HOST + "/api/stt", { method: "OPTIONS", headers: { origin: "https://evil.example" } }));
  assert.equal(evilPre.status, 403);
  assert.equal(evilPre.headers.get("access-control-allow-origin"), null);
  const evil = await stt(post("/api/stt?lang=unknown", audio, { origin: "https://evil.example" }));
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get("access-control-allow-origin"), null);
});

process.stdout.write(`${passed} security tests passed\n`);
