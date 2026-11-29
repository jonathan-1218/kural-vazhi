// Non-functional QA audit (accessibility, responsiveness, compat, performance, PWA, robustness).
// Usage:  node tests/qa-quality.mjs <section> [section...]     sections: a11y resp kbd compat perf pwa robust
// Needs a running server (default http://localhost:4191, `npx vite preview --port 4191`) and axe-core installed in a
// scratch dir: set AXE=/path/to/node_modules/axe-core/axe.min.js. Output (json + screenshots) goes to QA_OUT.
// Reads/measures only. It never touches src/ or public/.
import fs from "node:fs";
import path from "node:path";
import { chromium, firefox, webkit } from "playwright";

export const BASE = process.env.BASE || "http://localhost:4191/";
export const OUT = process.env.QA_OUT || "/tmp/kv-qa";
const AXE = process.env.AXE || "";
fs.mkdirSync(OUT, { recursive: true });

export const DEMO = {
  en: ["Ravi Kumar", "yes", "55", "yes", "I am a farmer, I have two acres of land, my daughter studies in class 10, income is low", "Tamil Nadu", "1", "Madurai", "yes", "9876543210", "yes"],
  ta: ["முருகன்", "ஆமா", "55", "ஆமா", "எனக்கு 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி", "தமிழ்நாடு", "1", "மதுரை", "ஆமா", "9876543210", "ஆமா"],
  hi: ["राम कुमार", "हाँ", "55", "हाँ", "मैं किसान हूँ, दो एकड़ ज़मीन है, बेटी 10वीं में पढ़ती है, आमदनी कम है", "तमिलनाडु", "1", "मदुरै", "हाँ", "9876543210", "हाँ"],
};
export const VIEWPORTS = [[320, 568], [360, 740], [390, 844], [412, 915], [768, 1024], [1024, 768], [1280, 800], [1920, 1080], [740, 360]];

// ---- fakes injected before page scripts
export const fakeTts = () => {
  const w = window;
  Object.defineProperty(w, "speechSynthesis", { configurable: true, value: {
    speak(u) { w.__spoken = (w.__spoken || []).concat(u.text); setTimeout(() => u.onend && u.onend(), 120); }, cancel() {}, getVoices() { return []; }, addEventListener() {} } });
};
export const noRecognition = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; };

export const pool = async (items, n, fn) => {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
};
export const save = (name, data) => fs.writeFileSync(path.join(OUT, name), typeof data === "string" ? data : JSON.stringify(data, null, 1));

export async function open(browser, { lang = "en", scheme = "light", vp = [360, 740], init = [fakeTts, noRecognition], url, ctx = {}, fontScale } = {}) {
  const context = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, colorScheme: scheme, hasTouch: vp[0] < 800, ...ctx });
  const page = await context.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push("console: " + m.text()); });
  for (const f of init) await page.addInitScript(f);
  if (fontScale) await page.addInitScript((s) => { document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = s + "%"; }); }, fontScale);
  await page.goto(url ?? `${BASE}?lang=${lang}`);
  await page.waitForSelector("#splash", { state: "detached", timeout: 15000 }).catch(() => {});
  return page;
}

export const ready = (page) => page.waitForSelector('.typebox[data-waiting="true"]', { timeout: 120000 });
export async function send(page, text) {
  await ready(page);
  await page.fill(".typebox input", text);
  await page.click(".typebox button[type=submit]");
  await page.waitForSelector('.typebox[data-waiting="false"]');
}

// ---- in-page audit (layout/size checks). Runs inside the page.
export const auditFn = () => {
  const vw = innerWidth, vh = innerHeight;
  const vis = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0; };
  const sel = (el) => { let s = el.tagName.toLowerCase(); if (el.className && typeof el.className === "string") s += "." + el.className.trim().split(/\s+/).slice(0, 2).join("."); const t = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28); return s + (t ? ` "${t}"` : ""); };
  const all = [...document.querySelectorAll("body *")].filter((e) => vis(e) && !e.closest("svg") && !e.closest("#splash") && !e.classList.contains("sr-only"));
  const res = { vp: [vw, vh], docScrollW: document.documentElement.scrollWidth, bodyScrollW: document.body.scrollWidth, hScroll: document.documentElement.scrollWidth > vw + 1 };
  res.offRight = all.filter((e) => e.getBoundingClientRect().right > vw + 1 && !e.closest(".scrim")).slice(0, 6).map(sel);
  res.offLeft = all.filter((e) => e.getBoundingClientRect().left < -1).slice(0, 6).map(sel);
  res.clipped = all.filter((e) => { const cs = getComputedStyle(e); const ox = cs.overflowX !== "visible", oy = cs.overflowY !== "visible"; return (ox && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && cs.overflowX !== "auto" && cs.overflowX !== "scroll") || (oy && e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 0 && cs.overflowY !== "auto" && cs.overflowY !== "scroll"); }).slice(0, 8).map((e) => sel(e) + ` sw${e.scrollWidth}/cw${e.clientWidth} sh${e.scrollHeight}/ch${e.clientHeight}`);
  // text cut by ellipsis
  res.ellipsis = all.filter((e) => getComputedStyle(e).textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1).slice(0, 5).map(sel);
  const tiny = new Map();
  for (const e of all) { const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 14) tiny.set(sel(e), fs); }
  res.tinyText = [...tiny].slice(0, 8);
  const taps = [];
  for (const e of document.querySelectorAll("button, a[href], input, select, textarea, [role=button], [tabindex]:not([tabindex='-1'])")) {
    if (!vis(e)) continue; const r = e.getBoundingClientRect(); if (Math.min(r.width, r.height) < 44) taps.push(sel(e) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  res.smallTaps = taps.slice(0, 10);
  // fixed/sticky elements covering content (bottom-most 'dock'?) and elements with fixed height clipping
  res.fixedHeightClip = all.filter((e) => { const cs = getComputedStyle(e); return /px/.test(e.style.height || "") || (cs.maxHeight !== "none" && cs.overflowY === "hidden"); }).slice(0, 5).map(sel);
  // overlap between sibling buttons/inputs in the visible viewport
  const boxes = [...document.querySelectorAll("button, input, h1, h2, .caption, .status")].filter(vis).map((e) => [e, e.getBoundingClientRect()]);
  const ov = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, A] = boxes[i], [b, B] = boxes[j]; if (a.contains(b) || b.contains(a)) continue;
    const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
    if (w > 4 && h > 4) ov.push(sel(a) + " <> " + sel(b) + ` ${Math.round(w)}x${Math.round(h)}`);
  }
  res.overlaps = ov.slice(0, 6);
  const hs = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(vis);
  res.headings = hs.map((h) => h.tagName.toLowerCase() + ":" + (h.textContent || "").trim().slice(0, 20));
  res.h1 = hs.filter((h) => h.tagName === "H1").length;
  let prev = 0; res.headingSkips = []; for (const h of hs) { const l = +h.tagName[1]; if (prev && l > prev + 1) res.headingSkips.push(`h${prev}->h${l}`); prev = l; }
  res.live = [...document.querySelectorAll("[aria-live],[role=status],[role=alert]")].map((e) => (e.getAttribute("role") || "live:" + e.getAttribute("aria-live")) + " '" + (e.textContent || "").trim().slice(0, 30) + "'");
  res.noName = [...document.querySelectorAll("button, a[href], input, select, [role=button]")].filter(vis).filter((e) => { const n = (e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.textContent || e.getAttribute("title") || "").trim(); return !n; }).map(sel);
  return res;
};

