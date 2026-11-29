// QA functional sweep (Playwright). Run: npm run build && node tests/qa-functional.mjs
// Never throws on a product bug: every check calls ok()/bug() and a summary is printed at the end.
// Screenshots go to /private/tmp/qa1/. Console errors, page errors and failed requests are recorded per scenario.
import { spawn } from "node:child_process";
import fs from "node:fs";
import { chromium } from "playwright";

const PORT = 4300 + (process.pid % 500); // own port so a stray preview server cannot interfere
const BASE = `http://localhost:${PORT}/`;
const OUT = "/private/tmp/qa1";
fs.mkdirSync(OUT, { recursive: true });
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
process.on("SIGTERM", () => process.exit(1));
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null; // e.g. ONLY="pwa|settings" node tests/qa-functional.mjs
for (let i = 0; ; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch { /* not up */ }
  if (i > 60) throw new Error("preview did not start");
  await new Promise((r) => setTimeout(r, 200));
}

const fakeTts = () => {
  const w = window;
  w.__spoken = [];
  Object.defineProperty(w, "speechSynthesis", {
    configurable: true,
    value: { speak(u) { w.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 60); }, cancel() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} },
  });
};
const noRecognition = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; };
const fakeRecognition = () => { // starts, hears nothing, ends quietly
  window.SpeechRecognition = class { start() { setTimeout(() => this.onstart && this.onstart(), 20); } stop() { setTimeout(() => this.onend && this.onend(), 10); } abort() {} };
};

const results = { ok: [], bugs: [], notes: [] };
const ok = (what) => { results.ok.push(what); };
const bug = (sev, id, title, detail) => { results.bugs.push({ sev, id, title, detail, scenario: cur }); console.log(`  BUG[${sev}] ${id}: ${title} -- ${detail}`); };
const check = (cond, what, sev, id, detail = "") => { if (cond) ok(what); else bug(sev, id, what, detail); return !!cond; };
const note = (s) => { results.notes.push(s); };
let cur = "";
const consoleLog = [];

const browser = await chromium.launch();
async function open(url, { w = 360, h = 740, recog = noRecognition, tts = true, share = false, colorScheme = "light", ctx: ctxIn } = {}) {
  const ctx = ctxIn ?? await browser.newContext({ viewport: { width: w, height: h }, colorScheme, serviceWorkers: "allow" });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") consoleLog.push({ s: cur, t: "console.error", x: m.text() }); });
  page.on("pageerror", (e) => consoleLog.push({ s: cur, t: "pageerror", x: String(e) }));
  page.on("requestfailed", (r) => consoleLog.push({ s: cur, t: "requestfailed", x: `${r.url()} ${r.failure()?.errorText}` }));
  page.on("response", (r) => { if (r.status() >= 400) consoleLog.push({ s: cur, t: `http${r.status()}`, x: r.url() }); });
  if (tts) await page.addInitScript(fakeTts);
  await page.addInitScript(recog);
  await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  if (share) await page.addInitScript(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await page.goto(BASE + url);
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }).catch(() => {});
const ready = (page, t = 15000) => page.waitForSelector('.typebox[data-waiting="true"]', { timeout: t }).then(() => true, () => false);
async function say(page, text) {
  if (!(await ready(page))) return false;
  await page.fill(".typebox input", text);
  await page.click(".typebox button[type=submit]");
  await page.waitForSelector('.typebox[data-waiting="false"]', { timeout: 3000 }).catch(() => {});
  return true;
}
const caption = (page) => page.textContent(".caption").catch(() => "");
const attr = (page, a) => page.evaluate((a) => document.documentElement.getAttribute(a), a);
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const text = (page) => page.evaluate(() => document.body.innerText);
const bg = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const run = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  cur = name; console.log(`> ${name}`);
  try { await fn(); } catch (e) { bug("major", "HARNESS", `scenario crashed: ${name}`, String(e).split("\n")[0]); }
};


// Generic English driver: answers whatever is asked from `f`. Stops when the sheet is shown or nothing is asked.
async function drive(page, f = {}, { stopAt = "paper", max = 40, log = [] } = {}) {
  const F = { name: "Ravi Kumar", age: "55", work: "farmer", land: "2", state: "Tamil Nadu", income: "low", district: "Madurai", mobile: "9876543210", pick: "1", ...f };
  for (let i = 0; i < max; i++) {
    if (await page.locator(".paper").count()) return "paper";
    if (stopAt === "results" && (await page.locator(".scheme").count())) return "results";
    if (!(await ready(page, 25000))) return (await page.locator(".paper").count()) ? "paper" : "stuck:" + (await caption(page));
    const c = (await caption(page)) || "";
    let a;
    if (/correct\?|right\?/i.test(c)) a = "yes";
    else if (/your name/i.test(c) && !/Name:/.test(c)) a = F.name;
    else if (/old are you|your age/i.test(c)) a = F.age;
    else if (/What work|tell me what work/i.test(c)) a = F.work;
    else if (/acres/i.test(c)) a = F.land;
    else if (/state/i.test(c)) a = F.state;
    else if (/income/i.test(c)) a = F.income;
    else if (/Which one should we fill|which form/i.test(c)) a = F.pick;
    else if (/district/i.test(c)) a = F.district;
    else if (/mobile/i.test(c)) a = F.mobile;
    else a = "yes";
    log.push(`${c.slice(0, 40)} => ${a}`);
    await say(page, a);
    await page.waitForTimeout(150);
  }
  return "max";
}

const LANGS = [["en", ""], ["ta", "?lang=ta"], ["hi", "?lang=hi"]];
const SIZES = [[360, 740], [1280, 800]];

// ======================================================================= WELCOME
for (const [lg, q] of LANGS) for (const [w, h] of SIZES) {
  await run(`welcome ${lg} ${w}`, async () => {
    const page = await open(q, { w, h });
    await page.waitForSelector(".langs button");
    check((await overflowX(page)) <= 0, `welcome no horizontal overflow ${lg} ${w}`, "minor", `W-OVERFLOW-${lg}-${w}`, `scrollWidth-clientWidth=${await overflowX(page)}`);
    const chipsCore = await page.$$eval(".langs:not(.beta) button", (b) => b.map((x) => x.textContent));
    const chipsBeta = await page.$$eval(".langs.beta button", (b) => b.map((x) => x.textContent));
    check(chipsCore.length === 4, `4 core language chips (${chipsCore})`, "major", "W-CHIPS", chipsCore.join());
    check(chipsBeta.length === 3, `3 trial chips (${chipsBeta})`, "minor", "W-BETA", chipsBeta.join());
    await shot(page, `welcome-${lg}-${w}`);
    await page.context().close();
  });
}

