// End-to-end tests (Playwright). Run: npm run e2e   (builds, serves dist/ with vite preview, drives Chromium)
// 1. Typed fallback, English, full flow -> printable form values
// 2. Tamil (?lang=ta): Tamil demo sentence parses
// 3. Fake SpeechRecognition that always ends with no-speech: retries are capped, mic never opens while TTS is speaking
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Independent contexts and preview ports keep the complete suite practical.
// ONLY still runs one focused group in-process for debugging.
const shardCount = 4;
if (process.env.KURAL_E2E_SHARD === undefined && !process.env.ONLY) {
  const codes = await Promise.all(Array.from({length:shardCount},(_,index)=>new Promise(resolve=>{
    const child=spawn(process.execPath,[fileURLToPath(import.meta.url)],{stdio:"inherit",env:{...process.env,KURAL_E2E_SHARD:String(index)}});
    child.on("exit",code=>resolve(code ?? 1));
    child.on("error",()=>resolve(1));
  })));
  if (codes.some(code=>code!==0)) process.exit(1);
  console.log("e2e passed: all 4 isolated groups");
  process.exit(0);
}
const shardIndex = Number(process.env.KURAL_E2E_SHARD ?? 0);

const PORT = Number(process.env.KURAL_E2E_PORT ?? 4187) + shardIndex;
const BASE = `http://127.0.0.1:${PORT}/`;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { stdio: ["ignore","ignore","pipe"] });
let previewError = "";
server.stderr.on("data",chunk=>{ previewError += chunk.toString(); });
const stop = () => server.kill();
process.on("exit", stop);

for (let i = 0; ; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ }
  if (i > 150) throw new Error(`preview server did not start on ${PORT}: ${previewError}`);
  await new Promise((r) => setTimeout(r, 200));
}

// Fast fake TTS (headless has none). It "speaks" for 150 ms and records that it is speaking.
const fakeTts = () => {
  const w = window;
  w.__speaking = false;
  Object.defineProperty(w, "speechSynthesis", {
    configurable: true,
    value: {
      speak(u) { (w.__said ||= []).push(u.text); w.__speaking = true; setTimeout(() => { w.__speaking = false; u.onend && u.onend(); }, 150); },
      cancel() { w.__speaking = false; },
      getVoices() { return []; },
      addEventListener() {},
    },
  });
};
const noRecognition = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; };
const deadRecognition = () => {
  // Android Chrome failure mode: the session ends at once with no result.
  window.__starts = 0;
  window.__overlap = 0;
  window.SpeechRecognition = class {
    start() {
      window.__starts++;
      if (window.__speaking) window.__overlap++;
      setTimeout(() => { this.onstart && this.onstart(); this.onerror && this.onerror({ error: "no-speech" }); this.onend && this.onend(); }, 50);
    }
    stop() {} abort() {}
  };
};

const altRecognition = () => {
  // The engine's first guess is nonsense; its second guess is what was said.
  window.__n = 0;
  window.SpeechRecognition = class {
    start() {
      const n = ++window.__n;
      setTimeout(() => {
        this.onstart && this.onstart();
        if (n === 1) { // the greeting's answer
          const res = Object.assign([{ transcript: "fine thank you", confidence: 0.9 }], { isFinal: true });
          this.onresult && this.onresult({ resultIndex: 0, results: [res] });
          this.onend && this.onend();
        }
        if (n >= 2) {
          const res = Object.assign([{ transcript: "for mirror two ache", confidence: 0.4 }, { transcript: "I am a farmer with 2 acres", confidence: 0.7 }], { isFinal: true });
          this.onresult && this.onresult({ resultIndex: 0, results: [res] });
          this.onend && this.onend();
        }
      }, 50);
    }
    stop() {} abort() {}
  };
};

const slowSilence = () => {
  // Chrome's real behaviour: no speech for ~1.6 s, then a "no-speech" error. Nobody speaks.
  window.__starts = 0;
  window.SpeechRecognition = class {
    start() { window.__starts++; setTimeout(() => { this.onstart && this.onstart(); }, 20); setTimeout(() => { this.onerror && this.onerror({ error: "no-speech" }); this.onend && this.onend(); }, 1600); }
    stop() {} abort() {}
  };
};
const interimOnly = () => {
  // A short answer that ends with a guess but never a final result.
  window.__n = 0;
  window.SpeechRecognition = class {
    start() {
      const n = ++window.__n;
      setTimeout(() => {
        this.onstart && this.onstart();
        if (n >= 1) {
          const res = Object.assign([{ transcript: "I am a farmer", confidence: 0 }], { isFinal: false });
          this.onresult && this.onresult({ resultIndex: 0, results: [res] });
          this.onend && this.onend();
        }
      }, 50);
    }
    stop() {} abort() {}
  };
};

const blockedRecognition = () => {
  // The browser reports that the microphone permission is denied.
  window.__starts = 0;
  window.SpeechRecognition = class {
    start() { window.__starts++; setTimeout(() => { this.onstart && this.onstart(); this.onerror && this.onerror({ error: "not-allowed" }); this.onend && this.onend(); }, 30); }
    stop() {} abort() {}
  };
};

