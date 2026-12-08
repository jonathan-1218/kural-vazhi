// End-to-end tests (Playwright). Run: npm run e2e   (builds, serves dist/ with vite preview, drives Chromium)
// 1. Typed fallback, English, full flow -> printable form values
// 2. Tamil (?lang=ta): Tamil demo sentence parses
// 3. Fake SpeechRecognition that always ends with no-speech: retries are capped, mic never opens while TTS is speaking
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const PORT = 4173;
const BASE = `http://localhost:${PORT}/`;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const stop = () => server.kill();
process.on("exit", stop);

for (let i = 0; ; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ }
  if (i > 50) throw new Error("preview server did not start");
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
        if (n === 2) {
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
        if (n === 1) {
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
  await page.addInitScript(() => { try { localStorage.setItem("kv-trust", "1"); } catch { /* no storage */ } }); // the agreement is shown only on a first run (tested separately)
  await page.addInitScript(init);
  await page.goto(url);
  return page;
};
let failed = false;
const ONLY = process.env.ONLY; // run only tests whose name contains this
const run = async (name, fn) => {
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
  assert.equal(await page.evaluate(() => window.__starts), 2, "exactly two automatic listens, then wait for a tap");
  assert.equal(await page.evaluate(() => window.__overlap), 0, "mic opened while TTS was speaking");
  await page.click("button.mic"); // tap = retry
  await page.waitForFunction(() => window.__starts >= 3, null, { timeout: 15000 });
  await page.context().close();
});

await run("speaking Hindi while in English switches the replies to Hindi; 'ha' means yes", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "मैं किसान हूँ, दो एकड़ ज़मीन है, बेटी 10वीं में पढ़ती है, आमदनी कम है"); // a sentence instead of a name
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /[\u0900-\u097F]/, "the next question should now be in Hindi");
  assert.match(await page.textContent(".chips"), /[\u0900-\u097F]/, "facts in the sentence were kept, in Hindi");
  await send(page, "राम");
  await send(page, "ha"); // casual yes to "is the name right?"
  await page.waitForFunction(() => /राम/.test(document.querySelector(".chips")?.textContent || ""), null, { timeout: 30000 });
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
  for (const t of ["70", "yes", "I am retired", "low", "Tamil Nadu"]) { await page.waitForTimeout(300); await send(page, t); }
  await page.waitForSelector(".scheme", { timeout: 60000 });
  const names = await page.$$eval(".scheme", (els) => els.map((e) => e.textContent));
  assert.ok(names.length > 0 && names.length <= 5, "some results: " + names.join(" | "));
  assert.ok(names.every((n) => !/PM-KISAN|பி\.?எம்.*கிசான்/i.test(n)), "a farm scheme is not shown to someone who asked for a pension");
  assert.match(await page.textContent(".caption"), /[\u0B80-\u0BFF]/, "'yen peyar' switched the conversation to Tamil");
  if (names.length > 1) assert.ok(await page.locator(".trip li").count() > 0, "the one-trip document list is shown");
  await page.context().close();
});

