// Run after `npm run build`. Checks the built dist/ for exposed files, the service worker guard, and
// loads dist/ under the exact headers from vercel.json to prove the CSP does not break the app.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const DIST = "dist";
const files = [];
(function walk(d) { for (const e of readdirSync(d)) { const p = join(d, e); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(DIST);

// 1. Nothing sensitive shipped
const BAD = /(^|\/)(\.env.*|\.git.*|\.DS_Store|package(-lock)?\.json|docker-compose.*|Dockerfile|.*\.map|.*\.ts|.*\.tsx)$/;
assert.deepEqual(files.filter((f) => BAD.test(f)), [], "sensitive file in dist/");
for (const f of files.filter((f) => /\.(js|css|html)$/.test(f))) assert.ok(!/sourceMappingURL/.test(readFileSync(f, "utf8")), "sourceMappingURL in " + f);
console.log("  ok   dist has no env, git, map, package, docker or source files");

// 2. Service worker leaves API and cross-origin requests alone
const sw = readFileSync(join(DIST, "sw.js"), "utf8");
assert.match(sw, /origin !== self\.location\.origin/);
assert.match(sw, /startsWith\("\/api\/"\)/);
console.log("  ok   service worker skips /api and cross-origin");

// 3. App runs under the vercel.json headers
const headers = Object.fromEntries(JSON.parse(readFileSync("vercel.json", "utf8")).headers[0].headers.map((h) => [h.key, h.value]));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer((req, res) => {
  let p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  if (p.endsWith("/")) p += "index.html";
  try { const body = readFileSync(join(DIST, p)); res.writeHead(200, { ...headers, "content-type": TYPES[extname(p)] ?? "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404, headers); res.end(); }
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  const problems = [];
  page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(String(e)));
  await page.addInitScript(() => { try { localStorage.setItem("kv-trust", "1"); } catch { /* no storage */ } }); // the agreement is a first-run screen
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => (window.__csp ||= []).push(e.violatedDirective + " " + e.blockedURI));
    delete window.SpeechRecognition; delete window.webkitSpeechRecognition;
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak(u) { setTimeout(() => u.onend && u.onend(), 100); }, cancel() {}, getVoices() { return []; }, addEventListener() {} } });
  });
  const resp = await page.goto(`http://localhost:${port}/?lang=en`);
  assert.equal(resp.headers()["x-frame-options"], "DENY");
  await page.waitForSelector("button.mic", { state: "visible", timeout: 30000 });
  await page.click("button.mic");
  await page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 30000 });
  await page.fill(".typebox input", "Ravi Kumar");
  await page.click(".typebox button[type=submit]");
  await page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 30000 });
  await page.waitForTimeout(500); // let the service worker register and precache
  const csp = await page.evaluate(() => window.__csp ?? []);
  assert.deepEqual([...csp, ...problems], [], "CSP violations or page errors");
  console.log("  ok   app renders and the typed flow starts under the CSP with no violations");
} finally {
  await browser.close();
  server.close();
}
