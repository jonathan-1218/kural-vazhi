// PWA check: manifest, service worker registration, and offline reload from the built site.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const BASE = "http://localhost:4175/";
const server = spawn("npx", ["vite", "preview", "--port", "4175", "--strictPort"], { stdio: "ignore" });
for (let i = 0; ; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} if (i > 50) throw new Error("no server"); await new Promise((r) => setTimeout(r, 200)); }
const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto(BASE);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload(); // now controlled by the SW
const m = await (await fetch(BASE + "manifest.webmanifest")).json();
assert.ok(m.name && m.start_icons !== 0 && m.icons.length);
await ctx.setOffline(true);
await page.reload();
await page.waitForSelector("button.mic", { timeout: 10000 });
const fonts = await page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).filter((r) => r.url.endsWith(".woff2")).length);
assert.ok(fonts >= 6, `fonts should be precached for offline use, found ${fonts}`);
const rendered = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").length; });
assert.ok(rendered >= 1, "a bundled font should load offline");
console.log("pwa ok: manifest valid, SW active, app loads offline");
await browser.close(); server.kill();