export async function axeRun(page) {
  if (!AXE) return null;
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, ex: v.nodes.slice(0, 2).map((n) => n.target.join(" ") + " | " + (n.failureSummary || "").split("\n").slice(1, 3).join(" ").slice(0, 160)) }));
  });
}

// ---- drive the app through every main screen, calling cb(page, label) at each
export async function tour(page, lang, cb, pages = true) {
  const seen = new Set();
  const snap = async (label) => { if (seen.has(label)) return; seen.add(label); await page.waitForTimeout(650); await cb(page, label); }; // 650 ms: let entry animations finish
  await snap("welcome");
  await page.click("button.mic");
  const answers = DEMO[lang];
  for (let i = 0; i < answers.length; i++) {
    await ready(page);
    const kind = await page.evaluate(() => (document.querySelector(".progress") ? "form" : document.querySelector(".scheme") ? "results" : document.querySelector(".buttons .option") ? "options" : document.querySelector(".buttons .yes") ? "yesno" : "question"));
    await snap(kind);
    await send(page, answers[i]);
  }
  await page.waitForSelector(".paper", { timeout: 60000 });
  await page.waitForTimeout(500);
  await snap("sheet");
  if (!pages) return;
  // other pages
  await page.click(".top-actions button.iconbtn >> nth=1"); await page.waitForTimeout(150); await snap("settings");
  await page.click(".row:has(.rico) >> nth=0"); await page.waitForTimeout(150); await snap("help"); await page.click(".pagebar .iconbtn"); await page.waitForTimeout(100);
  await page.click(".row:has(.rico) >> nth=1"); await page.waitForTimeout(150); await snap("profile"); await page.click(".pagebar .iconbtn"); await page.waitForTimeout(100);
  await page.click(".row:has(.rico) >> nth=2"); await page.waitForTimeout(150); await snap("legal");
  await page.click(".row:has(.rico) >> nth=0"); await page.waitForTimeout(150); await snap("privacy"); await page.click(".pagebar .iconbtn"); await page.waitForTimeout(100);
  await page.click(".row:has(.rico) >> nth=1"); await page.waitForTimeout(150); await snap("terms"); await page.click(".pagebar .iconbtn"); await page.click(".pagebar .iconbtn"); await page.waitForTimeout(100);
  await page.click(".row:has(.rico) >> nth=3"); await page.waitForTimeout(200); await snap("delete-dialog");
  await page.keyboard.press("Escape");
}

const sections = {};
export const section = (name, fn) => { sections[name] = fn; };

// ============================================================ 1. a11y (axe + layout audit at 360x740, light/dark x en/ta/hi)
section("a11y", async () => {
  const browser = await chromium.launch();
  const combos = [];
  for (const lang of ["en", "ta", "hi"]) for (const scheme of ["light", "dark"]) combos.push({ lang, scheme });
  const all = {};
  await pool(combos, 3, async ({ lang, scheme }) => {
    const page = await open(browser, { lang, scheme });
    await tour(page, lang, async (pg, label) => {
      const key = `${lang}-${scheme}-${label}`;
      const [ax, au] = [await axeRun(pg), await pg.evaluate(auditFn)];
      all[key] = { axe: ax, audit: au };
      if (scheme === "light" || label === "sheet") await pg.screenshot({ path: path.join(OUT, `a11y-${key}.png`) });
    });
    if (page.errors.length) all[`${lang}-${scheme}-errors`] = page.errors;
    await page.context().close();
  });
  save("a11y.json", all);
  await browser.close();
});

// ============================================================ 1b. keyboard, focus ring, dialog, scaling, motion, print
const focusInfoFn = () => {
  const el = document.activeElement; if (!el || el === document.body) return null;
  const cs = getComputedStyle(el), r = el.getBoundingClientRect();
  const parse = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 1]; };
  const over = (top, bot) => { const a = top[3] ?? 1; return [0, 1, 2].map((i) => top[i] * a + bot[i] * (1 - a)).concat(1); };
  const bgOf = (node) => { let layers = []; for (let n = node; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c[3] === undefined) c[3] = 1; if (c[3] > 0) layers.push(c); if (c[3] === 1) break; } let acc = [255, 255, 255, 1]; for (const l of layers.reverse()) acc = over(l, acc); return acc; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const ow = parseFloat(cs.outlineWidth), has = cs.outlineStyle !== "none" && ow > 0;
  const ringColor = parse(cs.outlineColor);
  const parentBg = bgOf(el.parentElement || el);
  const ownBg = bgOf(el);
  // is the ring clipped by an ancestor with overflow != visible?
  const reach = (has ? ow + parseFloat(cs.outlineOffset) : 0);
  let clippedBy = null;
  for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
    const o = getComputedStyle(n); if (o.overflowX === "visible" && o.overflowY === "visible") continue;
    const pr = n.getBoundingClientRect(); const bw = (m) => m;
    if (r.left - reach < pr.left - 0.5 || r.right + reach > pr.right + 0.5 || r.top - reach < pr.top - 0.5 || r.bottom + reach > pr.bottom + 0.5) { clippedBy = n.tagName.toLowerCase() + "." + (n.className || "") + ` overflow:${o.overflowX}/${o.overflowY}`; break; }
  }
  const name = el.tagName.toLowerCase() + (el.className ? "." + String(el.className).trim().split(/\s+/)[0] : "") + " '" + ((el.getAttribute("aria-label") || el.textContent || el.value || "").trim().slice(0, 24)) + "'";
  return { name, outline: has ? `${cs.outlineStyle} ${ow}px ${cs.outlineColor} off${cs.outlineOffset}` : "NONE", boxShadow: cs.boxShadow === "none" ? "" : cs.boxShadow.slice(0, 60), ringVsPage: has ? +ratio(ringColor, parentBg).toFixed(2) : 0, ringVsOwnBg: has ? +ratio(ringColor, ownBg).toFixed(2) : 0, clippedBy, y: Math.round(r.top), x: Math.round(r.left) };
};

