// Accessibility, tap targets, responsive overflow and button smoke tests (Playwright + axe-core).
// Run: npm run build && node tests/a11y.mjs   (serves dist/ with vite preview on its own port)
// Screens: welcome, conversation, settings, help, legal, privacy, results/form (demo). English + Tamil, light + dark.
// There is no "contrast" theme and no feedback page in the app yet, so those are not covered.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const PORT = 4791;
const BASE = `http://localhost:${PORT}/`;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; ; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ }
  if (i > 50) throw new Error("preview server did not start");
  await new Promise((r) => setTimeout(r, 200));
}

const axeSrc = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const fakeTts = () => {
  const w = window;
  Object.defineProperty(w, "speechSynthesis", { configurable: true, value: {
    speak(u) { setTimeout(() => u.onend && u.onend(), 150); }, cancel() {}, getVoices() { return []; }, addEventListener() {},
  } });
};
const noRecognition = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; };

const browser = await chromium.launch();
const problems = [];
const fail = (m) => { problems.push(m); console.error("  FAIL", m); };

async function open(lang, theme, width = 320, query = "") {
  const ctx = await browser.newContext({ viewport: { width, height: 740 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => fail(`pageerror ${e.message}`));
  await page.addInitScript(fakeTts);
  await page.addInitScript(noRecognition);
  await page.addInitScript(() => { try { localStorage.setItem("kv-trust", "1"); } catch { /* no storage */ } });
  await page.addInitScript((t) => localStorage.setItem("kv-theme", t), theme);
  await page.goto(BASE + `?lang=${lang}${query}`);
  await page.waitForSelector("#root *");
  await page.waitForSelector("#splash", { state: "detached", timeout: 20000 }); // splash fades out
  return page;
}

async function audit(page, label) {
  await page.evaluate(axeSrc);
  const res = await page.evaluate(() => axe.run(document, { resultTypes: ["violations"] }));
  for (const v of res.violations) {
    if (v.impact === "serious" || v.impact === "critical") fail(`axe ${label}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  }
  // Tap targets: every visible button/link is at least 44 px in both directions.
  const small = await page.evaluate(() => [...document.querySelectorAll("button, a[href]")].filter((e) => {
    const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return r.width > 0 && s.visibility !== "hidden" && !e.closest("#splash") && (r.width < 44 || r.height < 44);
  }).map((e) => `${e.tagName.toLowerCase()}.${e.className} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 20)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  if (small.length) fail(`tap target <44px ${label}: ${small.join("; ")}`);
}

async function clickAllButtons(page) {
  // Click each visible button in turn (buttons that navigate change the list; the loop re-queries). A pageerror fails the run.
  const n = await page.locator("button:visible").count();
  for (let i = 0; i < n; i++) {
    const b = page.locator("button:visible").nth(i);
    if (!(await b.count())) break;
    const text = ((await b.getAttribute("aria-label")) || (await b.textContent()) || "").trim();
    if (/delete|मिटा|அழி/i.test(text)) continue; // opens a confirm dialog; covered by e2e
    await b.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(200);
}

const settingsBtn = (page) => page.locator(".top-actions .iconbtn").last();
const helpBtn = (page) => page.locator(".top-actions .iconbtn").first();

for (const lang of ["en", "ta"]) {
  for (const theme of ["light", "dark"]) {
    const tag = `${lang}/${theme}`;
    let page = await open(lang, theme);
    await audit(page, `welcome ${tag}`);
    await helpBtn(page).click();
    await page.waitForTimeout(200);
    await audit(page, `help ${tag}`);
    await page.close();

    page = await open(lang, theme);
    await settingsBtn(page).click();
    await page.waitForTimeout(200);
    await audit(page, `settings ${tag}`);
    await page.locator(".row").filter({ hasText: /Legal|சட்ட|कानूनी/ }).first().click();
    await page.waitForTimeout(200);
    await audit(page, `legal ${tag}`);
    await page.locator(".row").first().click();
    await page.waitForTimeout(200);
    await audit(page, `privacy ${tag}`);
    await page.close();

    page = await open(lang, theme);
    await page.waitForSelector(".menu");
    await audit(page, `menu ${tag}`);
    await page.click("button.mic");
    await page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 60000 });
    await audit(page, `conversation ${tag}`);
    await page.close();
  }
}

// Results and printable form: the demo plays a full conversation by itself.
for (const lang of ["en", "ta"]) {
  const page = await open(lang, "light", 320, "&demo=1");
  await page.waitForSelector(".paper", { timeout: 150000 });
  await page.waitForTimeout(900); // entrance animation (kv-rise) must finish or axe reads half-transparent text
  await audit(page, `results/form ${lang}`);
  await page.close();
}

// Responsive: no sideways scroll on any main screen at common widths.
for (const lang of ["en", "ta"]) {
  for (const width of [320, 375, 414, 768, 1024, 1440]) {
    const page = await open(lang, "light", width);
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if ((await wide()) > 0) fail(`welcome overflows at ${width}px (${lang})`);
    await settingsBtn(page).click();
    if ((await wide()) > 0) fail(`settings overflows at ${width}px (${lang})`);
    await page.close();
  }
}

// Every button on settings, help, legal and privacy: click it, no page error.
for (const lang of ["en", "ta"]) {
  const page = await open(lang, "light", 360);
  await helpBtn(page).click();
  await clickAllButtons(page);
  await page.reload(); await page.waitForSelector("#splash", { state: "detached" });
  await settingsBtn(page).click();
  await clickAllButtons(page);
  await page.close();
}

await browser.close();
server.kill();
if (problems.length) { console.error(`${problems.length} problem(s)`); process.exit(1); }
console.log("a11y ok");
process.exit(0);