const waitReady = async (page) => {
  await page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 120000 });
  if (!page.manualDeciding) await skipDeciding(page);
};
// Existing journeys exercise the documented skip path for newly added optional
// deciding questions. Dedicated planner journeys below answer them explicitly.
const decidingPrompts = [...readFileSync(new URL("../src/slots.ts",import.meta.url),"utf8").matchAll(/prompt:l\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/g)].flatMap(m=>m.slice(1));
const skipDeciding = async page => {
  for (let i=0;i<20;i++) {
    await page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 120000 });
    const caption = await page.locator(".caption").first().textContent();
    if (!decidingPrompts.some(prompt=>caption?.includes(prompt))) return;
    await page.fill(".typebox input","skip");
    await page.click(".typebox button[type=submit]");
    await page.waitForSelector('.typebox[data-waiting="false"]');
  }
  throw new Error("deciding questions did not finish after skips");
};
async function send(page, text) {
  await waitReady(page);
  await page.fill(".typebox input", text);
  await page.click(".typebox button[type=submit]");
  await page.waitForFunction(() => !document.querySelector(".typebox") || document.querySelector('.typebox[data-waiting="false"]')); // the box is gone once the sheet is done
}

const browser = await chromium.launch();
const newPage = async (init, url) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw e; });
  await page.addInitScript(fakeTts);
  await page.addInitScript(() => { try { localStorage.setItem("kv-trust", "1"); if (localStorage.getItem("kural-vazhi-ai-consent") === null) localStorage.setItem("kural-vazhi-ai-consent", "0"); } catch { /* no storage */ } }); // the agreement is shown only on a first run (tested separately)
  await page.addInitScript(init);
  await page.goto(url);
  return page;
};
let failed = false;
const ONLY = process.env.ONLY; // run only tests whose name contains this
let caseIndex = 0;
const run = async (name, fn) => {
  const index = caseIndex++;
  if (process.env.KURAL_E2E_SHARD !== undefined && index % shardCount !== shardIndex) return;
  if (ONLY && !name.includes(ONLY)) return;
  try { await fn(); console.log("  ok  ", name); } catch (e) { failed = true; console.error("  FAIL", name, "\n", e); }
};

await run("English typed flow fills the printable form", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  assert.equal(await page.evaluate(() => "SpeechRecognition" in window || "webkitSpeechRecognition" in window), false);
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "Ravi Kumar"); // name first
  await send(page, "yes");
  await send(page, "not sure"); // what are you looking for (the buttons offer the same)
  await send(page, "55"); // then age
  await send(page, "yes");
  await send(page, "I am a farmer, I have 2 acres, my daughter studies in class 10, income is low"); // then work, with extra facts
  await send(page, "we own it"); // who holds the land: PM-KISAN needs family-owned land
  await send(page, "Tamil Nadu"); // state
  await waitReady(page);
  assert.match(await page.textContent(".scheme .why"), /^Because: farmer/, "each match says why, from the profile");
  await send(page, "1"); // first scheme
  await send(page, "Madurai"); // the name is already known, so the form only asks district and mobile
  await send(page, "yes");
  await send(page, "9876543210");
  await send(page, "yes");
  await page.waitForSelector(".paper", { timeout: 60000 });
  const rows = await page.$$eval(".paper dt", (dts) => Object.fromEntries(dts.map((dt) => [dt.textContent, dt.nextElementSibling.textContent])));
  console.log("       form:", JSON.stringify(rows));
  const v = Object.values(rows).join(" | ");
  for (const want of ["Ravi Kumar", "55", "Madurai", "9876543210"]) assert.ok(v.includes(want), `form is missing ${want}: ${v}`);
  assert.match(rows["Land (acres)"] ?? "", /^2 /, "land should be 2 acres");
  assert.match(rows["Occupation"] ?? "", /farmer/i);
  assert.match(rows["Family income"] ?? "", /low/i);
  assert.match(await page.textContent(".paper h2"), /\S/);
  assert.equal(await page.locator("h1").count(), 1, "one h1 on the page");
  await page.waitForFunction(() => document.activeElement?.matches(".paper h2"), null, { timeout: 5000 }); // focus moves to the finished sheet
  await page.context().close();
});

await run("Tamil: name, age, then the whole situation in one sentence parses", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=ta");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "முருகன்");
  await send(page, "ஆமா");
  await send(page, "தெரியல"); // what are you looking for: not sure
  await send(page, "அம்பத்தஞ்சு");
  await send(page, "ஆமா");
  await send(page, "எனக்கு 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி");
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /[\u0B80-\u0BFF]/, "next question is in Tamil");
  const chips = await page.$$eval(".chip", (c) => c.map((x) => x.textContent));
  console.log("       chips:", JSON.stringify(chips));
  assert.ok(chips.some((c) => /முருகன்/.test(c)), "name chip");
  assert.ok(chips.some((c) => /55/.test(c)), "age 55 from the spoken Tamil number");
  assert.ok(chips.some((c) => /2/.test(c)), "land chip shows 2");
  await page.context().close();
});

await run("no-speech retries are capped and the mic never opens during TTS", async () => {
  const page = await newPage(deadRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await page.waitForFunction(() => document.querySelector(".status")?.textContent?.includes("try speaking again"), null, { timeout: 60000 });
  await page.waitForTimeout(6000); // would keep growing if the loop were unbounded
  const capped = await page.evaluate(() => window.__starts);
  assert.ok(capped >= 2 && capped <= 3, "menu listen plus at most two automatic attempts");
  assert.equal(await page.evaluate(() => window.__overlap), 0, "mic opened while TTS was speaking");
  await page.click("button.mic"); // tap = retry
  await page.waitForFunction(n => window.__starts > n, capped, { timeout: 15000 });
  await page.context().close();
});

await run("Hindi facts are understood while the selected English language stays locked; 'ha' means yes", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "मैं किसान हूँ, दो एकड़ ज़मीन है, बेटी 10वीं में पढ़ती है, आमदनी कम है"); // a sentence instead of a name
  await waitReady(page);
  assert.doesNotMatch(await page.textContent(".caption"), /[\u0900-\u097F]/, "selected language stays English");
  assert.match(await page.textContent(".chips"), /farmer|acres/i, "Hindi facts were kept with English labels");
  await send(page, "राम");
  await send(page, "ha"); // casual yes to "is the name right?"
  await page.waitForFunction(() => /राम/.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 30000 });
  await page.context().close();
});