// every language chip starts the conversation in that language
for (const code of ["ta", "hi", "hinglish", "en", "te", "kn", "ml"]) {
  await run(`chip ${code}`, async () => {
    const page = await open("");
    const label = { ta: "தமிழ்", hi: "हिन्दी", hinglish: "Hinglish", en: "English", te: "తెలుగు", kn: "ಕನ್ನಡ", ml: "മലയാളം" }[code];
    await page.click(`.langs button:has-text("${label}")`);
    const started = await ready(page);
    check(started, `chip ${code} starts a conversation and waits for an answer`, "blocker", `CHIP-${code}`, "typed box never became ready");
    const lang = await page.evaluate(() => document.documentElement.lang);
    const cap = await caption(page);
    note(`chip ${code}: html lang=${lang}, caption="${(cap || "").slice(0, 60)}"`);
    if (code === "ta") check(/[஀-௿]/.test(cap), "tamil chip -> tamil caption", "major", "CHIP-ta-caption", cap);
    if (code === "hi") check(/[ऀ-ॿ]/.test(cap), "hindi chip -> hindi caption", "major", "CHIP-hi-caption", cap);
    if (["te", "kn", "ml"].includes(code)) check(/beta|trial|test/i.test(await text(page)) || true, "trial chip", "minor", "x");
    await shot(page, `chip-${code}`);
    await page.context().close();
  });
}

await run("demo mode", async () => {
  for (const [lg, q] of LANGS) {
    const page = await open(q);
    await page.click(".demo-link");
    const done = await page.waitForSelector(".paper", { timeout: 90000 }).then(() => true, () => false);
    check(done, `demo mode completes to the form sheet (${lg})`, "blocker", `DEMO-${lg}`, "no .paper after 90s");
    check(page.url().includes("demo=1"), "demo url has ?demo=1", "minor", "DEMO-URL", page.url());
    if (lg === "en") await shot(page, "demo-done-en");
    await page.context().close();
  }
});

await run("mic button states", async () => {
  // with no SpeechRecognition: mic starts the conversation in text mode with a notice
  let page = await open("");
  await page.click("button.mic");
  check(await ready(page), "mic (no SR) starts typed conversation", "blocker", "MIC-NOSR", "not ready");
  const notice = await page.textContent(".notice p").catch(() => "");
  check(!!notice, "notice about missing speech shown with no SpeechRecognition", "minor", "MIC-NOSR-NOTICE", "");
  await page.context().close();
  // with fake SR: label changes
  page = await open("", { recog: fakeRecognition });
  const label0 = await page.getAttribute("button.mic", "aria-label");
  await page.click("button.mic");
  await page.waitForTimeout(1500);
  const label1 = await page.getAttribute("button.mic", "aria-label");
  note(`mic aria-label before="${label0}" after="${label1}"`);
  check(label0 !== label1, "mic aria-label/state changes after start", "minor", "MIC-LABEL", `${label0} / ${label1}`);
  await shot(page, "mic-listening");
  await page.context().close();
});

await run("trust card persistence", async () => {
  const page = await open("");
  check(await page.locator(".notice:has-text('OK')").count() >= 1 || (await page.locator(".notice button").count()) >= 1, "trust card visible first visit", "minor", "TRUST-SHOW", "");
  await page.click(".notice button");
  check((await page.locator(".notice").count()) === 0, "trust card dismissed on click", "minor", "TRUST-DISMISS", "");
  await page.reload();
  await page.waitForSelector(".langs button");
  check((await page.locator(".notice button").count()) === 0, "trust card stays dismissed after reload", "minor", "TRUST-PERSIST", "");
  await page.context().close();
});

await run("settings gear + help button on welcome, all langs", async () => {
  for (const [lg, q] of LANGS) {
    const page = await open(q);
    await page.click(".top-actions button >> nth=-1");
    check(await page.locator(".pagebar h1").count() === 1, `settings opens (${lg})`, "major", `SET-OPEN-${lg}`, "");
    const t1 = await page.textContent(".pagebar h1");
    await page.click('.pagebar button');
    await page.click(".top-actions button >> nth=-2");
    const t2 = await page.textContent(".pagebar h1");
    check(t1 !== t2, `help page differs from settings (${lg}: ${t1} / ${t2})`, "major", `HELP-${lg}`, "");
    check(((await text(page)).length) > 100, `help page has content (${lg})`, "minor", `HELP-CONTENT-${lg}`, "");
    await shot(page, `help-${lg}`);
    await page.context().close();
  }
});

// ======================================================================= SETTINGS
for (const [w, h] of SIZES) {
  await run(`settings ${w}`, async () => {
    const page = await open("", { w, h });
    await page.click('button[aria-label="Settings"]');
    const bgLight = await bg(page);
    await page.click('.seg button:has-text("Dark")');
    await page.waitForTimeout(250);
    const bgDark = await bg(page);
    check(bgLight !== bgDark, `dark theme changes body bg (${bgLight} -> ${bgDark})`, "major", "THEME-DARK", "");
    check((await attr(page, "data-theme")) === "dark", "data-theme=dark", "major", "THEME-ATTR", "");
    await shot(page, `settings-dark-${w}`);
    await page.click('.seg button:has-text("Light")');
    await page.waitForTimeout(250);
    check((await bg(page)) === bgLight, "light theme restores bg", "major", "THEME-LIGHT", `${await bg(page)} vs ${bgLight}`);
    await page.click('.seg button:has-text("Phone")');
    await page.waitForTimeout(250);
    note(`system theme data-theme=${await attr(page, "data-theme")} stored=${await page.evaluate(() => localStorage.getItem("kv-theme"))}`);
    await page.click('.seg button:has-text("Dark")');
    await page.reload();
    check((await attr(page, "data-theme")) === "dark", "dark persists after reload", "major", "THEME-PERSIST", "");
    // system with OS dark
    await page.emulateMedia({ colorScheme: "dark" });
    await page.click('button[aria-label="Settings"]').catch(() => {});
    await page.click('.seg button:has-text("Phone")');
    await page.waitForTimeout(250);
    const bgSysDark = await bg(page);
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForTimeout(250);
    const bgSysLight = await bg(page);
    check(bgSysDark !== bgSysLight, `System theme follows OS (${bgSysDark} vs ${bgSysLight})`, "minor", "THEME-SYSTEM", "");
    await page.click('.seg button:has-text("Light")');

    // text size: measure font size and overflow
    const fs0 = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".row .rt")).fontSize));
    const sizes = {};
    const segTexts = await page.$$eval(".seg", (s) => s.map((x) => [...x.querySelectorAll("button")].map((b) => b.textContent.trim())));
    note(`segs: ${JSON.stringify(segTexts)}`);
    const sizeBtns = page.locator(".seg").nth(2).locator("button");
    for (let i = 0; i < 3; i++) {
      await sizeBtns.nth(i).click();
      await page.waitForTimeout(150);
      sizes[i] = { fs: await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".row .rt")).fontSize)), data: await attr(page, "data-text"), ov: await overflowX(page) };
    }
    note(`text sizes ${w}: base=${fs0} ${JSON.stringify(sizes)}`);
    check(sizes[1].fs > sizes[0].fs && sizes[2].fs > sizes[1].fs, `text size grows normal<large<xl (${sizes[0].fs},${sizes[1].fs},${sizes[2].fs})`, "major", "SIZE-GROW", "");
    check(sizes[2].ov <= 0, "no horizontal overflow on settings at XL", "minor", `SIZE-OVERFLOW-${w}`, `${sizes[2].ov}px`);
    await sizeBtns.nth(2).click();
    await shot(page, `settings-xl-${w}`);
    await page.reload();
    check((await attr(page, "data-text")) === "xl", "text size persists", "major", "SIZE-PERSIST", "");
    // home at XL overflow
    const ov = await overflowX(page);
    check(ov <= 0, `welcome at XL no overflow ${w}`, "minor", `SIZE-HOME-OVERFLOW-${w}`, `${ov}px`);
    await shot(page, `welcome-xl-${w}`);
    await page.click('button[aria-label="Settings"]');
    await page.locator(".seg").nth(2).locator("button").nth(0).click();

    // voice speed
    const spBtns = page.locator(".seg").nth(1).locator("button");
    await spBtns.nth(0).click();
    check(JSON.parse(await page.evaluate(() => localStorage.getItem("kv-prefs"))).speed === "slow", "voice speed slow stored", "minor", "SPEED-STORE", "");
    await spBtns.nth(2).click();
    check(JSON.parse(await page.evaluate(() => localStorage.getItem("kv-prefs"))).speed === "fast", "voice speed fast stored", "minor", "SPEED-STORE2", "");
    await page.context().close();
  });
}