section("kbd", async () => {
  const browser = await chromium.launch();
  const R = { tab: {}, notes: [] };
  for (const scheme of ["light", "dark"]) {
    // --- tab order and focus indicators on welcome, question and results/sheet
    const page = await open(browser, { lang: "en", scheme });
    const tabs = async (label, n = 40) => { console.log("  tabs", scheme, label);
      await page.evaluate(() => document.activeElement?.blur()); const seq = [];
      for (let i = 0; i < n; i++) { await page.keyboard.press("Tab"); const f = await page.evaluate(focusInfoFn); if (!f) break; if (seq.length && seq[0].name === f.name && seq[0].y === f.y) break; seq.push(f); }
      R.tab[`${scheme}-${label}`] = seq;
    };
    await tabs("welcome");
    await page.click("button.mic");
    await ready(page);
    await tabs("question");
    await page.evaluate(() => document.activeElement?.blur());
    const answers = DEMO.en;
    for (let i = 0; i < answers.length; i++) { console.log("  send", i); await send(page, answers[i]); await page.waitForTimeout(300); if (i === 5) { await ready(page); await tabs("results"); } }
    await page.waitForSelector(".paper"); await page.waitForTimeout(600);
    await tabs("sheet");
    await page.keyboard.press("Tab"); await page.click(".top-actions button.iconbtn >> nth=1"); await page.waitForTimeout(300); await tabs("settings", 30);
    await page.context().close();
  }
  // --- Enter/Space on buttons, dialog trap, Esc, focus return
  const p2 = await open(browser, { lang: "en" });
  const act = async (key) => {
    const p = await open(browser, { lang: "en" });
    await p.focus("button.mic"); await p.keyboard.press(key);
    const started = await p.waitForSelector(".typebox", { timeout: 4000 }).then(() => true).catch(() => false);
    await p.context().close(); return started;
  };
  R.mic = { Enter: await act("Enter"), Space: await act(" ") };
  await p2.click("button.mic"); await ready(p2); await p2.fill(".typebox input", "Ravi Kumar"); await p2.keyboard.press("Enter"); // Enter submits typebox
  await p2.waitForSelector('.typebox[data-waiting="false"]'); await ready(p2);
  R.yesnoVisible = await p2.locator(".buttons .yes").count();
  for (const key of ["Enter", " "]) { await ready(p2); const before = await p2.textContent(".caption"); if (await p2.locator(".buttons .yes").count()) { await p2.focus(".buttons .yes"); await p2.keyboard.press(key); await p2.waitForFunction((b) => document.querySelector(".caption")?.textContent !== b, before, { timeout: 8000 }).then(() => (R["yes_" + (key === " " ? "Space" : "Enter")] = true)).catch(() => (R["yes_" + (key === " " ? "Space" : "Enter")] = false)); } }
  // dialog
  await p2.click(".top-actions button.iconbtn >> nth=1"); await p2.waitForTimeout(200);
  await p2.focus(".row:has(.rico) >> nth=3"); const opener = await p2.evaluate(() => document.activeElement.textContent);
  await p2.keyboard.press("Enter"); await p2.waitForTimeout(300);
  const inDlg = () => p2.evaluate(() => !!document.activeElement?.closest(".dialog"));
  R.dialog = { role: await p2.getAttribute(".dialog", "role"), initialFocusInside: await inDlg(), initialFocus: await p2.evaluate(() => document.activeElement.textContent), tabsStayInside: [], bgInertOrHidden: await p2.evaluate(() => { const m = document.querySelector("main.app"); return { ariaHidden: m?.getAttribute("aria-hidden"), inert: m?.hasAttribute("inert"), siblingHidden: [...document.querySelectorAll("main.app > *:not(.scrim)")].map((n) => n.getAttribute("aria-hidden") || n.hasAttribute("inert")).slice(0, 3) }; }) };
  for (let i = 0; i < 6; i++) { await p2.keyboard.press("Tab"); R.dialog.tabsStayInside.push(await inDlg()); }
  for (let i = 0; i < 3; i++) { await p2.keyboard.press("Shift+Tab"); R.dialog.tabsStayInside.push(await inDlg()); }
  R.dialog.dialogFocusRing = await p2.evaluate(focusInfoFn);
  await p2.keyboard.press("Escape"); await p2.waitForTimeout(300);
  R.dialog.closedByEsc = (await p2.locator(".dialog").count()) === 0;
  R.dialog.focusReturnedTo = await p2.evaluate(() => document.activeElement?.textContent?.slice(0, 30)); R.dialog.opener = opener.slice(0, 30);
  // click scrim outside the dialog?
  await p2.keyboard.press("Enter"); await p2.waitForTimeout(250); await p2.mouse.click(5, 5); await p2.waitForTimeout(200);
  R.dialog.closedByScrimClick = (await p2.locator(".dialog").count()) === 0;
  await p2.context().close();
  save("kbd.json", R);
  await browser.close();
});