await run("Back goes several steps, stays silent, and Restart starts the whole conversation again", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "Ravi Kumar");
  await send(page, "yes");
  await send(page, "not sure");
  await send(page, "55");
  await send(page, "yes");
  await waitReady(page);
  const chips = async () => (await page.textContent(".chips").catch(() => "")) || "";
  assert.match(await chips(), /55/, "age is set: " + await chips());
  const said = () => page.evaluate(() => (window.__said || []).length);
  const before = await said();
  const back = async () => { await page.click(".tools button:nth-child(2)"); await waitReady(page); };
  await back();
  assert.doesNotMatch(await chips(), /55/, "one step back clears the age: " + await chips());
  await back(); // the "what are you looking for" question
  await back(); // the name
  assert.doesNotMatch(await chips(), /Ravi/, "three steps back clears the name: " + await chips());
  assert.equal(await said(), before, "Back shows the earlier question without speaking it");
  await page.click(".tools button:nth-child(3)"); // Restart
  await page.waitForSelector(".menu, .langs", { timeout: 30000 });
  await page.context().close();
});

await run("Settings: dark theme, text size, legal pages, delete dialog traps focus", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click('button[aria-label="Settings"]');
  await page.click('.seg button:has-text("Dark")');
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-theme")), "dark");
  await page.click('.seg button:has-text("Large")');
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-text")), "large");
  await page.reload(); // choices survive a reload
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-theme")), "dark");
  await page.click('button[aria-label="Settings"]');
  await page.click('.row:has-text("Legal")');
  await page.click('.row:has-text("Privacy policy")');
  assert.match(await page.textContent(".doc"), /Aadhaar/);
  await page.click('button[aria-label="Back"]'); await page.click('button[aria-label="Back"]');
  await page.click('.row:has-text("Delete my data")');
  assert.ok(await page.isVisible('[role="alertdialog"]'));
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Keep my data/, "safe choice is focused first");
  await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); // Tab twice must stay inside the dialog
  assert.ok(await page.evaluate(() => !!document.activeElement.closest('[role="alertdialog"]')));
  await page.keyboard.press("Escape");
  assert.equal(await page.isVisible('[role="alertdialog"]'), false);
  await page.context().close();
});

await run("naming a language in a sentence switches to it; 'what?' repeats the question", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "I need to fill a form in Tamil");
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /[\u0B80-\u0BFF]/, "should now ask in Tamil");
  const ask = await page.textContent(".caption");
  await send(page, "என்ன");
  await waitReady(page);
  assert.equal(await page.textContent(".caption"), ask, "a confused 'what?' repeats the same question");
  await page.context().close();
});

await run("a later guess from the recognizer is used when the first guess makes no sense", async () => {
  const page = await newPage(altRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await page.waitForFunction(() => /farmer/i.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 60000 });
  assert.match(await page.textContent(".heard"), /farmer/i, "the 'I heard' line shows the guess that was used");
  await page.context().close();
});

await run("silence: keeps listening quietly and never says 'I am listening'", async () => {
  const page = await newPage(slowSilence, BASE + "?lang=en");
  await page.click("button.mic");
  await page.waitForFunction(() => window.__starts >= 3, null, { timeout: 60000 });
  await page.waitForTimeout(20000);
  assert.doesNotMatch(await page.textContent(".caption"), /Take your time|I am listening|did not catch/i, "silence is never answered with chatter; the app just keeps listening");
  await page.context().close();
});

await run("a short answer that only arrives as an interim guess is still used", async () => {
  const page = await newPage(interimOnly, BASE + "?lang=en");
  await page.click("button.mic");
  await page.waitForFunction(() => /farmer/i.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 60000 });
  await page.context().close();
});

const toWork = async (page) => { // name and age first, so the next question is the work question
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "Asha");
  await send(page, "yes");
  await send(page, "not sure");
  await send(page, "34");
  await send(page, "yes");
};

await run("what are you looking for: shown as options after the name, results follow the choice, and 'yen peyar' gives the name in Tamil", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "Empire Jonathan"); // Tamil "yen peyar Jonathan" as an English recogniser writes it
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /Jonathan/, "the name is read back");
  assert.match(await page.textContent(".caption"), /சரியா|correct/);
  await send(page, "yes");
  await page.waitForFunction(() => document.querySelectorAll(".buttons button").length === 7, null, { timeout: 30000 }); // seven big service buttons, not thirteen
  await send(page, "pension");
  for (const t of ["70", "yes", "I am retired", "Tamil Nadu"]) { await page.waitForTimeout(300); await send(page, t); }
  await waitReady(page); // skips new deciding facts; income cannot change these remaining pension rules
  await page.waitForSelector(".scheme", { timeout: 60000 });
  const names = await page.$$eval(".scheme", (els) => els.map((e) => e.textContent));
  assert.ok(names.length > 0 && names.length <= 5, "some results: " + names.join(" | "));
  assert.ok(names.every((n) => !/PM-KISAN|பி\.?எம்.*கிசான்/i.test(n)), "a farm scheme is not shown to someone who asked for a pension");
  assert.match(await page.textContent(".caption"), /[\u0B80-\u0BFF]/, "'yen peyar' switched the conversation to Tamil");
  if (names.length > 1) assert.ok(await page.locator(".trip li").count() > 0, "the one-trip document list is shown");
  await page.context().close();
});