await run("language probing: English recogniser hears only '.', so the next language is tried and the app carries on in Tamil; the service question is asked in Tamil", async () => {
  const page = await newPage(() => {
    window.__langs = [];
    window.__spoken = [];
    let tamilCalls = 0;
    window.SpeechRecognition = class {
      start() {
        window.__langs.push(this.lang);
        setTimeout(() => {
          this.onstart && this.onstart();
          const text = this.lang.startsWith("ta") ? (tamilCalls++ === 0 ? "என் பெயர் ஜொனாதன்" : "ஆமா") : ".";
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
  await page.waitForFunction(() => window.__langs.some((l) => l.startsWith("ta")), null, { timeout: 60000 });
  await page.waitForFunction(() => (() => { const t = window.__spoken.join(" "); return /உதவி வேண்டும்/.test(t) && /ஓய்வூதியம்/.test(t) && /உங்கள் வார்த்தைகளில்/.test(t); })(), null, { timeout: 90000 }); // the short service question, with examples, in Tamil
  const langs = await page.evaluate(() => window.__langs);
  assert.ok(langs[0].startsWith("en") && langs.some((l) => l.startsWith("ta")), "tried English, then Tamil: " + langs.join());
  await page.context().close();
});

await run("work: 'teacher' is recognised without any retry, and the options are read out", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await toWork(page);
  await waitReady(page);
  const ask = await page.textContent(".caption");
  for (const word of ["farmer", "worker", "shop", "teacher", "homemaker", "student", "retired", "something else"]) assert.match(ask, new RegExp(word, "i"), `the question lists ${word}`);
  assert.ok((await page.$$(".buttons button")).length >= 8, "the options are also buttons");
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

await run("trust card shows once; offline notice follows the connection", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  assert.match(await page.textContent(".notice"), /never ask for Aadhaar, bank details or OTP/);
  await page.click('.notice button:has-text("OK, got it")');
  assert.equal(await page.locator(".notice").count(), 0);
  await page.reload();
  assert.equal(await page.locator(".notice").count(), 0, "dismissed card stays dismissed");
  await page.context().setOffline(true);
  await page.waitForSelector('.notice:has-text("You are offline")');
  await page.context().setOffline(false);
  await page.waitForFunction(() => !document.querySelector(".notice"));
  await page.context().close();
});

await run("mic blocked: guided message with Try again; unsupported browser: Chrome or Edge, typing still works", async () => {
  const blocked = await newPage(blockedRecognition, BASE + "?lang=en");
  await blocked.click("button.mic");
  await blocked.waitForSelector('.notice:has-text("lock icon")', { timeout: 60000 });
  await blocked.click('.notice button:has-text("Try again")');
  await blocked.waitForFunction(() => window.__starts >= 2, null, { timeout: 15000 });
  await blocked.context().close();
  const plain = await newPage(noRecognition, BASE + "?lang=en");
  await plain.waitForSelector('.notice:has-text("Chrome on an Android phone")');
  assert.match(await plain.textContent(".notice"), /Demo mode and typing still work/);
  assert.equal(await plain.locator('.notice button:has-text("Try again")').count(), 0, "nothing to retry in an unsupported browser");
  await plain.context().close();
});

await run("optional questions can be skipped, by button or by voice, and matching still works", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await toWork(page);
  await send(page, "I am a farmer");
  const asked = (re) => page.waitForFunction((src) => new RegExp(src, "i").test(document.querySelector(".caption")?.textContent || ""), re.source);
  await asked(/acres/);
  await waitReady(page);
  await page.click('.buttons button:has-text("Skip")');
  await asked(/income/);
  await send(page, "I don't know");
  await asked(/state/);
  await waitReady(page);
  await page.click('.buttons button:has-text("Skip")');
  await page.waitForSelector(".scheme", { timeout: 60000 });
  const chips = await page.$$eval(".chip", (c) => c.map((x) => x.textContent).join(" "));
  assert.doesNotMatch(chips, /Land|income|State/i, "skipped answers are not shown as facts");
  assert.match(await page.textContent(".schemes"), /Fasal Bima/, "farmer schemes still match (PM-KISAN needs the land answer)");
  await page.context().close();
});

await run("dialog: a question about a scheme mid-flow is answered from the data, then the flow resumes; a correction updates the fact", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await toWork(page);
  const caption = () => page.textContent(".caption");
  await send(page, "what documents do I need for PM Kisan?");
  await page.waitForFunction(() => /What work do you do/i.test(document.querySelector(".caption")?.textContent || ""));
  const said = await page.evaluate(() => (window.__said || []).join(" | "));
  assert.ok(/Aadhaar/.test(said + await page.textContent("body")), "answered from the scheme data: " + said.slice(-400));
  await send(page, "I am a farmer");
  await page.waitForFunction(() => /acres/i.test(document.querySelector(".caption")?.textContent || ""));
  await send(page, "no, I am 40 years old");
  await page.waitForFunction(() => /acres/i.test(document.querySelector(".caption")?.textContent || ""));
  assert.match(await page.$$eval(".chip", (c) => c.map((x) => x.textContent).join(" ")), /40/, "age corrected to 40");
  assert.ok(await caption());
  await page.context().close();
});

await run("Hindi typed flow reaches results in Hindi; noise is asked again", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=hi");
  await page.click("button.mic");
  await send(page, "fine, thank you");
  await send(page, "रवि");
  await send(page, "हाँ");
  await send(page, "पता नहीं");
  await waitReady(page);
  const before = await page.textContent(".caption");
  await send(page, "zzz brr qqq"); // noise instead of an age
  await waitReady(page);
  assert.match(await page.textContent(".caption"), /[\u0900-\u097F]/, "still in Hindi after noise");
  assert.equal(await page.locator(".chip", { hasText: /\d/ }).count(), 0, "noise gave no age: " + before);
  await send(page, "पचपन");
  await send(page, "हाँ");
  await send(page, "मैं किसान हूँ, दो एकड़ ज़मीन है");
  await send(page, "कम"); // income
  await send(page, "तमिलनाडु");
  await page.waitForSelector(".scheme", { timeout: 60000 });
  assert.match(await page.textContent(".caption"), /[\u0900-\u097F]/, "results are introduced in Hindi");
  assert.match(await page.$$eval(".scheme", (e) => e.map((x) => x.textContent).join(" ")), /किसान|KISAN/i);
  await page.context().close();
});

await run("no voice installed for Hindi or Tamil: a notice says replies are shown as text", async () => {
  for (const [lang, re] of [["hi", /आवाज़ नहीं मिली/], ["ta", /குரல் கிடைக்கவில்லை/]]) {
    const page = await newPage(() => { window.SpeechRecognition = class { start() {} stop() {} abort() {} }; }, BASE + "?lang=" + lang);
    await page.waitForFunction((src) => new RegExp(src).test(document.body.textContent || ""), re.source, { timeout: 10000 });
    await page.context().close();
  }
});

await run("settings: high contrast theme, opt-in feedback stays local and exports JSON; buttons are 56 px and labelled", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  await page.click('button[aria-label="Settings"]');
  await page.click("button:has-text('High contrast')");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "contrast");
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(0, 0, 0)");
  const bad = await page.$$eval("button:visible", (bs) => bs.filter((b) => { const r = b.getBoundingClientRect(); return r.height < 56 || !(b.getAttribute("aria-label") || b.textContent || "").trim(); }).map((b) => b.outerHTML.slice(0, 80)));
  assert.deepEqual(bad, [], "every button is at least 56 px tall and has a name");
  await page.click("text=Feedback");
  assert.equal(await page.evaluate(() => localStorage.getItem("kv-feedback")), null, "nothing stored before consent");
  await page.click("text=I agree, turn on feedback");
  await page.click(".fb .seg button:has-text('Yes')");
  await page.fill("#fb-note", "Easy to use. My number is 98765 43210");
  await page.click("text=Save feedback");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("kv-feedback")));
  assert.equal(stored.length, 1); assert.ok(!/98765/.test(stored[0].note), "numbers masked");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("text=Export as file (JSON)")]);
  assert.equal(dl.suggestedFilename(), "kural-vazhi-feedback.json");
  await page.click("text=Turn off and delete feedback");
  assert.equal(await page.evaluate(() => localStorage.getItem("kv-feedback")), null, "withdrawing deletes it");
  await page.context().close();
});