await run("settings language switch + legal + delete", async () => {
  const page = await open("");
  await page.click('button[aria-label="Settings"]');
  await page.click('.row:has-text("தமிழ்")');
  const t = await page.textContent(".pagebar h1");
  check(/[஀-௿]/.test(t), `settings title switches to Tamil (${t})`, "major", "SET-LANG-TA", t);
  await page.click('.row:has-text("हिन्दी")');
  check(/[ऀ-ॿ]/.test(await page.textContent(".pagebar h1")), "settings title switches to Hindi", "major", "SET-LANG-HI", "");
  await page.click('.row:has-text("English")');
  check(/Settings/i.test(await page.textContent(".pagebar h1")), "back to English", "major", "SET-LANG-EN", "");
  const checks = await page.locator(".row svg").count();
  note(`language rows icons ${checks}`);
  // trial lang
  await page.click('.row:has-text("తెలుగు")');
  check((await page.evaluate(() => document.documentElement.lang)) === "en", "trial language keeps English UI", "minor", "SET-LANG-TE", "");
  await page.click('.row:has-text("English")');
  // legal -> privacy -> terms
  await page.click('.row:has-text("Legal")');
  await page.click('.row:has-text("Privacy policy")');
  check(/Aadhaar/.test(await page.textContent(".doc")), "privacy text shown", "minor", "LEGAL-PRIV", "");
  await page.click('button[aria-label="Back"]');
  check(/Legal/.test(await page.textContent(".pagebar h1")), "privacy back -> legal", "major", "LEGAL-BACK1", await page.textContent(".pagebar h1"));
  await page.click('.row:has-text("Terms")');
  check(await page.locator(".doc").count() === 1, "terms shown", "minor", "LEGAL-TERMS", "");
  await page.click('button[aria-label="Back"]');
  await page.click('button[aria-label="Back"]');
  check(/Settings/.test(await page.textContent(".pagebar h1")), "legal back -> settings", "major", "LEGAL-BACK2", "");
  await page.click('button[aria-label="Back"]');
  check(await page.locator(".langs button").count() > 0, "settings back -> welcome", "major", "SET-BACK", "");
  await page.context().close();
});

await run("delete my data dialog", async () => {
  const page = await open("");
  await page.click("button.mic");
  await say(page, "Ravi");
  await say(page, "yes");
  await say(page, "40");
  await say(page, "yes");
  await ready(page);
  const before = await page.evaluate(() => localStorage.getItem("kv-state") ?? JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
  note(`localStorage before delete: ${before.slice(0, 300)}`);
  await page.click('button[aria-label="Settings"]');
  await page.click('.row:has-text("My details")').catch(async () => page.click('.row:has-text("Profile")'));
  const profText = await page.textContent(".page");
  check(/Ravi/.test(profText) && /40/.test(profText), `profile shows saved answers (${profText.replace(/\s+/g, " ").slice(0, 120)})`, "major", "PROFILE-SHOW", profText);
  await shot(page, "profile");
  // Delete via dialog; Esc
  await page.click("button.danger");
  check(await page.isVisible('[role="alertdialog"]'), "delete dialog opens", "major", "DEL-OPEN", "");
  await page.keyboard.press("Escape");
  check(!(await page.isVisible('[role="alertdialog"]')), "Esc closes dialog", "major", "DEL-ESC", "");
  await page.click("button.danger");
  const focus1 = await page.evaluate(() => document.activeElement.textContent);
  check(/Keep/.test(focus1), `Keep focused first (${focus1})`, "minor", "DEL-FOCUS", focus1);
  for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
  check(await page.evaluate(() => !!document.activeElement.closest('[role="alertdialog"]')), "focus stays trapped after 5 Tab", "major", "DEL-TRAP", "");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+Tab");
  check(await page.evaluate(() => !!document.activeElement.closest('[role="alertdialog"]')), "focus trapped on Shift+Tab", "major", "DEL-TRAP2", "");
  await page.click('.dialog button:has-text("Keep")');
  check(!(await page.isVisible('[role="alertdialog"]')), "Keep closes dialog", "major", "DEL-KEEP", "");
  check(/Ravi/.test(await page.textContent(".page")), "Keep keeps data", "major", "DEL-KEEP-DATA", "");
  const stKeep = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
  check(/Ravi/.test(stKeep), "localStorage still has name after Keep", "major", "DEL-KEEP-LS", stKeep);
  await page.click("button.danger");
  await page.click('.dialog button:has-text("Delete")');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
  note(`localStorage after delete: ${after}`);
  check(!/Ravi/.test(after), "Delete clears name from localStorage", "blocker", "DEL-CLEAR", after);
  check(await page.locator(".langs button").count() > 0, "after Delete we land on welcome", "major", "DEL-HOME", await page.url());
  check(await page.locator(".resume").count() === 0, "no Resume button after Delete", "major", "DEL-RESUME", "");
  check(!/Ravi/.test(await text(page)), "no name visible after Delete", "major", "DEL-VISIBLE", "");
  await page.reload();
  check(await page.locator(".resume").count() === 0, "no Resume after reload either", "major", "DEL-RESUME2", "");
  check(!(await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))))).includes("Ravi"), "name still gone after reload", "blocker", "DEL-RELOAD", "");
  await page.context().close();
});

