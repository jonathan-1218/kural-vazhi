// Screenshots of the real build for the correction journey. Start `npx vite preview --port 4199`, then: node tests/shots.mjs
import { chromium } from "playwright";
const BASE = "http://localhost:4199/";
const SET = {
  en: ["I am 55, a farmer in Tamil Nadu, I rent two acres, our family owns no land, income 3 lakh a year", "correction, our family owns one acre and leases one", "I'm not sure whose name is on the land record"],
  ta: ["எனக்கு 55 வயசு, தமிழ்நாட்டில் விவசாயி, இரண்டு ஏக்கர் குத்தகை நிலம், எங்க குடும்பத்துக்குச் சொந்த நிலம் இல்லை, ஆண்டு வருமானம் 3 லட்சம்", "ஒரு திருத்தம். எங்க குடும்பத்துக்குச் சொந்தமா ஒரு ஏக்கர் இருக்கு. இன்னொரு ஏக்கர் குத்தகை", "நிலம் யார் பெயர்ல இருக்குன்னு தெரியல"],
};
const browser = await chromium.launch();
for (const [lang, say] of Object.entries(SET)) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem("kv-trust", "1"); } catch {} delete window.SpeechRecognition; delete window.webkitSpeechRecognition; window.speechSynthesis && (window.speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 50)); });
  await page.goto(BASE + `?lang=${lang}`);
  const ready = () => page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 120000 });
  const send = async (t) => { await ready(); await page.fill(".typebox input", t); await page.click(".typebox button[type=submit]"); await page.waitForTimeout(300); };
  const shot = async (n) => { await ready(); await page.waitForTimeout(1500); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `docs/screenshots/finale-${lang}-${n}.png` }); };
  await page.click("button.mic");
  for (const t of ["fine", "Ravi Kumar", "yes", "not sure", "55", "yes"]) await send(t);
  await send(say[0]); await shot("1-tenant-only");
  await send(say[1]); await shot("2-corrected");
  await send(say[2]); await shot("3-uncertain");
  await ctx.close();
}
await browser.close();