await run("punctuation-only speech keeps the chosen language and typed fallback available", async () => {
  const page = await newPage(() => {
    window.__langs = [];
    window.__spoken = [];
    window.SpeechRecognition = class {
      start() {
        window.__langs.push(this.lang);
        setTimeout(() => {
          this.onstart && this.onstart();
          const text = this.lang.startsWith("ta") ? (/பெயர் என்ன/.test(window.__spoken.at(-1) || "") ? "என் பெயர் ஜொனாதன்" : "ஆமா") : "."; // answer the question actually asked, so the test does not race the greeting
          const res = Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: true });
          this.onresult && this.onresult({ resultIndex: 0, results: [res] });
          this.onend && this.onend();
        }, 80);
      }
      stop() {} abort() {}
    };
    const w = window;
    w.__speaking = false;
    w.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    const voices = [{ lang: "ta-IN", name: "Tamil", localService: true }, { lang: "hi-IN", name: "Hindi", localService: true }, { lang: "en-IN", name: "English", localService: true }];
    Object.defineProperty(w, "speechSynthesis", { configurable: true, value: {
      speak(u) { w.__spoken.push(u.text); w.__speaking = true; setTimeout(() => { w.__speaking = false; u.onend && u.onend(); }, 100); },
      cancel() { w.__speaking = false; }, getVoices() { return voices; }, addEventListener() {} } });
  }, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await page.waitForTimeout(2500);
  const langs = await page.evaluate(() => window.__langs);
  assert.ok(langs.length > 0 && langs.every(l => l.startsWith("en")), "the chosen recognition language stays English: " + langs.join());
  assert.equal(await page.locator(".typebox input").isVisible(),true,"typed fallback remains available");
  await page.context().close();
});

await run("work: 'teacher' is recognised without any retry, and the options are read out", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await toWork(page);
  await waitReady(page);
  const ask = await page.textContent(".caption");
  assert.ok(ask.length < 60, `on screen the question stays short: "${ask}"`); // the voice reads every option (jobSpoken, unit-tested)
  const labels = (await page.$$eval(".buttons button", (b) => b.map((x) => x.textContent))).join(" ");
  for (const word of ["farmer", "worker", "shop", "teacher", "homemaker", "student", "retired", "other"]) assert.match(labels, new RegExp(word, "i"), `a button for ${word}`);
  await send(page, "I am a teacher");
  await page.waitForFunction(() => /Teacher/.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 30000 });
  await waitReady(page);
  assert.doesNotMatch(await page.textContent(".caption"), /catch|understand|Take your time/i, "no 'not understood' message");
  await page.context().close();
});

await run("work: a profession not in the list is accepted as said, after a read-back", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await toWork(page);
  await send(page, "I am a potter");
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /Potter/, "reads back exactly what was said");
  await send(page, "yes");
  await page.waitForFunction(() => /Potter/.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 30000 });
  await page.context().close();
});

await run("work: saying 'other' asks what it is, then accepts it", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await toWork(page);
  await send(page, "other");
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /tell me what work/i);
  await send(page, "bamboo craft");
  await send(page, "yes");
  await page.waitForFunction(() => /Bamboo craft/i.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 30000 });
  await page.context().close();
});

await run("work: Tamil and Hindi words for the same jobs", async () => {
  for (const [lang, name, yes, age, job, want, any] of [["ta", "முருகன்", "ஆமா", "40", "ஆசிரியர்", "ஆசிரியர்", "எல்லாம்"], ["hi", "राम", "हाँ", "40", "शिक्षक", "शिक्षक", "सब"]]) {
    const page = await newPage(noRecognition, BASE + `?lang=${lang}`);
    await page.click("button.mic");
    await send(page, "fine, thank you");
    await send(page, name); await send(page, yes); await send(page, any); await send(page, age); await send(page, yes);
    await send(page, job);
    await page.waitForFunction((word) => (document.querySelector(".chips")?.textContent || "").includes(word), want, { timeout: 30000 });
    await page.context().close();
  }
});

await run("Back and Forward move one page at a time, and a conversation in progress survives them", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "Ravi");
  await page.click('button[aria-label="Settings"]');
  await page.click('.row:has-text("Legal")');
  await page.click('.row:has-text("Privacy policy")');
  const title = () => page.textContent("h1");
  assert.equal(await title(), "Privacy policy");
  await page.goBack(); assert.equal(await title(), "Legal");
  await page.goBack(); assert.equal(await title(), "Settings");
  await page.goForward(); assert.equal(await title(), "Legal");
  await page.goBack(); await page.goBack();
  await page.waitForSelector("button.mic");
  assert.equal(new URL(page.url()).pathname, "/", "Back never leaves the app");
  await send(page, "yes"); // the dialogue carried on where it was
  await page.waitForFunction(() => /Ravi/.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 30000 });
  await page.click('button[aria-label="Help: what can I say?"]'); // the Help page opens from the header
  assert.equal(await title(), "Help");
  await page.click('button[aria-label="Back"]');
  await page.waitForSelector("button.mic");
  await page.context().close();
});