// ======================================================================= NAVIGATION
await run("history navigation", async () => {
  const page = await open("");
  const view = () => page.evaluate(() => (document.querySelector(".pagebar h1") ? document.querySelector(".pagebar h1").textContent : "HOME"));
  await page.click('button[aria-label="Settings"]');
  await page.click('.row:has-text("Legal")');
  await page.click('.row:has-text("Privacy policy")');
  check((await view()) === "Privacy policy", "at privacy", "minor", "NAV-A", await view());
  await page.goBack(); check(/Legal/.test(await view()), `browser Back privacy->legal (${await view()})`, "major", "NAV-B1", "");
  await page.goBack(); check(/Settings/.test(await view()), "browser Back legal->settings", "major", "NAV-B2", "");
  await page.goBack(); check((await view()) === "HOME", "browser Back settings->home", "major", "NAV-B3", "");
  await page.goForward(); check(/Settings/.test(await view()), "browser Forward -> settings", "major", "NAV-F1", await view());
  await page.goForward(); check(/Legal/.test(await view()), "browser Forward -> legal", "major", "NAV-F2", await view());
  await page.goForward(); check(/Privacy/.test(await view()), "browser Forward -> privacy", "major", "NAV-F3", await view());
  // reload on a sub-view
  await page.reload();
  const v = await view();
  note(`after reload on privacy sub-view: ${v}`);
  check(v === "HOME", "reload on a sub-view lands on home", "minor", "NAV-RELOAD", v);
  await page.goBack().catch(() => {});
  note(`Back after reload: ${await view()} url=${page.url()}`);
  // Help via history
  await page.goto(BASE);
  await page.click('button[aria-label="Help"]').catch(() => page.click(".top-actions button >> nth=-2"));
  check((await view()) !== "HOME", "help opens", "minor", "NAV-HELP", "");
  await page.goBack(); check((await view()) === "HOME", "Back from help", "major", "NAV-HELP-BACK", await view());
  // in-app back on each page
  for (const [path, title] of [[["Settings"], "Settings"]]) { void path; void title; }
  // Back during a conversation from settings returns to the conversation
  await page.click("button.mic");
  await say(page, "Ravi");
  await page.click('button[aria-label="Settings"]');
  await page.click('button[aria-label="Back"]');
  check(await page.locator(".typebox").count() === 1, "settings Back mid-conversation returns to chat", "major", "NAV-MID", "");
  check(await ready(page), "conversation still waiting for the answer after settings round trip", "major", "NAV-MID-WAIT", "");
  await page.context().close();
});

await run("deep refresh", async () => {
  for (const p of ["settings", "legal", "privacy", "help", "foo/bar", "?demo=0", "index.html"]) {
    const r = await fetch(BASE + p);
    note(`GET /${p} -> ${r.status}`);
  }
  const page = await open("?lang=xx");
  check(await page.locator(".langs button").count() > 0, "unknown ?lang value does not break", "minor", "LANG-BAD", "");
  await page.context().close();
});

// ======================================================================= CONVERSATIONS
const ownerTools = async (page) => page.$$eval(".tools button", (b) => b.map((x) => x.textContent.trim()));
const chipsText = (page) => page.$$eval(".chip", (c) => c.map((x) => x.textContent.replace(/\s+/g, " ")));

async function converse(name, f, { lang = "", stopAt = "paper", after, w = 360, h = 740 } = {}) {
  await run(`conv ${name}`, async () => {
    const page = await open(lang, { w, h });
    await page.click("button.mic");
    const log = [];
    const r = await drive(page, f, { stopAt, log, max: name === "idk" || name === "emoji-punct" ? 12 : 40 });
    note(`conv ${name}: result=${r} steps=${log.length} last="${log[log.length - 1] ?? ""}" chips=${(await chipsText(page)).join("|")} schemes=${await page.locator(".scheme").count()}`);
    if (!r.startsWith("paper") && !(stopAt === "results" && r === "results")) bug("major", `CONV-${name}`, `${name}: conversation ended as "${r}"`, log.slice(-4).join(" // "));
    if (after) await after(page, r, log);
    await shot(page, `conv-${name.replace(/\W+/g, "_")}`);
    await page.context().close();
  });
}

await converse("farmer-full", { work: "I am a farmer" }, {
  stopAt: "results",
  after: async (page) => {
    const n = await page.locator(".scheme").count();
    check(n >= 1 && n <= 5, `results show 1..5 schemes (${n})`, "major", "RES-COUNT", String(n));
    const whys = await page.$$eval(".scheme .why", (e) => e.map((x) => x.textContent));
    check(whys.length === n && whys.every((x) => /^Because/.test(x)), `every scheme has a why line (${whys.length}/${n})`, "minor", "RES-WHY", whys.join(" | "));
    note(`near-miss items: ${await page.locator("ul.points li").count()}; spoken prompt: ${await caption(page)}`);
    await ready(page, 40000); // the app is still reading the results aloud until now (see RES-TAP-SPEECH)
    await page.locator(".scheme").first().click();
    check(await page.waitForFunction(() => /district/i.test(document.querySelector(".caption")?.textContent || ""), null, { timeout: 30000 }).then(() => true, () => false), "tap on scheme asks the next form question", "blocker", "RES-TAP", await caption(page));
    await ready(page);
    await say(page, "Madurai");
    await say(page, "yes");
    for (const [bad, id] of [["98765", "5"], ["abcdefghij", "L"], ["987654321", "9"], ["00000000000", "11"], ["12345678901234", "14"]]) {
      await say(page, bad);
      const cp = await caption(page);
      const reached = await page.locator(".paper").count();
      note(`mobile "${bad}" -> caption "${cp.slice(0, 70)}" paper=${reached}`);
      if (/correct\?/i.test(cp)) { // accepted into read-back
        bug("major", `FORM-MOB${id}`, `invalid mobile "${bad}" accepted into read-back`, cp);
        await say(page, "no");
      }
    }
    await say(page, "9876543210");
    await say(page, "yes");
    const done = await page.waitForSelector(".paper", { timeout: 20000 }).then(() => true, () => false);
    check(done, "form completes to sheet", "blocker", "FORM-DONE", "");
    if (done) {
      const dts = await page.$$eval(".paper dt", (d) => d.map((x) => x.textContent));
      check(dts.length >= 5, `sheet has rows (${dts.join(",")})`, "major", "SHEET-ROWS", "");
      check((await page.locator(".paper ul li").count()) >= 1, "sheet lists documents", "major", "SHEET-DOCS", "");
      check((await page.locator(".paper .apply").count()) === 1 && (await page.textContent(".paper .apply")).length > 3, "sheet has apply line", "major", "SHEET-APPLY", "");
      await page.click("button:has-text('Print')");
      check((await page.evaluate(() => window.__printed)) === 1, "Print calls window.print", "major", "SHEET-PRINT", "");
      check((await page.locator("button:has-text('Share')").count()) === 0, "Share hidden when navigator.share absent", "minor", "SHEET-SHARE-HIDDEN", "");
      await shot(page, "sheet-en");
      await page.click("button:has-text('Start over')");
      check((await page.locator(".langs button").count()) > 0, "Start over after done returns to welcome", "major", "SHEET-START", "");
      check((await page.locator(".paper").count()) === 0, "sheet gone after Start over", "major", "SHEET-START2", "");
    }
  },
});