// text scaling: root font-size 200% (no effect if sizes are px), in-app XL, browser zoom 200% / 400% (emulated through CSS viewport)
section("scale", async () => {
  const browser = await chromium.launch();
  const R = {};
  const base = await open(browser, { lang: "en" });
  R.baseFontPx = await base.evaluate(() => [...document.querySelectorAll(".caption,.status,.big,body")].map((e) => [e.className || e.tagName, getComputedStyle(e).fontSize]));
  await base.context().close();
  const scaled = await open(browser, { lang: "en" });
  await scaled.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  R.rootFont200 = await scaled.evaluate(() => [...document.querySelectorAll(".caption,.status,.big,body")].map((e) => [e.className || e.tagName, getComputedStyle(e).fontSize]));
  await scaled.context().close();
  // zoom emulation: viewport width/zoom. 200% zoom on 360px phone = 180 css px; 400% on 1280 = 320 css px
  for (const lang of ["en", "ta", "hi"]) for (const [name, vp] of [["zoom200-phone-180x370", [180, 370]], ["zoom400-desktop-320x200", [320, 200]], ["zoom200-desktop-640x400", [640, 400]]]) {
    const page = await open(browser, { lang, vp });
    const rows = {};
    await tour(page, lang, async (pg, label) => {
      if (!["welcome", "question", "yesno", "options", "results", "sheet", "settings"].includes(label)) return;
      await pg.waitForTimeout(500);
      const a = await pg.evaluate(auditFn);
      rows[label] = { hScroll: a.hScroll, docW: a.docScrollW, vp: a.vp, offRight: a.offRight, clipped: a.clipped, overlaps: a.overlaps.filter((o) => !/row/.test(o)), smallTaps: a.smallTaps.slice(0, 3) };
      if (["welcome", "yesno", "results"].includes(label)) await pg.screenshot({ path: path.join(OUT, `scale-${lang}-${name}-${label}.png`) });
    }).catch((e) => (rows.error = String(e).slice(0, 200)));
    R[`${lang}-${name}`] = rows;
    await page.context().close();
  }
  // in-app text size XL at 360 and 320 wide, all langs
  for (const lang of ["en", "ta", "hi"]) for (const vp of [[360, 740], [320, 568]]) {
    const page = await open(browser, { lang, vp, ctx: {}, init: [fakeTts, noRecognition, () => { localStorage.setItem("kv-prefs", JSON.stringify({ speed: "normal", size: "xl" })); }] });
    const rows = {};
    await tour(page, lang, async (pg, label) => {
      if (!["welcome", "question", "yesno", "options", "results", "sheet", "settings"].includes(label)) return;
      await pg.waitForTimeout(500);
      const a = await pg.evaluate(auditFn); rows[label] = { hScroll: a.hScroll, offRight: a.offRight, clipped: a.clipped, overlaps: a.overlaps.filter((o) => !/row/.test(o)) };
      if (["yesno", "results"].includes(label)) await pg.screenshot({ path: path.join(OUT, `scale-xl-${lang}-${vp[0]}-${label}.png`) });
    }).catch((e) => (rows.error = String(e).slice(0, 200)));
    R[`xl-${lang}-${vp[0]}`] = rows; await page.context().close();
  }
  save("scale.json", R);
  await browser.close();
});

section("motion", async () => {
  const browser = await chromium.launch();
  const R = {};
  for (const reduce of ["reduce", "no-preference"]) {
    const page = await open(browser, { lang: "en", ctx: { reducedMotion: reduce } });
    await page.click("button.mic"); await ready(page);
    R[reduce] = await page.evaluate(() => {
      const els = [...document.querySelectorAll("*, *::before")];
      const run = document.getAnimations().map((a) => (a.effect?.target?.className || a.effect?.target?.tagName) + ":" + (a.animationName || a.transitionProperty) + ":" + a.playState + ":" + a.effect?.getComputedTiming().iterations).filter((x) => !/finished/.test(x));
      return { running: run.slice(0, 15), count: run.length, scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior };
    });
    // JS-driven smooth scroll
    R[reduce].jsSmoothScroll = await page.evaluate(() => { const orig = Element.prototype.scrollIntoView; let used = null; Element.prototype.scrollIntoView = function (o) { used = JSON.stringify(o); return orig.call(this, o); }; return used; });
    await page.context().close();
  }
  // splash under reduced motion
  const p = await browser.newContext({ reducedMotion: "reduce" }).then((c) => c.newPage());
  await p.goto(BASE + "?lang=en"); R.splashReduced = await p.evaluate(() => { const s = document.querySelector("#splash"); return s ? [...s.querySelectorAll("*")].map((e) => getComputedStyle(e).animationName).filter((n) => n !== "none").length : "gone"; });
  save("motion.json", R); await browser.close();
});

section("print", async () => {
  const browser = await chromium.launch();
  for (const lang of ["en", "ta", "hi"]) {
    const page = await open(browser, { lang, vp: [390, 844] });
    await tour(page, lang, async (pg, label) => {
      if (label !== "sheet") return;
      await pg.emulateMedia({ media: "print" });
      await pg.pdf({ path: path.join(OUT, `print-${lang}.pdf`), format: "A4", preferCSSPageSize: true, printBackground: false });
      const info = await pg.evaluate(() => ({ visible: [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.display !== "none" && cs.visibility !== "hidden" && !e.closest(".paper") && !e.contains(document.querySelector(".paper")) && e.children.length === 0 && (e.textContent || "").trim(); }).map((e) => e.tagName + "." + e.className + " '" + e.textContent.trim().slice(0, 30) + "'").slice(0, 10) }));
      fs.writeFileSync(path.join(OUT, `print-${lang}.json`), JSON.stringify(info));
      await pg.emulateMedia({ media: "screen" });
    }).catch(() => {});
    await page.context().close();
  }
  await browser.close();
});