await run("agreement card shows until accepted, then never again; offline notice follows the connection", async () => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  await page.addInitScript(fakeTts);
  await page.addInitScript(noRecognition);
  await page.goto(BASE + "?lang=en");
  assert.match(await page.textContent(".notice"), /never ask for Aadhaar, bank details or OTP/);
  await page.click('.notice button:has-text("I agree")');
  assert.equal(await page.locator(".notice").count(), 0);
  await page.reload();
  assert.equal(await page.locator(".notice").count(), 0, "accepted card stays accepted");
  await page.context().setOffline(true);
  await page.waitForSelector('.notice:has-text("You are offline")');
  await page.context().setOffline(false);
  await page.waitForFunction(() => !document.querySelector(".notice"));
  await ctx.close();
});

await run("demo replays after Start over; XL Tamil never overflows at 320 px (results and form)", async () => {
  const page = await newPage(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; localStorage.setItem("kv-prefs", JSON.stringify({ size: "xl" })); }, BASE + "?lang=ta&demo=1");
  await page.setViewportSize({ width: 320, height: 740 });
  let worst = -999;
  for (let i = 0; i < 300 && !(await page.$(".paper")); i++) {
    worst = Math.max(worst, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
    await page.waitForTimeout(500);
  }
  assert.ok(worst <= 0, `page scrolls sideways by ${worst}px`);
  await page.click(".sheet .buttons > button:last-child"); // Start over (the Remove buttons sit in their own group)
  await page.click(".demo-link");
  await page.waitForFunction(() => document.querySelector(".typebox input")?.value.length > 0, null, { timeout: 30000 });
  await page.context().close();
});

await run("silent TTS (never fires onend) does not block typing for more than ~8 s", async () => {
  const silent = () => Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {} } });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem("kv-trust", "1"); } catch { /* no storage */ } });
  await page.addInitScript(silent);
  await page.addInitScript(noRecognition);
  await page.goto(BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  const t = Date.now();
  await page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 20000 });
  assert.ok(Date.now() - t < 11000, `typing blocked for ${Date.now() - t} ms`);
  await ctx.close();
});

await run("legal page has no skipped heading level (h1 then h2)", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click(".top-actions .iconbtn:last-child");
  await page.click(".list >> text=Legal"); await page.click("text=Privacy policy");
  assert.equal(await page.locator("h3").count(), 0, "legal sections should be h2");
  await page.context().close();
});

await run("a tap on a scheme card while the app is still speaking is not dropped; finished sheet has one Start over and no dead controls", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Ravi Kumar", "yes", "farm", "55", "yes", "I am a farmer, I have 2 acres, income is low, nobody in our family pays income tax", "we own it", "Tamil Nadu"]) await send(page, t);
  await page.waitForSelector(".scheme");
  assert.equal(await page.locator('.typebox[data-waiting="true"]').count(), 0, "test needs the app to be speaking");
  await page.click(".scheme >> nth=0"); // tap during speech
  await page.waitForSelector(".field", { timeout: 15000 }); // the form step started
  for (const t of ["Madurai", "yes", "9876543210", "yes"]) await send(page, t);
  await page.waitForSelector(".paper", { timeout: 60000 });
  assert.equal(await page.locator(".typebox").count(), 0, "no type box on the finished sheet");
  assert.equal(await page.locator("button:has-text('Start over')").count(), 1, "Start over appears once");
  await page.context().close();
});

await run("first run: language picker, agreement, two-choice menu, then the conversation starts in that language", async () => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { throw e; });
  await page.addInitScript(fakeTts);
  await page.addInitScript(noRecognition);
  await page.goto(BASE);
  await page.waitForSelector(".langs button");
  assert.ok((await page.locator(".langs button").count()) >= 3, "language choices come first");
  assert.equal(await page.locator(".menu").count(), 0, "no menu before a language is chosen");
  await page.click(".langs button[lang=hi]"); // Hindi, in its own script
  await page.waitForSelector(".menu");
  assert.equal(await page.locator(".menu button.big").count(), 2, "exactly two choices");
  assert.match(await page.textContent(".menu-main"), /योजना/, "the menu is in the chosen language");
  assert.equal(await page.locator(".menu-main").isDisabled(), true, "starting needs the agreement");
  await page.click(".notice button");
  assert.equal(await page.locator(".menu-main").isDisabled(), false);
  await page.click(".menu-main");
  await send(page, "मैं ठीक हूँ"); // answers the greeting
  assert.match(await page.evaluate(() => document.documentElement.lang), /hi/);
  await page.context().close();
});

await run("one sheet for two schemes: shared documents once, removing a scheme drops its own, print and share match the screen, share leaves out phone and name", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.addInitScript(() => { window.__shared = null; navigator.share = (d) => { window.__shared = d; return Promise.resolve(); }; });
  await page.goto(BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Ravi Kumar", "yes", "not sure", "55", "yes", "I am a farmer, I have 2 acres, income is low, nobody in our family pays income tax", "we own it", "Tamil Nadu"]) await send(page, t);
  await waitReady(page);
  await send(page, "1");
  for (const t of ["Madurai", "yes", "9876543210", "yes"]) await send(page, t);
  await page.waitForSelector(".paper", { timeout: 60000 });
  const docs = () => page.$$eval(".paper h3 + ul li, .paper ul li", (l) => l.map((x) => x.textContent));
  const names = await page.textContent(".paper dl dd");
  assert.match(names, / \+ /, "two schemes are on the sheet: " + names);
  const first = (await docs()).filter((d, i, a) => a.indexOf(d) === i);
  assert.equal(first.length, (await docs()).length, "no document is listed twice");
  assert.equal(await page.locator(".also button").count(), 2, "each scheme can be removed");
  assert.ok(/Source and date/.test(await page.textContent(".paper")) && /checked/.test(await page.textContent(".paper")), "source and check date are on the sheet");
  // print view shows the same lists as the screen
  const screen = await page.textContent(".paper");
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.textContent(".paper"), screen, "print shows the screen's text");
  assert.equal(await page.locator(".also").isVisible(), false, "remove buttons never print");
  await page.emulateMedia({ media: "screen" });
  // share: same documents, no phone number or name
  await page.click("button:has-text('Share')");
  const shared = await page.evaluate(() => window.__shared);
  assert.ok(shared && shared.text.includes(names.split(" + ")[0]), "share carries the scheme names");
  assert.ok(!shared.text.includes("9876543210") && !shared.text.includes("Ravi"), "share leaves out phone and name");
  // remove the second scheme: one scheme, its exclusive documents gone, shared ones kept
  const before = await docs();
  await page.click(".also button >> nth=1");
  const after = await docs();
  assert.ok(after.length <= before.length && !/ \+ /.test(await page.textContent(".paper dl dd")), "one scheme remains");
  assert.equal(await page.locator(".also button").count(), 0, "the last scheme cannot be removed");
  await page.context().close();
});