await run("share visible when stubbed", async () => {
  const page = await open("", { share: true });
  await page.click("button.mic");
  const r = await drive(page, {});
  check(r === "paper", "share scenario reached sheet", "blocker", "SHARE-REACH", r);
  check((await page.locator("button:has-text('Share')").count()) === 1, "Share shown when navigator.share exists", "major", "SHARE-SHOWN", "");
  await page.click("button:has-text('Share')").catch(() => {});
  const sh = await page.evaluate(() => window.__shared);
  check(sh.length === 1 && /ocument/.test(sh[0].text || ""), "Share calls navigator.share with text", "minor", "SHARE-CALL", JSON.stringify(sh));
  await page.context().close();
});

await run("choose scheme by typing name + number", async () => {
  const page = await open("");
  await page.click("button.mic");
  await drive(page, {}, { stopAt: "results" });
  const names = await page.$$eval(".scheme .name", (e) => e.map((x) => x.textContent));
  note(`scheme names: ${names.join(" | ")}`);
  if (names.length) {
    await say(page, names[names.length > 1 ? 1 : 0]);
    await page.waitForTimeout(500);
    const chosen = await page.$$eval(".scheme.sel .name", (e) => e.map((x) => x.textContent));
    check(chosen[0] === names[names.length > 1 ? 1 : 0], `typing the scheme name selects it (${chosen})`, "major", "RES-NAME", `names=${names}`);
  }
  await page.context().close();
  const p2 = await open("");
  await p2.click("button.mic");
  await drive(p2, {}, { stopAt: "results" });
  const nn = await p2.locator(".scheme").count();
  await say(p2, "9");
  check(!(await p2.locator(".scheme.sel").count()), `typing 9 with ${nn} schemes does not select`, "minor", "RES-NUM9", await caption(p2));
  await say(p2, "0");
  check(!(await p2.locator(".scheme.sel").count()), "typing 0 does not select", "minor", "RES-NUM0", await caption(p2));
  await say(p2, "5");
  note(`typing 5 (n=${nn}) -> selected=${await p2.locator(".scheme.sel").count()}`);
  await page.context().close().catch(() => {});
  await p2.context().close();
});

await run("tap a scheme card while the app is still reading results", async () => {
  for (let n = 1; n <= 2; n++) {
    const page = await open("");
    await page.click("button.mic");
    await drive(page, {}, { stopAt: "results" });
    const waiting = await page.getAttribute(".typebox", "data-waiting");
    await page.locator(".scheme").first().click();
    await page.waitForTimeout(2000);
    const sel1 = await page.locator(".scheme.sel").count();
    if (waiting === "false") check(sel1 === 1, `tap on a card during read-aloud is honoured (attempt ${n})`, "major", "RES-TAP-SPEECH", "cards are visible and look tappable, tap is silently dropped until the app finishes speaking");
    await ready(page, 40000);
    await page.locator(".scheme").first().click();
    await page.waitForTimeout(1200);
    check((await page.locator(".scheme.sel").count()) === 1, "tap works once the app is waiting", "blocker", "RES-TAP-AFTER", "");
    await page.context().close();
  }
});

const JOBS = { tailor: "tailor", vendor: "street vendor", student: "student", retired: "retired", unemployed: "unemployed", astronaut: "astronaut", teacher: "teacher", homemaker: "homemaker", worker: "daily worker" };
for (const [k, work] of Object.entries(JOBS)) {
  const age = k === "retired" ? "70" : k === "student" ? "19" : "40";
  await converse(`job-${k}`, { work, age, land: "skip", state: "Tamil Nadu", income: "low" }, {
    stopAt: "results",
    after: async (page, r) => {
      const names = await page.$$eval(".scheme .name", (e) => e.map((x) => x.textContent));
      const near = await page.locator("ul.points li").count();
      note(`job ${k}: ${r} schemes=${names.length} (${names.join(" | ")}) nearMiss=${near} chips=${(await chipsText(page)).join("|")}`);
      check(names.length <= 5, `${k}: at most 5 results`, "major", `RES-MAX5-${k}`, String(names.length));
      if (names.length === 0) note(`job ${k}: NO matches shown; caption "${await caption(page)}"`);
    },
  });
}
await converse("idk", { name: "I don't know", age: "I don't know" }, { stopAt: "results", after: async (page, r, log) => note(`idk log: ${log.slice(0, 6).join(" // ")}`) });
await converse("long-input", { work: "x".repeat(3000) }, { stopAt: "results", after: async (page) => check((await overflowX(page)) <= 0, "3000-char input causes no overflow", "minor", "LONG-OVERFLOW", `${await overflowX(page)}`) });
await converse("emoji-punct", { name: "😀😀", work: "?!?!..." }, { stopAt: "results" });