// ============================================================ 3. compat: typed path + demo in chromium/firefox/webkit
async function typedFlow(page, lang, timeout = 120000) {
  const out = { steps: 0, ok: false, err: null };
  try {
    await page.click("button.mic");
    for (const a of DEMO[lang]) { await page.waitForSelector('.typebox[data-waiting="true"]', { timeout }); await page.fill(".typebox input", a); await page.click(".typebox button[type=submit]"); await page.waitForSelector('.typebox[data-waiting="false"]', { timeout: 5000 }); out.steps++; }
    await page.waitForSelector(".paper", { timeout });
    out.ok = true; out.rows = await page.$$eval(".paper dd", (d) => d.map((x) => x.textContent));
  } catch (e) { out.err = String(e).split("\n")[0].slice(0, 160); out.caption = await page.textContent(".caption").catch(() => null); }
  return out;
}
section("compat", async () => {
  const R = {};
  for (const [name, type] of [["chromium", chromium], ["firefox", firefox], ["webkit", webkit]]) {
    let browser; try { browser = await type.launch(); } catch (e) { R[name] = "not installed: " + String(e).slice(0, 80); continue; }
    R[name] = { version: browser.version() };
    for (const [variant, init] of [["fakeTTS_noSR", [fakeTts, noRecognition]], ["naturalTTS_noSR", [noRecognition]]]) {
      const page = await open(browser, { lang: "en", init });
      R[name][variant] = { hasSR: await page.evaluate(() => "SpeechRecognition" in window || "webkitSpeechRecognition" in window), hasTTS: await page.evaluate(() => "speechSynthesis" in window), typed: await typedFlow(page, "en", variant.startsWith("natural") ? 40000 : 90000), errors: page.errors };
      if (variant === "fakeTTS_noSR") await page.screenshot({ path: path.join(OUT, `compat-${name}-done.png`) });
      await page.context().close();
    }
    // Demo mode (typed answers played back by the app itself)
    const d = await open(browser, { lang: "ta", init: [fakeTts, noRecognition] });
    await d.click(".demo-link"); const ok = await d.waitForSelector(".paper", { timeout: 90000 }).then(() => true).catch(() => false);
    R[name].demoTa = { ok, errors: d.errors }; await d.screenshot({ path: path.join(OUT, `compat-${name}-demo-ta.png`) });
    // fonts really used (Tamil glyphs render, not tofu): compare rendered width of a Tamil word vs. fallback box
    R[name].fontsLoaded = await d.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family + f.weight); });
    // layout supports
    R[name].css = await d.evaluate(() => Object.fromEntries(["selector(:has(*))", "height: 100dvh", "inset: 0", "width: clamp(1px,2vw,3px)", "color: color-mix(in srgb, red, blue)", "overflow: clip", "aspect-ratio: 1"].map((q) => [q, q.startsWith("selector") ? CSS.supports(q) : CSS.supports(q)])));
    await d.context().close(); await browser.close();
  }
  save("compat.json", R);
});

// ============================================================ 4. performance
section("perf", async () => {
  const zlib = await import("node:zlib");
  const DIST = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../dist");
  const sizes = [];
  for (const f of fs.readdirSync(path.join(DIST, "assets")).concat(["index.html", "sw.js", "manifest.webmanifest", "icon.svg"].map((x) => "../" + x))) {
    const b = fs.readFileSync(path.join(DIST, "assets", f)); sizes.push({ f: f.replace("../", ""), raw: b.length, gzip: zlib.gzipSync(b, { level: 9 }).length, br: zlib.brotliCompressSync(b).length });
  }
  const R = { bundle: sizes };
  const browser = await chromium.launch();
  const profiles = { none: {}, cpu4x: { cpu: 4 }, slow3g: { cpu: 4, net: { latency: 400, downloadThroughput: 500 * 1024 / 8, uploadThroughput: 500 * 1024 / 8 } } };
  R.load = {};
  for (const lang of ["en", "ta"]) for (const [pn, pr] of Object.entries(profiles)) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Network.enable"); await cdp.send("Performance.enable");
      if (pr.cpu) await cdp.send("Emulation.setCPUThrottlingRate", { rate: pr.cpu });
      if (pr.net) await cdp.send("Network.emulateNetworkConditions", { offline: false, ...pr.net });
      const reqs = new Map(); let t0;
      cdp.on("Network.requestWillBeSent", (e) => reqs.set(e.requestId, { url: e.request.url, type: e.type, start: e.timestamp }));
      cdp.on("Network.responseReceived", (e) => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.encoding = e.response.headers["content-encoding"] || e.response.headers["Content-Encoding"] || ""; r.cc = e.response.headers["cache-control"] || ""; } });
      cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
      await page.addInitScript(() => {
        window.__m = { cls: 0, lt: [], paints: {}, lcp: 0 };
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: "longtask", buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.paints[e.name] = Math.round(e.startTime); }).observe({ type: "paint", buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = Math.round(e.startTime); }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      await page.goto(`${BASE}?lang=${lang}`, { waitUntil: "load", timeout: 120000 });
      const appReady = await page.waitForSelector("button.mic", { timeout: 120000 }).then(() => page.evaluate(() => Math.round(performance.now())));
      const splashGone = await page.waitForSelector("#splash", { state: "detached", timeout: 120000 }).then(() => page.evaluate(() => Math.round(performance.now())));
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return { ...window.__m, dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), ttfb: Math.round(n.responseStart) }; });
      const list = [...reqs.values()];
      runs.push({ ...m, appReady, splashGone, requests: list.length, bytes: list.reduce((a, r) => a + (r.bytes || 0), 0), byType: Object.fromEntries(Object.entries(list.reduce((a, r) => { a[r.type] = (a[r.type] || 0) + (r.bytes || 0); return a; }, {}))), files: i === 0 ? list.map((r) => `${r.type} ${r.status} ${r.bytes} enc='${r.encoding}' ${r.url.replace(BASE, "")}`) : undefined, longTaskTotal: m.lt.reduce((a, x) => a + x[1], 0) });
      await ctx.close();
    }
    const med = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[1];
    R.load[`${lang}-${pn}`] = { median: { fcp: med("appReady") && runs.map((r) => r.paints["first-contentful-paint"]).sort((a, b) => a - b)[1], lcp: med("lcp"), dcl: med("dcl"), load: med("load"), appReady: med("appReady"), splashGone: med("splashGone"), cls: +med("cls").toFixed(3), longTaskTotal: med("longTaskTotal"), bytes: med("bytes"), requests: med("requests") }, runs };
  }
  // memory growth across repeated demo runs (heap after forced GC)
  const page = await open(browser, { lang: "en", init: [fakeTts, noRecognition] });
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => { await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage"); const h = await cdp.send("Runtime.getHeapUsage"); const c = await cdp.send("Memory.getDOMCounters"); return { heapMB: +(h.usedSize / 1048576).toFixed(2), nodes: c.nodes, listeners: c.jsEventListeners }; };
  R.memory = [await heap()];
  save("perf.json", R);
  try {
    for (let i = 0; i < 6; i++) {
      await page.click(".demo-link");
      await page.waitForSelector(".paper", { timeout: 60000 });
      await page.waitForTimeout(300);
      R.memory.push(await heap());
      await page.click(".sheet .buttons button.ghost:last-child"); // Start over
      await page.waitForSelector(".demo-link", { timeout: 20000 });
    }
  } catch (e) {
    R.memoryError = { iteration: R.memory.length - 1, err: String(e).split("\n")[0], caption: await page.textContent(".caption").catch(() => null), url: page.url(), chips: await page.$$eval(".chip", (c) => c.map((x) => x.textContent)).catch(() => null), demoLinkVisible: await page.locator(".demo-link").count(), phaseHint: await page.evaluate(() => document.querySelector(".status")?.textContent) };
    await page.screenshot({ path: path.join(OUT, "perf-memory-stuck.png") });
  }
  R.memErrors = page.errors;
  save("perf.json", R); await browser.close();
});