await run("a finished help sheet is saved, opened again from the menu, and deleted with the data", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  assert.equal(await page.evaluate(() => localStorage.getItem("kv-history")), null);
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Ravi Kumar", "yes", "not sure", "55", "yes", "I am a farmer, I have 2 acres, income is low, nobody in our family pays income tax", "we own it", "Tamil Nadu", "1", "Madurai", "yes", "9876543210", "yes"]) await send(page, t);
  await page.waitForSelector(".paper", { timeout: 60000 });
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("kv-history")));
  assert.equal(stored.length, 1, "one sheet saved");
  assert.equal(stored[0].form.name, "Ravi Kumar");
  assert.equal(stored[0].form.mobile, "9876543210");
  await page.click("button:has-text('Start over')");
  await page.waitForSelector(".menu");
  assert.match(await page.textContent(".menu-hist"), /· 1/, "the menu shows how many are saved");
  await page.click(".menu-hist");
  await page.waitForSelector(".list .row");
  assert.match(await page.textContent(".list .row"), /Ravi Kumar/);
  await page.click(".list .row");
  await page.waitForSelector(".paper");
  assert.match(await page.textContent(".paper"), /9876543210/, "the saved sheet shows the details");
  await page.click("button:has-text('Delete')");
  await page.waitForSelector("text=No help sheet yet");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("kv-history")).length), 0);
  await page.context().close();
});

await run("AI-use page says what is sent and what is kept", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click('button[aria-label="Settings"]');
  await page.click("button.row:has-text('Legal')");
  await page.click("button.row:has-text('How AI is used')");
  const t = await page.textContent(".doc");
  for (const want of ["Sarvam AI", "Our own server code does not store", "AI never decides for you", "Before a public launch"]) assert.ok(t.includes(want), want);
  await page.context().close();
});

await run("name: 'en peru Raghavan' is read back as just the name", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=ta");
  await page.click("button.mic");
  await send(page, "நல்லா இருக்கேன்");
  await send(page, "என் பேரு ராகவன்");
  await waitReady(page);
  const said = await page.textContent(".stage, .hero");
  assert.ok(said.includes("ராகவன்"), "the name is read back");
  assert.ok(!said.includes("பேரு ராகவன்"), "the words around the name are not part of it: " + said);
  await page.context().close();
});

const schemeNames = (page) => page.$$eval(".scheme", (els) => els.map((e) => e.textContent || ""));
const gotoTenure = async (page) => {
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Ravi Kumar", "yes", "not sure", "55", "yes", "I am a farmer, I have 2 acres, income is low, nobody in our family pays income tax"]) await send(page, t);
};

await run("ownership: tenant-only is not offered PM-KISAN; a spoken correction brings it back, and the reverse removes it", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await gotoTenure(page);
  assert.match(await page.textContent(".stage, .hero"), /own, lease|owned|lease/i, "the ownership question is asked");
  await send(page, "we only lease, our family owns no land");
  await send(page, "Tamil Nadu");
  await waitReady(page);
  await page.waitForSelector(".scheme", { timeout: 60000 });
  await waitReady(page);
  assert.ok(!(await schemeNames(page)).some((t) => /PM-KISAN/.test(t)), "a tenant-only farmer is not offered PM-KISAN");
  await send(page, "Correction. Our family owns one acre and leases another");
  await page.waitForFunction(() => [...document.querySelectorAll(".scheme")].some((e) => /PM-KISAN/.test(e.textContent || "")), null, { timeout: 60000 });
  await waitReady(page);
  assert.ok((await page.textContent(".chips")).match(/owned and leased|both/i), "the corrected fact is an editable chip");
  await send(page, "Correction: actually we only lease, we own nothing");
  await page.waitForFunction(() => ![...document.querySelectorAll(".scheme")].some((e) => /PM-KISAN/.test(e.textContent || "")), null, { timeout: 60000 });
  await page.context().close();
});

await run("ownership: 'not sure whose name' keeps PM-KISAN out of the confirmed list and says what is still to check", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await gotoTenure(page);
  await send(page, "I'm not sure whose name is on the record");
  await send(page, "Tamil Nadu");
  await waitReady(page);
  await page.waitForSelector(".possible", { timeout: 60000 });
  assert.ok(!(await schemeNames(page)).some((t) => /PM-KISAN/.test(t)), "unknown is not promoted to confirmed");
  assert.match(await page.textContent(".possible"), /PM-KISAN[\s\S]*(owns|owned)/i, "listed as possible, with the check named");
  await page.context().close();
});

