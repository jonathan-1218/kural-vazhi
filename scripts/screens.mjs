// Real-build screenshots for the finale evidence: uncertain and corrected results, Tamil and English, and the print view.
// Run after `npm run build`:  node scripts/screens.mjs   (writes docs/evidence/screens/)
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const PORT = 4174, BASE = `http://localhost:${PORT}/`, OUT = "docs/evidence/screens/";
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; ; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } if (i > 50) throw new Error("no server"); await new Promise((r) => setTimeout(r, 200)); }

const fakeTts = () => { Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak(u) { (window.__said ||= []).push(u.text); setTimeout(() => u.onend && u.onend(), 150); }, cancel() {}, getVoices() { return []; }, addEventListener() {} } }); };
const browser = await chromium.launch();
const page0 = async (lang) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.addInitScript(fakeTts);
  await p.addInitScript(() => { localStorage.setItem("kv-trust", "1"); delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
  await p.goto(BASE + "?lang=" + lang);
  return p;
};
const ready = (p) => p.waitForSelector('.typebox[data-waiting="true"]', { timeout: 120000 });
const send = async (p, t) => { await ready(p); await p.fill(".typebox input", t); await p.click(".typebox button[type=submit]"); await p.waitForFunction(() => !document.querySelector(".typebox") || document.querySelector('.typebox[data-waiting="false"]')); };
const shot = async (p, name) => { await p.waitForTimeout(600); await p.screenshot({ path: OUT + name, fullPage: true }); console.log("  wrote", OUT + name); };
const lastSaid = (p) => p.evaluate(() => (window.__said || []).slice(-3).join(" / "));

const FLOW = {
  en: { start: ["fine, thank you", "Ravi Kumar", "yes", "not sure", "55", "yes", "I am a farmer, I have 2 acres, income is low"],
    unsure: "I'm not sure whose name is on the record", lease: "we only lease, our family owns no land",
    fix: "Correction. Our family owns one acre and leases another", state: "Tamil Nadu", form: ["Madurai", "yes", "9876543210", "yes"] },
  ta: { start: ["நல்லா இருக்கேன்", "முருகன்", "ஆமா", "தெரியல", "55", "ஆமா", "நான் விவசாயி, 2 ஏக்கர் நிலம், வருமானம் குறைவு"],
    unsure: "யார் பெயரில் இருக்குன்னு தெரியல", lease: "குத்தகைதான். எங்க குடும்பத்துக்குச் சொந்த நிலம் இல்லை",
    fix: "ஒரு திருத்தம். ஒரு ஏக்கர் சொந்தம், இன்னொரு ஏக்கர் குத்தகை", state: "தமிழ்நாடு", form: ["மதுரை", "ஆமா", "9876543210", "ஆமா"] },
};

for (const lang of ["en", "ta"]) {
  const f = FLOW[lang];
  // 1. uncertain: not sure whose name is on the land record
  let p = await page0(lang);
  await p.click("button.mic");
  for (const t of f.start) await send(p, t);
  await send(p, f.unsure); await send(p, f.state);
  await p.waitForSelector(".scheme", { timeout: 60000 }); await ready(p);
  await shot(p, `${lang}-1-uncertain-result.png`);
  console.log("   said:", await lastSaid(p));
  await p.context().close();
  // 2. tenant-only, then 3. corrected to mixed holding, then 4. the finished two-scheme sheet and its print view
  p = await page0(lang);
  await p.click("button.mic");
  for (const t of f.start) await send(p, t);
  await send(p, f.lease); await send(p, f.state);
  await p.waitForSelector(".scheme", { timeout: 60000 }); await ready(p);
  await shot(p, `${lang}-2-tenant-only-result.png`);
  await send(p, f.fix);
  await p.waitForFunction(() => [...document.querySelectorAll(".scheme")].some((e) => /PM-KISAN|பிஎம்-கிசான்|கிசான்/.test(e.textContent || "")), null, { timeout: 60000 }).catch(() => console.log("   (PM-KISAN did not come back in", lang, ")"));
  await ready(p);
  await shot(p, `${lang}-3-corrected-result.png`);
  console.log("   said:", await lastSaid(p));
  await send(p, "1");
  for (const t of f.form) await send(p, t);
  await p.waitForSelector(".paper", { timeout: 60000 });
  await shot(p, `${lang}-4-help-sheet.png`);
  await p.emulateMedia({ media: "print" });
  await p.pdf({ path: `${OUT}${lang}-5-print.pdf`, format: "A4", printBackground: true });
  console.log("  wrote", `${OUT}${lang}-5-print.pdf`);
  await p.context().close();
}
await browser.close();
process.exit(0);