// ============================================================ 2. responsiveness
section("resp", async () => {
  const browser = await chromium.launch();
  const combos = []; for (const vp of VIEWPORTS) for (const lang of ["en", "ta", "hi"]) combos.push({ vp, lang });
  const R = {};
  await pool(combos, 4, async ({ vp, lang }) => {
    const page = await open(browser, { lang, vp });
    const key = `${vp[0]}x${vp[1]}-${lang}`; R[key] = {};
    await tour(page, lang, async (pg, label) => {
      if (!["welcome", "question", "yesno", "options", "form", "results", "sheet"].includes(label)) return;
      R[key][label] = await pg.evaluate(auditFn);
      await pg.screenshot({ path: path.join(OUT, `resp-${key}-${label}.png`) });
      if (["sheet", "results", "welcome"].includes(label)) await pg.screenshot({ path: path.join(OUT, `resp-${key}-${label}-full.png`), fullPage: true });
    }, false).catch((e) => (R[key].error = String(e).slice(0, 200)));
    R[key].errors = page.errors;
    await page.context().close();
  });
  save("resp.json", R); await browser.close();
});

// ============================================================ 5. PWA / offline / robustness
const http = await import("node:http");
const { fileURLToPath } = await import("node:url");
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
section("pwa", async () => {
  const R = {};
  // manifest + icon facts
  const man = JSON.parse(fs.readFileSync(path.join(REPO, "dist/manifest.webmanifest"), "utf8"));
  R.manifest = man; R.iconSvg = fs.readFileSync(path.join(REPO, "dist/icon.svg"), "utf8");
  const browser = await chromium.launch();
  { // installability through CDP
    const ctx = await browser.newContext(); const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
    await page.goto(BASE); await page.waitForTimeout(2500);
    R.installability = await cdp.send("Page.getInstallabilityErrors").catch((e) => String(e));
    R.appManifest = await cdp.send("Page.getAppManifest").then((m) => ({ errors: m.errors, url: m.url, parsed: m.parsed?.slice(0, 0) })).catch((e) => String(e));
    R.head = await page.evaluate(() => [...document.head.querySelectorAll("link,meta")].map((n) => n.outerHTML.slice(0, 120)));
    await ctx.close();
  }
  // static server on a scratch copy of dist/ so the service worker can be modified without touching public/
  const tmp = fs.mkdtempSync(path.join(OUT, "dist-copy-")); fs.cpSync(path.join(REPO, "dist"), tmp, { recursive: true });
  const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".woff": "font/woff" };
  let stall = false;
  const srv = http.createServer((q, r) => { const u = new URL(q.url, "http://x").pathname; let f = path.join(tmp, u === "/" ? "index.html" : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } const send = () => { r.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); r.end(fs.readFileSync(f)); }; if (stall && !u.endsWith("sw.js")) return; send(); }).listen(4192);
  const B2 = "http://localhost:4192/";
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage(); page.errors = []; page.on("pageerror", (e) => page.errors.push(String(e)));
  await page.addInitScript(fakeTts); await page.addInitScript(noRecognition);
  await page.goto(B2 + "?lang=en"); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(2500);
  const caches1 = () => page.evaluate(async () => Promise.all((await caches.keys()).map(async (k) => [k, (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)])));
  R.sw = { cachesFirstVisit: (await caches1()).map(([k, v]) => [k, v.length, v.filter((x) => /woff2$/.test(x)).length + " woff2"]), controlled: await page.evaluate(() => !!navigator.serviceWorker.controller) };
  // old cache present + update flow
  await page.evaluate(() => caches.open("kural-vazhi-v3").then((c) => c.put("/old", new Response("x"))));
  fs.writeFileSync(path.join(tmp, "sw.js"), fs.readFileSync(path.join(tmp, "sw.js"), "utf8").replace('"kural-vazhi-v4"', '"kural-vazhi-v5"'));
  await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  await page.waitForTimeout(3500);
  R.sw.afterUpdate = (await caches1()).map(([k, v]) => [k, v.length]);
  R.sw.swSource = await page.evaluate(async () => (await (await fetch("./sw.js")).text()).match(/CACHE = "([^"]+)"/)[1]);
  // offline reload (warm), typed flow still works
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector("button.mic", { timeout: 15000 }).then(() => (R.offlineReload = "app rendered")).catch(() => (R.offlineReload = "FAILED to render"));
  R.offlineNotice = await page.textContent(".notice").catch(() => null);
  const flow = await typedFlow(page, "en", 60000); R.offlineFlow = { ok: flow.ok, err: flow.err };
  await page.screenshot({ path: path.join(OUT, "pwa-offline.png") });
  console.log("  pwa step: // offline navigation with que");
  // offline navigation with query string / different route
  const r2 = await page.goto(B2 + "?lang=ta&x=1").then(() => "ok").catch((e) => String(e).slice(0, 80)); R.offlineOtherQuery = r2;
  R.offlineTa = await page.textContent("h1").catch(() => null);
  await ctx.setOffline(false);
  console.log("  pwa step: // lie-fi: network requests ha");
  // lie-fi: network requests hang (server accepts, never answers)
  stall = true; const t = Date.now();
  const lie = await ctx.newPage(); const outcome = await lie.goto(B2 + "?lie=1", { timeout: 20000 }).then(() => "loaded").catch(() => "navigation timeout 20s");
  R.lieFi = { outcome, ms: Date.now() - t, rendered: await Promise.race([lie.locator("button.mic").count().catch(() => 0), new Promise((r) => setTimeout(() => r("evaluate hangs (page stuck loading)"), 5000))]) };
  stall = false;
  console.log("  pwa step: // fresh first-ever visit offl");
  // fresh first-ever visit offline: nothing cached
  const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage(); await ctx2.setOffline(true); R.firstVisitOffline = await p2.goto(B2).then(() => "loaded").catch((e) => String(e).split("\n")[0].slice(0, 80));
  console.log("  pwa step: srv.close(); R.errors");
  srv.close(); R.errors = page.errors; save("pwa.json", R); await browser.close();
});