await run("ownership: a non-farmer is never asked who holds the land", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Asha", "yes", "not sure", "40", "yes", "I am a teacher, income is medium", "Tamil Nadu"]) await send(page, t);
  await page.waitForSelector(".scheme, .possible, .typebox", { timeout: 60000 });
  assert.ok(!/lease/i.test(await page.textContent(".stage, .hero")), "no land question for a teacher");
  await page.context().close();
});

await run("consent: no request to /api/turn leaves the phone before the AI helper is switched on", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  const hits = [];
  await page.route("**/api/turn", (r) => { hits.push(r.request().postData()); r.fulfill({ status: 501, body: "" }); });
  await gotoTenure(page);
  await send(page, "we own it");
  assert.equal(hits.length, 0, "no remote request without consent: " + hits.join(" | "));
  await page.context().close();
});


const GREET = ["Ravi Kumar", "yes", "not sure", "55", "yes"];
const toSheet = async (page, answers) => { for (const t of answers) await send(page, t); await page.waitForSelector(".paper", { timeout: 60000 }); };

await run("income: asked as a yearly rupee figure and kept as said", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of [...GREET, "I am a farmer, I have 2 acres", "we own it"]) await send(page, t);
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /income in a year/i, "asks the yearly amount");
  const ranges = (await page.$$eval(".buttons button", (b) => b.map((x) => x.textContent))).join(" | ");
  assert.match(ranges, /8 lakh/i, "ranges stop at the 8 lakh scholarship limit: " + ranges);
  await send(page, "6 lakh");
  await page.waitForFunction(() => /6,00,000/.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 30000 });
  await page.context().close();
});

await run("form: skip at the mobile prompt reaches a sheet with no number, in saved copy too", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  const asked = [];
  for (const t of [...GREET, "I am a farmer, I have 2 acres, income is low, nobody in our family pays income tax", "we own it", "Tamil Nadu", "1"]) await send(page, t);
  // the name is already known, so the two optional fields left are district and number
  for (const t of ["theriyala", "theriyala"]) { await waitReady(page); asked.push(await page.textContent(".caption")); await send(page, t); }
  await page.waitForSelector(".paper", { timeout: 60000 });
  assert.equal(asked.filter((c) => /mobile|phone|number/i.test(c)).length, 1, "the number is asked once, not repeated: " + asked.join(" | "));
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("kv-history")));
  assert.ok(!stored[0].form.mobile, "no number saved");
  assert.ok(!/\d{10}/.test(await page.textContent(".paper")), "no number printed");
  await page.context().close();
});

await run("one answer with five facts: none of those questions comes back", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of GREET) await send(page, t);
  await send(page, "I am 55, I am a farmer in Tamil Nadu, we own two acres and our income is 3 lakh a year");
  const heard = [];
  for (let i = 0; i < 4; i++) { try { await page.waitForSelector(".paper", { timeout: 1500 }); break; } catch { /* still asking */ } await waitReady(page); heard.push(await page.textContent(".caption")); await send(page, "1"); }
  for (const c of heard.slice(0, 2)) assert.doesNotMatch(c, /how old|your age|what work|which state|own.*lease|income in a year/i, "a volunteered fact was asked again: " + c);
  await page.context().close();
});


await run("print: a very long name and district on a two-scheme sheet do not overflow the page", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Murugesan Krishnaswamy Ramanathan Velayutham", "yes", "not sure", "55", "yes", "I am a farmer, I have 2 acres, income is low, nobody in our family pays income tax", "we own it", "Tamil Nadu", "1", "Thiruchirappalli", "yes", "9876543210", "yes"]) await send(page, t);
  await page.waitForSelector(".paper", { timeout: 90000 });
  await page.emulateMedia({ media: "print" });
  const over = await page.evaluate(() => { const p = document.querySelector(".paper"); const r = p.getBoundingClientRect(); return [...p.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > r.right + 1).map((e) => e.tagName + "." + e.className).slice(0, 5); });
  assert.deepEqual(over, [], "nothing sticks out of the sheet in print: " + over.join(", "));
  const pdf = await page.pdf({ format: "A4" });
  const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
  assert.ok(pages >= 1 && pages <= 3, "sheet prints on " + pages + " pages");
  console.log("     printed pages:", pages);
  await page.context().close();
});


// short corrections at the scheme-selection screen, AI helper off (the default), in three languages
const KISAN = /PM-KISAN|பிஎம்-கிசான்|पीएम-किसान/;
const hasKisan = (page) => page.evaluate((re) => [...document.querySelectorAll(".scheme")].some((e) => new RegExp(re).test(e.textContent || "")), KISAN.source);
for (const [label, own, lease] of [["English", "owned", "leased only"], ["Tamil", "சொந்தம்", "குத்தகை தான்"], ["Hindi", "हमारी अपनी ज़मीन है", "ठेके की है"]]) {
  await run(`selection screen: short ${label} corrections re-rank, AI off; "one" still selects the first scheme`, async () => {
    const page = await newPage(noRecognition, BASE + "?lang=en");
    const hits = [];
    await page.route("**/api/turn", (r) => { hits.push(1); r.fulfill({ status: 501, body: "" }); });
    await gotoTenure(page);
    await send(page, "we only lease, our family owns no land");
    await send(page, "Tamil Nadu");
    await waitReady(page);
    await page.waitForSelector(".scheme", { timeout: 60000 });
    await waitReady(page);
    assert.ok(!(await hasKisan(page)), "tenant-only: PM-KISAN not offered");
    await send(page, own);
    await page.waitForFunction((re) => [...document.querySelectorAll(".scheme")].some((e) => new RegExp(re).test(e.textContent || "")), KISAN.source, { timeout: 60000 });
    await waitReady(page);
    assert.ok(await page.$(".scheme"), "still on the selection screen: the correction was not read as a choice");
    await send(page, lease);
    await page.waitForFunction((re) => ![...document.querySelectorAll(".scheme")].some((e) => new RegExp(re).test(e.textContent || "")), KISAN.source, { timeout: 60000 });
    await waitReady(page);
    const first = (await page.textContent(".scheme")).trim().slice(0, 25);
    await send(page, "one");
    await page.waitForFunction(() => /district|மாவட்ட|ज़िल|जिल/i.test(document.querySelector(".caption")?.textContent || ""), null, { timeout: 60000 });
    assert.equal(hits.length, 0, "no remote AI request");
    await page.context().close();
  });
}