await run("no horizontal overflow at 320 to 1280 px, English and Tamil, on the welcome, conversation and settings screens", async () => {
  for (const lang of ["en", "ta"]) {
    for (const width of [320, 360, 390, 768, 1280]) {
      const page = await newPage(noRecognition, BASE + `?lang=${lang}`);
      await page.setViewportSize({ width, height: 740 });
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok((await wide()) <= 0, `welcome overflows at ${width}px (${lang})`);
      await page.click("button.mic");
      await send(page, "fine, thank you");
      await waitReady(page);
      assert.ok((await wide()) <= 0, `conversation overflows at ${width}px (${lang})`);
      await page.click(".top-actions .iconbtn:last-child");
      assert.ok((await wide()) <= 0, `settings overflows at ${width}px (${lang})`);
      await page.context().close();
    }
  }
});

await run("demo mode plays the whole conversation by itself, in English and Tamil", async () => {
  for (const lang of ["en", "ta"]) {
    const page = await newPage(noRecognition, BASE + `?lang=${lang}&demo=1`);
    await page.waitForSelector(".paper", { timeout: 150000 });
    assert.match(await page.textContent(".paper"), /9876543210/);
    await page.context().close();
  }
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
  await page.click(".sheet .no-print button:last-child"); // Start over
  await page.click(".demo-link");
  await page.waitForFunction(() => document.querySelector(".typebox input")?.value.length > 0, null, { timeout: 30000 });
  await page.context().close();
});

await run("silent TTS (never fires onend) does not block typing for more than ~8 s", async () => {
  const silent = () => Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {} } });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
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
  for (const t of ["Ravi Kumar", "yes", "not sure", "55", "yes", "I am a farmer, I have 2 acres, income is low", "Tamil Nadu"]) await send(page, t);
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

await run("a finished help sheet is saved, opened again from the menu, and deleted with the data", async () => {
  const page = await newPage(noRecognition, BASE + "?lang=en");
  assert.equal(await page.evaluate(() => localStorage.getItem("kv-history")), null);
  await page.click("button.mic");
  await send(page, "fine, thank you");
  for (const t of ["Ravi Kumar", "yes", "not sure", "55", "yes", "I am a farmer, I have 2 acres, income is low", "Tamil Nadu", "1", "Madurai", "yes", "9876543210", "yes"]) await send(page, t);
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
  for (const want of ["Sarvam AI", "Our server keeps nothing", "AI never decides for you", "Before a public launch"]) assert.ok(t.includes(want), want);
  await page.context().close();
});

await browser.close();
stop();
if (failed) process.exit(1);
console.log("e2e passed");