section("robust", async () => {
  const browser = await chromium.launch();
  const R = {};
  const flow = async (name, init, lang = "en", opts = {}) => { const page = await open(browser, { lang, init, ...opts }); const f = await typedFlow(page, lang, 25000); R[name] = { ok: f.ok, err: f.err, caption: f.caption, errors: page.errors.slice(0, 3), notice: await page.textContent(".notice").catch(() => null) }; await page.screenshot({ path: path.join(OUT, `robust-${name}.png`) }); await page.context().close(); };
  const throwingStorage = () => { const e = () => { throw new DOMException("The operation is insecure.", "SecurityError"); }; Object.defineProperty(window, "localStorage", { configurable: true, get: e }); Object.defineProperty(window, "sessionStorage", { configurable: true, get: e }); };
  const quota = () => { Storage.prototype.setItem = function () { throw new DOMException("quota", "QuotaExceededError"); }; };
  await flow("localStorage-getter-throws", [fakeTts, noRecognition, throwingStorage]);
  await flow("localStorage-quota-exceeded", [fakeTts, noRecognition, quota]);
  await flow("no-speechSynthesis-at-all", [noRecognition, () => { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true }); }]);
  await flow("tts-zero-voices-speak-never-ends", [noRecognition, () => { Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak() {}, cancel() {}, getVoices() { return []; }, addEventListener() {}, speaking: false, pending: false } }); }]);
  await flow("tts-speak-throws", [noRecognition, () => { Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak() { throw new Error("synthesis-failed"); }, cancel() {}, getVoices() { return []; }, addEventListener() {} } }); }]);
  await flow("SR-start-throws", [fakeTts, () => { window.SpeechRecognition = class { start() { throw new DOMException("already started", "InvalidStateError"); } stop() {} abort() {} }; }]);
  await flow("SR-constructor-throws", [fakeTts, () => { window.SpeechRecognition = class { constructor() { throw new Error("nope"); } }; }]);
  await flow("SR-error-service-not-allowed", [fakeTts, () => { window.SpeechRecognition = class { start() { setTimeout(() => { this.onerror && this.onerror({ error: "service-not-allowed" }); this.onend && this.onend(); }, 20); } stop() {} abort() {} }; }]);
  // tiny viewports
  for (const vp of [[240, 320], [280, 653], [200, 200]]) { const page = await open(browser, { lang: "ta", vp }); await page.click("button.mic").catch(() => {}); await page.waitForTimeout(800); const a = await page.evaluate(auditFn); R[`tiny-${vp.join("x")}`] = { hScroll: a.hScroll, docW: a.docScrollW, offRight: a.offRight, clipped: a.clipped, errors: page.errors }; await page.screenshot({ path: path.join(OUT, `robust-tiny-${vp.join("x")}.png`) }); await page.context().close(); }
  // rapid double taps
  const p = await open(browser, { lang: "en" });
  await p.click("button.mic"); await send(p, "Ravi Kumar"); await ready(p);
  const caps = [];
  const cap = () => p.textContent(".caption");
  caps.push(await cap());
  await p.evaluate(() => { const b = document.querySelector(".buttons .yes"); b.click(); b.click(); b.click(); }); // 3 synchronous taps on Yes
  await p.waitForTimeout(800); await ready(p); caps.push(await cap());
  R.dblYes = { captions: caps, askedAgeOnce: /age|old/i.test(caps[1]) };
  await p.fill(".typebox input", "55"); await p.evaluate(() => { const b = document.querySelector(".typebox button[type=submit]"); b.click(); b.click(); b.click(); });
  await p.waitForTimeout(800); await ready(p);
  R.dblSend = { caption: await cap(), chips: await p.$$eval(".chip", (c) => c.map((x) => x.textContent)), notice: await p.textContent(".notice").catch(() => null) };
  // Enter held down in input (key repeat)
  await p.fill(".typebox input", "yes"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); await p.waitForTimeout(800); R.enterRepeat = { caption: await cap() };
  // double tap No on yes/no
  R.errorsDbl = p.errors; await p.context().close();
  // language switch mid-question + resize mid-conversation
  const q = await open(browser, { lang: "en" });
  await q.click("button.mic"); await send(q, "Ravi Kumar"); await ready(q);
  const before = await q.textContent(".caption");
  await q.click(".top-actions button.iconbtn >> nth=1"); await q.waitForTimeout(200);
  await q.click(".list .row >> nth=0"); await q.waitForTimeout(500); // language rows: first is the first language in LANGS
  const rows = await q.$$eval(".list .row", (r) => r.slice(0, 4).map((x) => x.textContent));
  await q.click(".list .row >> nth=1"); await q.waitForTimeout(500);
  await q.click(".pagebar .iconbtn"); await q.waitForTimeout(800);
  const after = await q.textContent(".caption"); const lang = await q.evaluate(() => document.documentElement.lang);
  R.langSwitch = { before, after, htmlLang: lang, rows, buttonsLang: await q.$$eval(".buttons button, .status", (b) => b.map((x) => x.textContent.slice(0, 20))), errors: q.errors };
  let ready2 = await q.waitForSelector('.typebox[data-waiting="true"]', { timeout: 20000 }).then(() => true).catch(() => false); R.langSwitch.waitingAfter = ready2;
  R.resize = [];
  for (const vp of [[740, 360], [1280, 800], [320, 568], [360, 740]]) { await q.setViewportSize({ width: vp[0], height: vp[1] }); await q.waitForTimeout(400); const a = await q.evaluate(auditFn); R.resize.push({ vp, hScroll: a.hScroll, offRight: a.offRight, overlaps: a.overlaps }); await q.screenshot({ path: path.join(OUT, `robust-resize-${vp.join("x")}.png`) }); }
  R.resizeErrors = q.errors; await q.context().close();
  save("robust.json", R); await browser.close();
});