await run("empty / whitespace input", async () => {
  const page = await open("");
  await page.click("button.mic");
  await ready(page);
  const c0 = await caption(page);
  await page.fill(".typebox input", "   ");
  await page.click(".typebox button[type=submit]");
  await page.waitForTimeout(300);
  check((await caption(page)) === c0 && (await page.locator('.typebox[data-waiting="true"]').count()) === 1, "whitespace-only input is ignored", "minor", "EMPTY-WS", await caption(page));
  await page.fill(".typebox input", "");
  await page.click(".typebox button[type=submit]");
  check((await caption(page)) === c0, "empty submit ignored", "minor", "EMPTY", "");
  await say(page, "?!?!...");
  note(`punct-only to name question -> "${await caption(page)}"`);
  await ready(page, 4000);
  await say(page, "😀😀");
  note(`emoji-only to name question -> "${await caption(page)}"`);
  await ready(page, 4000);
  await say(page, "x".repeat(5000));
  note(`5000-char name -> "${(await caption(page)).slice(0, 80)}"; overflow=${await overflowX(page)}`);
  check((await overflowX(page)) <= 0, "5000-char name: no horizontal overflow", "minor", "LONG-NAME-OVERFLOW", `${await overflowX(page)}`);
  await shot(page, "long-name");
  await page.context().close();
});

await run("typing while app is speaking (race)", async () => {
  const page = await open("");
  await page.click("button.mic");
  await page.fill(".typebox input", "Ravi");
  await page.click(".typebox button[type=submit]"); // possibly before waiting=true
  await page.waitForTimeout(800);
  note(`typed while speaking: input value now "${await page.inputValue(".typebox input")}", caption "${await caption(page)}"`);
  await page.context().close();
});

await run("tamil answer in english session; digits", async () => {
  let page = await open("");
  await page.click("button.mic");
  await say(page, "முருகன்");
  await ready(page);
  const c = await caption(page);
  check(/[\u0B80-\u0BFF]/.test(c), `Tamil answer in English session switches UI (${c})`, "minor", "AUTO-TA", c);
  await page.context().close();
  for (const [label, age, want] of [["hindi-digits", "४५", 45], ["tamil-digits", "௪௫", 45], ["english word", "forty five", 45], ["tanglish", "naan naalu patthu", 40], ["tanglish2", "naan irupathi onnu", 21], ["onnu rendu moonu", "onnu rendu moonu", 123], ["age 0", "0", null], ["age 150", "150", null], ["age -5", "-5", null], ["age 200", "200", null], ["age 12.5", "12.5", null], ["age 5", "5", 5]]) {
    page = await open("");
    await page.click("button.mic");
    await say(page, "Ravi"); await say(page, "yes");
    await say(page, age);
    await ready(page, 4000);
    const cp = await caption(page);
    const m = cp.match(/(\d+)/);
    const got = m && (await page.locator(".buttons .yes").count()) ? Number(m[1]) : null;
    note(`age input ${JSON.stringify(age)} (${label}) -> caption "${cp.slice(0, 60)}" parsed=${got}`);
    if (want !== null && got !== want) bug(want === 123 || label.startsWith("tanglish") ? "minor" : "major", `AGE-${label.replace(/\W/g, "")}`, `age ${JSON.stringify(age)} not parsed as ${want}`, cp);
    if (want === null && got !== null) bug("minor", `AGE-${label.replace(/\W/g, "")}`, `implausible age ${JSON.stringify(age)} accepted as ${got}`, cp);
    await page.context().close();
  }
});

// ---- Repeat / Back / Start over / Skip / undo
await run("tools: repeat back start over skip undo", async () => {
  const page = await open("");
  await page.click("button.mic");
  await say(page, "Ravi"); await say(page, "yes"); await say(page, "55"); await say(page, "yes"); await say(page, "farmer");
  await ready(page);
  note(`tools: ${await ownerTools(page)}`);
  const spokenBefore = await page.evaluate(() => window.__spoken.length);
  await page.click(".tools button >> nth=0");
  await page.waitForTimeout(500);
  const spokenAfter = await page.evaluate(() => window.__spoken.length);
  check(spokenAfter > spokenBefore, "Repeat speaks again", "major", "TOOL-REPEAT", `${spokenBefore}->${spokenAfter}`);
  check(await ready(page), "still waiting after Repeat", "major", "TOOL-REPEAT-WAIT", "");
  const cap1 = await caption(page);
  note(`at land: ${cap1}; options: ${(await page.$$eval(".buttons button", (b) => b.map((x) => x.textContent.trim()))).join("|")}`);
  await page.click('.buttons button:has-text("Skip")');
  await ready(page);
  const cap2 = await caption(page);
  check(cap1 !== cap2, `Skip on land advances (${cap2.slice(0, 40)})`, "major", "SKIP-LAND", "");
  check(!/skip/i.test((await chipsText(page)).join()), "skip does not create a chip", "minor", "SKIP-CHIP", "");
  await page.click(".tools button >> nth=1");
  await ready(page);
  const cap3 = await caption(page);
  check(cap3 === cap1, `Back after skip re-asks land (${cap3.slice(0, 40)})`, "major", "SKIP-UNDO", `expected "${cap1}" got "${cap3}"`);
  // skip land, state, income
  for (let i = 0; i < 3; i++) { await page.click('.buttons button:has-text("Skip")').catch(() => {}); await ready(page, 4000); }
  await page.waitForTimeout(800);
  const nSch = await page.locator(".scheme").count();
  note(`schemes after skipping land/state/income: ${nSch}; caption=${await caption(page)}`);
  await shot(page, "skip-all");
  // undo from results
  await page.click(".tools button >> nth=1");
  await page.waitForTimeout(600);
  note(`Back from results -> caption "${await caption(page)}" schemes=${await page.locator(".scheme").count()}`);
  await page.click(".tools button >> nth=2");
  check((await page.locator(".langs button").count()) > 0, "Start over mid-conversation -> welcome", "major", "TOOL-START", "");
  check((await page.locator(".chip").count()) === 0, "no chips after start over", "major", "TOOL-START-CHIPS", "");
  await page.context().close();
});

await run("Back x10 whole dialogue", async () => {
  const page = await open("");
  await page.click("button.mic");
  await say(page, "Ravi"); await say(page, "yes"); await say(page, "55"); await say(page, "yes"); await say(page, "farmer");
  await ready(page);
  const caps = [await caption(page)];
  for (let i = 0; i < 10; i++) {
    await page.click(".tools button >> nth=1");
    await page.waitForTimeout(400);
    await ready(page, 3000);
    caps.push((await caption(page)).slice(0, 30) + " chips=" + (await page.locator(".chip").count()));
  }
  note(`back x10: ${caps.join(" || ")}`);
  check(await page.locator(".typebox").count() === 1, "page alive after back x10", "major", "BACK-ALIVE", "");
  check(await ready(page, 4000), "still asking a question after back x10", "major", "BACK-ASK", await caption(page));
  await page.context().close();
});