await run("'rendu acre kuthagai nilam, varumanam theriyala': land stays leased, only income is unknown and not asked again", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Ravi Kumar", "yes", "not sure", "55", "yes", "rendu acre kuthagai nilam, varumanam theriyala."]) await send(page, t);
  await waitReady(page);
  const chips = await page.textContent(".chips");
  assert.match(chips, /leased|குத்தகை/i, "land is held as leased: " + chips);
  assert.match(chips, /2 (acres|ஏக்கர்)/i, "two acres kept: " + chips);
  assert.doesNotMatch(chips, /not sure|தெரியாது/i, "tenure is not turned into unknown: " + chips);
  assert.doesNotMatch(await page.textContent(".caption"), /income|family income|வருமான/i, "income is not asked again: " + await page.textContent(".caption"));
  await send(page, "Tamil Nadu");
  await waitReady(page);
  await page.waitForSelector(".scheme, .possible", { timeout: 60000 });
  assert.ok(!(await hasKisan(page)), "leased-only: PM-KISAN not offered");
  await page.context().close();
});

await run("smart planner: multiple student facts, unknown deciding answers and a checklist without phone", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  page.manualDeciding = true;
  await page.click("button.mic");
  for (const text of ["fine, thank you", "Ravi", "yes", "education", "I am a 19 year old male college student in Tamil Nadu, family income is 90000 rupees per year", "yes"]) await send(page,text);
  await waitReady(page);
  const caption = await page.locator(".caption").first().textContent();
  assert.ok(!/what work|how old|own, lease/i.test(caption ?? ""), "known facts are not re-asked");
  page.manualDeciding = false;
  await waitReady(page); // explicitly skip every remaining optional deciding question
  await send(page,"1");
  for(let i=0;i<3 && !(await page.locator(".paper").count());i++) {
    await waitReady(page);
    await send(page,"theriyala");
  }
  await page.waitForSelector(".paper",{timeout:60000});
  const rows = await page.locator(".paper").textContent();
  assert.match(rows,/Ravi/);
  assert.doesNotMatch(rows,/9876543210/);
  assert.match(await page.locator(".paper .links a").first().getAttribute("href"), /^https:\/\//, "the sheet links to the official site");
  const wa = page.locator(".sheet button", { hasText: "WhatsApp" });
  assert.equal(await wa.count(), 1, "a Send on WhatsApp button");
  const [pop] = await Promise.all([page.context().waitForEvent("page"), wa.click()]);
  assert.match(pop.url(), /whatsapp|wa\.me/, "opens a WhatsApp chat: " + pop.url());
  assert.equal(await page.locator(".paper").isVisible(),true);
  await page.context().close();
});

await run("with the AI helper on, short answers (male, yes) answer the question instead of being read as small talk", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.evaluate(() => localStorage.setItem("kural-vazhi-ai-consent", "1"));
  // the helper reads one-word answers as small talk (what a real model did); anything longer: nothing extra
  await page.route("**/api/turn", (r) => /"transcript":"(male|yes|no)"/i.test(r.request().postData() ?? "")
    ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ intent: "smalltalk", facts: {}, normalized: "", reply: "Thank you, that is kind of you." }) })
    : r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ intent: "describe_situation", facts: {}, normalized: "", reply: "" }) }));
  await page.reload();
  page.manualDeciding = true;
  await page.click("button.mic");
  for (const text of ["fine, thank you", "Ravi", "yes", "scholarship", "I am a 19 year old college student in Tamil Nadu, family income is 5 lakh rupees per year"]) await send(page, text);
  const cap = async () => (await page.locator(".caption").first().textContent()) ?? "";
  let sawGender = false, sawYesNo = false;
  for (let i = 0; i < 8 && !(await page.locator(".schemes, .possible").count()); i++) {
    await waitReady(page);
    if (sawGender && sawYesNo) break;
    const q = await cap();
    if (/gender/i.test(q)) { sawGender = true; await send(page, "male"); assert.doesNotMatch(await cap(), /kind of you|gender/i, "male answers the gender question"); }
    else if (/disab|confirmed|deserted|widow/i.test(q)) { sawYesNo = true; await send(page, "yes"); assert.doesNotMatch(await cap(), /kind of you/i, "yes answers a yes/no question"); }
    else await send(page, "skip");
  }
  assert.ok(sawGender && sawYesNo, `asked gender: ${sawGender}, asked a yes/no question: ${sawYesNo}`);
  await page.context().close();
});

await browser.close();
stop();
if (failed) process.exit(1);
console.log("e2e passed");