// ============================================================ extras: Space on Yes, tab order on results from the top, ring clipping, JS smooth scroll under reduced motion
section("extras", async () => {
  const browser = await chromium.launch(); const R = {};
  const page = await open(browser, { lang: "en", ctx: { reducedMotion: "reduce" }, init: [fakeTts, noRecognition, () => { const o = Element.prototype.scrollIntoView; window.__sc = []; Element.prototype.scrollIntoView = function (a) { window.__sc.push(JSON.stringify(a)); return o.call(this, a); }; }] });
  await page.click("button.mic"); await send(page, "Ravi Kumar"); await ready(page);
  const before = await page.textContent(".caption");
  await page.focus(".buttons .yes"); await page.keyboard.press(" ");
  R.spaceOnYes = await page.waitForFunction((b) => document.querySelector(".caption")?.textContent !== b, before, { timeout: 8000 }).then(() => true).catch(() => false);
  for (const a of DEMO.en.slice(1, 6)) await send(page, a);
  await ready(page); await page.waitForTimeout(700);
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur(); }); await page.mouse.click(2, 2);
  const seq = []; for (let i = 0; i < 30; i++) { await page.keyboard.press("Tab"); const f = await page.evaluate(focusInfoFn); if (!f) break; if (seq.length && seq[0].name === f.name) break; seq.push(f.name + " clip=" + f.clippedBy + " ring=" + f.outline); }
  R.resultsTabOrder = seq;
  for (const a of DEMO.en.slice(6)) await send(page, a);
  await page.waitForSelector(".paper"); await page.waitForTimeout(800);
  R.smoothScrollCallsUnderReducedMotion = await page.evaluate(() => window.__sc);
  await page.context().close();
  // focus ring clipping in Settings, visual evidence
  const s2 = await open(browser, { lang: "en" });
  await s2.click(".top-actions button.iconbtn >> nth=1"); await s2.waitForTimeout(500);
  await s2.focus(".list .row >> nth=3"); await s2.keyboard.press("Tab"); await s2.keyboard.press("Shift+Tab"); await s2.waitForTimeout(200);
  await s2.screenshot({ path: path.join(OUT, "extras-settings-focus-ring.png") });
  const box = await s2.locator(".row:focus").boundingBox(); if (box) await s2.screenshot({ path: path.join(OUT, "extras-settings-focus-ring-zoom.png"), clip: { x: Math.max(0, box.x - 20), y: Math.max(0, box.y - 20), width: box.width + 40, height: box.height + 40 } });
  R.settingsFocusedRow = await s2.evaluate(focusInfoFn);
  await s2.context().close();
  save("extras.json", R); await browser.close();
});

// ============================================================ synth: speechSynthesis really absent; silent TTS timing; heard-text live region; language switch keeps chips?
section("synth", async () => {
  const browser = await chromium.launch(); const R = {};
  const page = await open(browser, { lang: "en", init: [noRecognition, () => { try { delete window.speechSynthesis; } catch {} try { delete window.SpeechSynthesisUtterance; } catch {} }] });
  R.noSynth = { inWindow: await page.evaluate(() => "speechSynthesis" in window), flow: await typedFlow(page, "en", 60000), errors: page.errors }; await page.context().close();
  // TTS whose speak() never fires events: how long does each question block typing?
  const silent = await open(browser, { lang: "en", init: [noRecognition, () => { Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak() {}, cancel() {}, getVoices() { return []; }, addEventListener() {} } }); }] });
  await silent.click("button.mic"); const times = [];
  for (const a of DEMO.en.slice(0, 5)) { const t = Date.now(); await silent.waitForSelector('.typebox[data-waiting="true"]', { timeout: 90000 }); times.push([a.slice(0, 12), Date.now() - t]); await silent.fill(".typebox input", a); await silent.click(".typebox button[type=submit]"); }
  R.silentTtsWaitMsPerQuestion = times; await silent.context().close();
  // heard text / interim: is it in a live region?
  const h = await open(browser, { lang: "en", init: [fakeTts, () => { window.SpeechRecognition = class { start() { setTimeout(() => { this.onstart && this.onstart(); const res = Object.assign([{ transcript: "Ravi Kumar", confidence: 0.9 }], { isFinal: true }); this.onresult && this.onresult({ resultIndex: 0, results: [res] }); this.onend && this.onend(); }, 50); } stop() {} abort() {} }; }] });
  await h.click("button.mic"); await h.waitForSelector(".heard", { timeout: 30000 }).catch(() => {});
  R.heard = await h.evaluate(() => { const e = document.querySelector(".heard"); return e ? { text: e.textContent, inLive: !!e.closest("[aria-live],[role=status],[role=alert]") } : null; });
  await h.context().close();
  // language switch keeps chips?
  const q = await open(browser, { lang: "en" });
  await q.click("button.mic"); for (const a of DEMO.en.slice(0, 4)) await send(q, a); await ready(q);
  const chipsBefore = await q.$$eval(".chip", (c) => c.map((x) => x.textContent)); const capBefore = await q.textContent(".caption");
  await q.click(".top-actions button.iconbtn >> nth=1"); await q.click(".list .row >> nth=1"); await q.click(".pagebar .iconbtn"); await q.waitForTimeout(1200);
  R.langSwitchMidFlow = { capBefore, chipsBefore, capAfter: await q.textContent(".caption"), chipsAfter: await q.$$eval(".chip", (c) => c.map((x) => x.textContent)), stepsAfter: await q.textContent(".steps").catch(() => null) };
  await q.context().close();
  save("synth.json", R); await browser.close();
});

const want = process.argv.slice(2);
for (const w of want) { if (!sections[w]) { console.error("unknown section", w); process.exit(2); } console.log("== " + w); await sections[w](); }