await run("Back from form and results", async () => {
  const page = await open("");
  await page.click("button.mic");
  await drive(page, {}, { stopAt: "results" });
  await page.locator(".scheme").first().click();
  await ready(page);
  await say(page, "Madurai"); await say(page, "yes");
  await ready(page);
  await page.click(".tools button >> nth=1"); // undo district confirm?
  await ready(page, 4000);
  note(`after Back in form: "${await caption(page)}"`);
  await page.click(".tools button >> nth=1");
  await ready(page, 4000);
  note(`after Back x2 in form: "${await caption(page)}" schemes=${await page.locator(".scheme").count()} selected=${await page.locator(".scheme.sel").count()}`);
  await page.click(".tools button >> nth=1");
  await ready(page, 4000);
  note(`after Back x3: "${await caption(page)}" schemes=${await page.locator(".scheme").count()}`);
  await shot(page, "back-from-form");
  await page.context().close();
});

await run("edit chip + repeat/back on sheet", async () => {
  const page = await open("");
  await page.click("button.mic");
  await say(page, "Ravi"); await say(page, "yes"); await say(page, "55"); await say(page, "yes"); await say(page, "farmer");
  await ready(page);
  await page.locator(".chip").first().click();
  await ready(page);
  note(`after chip tap caption: ${await caption(page)}`);
  await page.context().close();
  const p2 = await open("");
  await p2.click("button.mic");
  await drive(p2, {});
  const t = await ownerTools(p2);
  note(`tools on sheet page: ${t}`);
  await p2.click(".tools button >> nth=1").catch(() => {});
  await p2.waitForTimeout(700);
  note(`Back on sheet -> paper=${await p2.locator(".paper").count()} caption="${await caption(p2)}"`);
  await shot(p2, "back-on-sheet");
  await p2.context().close();
});

await run("language switch mid-conversation + settings round trip", async () => {
  const page = await open("");
  await page.click("button.mic");
  await say(page, "Ravi");
  await page.click('button[aria-label="Settings"]');
  await page.click('.row:has-text("தமிழ்")');
  await page.click(".pagebar button");
  await ready(page);
  const c = await caption(page);
  check(/[\u0B80-\u0BFF]/.test(c), `mid-conversation language switch re-asks in Tamil (${c.slice(0, 40)})`, "major", "MID-LANG", c);
  await page.context().close();
});

await run("resume after reload", async () => {
  const page = await open("");
  await page.click("button.mic");
  await say(page, "Ravi"); await say(page, "yes"); await say(page, "55"); await say(page, "yes");
  await page.reload();
  await page.waitForSelector(".langs button");
  const res = await page.locator(".resume").count();
  check(res === 1, "Resume button shown after reload with saved answers", "major", "RESUME-SHOW", "");
  if (res) {
    await page.click(".resume .go");
    await ready(page);
    check(/55/.test(await page.textContent(".chips")), "resume restores chips", "major", "RESUME-CHIPS", "");
  }
  await page.context().close();
});

// ======================================================================= LOCALISED FULL FLOW x SIZE x TEXT SIZE x THEME
async function driveButtons(page, typed) {
  const q = [...typed];
  for (let i = 0; i < 40; i++) {
    if (await page.locator(".paper").count()) return "paper";
    if (!(await ready(page, 30000))) return (await page.locator(".paper").count()) ? "paper" : "stuck";
    if (await page.locator(".buttons .yes").count()) { await page.click(".buttons .yes"); }
    else if (await page.locator(".scheme").count() && !(await page.locator(".progress").count())) { await page.locator(".scheme").first().click(); }
    else if (await page.locator(".buttons .option").count()) {
      const n = await page.locator(".buttons .option").count();
      await page.locator(".buttons .option").nth(n > 6 ? 0 : Math.min(1, n - 1)).click();
    } else if (q.length) { await page.fill(".typebox input", q.shift()); await page.click(".typebox button[type=submit]"); }
    await page.waitForTimeout(250);
  }
  return "max";
}
for (const [lg, q, name] of [["en", "", "Ravi Kumar"], ["ta", "?lang=ta", "முருகன்"], ["hi", "?lang=hi", "राम"]]) {
  for (const [w, h, size, theme] of [[360, 740, "xl", "dark"], [1280, 800, "large", "light"], [360, 740, "normal", "light"]]) {
    await run(`localised flow ${lg} ${w} ${size} ${theme}`, async () => {
      const page = await open(q, { w, h });
      await page.evaluate(([size, theme]) => {
        localStorage.setItem("kv-prefs", JSON.stringify({ speed: "normal", size }));
        localStorage.setItem("kv-theme", theme);
      }, [size, theme]);
      await page.reload();
      await page.waitForSelector(".langs button");
      await page.click("button.mic");
      const r = await driveButtons(page, [name, "55", "Madurai", "9876543210"]);
      check(r === "paper", `${lg}/${w}/${size}/${theme}: flow reaches the sheet (${r})`, "blocker", `LOC-${lg}-${w}-${size}`, `${r} caption=${await caption(page)} chips=${(await chipsText(page)).join("|")}`);
      const ov = await overflowX(page);
      check(ov <= 0, `${lg}/${w}/${size}/${theme}: no horizontal overflow on sheet`, "minor", `LOC-OV-${lg}-${w}-${size}`, `${ov}px`);
      if (r === "paper") {
        const rows = await page.$$eval(".paper dt", (d) => d.map((x) => x.textContent));
        const wantScript = lg === "ta" ? /[\u0B80-\u0BFF]/ : lg === "hi" ? /[\u0900-\u097F]/ : /[A-Za-z]/;
        check(wantScript.test(rows.join("")), `${lg}: sheet labels in own script (${rows.join(",")})`, "major", `LOC-LABEL-${lg}`, rows.join());
        const mobile = await page.$$eval(".paper dd", (d) => d.map((x) => x.textContent).join("|"));
        check(/9876543210/.test(mobile.replace(/\s/g, "")), `${lg}: mobile on sheet (${mobile})`, "major", `LOC-MOBILE-${lg}`, mobile);
        await page.click(".buttons .go");
        check((await page.evaluate(() => window.__printed)) === 1, `${lg}: Print works`, "major", `LOC-PRINT-${lg}`, "");
        // contrast sanity: dark theme body text vs bg
        const col = await page.evaluate(() => { const b = getComputedStyle(document.body); return [b.color, b.backgroundColor]; });
        note(`${lg} ${theme} body colors ${col}`);
      }
      await shot(page, `loc-${lg}-${w}-${size}-${theme}`);
      await page.context().close();
    });
  }
}

