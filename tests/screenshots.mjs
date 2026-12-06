// Saves 360x740 screenshots of each phase in Tamil and English to docs/screenshots/. Run: npm run shots
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const PORT = 4174;
const BASE = `http://localhost:${PORT}/`;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; ; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ }
  if (i > 50) throw new Error("preview server did not start");
  await new Promise((r) => setTimeout(r, 200));
}

const fakeTts = () => {
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
    speak(u) { setTimeout(() => u.onend && u.onend(), 100); }, cancel() {}, getVoices() { return []; }, addEventListener() {} } });
};
// Fake recognizer that stays open and shows interim text, only for the "listening" shot.
const listeningSR = () => {
  window.SpeechRecognition = class {
    start() { setTimeout(() => { this.onstart?.(); this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: "…", confidence: 0.9 }], { isFinal: false })] }); }, 100); }
    stop() {} abort() {}
  };
};
const noSR = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; };

const browser = await chromium.launch();
const open = async (init, lang, scheme = "light") => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.addInitScript(fakeTts);
  await page.addInitScript(init);
  await page.goto(`${BASE}?lang=${lang}`);
  return page;
};
const ready = async (page) => {
  await page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 120000 });
};
const send = async (page, t) => {
  await ready(page);
  await page.fill(".typebox input", t);
  await page.click(".typebox button[type=submit]");
  await page.waitForSelector('.typebox[data-waiting="false"]');
};
let tag = "";
const shot = (page, lang, name) => page.screenshot({ path: `docs/screenshots/${lang}${tag}-${name}.png`, fullPage: true });
const SENT = { ta: "எனக்கு 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி", en: "I am a farmer, I have 2 acres, my daughter studies in class 10, income is low" };

for (const [lang, scheme] of [["ta", "light"], ["en", "light"], ["ta", "dark"]]) {
  tag = scheme === "dark" ? "-dark" : "";
  let page = await open(listeningSR, lang, scheme);
  await shot(page, lang, "1-welcome");
  await page.click("button.mic");
  await page.waitForSelector("button.mic.on", { timeout: 60000 });
  await page.waitForTimeout(400);
  await shot(page, lang, "2-listening");
  await page.context().close();

  page = await open(noSR, lang, scheme);
  await page.click("button.mic");
  await send(page, "Ravi Kumar");
  await send(page, "yes");
  await send(page, lang === "ta" ? "தெரியல" : "not sure"); // what are you looking for
  await send(page, "55");
  await send(page, "yes");
  await send(page, SENT[lang]);
  await send(page, "Tamil Nadu");
  await ready(page); // waiting at the "which form?" question: results are on screen
  await shot(page, lang, "3-results");
  await send(page, "1");
  await send(page, "Madurai");
  await send(page, "yes");
  await send(page, "9876543210");
  // a read-back may or may not follow, depending on how sure the app is of the number
  await Promise.race([page.waitForSelector(".paper", { timeout: 60000 }), ready(page).then(() => send(page, "yes"))]);
  await page.waitForSelector(".paper", { timeout: 60000 });
  await page.waitForTimeout(500);
  await shot(page, lang, "4-form-done");
  await page.context().close();
}
// Accessibility: high-contrast theme on the settings page, and the opt-in feedback consent screen.
for (const lang of ["ta", "en"]) {
  tag = "";
  const page = await open(noSR, lang);
  await page.evaluate(() => localStorage.setItem("kv-theme", "contrast"));
  await page.reload();
  await page.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 15000 });
  await page.click(".top button[aria-label]:last-of-type");
  await page.waitForSelector(".seg");
  await page.waitForTimeout(1000); // page entrance animation
  await shot(page, lang, "5-settings-contrast");
  await page.click(`text=${lang === "ta" ? "கருத்து" : "Feedback"}`);
  await page.waitForSelector(".fb");
  await shot(page, lang, "6-feedback-consent");
  await page.context().close();
}
await browser.close();
server.kill();
console.log("saved docs/screenshots/");