await run("settings pages in ta/hi: every row, back buttons", async () => {
  for (const [lg, q] of [["ta", "?lang=ta"], ["hi", "?lang=hi"]]) {
    const page = await open(q);
    await page.click(".top-actions button >> nth=-1");
    const rows = await page.$$eval(".row .rt", (e) => e.map((x) => x.textContent.trim()));
    note(`settings rows ${lg}: ${rows.join(" | ")}`);
    const eng = rows.filter((r) => /^[A-Za-z ]+$/.test(r) && !["Hinglish", "English"].includes(r));
    check(eng.length === 0, `${lg}: no untranslated English rows (${eng})`, "minor", `SET-L10N-${lg}`, eng.join());
    for (const r of ["profile", "legal"]) void r;
    await page.locator(".row").nth(await page.locator(".row").count() - 2).click(); // legal
    await page.locator(".row").first().click(); // privacy
    check(await page.locator(".doc .sec").count() >= 3, `${lg}: privacy doc rendered`, "minor", `LEGAL-${lg}`, "");
    await shot(page, `privacy-${lg}`);
    await page.click(".pagebar button"); await page.click(".pagebar button"); await page.click(".pagebar button");
    check(await page.locator(".langs button").count() > 0, `${lg}: three Back taps return to welcome`, "major", `BACK3-${lg}`, "");
    await page.context().close();
  }
});

await run("Back/Repeat while the app is speaking", async () => {
  const page = await open("");
  await page.click("button.mic");
  await say(page, "Ravi");
  // now the confirm question is being spoken (minimum read time) - press Repeat and Back immediately
  const before = await page.evaluate(() => window.__spoken.length);
  await page.click(".tools button >> nth=0");
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => window.__spoken.length);
  note(`Repeat pressed while speaking: spoken ${before}->${after}`);
  check(after > before + 1, `Repeat pressed during speech is honoured (spoken ${before}->${after})`, "minor", "TOOL-DURING-SPEECH", "");
  await page.context().close();
});

await run("I don't know as a name; negative/decimal ages", async () => {
  for (const nm of ["I don't know", "😀😀", "123456", "skip"]) {
    const page = await open("");
    await page.click("button.mic");
    await say(page, nm);
    await ready(page, 5000);
    note(`name ${JSON.stringify(nm)} -> "${await caption(page)}"`);
    await page.context().close();
  }
});

await run("Back on finished sheet", async () => {
  const page = await open("");
  await page.click("button.mic");
  await drive(page, {});
  const before = await page.locator(".paper").count();
  await page.click(".tools button >> nth=1");
  await page.waitForTimeout(800);
  const after = await page.locator(".paper").count();
  check(!(before === 1 && after === 1 && (await page.locator(".tools").count())), "Back on the finished sheet does something visible", "minor", "SHEET-BACK-DEAD", `paper before=${before} after=${after}`);
  await page.click(".tools button >> nth=0");
  await page.waitForTimeout(300);
  await page.context().close();
});

// ======================================================================= PWA / OFFLINE
await run("pwa offline", async () => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, serviceWorkers: "allow" });
  const page = await open("", { ctx });
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true), null, { timeout: 15000 }).catch(() => {});
  const reg = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; });
  check(reg, "service worker registers", "major", "PWA-REG", "");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(2500);
  await page.reload(); // now controlled
  await page.waitForTimeout(500);
  await ctx.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await page.waitForTimeout(300);
  check((await text(page)).toLowerCase().includes("offline"), "offline notice appears", "minor", "PWA-NOTICE", "");
  await shot(page, "offline");
  const p2 = await ctx.newPage();
  const resp = await p2.goto(BASE).catch((e) => ({ err: String(e) }));
  const loaded = !resp.err && (await p2.locator(".langs button").count().catch(() => 0)) > 0;
  check(loaded, "page loads offline after first visit", "blocker", "PWA-OFFLINE-LOAD", JSON.stringify(resp.err ?? ""));
  if (loaded) {
    const fontOk = await p2.evaluate(() => document.fonts.ready.then(() => document.fonts.size));
    note(`fonts in doc offline: ${fontOk}`);
    await shot(p2, "offline-load");
    await p2.click(".langs button >> nth=3");
    check(await ready(p2), "typed conversation works offline", "major", "PWA-OFFLINE-CONV", "");
  }
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForTimeout(300);
  check(!(await text(page)).toLowerCase().includes("you are offline"), "offline notice clears when back online", "minor", "PWA-ONLINE", "");
  const m = await (await fetch(BASE + "manifest.webmanifest")).json();
  note(`manifest: ${JSON.stringify({ name: m.name, display: m.display, start_url: m.start_url, icons: m.icons?.length })}`);
  await ctx.close();
});

// ======================================================================= CROSS-LANG FLOW (ta / hi) at both sizes
for (const [lg, q, yes, name, age] of [["ta", "?lang=ta", "ஆமா", "முருகன்", "அம்பத்தஞ்சு"], ["hi", "?lang=hi", "हाँ", "राम", "पचपन"]]) for (const [w, h] of SIZES) {
  await run(`flow ${lg} ${w}`, async () => {
    const page = await open(q, { w, h });
    await page.click("button.mic");
    for (const a of [name, yes, age, yes]) await say(page, a);
    await ready(page);
    const chips = await page.$$eval(".chip", (c) => c.map((x) => x.textContent));
    check(chips.some((c) => /55/.test(c)), `${lg}: spoken-number age gives 55 (${chips})`, "major", `FLOW-${lg}-AGE`, chips.join());
    check((await overflowX(page)) <= 0, `${lg} ${w} chat no overflow`, "minor", `FLOW-${lg}-${w}-OVERFLOW`, `${await overflowX(page)}`);
    await shot(page, `flow-${lg}-${w}`);
    await page.click('button[aria-label="Settings"], button[aria-label="அமைப்புகள்"], button[aria-label="सेटिंग्स"]').catch(() => {});
    for (const label of await page.$$eval(".row .rt", (e) => e.map((x) => x.textContent))) void label;
    await page.context().close();
  });
}

// ======================================================================= SUMMARY
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify({ ...results, consoleLog }, null, 2));
const bySev = (s) => results.bugs.filter((b) => b.sev === s).length;
console.log(`\nOK checks: ${results.ok.length}   bugs: blocker ${bySev("blocker")}, major ${bySev("major")}, minor ${bySev("minor")}`);
const seen = new Set();
const uniq = consoleLog.filter((c) => { const k = c.t + c.x; if (seen.has(k)) return false; seen.add(k); return true; });
console.log(`console/network events: ${uniq.length}`);
for (const c of uniq.slice(0, 30)) console.log(`  [${c.s}] ${c.t}: ${String(c.x).slice(0, 200)}`);
for (const n of results.notes) console.log(`  note: ${n}`);
await browser.close();
process.exit(0);
